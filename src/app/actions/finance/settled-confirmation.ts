'use server';

import { validateUserAction } from "@/lib/auth/guards";
import { createAdminClient } from "@/utils/supabase/server";
import { logger } from "@/lib/logger";
import { trError } from '@/lib/i18n/action-error';
import { USER_ROLES, SHIPPER_FAMILY_ROLES } from "@/lib/auth/rbac";
import { isAgencyDirectOrder } from "@/lib/ups/snapshot-role-filter";
import type { SupabaseClient } from "@supabase/supabase-js";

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

/** 대리점 활성 링크 확인 */
async function hasActiveAgencyLink(
  supabase: SupabaseClient,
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

/** ① 소유 판정 + 자기 tier 결정 — 관리자(직접 오더는 ADMIN_TO_AGENCY만)·화주·대리점, 그 외 거부 */
async function resolveSettledTiers(
  supabase: SupabaseClient,
  profile: { role: string; org_id?: string | null },
  order: { shipper_id?: string | null; agency_org_id?: string | null },
  isAdmin: boolean
): Promise<{ tiers: SettledTier[] } | { denied: true }> {
  if (isAdmin) {
    // TASK-B-415 (Jaison 수정 2): 대리점 직접 오더는 화주 계층이 의미 없으므로
    // 운임 카드의 agencyDirect 규칙(공용 헬퍼)과 동일하게 관리자에게도 ADMIN_TO_AGENCY만.
    const tiers: SettledTier[] = ["ADMIN_TO_AGENCY"];
    if (!isAgencyDirectOrder(order)) tiers.push("SHIPPER");
    return { tiers };
  }
  // Jaison 7373108910: 화주 계열 3종(SHIPPER·CORPORATE·AGENCY_SHIPPER) — 선례(shipper-invoices.ts)와
  // 같은 정의를 공용 상수 SHIPPER_FAMILY_ROLES로 재사용(복제 금지). 조직 일치 조건은 그대로 유지.
  // INDIVIDUAL는 목표 상태 결과표에 없어 제외(Aiden 정정 — 근거는 task file).
  if (
    (SHIPPER_FAMILY_ROLES as readonly string[]).includes(profile.role) &&
    profile.org_id &&
    order.shipper_id === profile.org_id
  ) {
    return { tiers: ["SHIPPER"] };
  }
  if (
    profile.role === USER_ROLES.AGENCY &&
    profile.org_id &&
    (order.agency_org_id === profile.org_id ||
      (await hasActiveAgencyLink(supabase, profile.org_id, order.shipper_id ?? "")))
  ) {
    return { tiers: ["ADMIN_TO_AGENCY"] };
  }
  return { denied: true };
}

/** ② 최신 version run (append-only — 재마감 = 새 version, 항상 최신 기준) */
async function fetchLatestRun(
  supabase: SupabaseClient,
  orderId: string
): Promise<{ run: { id: string; chargeWeightKg: number; currency: string } } | { missing: true } | { failed: true }> {
  const { data, error } = await supabase
    .from("zen_ups_settlement_runs")
    .select("id, version, charge_weight_kg, currency")
    .eq("order_id", orderId)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    logger.error("[getOrderSettlementConfirmed] settlement run lookup failed", error);
    return { failed: true };
  }
  if (!data) return { missing: true };
  return {
    run: {
      id: String(data.id),
      chargeWeightKg: Number(data.charge_weight_kg),
      currency: String(data.currency ?? "KRW"),
    },
  };
}

/** ③ 금액 + 부가운임 줄 — 자기 tier만 select (원가 컬럼 없음 — 테이블 자체가 판매 금액) */
async function fetchRunAmountsAndCharges(
  supabase: SupabaseClient,
  runId: string,
  tiers: SettledTier[]
): Promise<{ amounts: SettledTierAmount[]; charges: SettledChargeLine[] } | { failed: true; code?: "AMOUNTS_LOOKUP" | "CHARGES_LOOKUP" }> {
  const [amountRes, chargeRes] = await Promise.all([
    supabase
      .from("zen_ups_settlement_run_amounts")
      .select("tier, base_freight, fuel_surcharge, surge_fee, other_charges, freight_adjustment, settlement_charges_total, line_total")
      .in("tier", tiers)
      .eq("run_id", runId)
      .order("tier", { ascending: true }),
    supabase
      .from("zen_ups_settlement_run_charges")
      .select("line_no, name, amount, currency, tier")
      .in("tier", tiers)
      .eq("run_id", runId)
      .order("line_no", { ascending: true }),
  ]);
  // 오류 코드를 구분해 반환한다(기존 CHARGES_LOOKUP·AMOUNTS_LOOKUP 구분 복원 — Jaison 반려 권고 3)
  if (amountRes.error) {
    logger.error("[getOrderSettlementConfirmed] run amounts lookup failed", amountRes.error);
    return { failed: true, code: "AMOUNTS_LOOKUP" as const };
  }
  if (chargeRes.error) {
    logger.error("[getOrderSettlementConfirmed] run charges lookup failed", chargeRes.error);
    return { failed: true, code: "CHARGES_LOOKUP" as const };
  }
  return {
    amounts: (amountRes.data ?? []).map((r: Record<string, unknown>) => ({
      tier: String(r.tier) as SettledTier,
      baseFreight: Number(r.base_freight),
      fuelSurcharge: Number(r.fuel_surcharge),
      surgeFee: Number(r.surge_fee),
      otherCharges: Number(r.other_charges),
      freightAdjustment: Number(r.freight_adjustment),
      settlementChargesTotal: Number(r.settlement_charges_total),
      lineTotal: Number(r.line_total),
    })),
    charges: (chargeRes.data ?? []).map((c: Record<string, unknown>) => ({
      lineNo: Number(c.line_no),
      name: String(c.name),
      amount: Number(c.amount),
      currency: String(c.currency),
      tier: String(c.tier) as SettledTier,
    })),
  };
}

