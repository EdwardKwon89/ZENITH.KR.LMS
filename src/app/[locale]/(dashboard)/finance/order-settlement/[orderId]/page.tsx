// TASK-B-369 (Issue #1425) — S2 오더정산 상세 /finance/order-settlement/[orderId] (Admin).
import { notFound, redirect } from 'next/navigation';
import { requireAuth } from '@/lib/auth/guards';
import { getUpsActualCost } from '@/app/actions/finance/ups-actual-cost';
import { getOrderReleasedDate } from '@/lib/orders/order-released-date';
import { buildSavedSettlementDisplay } from '@/lib/ups/settlement/display';
import { getExchangeRate } from '@/lib/finance/exchange-rate';

/**
 * TASK-B-410 (Issue #1625): 입력 통화(KRW·HKD·USD)별 출고확정일 환율.
 * 정산마감 산출과 같은 규칙(zen_exchange_rates, 출고확정일 이전 최근 1건)을 쓰고,
 * fallback 환율은 쓰지 않는다 — 없으면 그 통화 행은 화면에서 '—'로 표시한다.
 */
async function resolveCurrencyRate(
  supabase: any,
  currency: string,
  date: string
): Promise<number | null> {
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
  if (error) {
    logger.error(`FinanceOrderSettlementDetailPage: exchange rate lookup failed (${code})`, error);
    return null;
  }
  const rate = Number((data as { rate?: number } | null)?.rate);
  if (!Number.isFinite(rate) || rate <= 0) {
    logger.warn(`FinanceOrderSettlementDetailPage: exchange rate missing (${code}, ${date})`);
    return null;
  }
  return rate;
}
import { logger } from '@/lib/logger';
import { OrderSettlementDetail } from '@/components/finance/order-settlement';
import type {
  CostSettlementStatus,
  OrderSettlementDetailData,
  SavedActualCost,
  SystemValues,
} from '@/components/finance/order-settlement';
import { extractOtherChargeItems } from '@/components/finance/order-settlement';

const ADMIN_ROLES = ['ZENITH_SUPER_ADMIN', 'ADMIN', 'MANAGER'];

