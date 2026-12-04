"use server";

import { logger } from '@/lib/logger';
import { trError } from '@/lib/i18n/action-error';

import { validateAdminAction, validateUserAction } from "@/lib/auth/guards";
import { revalidatePath } from "next/cache";
import { OrderRepository, AdminRepository } from "@/lib/repositories";
import { generateOrderNo, generateMasterOrderNo } from "../master";
import { OrderStatus } from "@/types/orders";
import { canChangeStatus, getOrderEditScope } from "@/lib/logistics/status-machine";
import { UserRole, USER_ROLES } from "@/lib/auth/rbac";
import { generateInvoicesForOrder } from "../finance";

import { OrderRegistrationInput, orderRegistrationSchema } from "@/lib/validation/order";
import { generateTrackingHistory } from "@/lib/logistics/tracking";
import { createAdminClient } from '@/utils/supabase/server';
import { syncInventoryFromOrder } from "./inventory";
import { estimateUpsFreightCore } from "@/lib/ups/estimate-core";
import { isFuelRuleV2Applied, toKstDateString } from "@/lib/ups/pricing-engine";
import type { EstimateUpsFreightInput, UpsFreightEstimate } from "@/lib/ups/estimate-core";
import { ORDER_EDIT_LOG_CORE_FIELDS, extractOrderEditLogSnapshot, extractCargoSummarySnapshot, cargoSummaryEquals } from "@/lib/orders/edit-log-fields";
import { assertActiveUpsProduct } from "@/lib/orders/ups-product-guard";
import { hasActiveUpsLabel } from "@/lib/orders/ups-registration";
import { getUpsEditAvailability } from "@/lib/orders/ups-edit-availability";
import { canWriteOrderRateSnapshot, refreshUpsRateSnapshot } from "@/lib/orders/rate-snapshot-refresh";
import { assertSettledCargoEditAllowed } from "@/lib/orders/settled-cargo-guard"; // TASK-B-367

interface SaveOrderRateSnapshotParams {
  supabase: any;
  orderId: string;
  validated: OrderRegistrationInput;
  profile: { org_id: string | null; role: string };
  agencyOrgId?: string | null;
  estimateFn: (input: EstimateUpsFreightInput) => Promise<UpsFreightEstimate>;
}

export async function saveOrderRateSnapshot({
  supabase, orderId, validated, profile, agencyOrgId, estimateFn,
}: SaveOrderRateSnapshotParams) {
  try {
    const { data: product } = await supabase
      .from('zen_ups_products')
      .select('id')
      .eq('product_code', validated.ups_product_code)
      .maybeSingle();

    if (!product) {
    logger.warn(
      `[ORDER_RATE_SNAPSHOT] UPS 상품 코드 미존재·비활성으로 스냅샷 생성 생략: orderId=${orderId}, product_code=${validated.ups_product_code}`
    );
    return;
  }

    const totalWeight = validated.packages.reduce(
      (sum, pkg) => sum + (pkg.gross_weight || 0), 0
    );

    const { data: port } = await supabase
      .from('zen_ports')
      .select('country_code')
      .eq('id', validated.dest_port_id)
      .maybeSingle();

    const destCountryCode = validated.recipient_country_code || port?.country_code;

    if (!(totalWeight > 0 && destCountryCode)) {
    logger.warn(
      `[ORDER_RATE_SNAPSHOT] 중량 또는 목적지 국가 누락으로 스냅샷 생성 생략: orderId=${orderId}, totalWeight=${totalWeight}, destCountryCode=${destCountryCode ?? 'null'}`
    );
    return;
  }

    const estimate = await estimateFn({
      productId: product.id,
      destCountryCode,
      actualWeightKg: totalWeight,
      dimL: validated.packages[0]?.length,
      dimW: validated.packages[0]?.width,
      dimH: validated.packages[0]?.height,
      incoterms: validated.incoterms,
      agencyOrgId: agencyOrgId ?? undefined,
      shipperOrgId: profile.org_id,
      // TASK-B-412 (Ds_07 §5 기본안): 판정일 = 오더 등록일 — KST 날짜(Aiden R-01 권고 2).
      orderDate: toKstDateString(new Date()),
    });

    // TASK-B-370 (Issue #1420): 소유 검증 후 service_role로 기록(안전 뷰 전환 대응).
    const { data: orderOwner } = await supabase
      .from('zen_orders')
      .select('shipper_id, agency_org_id')
      .eq('id', orderId)
      .maybeSingle();
    if (!canWriteOrderRateSnapshot(profile, orderOwner)) {
      logger.warn(`[ORDER_RATE_SNAPSHOT] 스냅샷 쓰기 권한 없음 — 생성 생략: orderId=${orderId}, user=${(profile as any).id ?? 'unknown'}`);
      return;
    }

    const adminClient = await createAdminClient();
    const { error: snapError } = await adminClient
      .from('zen_order_rate_snapshots')
      .insert({
        order_id: orderId,
        applied_unit_price: estimate.platform.totalSellingPrice,
        applied_currency: estimate.platform.currency ?? 'USD',
        applied_rule: 'UPS_3TIER',
        metadata: estimate as unknown as Record<string, unknown>,
      });
    if (snapError) {
      logger.error('[SNAPSHOT] Failed to insert rate snapshot:', snapError);
    }
  } catch (err) {
    logger.error('[SNAPSHOT] Failed to save rate snapshot:', err);
  }
}

/**
 * 신규 하우스 오더를 생성합니다. (Header -> Packages -> Items 계층형 저장)
 */
