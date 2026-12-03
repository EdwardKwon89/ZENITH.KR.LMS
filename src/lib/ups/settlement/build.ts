import 'server-only';
import { toKstDateString } from '@/lib/ups/pricing-engine';

import { getOrderReleasedDate } from '@/lib/orders/order-released-date';
import { computeUpsActualCostDisplay, computeUpsActualCostKrw, type UpsActualCostAmounts } from '@/lib/ups/actual-cost';
import { estimateUpsFreightCore } from '@/lib/ups/estimate-core';
import {
  SettlementCurrencyError,
  SettlementEstimateError,
  type SettlementCostDisplay,
  type SettlementCostDisplayLine,
  type SettlementCostSummary,
  type SettlementRunCharge,
  type SettlementRunTierAmount,
  type UpsSettlementInput,
  type SettlementPreviewFull,
} from './types';

const toNum = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

/**
 * 출고확정일(`getOrderReleasedDate`) 기준 환율 — §2-1 5단계.
 *
 * 정산마감 금액은 청구서에 그대로 반영되므로 `getExchangeRate`의 최후 fallback(1350)을
 * 쓰지 않는다. 해당 통화쌍의 유효 환율이 없으면 조용히 다른 금액으로 확정하지 않고
 * `SettlementCurrencyError` → `currency_conversion_failed`로 실패시킨다.
 */
