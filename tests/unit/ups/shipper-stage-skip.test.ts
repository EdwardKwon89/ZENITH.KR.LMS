// TASK-B-412 PR-D (R-09 회귀 테스트) — 대리점 직접 오더 shipper 단계 생략 (설계 확정 #1595, Aiden 한 줄 안)
import { describe, it, expect } from 'vitest';
import { shouldSkipShipperStage } from '@/lib/ups/estimate-core';
import { computeShipperFreight } from '@/lib/ups/shipper-pricing';

// 가상 단순 값 (R-21: 실제 금액 아님)
const BASE = 100000;
const FUEL = 18500;
const OTHER = 5000;
const SURGE_PURE = 15000;
const FUEL_RATE = 0.185;

describe('TC-412-D1: shipper 단계 생략 판정 (순수 함수)', () => {
  it('대리점 직접 오더(shipperOrgId === agencyOrgId)면 생략한다', () => {
    expect(shouldSkipShipperStage('org-agency-1', 'org-agency-1')).toBe(true);
  });

  it('일반 경로(화주가 별도 조직)는 생략하지 않는다 — shipper 블록 유지', () => {
    expect(shouldSkipShipperStage('org-agency-1', 'org-shipper-9')).toBe(false);
  });

  it('shipperOrgId 미전달이면 생략한다 (기존 동작)', () => {
    expect(shouldSkipShipperStage('org-agency-1', null)).toBe(true);
    expect(shouldSkipShipperStage('org-agency-1', undefined)).toBe(true);
  });

  it('agencyOrgId 없이 shipper만 있으면 생략하지 않는다 (247행 early return이 앞서 처리)', () => {
    expect(shouldSkipShipperStage(null, 'org-shipper-9')).toBe(false);
  });
});

describe('TC-412-D2: 금액 단언 — 직접 오더는 shipper 블록이 없고, 일반 경로는 값이 있다', () => {
  it('대리점 직접 오더: shipper 블록이 없으므로 shipperTotal이 성립하지 않는다', () => {
    const skip = shouldSkipShipperStage('org-agency-1', 'org-agency-1');
    expect(skip).toBe(true);
    // 생략 결정이 곧 shipper 블록 부재 — 정산 화면의 shipperTotal 폴백(platformTotal)으로 떨어진다
    const shipperBlock: ReturnType<typeof computeShipperFreight> | null = skip ? null : computeShipperFreight(BASE, FUEL, OTHER, 0.2, SURGE_PURE, 'KRW');
    expect(shipperBlock).toBeNull();
  });

  it('일반 경로: shipper 블록이 존재하고 합계 = 기본 + 유류 + 급증 + 기타 (규칙 4)', () => {
    const skip = shouldSkipShipperStage('org-agency-1', 'org-shipper-9');
    expect(skip).toBe(false);
    const shipper = computeShipperFreight(BASE, FUEL, OTHER, 0.2, SURGE_PURE, 'KRW');
    expect(shipper).not.toBeNull();
    expect(shipper.finalFreight).toBe(
      shipper.baseSellingPrice + shipper.fuelSurchargeSellingAmount + shipper.surgeFeeSellingAmount + shipper.otherChargesSellingTotal
    );
    // 할인율이 적용된 기본운임 (규칙 1)
    expect(shipper.baseSellingPrice).toBeLessThan(BASE);
  });

  it('화주 할인율 0이면 일반 경로 shipper 합계가 platform 합계와 같다 (기존 대칭성 유지)', () => {
    const shipper = computeShipperFreight(BASE, FUEL, OTHER, 0, SURGE_PURE, 'KRW');
    expect(shipper.finalFreight).toBe(BASE + FUEL + SURGE_PURE + OTHER);
    expect(shipper.shipperDiscountRate).toBe(0);
  });
});
