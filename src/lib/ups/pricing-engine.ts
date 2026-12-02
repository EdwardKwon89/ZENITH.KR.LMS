// UPS 요금 계산 엔진 — 순수 함수 (DB 호출 없음)
// Phase 7.1 TASK-172(이식)·173(보강) IMP-145 · An-14 §4
// 원출처: feature/ups-spr03-bkai-rates-admin (TASK-141 IMP-112, 미병합) — 이식하며 아래 2건 보강:
//   1) 원가 +7% 반영 (An-14 §0-1 A1, §3-6 — SNTL 원자료: "원가표 대입 후 +7%가 실질 납부운임")
//   2) 대형포장물(OVERSIZE) 특수 판정 (An-14 §0-1 C — 길이+둘레 300~400cm → 최소청구중량 40kg + 고정요금)

import type {
  UpsFreightInput,
  UpsFreightResult,
  UpsPricingData,
  UpsBreakdown,
  UpsOtherChargeItem,
  UpsZoneWithCountries,
  UpsZone,
  UpsVolumeDivisor,
  UpsOtherCharge,
  UpsSurgeFee,
  ZoneResolveResult,
} from '@/types/ups';

// An-14 §0-1 A1: UPS 원가표 원본값 대비 실 납부운임 할증율. UPS와의 계약 조건 변경 시 이 상수만 수정한다.
export const UPS_COST_SURCHARGE_RATE = 0.07;

// ─────────────────────────────────────────────────────────────────────────────
// TASK-B-412 (Ds_07 §5·§6 안 3): 유류할증 규칙 v2 적용일 게이트
// v1 = 현행 규칙(기본): 급증 sellingAmount 내 유류 내장 · 기타 부가 유류 가산 가능 · 유류는 할인 전 기본 기산
// v2 = JSJung 확정 규칙: 급증 순수값 분리 · 기타 부가 유류 미부과(판매가) · 유류는 (기본+급증 순수) 기산
// 판정일은 오더 등록일(input.orderDate, 기본안). 환경변수 미설정 = 항상 v1(현행) — 설정 해제만으로 즉시 롤백.
// UPS 원가는 v1·v2 동일(규칙 6·Edward 최소 조건 1) — cost 계열은 어느 쪽에서도 바뀌지 않는다.
// ─────────────────────────────────────────────────────────────────────────────
const FUEL_RULE_V2_ENV_KEY = 'FUEL_RULE_V2_EFFICIENT_FROM';

/** 오더 등록일 등을 **KST(UTC+9) 기준 YYYY-MM-DD**로 변환 — 유류할증 규칙 판정일은 KST 날짜 기준이다
 *  (Aiden R-01 권고 2: UTC로 넘기면 KST 자정~09시 등록이 전날로 판정된다).
 *  유효하지 않은 값이면 undefined — 호출부는 undefined를 그대로 넘기고 게이트가 v1로 판정한다. */