function toNum(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Supabase embedded relation은 1:1에서도 배열로 올 수 있어 양쪽을 정규화한다. */
function firstRelation<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default async function FinanceOrderSettlementDetailPage({
  params,
}: {
  params: Promise<{ locale: string; orderId: string }>;
}) {
  const { locale, orderId } = await params;
  const { profile, supabase } = await requireAuth();
  if (!profile || !ADMIN_ROLES.includes(profile.role)) {
    redirect(`/${locale}/dashboard`);
  }

  const { data: order, error: orderError } = await supabase
    .from('zen_orders')
    .select(`
      id,
      order_no,
      status,
      cost_settlement_status,
      cost_settled_at,
      transport_mode,
      recipient_country_code,
      ups_product_code,
      created_at,
      shipper:zen_organizations!shipper_id(name),
      agency:zen_organizations!agency_org_id(name),
      snapshot:zen_order_rate_snapshots(metadata)
    `)
    .eq('id', orderId)
    .maybeSingle();

  if (orderError) {
    logger.error('FinanceOrderSettlementDetailPage: order lookup failed', orderError);
    notFound();
  }
  if (!order || order.transport_mode !== 'UPS') notFound();

  const [{ data: deliveredRow }, { data: releasedRow }, releasedAt, savedRow] = await Promise.all([
    supabase
      .from('order_status_history')
      .select('created_at')
      .eq('order_id', orderId)
      .eq('next_status', 'DELIVERED')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    // TASK-B-418 (Issue #1663): 출고확정 이력 유무 — 없으면 등록일 기준 안내를 표시한다.
    supabase
      .from('order_status_history')
      .select('order_id')
      .eq('order_id', orderId)
      .eq('next_status', 'RELEASED')
      .limit(1)
      .maybeSingle(),
    getOrderReleasedDate(supabase, orderId, order.created_at),
    getUpsActualCost(orderId),
  ]);

  let exchangeRate: number | null = null;
  try {
    exchangeRate = await getExchangeRate('HKD', 'KRW', releasedAt, supabase);
  } catch (err) {
    logger.error('FinanceOrderSettlementDetailPage: exchange rate lookup failed', err);
  }

  // TASK-B-410: 통화별 환율(KRW·HKD·USD) — 시스템 등록값 환산 표시용.
  const exchangeRates: Record<string, number> = { KRW: 1 };
  for (const currency of ['HKD', 'USD']) {
    const rate = await resolveCurrencyRate(supabase, currency, releasedAt);
    if (rate != null) exchangeRates[currency] = rate;
  }

  // 레거시 오더별 인보이스 — 조회 실패는 로그로 남기고, 최종 차단은 markOrderCostSettled가 재검증한다.
  const { data: legacyRows, error: legacyError } = await supabase
    .from('zen_invoices')
    .select('id')
    .filter('metadata->>source_order_id', 'eq', orderId)
    .neq('status', 'CANCELED')
    .limit(1);
  if (legacyError) {
    logger.error('FinanceOrderSettlementDetailPage: legacy invoice lookup failed', legacyError);
  }

  const snapshot = firstRelation(order.snapshot as any);
  const metadata = (snapshot?.metadata ?? {}) as Record<string, any>;
  const platform = metadata.platform as Record<string, any> | undefined;
  const agency = metadata.agency as Record<string, any> | undefined;
  const shipper = metadata.shipper as Record<string, any> | undefined;

  // TASK-B-410: 등록된 패키지 치수(화면 표시 전용) — 조회 실패는 로그만 남기고 빈 목록으로 둔다.
  const { data: packageRows, error: packageError } = await supabase
    .from('zen_order_packages')
    .select('length, width, height')
    .eq('order_id', orderId)
    .order('created_at', { ascending: true });
  if (packageError) {
    logger.error('FinanceOrderSettlementDetailPage: package dimension lookup failed', packageError);
  }
  const packageDimensions = (packageRows ?? []).map((row: any) => ({
    lengthCm: toNum(row.length),
    widthCm: toNum(row.width),
    heightCm: toNum(row.height),
  }));

  // TASK-B-410 보완: 스냅샷 breakdown.otherChargeItems(구형은 platform 직하)에서 항목 원가만 읽는다.
  const otherChargeItems = extractOtherChargeItems(platform as Record<string, any> | undefined);

  const system: SystemValues | null = platform
    ? {
      actualWeightKg: toNum(platform.actualWeightKg),
      volumetricWeightKg: toNum(platform.volumetricWeightKg),
      chargeableWeightKg: toNum(platform.chargeableWeightKg),
      billingWeightKg: toNum(platform.billingWeightKg),
      totalSellingPrice: toNum(platform.totalSellingPrice),
      baseCostPriceKrw: toNum(platform.baseCostPrice),
      fuelSurchargeCostKrw: toNum(platform.fuelSurchargeCostAmount),
      surgeFeeCostKrw: toNum(platform.surgeFeeCostAmount),
      otherChargeItems,
      packageDimensions,
    }
    : null;

  const platformTotal = toNum(platform?.totalSellingPrice) ?? 0;
  const agencyCostPrice = toNum(agency?.agencyCostPrice) ?? 0;
  const revenueBaseline = {
    agencyTotal: agencyCostPrice > 0 ? agencyCostPrice : platformTotal,
    shipperTotal: toNum(shipper?.finalFreight) ?? platformTotal,
  };

  const { data: savedCharges } = savedRow
    ? await supabase
      .from('zen_ups_actual_other_charges')
      .select('charge_name, amount, currency')
      .eq('order_id', orderId)
    : { data: [] };

  const savedCost: SavedActualCost | null = savedRow
    ? (() => {
      const krwBased = savedRow.base_freight_currency === 'KRW';
      return {
        upsInvoiceNo: savedRow.ups_invoice_no ?? null,
        upsInvoiceDate: savedRow.ups_invoice_date ?? null,
        actualWeightKg: toNum(savedRow.actual_weight_kg),
        actualLengthCm: toNum(savedRow.actual_length_cm),
        actualWidthCm: toNum(savedRow.actual_width_cm),
        actualHeightCm: toNum(savedRow.actual_height_cm),
        baseFreightHkd: toNum(savedRow.base_freight_hkd),
        baseFreightCurrency: savedRow.base_freight_currency ?? 'KRW',
        fuelSurchargeHkd: toNum(savedRow.fuel_surcharge_hkd),
        fuelSurchargeCurrency: savedRow.fuel_surcharge_currency ?? 'KRW',
        surgeFeeHkd: toNum(savedRow.surge_fee_hkd),
        surgeFeeCurrency: savedRow.surge_fee_currency ?? 'KRW',
        otherChargesHkd: toNum(savedRow.other_charges_hkd),
        otherCharges: (savedCharges ?? []).map((charge: any) => ({
          name: charge.charge_name,
          amount: Number(charge.amount) || 0,
          currency: charge.currency || 'KRW',
        })),
        calcVersion: Number(savedRow.calc_version) || 0,
        notes: savedRow.notes ?? null,
        totalCostKrw: Number(savedRow.total_cost_krw ?? 0),
        krwBased,
      };
    })()
    : null;

  // TASK-B-418: 확정 후 행별 원화는 저장된 적용 환율로만 구성한다(신규 환율 조회 없음).
  const savedDisplay = savedRow
    ? buildSavedSettlementDisplay({
      baseFreight: { amount: toNum(savedRow.base_freight_hkd), currency: savedRow.base_freight_currency },
      fuelSurcharge: { amount: toNum(savedRow.fuel_surcharge_hkd), currency: savedRow.fuel_surcharge_currency },
      surgeFee: { amount: toNum(savedRow.surge_fee_hkd), currency: savedRow.surge_fee_currency },
      otherCharges: (savedCharges ?? []).map((charge: any) => ({
        name: charge.charge_name,
        amount: Number(charge.amount) || 0,
        currency: charge.currency || 'KRW',
      })),
      appliedExchangeRates: (savedRow as any).applied_exchange_rates ?? null,
      surchargeRate: toNum((savedRow as any).cost_surcharge_rate),
      releasedDate: releasedAt ?? '',
    })
    : null;

  const detail: OrderSettlementDetailData = {
    orderId: order.id,
    orderNo: order.order_no,
    settlementStatus: (order.cost_settlement_status ?? 'NOT_SETTLED') as CostSettlementStatus,
    costSettledAt: order.cost_settled_at ?? null,
    deliveredAt: deliveredRow?.created_at ?? null,
    releasedAt: releasedAt ?? null,
    shipperName: firstRelation(order.shipper as any)?.name ?? null,
    agencyName: firstRelation(order.agency as any)?.name ?? null,
    upsProductCode: order.ups_product_code ?? null,
    recipientCountryCode: order.recipient_country_code ?? null,
    exchangeRate,
    exchangeRates,
    legacyInvoiced: !legacyError && (legacyRows?.length ?? 0) > 0,
    system,
    revenueBaseline,
    savedCost,
    releasedBasisFallback: releasedRow == null,
    savedDisplay,
  };

  return <OrderSettlementDetail detail={detail} locale={locale} />;
}
