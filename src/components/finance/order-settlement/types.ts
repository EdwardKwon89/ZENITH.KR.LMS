// TASK-B-369 (Issue #1425) — 오더정산 화면 공용 타입/표시 헬퍼.
// 서버 액션 DTO(getOrdersForCostSettlement)와 구조적으로 동일한 로컬 타입을 사용한다.
// 권한·금액 판정은 클라이언트에서 재계산하지 않고 서버 응답값만 표시한다.

export type CostSettlementStatus = 'NOT_SETTLED' | 'SETTLED';

export interface OrderSettlementRow {
  orderId: string;
  orderNo: string;
  shipperName: string | null;
  agencyName: string | null;
  deliveredAt: string | null;
  settlementStatus: CostSettlementStatus;
  costSettledAt: string | null;
  upsInvoiceNo: string | null;
  hasActualCost: boolean;
  legacyInvoiced: boolean;
  excludedReason: 'LEGACY_INVOICED' | null;
}

export interface OrderSettlementFilter {
  status: CostSettlementStatus | 'ALL';
  from: string;
  to: string;
  q?: string;
}

export interface SystemOtherChargeItem {
  name: string;
  /** 등록 시 저장된 항목 원가(costBase). 유류할증 원가는 더하지 않으며 7% 가산도 없음. */
  amountKrw: number;
}

export interface SystemPackageDimension {
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
}

export interface SystemValues {
  actualWeightKg: number | null;
  volumetricWeightKg: number | null;
  chargeableWeightKg: number | null;
  billingWeightKg: number | null;
  totalSellingPrice: number | null;
  /**
   * TASK-B-410 (Issue #1625): 「시스템 등록값」 열에 표시할 admin 원가.
   * 모두 오더 등록 시 저장된 스냅샷 값(KRW)이며, 화면에서 출고확정일 환율로 입력 통화 환산만 한다.
   * 7% 가산은 기본운임(baseCostPrice)에 이미 반영된 저장값을 그대로 쓴다(재계산 금지).
   */
  baseCostPriceKrw: number | null;
  fuelSurchargeCostKrw: number | null;
  surgeFeeCostKrw: number | null;
  otherChargeItems: SystemOtherChargeItem[];
  packageDimensions: SystemPackageDimension[];
}

export interface SavedActualCost {
  upsInvoiceNo: string | null;
  upsInvoiceDate: string | null;
  actualWeightKg: number | null;
  actualLengthCm: number | null;
  actualWidthCm: number | null;
  actualHeightCm: number | null;
  baseFreightHkd: number | null;
  baseFreightCurrency: string | null;
  fuelSurchargeHkd: number | null;
  fuelSurchargeCurrency: string | null;
  surgeFeeHkd: number | null;
  surgeFeeCurrency: string | null;
  otherChargesHkd: number | null;
  otherCharges: Array<{ name: string; amount: number; currency: string }>;
  calcVersion: number;
  notes: string | null;
  totalCostKrw: number;
  /** KRW 기준으로 저장된 기존 행이면 HKD 입력으로 프리필하지 않는다. */
  krwBased: boolean;
}

/**
 * TASK-B-410 (Issue #1625) 보완 — 스냅샷에서 기타 부가운임 원가 항목을 읽는다.
 * - 원본 위치: `metadata.platform.breakdown.otherChargeItems`, 구형 스냅샷은 `platform.otherChargeItems` 보조.
 * - 금액은 **항목 원가(costBase)만** 사용한다(유류할증 원가 미가산, 7% 가산 없음) — JSJung 확정.
 */
export function extractOtherChargeItems(
  platform: Record<string, any> | null | undefined,
): SystemOtherChargeItem[] {
  const breakdown = platform?.breakdown as Record<string, any> | undefined;
  const source = breakdown?.otherChargeItems ?? platform?.otherChargeItems;
  if (!Array.isArray(source)) return [];
  return (source as any[])
    .map((item) => {
      const raw = Number(item?.costBase);
      return {
        name: String(item?.chargeName ?? item?.name ?? '').trim(),
        amountKrw: Number.isFinite(raw) ? raw : 0,
      };
    })
    .filter((item) => item.name.length > 0);
}

export interface OrderSettlementDetailData {
  orderId: string;
  orderNo: string;
  settlementStatus: CostSettlementStatus;
  costSettledAt: string | null;
  deliveredAt: string | null;
  releasedAt: string | null;
  shipperName: string | null;
  agencyName: string | null;
  upsProductCode: string | null;
  recipientCountryCode: string | null;
  exchangeRate: number | null;
  /** 통화별 KRW 환산 환율(1 KRW = rate × 통화). KRW는 1. 조회 실패 통화는 키 없음. */
  exchangeRates: Record<string, number>;
  legacyInvoiced: boolean;
  system: SystemValues | null;
  revenueBaseline: { agencyTotal: number; shipperTotal: number };
  savedCost: SavedActualCost | null;
}

const krwFormatter = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 0 });
const decimalFormatter = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 });

/** KRW 천 단위 포맷 — 서버 금액을 그대로 표시(클라이언트 재계산 없음). */
export function formatKrw(value: number | null | undefined): string {
  return krwFormatter.format(Math.round(Number(value) || 0));
}

/** 중량·치수 등 소수 표시. */
export function formatDecimal(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  return decimalFormatter.format(Number(value));
}

/**
 * TASK-B-410 (Issue #1625): 저장된 KRW 원가를 행 입력 통화로 환산한다.
 * - 환율은 서버가 출고확정일 기준으로 전달한 값만 쓴다(클라이언트 임의 fallback 없음).
 * - KRW는 환산하지 않는다. 해당 통화 환율이 없으면 null → 화면은 '—'.
 */
export function convertKrwToCurrency(
  amountKrw: number | null | undefined,
  currency: string,
  rates: Record<string, number> | null | undefined,
): number | null {
  if (amountKrw == null || !Number.isFinite(Number(amountKrw))) return null;
  const code = String(currency || 'KRW').toUpperCase();
  if (code === 'KRW') return Number(amountKrw);
  const rate = rates?.[code];
  if (rate == null || !Number.isFinite(Number(rate)) || Number(rate) <= 0) return null;
  return Number(amountKrw) / Number(rate);
}

/** ISO 타임스탬프 → KST 날짜(YYYY-MM-DD). 목록/상세의 배송완료·정산일 표시용. */
export function formatKstDate(value: string | null | undefined): string {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });
}

/** 금액 입력 문자열 → 숫자 | null (빈 문자열은 미입력으로 취급). */
export function toNumberOrNull(value: string): number | null {
  if (value.trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