export function toKstDateString(d?: string | Date | null): string | undefined {
  if (!d) return undefined;
  const date = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return undefined;
  return new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** 규칙 v2 적용 여부 판정. 게이트 미설정·판정일 미지정이면 false(v1 = 현행) — 단독 배포돼도 금액 변동 없음.
 *  `orderDate`와 환경변수 `FUEL_RULE_V2_EFFICIENT_FROM`은 **둘 다 KST 기준 YYYY-MM-DD**다(문자열 비교).
 *  환경변수를 매번 읽지만, **운영(Vercel) 환경변수 변경은 배포 단위라 재배포가 필요**하다
 *  (Aiden R-01 정정 — 로컬에서는 즉시 반영). 재배포 여부·시점은 Edward 승인 사항. */
export function isFuelRuleV2Applied(orderDate?: string | null): boolean {
  const from = process.env[FUEL_RULE_V2_ENV_KEY] ?? '';
  if (!from) return false;
  if (!orderDate) return false;
  return orderDate.slice(0, 10) >= from.slice(0, 10);
}

// An-14 §0-1 C: 대형포장물 판정 기준 (길이 + 둘레(폭×2+높이×2) cm)
const OVERSIZE_MIN_GIRTH_LENGTH_CM = 300;
const OVERSIZE_MAX_GIRTH_LENGTH_CM = 400;
const OVERSIZE_MIN_BILLING_KG = 40;

// 요율표 조회용 중량 올림 (0.5kg 단위)
export function ceilToHalfKg(weightKg: number): number {
  return Math.ceil(weightKg * 2) / 2;
}

// TASK-B-302 (Issue #1123): 통화별 올림 — KRW는 정수(원) 단위, 그 외(USD 등)는 소수점 2자리(센트) 단위.
// JSJung 확정 정책 "UPS 모든 운임 표출은 올림으로 표출합니다" — 화면 표시뿐 아니라 계산 로직(저장값)에 적용.
// 주의: IEEE float 오차 흡수 — 예) 18.51*100 = 1851.0000000000002, 100.01+18.51 = 118.52000000000001.
// epsilon 내의 오차는 가장 가까운 단위값으로 정규화해 이미 정수/센트인 값이 올림에 의해 +1 되는 것을 방지한다.
export function ceilByCurrency(amount: number, currency: string): number {
  const scale = currency === 'KRW' ? 1 : 100;
  const scaled = amount * scale;
  const nearest = Math.round(scaled);
  const epsilon = 1e-9 * Math.max(1, Math.abs(scaled));
  const fixedScaled = Math.abs(scaled - nearest) < epsilon ? nearest : Math.ceil(scaled);
  return fixedScaled / scale;
}

// DEF-095: 상품별 중량 반올림 단위. UPS 공식 Rate Guide(p.2) 원문 —
// WW_EXPEDITED는 중량과 무관하게 항상 1kg 단위, 그 외 상품은 20kg 이하 0.5kg / 초과 1kg 단위로 올림.
export function resolveBillingWeight(chargeableKg: number, productCode: string): number {
  if (productCode === 'WW_EXPEDITED') return Math.ceil(chargeableKg);
  return chargeableKg <= 20 ? ceilToHalfKg(chargeableKg) : Math.ceil(chargeableKg);
}

// GH#202: UPS product_code → productFamily 매핑 (Zone 조회용)
const PRODUCT_FAMILY_MAP: Record<string, string> = {
  WW_EXPRESS: 'EXPRESS',
  WW_EXPRESS_NONDOC: 'EXPRESS',
  WW_EXPEDITED: 'EXPEDITED',
  WW_SAVER: 'SAVER',
  WW_SAVER_NONDOC: 'SAVER',
  WW_FLIGHT: 'FREIGHT',
  WW_FLIGHT_NONDOC: 'FREIGHT',
};
export function productFamilyFromCode(productCode: string): string {
  for (const [prefix, family] of Object.entries(PRODUCT_FAMILY_MAP)) {
    if (productCode.startsWith(prefix)) return family;
  }
  return 'EXPRESS';
}

// 목적지 국가코드로 Zone 탐색 (TASK-179: productFamily + direction 파라미터 추가, 2단계 Fallback)
// 정확매치 → 실패 시 EXPRESS/EXPORT fallback → 실패 시 null
// fallbackApplied === true이면 fallback으로 찾은 결과 (호출자가 fallback 여부 인지 가능)
//
// DEF-B-044 (Issue #1044): 중국은 UPS 공식 Zone 차트가 CNN(북부, EXPORT Z1/IMPORT Z3)/CNS(남부, Z10)로
// 분리 관리 — ISO 코드 'CN'으로는 조회 불가. destStateProvince(성/직할시 ISO 코드)로 CNS 여부를 판정해
// 정규화한다. CHINA_SOUTH_STATE_CODES는 UPS 공식 PDF 정의(ups_zones_kr.pdf):
// "China South = Fujian, Hainan, Hunan, Yunnan, Jiangxi, Guangxi, Guangdong Provinces and Chongqing City only".
export const CHINA_SOUTH_STATE_CODES = ['FJ', 'HI', 'HN', 'YN', 'JX', 'GX', 'GD', 'CQ'];

export function resolveChinaSubCode(destStateProvince?: string | null): string {
  const state = destStateProvince?.trim().toUpperCase();
  return state && CHINA_SOUTH_STATE_CODES.includes(state) ? 'CNS' : 'CNN';
}

export function resolveZoneByCountry(
  destCountryCode: string,
  zones: UpsZoneWithCountries[],
  productFamily: string = 'EXPRESS',
  direction: string = 'EXPORT',
  destStateProvince?: string
): ZoneResolveResult {
  let code = destCountryCode.toUpperCase();
  const pf = productFamily.toUpperCase();
  const dir = direction.toUpperCase();

  // DEF-B-044: 중국(CN) → CNN/CNS 정규화 (destStateProvince로 남부 여부 판정)
  if (code === 'CN') {
    code = resolveChinaSubCode(destStateProvince);
  }

  // 1단계: 정확매치 (country_code, product_family, direction)
  for (const zone of zones) {
    if (zone.countries.some(
      (c) => c.country_code.toUpperCase() === code
        && (c.product_family?.toUpperCase() ?? 'EXPRESS') === pf
        && (c.direction?.toUpperCase() ?? 'EXPORT') === dir
    )) {
      return { zone, fallbackApplied: false };
    }
  }

  // 2단계: Fallback — EXPRESS/EXPORT (모든 국가에 존재하는 유일한 보장 조합)
  for (const zone of zones) {
    if (zone.countries.some(
      (c) => c.country_code.toUpperCase() === code
        && (c.product_family?.toUpperCase() ?? 'EXPRESS') === 'EXPRESS'
        && (c.direction?.toUpperCase() ?? 'EXPORT') === 'EXPORT'
    )) {
      return { zone, fallbackApplied: true };
    }
  }

  return { zone: null, fallbackApplied: false };
}

// 부피중량 + 청구중량 계산
export function calcChargeableWeight(
  actualKg: number,
  dims?: { l: number; w: number; h: number },
  divisor: UpsVolumeDivisor = 5000
): { chargeableKg: number; volumetricKg: number } {
  if (!dims) return { chargeableKg: actualKg, volumetricKg: 0 };
  const volumetricKg = (dims.l * dims.w * dims.h) / divisor;
  return { chargeableKg: Math.max(actualKg, volumetricKg), volumetricKg };
}

// Issue #476: 다중 패키지 정산중량 합산
// 각 패키지별 개별 계산 후 합산 (옵션1 확정)
export function calcMultiPackageChargeableWeight(
  packages: Array<{ gross_weight_kg: number; dims?: { l: number; w: number; h: number }; divisor?: UpsVolumeDivisor }>
): { totalChargeableKg: number; totalVolumetricKg: number; oversizeApplied: boolean } {
  let totalChargeableKg = 0;
  let totalVolumetricKg = 0;
  let oversizeApplied = false;

  for (const pkg of packages) {
    const { chargeableKg, volumetricKg } = calcChargeableWeight(
      pkg.gross_weight_kg,
      pkg.dims,
      pkg.divisor
    );
    totalVolumetricKg += volumetricKg;

    // 패키지 단위 oversize 적용
    let pkgChargeable = chargeableKg;
    if (isOversizePackage(pkg.dims)) {
      pkgChargeable = Math.max(pkgChargeable, OVERSIZE_MIN_BILLING_KG);
      oversizeApplied = true;
    }
    totalChargeableKg += pkgChargeable;
  }

  return { totalChargeableKg, totalVolumetricKg, oversizeApplied };
}

// An-14 §0-1 C: 대형포장물 여부 판정. 길이 + 둘레(폭×2+높이×2) > 300cm이고 UPS 최대(400cm) 이하인 경우 적용.
export function isOversizePackage(dims?: { l: number; w: number; h: number }): boolean {
  if (!dims) return false;
  const girthPlusLength = dims.l + 2 * (dims.w + dims.h);
  return girthPlusLength > OVERSIZE_MIN_GIRTH_LENGTH_CM && girthPlusLength <= OVERSIZE_MAX_GIRTH_LENGTH_CM;
}

// 대형포장물 규칙 적용: 최소청구중량 40kg 강제 + OVERSIZE 부가요금 강제 포함
export function applyOversizeRule(
  billingKg: number,
  dims?: { l: number; w: number; h: number }
): { billingKg: number; applied: boolean } {
  if (!isOversizePackage(dims)) return { billingKg, applied: false };
  return { billingKg: Math.max(billingKg, OVERSIZE_MIN_BILLING_KG), applied: true };
}

// 기타 부가요금 합산 (유류할증료 연동 포함)
// TASK-B-302 (Issue #1123): 판매 항목은 각 charge별 개별 올림 후 합산 — 화면에 표시되는 개별 항목 합이
// 표시 합계와 항상 일치(검산 정합성)하도록 함. costTotal/base_c/fuel_c는 원가 계열이라 올림 미적용(범위 밖).
function applyOtherCharges(
  charges: UpsOtherCharge[],
  fuelRate: number,
  currency: string,
  // TASK-B-412 (Ds_07 §2 규칙 2·§10 DEF-168 흡수): v2에서는 기타 부가의 유류 가산을 붙이지 않는다.
  // 원가(fuel_c)는 UPS 원가 불변(규칙 6)에 따라 v1과 동일하게 유지한다.
  ruleV2 = false
): { sellingTotal: number; costTotal: number; items: UpsOtherChargeItem[] } {
  let sellingTotal = 0;
  let costTotal = 0;
  const items: UpsOtherChargeItem[] = [];
  for (const c of charges) {
    const base_s = Number(c.selling_price ?? 0);
    const base_c = Number(c.cost_price ?? 0);
    const fuel_s = !ruleV2 && c.fuel_surcharge_applicable ? base_s * fuelRate : 0;
    const fuel_c = c.fuel_surcharge_applicable ? base_c * fuelRate : 0;
    const itemSelling = ceilByCurrency(base_s + fuel_s, currency);
    sellingTotal += itemSelling;
    costTotal += base_c + fuel_c;
    items.push({
      chargeId: c.id, chargeCode: c.charge_code, chargeName: c.charge_name,
      unit: c.unit, sellingBase: base_s, costBase: base_c,
      fuelSurchargeSelling: fuel_s, fuelSurchargeCost: fuel_c,
    });
  }
  return { sellingTotal, costTotal, items };
}

// 계산 근거 상세 객체 조립
// TASK-B-302 (Issue #1123): fuelSellAmt(이미 올림 적용된 값)를 파라미터로 전달받아 재사용 —
// 본문에서 재계산하지 않아 fuelSurchargeSellingAmount(result)와 breakdown 표시값이 항상 일치.
function buildBreakdown(
  input: UpsFreightInput,
  data: UpsPricingData,
  chargeableKg: number,
  volumetricKg: number,
  billingKg: number,
  oc: ReturnType<typeof applyOtherCharges>,
  oversizeApplied: boolean,
  baseRateId: string,
  baseSellingPrice: number,
  baseCostPrice: number,
  surge: ReturnType<typeof applySurgeFee>,
  fuelSellAmt: number,
  ruleV2: boolean,
): UpsBreakdown {
  const fuelRate = Number(data.fuelSurcharge?.selling_rate ?? 0);
  const fuelCostRate = Number(data.fuelSurcharge?.cost_rate ?? 0);
  return {
    zone: { zone_code: data.zone.zone_code, zone_name: data.zone.zone_name },
    product: {
      product_code: data.product.product_code,
      product_name: data.product.product_name,
      cargo_type: data.product.cargo_type,
    },
    actualWeightKg: input.actualWeightKg, volumetricWeightKg: volumetricKg,
    chargeableWeightKg: chargeableKg, volumetricDivisor: input.volumetricDivisor ?? 5000,
    billingWeightKg: billingKg,
    baseRateId, baseSellingPrice, baseCostPrice,
    costSurchargeRate: UPS_COST_SURCHARGE_RATE,
    fuelSurchargeId: data.fuelSurcharge?.id ?? null, fuelSurchargeRate: fuelRate,
    fuelSurchargeSellingAmount: fuelSellAmt,
    fuelSurchargeCostAmount: baseCostPrice * fuelCostRate,
    otherChargeItems: oc.items,
    otherChargesSellingTotal: oc.sellingTotal,
    otherChargesCostTotal: oc.costTotal,
    surgeFeeId: surge.id,
    surgeFeeSellingRatePerKg: surge.sellingRatePerKg,
    surgeFeeSellingAmount: surge.sellingAmount,
    surgeFeePureSellingAmount: surge.pureSellingAmount,
    surgeFeeCostAmount: surge.costAmount,
    fuelRuleVersion: ruleV2 ? 2 : 1,
    oversizeApplied,
    fallbackApplied: data.fallbackApplied ?? false,
    nonDocRateApplied: data.nonDocRateApplied ?? false,
  };
}

// 급증 긴급 수수료(Surge Emergency Fee) 계산 — kg당 단가 × 청구중량(billingKg, 올림/반올림 및 대형포장물 최소중량까지
// 반영된 최종 청구중량 — 기본운임 산정에 쓰이는 것과 동일한 값), 유류할증료 부과 대상 (Issue #491, 2026-08-10 JSJung 확정)
// 도착국·기준일(effectiveDate, 미지정 시 오늘) 기준으로 유효한 단가 1건을 호출자가 미리 조회해 data.surgeFee로 전달한다.
// TASK-B-302 (Issue #1123): sellingAmount는 올림 적용. costAmount는 원가 계열이라 범위 밖 — 유지.
function applySurgeFee(
  surgeFee: UpsSurgeFee | null | undefined,
  billingKg: number,
  fuelRate: number,
  fuelCostRate: number,
  currency: string,
  // TASK-B-412 (Ds_07 §2 규칙 3): v2에서는 sellingAmount를 순수값(kg당 단가 × 청구중량)만 남긴다.
  // 급증분의 유류는 fuelSurchargeSellingAmount로 합산된다(엔진 상단의 v2 유류 계산).
  // TASK-B-414 (Issue #1647, JSJung 결정): v2에서는 **원가(costAmount)도 순수값**으로 바꾸고,
  // 급증분 원가 유류는 computeUpsFreight의 fuelCostAmt로 옮긴다(총액 불변 — 배분만 변경).
  ruleV2 = false
): { id: string | null; sellingRatePerKg: number; sellingAmount: number; pureSellingAmount: number; pureCostAmount: number; costAmount: number } {
  if (!surgeFee) {
    return { id: null, sellingRatePerKg: 0, sellingAmount: 0, pureSellingAmount: 0, pureCostAmount: 0, costAmount: 0 };
  }
  const baseSelling = Number(surgeFee.selling_rate_per_kg) * billingKg;
  const baseCost = Number(surgeFee.cost_rate_per_kg) * billingKg;
  const pureSelling = ceilByCurrency(baseSelling, currency);
  return {
    id: surgeFee.id,
    sellingRatePerKg: Number(surgeFee.selling_rate_per_kg),
    sellingAmount: ruleV2 ? pureSelling : ceilByCurrency(baseSelling + baseSelling * fuelRate, currency),
    pureSellingAmount: pureSelling,
    pureCostAmount: baseCost,
    // v1: 급증 원가에 유류 내장 / v2: 순수값만 (유류는 fuelCostAmt로 이동 — 총액 동일)
    costAmount: ruleV2 ? baseCost : baseCost + baseCost * fuelCostRate,
  };
}

// 메인: 사전 조회된 데이터로 UPS 운임 계산 (순수 함수)
// data.otherCharges: 이번 계산에 실제 적용할 부가요금 목록(호출자가 incoterms·옵션에 따라 미리 선별해서 전달).
// data.oversizeCharge: OVERSIZE 공통코드 원본(선택). 치수 조건 충족 시 자동으로 강제 포함된다.
export function computeUpsFreight(
  input: UpsFreightInput,
  data: UpsPricingData & { oversizeCharge?: UpsOtherCharge }
): UpsFreightResult {
  // TASK-B-302 (Issue #1123): 통화는 함수 전체에서 사용되므로 맨 앞에서 결정 (기존에는 return 직전에서만 결정)
  const currency = data.baseRate?.currency || data.weightTierRates?.[0]?.currency || data.freightMinimum?.currency || 'KRW';

  const dims = (input.dimL && input.dimW && input.dimH)
    ? { l: input.dimL, w: input.dimW, h: input.dimH } : undefined;
  const { chargeableKg, volumetricKg } = calcChargeableWeight(
    input.actualWeightKg, dims, input.volumetricDivisor
  );

  // 1. 중량 반올림 및 대형포장물 룰 적용
  const initialBillingWeight = resolveBillingWeight(chargeableKg, data.product.product_code);
  const { billingKg: billingAfterOversize, applied: oversizeApplied } = applyOversizeRule(
    initialBillingWeight, dims
  );

  // 2. 제품군 판별
  const productFamily = productFamilyFromCode(data.product.product_code);

  // 3. 기본 요율 계산 (제품군별 임계값 기반 + 초과분 per-kg)
  const actualWeight = billingAfterOversize;
  let baseSellingPrice = 0;
  let baseCostPrice = 0;
  let baseRateId = '';

  if (productFamily === 'FREIGHT') {
    if (!data.freightMinimum) {
      throw new Error(`Freight(${data.product.product_code}) 최소운임이 등록되어 있지 않습니다.`);
    }
    if (actualWeight <= 70.0) {
      baseSellingPrice = Number(data.freightMinimum.min_charge_selling);
      baseCostPrice = Number(data.freightMinimum.min_charge_cost) * (1 + UPS_COST_SURCHARGE_RATE);
      baseRateId = data.freightMinimum.id;
    } else {
      if (!data.weightTierRates || data.weightTierRates.length === 0) {
        throw new Error(`Freight 70kg 초과 중량(${actualWeight}kg)에 적용할 per-kg 요율 테이블이 비어 있습니다.`);
      }
      const tier = data.weightTierRates.find(
        (t) => Number(t.tier_min_kg) <= actualWeight && (t.tier_max_kg === null || actualWeight <= Number(t.tier_max_kg))
      );
      if (!tier) {
        throw new Error(`Freight 해당 중량(${actualWeight}kg)에 매핑되는 70kg 초과 요율 구간을 찾을 수 없습니다.`);
      }
      const minSelling = Number(data.freightMinimum.min_charge_selling);
      const minCost = Number(data.freightMinimum.min_charge_cost);
      baseSellingPrice = minSelling + (actualWeight - 70) * Number(tier.price_per_kg_selling);
      baseCostPrice = (minCost + (actualWeight - 70) * Number(tier.price_per_kg_cost)) * (1 + UPS_COST_SURCHARGE_RATE);
      baseRateId = tier.id;
    }
  } else {
    // Express / Saver / Expedited
    if (actualWeight <= 20.0) {
      if (!data.baseRate) {
        throw new Error(`해당 조건(제품·Zone·중량 ${actualWeight}kg)의 기준요금이 등록되어 있지 않습니다.`);
      }
      baseSellingPrice = Number(data.baseRate.selling_price);
      baseCostPrice = Number(data.baseRate.cost_price) * (1 + UPS_COST_SURCHARGE_RATE);
      baseRateId = data.baseRate.id;
    } else {
      if (!data.baseRate) {
        throw new Error(`해당 조건에 20kg 기준요금이 등록되어 있지 않습니다.`);
      }
      if (!data.weightTierRates || data.weightTierRates.length === 0) {
        throw new Error(`20kg 초과 중량(${actualWeight}kg)에 적용할 per-kg 요율 테이블이 비어 있습니다.`);
      }
      const tier = data.weightTierRates.find(
        (t) => Number(t.tier_min_kg) <= actualWeight && (t.tier_max_kg === null || actualWeight <= Number(t.tier_max_kg))
      );
      if (!tier) {
        throw new Error(`해당 중량(${actualWeight}kg)에 매핑되는 20kg 초과 요율 구간을 찾을 수 없습니다.`);
      }
      const baseSelling = Number(data.baseRate.selling_price);
      const baseCost = Number(data.baseRate.cost_price);
      baseSellingPrice = baseSelling + (actualWeight - 20) * Number(tier.price_per_kg_selling);
      baseCostPrice = (baseCost + (actualWeight - 20) * Number(tier.price_per_kg_cost)) * (1 + UPS_COST_SURCHARGE_RATE);
      baseRateId = tier.id;
    }
  }

  // TASK-B-302 (Issue #1123): 기본운임 판매가는 4개 분기(FREIGHT ≤70/초과, EXPRESS·SAVER ≤20/초과) 공통 지점에서 올림.
  // 원가(baseCostPrice)는 내부 마진 추적용 — 범위 밖, 그대로 유지.
  baseSellingPrice = ceilByCurrency(baseSellingPrice, currency);

  // 4. 부가요금 및 유류할증료 계산 (DWB·공용 최소운임 스텝 제거 — Issue #303)
  const fuelRate = Number(data.fuelSurcharge?.selling_rate ?? 0);
  const fuelCostRate = Number(data.fuelSurcharge?.cost_rate ?? 0);

  // TASK-B-412 (Ds_07 §6 안 3): 규칙 v2 판정 — 게이트 미설정이면 항상 false(현행). orderDate 미지정도 v1.
  const ruleV2 = isFuelRuleV2Applied(input.orderDate);

  // 급증을 유류보다 먼저 계산한다 — v2의 유류 기산 기준(기본+급증 순수)에 급증 순수값이 필요하기 때문.
  // v1은 유류가 급증에 의존하지 않으므로 순서 변경이 결과에 영향을 주지 않는다.
  const surge = applySurgeFee(data.surgeFee, actualWeight, fuelRate, fuelCostRate, currency, ruleV2);

  // TASK-B-302: 유류할증 판매가는 이미 올림된 baseSellingPrice 기준으로 계산 후 올림
  // TASK-B-412 (Ds_07 규칙 2): v2는 (할인 전 기본 + 급증 순수)를 기산 기준으로 한다 —
  // 할인 후 기산 유류는 할인율을 아는 대리점·화주 단계에서 계산한다(Ds_07 §3.6 방향 ii, PR-B).
  // TASK-B-414 (Issue #1647, JSJung 결정 — 규칙 6 재해석 "원가 총액 불변"):
  //   v2의 원가 유류 = (원가 기본 + 순수 원가 급증) × 원가 유류율.
  //   급증 원가는 순수값만 남기고(applySurgeFee의 costAmount) 그 유류분이 여기로 옮겨간다 —
  //   v1의 총액 = base + surge×(1+fuelCostRate) + baseCostPrice×fuelCostRate + oc 이고,
  //   v2의 총액 = base + surge + (baseCostPrice+surge)×fuelCostRate + oc 로 **항배분만 다르고 값은 같다**.
  const fuelSellAmt = ruleV2
    ? ceilByCurrency((baseSellingPrice + surge.pureSellingAmount) * fuelRate, currency)
    : ceilByCurrency(baseSellingPrice * fuelRate, currency);
  const fuelCostAmt = ruleV2
    ? (baseCostPrice + surge.pureCostAmount) * fuelCostRate
    : baseCostPrice * fuelCostRate;

  const effectiveOtherCharges = [...data.otherCharges];
  if (oversizeApplied && data.oversizeCharge && !effectiveOtherCharges.some((c) => c.id === data.oversizeCharge!.id)) {
    effectiveOtherCharges.push(data.oversizeCharge);
  }
  const oc = applyOtherCharges(effectiveOtherCharges, fuelRate, currency, ruleV2);

  return {
    chargeableWeightKg: chargeableKg,
    billingWeightKg: actualWeight,
    baseSellingPrice,
    baseCostPrice,
    fuelSurchargeSellingAmount: fuelSellAmt,
    fuelSurchargeCostAmount: fuelCostAmt,
    otherChargesSellingTotal: oc.sellingTotal,
    otherChargesCostTotal: oc.costTotal,
    surgeFeeSellingAmount: surge.sellingAmount,
    surgeFeeCostAmount: surge.costAmount,
    // TASK-B-302: 각 항목이 이미 개별 올림된 값이므로 합산한다. KRW는 정수+정수=정수로 그대로이며,
    // USD는 IEEE float 연산으로 2자리 합이 드리프트(예: 100.01+18.51=118.52000000000001)할 수 있어
    // 통화별 올림을 한 번 더 적용해 정확한 센트 단위로 정규화한다 (KRW 정수에는 영향 없음 — identity).
    totalSellingPrice: ceilByCurrency(baseSellingPrice + fuelSellAmt + oc.sellingTotal + surge.sellingAmount, currency),
    totalCostPrice: baseCostPrice + fuelCostAmt + oc.costTotal + surge.costAmount,
    currency,
    breakdown: buildBreakdown(
      input, data, chargeableKg, volumetricKg, actualWeight, oc, oversizeApplied, baseRateId, baseSellingPrice, baseCostPrice, surge, fuelSellAmt, ruleV2
    ),
  };
}
