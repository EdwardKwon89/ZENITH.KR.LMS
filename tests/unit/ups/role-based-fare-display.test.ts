// TASK-B-412 PR-E (R-09 회귀 테스트) — ups-detail 역할별 표시 (JSJung 확정, DEF-B-173 해소)
// Aiden R-01 (PR #1639) 반영:
//  - 실제 computeAgencyFreight·computeShipperFreight 출력으로 메타 구성(가짜 블록 금지)
//  - 비관리자 응답 JSON의 **키 전체 목록이 허용 목록과 정확히 같음**을 단언
//  - 소유 검증 실패 시 metadata가 비어 있음(tisa 통합 테스트에서 별도 단언)
import { describe, it, expect } from 'vitest';
import { filterSnapshotMetaForRole } from '@/lib/ups/snapshot-role-filter';
import { computeShipperFreight } from '@/lib/ups/shipper-pricing';
import { computeAgencyFreight } from '@/lib/ups/agency-pricing';

// 가상 단순 값 (R-21: 실제 금액 아님)
const BASE = 100000;
const FUEL = 18500;
const OTHER = 5000;
const SURGE_PURE = 15000;
const FUEL_RATE = 0.185;

/** 허용 목록 (snapshot-role-filter.ts와 반드시 일치 — 한쪽을 바꾸면 이 테스트가 깨진다) */
const AGENCY_KEYS = ['agencyOtherChargesTotal', 'agencySellingPrice', 'baseSellingPrice', 'currency', 'discountRate', 'fuelSurchargeSellingAmount', 'otherChargesSellingTotal', 'surgeFeeSellingAmount'].sort();
const SHIPPER_KEYS = ['baseSellingPrice', 'currency', 'finalFreight', 'fuelSurchargeSellingAmount', 'otherChargesSellingTotal', 'shipperDiscountRate', 'surgeFeeSellingAmount'].sort();
const PLATFORM_KEYS = ['baseSellingPrice', 'billingWeightKg', 'breakdown', 'chargeableWeightKg', 'currency', 'fuelSurchargeSellingAmount', 'otherChargesSellingTotal', 'surgeFeeSellingAmount', 'totalSellingPrice'].sort();

/** 실제 계산 함수 출력으로 메타를 구성한다 (Aiden R-01 필수 3) */
function buildRealMeta() {
  const agency = computeAgencyFreight({
    baseSellingPrice: BASE,
    fuelSurchargeSellingAmount: FUEL,
    otherChargesSellingTotal: OTHER,
    surgeFeeSellingAmount: SURGE_PURE,
    discountRate: 0.1,
    agencyOtherCharges: [{ sellingPrice: 2000, costPrice: 1500 }],
    currency: 'KRW',
  });
  const shipper = computeShipperFreight(BASE, FUEL, OTHER, 0.2, SURGE_PURE, 'KRW');
  const platform = {
    totalSellingPrice: BASE + FUEL + SURGE_PURE + OTHER,
    baseSellingPrice: BASE,
    fuelSurchargeSellingAmount: FUEL,
    surgeFeeSellingAmount: SURGE_PURE,
    otherChargesSellingTotal: OTHER,
    currency: 'KRW',
    billingWeightKg: 5,
    chargeableWeightKg: 5,
    breakdown: { fuelRuleVersion: 2 },
    // 원가 키 (관리자용 — 비관리자에게는 절대 내려가면 안 됨)
    baseCostPrice: 80000,
    totalCostPrice: 110000,
  };
  // 최상위 원가·수수료 키 (admin 전용)
  return { platform, agency, shipper, carrierCostAmount: 95000, platformFeeAmount: 5000 };
}

const blocksOf = (m: Record<string, any> | null | undefined) =>
  (['platform', 'agency', 'shipper'] as const).filter((k) => m?.[k]);

