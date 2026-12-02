// TASK-B-412 (R-09 회귀 테스트 신규 추가) — 유류할증 규칙 v2 (Ds_07 §2 확정 규칙·§6 안 3 적용일 게이트)
// 범위: PR-A(엔진 단독). 대리점·화주 단계 대칭성 테스트는 PR-B에서 추가한다(Ds_07 §9).
import { describe, it, expect, afterEach } from 'vitest';
import { computeUpsFreight, isFuelRuleV2Applied, toKstDateString } from '@/lib/ups/pricing-engine';
import type { UpsPricingData, UpsFreightInput, UpsOtherCharge, UpsSurgeFee } from '@/types/ups';

const ENV_KEY = 'FUEL_RULE_V2_EFFICIENT_FROM';

afterEach(() => {
  delete process.env[ENV_KEY];
});

// 가상 단순 값 (R-21: 실제 금액 아님)
// 기본 85,000 · 유류율 18.5% · 급증 3,000원/kg × 5kg = 15,000 · 기타 10,000(플래그 ON)
const FUEL_RATE = 0.185;
const BASE_SELLING = 85000;
const SURGE_PURE = 15000; // 3,000 × 5
const OTHER_SELLING = 10000;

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
  productId: 'p1',
  destCountryCode: 'USA',
  actualWeightKg: 5,
  orderDate,
});

describe('TC-412-A: 적용일 게이트 (Ds_07 §6 안 3 — 미설정 = 현행 규칙)', () => {
  it('게이트 미설정이면 판정일이 v2 적용일 이후여도 v1이다', () => {
    delete process.env[ENV_KEY];
    expect(isFuelRuleV2Applied('2099-01-01')).toBe(false);
  });

  it('게이트를 설정해도 판정일 미지정이면 v1이다', () => {
    process.env[ENV_KEY] = '2026-01-01';
    expect(isFuelRuleV2Applied(undefined)).toBe(false);
    expect(isFuelRuleV2Applied(null)).toBe(false);
  });

  it('판정일이 적용일 이전이면 v1, 이상이면 v2이다 (날짜 문자열 비교)', () => {
    process.env[ENV_KEY] = '2026-12-03';
    expect(isFuelRuleV2Applied('2026-12-02')).toBe(false);
    expect(isFuelRuleV2Applied('2026-12-03')).toBe(true);
    expect(isFuelRuleV2Applied('2026-12-04')).toBe(true);
  });

  it('KST 자정~09시 등록이 전날로 판정되지 않는다 — toKstDateString 경계 (Aiden R-01 권고 2)', () => {
    // UTC 2026-12-03T15:30:00Z = KST 2026-12-04 00:30 (자정 직후 등록)
    expect(toKstDateString('2026-12-03T15:30:00.000Z')).toBe('2026-12-04');
    // UTC 2026-12-03T00:30:00Z = KST 2026-12-03 09:30 (오전 등록)
    expect(toKstDateString('2026-12-03T00:30:00.000Z')).toBe('2026-12-03');
    // UTC 문자열 그대로는 전날로 판정되지만, KST로 바꾸면 당일로 판정된다
    process.env[ENV_KEY] = '2026-12-04';
    expect(isFuelRuleV2Applied(toKstDateString('2026-12-03T15:30:00.000Z')!)).toBe(true);
    expect(isFuelRuleV2Applied('2026-12-03T15:30:00.000Z')).toBe(false); // UTC 그대로(슬라이스 10자 = '2026-12-03')
    // 잘못된 값은 undefined → 게이트가 v1
    expect(toKstDateString('not-a-date')).toBeUndefined();
    expect(toKstDateString(null)).toBeUndefined();
  });
});

describe('TC-412-B: 규칙 2·3·4 값 단언 (v2 — Jsung 확정 규칙)', () => {
  it('규칙 3: 급증수수료는 순수값(kg당 단가 × 청구중량)으로 표시된다', () => {
    process.env[ENV_KEY] = '2000-01-01';
    const r = computeUpsFreight(input('2026-12-03'), baseData());
    expect(r.surgeFeeSellingAmount).toBe(SURGE_PURE);
    expect(r.breakdown.surgeFeePureSellingAmount).toBe(SURGE_PURE);
    expect(r.breakdown.fuelRuleVersion).toBe(2);
  });

  it('규칙 2: 유류할증료 = (기본운임 + 급증 순수) × 유류할증률', () => {
    process.env[ENV_KEY] = '2000-01-01';
    const r = computeUpsFreight(input('2026-12-03'), baseData());
    expect(r.fuelSurchargeSellingAmount).toBe(Math.ceil((BASE_SELLING + SURGE_PURE) * FUEL_RATE));
    expect(r.fuelSurchargeSellingAmount).not.toBe(Math.ceil(BASE_SELLING * FUEL_RATE));
  });

  it('규칙 2: 기타 부가운임에는 유류할증을 부과하지 않는다 (DEF-168 흡수)', () => {
    process.env[ENV_KEY] = '2000-01-01';
    const r = computeUpsFreight(input('2026-12-03'), baseData());
    // v2의 기타 = 원가 없는 판매 원값만 (유류 가산 0)
    expect(r.otherChargesSellingTotal).toBe(OTHER_SELLING);
    const duty = r.breakdown.otherChargeItems.find((c) => c.chargeCode === 'DUTY');
    expect(duty?.fuelSurchargeSelling).toBe(0);
  });

  it('규칙 4: 합계 = 기본 + 유류 + 급증 + 기타', () => {
    process.env[ENV_KEY] = '2000-01-01';
    const r = computeUpsFreight(input('2026-12-03'), baseData());
    expect(r.totalSellingPrice).toBe(
      r.baseSellingPrice + r.fuelSurchargeSellingAmount + r.surgeFeeSellingAmount + r.otherChargesSellingTotal
    );
  });
});

