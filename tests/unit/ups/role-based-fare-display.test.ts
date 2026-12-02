// TASK-B-412 PR-E (R-09 회귀 테스트) — ups-detail 역할별 표시 (JSJung 확정, DEF-B-173 해소)
// 3개 역할 × (일반 오더 / 대리점 직접 오더) 탭 구성 · 비관리자 응답에타 계층 블록·원가 키 없음 · 금액 단언
import { describe, it, expect } from 'vitest';
import { filterSnapshotMetaForRole } from '@/lib/ups/snapshot-role-filter';
import { computeShipperFreight } from '@/lib/ups/shipper-pricing';
import { computeAgencyFreight } from '@/lib/ups/agency-pricing';

// 가상 단순 값 (R-21: 실제 금액 아님)
const BASE = 100000;
const FUEL = 18500;
const OTHER = 5000;
const SURGE_PURE = 15000;

/** metadata 전체 (admin용) — 원가 키 포함 */
function fullMeta() {
  return {
    platform: {
      totalSellingPrice: BASE + FUEL + SURGE_PURE + OTHER,
      currency: 'KRW',
      breakdown: { baseSellingPrice: BASE, fuelSurchargeSellingAmount: FUEL, surgeFeeSellingAmount: SURGE_PURE, otherChargesSellingTotal: OTHER },
      // 원가 키 (비관리자에게 내려가면 안 됨)
      baseCostPrice: 80000,
      totalCostPrice: 110000,
    },
    agency: { baseSellingPrice: 90000, fuelSurchargeSellingAmount: 17000, otherChargesSellingTotal: OTHER, surgeFeeSellingAmount: SURGE_PURE, agencySellingPrice: 122000, discountRate: 0.1 },
    shipper: { baseSellingPrice: 80000, fuelSurchargeSellingAmount: 16500, otherChargesSellingTotal: OTHER, surgeFeeSellingAmount: SURGE_PURE, finalFreight: 111500, shipperDiscountRate: 0.2 },
    carrierCostAmount: 95000,
    platformFeeAmount: 5000,
  };
}

const blocksOf = (m: Record<string, any> | null | undefined) =>
  (['platform', 'agency', 'shipper'] as const).filter((k) => m?.[k]);

describe('TC-412-E1: 3개 역할 × 2개 오더 유형의 탭 구성 단언', () => {
  it('관리자(일반 오더): platform·agency·shipper 3탭', () => {
    const m = filterSnapshotMetaForRole(fullMeta(), { isAdmin: true, isAgency: false, isShipper: false, agencyDirect: false });
    expect(blocksOf(m)).toEqual(['platform', 'agency', 'shipper']);
  });

  it('관리자(대리점 직접 오더): shipper 블록 제외 → platform·agency 2탭 (지시: 화주 탭 없음)', () => {
    const m = filterSnapshotMetaForRole(fullMeta(), { isAdmin: true, isAgency: false, isShipper: false, agencyDirect: true });
    expect(blocksOf(m)).toEqual(['platform', 'agency']);
  });

  it('대리점(일반 오더): agency·shipper 2탭 — platform 없음', () => {
    const m = filterSnapshotMetaForRole(fullMeta(), { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false });
    expect(blocksOf(m)).toEqual(['agency', 'shipper']);
  });

  it('대리점(직접 오더): agency 1탭 — shipper 없음 (지시: 화주 탭 없음)', () => {
    const m = filterSnapshotMetaForRole(fullMeta(), { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: true });
    expect(blocksOf(m)).toEqual(['agency']);
  });

  it('대리점(직접 오더)에서 isShipper까지 true여도 shipper는 없다 — agencyDirect가 우선 (실제 사례)', () => {
    // agency@의 org_id가 오더 shipper_id와 같으면 isShipperRole이 true로 잡힌다 — 그래도 화주 탭이 없어야 한다
    const m = filterSnapshotMetaForRole(fullMeta(), { isAdmin: false, isAgency: true, isShipper: true, agencyDirect: true });
    expect(blocksOf(m)).toEqual(['agency']);
  });

  it('화주(일반 오더): shipper 1탭만', () => {
    const m = filterSnapshotMetaForRole(fullMeta(), { isAdmin: false, isAgency: false, isShipper: true, agencyDirect: false });
    expect(blocksOf(m)).toEqual(['shipper']);
  });

  it('해당 블록이 없는 기존 오더(v1, shipper 없음): 블록이 있으면 그 탭만 — 깨지지 않는다', () => {
    const legacy = { platform: fullMeta().platform }; // metadata에 platform만 있는 기존 safe view 결과
    const m = filterSnapshotMetaForRole(legacy, { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false });
    expect(blocksOf(m)).toEqual([]); // agency 블록이 없으면 null → 카드는 빈 상태 (깨짐 없음)
    expect(m).toBeNull();
  });
});