describe('TC-412-E1: 3개 역할 × 2개 오더 유형의 탭 구성 단언', () => {
  it('관리자(일반 오더): platform·agency·shipper 3탭', () => {
    const m = filterSnapshotMetaForRole(buildRealMeta(), { isAdmin: true, isAgency: false, isShipper: false, agencyDirect: false });
    expect(blocksOf(m)).toEqual(['platform', 'agency', 'shipper']);
  });

  it('관리자(대리점 직접 오더): shipper 블록 제외 → platform·agency 2탭 (지시: 화주 탭 없음)', () => {
    const m = filterSnapshotMetaForRole(buildRealMeta(), { isAdmin: true, isAgency: false, isShipper: false, agencyDirect: true });
    expect(blocksOf(m)).toEqual(['platform', 'agency']);
  });

  it('대리점(일반 오더): agency·shipper 2탭 — platform 없음', () => {
    const m = filterSnapshotMetaForRole(buildRealMeta(), { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false });
    expect(blocksOf(m)).toEqual(['agency', 'shipper']);
  });

  it('대리점(직접 오더): agency 1탭 — shipper 없음 (지시: 화주 탭 없음)', () => {
    const m = filterSnapshotMetaForRole(buildRealMeta(), { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: true });
    expect(blocksOf(m)).toEqual(['agency']);
  });

  it('대리점(직접 오더)에서 isShipper까지 true여도 shipper는 없다 — agencyDirect가 우선 (실제 사례)', () => {
    // agency@의 org_id가 오더 shipper_id와 같으면 isShipperRole이 true로 잡힌다 — 그래도 화주 탭이 없어야 한다
    const m = filterSnapshotMetaForRole(buildRealMeta(), { isAdmin: false, isAgency: true, isShipper: true, agencyDirect: true });
    expect(blocksOf(m)).toEqual(['agency']);
  });

  it('화주(일반 오더): shipper 1탭만', () => {
    const m = filterSnapshotMetaForRole(buildRealMeta(), { isAdmin: false, isAgency: false, isShipper: true, agencyDirect: false });
    expect(blocksOf(m)).toEqual(['shipper']);
  });

  it('해당 블록이 없는 기존 오더(v1, shipper 없음): 플랫폼 판매 값으로 표시된다 (B-432 규칙 정정)', () => {
    // TASK-B-432 (Issue #1721): 「블록 없으면 null」 → 「블록 없으면 플랫폼 판매 계열 값」로 정정
    const legacy = { platform: buildRealMeta().platform };
    const m = filterSnapshotMetaForRole(legacy, { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false });
    expect(m?.agency).toBeTruthy();
    expect(m!.agency.totalSellingPrice).toBe(legacy.platform.totalSellingPrice);
    expect(m!.agency.totalSellingPrice).not.toBe(0);
  });
});

describe('TC-412-E2: 키 단위 허용 목록 — 응답 JSON의 키 전체 목록이 정확히 같다 (Aiden R-01 필수 2·3)', () => {
  it('대리점 응답: agency 블록의 키가 AGENCY_KEYS와 정확히 일치 (platformSellingTotal·agencyCostPrice 제외)', () => {
    const m = filterSnapshotMetaForRole(buildRealMeta(), { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false })!;
    expect(Object.keys(m.agency).sort()).toEqual(AGENCY_KEYS);
    // 실제 computeAgencyFreight 출력에는 platformSellingTotal·agencyCostPrice가 있는데, 허용 목록에 없어 걸러진다
    const real = computeAgencyFreight({
      baseSellingPrice: BASE, fuelSurchargeSellingAmount: FUEL, otherChargesSellingTotal: OTHER,
      surgeFeeSellingAmount: SURGE_PURE, discountRate: 0.1, agencyOtherCharges: [], currency: 'KRW',
    });
    expect(real).toHaveProperty('platformSellingTotal');
    expect(real).toHaveProperty('agencyCostPrice');
    expect(m.agency).not.toHaveProperty('platformSellingTotal');
    expect(m.agency).not.toHaveProperty('agencyCostPrice');
    expect(JSON.stringify(m)).not.toMatch(/Cost/i);
    expect(m).not.toHaveProperty('platform');
    expect(m).not.toHaveProperty('carrierCostAmount');
    expect(m).not.toHaveProperty('platformFeeAmount');
  });

  it('화주 응답: shipper 블록의 키가 SHIPPER_KEYS와 정확히 일치 · 최상위는 shipper뿐', () => {
    const m = filterSnapshotMetaForRole(buildRealMeta(), { isAdmin: false, isAgency: false, isShipper: true, agencyDirect: false })!;
    expect(Object.keys(m)).toEqual(['shipper']);
    expect(Object.keys(m.shipper).sort()).toEqual(SHIPPER_KEYS);
    expect(JSON.stringify(m)).not.toMatch(/Cost/i);
  });

  it('관리자 응답: 각 블록의 키가 플랫폼/대리점/화주 허용 목록과 정확히 일치', () => {
    const m = filterSnapshotMetaForRole(buildRealMeta(), { isAdmin: true, isAgency: false, isShipper: false, agencyDirect: false })!;
    expect(Object.keys(m.platform).sort()).toEqual(PLATFORM_KEYS);
    expect(Object.keys(m.agency).sort()).toEqual(AGENCY_KEYS);
    expect(Object.keys(m.shipper).sort()).toEqual(SHIPPER_KEYS);
  });

  it('허용 목록에 없는 새 키가 블록에 생겨도 기본적으로 비노출된다 (allowlist 방어)', () => {
    const meta = buildRealMeta();
    (meta.agency as any).internalMarginKey = 12345;
    (meta.shipper as any).secretNewKey = 'x';
    const m = filterSnapshotMetaForRole(meta, { isAdmin: false, isAgency: true, isShipper: true, agencyDirect: false })!;
    expect(m.agency).not.toHaveProperty('internalMarginKey');
    expect(m.shipper).not.toHaveProperty('secretNewKey');
  });
});

