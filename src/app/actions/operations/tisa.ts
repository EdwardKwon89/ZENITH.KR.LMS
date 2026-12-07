"use server";

import { logger } from "@/lib/logger";
import { validateUserAction, checkPermission } from "@/lib/auth/guards";
import { createAdminClient } from "@/utils/supabase/server";
import { filterSnapshotMetaForRole, isAgencyDirectOrder } from "@/lib/ups/snapshot-role-filter";

export interface TisaSnapshotResult {
  id: string;
  orderId: string;
  rateCardId: string;
  versionNo: number;
  status: 'AUTO' | 'MANUAL';
  priority: number;
  baseAmount: number;
  currency: string;
  appliedReason?: string;
  validFrom: string;
  validTo: string;
  carrierCostAmount?: number;
  platformFeeAmount?: number;
  totalWeight: number;
  totalFreight: number;
  metadata?: Record<string, unknown>;
}


async function getTotalWeight(supabase: any, orderId: string): Promise<number> {
  const { data: packages } = await supabase
    .from("zen_order_packages")
    .select("gross_weight, packing_count")
    .eq("order_id", orderId);
  return (packages || []).reduce(
    (sum: number, p: any) => sum + (Number(p.gross_weight) || 0),
    0
  );
}

export async function getOrderRateSnapshot(orderId: string): Promise<TisaSnapshotResult | null> {
  const { supabase, profile } = await validateUserAction();
  if (!profile) throw new Error("Authentication required");

  const isAdmin = checkPermission(profile.role, "/admin");

  // 1. Query existing snapshot
  // TASK-B-412 PR-E (지시: "서버에서 역할별로 블록을 걸러 주세요"):
  //   safe view(DEF-157)는 platform 블록만 whitelist하므로 대리점·화주 탭의 agency/shipper 데이터가 없다.
  //   따라서 비관리자도 base table의 **metadata만** select한다(원가 컬럼 carrier_cost_amount·platform_fee_amount는
  //   미포함 — DEF-157 취지 유지). 어떤 블록을 내려줄지는 filterSnapshotMetaForRole이 서버에서 결정한다
  //   (TC-412-E2: 비관리자 응답에 원가 키·타 계층 블록 없음을 단언).
  //   주의: 조건부 인터폴레이션은 Supabase 타입 파서(ParserError)에 걸리므로 select를 분기한다.
  const { data: snapshot } = isAdmin
    ? await supabase
        .from("zen_order_rate_snapshots")
        .select(`
          id, rate_card_id, applied_unit_price, applied_currency,
          applied_rule, snapshot_at, is_manual, override_reason,
          carrier_cost_amount, platform_fee_amount, metadata
        `)
        .eq("order_id", orderId)
        .maybeSingle()
    : await supabase
        .from("zen_order_rate_snapshots")
        .select(`
          id, rate_card_id, applied_unit_price, applied_currency,
          applied_rule, snapshot_at, is_manual, override_reason,
          metadata
        `)
        .eq("order_id", orderId)
        .maybeSingle();

  if (snapshot) {
    // 2. Resolve rate card metadata (version_no, priority, valid_from, valid_to)
    const { data: rateCard } = snapshot.rate_card_id
      ? await supabase
          .from("zen_rate_cards_safe")
          .select("valid_from, valid_until")
          .eq("id", snapshot.rate_card_id)
          .maybeSingle()
      : { data: null };

    // 3. Resolve order metadata for fallback dates + 역할별 블록 판정용 소유 정보
    const { data: order } = await supabase
      .from("zen_orders")
      .select("created_at, shipper_id, agency_org_id")
      .eq("id", orderId)
      .maybeSingle();

    const totalWeight = await getTotalWeight(supabase, orderId);

    // TASK-B-412 PR-E: 역할별 블록 필터 (JSJung 확정 표) — non-admin은 여기서블록이 걸러진다.
    // Aiden R-01 (필수 1) 소유 검증: order가 조회되고(접근 가능)
    //   대리점은 order.agency_org_id === profile.org_id, 화주는 order.shipper_id === profile.org_id
    //   일 때만블록을 내려준다. 그 외에는 metadata를 비운다(null).
    const agencyOwner = !!order?.agency_org_id && order.agency_org_id === profile.org_id;
    const shipperOwner = !!order?.shipper_id && order.shipper_id === profile.org_id;
    const isAgencyRole = profile.role === "AGENCY" && agencyOwner;
    const isShipperRole = shipperOwner;
    const agencyDirect = isAgencyDirectOrder(order); // 공용 헬퍼 (PR-E·PR-B-415 동일 판정)
    const canExpose = isAdmin || (!!order && (agencyOwner || shipperOwner));
    const filteredMeta = canExpose
      ? filterSnapshotMetaForRole(
          (snapshot.metadata as Record<string, any> | null) ?? undefined,
          { isAdmin, isAgency: isAgencyRole, isShipper: isShipperRole, agencyDirect }
        )
      : null; // 소유 검증 실패(다른 조직·조회 불가) → 아무것도 반환하지 않음

    const result: TisaSnapshotResult = {
      id: snapshot.id || "",
      orderId,
      rateCardId: snapshot.rate_card_id || "N/A",
      versionNo: 1,
      status: snapshot.is_manual ? "MANUAL" : "AUTO",
      priority: 10,
      baseAmount: Number(snapshot.applied_unit_price ?? 0),
      currency: snapshot.applied_currency || "USD",
      appliedReason: snapshot.override_reason || undefined,
      validFrom: rateCard?.valid_from || order?.created_at || new Date().toISOString(),
      validTo: rateCard?.valid_until || "9999-12-31T23:59:59Z",
      totalWeight,
      totalFreight: totalWeight * Number(snapshot.applied_unit_price || 0),
      metadata: filteredMeta ?? undefined,
    };

    // 4. Role-based shape: only add admin fields for admin/manager users
    if (isAdmin) {
      result.carrierCostAmount =
        "carrier_cost_amount" in snapshot && snapshot.carrier_cost_amount
          ? Number(snapshot.carrier_cost_amount)
          : undefined;
      result.platformFeeAmount =
        "platform_fee_amount" in snapshot && snapshot.platform_fee_amount
          ? Number(snapshot.platform_fee_amount)
          : undefined;
    }

    return result;
  }

  // 5. No snapshot yet — check if route is selected
  const { data: routeData } = await supabase
    .from("zen_order_routes")
    .select("selected_option_id")
    .eq("order_id", orderId)
    .maybeSingle();

  // 5a. Route selected but no snapshot — trigger auto-capture
  if (routeData?.selected_option_id) {
    const { data: orderData } = await supabase
      .from("zen_orders")
      .select("carrier_id, origin_port_id, dest_port_id, shipper_id, agency_org_id, created_at, transport_mode")
      .eq("id", orderId)
      .maybeSingle();

    // Fallback: if carrier_id is NULL, read from route option segments
    if (orderData && !orderData.carrier_id) {
      const { data: option } = await supabase
        .from("zen_route_options")
        .select("segments")
        .eq("id", routeData.selected_option_id)
        .single();
      const segCarrierId = (option?.segments as any[])?.[0]?.carrier_id as string | undefined;
      if (segCarrierId) {
        const { data: carrier } = await supabase
          .from("zen_carriers")
          .select("org_id")
          .eq("id", segCarrierId)
          .single();
        orderData.carrier_id = carrier?.org_id || null;
      }
    }

    if (orderData) {
      // Aiden 확정 조건 ①: service_role 로 RPC/INSERT 를 수행하기 전에
      // 호출자의 역할·소유(화주 org / 배정 대리점)를 서버에서 명시 검증한다.
      const isShipperOrgMember = !!profile.org_id && orderData.shipper_id === profile.org_id;
      const isAgencyStakeholder = !!profile.org_id && orderData.agency_org_id === profile.org_id;
      if (!isAdmin && !isShipperOrgMember && !isAgencyStakeholder) {
        logger.warn(`[TISA] rate snapshot auto-capture denied: order=${orderId} user=${profile.id}`);
        return null;
      }

      // fn_get_best_matching_rate 는 SECURITY INVOKER 라서 화주 세션에서는
      // base 테이블 RLS(0행)로 매칭이 불가능하다. 위에서 접근 권한을 검증했으므로
      // RPC 실행과 스냅샷 기록만 service_role 클라이언트로 수행한다.
      const adminClient = await createAdminClient();
      const { data: rateResult } = await adminClient.rpc("fn_get_best_matching_rate", {
        p_carrier_id: orderData.carrier_id,
        p_origin_port: orderData.origin_port_id,
        p_dest_port: orderData.dest_port_id,
        p_service_type: orderData.transport_mode,
        p_customer_id: orderData.shipper_id,
        p_reference_date: orderData.created_at,
      });

      if (rateResult && rateResult.length > 0) {
        const match = rateResult[0] as any;

        // RPC 반환에는 carrier_cost 가 포함되지만, 응답(result)에는 관리자에게만
        // 노출한다(비관리자 경로에서는 어떤 필드로도 반환하지 않는다).
        const { data: inserted } = await adminClient
          .from("zen_order_rate_snapshots")
          .insert({
            order_id: orderId,
            rate_card_id: match.id,
            applied_unit_price: match.unit_price,
            applied_currency: match.currency,
            applied_rule: "AUTO",
            snapshot_at: new Date().toISOString(),
            carrier_cost_amount: match.carrier_cost,
          })
          .select("id, applied_unit_price, applied_currency, carrier_cost_amount, platform_fee_amount, override_reason, is_manual, metadata")
          .single();

        if (inserted) {
          const totalWeight = await getTotalWeight(supabase, orderId);

          const result: TisaSnapshotResult = {
            id: inserted.id,
            orderId,
            rateCardId: match.id,
            versionNo: 1,
            status: "AUTO",
            priority: 10,
            baseAmount: Number(inserted.applied_unit_price),
            currency: inserted.applied_currency || "USD",
            validFrom: new Date().toISOString(),
            validTo: "9999-12-31T23:59:59Z",
            totalWeight,
            totalFreight: totalWeight * Number(inserted.applied_unit_price || 0),
            metadata: inserted.metadata ?? undefined,
          };
          if (isAdmin) {
            result.carrierCostAmount = inserted.carrier_cost_amount
              ? Number(inserted.carrier_cost_amount)
              : undefined;
            result.platformFeeAmount = inserted.platform_fee_amount
              ? Number(inserted.platform_fee_amount)
              : undefined;
          }
          return result;
        }
      }
    }
  }

  // 5b. No route selected or no matching rate — return null
  return null;
}