export async function createOrder(payload: OrderRegistrationInput) {
  const { supabase, user, profile } = await validateUserAction();
  if (!profile) { logger.warn('[orders] profile not found'); throw new Error(await trError('profile_not_found')); }

  const validated = orderRegistrationSchema.parse(payload);
  if (validated.delivery_method === 'DIRECT') {
    delete (validated as any).pickup_location;
    delete (validated as any).pickup_contact_name;
    delete (validated as any).pickup_contact_tel;
  }

  // TASK-B-399 PR2 (Issue #1566): create는 기본 auto → company NULL. manual은 trim한 입력 원문 저장.
  // 일시적 모드 키는 RPC payload에서 제외한다(DB 미저장 계약).
  const rpcPayload: Record<string, unknown> = {
    ...validated,
    shipper_company: validated.shipper_company_mode === 'manual'
      ? (validated.shipper_company?.trim() || null)
      : null,
  };
  delete rpcPayload.shipper_company_mode;

  // TASK-B-336 (Issue #1247 / DEF-B-151): 미존재·비활성 ups_product_code는 오더 생성 전에 거부
  if (validated.transport_mode === 'UPS' && validated.ups_product_code) {
    await assertActiveUpsProduct(supabase, validated.ups_product_code);
  }

  const orderRepo = new OrderRepository(supabase);
  const { data: order, error: rpcError } = await orderRepo.createOrderViaRpc(rpcPayload as OrderRegistrationInput, user.id, profile.org_id as string);

  if (rpcError) {
    logger.error('createOrder: RPC create_order_atomic failed', rpcError);
    throw new Error(await trError('generic', { code: 'ORDER_CREATE' }));
  }

  const orderId = (order as any)?.id;
  if (!orderId) {
    logger.error('createOrder: RPC returned no order id');
    throw new Error(await trError('generic', { code: 'ORDER_CREATE' }));
  }

  // TASK-B-303 (Issue #1125): 등록(CREATE) 이력 기록 — 화이트리스트 핵심 필드만 new_data에 스냅샷
  const newDataSnapshot = extractOrderEditLogSnapshot(validated as unknown as Record<string, unknown>);

  // TASK-B-311 (Issue #1145): CREATE 시 화물 스냅샷 추가
  const cargoSnapshot = extractCargoSummarySnapshot(validated.packages as Record<string, unknown>[] | undefined);
  const newDataWithCargo = { ...newDataSnapshot, cargo_summary: cargoSnapshot };

  await supabase.from('zen_order_edit_log').insert({
    order_id: orderId,
    edited_by: profile.id,
    edited_at: new Date().toISOString(),
    order_status_at_edit: 'REGISTERED',
    action: 'CREATE',
    old_data: null,
    new_data: newDataWithCargo,
  });

  if (validated.transport_mode === 'UPS') {
    const adminClient = await createAdminClient();
    const { error: trackingConfigError } = await adminClient
      .from('zen_tracking_configs')
      .update({ provider_type: 'MANUAL', provider_name: 'MANUAL', tracking_no: null })
      .eq('order_id', orderId);
    if (trackingConfigError) {
      logger.error('[TRACKING_CONFIG] Failed to set UPS provider_type:', trackingConfigError);
    }
  }

  const updates: Record<string, unknown> = {};

  let resolvedAgencyOrgId: string | null = null;
  if (profile.org_id) {
    // TASK-B-412 (지시 8번 설계 보충 — #1595): 대리점 직접 오더 판정.
    // 등록자 role이 AGENCY면 자기 org를 agency로 지정한다. (현행은 화주 링크 기준 조회라
    // 대리점이 직접 등록하면 zen_agency_shippers 조회가 비어 agency_org_id가 null로 떨어졌고,
    // 수정·입고·정산 확정 3경로가 그 null을 그대로 읽었다 — 저장 지점은 등록 1곳이므로 이 분기로 해소.)
    // agency-settlement.ts의 기존 profile.role === 'AGENCY' 판정 패턴과 동일한 기준을 쓴다.
    // Aiden R-01 (PR #1635) 병합 전 필수: 이 저장 분기는 적용일 게이트와 묶인다 —
    // 게이트 OFF에서는 현행(링크 조회만)과 완전히 같아야 한다(청구 후보·집계가 바뀌지 않도록).
    // Jaison (21:37·22:1x): 판정일을 **KST**로 통일 — 스냅샷 견적(saveOrderRateSnapshot)은 이미
    // toKstDateString을 쓰므로, UTC로 두면 KST 00:00~09시 등록에서 "견적은 v2인데 대리점 블록은 미저장"으로 어긋난다.
    if (profile.role === USER_ROLES.AGENCY && isFuelRuleV2Applied(toKstDateString(new Date()))) {
      resolvedAgencyOrgId = profile.org_id;
    } else {
      const { data: agencyLink } = await supabase
        .from('zen_agency_shippers')
        .select('agency_org_id')
        .eq('shipper_org_id', profile.org_id)
        .eq('is_active', true)
        .maybeSingle();
      resolvedAgencyOrgId = agencyLink?.agency_org_id ?? null;
    }
    if (resolvedAgencyOrgId) {
      updates.agency_org_id = resolvedAgencyOrgId;
    }
  }

  // ups_product_code/incoterms는 RPC v5 INSERT에서 직접 저장 — 조건부 UPDATE 제거 (Issue #489)
  if (Object.keys(updates).length > 0) {
    const { error: updateError } = await supabase
      .from('zen_orders')
      .update(updates)
      .eq('id', orderId);
    if (updateError) {
      logger.error('[ORDER] Failed to update supplemental fields:', updateError);
    }
  }

  if (validated.transport_mode === 'UPS' && validated.ups_product_code) {
    await saveOrderRateSnapshot({ supabase, orderId, validated, profile, agencyOrgId: resolvedAgencyOrgId, estimateFn: (args: EstimateUpsFreightInput) => estimateUpsFreightCore(args, supabase) });
  }

  revalidatePath("/(dashboard)/orders", "page");
  revalidatePath("/(dashboard)/inventory", "page");
  return order;
}

/**
 * TASK-B-339 (Issue #1254): 숫자 정규화 — null·undefined·''·0·NaN을 모두 "비어 있음(=0)"으로,
 * '10' vs 10 같은 표기 차이도 같은 수로 취급한다.
 *   근거: 수정 화면 기본값(`edit-defaults.ts`)이 DB의 null 치수를 0으로 실어 보내고
 *   (`length: pkg.length ?? 0`), 폼 입력(valueAsNumber)이 그 0을 그대로 제출한다.
 *   null(DB) !== 0(폼)로 판정하면 값이 바뀌지 않았는데도 measured_at이 지워져 불필요한 재실측이 강제된다.
 *   (NONDOC 실측 패키지가 중량만 실측하고 치수가 비어 있는 경우 실제로 발생한다.)
 */
function normalizePackageNumber(value: unknown): number {
  const num = Number(value ?? 0);
  return Number.isFinite(num) ? num : 0;
}

/**
 * TASK-B-339 (Issue #1254 / 안전장치 ①): 실측 패키지의 5개 값(치수 3·중량·포장수)이 기존과 같은지.
 * 같을 때만 measured_at을 이월하고, 하나라도 다르면 이월하지 않아 패키지가 "미실측"이 된다.
 */
function measuredValuesUnchanged(
  previous: { length: number | null; width: number | null; height: number | null; gross_weight: number | null; packing_count: number | null },
  pkg: { length?: unknown; width?: unknown; height?: unknown; gross_weight?: unknown; packing_count?: unknown }
): boolean {
  return (
    normalizePackageNumber(previous.length) === normalizePackageNumber(pkg.length) &&
    normalizePackageNumber(previous.width) === normalizePackageNumber(pkg.width) &&
    normalizePackageNumber(previous.height) === normalizePackageNumber(pkg.height) &&
    normalizePackageNumber(previous.gross_weight) === normalizePackageNumber(pkg.gross_weight) &&
    normalizePackageNumber(previous.packing_count) === normalizePackageNumber(pkg.packing_count)
  );
}

/**
 * TASK-B-339 (Issue #1254 / 안전장치 ②): 타임스탬프 정규화 — DB·폼이 표기 방식이 달라도
 * 같은 시각이면 같다고 본다 (ISO/PostgreSQL 표기 혼용 방지).
 */
function normalizeIsoTimestamp(value: unknown): string | null {
  if (!value) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString();
}

/**
 * [WBS 2.1 / Ds-11 3.7] 기존 오더를 수정하고 인벤토리를 재조정합니다.
 */