describe('TC-412-E3: 금액 단언 — 탭의블록 값이 자기 계층의합계와 맞는다', () => {
  it('화주 탭: finalFreight = 기본 + 유류 + 급증 + 기타 (규칙 4)', () => {
    const shipper = computeShipperFreight(BASE, FUEL, OTHER, 0.2, SURGE_PURE, 'KRW');
    expect(shipper.finalFreight).toBe(
      shipper.baseSellingPrice + shipper.fuelSurchargeSellingAmount + shipper.surgeFeeSellingAmount + shipper.otherChargesSellingTotal
    );
  });

  it('대리점 탭: agencySellingPrice = 할인된 기본 + 유류 + 급증 + 기타 + 대리점 부가 (규칙 1·4)', () => {
    const agency = computeAgencyFreight({
      baseSellingPrice: BASE, fuelSurchargeSellingAmount: FUEL, otherChargesSellingTotal: OTHER,
      surgeFeeSellingAmount: SURGE_PURE, discountRate: 0.1,
      agencyOtherCharges: [{ sellingPrice: 2000, costPrice: 1500 }], currency: 'KRW',
    });
    expect(agency.agencySellingPrice).toBe(
      agency.baseSellingPrice + agency.fuelSurchargeSellingAmount + agency.surgeFeeSellingAmount +
      agency.otherChargesSellingTotal + 2000
    );
    expect(agency.baseSellingPrice).toBeLessThan(BASE);
  });

  it('필터가블록을 걸러도 금액 값은 실제 출력 그대로다 (저장값 표시)', () => {
    const m = filterSnapshotMetaForRole(buildRealMeta(), { isAdmin: false, isShipper: true, isAgency: false, agencyDirect: false })!;
    const real = computeShipperFreight(BASE, FUEL, OTHER, 0.2, SURGE_PURE, 'KRW');
    expect(m.shipper.finalFreight).toBe(real.finalFreight);
    expect(m.shipper.baseSellingPrice).toBe(real.baseSellingPrice);
  });
});

// ─── TASK-B-431 (Issue #1715): 통화 값 1개 + 역할별 노출 범위 변경 없음 ───────────

