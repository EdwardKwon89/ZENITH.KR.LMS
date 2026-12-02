// TASK-B-412 PR-B (R-09 회귀 테스트) — 3단계 대칭성 (Ds_07 §9, 210 가이드 §4.1)
// "구조적으로 유사한 함수쌍이 동일한 의미론(할인 후 기본 기준 유류·급증 순수값)을 따르는지"를
// 같은 fixture 입력으로 직접 비교 단언한다. 개별 함수 정확성 테스트와 별도 카테고리로 분리한다(§4.1 원칙).
import { describe, it, expect, afterEach } from 'vitest';
import { computeUpsFreight, isFuelRuleV2Applied } from '@/lib/ups/pricing-engine';
import { computeAgencyFreight } from '@/lib/ups/agency-pricing';
import { computeShipperFreight } from '@/lib/ups/shipper-pricing';
import type { UpsPricingData, UpsFreightInput, UpsOtherCharge, UpsSurgeFee } from '@/types/ups';

const ENV_KEY = 'FUEL_RULE_V2_EFFICIENT_FROM';
afterEach(() => {
  delete process.env[ENV_KEY];
});

// 가상 단순 값 (R-21: 실제 금액 아님)
const FUEL_RATE = 0.185;
const BASE_SELLING = 85000;
const SURGE_PURE = 15000; // 3,000 × 5kg
const OTHER_SELLING = 10000;
const AGENCY_DISCOUNT = 0.1;
const SHIPPER_DISCOUNT = 0.2;

const baseData = (): UpsPricingData => ({
  zone: { id: 'z1', zone_code: 'Z8', zone_name: 'North America', description: null, is_active: true, sort_order: 8, created_at: '', created_by: null } as any,
  product: { id: 'p1', product_code: 'WW_EXPRESS_NONDOC', sub_code: null, product_name: 'Express', cargo_type: 'NON_DOC', ddu_available: false, ddp_available: true, is_active: true, sort_order: 1, created_at: '' } as any,
  baseRate: { id: 'r1', product_id: 'p1', zone_id: 'z1', weight_kg: 5, selling_price: BASE_SELLING, cost_price: 68000, currency: 'KRW', valid_from: '2026-07-01', valid_until: null, is_active: true, created_at: '', created_by: null } as any,
  fuelSurcharge: { id: 'f1', product_id: null, effective_week: '2026-06-29', selling_rate: FUEL_RATE, cost_rate: 0.155, created_at: '', created_by: null } as any,
  otherCharges: [
    {
      id: 'oc1', charge_code: 'DUTY', charge_name: 'Duty', unit: 'EA',
      fuel_surcharge_applicable: true, selling_price: OTHER_SELLING, cost_price: 8000, currency: 'KRW',
      is_active: true, created_at: '', created_by: null,
    } as UpsOtherCharge,
  ],
  surgeFee: {
    id: 's1', product_id: 'p1', selling_rate_per_kg: 3000, cost_rate_per_kg: 2000,
    effective_week: '2026-06-29', created_at: '', created_by: null,
  } as UpsSurgeFee,
});

const input = (orderDate?: string): UpsFreightInput => ({
  productId: 'p1', destCountryCode: 'USA', actualWeightKg: 5, orderDate,
});

/** 3단계를 한 흐름으로 조합 — estimate-core의 실제 연결 구조와 동일한 순서로 쓴다.
 *  ruleV2 인자는 "v2를 시도하는 주문"이며, 실제 적용 여부는 isFuelRuleV2Applied(게이트)가 결정한다
 *  — estimate-core가 실제로 그렇게 연결한다(게이트 OFF면 항상 v1). */
function compute3Tier(wantV2: boolean, agencyDiscount = AGENCY_DISCOUNT, shipperDiscount = SHIPPER_DISCOUNT) {
  const orderDate = wantV2 ? '2026-12-03' : undefined;
  const platform = computeUpsFreight(input(orderDate), baseData());
  const ruleV2 = isFuelRuleV2Applied(orderDate); // 게이트 판정 (미설정이면 항상 false)
  const fuelRate = Number(platform.breakdown.fuelSurchargeRate ?? 0);
  const surgePure = Number(platform.breakdown.surgeFeePureSellingAmount ?? 0);

  const agency = computeAgencyFreight({
    baseSellingPrice: platform.baseSellingPrice,
    fuelSurchargeSellingAmount: platform.fuelSurchargeSellingAmount,
    otherChargesSellingTotal: platform.otherChargesSellingTotal,
    surgeFeeSellingAmount: platform.surgeFeeSellingAmount,
    discountRate: agencyDiscount,
    agencyOtherCharges: [],
    currency: platform.currency,
    ...(ruleV2 ? { ruleV2: true as const, fuelRate, surgePureSellingAmount: surgePure } : {}),
  });

  const shipper = computeShipperFreight(
    platform.baseSellingPrice,
    platform.fuelSurchargeSellingAmount,
    platform.otherChargesSellingTotal,
    shipperDiscount,
    platform.surgeFeeSellingAmount,
    platform.currency,
    ruleV2 ? { rate: fuelRate, surgePure } : null
  );

  return { platform, agency, shipper, fuelRate, surgePure };
}

