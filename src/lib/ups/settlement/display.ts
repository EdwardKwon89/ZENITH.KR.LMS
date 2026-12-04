import { computeUpsActualCostDisplay, type UpsActualCostAmounts } from '@/lib/ups/actual-cost';
import type { SettlementCostDisplay, SettlementCostDisplayLine } from './types';

/**
 * TASK-B-418 (Issue #1663): **확정 후** 화면 표시용 행별 원화.
 *
 * 확정 후에는 새 환율을 조회하지 않고, 저장된 `zen_ups_actual_cost`의
 * 원금액·통화·`applied_exchange_rates`·`cost_surcharge_rate`로만 표시 라인을 만든다.
 * 따라서 과거 확정 시점의 값이 그대로 보인다(계산 경로 아님).
 */
export interface SavedCostDisplayInput {
  baseFreight: { amount: number | null; currency: string | null };
  fuelSurcharge: { amount: number | null; currency: string | null };
  surgeFee: { amount: number | null; currency: string | null };
  otherCharges: Array<{ name: string; amount: number; currency: string | null }>;
  appliedExchangeRates: Record<string, number> | null;
  surchargeRate: number | null;
  releasedDate: string;
}

const num = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

export function buildSavedSettlementDisplay(input: SavedCostDisplayInput): SettlementCostDisplay {
  const rates: Record<string, number> = { KRW: 1 };
  for (const [currency, rate] of Object.entries(input.appliedExchangeRates ?? {})) {
    const value = Number(rate);
    if (Number.isFinite(value) && value > 0) rates[String(currency).toUpperCase()] = value;
  }
  const amounts: UpsActualCostAmounts = {
    baseFreight: { amount: num(input.baseFreight.amount), currency: (input.baseFreight.currency || 'KRW').toUpperCase() },
    fuelSurcharge: { amount: num(input.fuelSurcharge.amount), currency: (input.fuelSurcharge.currency || 'KRW').toUpperCase() },
    surgeFee: { amount: num(input.surgeFee.amount), currency: (input.surgeFee.currency || 'KRW').toUpperCase() },
    otherCharges: input.otherCharges.map((charge) => ({
      name: charge.name,
      amount: num(charge.amount),
      currency: (charge.currency || 'KRW').toUpperCase(),
    })),
  };
  const computed = computeUpsActualCostDisplay(amounts, {
    exchangeRates: rates,
    surchargeRate: input.surchargeRate == null ? undefined : Number(input.surchargeRate),
  });
  const lines: SettlementCostDisplayLine[] = [
    { key: 'base', amount: computed.base.amount, currency: computed.base.currency, rate: computed.base.rate, rateDate: null, krw: computed.base.krw },
    { key: 'fuel', amount: computed.fuel.amount, currency: computed.fuel.currency, rate: computed.fuel.rate, rateDate: null, krw: computed.fuel.krw },
    { key: 'surge', amount: computed.surge.amount, currency: computed.surge.currency, rate: computed.surge.rate, rateDate: null, krw: computed.surge.krw },
    ...computed.otherCharges.map((line, index) => ({
      key: 'other' as const,
      lineNo: index + 1,
      name: line.name,
      amount: line.amount,
      currency: line.currency,
      rate: line.rate,
      rateDate: null,
      krw: line.krw,
    })),
  ];
  const displayRates: SettlementCostDisplay['rates'] = {};
  for (const [currency, rate] of Object.entries(rates)) {
    displayRates[currency] = { rate, rateDate: null };
  }
  return {
    releasedDate: input.releasedDate,
    lines,
    missingRates: computed.missingRates,
    rates: displayRates,
  };
}