describe('TC-412-C: 원가 총액 불변 + v2 항목 배분 변경 (규칙 6 재해석 — Issue #1647, JSJung 결정)', () => {
  it('v1·v2의 원가 총액과 불변 항목은 같고, 급증·유류 항목만 배분이 바뀐다', () => {
    delete process.env[ENV_KEY];
    const v1 = computeUpsFreight(input('2026-12-03'), baseData());
    process.env[ENV_KEY] = '2000-01-01';
    const v2 = computeUpsFreight(input('2026-12-03'), baseData());

    // 총액 불변 (규칙 6 재해석: "원가 총액 불변")
    expect(v2.totalCostPrice).toBe(v1.totalCostPrice);
    // 불변 항목
    expect(v2.baseCostPrice).toBe(v1.baseCostPrice);
    expect(v2.otherChargesCostTotal).toBe(v1.otherChargesCostTotal);
    // v2 항목 배분 변경 (의도됨): 급증 원가는 순수값, 유류 원가는 (기본+급증순수) 기준
    expect(v2.surgeFeeCostAmount).toBeLessThan(v1.surgeFeeCostAmount);
    expect(v2.fuelSurchargeCostAmount).toBeGreaterThan(v1.fuelSurchargeCostAmount);
    // 공식 일치 단언: v2 급증 원가 = 원가 kg당 단가 × 청구중량 (유류 미포함)
    const surgePureCost = 2000 * 5; // cost_rate_per_kg 2000 × billingKg 5
    expect(v2.surgeFeeCostAmount).toBe(surgePureCost);
    // 공식 일치 단언: v2 유류 원가 = (원가 기본 + 순수 원가 급증) × 원가 유류율
    expect(v2.fuelSurchargeCostAmount).toBe((v2.baseCostPrice + surgePureCost) * 0.155);
  });

  it('게이트 OFF(미설정)이면 원가 계열 전부 v1과 완전히 같다 (현행 무변경)', () => {
    delete process.env[ENV_KEY];
    const gateOff = computeUpsFreight(input('2026-12-03'), baseData());
    const v1 = computeUpsFreight(input(undefined), baseData());
    expect(gateOff.totalCostPrice).toBe(v1.totalCostPrice);
    expect(gateOff.fuelSurchargeCostAmount).toBe(v1.fuelSurchargeCostAmount);
    expect(gateOff.surgeFeeCostAmount).toBe(v1.surgeFeeCostAmount);
    expect(gateOff.baseCostPrice).toBe(v1.baseCostPrice);
  });
});

describe('TC-412-D: 게이트 미설정 = 현행 규칙 (단독 배포 안전성)', () => {
  it('게이트 미설정이면 v2 날짜의 판정일을 줘도 결과가 완전히 같다', () => {
    delete process.env[ENV_KEY];
    const gateOff = computeUpsFreight(input('2026-12-03'), baseData());
    // 게이트를 잠깐 켰다가 끈 상태와 대조 (같은 코드 경로를 통과함을 보장)
    process.env[ENV_KEY] = '2000-01-01';
    const gateOn = computeUpsFreight(input('2026-12-03'), baseData());
    delete process.env[ENV_KEY];
    const gateOffAgain = computeUpsFreight(input('2026-12-03'), baseData());

    expect(gateOffAgain).toEqual(gateOff);
    expect(gateOn).not.toEqual(gateOff); // 게이트를 켜면 실제로 값이 바뀐다(테스트 자체의 유효성)
  });

  it('v1에서는 급증에 유류가 내장되어 있고 순수값 키는 별도로 남는다 (기존 의미 불변)', () => {
    delete process.env[ENV_KEY];
    const r = computeUpsFreight(input('2026-12-03'), baseData());
    expect(r.breakdown.fuelRuleVersion).toBe(1);
    expect(r.surgeFeeSellingAmount).toBeGreaterThan(r.breakdown.surgeFeePureSellingAmount);
    expect(r.breakdown.surgeFeePureSellingAmount).toBe(SURGE_PURE);
  });
});
