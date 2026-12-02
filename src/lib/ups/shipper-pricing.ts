// UPS Shipper 단계 요금 계산 — 순수 함수 (DB 호출 없음)
// Issue #310: Admin 판매가에서 Zone별 할인율로 직접 계산 (Agency 원가 경유 안 함)
// Issue #457: 할인율은 기본운임에만 적용, 부가운임(유류할증+기타)은 정가 그대로
// Issue #491: 급증 긴급 수수료도 부가운임과 동일하게 할인 대상 아닌 정가 그대로 pass-through
// TASK-B-302 (Issue #1123): 기존 Math.round(x*100)/100 → ceilByCurrency(통화별 올림)로 교체.
//
// finalFreight = baseSellingPrice × (1 - shipperZoneDiscountRate) + fuelSurcharge + otherCharges + surgeFee

import type { UpsShipperFreightResult } from '@/types/ups';
import { ceilByCurrency } from '@/lib/ups/pricing-engine';

export function computeShipperFreight(
  baseSellingPrice: number,
  fuelSurchargeSellingAmount: number,
  otherChargesSellingTotal: number,
  shipperZoneDiscountRate: number,
  surgeFeeSellingAmount: number = 0,
  currency: string = 'KRW',
  // ── TASK-B-412 (Ds_07 §3.6 방향 ii·규칙 2) ─────────────────────────────
  // v2 전용: { rate, surgePure }를 전달하면 (할인 후 기본 + 급증 순수) × 유류율로 자체 계산.
  // 미전달(v1)이면 기존 passthrough — 현행 무변경.
  fuelRuleV2?: { rate: number; surgePure: number } | null,
): UpsShipperFreightResult {
  const discountedBase = ceilByCurrency(baseSellingPrice * (1 - shipperZoneDiscountRate), currency);

  // TASK-B-412: v2 유류 = (할인 후 기본 + 급증 순수) × 유류할증률 — 화주 단계에서 계산.
  const fuelSurcharge = fuelRuleV2
    ? ceilByCurrency((discountedBase + fuelRuleV2.surgePure) * fuelRuleV2.rate, currency)
    : fuelSurchargeSellingAmount;

  return {
    baseSellingPrice: discountedBase,
    fuelSurchargeSellingAmount: fuelSurcharge,
    otherChargesSellingTotal,
    surgeFeeSellingAmount,
    shipperDiscountRate: shipperZoneDiscountRate,
    finalFreight: ceilByCurrency(discountedBase + fuelSurcharge + otherChargesSellingTotal + surgeFeeSellingAmount, currency),
  };
}