describe('TC-412-E2: 비관리자 응답에타 계층 블록·원가 키가 없다 (원가 비노출 필수)', () => {
  it('대리점 응답: platform·원가 키 전부 제외', () => {
    const m = filterSnapshotMetaForRole(fullMeta(), { isAdmin: false, isAgency: true, isShipper: false, agencyDirect: false })!;
    expect(m.platform).toBeUndefined();
    expect(m.carrierCostAmount).toBeUndefined();
    expect(m.platformFeeAmount).toBeUndefined();
    expect(JSON.stringify(m)).not.toMatch(/Cost/i); // 원가 키 문자열 자체가 없음
  });

  it('화주 응답: shipper 외任何 블록·원가 키 없음', () => {
    const m = filterSnapshotMetaForRole(fullMeta(), { isAdmin: false, isAgency: false, isShipper: true, agencyDirect: false })!;
    expect(Object.keys(m)).toEqual(['shipper']);
    expect(JSON.stringify(m)).not.toMatch(/Cost/i);
  });

  it('관리자는 기존대로 전체(원가 포함) — 기존 동작 무변경', () => {
    const m = filterSnapshotMetaForRole(fullMeta(), { isAdmin: true, isAgency: false, isShipper: false, agencyDirect: false })!;
    expect(m.carrierCostAmount).toBe(95000);
    expect(m.platform.totalCostPrice).toBe(110000);
  });
});

describe('TC-412-E3: 금액 단언 — 탭의블록 값이 자기 계층의합계와 맞는다', () => {
  it('화주 탭: shipper.finalFreight = 기본 + 유류 + 급증 + 기타 (규칙 4)', () => {
    const shipper = computeShipperFreight(BASE, FUEL, OTHER, 0.2, SURGE_PURE, 'KRW');
    expect(shipper.finalFreight).toBe(
      shipper.baseSellingPrice + shipper.fuelSurchargeSellingAmount + shipper.surgeFeeSellingAmount + shipper.otherChargesSellingTotal
    );
  });

  it('대리점 탭: agencySellingPrice = 할인된 기본 + 유류 + 급증 + 기타 + 대리점 부가', () => {
    const agency = computeAgencyFreight({
      baseSellingPrice: BASE,
      fuelSurchargeSellingAmount: FUEL,
      otherChargesSellingTotal: OTHER,
      surgeFeeSellingAmount: SURGE_PURE,
      discountRate: 0.1,
      agencyOtherCharges: [],
      currency: 'KRW',
    });
    expect(agency.agencySellingPrice).toBe(
      agency.baseSellingPrice + agency.fuelSurchargeSellingAmount + agency.surgeFeeSellingAmount + agency.otherChargesSellingTotal
    );
    // 할인된 기본 (규칙 1)
    expect(agency.baseSellingPrice).toBeLessThan(BASE);
  });

  it('필터가블록을 걸러도 금액 값은 변하지 않는다 (저장값 그대로 표시)', () => {
    const m = filterSnapshotMetaForRole(fullMeta(), { isAdmin: false, isShipper: true, isAgency: false, agencyDirect: false })!;
    expect(m.shipper.finalFreight).toBe(111500);
    expect(m.shipper.baseSellingPrice).toBe(80000);
  });
});
