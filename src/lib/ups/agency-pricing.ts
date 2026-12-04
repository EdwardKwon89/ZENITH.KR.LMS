// UPS Agency 단계 요금 계산 — 순수 함수 (DB 호출 없음)
// Issue #310: rate_overrides 폐기, Zone별 할인율 단일 파라미터로 대체
// DEF-B-033: 할인율은 기본운임에만 적용, 부가운임(유류할증+급증수수료+기타)은 정가 그대로
// pass-through — Shipper 단계(shipper-pricing.ts)와 동일 원칙으로 통일(2026-07-29)
// TASK-B-302 (Issue #1123): 기존 Math.round(x*100)/100 → ceilByCurrency(통화별 올림)로 교체.
//
// agencyCost = baseSellingPrice x (1 - zoneDiscountRate) + fuelSurcharge + otherCharges + surgeFee + agencyOtherChargesCost
// agencySellingPrice = 위와 동일하되 agencyOtherCharges는 selling 기준

import type { UpsAgencyFreightResult } from '@/types/ups';
import { ceilByCurrency } from '@/lib/ups/pricing-engine';

export interface AgencyOtherChargeAmount {
  sellingPrice: number;
  costPrice: number;
}

export interface AgencyFreightInput {
  baseSellingPrice: number;
  fuelSurchargeSellingAmount: number;
  otherChargesSellingTotal: number;
  surgeFeeSellingAmount: number;
  discountRate: number;
  agencyOtherCharges: AgencyOtherChargeAmount[];
  currency: string;
  // ── TASK-B-412 (Ds_07 §3.6 방향 ii·규칙 2) ─────────────────────────────
  // v2에서만 쓰인다. v2는 유류를 "할인 후 기본 + 급증 순수"로 이 단계에서 자체 계산한다.
  // v1은 fuelRate 미전달이거나 ruleV2가 거짓이면 기존 passthrough를 그대로 쓴다(현행 무변경).
  ruleV2?: boolean;
  fuelRate?: number;
  surgePureSellingAmount?: number;
}

export function computeAgencyFreight(input: AgencyFreightInput): UpsAgencyFreightResult {
  const agencyChargesSellingTotal = input.agencyOtherCharges.reduce((sum, c) => sum + c.sellingPrice, 0);
  const agencyChargesCostTotal = input.agencyOtherCharges.reduce((sum, c) => sum + c.costPrice, 0);

  const discountedBase = ceilByCurrency(input.baseSellingPrice * (1 - input.discountRate), input.currency);

  // TASK-B-412: v2 유류 = (할인 후 기본 + 급증 순수) × 유류할증률 — 할인율을 아는 이 단계에서만 계산 가능.
  // 급증은 v2에서 이미 순수값으로 들어오므로(surgeFeeSellingAmount) 그대로 쓴다.
  const fuelSurcharge = input.ruleV2 && input.fuelRate != null
    ? ceilByCurrency((discountedBase + (input.surgePureSellingAmount ?? 0)) * input.fuelRate, input.currency)
    : input.fuelSurchargeSellingAmount;

  const passthroughTotal = fuelSurcharge + input.otherChargesSellingTotal + input.surgeFeeSellingAmount;
  const platformSellingTotal = input.baseSellingPrice + input.fuelSurchargeSellingAmount + input.otherChargesSellingTotal + input.surgeFeeSellingAmount;

  return {
    baseSellingPrice: discountedBase,
    fuelSurchargeSellingAmount: fuelSurcharge,
    otherChargesSellingTotal: input.otherChargesSellingTotal,
    surgeFeeSellingAmount: input.surgeFeeSellingAmount,
    platformSellingTotal,
    agencyCostPrice: ceilByCurrency(discountedBase + passthroughTotal + agencyChargesCostTotal, input.currency),
    agencySellingPrice: ceilByCurrency(discountedBase + passthroughTotal + agencyChargesSellingTotal, input.currency),
    discountRate: input.discountRate,
    agencyOtherChargesTotal: agencyChargesSellingTotal,
  };
}