export async function updateOrder(orderId: string, payload: OrderRegistrationInput) {
  const { supabase, profile } = await validateUserAction();
  if (!profile) { logger.warn('[orders] profile not found'); throw new Error(await trError('profile_not_found')); }

  const orderRepo = new OrderRepository(supabase);

  const { data: order, error: fetchError } = await orderRepo.findById(orderId);
  if (fetchError || !order) {
    if (fetchError) logger.error('updateOrder: order lookup failed', fetchError);
    else logger.warn(`updateOrder: order not found (${orderId})`);
    throw new Error(await trError('order_not_found'));
  }

  const editScope = getOrderEditScope(order.status as OrderStatus, order.transport_mode ?? undefined);
  if (!editScope.editable) {
    logger.warn(`updateOrder: edit blocked by status ${order.status} (${orderId})`);
    throw new Error(await trError('order_edit_status_invalid', { status: String(order.status) }));
  }

  // TASK-B-339 (Issue #1254): UPS 등록(활성 라벨) 후에는 수정 불가 — 상태와 무관하게 최우선.
  //   UI가 숨겼거나 구버전 화면이 있어도 서버가 막는다. DB error는 hasActiveUpsLabel이 throw한다.
  if (order.transport_mode === 'UPS') {
    const availability = getUpsEditAvailability(
      order.status as OrderStatus,
      await hasActiveUpsLabel(supabase, orderId)
    );
    if (!availability.editable) {
      logger.warn(`updateOrder: UPS edit unavailable (${orderId}) — ${availability.message}`);
      throw new Error(await trError(
        availability.reason === 'UPS_REGISTERED' ? 'ups_edit_registered_locked' : 'ups_edit_status_locked',
      ));
    }
  }

  const { data: oldItems } = await orderRepo.getItemsByOrderId(orderId);

  const validated = orderRegistrationSchema.parse(payload);

  // TASK-B-399 PR2 (Issue #1566): 모드 미전달 호출은 shipper_company 키를 headerData에서
  // 제외해 기존 저장값을 보존한다. auto 명시 시 NULL, manual은 trim한 입력 원문을 저장한다.
  // Zod 기본값('auto')은 전달 여부를 지우므로 원본 payload의 키 존재 여부로 판단한다.
  const shipperCompanyModeProvided = Object.prototype.hasOwnProperty.call(
    payload as object, 'shipper_company_mode',
  );

  // TASK-B-336 (Issue #1247 / DEF-B-151): UPS 상품코드가 기존 저장값과 다르게 지정될 때만 검증
  //   (레거시 오더 수정 차단 방지 — 기존 코드가 비활성/미존재여도 그대로 두면 통과)
  const effectiveTransportMode = editScope.lockTransportMode ? order.transport_mode : validated.transport_mode;
  if (
    effectiveTransportMode === 'UPS' &&
    validated.ups_product_code &&
    validated.ups_product_code !== order.ups_product_code
  ) {
    await assertActiveUpsProduct(supabase, validated.ups_product_code);
  }

  // TASK-B-284 (Issue #1070): WAREHOUSED+UPS 부분 수정 — shipper_id/transport_mode는 항상 잠금
  const headerData: Record<string, unknown> = {
    order_type: validated.order_type,
    shipper_id: editScope.lockShipperId ? order.shipper_id : validated.shipper_id,
    shipper_name: validated.shipper_name, // TASK-B-295 (Issue #1100)
    origin_port_id: validated.origin_port_id,
    dest_port_id: validated.dest_port_id,
    description: validated.description,
    shipper_contact_name: validated.shipper_contact_name,
    shipper_contact_phone: validated.shipper_contact_phone,
    recipient_name: validated.recipient_name,
    recipient_company: validated.recipient_company,
    recipient_address: validated.recipient_address,
    recipient_phone: validated.recipient_phone,
    recipient_zipcode: validated.recipient_zipcode,
    recipient_pccc: validated.recipient_pccc,
    recipient_email: validated.recipient_email,
    delivery_notes: validated.delivery_notes,
    transport_mode: editScope.lockTransportMode ? order.transport_mode : validated.transport_mode,
    estimated_cost: validated.estimated_cost,
    delivery_method: validated.delivery_method ?? 'DIRECT',
    pickup_location: validated.delivery_method === 'PICKUP' ? (validated.pickup_location ?? null) : null,
    pickup_contact_name: validated.delivery_method === 'PICKUP' ? (validated.pickup_contact_name ?? null) : null,
    pickup_contact_tel: validated.delivery_method === 'PICKUP' ? (validated.pickup_contact_tel ?? null) : null,
    pickup_country_code: validated.delivery_method === 'PICKUP' ? (validated.pickup_country_code ?? null) : null,
    pickup_state_province: validated.delivery_method === 'PICKUP' ? (validated.pickup_state_province ?? null) : null,
    pickup_city: validated.delivery_method === 'PICKUP' ? (validated.pickup_city ?? null) : null,
    pickup_address: validated.delivery_method === 'PICKUP' ? (validated.pickup_address ?? null) : null,
    pickup_address_detail: validated.delivery_method === 'PICKUP' ? (validated.pickup_address_detail ?? null) : null,
    pickup_zipcode: validated.delivery_method === 'PICKUP' ? (validated.pickup_zipcode ?? null) : null,
    shipper_address: validated.shipper_address,
    shipper_address_english: validated.shipper_address_english,
    shipper_country_code: validated.shipper_country_code,
    shipper_state_province: validated.shipper_state_province,
    shipper_city: validated.shipper_city,
    shipper_address_detail: validated.shipper_address_detail,
    shipper_address_detail_english: validated.shipper_address_detail_english,
    shipper_zipcode: validated.shipper_zipcode,
    shipper_biz_no: validated.shipper_biz_no,
    recipient_country_code: validated.recipient_country_code,
    recipient_state_province: validated.recipient_state_province,
    recipient_city: validated.recipient_city,
    recipient_address_local: validated.recipient_address_local,
    recipient_address_detail: validated.recipient_address_detail,
    ups_product_code: validated.ups_product_code,
    incoterms: validated.incoterms,
    ups_service_family: validated.ups_service_family,
  };

  // TASK-B-399 PR2 (Issue #1566): §3 키 처리 표 — 미전달=키 제외(보존) / auto=NULL / manual=원문.
  if (shipperCompanyModeProvided) {
    headerData.shipper_company = validated.shipper_company_mode === 'manual'
      ? (validated.shipper_company?.trim() || null)
      : null;
  }

  // TASK-B-303 (Issue #1125): 수정(UPDATE) 이력 기록 — 화이트리스트 핵심 필드만 old/new 스냅샷.
  //   order(수정 전 원본, findById select('*')) vs headerData(신규 값) 비교.
  //   기존 WAREHOUSED+UPS 한정 auditEdit 블록(3개 컬럼만 기록)을 전면 대체 —
  //   저장 자체는 createOrder/updateOrder 공용이므로 전체 오더에 대해 동일하게 수행한다.
  const oldDataSnapshot = extractOrderEditLogSnapshot(order as Record<string, unknown>);
  const newDataSnapshot = extractOrderEditLogSnapshot(headerData as Record<string, unknown>);

  // TASK-B-311 (Issue #1145): 화물 스GMEM샷 — 패키지/품목 변경 이력용
  //   기존 패키지+품목(삭제 전)과 새 패키지+품목(저장 후)의 요약 스냅샷을 old/new_data에 추가
  //   oldItemsFull은 package_id를 포함한 전체 품목 조회 (인벤토리 diff용 oldItems와 별개)
  const { data: oldPackagesRaw } = await orderRepo.getPackagesByOrderId(orderId);
  const { data: oldItemsFull } = await orderRepo.getItemsFullByOrderId(orderId);
  const oldPackages = (oldPackagesRaw ?? []).map((pkg) => ({
    ...pkg,
    items: (oldItemsFull ?? []).filter((item: any) => item.package_id === pkg.id),
  }));
  const oldCargoSnapshot = extractCargoSummarySnapshot(oldPackages as Record<string, unknown>[]);

  // TASK-B-367 (#1377): SETTLED & editable 상태에서 중량·치수 변경 차단 (모든 쓰기 전).
  await assertSettledCargoEditAllowed(
    (order as any).cost_settlement_status === 'SETTLED', oldPackagesRaw ?? [], validated.packages as any,
  );

  // TASK-B-339 (Issue #1254 / 안전장치 ②): 낡은 폼 덮어쓰기 방지(낙관적 동시성).
  //   잠금이 풀리면서 화주가 실측값을 수정할 수 있게 되었으므로, 화면을 열어둔 사이 창고가 실측/재실측한
  //   경우를 감지해 저장을 거부한다. 폼이 실어 보낸 measured_at(화면 로드 시점)과 DB의 현재 measured_at이
  //   다르면 이미 갱신된 것이다.
  //   measured_at을 아예 보내지 않은 payload(레거시/형식 미포함)는 비교 대상이 아니므로 건너뛴다.
  const previousPackagesById = new Map<string, any>();
  (oldPackagesRaw ?? []).forEach((p: any) => {
    if (p?.id) previousPackagesById.set(p.id, p);
  });
  for (const pkg of validated.packages ?? []) {
    if (pkg.measured_at === undefined || !pkg.id) continue;
    const previous = previousPackagesById.get(pkg.id);
    if (!previous?.measured_at) continue;
    if (normalizeIsoTimestamp(previous.measured_at) !== normalizeIsoTimestamp(pkg.measured_at)) {
      logger.warn(`updateOrder: measurements changed in warehouse (${orderId})`);
      throw new Error(await trError('measurements_stale'));
    }
  }

  // 이력 기록은 패키지 업데이트 후에 수행 (헤더+화물 변경을 단일 레코드로 기록)
  await orderRepo.updateHeader(orderId, headerData);

  // TASK-B-284 (Issue #1070): 실측(measured_at)된 패키지의 치수/무게는 보호 —
  //   WAREHOUSED+UPS 부분 수정에서 화주가 보낸 새 값으로 덮어쓰지 않는다.
  const existingPackages = await orderRepo.getPackagesByOrderId(orderId);
  const measuredById = new Map<string, { length: number | null; width: number | null; height: number | null; gross_weight: number | null; packing_count: number | null; measured_at: string | null }>();
  (existingPackages.data ?? []).forEach((p: any) => {
    if (p.measured_at) {
      measuredById.set(p.id, {
        length: p.length ?? null,
        width: p.width ?? null,
        height: p.height ?? null,
        gross_weight: p.gross_weight ?? null,
        packing_count: p.packing_count ?? null,
        measured_at: p.measured_at,
      });
    }
  });

  // TASK-B-286 (Issue #1075 / DEF-B-056): delete 실패도 조용히 넘기지 않고 명시적 throw
  const { error: delItemsErr } = await orderRepo.deleteItemsByOrderId(orderId);
  if (delItemsErr) {
    logger.error('updateOrder: existing items delete failed', delItemsErr);
    throw new Error(await trError('generic', { code: 'ORDER_ITEM_SAVE' }));
  }

  const { error: delPkgsErr } = await orderRepo.deletePackagesByOrderId(orderId);
  if (delPkgsErr) {
    logger.error('updateOrder: existing packages delete failed', delPkgsErr);
    throw new Error(await trError('generic', { code: 'ORDER_PACKAGE_SAVE' }));
  }

  if (validated.packages && validated.packages.length > 0) {
    for (const pkg of validated.packages) {
      const previousMeasured = !!pkg.id ? measuredById.get(pkg.id) : undefined;

      // TASK-B-284 (Issue #1070): 잠금 스코프에서는 실측값을 그대로 유지 (다른 스코프 호환용 —
      //   WAREHOUSED+UPS는 TASK-B-339에서 lockMeasuredPackageDims=false가 되어 자연히 비활성)
      const isMeasuredLocked = editScope.lockMeasuredPackageDims && !!previousMeasured;

      // TASK-B-339 (Issue #1254 / 안전장치 ①): 잠금이 풀렸더라도 실측값은 5개 값(치수 3·중량·포장수)이
      //   모두 기존과 같을 때만 measured_at을 이월한다. 하나라도 바뀌면 이월하지 않으므로 패키지는
      //   "미실측" 상태가 되어 창고가 재실측해야 한다 (화주의 낡은 값이 실측값으로 남는 것을 차단).
      const keepMeasuredAt =
        isMeasuredLocked || (!!previousMeasured && measuredValuesUnchanged(previousMeasured, pkg));
      const measured = keepMeasuredAt ? previousMeasured : undefined;

      const { data: packageData, error: pkgError } = await orderRepo.insertPackage({
        order_id: orderId,
        packing_unit: pkg.packing_unit,
        packing_count: keepMeasuredAt ? (measured?.packing_count ?? pkg.packing_count) : pkg.packing_count,
        physical_box_count: pkg.physical_box_count ?? 1,
        length: keepMeasuredAt ? measured?.length : pkg.length,
        width: keepMeasuredAt ? measured?.width : pkg.width,
        height: keepMeasuredAt ? measured?.height : pkg.height,
        gross_weight: keepMeasuredAt ? measured?.gross_weight : pkg.gross_weight,
        volume: pkg.volume,
        special_cargo_type: pkg.special_cargo_type ?? 'NONE',
        content_type: pkg.content_type ?? 'GENERAL',
        domestic_ref_no: pkg.domestic_ref_no ?? null,
        ...(keepMeasuredAt && measured?.measured_at ? { measured_at: measured.measured_at } : {}),
      });

      // TASK-B-286 (Issue #1075 / DEF-B-056): 조용한 실패 금지 — 패키지 insert 실패 시 명시적 throw
      if (pkgError || !packageData) {
        logger.error('updateOrder: package insert failed', pkgError);
        throw new Error(await trError('generic', { code: 'PACKAGE_SAVE' }));
      }

      if (pkg.items && pkg.items.length > 0) {
        const itemsToInsert = pkg.items.map(item => ({
          order_id: orderId,
          package_id: packageData.id,
          sku_code: item.sku_code,
          item_name: item.item_name,
          quantity: item.quantity,
          unit_price: item.unit_price,
          currency: item.currency || 'USD',
          hs_code: item.hs_code,
          item_packing_unit: item.item_packing_unit,
          // TASK-B-421: 원산지 — 스키마가 빈 값을 KOR로 채우므로 항상 값이 있다.
          country_origin: item.country_origin ?? 'KOR',
        }));

        const { error: itemsErr } = await orderRepo.insertItems(itemsToInsert);
        // TASK-B-286 (Issue #1075 / DEF-B-056): 아이템 insert 실패 시 명시적 throw —
        //   RLS 정책 부재 등으로 조용히 소실되지 않도록 방어
        if (itemsErr) {
          logger.error('updateOrder: item insert failed', itemsErr);
          throw new Error(await trError('generic', { code: 'ITEM_SAVE' }));
        }
      }
    }
  }

  const itemDiffs: { sku: string; diff: number }[] = [];
  const newItems: any[] = [];
  validated.packages.forEach(p => newItems.push(...p.items));

  const allSkus = Array.from(new Set([
    ...(oldItems?.map(i => i.sku_code) || []),
    ...newItems.map(i => i.sku_code)
  ])).filter(Boolean) as string[];

  for (const sku of allSkus) {
    const oldQty = oldItems?.filter(i => i.sku_code === sku).reduce((sum, i) => sum + i.quantity, 0) || 0;
    const newQty = newItems.filter(i => i.sku_code === sku).reduce((sum, i) => sum + i.quantity, 0) || 0;
    const diff = newQty - oldQty;
    if (diff !== 0) {
      itemDiffs.push({ sku, diff });
    }
  }

  if (itemDiffs.length > 0) {
    await syncInventoryFromOrder(orderId, 'UPDATED', itemDiffs);
  }

  // TASK-B-311 (Issue #1145): 패키지/품목 변경 이력 기록
  //   패키지 삭제 후 재insert된 새 패키지+품목의 스냅샷 추출
  const { data: updatedPackagesRaw } = await orderRepo.getPackagesByOrderId(orderId);
  const { data: updatedItems } = await orderRepo.getItemsFullByOrderId(orderId);
  const updatedPackages = (updatedPackagesRaw ?? []).map((pkg) => ({
    ...pkg,
    items: (updatedItems ?? []).filter((item) => item.package_id === pkg.id),
  }));
  const newCargoSnapshot = extractCargoSummarySnapshot(updatedPackages as Record<string, unknown>[]);

  // 헤더 변경이 있으면 이력 기록 (화물 변경만으로는 별도 로그 생성하지 않음 — 기존 정책 유지)
  const hasHeaderChanges = ORDER_EDIT_LOG_CORE_FIELDS.some(
    (f) => JSON.stringify(oldDataSnapshot[f]) !== JSON.stringify(newDataSnapshot[f])
  );
  const hasCargoChanges = JSON.stringify(oldCargoSnapshot) !== JSON.stringify(newCargoSnapshot);

  if (hasHeaderChanges || hasCargoChanges) {
    // TASK-B-311: 화물 스냅샷을 old/new_data에 추가 (헤더 또는 화물 변경 시 기록)
    const finalOldData = { ...oldDataSnapshot, cargo_summary: oldCargoSnapshot };
    const finalNewData = { ...newDataSnapshot, cargo_summary: newCargoSnapshot };

    await supabase.from('zen_order_edit_log').insert({
      order_id: orderId,
      edited_by: profile.id,
      edited_at: new Date().toISOString(),
      order_status_at_edit: order.status,
      action: 'UPDATE',
      old_data: finalOldData,
      new_data: finalNewData,
    });
  }

  // TASK-B-339 (Issue #1254 / 안전장치 ③): UPS 오더는 수정 후 운임 스냅샷 갱신 —
  //   중량·치수가 바뀌어도 스냅샷이 낡은 채 남는 결함(③) 방지. 실패해도 수정 저장은 롤백하지 않고 기록만.
  //   판정은 반드시 "수정 후" 운송수단(effectiveTransportMode) 기준 —
  //   수정 전 원본(order.transport_mode)으로 보면 UPS→비UPS는 불필요하게 갱신하고,
  //   비UPS→UPS는 갱신을 놓쳐 스냅샷이 없는 채 남는다.
  if (effectiveTransportMode === 'UPS') {
    try {
      await refreshUpsRateSnapshot({ supabase, orderId, profile, estimateFn: (args: EstimateUpsFreightInput) => estimateUpsFreightCore(args, supabase) });
    } catch (err) {
      logger.error('[ORDER_UPDATE] UPS 운임 스냅샷 갱신 실패(수정 저장은 유지):', err);
    }
  }

  revalidatePath("/(dashboard)/orders", "page");
  revalidatePath(`/(dashboard)/orders/${orderId}`, "page");
  return { success: true };
}