describe('TC-B431-FILTER: 통화 값 전달 (판정 1·4)', () => {
  it('KRW 오더 — 대리점·화주 블록에도 currency=KRW가 내려간다 (필터 출력 값 단언)', () => {
    const meta = buildRealMeta();
    const agencyM = filterSnapshotMetaForRole(meta, { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false });
    expect(agencyM?.agency?.currency).toBe('KRW');

    const shipperM = filterSnapshotMetaForRole(meta, { isAdmin: false, isAgency: false, isShipper: true, agencyDirect: false });
    expect(shipperM?.shipper?.currency).toBe('KRW');
  });

  it('통화를 모르는 스냅샷 — 키를 만들지 않는다 (달러 단정 없음)', () => {
    const meta = buildRealMeta();
    delete (meta.platform as any).currency;
    delete (meta.agency as any).currency;
    delete (meta.shipper as any).currency;

    const agencyM = filterSnapshotMetaForRole(meta, { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false });
    expect(agencyM?.agency?.currency).toBeUndefined();
    expect(Object.keys(agencyM?.agency ?? {})).not.toContain('currency');
  });

  it('판정 4: 대리점·화주에게 원가·플랫폼 계층 키는 추가로 내려가지 않는다 (키 단위 단언)', () => {
    const meta = buildRealMeta();
    for (const opts of [
      { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false },
      { isAdmin: false, isAgency: false, isShipper: true, agencyDirect: false },
    ]) {
      const m = filterSnapshotMetaForRole(meta, opts);
      const keys = Object.keys(m ?? {});
      // 최상위에 platform 블록이 생기면 안 됨 (통화 값만 추가)
      expect(keys).not.toContain('platform');
      // 원가·플랫폼 키는 어느 블록에도 없음
      const allJson = JSON.stringify(m ?? {});
      expect(allJson).not.toContain('baseCostPrice');
      expect(allJson).not.toContain('totalCostPrice');
      expect(allJson).not.toContain('platformFeeAmount');
      expect(allJson).not.toContain('carrierCostAmount');
      expect(allJson).not.toContain('breakdown');
      expect(allJson).not.toContain('totalSellingPrice');
    }
  });

  it('판정 4 (기존 PR-E 계약): 허용 목록과 출력 키가 정확히 일치한다', () => {
    const meta = buildRealMeta();
    const agencyM = filterSnapshotMetaForRole(meta, { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false });
    expect(Object.keys(agencyM?.agency ?? {}).sort()).toEqual(AGENCY_KEYS);
    const shipperM = filterSnapshotMetaForRole(meta, { isAdmin: false, isAgency: false, isShipper: true, agencyDirect: false });
    expect(Object.keys(shipperM?.shipper ?? {}).sort()).toEqual(SHIPPER_KEYS);
  });
});

// ─── TASK-B-432 (Issue #1721): 자기 블록 없는 오더의 플랫폼 판매값 표시 ───────────

/** 자기 블록 없음 구성: platform만 (agency·shipper 키 없음) */
function buildPlatformOnlyMeta() {
  const full = buildRealMeta();
  return { platform: full.platform };
}

