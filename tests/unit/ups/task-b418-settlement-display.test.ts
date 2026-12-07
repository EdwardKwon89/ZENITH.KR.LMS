import { describe, it, expect } from 'vitest';

// TASK-B-418 (Issue #1663): 정산 화면 행별 원화 표시 — 실제 함수 호출 검증(R-09).
// 표시 경로는 null 반환을 허용하고, 계산 경로(strict)는 환율 누락 시 throw라는 계약을 함께 고정한다.

import {
  computeUpsActualCostKrw,
  computeUpsActualCostDisplay,
  type UpsActualCostAmounts,
} from '@/lib/ups/actual-cost';
import { buildSavedSettlementDisplay } from '@/lib/ups/settlement/display';

const AMOUNTS: UpsActualCostAmounts = {
  baseFreight: { amount: 100, currency: 'USD' },
  fuelSurcharge: { amount: 10, currency: 'HKD' },
  surgeFee: { amount: 5, currency: 'USD' },
  otherCharges: [
    { name: '주소정정', amount: 20, currency: 'HKD' },
    { name: '반송', amount: 7, currency: 'KRW' },
  ],
};

describe('TASK-B-418 computeUpsActualCostDisplay — 표시용 행별 환산', () => {
  it('TC-418-01: 통화별 적용 환율로 행별 원화를 계산한다(기본운임만 7% 가산)', () => {
    const display = computeUpsActualCostDisplay(AMOUNTS, { exchangeRates: { USD: 1350, HKD: 190, KRW: 1 } });

    expect(display.missingRates).toEqual([]);
    expect(display.base.rate).toBe(1350);
    // 100 × 1350 × 1.07 = 144,450
    expect(display.base.krw).toBe(144450);
    expect(display.fuel.krw).toBe(1900);
    expect(display.surge.krw).toBe(6750);
    expect(display.otherCharges.map((line) => [line.name, line.rate, line.krw])).toEqual([
      ['주소정정', 190, 3800],
      ['반송', 1, 7],
    ]);
  });

  it('TC-418-02: 환율이 없는 통화는 throw하지 않고 krw=null·missingRates로 남긴다', () => {
    const display = computeUpsActualCostDisplay(AMOUNTS, { exchangeRates: { USD: 1350, KRW: 1 } });

    expect(display.missingRates.sort()).toEqual(['HKD']);
    expect(display.fuel.krw).toBeNull();
    expect(display.otherCharges[0].krw).toBeNull();
    expect(display.base.krw).toBe(144450);
  });

  it('TC-418-03: 같은 환율이면 계산 경로(strict)와 표시 경로의 원화 값이 일치한다', () => {
    const rates = { exchangeRates: { USD: 1350, HKD: 190, KRW: 1 } };
    const strict = computeUpsActualCostKrw(AMOUNTS, rates);
    const display = computeUpsActualCostDisplay(AMOUNTS, rates);

    expect(display.base.krw).toBe(strict.base.krw);
    expect(display.fuel.krw).toBe(strict.fuel.krw);
    expect(display.surge.krw).toBe(strict.surge.krw);
    expect(display.otherCharges.map((line) => line.krw)).toEqual(strict.otherCharges.map((line) => line.krw));
  });
});

describe('TASK-B-418 buildSavedSettlementDisplay — 확정 후 저장값 표시', () => {
  const savedInput = {
    baseFreight: { amount: 100, currency: 'USD' },
    fuelSurcharge: { amount: 10, currency: 'HKD' },
    surgeFee: { amount: 5, currency: 'USD' },
    otherCharges: [{ name: '주소정정', amount: 20, currency: 'HKD' }],
    appliedExchangeRates: { USD: 1350, HKD: 190, KRW: 1 },
    surchargeRate: 0.07,
    releasedDate: '2026-11-20',
  };

  it('TC-418-04: 저장된 적용 환율로만 행별 원화를 재구성한다(신규 환율 조회 없음)', () => {
    const display = buildSavedSettlementDisplay(savedInput);

    expect(display.releasedDate).toBe('2026-11-20');
    expect(display.missingRates).toEqual([]);
    expect(display.lines.find((line) => line.key === 'base')?.krw).toBe(144450);
    expect(display.lines.find((line) => line.key === 'other')?.krw).toBe(3800);
    expect(display.rates.USD).toEqual({ rate: 1350, rateDate: null });
  });

  it('TC-418-05: 저장 환율이 없는 통화는 null로 두고 누락 목록에 넣는다', () => {
    const display = buildSavedSettlementDisplay({ ...savedInput, appliedExchangeRates: { USD: 1350, KRW: 1 } });

    expect(display.missingRates).toEqual(['HKD']);
    expect(display.lines.find((line) => line.key === 'fuel')?.krw).toBeNull();
  });
});