/**
 * 주문 목록을 조회합니다. (v2 수취인명 검색 지원)
 */
export async function getOrders({
  page = 1,
  pageSize,
  status,
  order_type,
  transport_mode,
  search,
  preloaded,
}: {
  page?: number;
  pageSize?: number;
  status?: string;
  order_type?: string;
  transport_mode?: string;
  search?: string;
  // TASK-1149 (Issue #1229, DEF-142): 호출자가 이미 인증을 마친 경우
  // (예: orders/page.tsx의 requireAuth 결과) 전달받아 내부
  // validateUserAction() 재조회(getUser+profile)를 생략한다.
  // 옵션 파라미터라 기존 호출부는 100% 기존 동작 유지.
  preloaded?: { user: any; profile: any; supabase: any };
} = {}) {
  // preloaded가 있으면 재조회 생략, 없으면 기존 경로 그대로
  const auth = preloaded ?? await validateUserAction();
  const { supabase, profile, user } = auth;

  const orderRepo = new OrderRepository(supabase);
  const adminRepo = new AdminRepository(supabase);

  let effectivePageSize = pageSize || 20;
  const { data: setting } = await adminRepo.findSettingByKey("default_page_size");
  if (setting) effectivePageSize = parseInt(setting.setting_value, 10);

  if (!profile) { logger.warn('[orders] profile not found'); throw new Error(await trError('profile_not_found')); }

  const userProfile = profile as any;
  const shipperId = userProfile.role === USER_ROLES.CORPORATE ? userProfile.org_id : undefined;
  const createdBy = userProfile.role === USER_ROLES.INDIVIDUAL ? user.id : undefined;

  const { data, error, count } = await orderRepo.findList({
    page,
    pageSize: effectivePageSize,
    status,
    order_type,
    transport_mode,
    search,
    shipperId,
    createdBy,
  });

  if (error) {
    logger.error('getOrders: list lookup failed', error);
    throw new Error(await trError('generic', { code: 'ORDER_LIST_LOOKUP' }));
  }

  return {
    orders: data || [],
    totalCount: count || 0,
    page,
    pageSize: effectivePageSize,
  };
}