describe('TC-412-S1: 3단계 대칭성 — 할인율 0%에서 값 일치 (기준선)', () => {
  it('v2에서 할인율 0%이면 platform·agency·shipper의 판매 합계가 모두 같다', () => {
    process.env[ENV_KEY] = '2000-01-01';
    const { platform, agency, shipper } = compute3Tier(true, 0, 0);

    const platformTotal = platform.baseSellingPrice + platform.fuelSurchargeSellingAmount
      + platform.surgeFeeSellingAmount + platform.otherChargesSellingTotal;
    expect(agency.baseSellingPrice + agency.fuelSurchargeSellingAmount + agency.surgeFeeSellingAmount + agency.otherChargesSellingTotal)
      .toBe(platformTotal);
    expect(shipper.baseSellingPrice + shipper.fuelSurchargeSellingAmount + shipper.surgeFeeSellingAmount + shipper.otherChargesSellingTotal)
      .toBe(platformTotal);
  });

  it('v1에서도 할인율 0%이면 3단계가 같다 (기존 대칭성 유지)', () => {
    delete process.env[ENV_KEY];
    const { platform, agency, shipper } = compute3Tier(false, 0, 0);

    const platformTotal = platform.baseSellingPrice + platform.fuelSurchargeSellingAmount
      + platform.surgeFeeSellingAmount + platform.otherChargesSellingTotal;
    expect(agency.baseSellingPrice + agency.fuelSurchargeSellingAmount + agency.surgeFeeSellingAmount + agency.otherChargesSellingTotal)
      .toBe(platformTotal);
    expect(shipper.baseSellingPrice + shipper.fuelSurchargeSellingAmount + shipper.surgeFeeSellingAmount + shipper.otherChargesSellingTotal)
      .toBe(platformTotal);
  });
});

describe('TC-412-S2: v2 단계별 유류 = (자기 할인 후 기본 + 급증 순수) × 유류율 (규칙 2)', () => {
  it('대리점 단계: 할인 후 기본 76,500 기준 유류를 자체 계산한다', () => {
    process.env[ENV_KEY] = '2000-01-01';
    const { agency } = compute3Tier(true, AGENCY_DISCOUNT);
    const expectedDiscountedBase = Math.ceil(BASE_SELLING * (1 - AGENCY_DISCOUNT));
    expect(agency.baseSellingPrice).toBe(expectedDiscountedBase);
    expect(agency.fuelSurchargeSellingAmount)
      .toBe(Math.ceil((expectedDiscountedBase + SURGE_PURE) * FUEL_RATE));
  });

  it('화주 단계: 더 높은 할인율이면 유류도 더 작다 (단계별 규칙 동일 적용)', () => {
    process.env[ENV_KEY] = '2000-01-01';
    const { agency, shipper } = compute3Tier(true, AGENCY_DISCOUNT, SHIPPER_DISCOUNT);
    // 화주 할인율(20%) > 대리점 할인율(10%) → 화주 기본·유류가 더 작다
    expect(shipper.baseSellingPrice).toBeLessThan(agency.baseSellingPrice);
    expect(shipper.fuelSurchargeSellingAmount).toBeLessThan(agency.fuelSurchargeSellingAmount);
    const expectedShipperBase = Math.ceil(BASE_SELLING * (1 - SHIPPER_DISCOUNT));
    expect(shipper.fuelSurchargeSellingAmount)
      .toBe(Math.ceil((expectedShipperBase + SURGE_PURE) * FUEL_RATE));
  });

  it('단계별 합계는 서로 다르다 — "수렴"하지 않는다 (Ds_07 §13.4)', () => {
    process.env[ENV_KEY] = '2000-01-01';
    const { platform, agency, shipper } = compute3Tier(true);
    const totals = [
      platform.baseSellingPrice + platform.fuelSurchargeSellingAmount + platform.surgeFeeSellingAmount + platform.otherChargesSellingTotal,
      agency.baseSellingPrice + agency.fuelSurchargeSellingAmount + agency.surgeFeeSellingAmount + agency.otherChargesSellingTotal,
      shipper.baseSellingPrice + shipper.fuelSurchargeSellingAmount + shipper.surgeFeeSellingAmount + shipper.otherChargesSellingTotal,
    ];
    expect(new Set(totals).size).toBe(3); // 3곳 모두 다른 값
  });
});

