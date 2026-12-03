'use server';

import { validateUserAction } from "@/lib/auth/guards";
import { createAdminClient } from "@/utils/supabase/server";
import { logger } from "@/lib/logger";
import { trError } from '@/lib/i18n/action-error';
import { USER_ROLES } from "@/lib/auth/rbac";
import { isAgencyDirectOrder } from "@/lib/ups/snapshot-role-filter";

// TASK-B-415 (Issue #1651, JSJung 결정 2026-12-03):
// 오더 상세의 "정산 확정" 섹션 데이터 — 정산 런(zero_ups_settlement_runs*)의 **최신 버전**을
// 권한별 tier로 반환한다. **클라이언트 재계산 금지** — 서버 응답값만 표시한다.
// 대상 테이블은 append-only(재마감 = 새 version)이므로 항상 최신 version을 선택한다.

const ADMIN_ROLES = [USER_ROLES.ADMIN, USER_ROLES.ZENITH_SUPER_ADMIN, USER_ROLES.MANAGER];

export type SettledTier = "ADMIN_TO_AGENCY" | "SHIPPER";

export interface SettledTierAmount {
  tier: SettledTier;
  baseFreight: number;
  fuelSurcharge: number;
  surgeFee: number;
  otherCharges: number;
  freightAdjustment: number;
  settlementChargesTotal: number;
  lineTotal: number;
}

export interface SettledChargeLine {
  lineNo: number;
  name: string;
  amount: number;
  currency: string;
  tier: SettledTier;
}

export interface OrderSettlementConfirmedResult {
  success: boolean;
  /** 정산 확정(SETTLED) 여부 — false면 오더 상세에 섹션을 표시하지 않는다(미확정 = 현행 유지) */
  settled: boolean;
  /** 확정 청구중량 (등록 시점 청구중량과 나란히 비교용) */
  chargeWeightKg: number | null;
  currency: string;
  /** 자기 권한의 tier만 — 관리자 = 둘 다, 대리점 = ADMIN_TO_AGENCY, 화주 = SHIPPER */
  amounts: SettledTierAmount[];
  /** 해당 tier의 부가운임 줄 (청구서 상세와 같은 규칙 — 기타 0이어도 줄은 유지) */
  charges: SettledChargeLine[];
  /** UPS 실비 원가 — **관리자 역할일 때만 필드 포함** (대리점·화주 응답에 없음) */
  costTotalPrice?: number;
  error?: string;
}

async function hasActiveAgencyLink(
  supabase: any,
  agencyOrgId: string,
  shipperOrgId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("zen_agency_shippers")
    .select("id")
    .eq("agency_org_id", agencyOrgId)
    .eq("shipper_org_id", shipperOrgId)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();
  return !!data;
}