/**
 * 주문 상세 정보를 조회합니다. (계층형 데이터 포함)
 */
export async function getOrderDetails(orderId: string) {
  const { supabase } = await validateUserAction();

  const orderRepo = new OrderRepository(supabase);

  const { data: order, error: orderError } = await orderRepo.findByIdWithRelations(orderId);
  if (orderError) {
    logger.error('getOrderDetails: order lookup failed', orderError);
    throw new Error(await trError('generic', { code: 'ORDER_DETAIL_LOOKUP' }));
  }

  const { data: packages, error: pkgError } = await orderRepo.getPackagesByOrderId(orderId);
  if (pkgError) {
    logger.error('getOrderDetails: package lookup failed', pkgError);
    throw new Error(await trError('generic', { code: 'ORDER_DETAIL_LOOKUP' }));
  }

  const { data: items, error: itemsError } = await orderRepo.getItemsFullByOrderId(orderId);
  if (itemsError) {
    logger.error('getOrderDetails: item lookup failed', itemsError);
    throw new Error(await trError('generic', { code: 'ORDER_DETAIL_LOOKUP' }));
  }

  const packagesWithItems = packages.map(pkg => ({
    ...pkg,
    items: items.filter(item => item.package_id === pkg.id),
  }));

  const totalGrossWeight = packagesWithItems.reduce((sum, pkg) => {
    return sum + (pkg.gross_weight || 0);
  }, 0);
  const totalVolume = packagesWithItems.reduce((sum, pkg) => {
    const vol = pkg.volume ?? (pkg.length && pkg.width && pkg.height
      ? (pkg.length * pkg.width * pkg.height) / 1000000
      : 0);
    return sum + vol;
  }, 0);

  return { ...order, packages: packagesWithItems, total_gross_weight: totalGrossWeight, total_volume: totalVolume };
}

/**
 * 오더의 상태를 업데이트하고 히스토리를 기록합니다.
 */
export async function updateOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
  reason?: string
) {
  const { supabase, user, profile } = await validateUserAction();
  if (!profile) { logger.warn('[orders] profile not found'); throw new Error(await trError('profile_not_found')); }

  const orderRepo = new OrderRepository(supabase);

  const { data: orderData } = await orderRepo.getMasterOrderId(orderId);
  if (orderData?.master_order_id) {
    logger.warn(`updateOrderStatus: bound to master order (${orderId})`);
    throw new Error(await trError('master_order_bound'));
  }

  const { data: currentOrder, error: fetchError } = await orderRepo.getStatus(orderId);
  if (fetchError || !currentOrder) {
    if (fetchError) logger.error('updateOrderStatus: order lookup failed', fetchError);
    else logger.warn(`updateOrderStatus: order not found (${orderId})`);
    throw new Error(await trError('order_not_found'));
  }

  if (currentOrder.status === OrderStatus.REGISTERED && nextStatus === OrderStatus.SCHEDULED && currentOrder.transport_mode !== 'UPS') {
    const orderCheck = await supabase
      .from('zen_orders')
      .select('route_option_id')
      .eq('id', orderId)
      .maybeSingle();
    const routeOptionId = orderCheck?.data?.route_option_id;
    if (!routeOptionId) {
      logger.warn(`updateOrderStatus: route required for SCHEDULED (${orderId})`);
      throw new Error(await trError('route_required_for_scheduled'));
    }
  }

  const validation = canChangeStatus(
    currentOrder.status as OrderStatus,
    nextStatus,
    profile.role as UserRole,
  );

  if (!validation.allowed) {
    logger.warn(`updateOrderStatus: transition denied — ${validation.message ?? 'no reason'} (${orderId})`);
    throw new Error(await trError('status_change_denied'));
  }

  // 3. 트랜잭션 처리 (RPC 호출)
  const { error: rpcError } = await supabase.rpc("update_order_status_atomic", {
    p_order_id: orderId,
    p_prev_status: currentOrder.status,
    p_next_status: nextStatus,
    p_reason: reason || null,
    p_user_id: user.id,
  });

  if (rpcError) {
    logger.error('updateOrderStatus: RPC update failed', rpcError);
    throw new Error(await trError('generic', { code: 'ORDER_UPDATE' }));
  }

  await Promise.all([
    // TASK-B-381 PR-3 (§2-4): RELEASED 분기에서 UPS는 자동 인보이스 생성 대신 신규 정산마감 경로를 사용한다.
    nextStatus === OrderStatus.RELEASED && currentOrder?.transport_mode !== 'UPS'
      ? generateInvoicesForOrder(orderId).catch(financeError => {
          logger.error("[CRITICAL] Finance automation failed during release:", financeError);
        })
      : Promise.resolve(),
    import("@/app/actions/notifications").then(async ({ triggerStatusChangeNotification }) => {
      await triggerStatusChangeNotification(orderId, nextStatus);
    }).catch(notifError => {
      logger.error("[ERROR] Notification trigger failed:", notifError);
    }),
    currentOrder?.transport_mode
      ? generateTrackingHistory(supabase, orderId, nextStatus, currentOrder.transport_mode).catch(trackError => {
          logger.error("[ERROR] Tracking simulation failed:", trackError);
        })
      : Promise.resolve(),
  ]);

  revalidatePath("/(dashboard)/orders", "page");
  revalidatePath(`/(dashboard)/orders/${orderId}`, "page");

  return { success: true };
}

/**
 * [WBS 2.2] 마스터 오더를 생성하고 하우스 오더들을 바인딩합니다.
 */