async function resolveRate(supabase: any, currency: string, date: string): Promise<number> {
  const code = String(currency || 'KRW').toUpperCase();
  if (code === 'KRW') return 1;
  const { data, error } = await supabase
    .from('zen_exchange_rates')
    .select('rate')
    .eq('base_currency', code)
    .eq('quote_currency', 'KRW')
    .eq('is_active', true)
    .lte('rate_date', date)
    .order('rate_date', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new SettlementCurrencyError(code);
  const rate = Number((data as { rate?: number } | null)?.rate);
  if (!Number.isFinite(rate) || rate <= 0) throw new SettlementCurrencyError(code);
  return rate;
}

/** 표시 라인 생성 — `buildSettlementDisplay` 50줄 한도 유지용 분리. */
function buildDisplayLines(
  computed: ReturnType<typeof computeUpsActualCostDisplay>,
  rates: SettlementCostDisplay['rates'],
): SettlementCostDisplayLine[] {
  const rateDateOf = (line: { currency: string; rate: number | null }): string | null =>
    line.rate == null ? null : rates[line.currency]?.rateDate ?? null;
  return [
    { key: 'base', amount: computed.base.amount, currency: computed.base.currency, rate: computed.base.rate, krw: computed.base.krw, rateDate: rateDateOf(computed.base) },
    { key: 'fuel', amount: computed.fuel.amount, currency: computed.fuel.currency, rate: computed.fuel.rate, krw: computed.fuel.krw, rateDate: rateDateOf(computed.fuel) },
    { key: 'surge', amount: computed.surge.amount, currency: computed.surge.currency, rate: computed.surge.rate, krw: computed.surge.krw, rateDate: rateDateOf(computed.surge) },
    ...computed.otherCharges.map((line, index) => ({
      key: 'other' as const,
      lineNo: index + 1,
      name: line.name,
      amount: line.amount,
      currency: line.currency,
      rate: line.rate,
      rateDate: rateDateOf(line),
      krw: line.krw,
    })),
  ];
}

/**
 * TASK-B-418 (Issue #1663): 화면 표시용 행별 환율·원화.
 *
 * 계산 경로(`computeSettlementCost`)와 같은 규칙(출고확정일 이전 최근 1건)을 쓰되,
 * 환율이 없으면 throw하지 않고 `rate/krw=null`로 남긴다(화면 `-(환율없음)`).
 * 저장·확정 경로는 이 함수를 사용하지 않는다.
 */
async function resolveRateRowOrNull(
  supabase: any,
  currency: string,
  date: string,
): Promise<{ rate: number | null; rateDate: string | null }> {
  const code = String(currency || 'KRW').toUpperCase();
  if (code === 'KRW') return { rate: 1, rateDate: date };
  const { data, error } = await supabase
    .from('zen_exchange_rates')
    .select('rate, rate_date')
    .eq('base_currency', code)
    .eq('quote_currency', 'KRW')
    .eq('is_active', true)
    .lte('rate_date', date)
    .order('rate_date', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { rate: null, rateDate: null };
  const row = data as { rate?: number; rate_date?: string } | null;
  const rate = Number(row?.rate);
  if (!Number.isFinite(rate) || rate <= 0) return { rate: null, rateDate: null };
  return { rate, rateDate: row?.rate_date ? String(row.rate_date).slice(0, 10) : null };
}

export async function buildSettlementDisplay(
  supabase: any,
  order: OrderForSettlement,
  input: UpsSettlementInput,
): Promise<{ display: SettlementCostDisplay; chargeWeightKg: number }> {
  const releasedDate = await getOrderReleasedDate(supabase, order.id, order.created_at ?? undefined);
  const amounts: UpsActualCostAmounts = {
    baseFreight: { amount: toNum(input.baseFreight?.amount), currency: (input.baseFreight?.currency || 'KRW').toUpperCase() },
    fuelSurcharge: { amount: toNum(input.fuelSurcharge?.amount), currency: (input.fuelSurcharge?.currency || 'KRW').toUpperCase() },
    surgeFee: { amount: toNum(input.surgeFee?.amount), currency: (input.surgeFee?.currency || 'KRW').toUpperCase() },
    otherCharges: (input.otherCharges ?? []).map((c) => ({
      name: String(c.name ?? '').trim(),
      amount: toNum(c.amount),
      currency: (c.currency || 'KRW').toUpperCase(),
    })),
  };
  const currencies = new Set<string>([
    amounts.baseFreight.currency,
    amounts.fuelSurcharge.currency,
    amounts.surgeFee.currency,
    ...amounts.otherCharges.map((c) => c.currency),
    'KRW',
  ]);
  const rates: SettlementCostDisplay['rates'] = {};
  for (const currency of currencies) rates[currency] = await resolveRateRowOrNull(supabase, currency, releasedDate);

  const ratesForCalc: Record<string, number> = {};
  for (const [currency, row] of Object.entries(rates)) if (row.rate != null) ratesForCalc[currency] = row.rate;
  const computed = computeUpsActualCostDisplay(amounts, { exchangeRates: ratesForCalc });
  const lines = buildDisplayLines(computed, rates);
  const snapshot = (order.snapshot?.metadata ?? null) as Record<string, any> | null;
  const chargeWeightKg = round2(toNum(snapshot?.platform?.billingWeightKg) || toNum(input.actualWeightKg));
  return { display: { releasedDate, lines, missingRates: computed.missingRates, rates }, chargeWeightKg };
}

/** 원가 저장용 금액(항목별 통화 → KRW) — 출고확정일 환율. */
export async function computeSettlementCost(
  supabase: any,
  order: { id: string; created_at?: string | null },
  input: UpsSettlementInput
): Promise<{ summary: SettlementCostSummary; amounts: UpsActualCostAmounts }> {
  const releasedDate = await getOrderReleasedDate(supabase, order.id, order.created_at ?? undefined);
  const baseCurrency = (input.baseFreight?.currency || 'KRW').toUpperCase();
  const currencies = new Set<string>([
    baseCurrency,
    (input.fuelSurcharge?.currency || 'KRW').toUpperCase(),
    (input.surgeFee?.currency || 'KRW').toUpperCase(),
    ...(input.otherCharges ?? []).map((c) => (c.currency || 'KRW').toUpperCase()),
    'KRW',
  ]);
  const exchangeRates: Record<string, number> = {};
  for (const currency of currencies) exchangeRates[currency] = await resolveRate(supabase, currency, releasedDate);

  const amounts: UpsActualCostAmounts = {
    baseFreight: { amount: toNum(input.baseFreight?.amount), currency: baseCurrency },
    fuelSurcharge: { amount: toNum(input.fuelSurcharge?.amount), currency: (input.fuelSurcharge?.currency || 'KRW').toUpperCase() },
    surgeFee: { amount: toNum(input.surgeFee?.amount), currency: (input.surgeFee?.currency || 'KRW').toUpperCase() },
    otherCharges: (input.otherCharges ?? []).map((c) => ({
      name: String(c.name ?? '').trim(),
      amount: toNum(c.amount),
      currency: (c.currency || 'KRW').toUpperCase(),
    })),
  };
  const computed = computeUpsActualCostKrw(amounts, { exchangeRates });

  return {
    summary: {
      releasedDate,
      baseCurrency,
      exchangeRates: computed.appliedExchangeRates,
      totalCostKrw: computed.totalCostKrw,
      baseCostKrw: computed.base.krw,
      fuelCostKrw: computed.fuel.krw,
      surgeCostKrw: computed.surge.krw,
      otherChargesCostKrw: computed.otherChargesKrwTotal,
      baseRawKrw: computed.base.krw,
      surchargeRate: computed.base.surchargeRate,
      surchargeAmountKrw: computed.base.surchargeAmountKrw,
      appliedExchangeRates: computed.appliedExchangeRates,
    },
    amounts,
  };
}

interface OrderForSettlement {
  id: string;
  ups_product_id?: string | null;
  ups_product_code?: string | null;
  recipient_country_code?: string | null;
  agency_org_id?: string | null;
  shipper_id?: string | null;
  incoterms?: string | null;
  /** TASK-B-412 (Ds_07 §5): 유류할증 규칙 판정일(오더 등록일) — 정산 재계산 시에도 등록 시점 규칙을 승계한다. */
  created_at?: string | null;
  snapshot?: { metadata?: Record<string, any> } | null;
}

/** run 금액·항목 payload(원가/매출 target 계산). `zen_order_costs`는 갱신하지 않는다. */
export async function buildSettlementPreview(
  supabase: any,
  order: OrderForSettlement,
  input: UpsSettlementInput,
  cost: SettlementCostSummary
): Promise<SettlementPreviewFull> {
  const snapshot = (order.snapshot?.metadata ?? null) as Record<string, any> | null;
  const productCode = order.ups_product_code || null;
  let productId = order.ups_product_id || null;
  if (!productId && productCode) {
    const { data } = await supabase.from('zen_ups_products').select('id').eq('product_code', productCode).maybeSingle();
    productId = data?.id ?? null;
  }

  // 기존 recomputeRevenue와 동일한 중량 폴백 순서: 실측 → 스냅샷 chargeableWeightKg.
  const actualWeight = input.actualWeightKg ?? toNum(snapshot?.platform?.chargeableWeightKg);
  if (!productId) {
    throw new SettlementEstimateError('PRODUCT_NOT_FOUND');
  }
  if (!order.recipient_country_code) {
    throw new SettlementEstimateError('DEST_COUNTRY_MISSING');
  }

  const estimate = await estimateUpsFreightCore(
    {
      productId,
      destCountryCode: order.recipient_country_code,
      actualWeightKg: actualWeight,
      dimL: input.actualLengthCm,
      dimW: input.actualWidthCm,
      dimH: input.actualHeightCm,
      incoterms: (order.incoterms as 'DDU' | 'DDP' | undefined) ?? undefined,
      agencyOrgId: order.agency_org_id ?? undefined,
      shipperOrgId: order.shipper_id ?? undefined,
      // TASK-B-412 (Ds_07 §5 선택지 (b)): 정산 확정 시 재계산에도 오더 등록일의 규칙 버전을 쓴다 — KST 날짜(Aiden R-01 권고 2).
      orderDate: toKstDateString(order.created_at),
    },
    supabase
  );

  const platform = estimate.platform;
  const platformComponents = {
    base: toNum(platform.baseSellingPrice),
    fuel: toNum(platform.fuelSurchargeSellingAmount),
    surge: toNum(platform.surgeFeeSellingAmount),
    other: toNum(platform.otherChargesSellingTotal),
  };
  const platformTotal = platformComponents.base + platformComponents.fuel + platformComponents.surge + platformComponents.other;

  const agency = estimate.agency;
  const shipper = estimate.shipper;
  const agencyComponents = agency
    ? { base: toNum(agency.baseSellingPrice), fuel: toNum(agency.fuelSurchargeSellingAmount), surge: toNum(agency.surgeFeeSellingAmount), other: toNum(agency.otherChargesSellingTotal) }
    : platformComponents;
  const shipperComponents = shipper
    ? { base: toNum(shipper.baseSellingPrice), fuel: toNum(shipper.fuelSurchargeSellingAmount), surge: toNum(shipper.surgeFeeSellingAmount), other: toNum(shipper.otherChargesSellingTotal) }
    : platformComponents;
  // 기존 recomputeRevenue와 동일: agency 원가가 0 이하이면 플랫폼 합계로 폴백(0원 target 금지).
  const agencyTarget = agency
    ? toNum(agency.agencyCostPrice) > 0
      ? toNum(agency.agencyCostPrice)
      : platformTotal
    : platformTotal;
  const shipperTarget = shipper ? toNum(shipper.finalFreight) : platformTotal;

  const chargesKrw = (input.otherCharges ?? []).map((c, idx) => ({
    line_no: idx + 1,
    name: String(c.name ?? '').trim(),
    amount: round2(toNum(c.amount) * (cost.exchangeRates[(c.currency || 'KRW').toUpperCase()] ?? 1)),
  }));
  const chargesTotal = round2(chargesKrw.reduce((sum, c) => sum + c.amount, 0));

  const buildAmount = (tier: 'ADMIN_TO_AGENCY' | 'SHIPPER', comp: typeof platformComponents, target: number) => {
    const base = round2(comp.base);
    const fuel = round2(comp.fuel);
    const surge = round2(comp.surge);
    const other = round2(comp.other);
    const sum = round2(base + fuel + surge + other);
    const adjustment = round2(target - sum);
    return {
      tier,
      base_freight: base,
      fuel_surcharge: fuel,
      surge_fee: surge,
      other_charges: other,
      freight_adjustment: adjustment,
      settlement_charges_total: chargesTotal,
      line_total: round2(sum + adjustment + chargesTotal),
    } satisfies SettlementRunTierAmount;
  };

  const amounts: SettlementRunTierAmount[] = [
    buildAmount('ADMIN_TO_AGENCY', agencyComponents, agencyTarget),
    buildAmount('SHIPPER', shipperComponents, shipperTarget),
  ];
  const charges: SettlementRunCharge[] = [
    ...chargesKrw.map((c) => ({ tier: 'ADMIN_TO_AGENCY' as const, ...c })),
    ...chargesKrw.map((c) => ({ tier: 'SHIPPER' as const, ...c })),
  ];

  return {
    releasedDate: cost.releasedDate,
    chargeWeightKg: round2(toNum(platform.billingWeightKg) || actualWeight),
    cost,
    amounts,
    charges,
  };
}
