// TASK-B-415 (Issue #1651, JSJung 결정 2026-12-03)
// - DoD 5: 관리자 운임 카드에서 "플랫폼 운임" 탭 제거 · Zone·상품·청구중량 표시 유지 · 플랫폼만 있는 오더는 기존 표시
// - DoD 1~3: 정산 확정 섹션 표시 조건(SETTLED만) · 역할별 금액·원가 노출 차단
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/ko/orders/x/ups-detail',
  useParams: () => ({ locale: 'ko' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

import UpsOrderBreakdownCard from '@/components/ups/UpsOrderBreakdownCard';
import SettledConfirmationSection from '@/components/finance/SettledConfirmationSection';
import type { OrderSettlementConfirmedResult } from '@/app/actions/finance/settled-confirmation';

afterEach(() => cleanup());

/** 3블록이 모두 있는 metadata (관리자에게는 서버 필터가 3블록을 준다) */
function fullMeta() {
  return {
    platform: {
      totalSellingPrice: 137000, currency: 'KRW',
      breakdown: {
        baseSellingPrice: 100000, fuelSurchargeSellingAmount: 22000,
        surgeFeeSellingAmount: 10000, otherChargesSellingTotal: 5000,
        billingWeightKg: 7,
        zone: { zone_code: 'Z1', zone_name: 'Zone 1' },
        product: { product_code: 'WW_EXPRESS_NONDOC', product_name: 'Express', cargo_type: 'NON_DOC' },
      },
    },
    agency: { baseSellingPrice: 90000, fuelSurchargeSellingAmount: 20000, surgeFeeSellingAmount: 10000, otherChargesSellingTotal: 5000, agencySellingPrice: 125000, discountRate: 0.1, agencyOtherChargesTotal: 0, currency: 'KRW' },
    shipper: { baseSellingPrice: 80000, fuelSurchargeSellingAmount: 18000, surgeFeeSellingAmount: 10000, otherChargesSellingTotal: 5000, finalFreight: 113000, shipperDiscountRate: 0.2, currency: 'KRW' },
  };
}

function renderCard(meta: Record<string, any> | null) {
  return render(
    <UpsOrderBreakdownCard orderNo="ORD-1" destCountryCode="US" transportMode="UPS" snapshotMeta={meta} cargoDetails={null} packages={[]} />
  );
}

const tabs = () => screen.queryAllByRole('tab').map((t) => t.textContent || '');

describe('TC-415-E: 운임 카드 플랫폼 탭 제거 (DoD 5)', () => {
  it('관리자(3블록)에서도 "플랫폼 운임" 탭이 없고 대리점·화주 탭만 있다', () => {
    renderCard(fullMeta());
    expect(tabs()).not.toContain('플랫폼 운임');
    expect(tabs()).toEqual(expect.arrayContaining(['대리점 운임', '화주 운임']));
    expect(tabs()).toHaveLength(2);
  });

  it('Zone·상품·청구중량 표시는 그대로 유지된다 (플랫폼 블록에서 읽음)', () => {
    renderCard(fullMeta());
    expect(screen.getByText(/Zone 1/)).toBeTruthy();
    expect(screen.getByText(/Express/)).toBeTruthy();
    expect(screen.getByText(/7\.00 kg/)).toBeTruthy();
  });

  it('플랫폼 블록만 있는 기존 오더는 빈 화면이 되지 않고 현행 표시를 유지한다 (fallback)', () => {
    const legacy = { platform: fullMeta().platform };
    renderCard(legacy);
    // 블록이 1개면 탭 UI 자체를 렌더하지 않는다(기존 동작) — 핵심은 내용이 그대로 나온다는 점
    expect(tabs()).toHaveLength(0);
    expect(screen.getByText(/Zone 1/)).toBeTruthy();
    expect(screen.getByText(/7\.00 kg/)).toBeTruthy();
    // 플랫폼 운임 값이 표시된다(빈 화면 아님)
    expect(screen.getByText(/추정 총 청구액|Total Estimate/)).toBeTruthy();
  });

  it('meta가 없으면 빈 상태로 깨지지 않는다', () => {
    renderCard(null);
    expect(tabs()).toHaveLength(0);
  });
});

function settledResult(over: Partial<OrderSettlementConfirmedResult> = {}): OrderSettlementConfirmedResult {
  return {
    success: true,
    settled: true,
    chargeWeightKg: 7,
    currency: 'KRW',
    amounts: [{
      tier: 'ADMIN_TO_AGENCY',
      baseFreight: 90000, fuelSurcharge: 20000, surgeFee: 10000,
      otherCharges: 5000, freightAdjustment: 0, settlementChargesTotal: 0, lineTotal: 125000,
    }],
    charges: [{ lineNo: 1, name: '주소정정', amount: 0, currency: 'KRW', tier: 'ADMIN_TO_AGENCY' }],
    ...over,
  };
}

describe('TC-415-S: 정산 확정 섹션 표시 조건 (DoD 1·2)', () => {
  it('정산 확정(SETTLED)이면 청구중량·구성 항목·부가운임 줄·합계가 표시된다', () => {
    render(<SettledConfirmationSection data={settledResult()} registeredChargeWeightKg={5} />);
    expect(screen.getByText(/정산 확정/)).toBeTruthy();
    expect(screen.getByText(/등록 시점 청구중량/)).toBeTruthy();
    expect(screen.getByText(/확정 청구중량/)).toBeTruthy();
    expect(screen.getByText(/기본운임/)).toBeTruthy();
    expect(screen.getByText(/유류할증료/)).toBeTruthy();
    expect(screen.getByText(/급증수수료/)).toBeTruthy();
    expect(screen.getByText(/기타 부가운임/)).toBeTruthy();
    // 부가운임 줄 — 청구서 상세와 같은 규칙: amount 0이어도 별도 줄 표시
    expect(screen.getByText(/주소정정/)).toBeTruthy();
    expect(screen.getByText(/합계/)).toBeTruthy();
    expect(screen.getByText(/대리점 청구/)).toBeTruthy();
  });

  it('미확정(settled=false)이면 섹션이 렌더되지 않는다 (현행 유지)', () => {
    render(<SettledConfirmationSection data={settledResult({ settled: false, amounts: [], charges: [] })} />);
    expect(screen.queryByText(/정산 확정/)).toBeNull();
  });

  it('success=false면 섹션이 렌더되지 않는다', () => {
    render(<SettledConfirmationSection data={settledResult({ success: false })} />);
    expect(screen.queryByText(/정산 확정/)).toBeNull();
  });
});

describe('TC-415-R: 역할별 금액·원가 노출 차단 (DoD 3)', () => {
  it('관리자 응답에 원가 필드가 있으면 표시된다', () => {
    render(<SettledConfirmationSection data={settledResult({ costTotalPrice: 95000 })} />);
    expect(screen.getByText(/UPS 실비 원가/)).toBeTruthy();
  });

  it('대리점·화주 응답(원가 키 없음)에는 원가가 표시되지 않는다 — 키 자체가 없어야 한다', () => {
    const data = settledResult();
    expect(data).not.toHaveProperty('costTotalPrice'); // 응답에 키 미포함을 단언
    render(<SettledConfirmationSection data={data} />);
    expect(screen.queryByText(/UPS 실비 원가/)).toBeNull();
    // 자기 tier(대리점 청구) 금액만 표시 — 타 계층 블록 없음
    expect(screen.getByText(/대리점 청구/)).toBeTruthy();
    expect(screen.queryByText(/화주 청구/)).toBeNull();
  });

  it('화주 응답: shipper tier만 표시되고 대리점 청구는 없다', () => {
    const data = settledResult({
      amounts: [{ tier: 'SHIPPER', baseFreight: 80000, fuelSurcharge: 18000, surgeFee: 10000, otherCharges: 5000, freightAdjustment: 0, settlementChargesTotal: 0, lineTotal: 113000 }],
      charges: [{ lineNo: 1, name: '부가 A', amount: 3000, currency: 'KRW', tier: 'SHIPPER' }],
    });
    expect(data).not.toHaveProperty('costTotalPrice');
    render(<SettledConfirmationSection data={data} />);
    expect(screen.getByText(/화주 청구/)).toBeTruthy();
    expect(screen.queryByText(/대리점 청구/)).toBeNull();
    expect(screen.queryByText(/UPS 실비 원가/)).toBeNull();
  });
});