export async function createMasterOrder(payload: {
  houseOrderIds: string[];
  carrier_id?: string;
  vessel_flight_no?: string;
  origin_port_id?: string;
  dest_port_id?: string;
  remarks?: string;
}) {
  const { supabase, user } = await validateUserAction();

  const orderRepo = new OrderRepository(supabase);

  const master_no = await generateMasterOrderNo(supabase);

  const { data: stats, error: statsError } = await orderRepo.getOrdersAggregation(payload.houseOrderIds);
  if (statsError) {
    logger.error('createMasterOrder: aggregation failed', statsError);
    throw new Error(await trError('generic', { code: 'MASTER_ORDER_CREATE' }));
  }

  const { data: master, error: masterError } = await orderRepo.insertMasterOrder({
    master_no,
    status: 'CREATED',
    total_house_count: payload.houseOrderIds.length,
    total_gross_weight: stats?.[0]?.total_weight || 0,
    total_volume: stats?.[0]?.total_volume || 0,
    carrier_id: payload.carrier_id,
    vessel_flight_no: payload.vessel_flight_no,
    origin_port_id: payload.origin_port_id,
    dest_port_id: payload.dest_port_id,
    remarks: payload.remarks,
    created_by: user.id,
  });

  if (masterError) {
    logger.error('createMasterOrder: master insert failed', masterError);
    throw new Error(await trError('generic', { code: 'MASTER_ORDER_CREATE' }));
  }

  const { error: bindingError } = await orderRepo.bindHouseOrders(master.id, payload.houseOrderIds, OrderStatus.MASTERED);
  if (bindingError) {
    logger.error('createMasterOrder: binding failed', bindingError);
    throw new Error(await trError('generic', { code: 'MASTER_ORDER_CREATE' }));
  }

  revalidatePath("/(dashboard)/logistics/master", "page");
  return master;
}

/**
 * [WBS 2.2] 마스터 오더를 해체(Dissolve)합니다.
 */
export async function dissolveMasterOrder(masterId: string) {
  const { supabase, user } = await validateUserAction();

  const orderRepo = new OrderRepository(supabase);

  const { error } = await orderRepo.dissolveMasterOrderAtomic(masterId, user.id);
  if (error) {
    logger.error('dissolveMasterOrder: dissolution failed', error);
    throw new Error(await trError('generic', { code: 'MASTER_ORDER_DISSOLVE' }));
  }

  revalidatePath("/(dashboard)/logistics/master", "page");
  return { success: true };
}

/**
 * [WBS 2.2] 마스터 오더 목록을 조회합니다.
 */
export async function getMasterOrders(page = 1, pageSize = 50) {
  const { supabase } = await validateUserAction();

  const orderRepo = new OrderRepository(supabase);
  const { data, error, count } = await orderRepo.findMastersList(page, pageSize);

  if (error) {
    logger.error('getMasterOrders: lookup failed', error);
    throw new Error(await trError('generic', { code: 'MASTER_ORDER_LIST_LOOKUP' }));
  }
  return { masterOrders: data || [], total: count || 0 };
}

/**
 * [WBS 2.2] 마스터에 바인딩 가능한 하우스 오더 목록을 조회합니다.
 */
export async function getPendingHouseOrders(page = 1, pageSize = 50) {
  const { supabase } = await validateUserAction();

  const orderRepo = new OrderRepository(supabase);
  const { data, error, count } = await orderRepo.findPendingHouseOrders(page, pageSize);

  if (error) {
    logger.error('getPendingHouseOrders: lookup failed', error);
    throw new Error(await trError('generic', { code: 'PENDING_HOUSE_LOOKUP' }));
  }
  return { orders: data || [], total: count || 0 };
}

/**
 * [WBS 2.2] 마스터 오더의 상태를 업데이트합니다.
 */
export async function updateMasterOrderStatus(
  masterId: string,
  nextStatus: string,
  reason?: string
) {
  const { supabase, user } = await validateUserAction();

  const orderRepo = new OrderRepository(supabase);

  const { data: master } = await orderRepo.findMasterById(masterId);
  const prevStatus = master?.status ?? null;

  const { error: updateError } = await orderRepo.updateMasterStatus(masterId, nextStatus, reason);
  if (updateError) {
    logger.error('updateMasterOrderStatus: update failed', updateError);
    throw new Error(await trError('generic', { code: 'MASTER_STATUS_UPDATE' }));
  }

  // IMP-051: Audit history (best-effort)
  void (async () => {
    const { error } = await supabase.from('zen_master_order_history').insert({
      master_order_id: masterId,
      prev_status: prevStatus,
      next_status: nextStatus,
      reason,
      changed_by: user.id,
    });
    if (error) logger.error('[AUDIT] Master order history insert failed:', error);
  })();

  if (nextStatus === 'CANCELED') {
    const { error: dissolveError } = await orderRepo.unbindHouseOrders(masterId, OrderStatus.REGISTERED);
    if (dissolveError) {
      logger.error("[ERROR] Auto-dissolve failed for master:", masterId, dissolveError);
    }
  }

  revalidatePath("/(dashboard)/logistics/master", "page");
  return { success: true };
}

/**
 * [WBS 2.2] 특정 마스터 오더 상세 정보와 소속된 하우스 오더 목록을 조회합니다.
 */
export async function getMasterOrderWithHouses(masterId: string, page = 1, pageSize = 50) {
  const { supabase } = await validateUserAction();

  const orderRepo = new OrderRepository(supabase);

  const { data: master, error: masterError } = await orderRepo.findMasterById(masterId);
  if (masterError || !master) {
    if (masterError) logger.error('getMasterOrderWithHouses: master lookup failed', masterError);
    else logger.warn(`getMasterOrderWithHouses: master not found (${masterId})`);
    throw new Error(await trError('not_found'));
  }

  const { data: houses, error: housesError, count } = await orderRepo.findHousesByMasterId(masterId, page, pageSize);
  if (housesError) {
    logger.error('getMasterOrderWithHouses: house lookup failed', housesError);
    throw new Error(await trError('generic', { code: 'LINKED_HOUSES_LOOKUP' }));
  }

  return {
    ...master,
    houses: houses || [],
    totalHouses: count || 0,
  };
}

/**
 * [WBS 2.1 / IMP-050] HELD 상태의 오더가 HELD로 전이되기 직전의 상태를 조회합니다.
 */
export async function getHeldPreviousStatus(orderId: string) {
  const { supabase } = await validateUserAction();
  const orderRepo = new OrderRepository(supabase);
  const { data, error } = await orderRepo.getHeldPreviousStatus(orderId);
  if (error) {
    logger.error('Failed to get HELD previous status:', error);
    return null;
  }
  return data?.prev_status || null;
}

/**
 * 바코드(오더 번호) 또는 ID, 또는 Local Tracking No(패키지 domestic_ref_no)로 오더를 검색하고
 * 상세 품목 정보를 함께 조회합니다.
 */
export async function getOrderByBarcodeOrNo(barcodeOrNo: string) {
  const { supabase } = await validateUserAction();
  const orderRepo = new OrderRepository(supabase);

  // 1. UUID 형식인지 검사
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(barcodeOrNo);

  let orderId: string | null = null;

  if (isUuid) {
    orderId = barcodeOrNo;
  } else {
    const { data: byOrderNo } = await supabase
      .from('zen_orders')
      .select('id')
      .eq('order_no', barcodeOrNo)
      .maybeSingle();

    if (byOrderNo) {
      orderId = byOrderNo.id;
    } else {
      // 2차: Local Tracking No(domestic_ref_no)로 조회 — 패키지 단위 필드라 zen_order_packages에서 조회
      const { data: byLocalTracking } = await supabase
        .from('zen_order_packages')
        .select('order_id')
        .eq('domestic_ref_no', barcodeOrNo)
        .maybeSingle();

      if (byLocalTracking) {
        orderId = byLocalTracking.order_id;
      }
    }
  }

  if (!orderId) {
    return null;
  }

  const { data: order, error } = await supabase
    .from('zen_orders')
    .select(`
      *,
      shipper:zen_organizations!shipper_id(name),
      origin_port:zen_ports!origin_port_id(name, code),
      dest_port:zen_ports!dest_port_id(name, code),
      order_packages:zen_order_packages(id, order_id, packing_unit, packing_count, length, width, height, gross_weight, volume)
    `)
    .eq('id', orderId)
    .maybeSingle();

  if (error) {
    logger.error('Failed to fetch order by barcode:', error);
    throw new Error(await trError('generic', { code: 'ORDER_BARCODE_LOOKUP' }));
  }

  if (!order) {
    return null;
  }

  // 2. 관련 패키지 및 품목(items) 정보 조회
  const { data: items, error: itemsError } = await orderRepo.getItemsFullByOrderId(order.id);
  if (itemsError) {
    logger.error('Failed to fetch order items:', itemsError);
    throw new Error(await trError('generic', { code: 'ORDER_ITEMS_LOOKUP' }));
  }

  // 3. 현재 운임 스냅샷 조회 (예상운임 상시 표시용)
  const { data: rateSnapshot } = await supabase
    .from('zen_order_rate_snapshots_safe')
    .select('applied_unit_price, applied_currency')
    .eq('order_id', order.id)
    .order('snapshot_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  return {
    ...order,
    items: items || [],
    packages: (order as any).order_packages || [],
    currentFreight: rateSnapshot
      ? { amount: rateSnapshot.applied_unit_price, currency: rateSnapshot.applied_currency }
      : null,
  };
}