describe('TC-B432-FILTER: 자기 블록 없는 오더 → 플랫폼 판매 계열 (판정 1·4)', () => {
  const SALES_KEYS = ['baseSellingPrice', 'currency', 'fuelSurchargeSellingAmount', 'otherChargesSellingTotal', 'surgeFeeSellingAmount', 'totalSellingPrice'].sort();

  it('판정 1: 대리점 계정 — 자기 블록이 없으면 플랫폼 판매 값과 일치한다 (0 아님, 저장값)', () => {
    const meta = buildPlatformOnlyMeta();
    const m = filterSnapshotMetaForRole(meta, { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false });

    expect(m?.agency).toBeTruthy();
    expect(m!.agency.baseSellingPrice).toBe(meta.platform.baseSellingPrice);
    expect(m!.agency.fuelSurchargeSellingAmount).toBe(meta.platform.fuelSurchargeSellingAmount);
    expect(m!.agency.surgeFeeSellingAmount).toBe(meta.platform.surgeFeeSellingAmount);
    expect(m!.agency.otherChargesSellingTotal).toBe(meta.platform.otherChargesSellingTotal);
    expect(m!.agency.totalSellingPrice).toBe(meta.platform.totalSellingPrice);
    expect(m!.agency.currency).toBe('KRW');
    expect(m!.agency.totalSellingPrice).not.toBe(0);
  });

  it('판정 1: 화주 계정 — 자기 블록이 없으면 플랫폼 판매 값과 일치한다', () => {
    const meta = buildPlatformOnlyMeta();
    const m = filterSnapshotMetaForRole(meta, { isAdmin: false, isAgency: false, isShipper: true, agencyDirect: false });

    expect(m?.shipper).toBeTruthy();
    expect(m!.shipper.baseSellingPrice).toBe(meta.platform.baseSellingPrice);
    expect(m!.shipper.totalSellingPrice).toBe(meta.platform.totalSellingPrice);
    expect(m!.shipper.currency).toBe('KRW');
    expect(m!.shipper.totalSellingPrice).not.toBe(0);
  });

  it('판정 4: 내려가는 키가 판매 계열 6키와 정확히 일치한다 (원가·플랫폼 비판매 키 부재)', () => {
    const meta = buildPlatformOnlyMeta();
    for (const opts of [
      { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false },
      { isAdmin: false, isAgency: false, isShipper: true, agencyDirect: false },
    ]) {
      const m = filterSnapshotMetaForRole(meta, opts);
      const block = (m?.agency ?? m?.shipper)!;
      expect(Object.keys(block).sort()).toEqual(SALES_KEYS);
      const json = JSON.stringify(m);
      expect(json).not.toContain('breakdown');
      expect(json).not.toContain('baseCostPrice');
      expect(json).not.toContain('totalCostPrice');
      expect(json).not.toContain('carrierCostAmount');
      expect(json).not.toContain('platformFeeAmount');
      expect(json).not.toContain('billingWeightKg');
      expect(json).not.toContain('chargeableWeightKg');
    }
  });

  it('판정 2: 자기 블록이 있는 오더는 기존 키 구성 그대로다 (전후 동일)', () => {
    const m = filterSnapshotMetaForRole(buildRealMeta(), { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false });
    expect(Object.keys(m?.agency ?? {}).sort()).toEqual(AGENCY_KEYS);
  });

  it('권고 2: 통화 값이 문자열이 아닐 때는 채우지 않는다', () => {
    const meta = buildPlatformOnlyMeta();
    (meta.platform as any).currency = 12345; // 숫자
    const m = filterSnapshotMetaForRole(meta, { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false });
    // fallbackSalesBlock도 문자열 통화만 복사한다
    expect(m?.agency?.currency).toBeUndefined();
    expect(Object.keys(m?.agency ?? {})).not.toContain('currency');
  });
});

// ─── Jaison PR #1723 검토: 대리점 계정의 화주 탭에는 fallback 미적용 ───────────

describe('TC-B432-R2: 대리점 계정의 화주 탭 fallback 제거 (Jaison 수정 요청)', () => {
  it('R2-1: 대리점 소유·비직접 오더에서 화주 블록이 없으면 대리점 계정은 agency 탭 하나만 받는다', () => {
    const meta = buildRealMeta();
    delete (meta as any).shipper; // 화주 블록 미저장

    const m = filterSnapshotMetaForRole(meta, { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false });

    // 키가 agency 하나뿐 (shipper fallback 미적용)
    expect(Object.keys(m ?? {})).toEqual(['agency']);
    // agency 탭은 자기 블록(저장값) 그대로
    expect(m!.agency.agencySellingPrice).toBe(meta.agency.agencySellingPrice);
    // 플랫폼 판매 fallback이 shipper 탭으로 새어나가지 않는다
    expect(m!.shipper).toBeUndefined();
  });

  it('R2-2: agency_org_id가 비어 있는 오더 — 대리점 역할이 아니므로 화주 탭 하나만 받는다 (tisa 판정과 동일)', () => {
    // tisa.ts는 대리점 소유 판정에 agency_org_id가 필요 → 비어 있으면 shipperOwner로만 판정
    const meta = buildRealMeta();
    delete (meta as any).agency; // 대리점 블록 미저장
    delete (meta as any).shipper;

    const m = filterSnapshotMetaForRole(meta, { isAdmin: false, isAgency: false, isShipper: true, agencyDirect: false });

    expect(Object.keys(m ?? {})).toEqual(['shipper']);
    // 화주 계정의 화주 탭에는 fallback 적용 (판매 계열 값)
    expect(m!.shipper.totalSellingPrice).toBe(meta.platform.totalSellingPrice);
    expect(m!.shipper.currency).toBe('KRW');
  });
});