export async function getOrderSettlementConfirmed(
  orderId: string
): Promise<OrderSettlementConfirmedResult> {
  try {
    const { supabase, profile } = await validateUserAction();
    if (!profile) {
      logger.warn("[getOrderSettlementConfirmed] profile not found");
      return { success: false, settled: false, chargeWeightKg: null, currency: "KRW", amounts: [], charges: [], error: await trError("profile_not_found") };
    }

    const role = profile.role as string;
    const isAdmin = ADMIN_ROLES.some((r) => r === role);

    // 1) 오더 — 소유 검증 + 정산 확정 상태
    const { data: order, error: orderError } = await supabase
      .from("zen_orders")
      .select("id, shipper_id, agency_org_id, cost_settlement_status")
      .eq("id", orderId)
      .maybeSingle();
    if (orderError) {
      logger.error("[getOrderSettlementConfirmed] order lookup failed", orderError);
      return { success: false, settled: false, chargeWeightKg: null, currency: "KRW", amounts: [], charges: [], error: await trError("generic", { code: "ORDER_LOOKUP" }) };
    }
    if (!order) {
      return { success: false, settled: false, chargeWeightKg: null, currency: "KRW", amounts: [], charges: [], error: await trError("order_not_found") };
    }

    // 2) 정산 확정(SETTLED)만 섹션 표시 — 미확정은 settled=false(정상 케이스, 오류 아님)
    if (order.cost_settlement_status !== "SETTLED") {
      return { success: true, settled: false, chargeWeightKg: null, currency: "KRW", amounts: [], charges: [] };
    }

    // 3) 자기 tier 결정 (선례: additional-charges.ts) — 거부는 permission_denied
    const tiers: SettledTier[] = [];
    // TASK-B-415 수정 2 (Jaison PR #1653): 대리점 직접 오더의 화주 계층 처리 —
    // 운임 카드의 agencyDirect 규칙(snapshot-role-filter 공용 헬퍼)과 동일하게,
    // 직접 오더는 화주 계층(SHIPPER)이 의미 없으므로 관리자에게도 ADMIN_TO_AGENCY만 반환한다.
    const agencyDirect = isAgencyDirectOrder(order);
    if (isAdmin) {
      tiers.push("ADMIN_TO_AGENCY");
      if (!agencyDirect) tiers.push("SHIPPER");
    } else if (role === USER_ROLES.SHIPPER && profile.org_id && order.shipper_id === profile.org_id) {
      tiers.push("SHIPPER");
    } else if (
      role === USER_ROLES.AGENCY &&
      profile.org_id &&
      (order.agency_org_id === profile.org_id ||
        (await hasActiveAgencyLink(supabase, profile.org_id, order.shipper_id)))
    ) {
      tiers.push("ADMIN_TO_AGENCY");
    } else {
      logger.warn(`[getOrderSettlementConfirmed] ownership denied (role=${role})`);
      return { success: false, settled: true, chargeWeightKg: null, currency: "KRW", amounts: [], charges: [], error: await trError("permission_denied") };
    }

    // 4) 최신 version run (append-only — 재마감은 새 version, 항상 최신 기준)
    const { data: run, error: runError } = await supabase
      .from("zen_ups_settlement_runs")
      .select("id, version, charge_weight_kg, currency")
      .eq("order_id", orderId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (runError) {
      logger.error("[getOrderSettlementConfirmed] settlement run lookup failed", runError);
      return { success: false, settled: true, chargeWeightKg: null, currency: "KRW", amounts: [], charges: [], error: await trError("generic", { code: "RUN_LOOKUP" }) };
    }
    if (!run) {
      // 확정 상태인데 run이 없음 — 데이터 불일치 (정상 아님 → warn)
      logger.warn(`[getOrderSettlementConfirmed] settled but no run (orderId=${orderId})`);
      return { success: false, settled: true, chargeWeightKg: null, currency: "KRW", amounts: [], charges: [], error: await trError("generic", { code: "RUN_MISSING" }) };
    }

    // 5) amounts — 자기 tier만 select (원가 컬럼 없음 — 테이블 자체가 판매 금액)
    const { data: amountRows, error: amountError } = await supabase
      .from("zen_ups_settlement_run_amounts")
      .select("tier, base_freight, fuel_surcharge, surge_fee, other_charges, freight_adjustment, settlement_charges_total, line_total")
      .eq("run_id", run.id)
      .in("tier", tiers)
      .order("tier", { ascending: true });
    if (amountError) {
      logger.error("[getOrderSettlementConfirmed] run amounts lookup failed", amountError);
      return { success: false, settled: true, chargeWeightKg: null, currency: "KRW", amounts: [], charges: [], error: await trError("generic", { code: "AMOUNTS_LOOKUP" }) };
    }

    // 6) charges — 자기 tier만 (항목명·금액 줄)
    const { data: chargeRows, error: chargeError } = await supabase
      .from("zen_ups_settlement_run_charges")
      .select("line_no, name, amount, currency, tier")
      .eq("run_id", run.id)
      .in("tier", tiers)
      .order("line_no", { ascending: true });
    if (chargeError) {
      logger.error("[getOrderSettlementConfirmed] run charges lookup failed", chargeError);
      return { success: false, settled: true, chargeWeightKg: null, currency: "KRW", amounts: [], charges: [], error: await trError("generic", { code: "CHARGES_LOOKUP" }) };
    }

    // 7) 원가(UPS 실비) — 관리자에게만 필드 포함 (대리점·화주 응답에는 키 자체가 없음)
    // TASK-B-415 수정 1 (Jaison PR #1653): **정산에서 입력한 실비**를 쓴다.
    //   스냅샷의 metadata.platform.totalCostPrice는 "등록 시점 예상 원가"라 섹션 제목("정산 확정")과
    //   어긋나 오해를 준다. 실비는 zen_ups_actual_cost.total_cost_krw(order_id UNIQUE)에 저장된다.
    let costTotalPrice: number | undefined;
    if (isAdmin) {
      const admin = await createAdminClient();
      const { data: actualCost, error: costError } = await admin
        .from("zen_ups_actual_cost")
        .select("total_cost_krw")
        .eq("order_id", orderId)
        .maybeSingle();
      if (costError) {
        // 원가는 보조 표시 — 실패해도 섹션 본체는 유지하되 관측성은 남긴다
        logger.error("[getOrderSettlementConfirmed] actual cost lookup failed", costError);
      } else {
        const total = actualCost?.total_cost_krw;
        // 행이 없거나 값이 없으면 키를 아예 넣지 않는다(응답 최소화)
        if (total !== null && total !== undefined) costTotalPrice = Number(total);
      }
    }

    return {
      success: true,
      settled: true,
      chargeWeightKg: Number(run.charge_weight_kg),
      currency: String(run.currency ?? "KRW"),
      amounts: (amountRows ?? []).map((r: Record<string, unknown>) => ({
        tier: String(r.tier) as SettledTier,
        baseFreight: Number(r.base_freight),
        fuelSurcharge: Number(r.fuel_surcharge),
        surgeFee: Number(r.surge_fee),
        otherCharges: Number(r.other_charges),
        freightAdjustment: Number(r.freight_adjustment),
        settlementChargesTotal: Number(r.settlement_charges_total),
        lineTotal: Number(r.line_total),
      })),
      charges: (chargeRows ?? []).map((c: Record<string, unknown>) => ({
        lineNo: Number(c.line_no),
        name: String(c.name),
        amount: Number(c.amount),
        currency: String(c.currency),
        tier: String(c.tier) as SettledTier,
      })),
      ...(costTotalPrice !== undefined ? { costTotalPrice } : {}),
    };
  } catch (err) {
    logger.error("[getOrderSettlementConfirmed] unexpected error:", err);
    return { success: false, settled: false, chargeWeightKg: null, currency: "KRW", amounts: [], charges: [], error: await trError("generic", { code: "UNEXPECTED" }) };
  }
}