export interface PackageMeasurementUpdate {
  packageId: string;
  gross_weight?: number;
  length?: number;
  width?: number;
  height?: number;
}

export interface FreightEstimateResult {
  changed: boolean;
  oldFreight?: number;
  newFreight?: number;
  currency?: string;
}

// TASK-B-317: 외부(청구확정 팝업)에서 호출 가능하도록 export
export async function applyPackageMeasurements(
  supabase: any,
  profile: { id: string; email?: string | null; role?: string | null; org_id?: string | null },
  orderId: string,
  packageUpdates: PackageMeasurementUpdate[],
): Promise<FreightEstimateResult> {
  let weightVolumeChanged = false;
  let oldFreight: number | undefined;
  let newFreight: number | undefined;
  let currency: string | undefined;

  const { data: existingSnapshot } = await supabase
    .from('zen_order_rate_snapshots_safe')
    .select('metadata, applied_unit_price')
    .eq('order_id', orderId)
    .order('snapshot_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  const previousSnapshot = existingSnapshot;

  const { data: orderMeta } = await supabase
    .from('zen_orders')
    .select('status, transport_mode, ups_product_code, dest_port_id, recipient_country_code, incoterms, shipper_id, order_no, agency_org_id, created_at')
    .eq('id', orderId)
    .maybeSingle();

  // TASK-B-312 (Issue #1147): 실측 전 화물 스냅샷 조회 (old)
  const { data: oldPackagesRaw } = await supabase
    .from('zen_order_packages')
    .select('id, order_id, packing_unit, packing_count, length, width, height, gross_weight, volume, domestic_ref_no, intl_ref_no, remarks, measured_at, created_at')
    .eq('order_id', orderId);
  const { data: oldItemsFull } = await supabase
    .from('zen_order_items')
    .select('*')
    .eq('order_id', orderId);
  const oldPackages = (oldPackagesRaw ?? []).map((pkg: any) => ({
    ...pkg,
    items: (oldItemsFull ?? []).filter((item: any) => item.package_id === pkg.id),
  }));
  const oldCargoSnapshot = extractCargoSummarySnapshot(oldPackages as Record<string, unknown>[]);

  for (const pkg of packageUpdates) {
    const { data: currentPkg } = await supabase
      .from('zen_order_packages')
      .select('gross_weight, length, width, height')
      .eq('id', pkg.packageId)
      .maybeSingle();

    if (!currentPkg) continue;

    const changed =
      (pkg.gross_weight !== undefined && pkg.gross_weight !== currentPkg.gross_weight) ||
      (pkg.length !== undefined && pkg.length !== currentPkg.length) ||
      (pkg.width !== undefined && pkg.width !== currentPkg.width) ||
      (pkg.height !== undefined && pkg.height !== currentPkg.height);

    if (changed) {
      weightVolumeChanged = true;

      const updateData: Record<string, any> = { updated_at: new Date().toISOString() };
      if (pkg.gross_weight !== undefined) updateData.gross_weight = pkg.gross_weight;
      if (pkg.length !== undefined) updateData.length = pkg.length;
      if (pkg.width !== undefined) updateData.width = pkg.width;
      if (pkg.height !== undefined) updateData.height = pkg.height;
      // TASK-B-284 (Issue #1070): 실측 저장 시 measured_at 기록 — WAREHOUSED 단계에서
      // 이 패키지의 치수/무게를 화주 수정으로부터 보호하기 위한 기준이 된다.
      updateData.measured_at = new Date().toISOString();

      await supabase.from('zen_order_packages').update(updateData).eq('id', pkg.packageId);

      await supabase.from('order_status_history').insert({
        order_id: orderId,
        new_status: orderMeta?.status ?? null,
        changed_by: profile.id,
        reason: `[입고 측정 변경] ${pkg.packageId.substring(0, 8)}: 중량 ${currentPkg.gross_weight}kg→${pkg.gross_weight ?? currentPkg.gross_weight}kg, 크기 ${currentPkg.length}x${currentPkg.width}x${currentPkg.height}cm→${pkg.length ?? currentPkg.length}x${pkg.width ?? currentPkg.width}x${pkg.height ?? currentPkg.height}cm`,
      });
    }
  }

  if (weightVolumeChanged && orderMeta?.transport_mode === 'UPS' && orderMeta.ups_product_code) {
    try {
      const { data: packages } = await supabase
        .from('zen_order_packages')
        .select('gross_weight, length, width, height')
        .eq('order_id', orderId);

      if (packages && packages.length > 0) {
        const totalWeight = packages.reduce((sum: number, p: any) => sum + (p.gross_weight || 0), 0);

        const { data: product } = await supabase
          .from('zen_ups_products')
          .select('id')
          .eq('product_code', orderMeta.ups_product_code)
          .maybeSingle();

        let destCountryCode = orderMeta.recipient_country_code;
        if (!destCountryCode && orderMeta.dest_port_id) {
          const { data: port } = await supabase
            .from('zen_ports')
            .select('country_code')
            .eq('id', orderMeta.dest_port_id)
            .maybeSingle();
          destCountryCode = port?.country_code;
        }

        if (product && destCountryCode && totalWeight > 0) {
          const newEstimate = await estimateUpsFreightCore({
            productId: product.id,
            destCountryCode,
            actualWeightKg: totalWeight,
            dimL: packages[0]?.length,
            dimW: packages[0]?.width,
            dimH: packages[0]?.height,
            incoterms: orderMeta.incoterms,
            agencyOrgId: orderMeta.agency_org_id,
            shipperOrgId: orderMeta.shipper_id,
            // TASK-B-412 (Ds_07 §5 기본안): 입고 재계산도 오더 등록일 기준 규칙을 승계한다 — KST 날짜.
            orderDate: toKstDateString(orderMeta.created_at),
          }, supabase);

          if (canWriteOrderRateSnapshot(profile, orderMeta)) {
            const adminClient = await createAdminClient();
            if (previousSnapshot) {
              const { error: snapUpdateError } = await adminClient
                .from('zen_order_rate_snapshots')
                .update({
                  applied_unit_price: newEstimate.platform.totalSellingPrice,
                  metadata: newEstimate as unknown as Record<string, unknown>,
                })
                .eq('order_id', orderId);
              if (snapUpdateError) {
                logger.error('[INBOUND] Failed to update rate snapshot:', snapUpdateError);
              }
            } else {
              const { error: snapInsertError } = await adminClient
                .from('zen_order_rate_snapshots')
                .insert({
                  order_id: orderId,
                  applied_unit_price: newEstimate.platform.totalSellingPrice,
                  applied_currency: newEstimate.platform.currency ?? 'USD',
                  applied_rule: 'UPS_3TIER',
                  metadata: newEstimate as unknown as Record<string, unknown>,
                });
              if (snapInsertError) {
                logger.error('[INBOUND] Failed to insert rate snapshot:', snapInsertError);
              }
            }
          } else {
            logger.warn(`[INBOUND] 스냅샷 쓰기 권한 없음 — 갱신 생략: orderId=${orderId}, user=${profile.id}`);
          }

          oldFreight = previousSnapshot?.metadata?.platform?.totalSellingPrice || 0;
          newFreight = newEstimate.platform.totalSellingPrice;
          currency = newEstimate.platform.currency ?? 'USD';

          if (oldFreight !== newFreight) {
            try {
              const { data: shipper } = await supabase
                .from('zen_organizations')
                .select('name')
                .eq('id', orderMeta.shipper_id)
                .maybeSingle();

              if (shipper) {
                await import('@/lib/notifications/email').then(mod =>
                  mod.sendFreightChangeEmail({
                    email: profile.email || '',
                    shipperName: shipper.name || '화주',
                    orderNo: orderMeta.order_no || orderId.substring(0, 8),
                    oldFreight: oldFreight!,
                    newFreight: newFreight!,
                    currency: currency ?? 'USD',
                    reason: `입고 시 부피/중량 재측정 (중량: ${totalWeight}kg)`,
                  })
                );
              }
            } catch (emailErr) {
              logger.warn('[INBOUND] Failed to send freight change email:', emailErr);
            }
          }
        }
      }
    } catch (snapErr) {
      logger.error('[INBOUND] Failed to recalculate rate snapshot:', snapErr);
    }
  }

  // TASK-B-312 (Issue #1147): 실측 후 화물 스냅샷 조회 (new) + 이력 기록
  if (weightVolumeChanged) {
    const { data: newPackagesRaw } = await supabase
      .from('zen_order_packages')
      .select('id, order_id, packing_unit, packing_count, length, width, height, gross_weight, volume, domestic_ref_no, intl_ref_no, remarks, measured_at, created_at')
      .eq('order_id', orderId);
    const { data: newItemsFull } = await supabase
      .from('zen_order_items')
      .select('*')
      .eq('order_id', orderId);
    const newPackages = (newPackagesRaw ?? []).map((pkg: any) => ({
      ...pkg,
      items: (newItemsFull ?? []).filter((item: any) => item.package_id === pkg.id),
    }));
    const newCargoSnapshot = extractCargoSummarySnapshot(newPackages as Record<string, unknown>[]);

    // 화물 스냅샷이 변경되었으면 이력 기록
    if (!cargoSummaryEquals(oldCargoSnapshot, newCargoSnapshot)) {
      const oldDataSnapshot = extractOrderEditLogSnapshot({});
      const newDataSnapshot = extractOrderEditLogSnapshot({});
      await supabase.from('zen_order_edit_log').insert({
        order_id: orderId,
        edited_by: profile.id,
        edited_at: new Date().toISOString(),
        order_status_at_edit: orderMeta?.status ?? null,
        action: 'UPDATE',
        old_data: { ...oldDataSnapshot, cargo_summary: oldCargoSnapshot },
        new_data: { ...newDataSnapshot, cargo_summary: newCargoSnapshot },
      });
    }
  }

  return { changed: weightVolumeChanged, oldFreight, newFreight, currency };
}

/**
 * 오더를 입고 확정 처리(WAREHOUSED 상태로 변경)하고 검수 결과를 기록합니다.
 * 입고 시 부피/중량을 수정할 수 있으며, 변경 시 운임 스냅샷이 재계산됩니다.
 */
export async function confirmInbound(
  orderId: string,
  inspectStatus: 'NORMAL' | 'DAMAGED',
  note?: string,
  packageUpdates?: PackageMeasurementUpdate[]
) {
  const { supabase, profile } = await validateUserAction();
  if (!profile) { logger.warn('[orders] profile not found'); throw new Error(await trError('profile_not_found')); }

  const statusLabel = inspectStatus === 'NORMAL' ? '정상' : '손상';
  const formattedReason = `[검수: ${statusLabel}]${note ? ` ${note}` : ''}`;

  let freightEstimate: FreightEstimateResult | undefined;
  if (packageUpdates && packageUpdates.length > 0) {
    freightEstimate = await applyPackageMeasurements(supabase, profile, orderId, packageUpdates);
  }

  const result = await updateOrderStatus(orderId, OrderStatus.WAREHOUSED, formattedReason);
  return { ...result, freightEstimate };
}

/**
 * 입고 시 부피/중량 실측값만 별도로 저장합니다(상태 전이 없음).
 * UPS 오더의 경우 운임 스냅샷이 재계산됩니다.
 */
export async function saveInboundMeasurements(
  orderId: string,
  packageUpdates: PackageMeasurementUpdate[]
) {
  const { supabase, profile } = await validateUserAction();
  if (!profile) { logger.warn('[orders] profile not found'); throw new Error(await trError('profile_not_found')); }
  if (!packageUpdates || packageUpdates.length === 0) {
    logger.warn(`saveInboundMeasurements: no measurement changes (${orderId})`);
    return { success: false, error: await trError('inbound_no_measurement_changes') };
  }

  const freightEstimate = await applyPackageMeasurements(supabase, profile, orderId, packageUpdates);
  revalidatePath("/(dashboard)/warehouse/inbound", "page");
  return { success: true, freightEstimate };
}

/**
 * order_status_history.changed_by는 auth.users FK라 PostgREST가 zen_profiles를
 * 자동으로 embed하지 못한다(PGRST200) — 별도 조회 후 병합.
 */
export async function attachOperatorNames<T extends { changed_by: string | null }>(
  supabase: any,
  rows: T[]
): Promise<(T & { operator: { full_name: string } | null })[]> {
  const ids = [...new Set(rows.map((r) => r.changed_by).filter(Boolean))];
  if (ids.length === 0) {
    return rows.map((r) => ({ ...r, operator: null }));
  }

  const { data: profiles } = await supabase
    .from('zen_profiles')
    .select('id, full_name')
    .in('id', ids);

  const nameById = new Map((profiles || []).map((p: any) => [p.id, p.full_name]));

  return rows.map((r) => ({
    ...r,
    operator: r.changed_by && nameById.has(r.changed_by)
      ? { full_name: nameById.get(r.changed_by) as string }
      : null,
  }));
}

/**
 * 오늘 하루 동안의 입고(WAREHOUSED) 처리 이력을 조회합니다. (KST 기준)
 */
export async function getTodayInboundHistory() {
  const { supabase } = await validateUserAction();

  // KST(GMT+9) 기준 오늘 00:00:00 ~ 23:59:59 계산 후 UTC 변환
  const now = new Date();
  const todayKst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  todayKst.setUTCHours(0, 0, 0, 0);
  const startUtc = new Date(todayKst.getTime() - 9 * 60 * 60 * 1000).toISOString();
  todayKst.setUTCHours(23, 59, 59, 999);
  const endUtc = new Date(todayKst.getTime() - 9 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from('order_status_history')
    .select(`
      id,
      order_id,
      prev_status,
      next_status,
      reason,
      created_at,
      changed_by,
      order:zen_orders!order_id(
        order_no,
        shipper:zen_organizations!shipper_id(name)
      )
    `)
    .eq('next_status', 'WAREHOUSED')
    .gte('created_at', startUtc)
    .lte('created_at', endUtc)
    .order('created_at', { ascending: false });

  if (error) {
    logger.error('Failed to fetch today inbound history:', error);
    throw new Error(await trError('generic', { code: 'INBOUND_HISTORY_LOOKUP' }));
  }

  return attachOperatorNames(supabase, data || []);
}

/**
 * TASK-B-303 (Issue #1125): 오더 등록/수정 이력 조회 (zen_order_edit_log)
 * 시간 역순으로 반환하며 담당자명(zen_profiles.full_name)을 붙인다.
 */
export async function getOrderEditHistory(orderId: string) {
  const { supabase } = await validateUserAction();
  const { data, error } = await supabase
    .from('zen_order_edit_log')
    .select('id, action, old_data, new_data, order_status_at_edit, edited_by, edited_at')
    .eq('order_id', orderId)
    .order('edited_at', { ascending: false });
  if (error) {
    logger.error('getOrderEditHistory: lookup failed', error);
    throw new Error(await trError('generic', { code: 'ORDER_HISTORY_LOOKUP' }));
  }
  return attachOperatorNames(supabase, (data ?? []).map((r) => ({ ...r, changed_by: r.edited_by })));
}