/** ④ UPS 실비 원가(정산 확정) — 관리자 전용. zen_ups_actual_cost.total_cost_krw(order_id UNIQUE).
 *    스냅샷의 등록 시점 예상 원가가 아니라 정산에서 입력한 실비를 쓴다(Jaison 수정 1).
 *    행 없음/값 없음/조회 실패는 모두 undefined → 응답에 키 자체를 넣지 않는다. */
async function fetchActualCostKrw(orderId: string): Promise<number | undefined> {
  try {
    const admin = await createAdminClient();
    const { data, error } = await admin
      .from("zen_ups_actual_cost")
      .select("total_cost_krw")
      .eq("order_id", orderId)
      .maybeSingle();
    if (error) {
      // 원가는 보조 표시 — 실패해도 섹션 본체는 유지하되 관측성은 남긴다
      logger.error("[getOrderSettlementConfirmed] actual cost lookup failed", error);
      return undefined;
    }
    const total = data?.total_cost_krw;
    return total !== null && total !== undefined ? Number(total) : undefined;
  } catch (err) {
    logger.error("[getOrderSettlementConfirmed] actual cost unexpected error:", err);
    return undefined;
  }
}

/** 오더 조회 — 소유 검증용 컬럼 + 정산 확정 상태 */
async function fetchOrderForSettlement(
  supabase: SupabaseClient,
  orderId: string
): Promise<{ order: { shipper_id?: string | null; agency_org_id?: string | null; cost_settlement_status?: string | null } } | { notFound: true } | { failed: true }> {
  const { data, error } = await supabase
    .from("zen_orders")
    .select("id, shipper_id, agency_org_id, cost_settlement_status")
    .eq("id", orderId)
    .maybeSingle();
  if (error) {
    logger.error("[getOrderSettlementConfirmed] order lookup failed", error);
    return { failed: true };
  }
  if (!data) return { notFound: true };
  return { order: data };
}

const EMPTY: Pick<OrderSettlementConfirmedResult, "success" | "settled" | "chargeWeightKg" | "currency" | "amounts" | "charges"> = {
  success: false,
  settled: false,
  chargeWeightKg: null,
  currency: "KRW",
  amounts: [],
  charges: [],
};

export async function getOrderSettlementConfirmed(
  orderId: string
): Promise<OrderSettlementConfirmedResult> {
  try {
    const { supabase, profile } = await validateUserAction();
    if (!profile) {
      logger.warn("[getOrderSettlementConfirmed] profile not found");
      return { ...EMPTY, error: await trError("profile_not_found") };
    }

    const isAdmin = ADMIN_ROLES.some((r) => r === profile.role);
    const orderRes = await fetchOrderForSettlement(supabase, orderId);
    if ("failed" in orderRes) return { ...EMPTY, error: await trError("generic", { code: "ORDER_LOOKUP" }) };
    if ("notFound" in orderRes) return { ...EMPTY, error: await trError("order_not_found") };
    const { order } = orderRes;

    // 미확정은 settled=false(정상 케이스) — 오더 상세에 섹션을 표시하지 않는다
    if (order.cost_settlement_status !== "SETTLED") return { ...EMPTY, success: true };

    const access = await resolveSettledTiers(supabase, profile, order, isAdmin);
    if ("denied" in access) {
      logger.warn(`[getOrderSettlementConfirmed] ownership denied (role=${profile.role})`);
      return { ...EMPTY, settled: true, error: await trError("permission_denied") };
    }

    const runRes = await fetchLatestRun(supabase, orderId);
    if ("failed" in runRes) return { ...EMPTY, settled: true, error: await trError("generic", { code: "RUN_LOOKUP" }) };
    if ("missing" in runRes) {
      logger.warn(`[getOrderSettlementConfirmed] settled but no run (orderId=${orderId})`);
      return { ...EMPTY, settled: true, error: await trError("generic", { code: "RUN_MISSING" }) };
    }

    const dataRes = await fetchRunAmountsAndCharges(supabase, runRes.run.id, access.tiers);
    if ("failed" in dataRes) return { ...EMPTY, settled: true, error: await trError("generic", { code: dataRes.code ?? "AMOUNTS_LOOKUP" }) };

    const costTotalPrice = isAdmin ? await fetchActualCostKrw(orderId) : undefined;
    const { run } = runRes;
    return {
      success: true, settled: true,
      chargeWeightKg: run.chargeWeightKg, currency: run.currency,
      amounts: dataRes.amounts, charges: dataRes.charges,
      ...(costTotalPrice !== undefined ? { costTotalPrice } : {}),
    };
  } catch (err) {
    logger.error("[getOrderSettlementConfirmed] unexpected error:", err);
    return { ...EMPTY, error: await trError("generic", { code: "UNEXPECTED" }) };
  }
}