describe('TC-412-S3: v2 급증은 모든 단계에서 순수값 (규칙 3)', () => {
  it('platform·agency·shipper의 급증이 전부 순수값과 같다', () => {
    process.env[ENV_KEY] = '2000-01-01';
    const { platform, agency, shipper } = compute3Tier(true);
    expect(platform.surgeFeeSellingAmount).toBe(SURGE_PURE);
    expect(agency.surgeFeeSellingAmount).toBe(SURGE_PURE);
    expect(shipper.surgeFeeSellingAmount).toBe(SURGE_PURE);
  });

  it('v1에서는 급증에 유류가 내장되어 순수값보다 크다 (기존 의미 유지)', () => {
    delete process.env[ENV_KEY];
    const { platform, agency, shipper } = compute3Tier(false);
    expect(platform.surgeFeeSellingAmount).toBeGreaterThan(SURGE_PURE);
    expect(agency.surgeFeeSellingAmount).toBeGreaterThan(SURGE_PURE);
    expect(shipper.surgeFeeSellingAmount).toBeGreaterThan(SURGE_PURE);
  });
});

describe('TC-412-S4: v2 합계 규칙 (규칙 4) — 3단계 모두', () => {
  it('각 단계의 합계 = 기본 + 유류 + 급증 + 기타', () => {
    process.env[ENV_KEY] = '2000-01-01';
    const { platform, agency, shipper } = compute3Tier(true);

    // platform은 결과 객체의 totalSellingPrice로 단언
    expect(platform.totalSellingPrice).toBe(
      platform.baseSellingPrice + platform.fuelSurchargeSellingAmount + platform.surgeFeeSellingAmount + platform.otherChargesSellingTotal
    );
    // agency·shipper는 합계 필드가 따로 없어 산출값과 구성합을 비교한다
    expect(agency.agencySellingPrice).toBe(
      agency.baseSellingPrice + agency.fuelSurchargeSellingAmount + agency.surgeFeeSellingAmount + agency.otherChargesSellingTotal
    );
    expect(shipper.finalFreight).toBe(
      shipper.baseSellingPrice + shipper.fuelSurchargeSellingAmount + shipper.surgeFeeSellingAmount + shipper.otherChargesSellingTotal
    );
  });
});

describe('TC-412-S5: UPS 원가 불변 (규칙 6) — 3단계 연결에서도', () => {
  it('v1·v2의 원가 총액은 같고 항목 배분만 바뀐다 (규칙 6 재해석 — Issue #1647)', () => {
    delete process.env[ENV_KEY];
    const v1 = compute3Tier(false);
    process.env[ENV_KEY] = '2000-01-01';
    const v2 = compute3Tier(true);

    // 총액 불변 (규칙 6 = "원가 총액 불변")
    expect(v2.platform.totalCostPrice).toBe(v1.platform.totalCostPrice);
    // 불변 항목
    expect(v2.platform.baseCostPrice).toBe(v1.platform.baseCostPrice);
    expect(v2.platform.otherChargesCostTotal).toBe(v1.platform.otherChargesCostTotal);
    // v2 배분 변경: 급증 원가는 순수값, 유류 원가는 (기본+급증순수) 기준
    expect(v2.platform.surgeFeeCostAmount).toBeLessThan(v1.platform.surgeFeeCostAmount);
    expect(v2.platform.fuelSurchargeCostAmount).toBeGreaterThan(v1.platform.fuelSurchargeCostAmount);
  });

  it('게이트 미설정이면 3단계 전체가 v1과 완전히 같다 (단독 배포 안전)', () => {
    delete process.env[ENV_KEY];
    const off = compute3Tier(true); // orderDate는 v2 날짜지만 게이트 OFF → v1
    delete process.env[ENV_KEY];
    const v1 = compute3Tier(false);
    expect(off.platform).toEqual(v1.platform);
    expect(off.agency).toEqual(v1.agency);
    expect(off.shipper).toEqual(v1.shipper);
  });
});

describe('TC-412-S6: 게이트 판정의 단계 무관성', () => {
  it('isFuelRuleV2Applied은 입력과 무관하게 같은 판정을 낸다 (3단계 공통 게이트)', () => {
    process.env[ENV_KEY] = '2026-12-03';
    expect(isFuelRuleV2Applied('2026-12-03')).toBe(true);
    expect(isFuelRuleV2Applied('2026-12-02')).toBe(false);
    delete process.env[ENV_KEY];
    expect(isFuelRuleV2Applied('2099-01-01')).toBe(false);
  });
});
