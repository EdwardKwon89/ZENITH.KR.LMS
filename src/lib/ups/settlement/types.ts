export interface SettlementMoneyInput {
  amount: number;
  currency?: string;
}

export interface SettlementChargeInput {
  name: string;
  amount: number;
  currency?: string;
}

export interface UpsSettlementInput {
  orderId: string;
  actualWeightKg?: number;
  actualLengthCm?: number;
  actualWidthCm?: number;
  actualHeightCm?: number;
  /** 기본운임(원가). 통화 미지정 시 KRW. */
  baseFreight?: SettlementMoneyInput;
  fuelSurcharge?: SettlementMoneyInput;
  surgeFee?: SettlementMoneyInput;
  otherCharges?: SettlementChargeInput[];
  upsInvoiceNo?: string;
  upsInvoiceDate?: string;
  notes?: string;
}

export interface SettlementCostSummary {
  releasedDate: string;
  baseCurrency: string;
  exchangeRates: Record<string, number>;
  totalCostKrw: number;
  baseCostKrw: number;
  fuelCostKrw: number;
  surgeCostKrw: number;
  otherChargesCostKrw: number;
  baseRawKrw: number;
  surchargeRate: number;
  surchargeAmountKrw: number;
  appliedExchangeRates: Record<string, number>;
}

export interface SettlementRunTierAmount {
  tier: 'ADMIN_TO_AGENCY' | 'SHIPPER';
  base_freight: number;
  fuel_surcharge: number;
  surge_fee: number;
  other_charges: number;
  freight_adjustment: number;
  settlement_charges_total: number;
  line_total: number;
}

export interface SettlementRunCharge {
  tier: 'ADMIN_TO_AGENCY' | 'SHIPPER';
  line_no: number;
  name: string;
  amount: number;
}

/**
 * TASK-B-418 (Issue #1663): 정산 화면 행별 원화 표시용.
 * `rate`/`krw`가 null이면 환율이 없다는 뜻이며 화면은 `-(환율없음)`으로 표시한다.
 */
export interface SettlementCostDisplayLine {
  key: 'base' | 'fuel' | 'surge' | 'other';
  /** other 전용 */
  lineNo?: number;
  /** other 전용 */
  name?: string;
  amount: number;
  currency: string;
  rate: number | null;
  rateDate: string | null;
  krw: number | null;
}

export interface SettlementCostDisplay {
  releasedDate: string;
  lines: SettlementCostDisplayLine[];
  missingRates: string[];
  /** 통화 → 적용 환율·환율 행 날짜 */
  rates: Record<string, { rate: number | null; rateDate: string | null }>;
}

export interface SettlementPreviewFull {
  releasedDate: string;
  chargeWeightKg: number;
  cost: SettlementCostSummary;
  amounts: SettlementRunTierAmount[];
  charges: SettlementRunCharge[];
}

/**
 * 화면 응답용. 환율 누락 시 `cost/amounts/charges`가 없을 수 있다(TASK-B-418).
 * 계산·확정 경로는 `SettlementPreviewFull`을 쓴다.
 */
export interface UpsSettlementPreview extends Partial<SettlementPreviewFull> {
  releasedDate: string;
  chargeWeightKg: number;
  /** TASK-B-418: 표시 전용(저장·확정 경로는 사용하지 않는다) */
  display?: SettlementCostDisplay;
  missingRates?: string[];
}

export interface UpsSettlementActionResult {
  success: boolean;
  error?: string;
  preview?: UpsSettlementPreview;
  runId?: string;
  version?: number;
}

export class SettlementCurrencyError extends Error {
  constructor(currency: string) {
    super(`MISSING_RATE:${currency}`);
    this.name = 'SettlementCurrencyError';
  }
}

/** 상품/도착국 등 매출 estimate에 필요한 입력을 확정할 수 없을 때. */
export class SettlementEstimateError extends Error {
  readonly reason: 'PRODUCT_NOT_FOUND' | 'DEST_COUNTRY_MISSING';

  constructor(reason: 'PRODUCT_NOT_FOUND' | 'DEST_COUNTRY_MISSING') {
    super(reason);
    this.name = 'SettlementEstimateError';
    this.reason = reason;
  }
}
