import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import React from 'react';

const actions = vi.hoisted(() => ({
  preview: vi.fn(),
  save: vi.fn(),
  finalize: vi.fn(),
  unmark: vi.fn(),
}));
const routerMock = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
const toastMock = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('@/app/actions/finance/ups-settlement', () => ({
  previewUpsSettlement: actions.preview,
  saveUpsSettlementDraft: actions.save,
  finalizeUpsSettlement: actions.finalize,
}));
vi.mock('@/app/actions/finance/ups-actual-cost', () => ({
  unmarkOrderCostSettled: actions.unmark,
}));
vi.mock('next/navigation', () => ({ useRouter: () => routerMock }));
vi.mock('sonner', () => ({ toast: toastMock }));
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: Record<string, unknown>) =>
    params?.amount != null ? `${key}:${params.amount}` : key,
}));

import OrderSettlementDetail from '@/components/finance/order-settlement/OrderSettlementDetail';
import type { OrderSettlementDetailData, SavedActualCost } from '@/components/finance/order-settlement/types';
import { extractOtherChargeItems } from '@/components/finance/order-settlement/types';

function saved(overrides: Partial<SavedActualCost> = {}): SavedActualCost {
  return {
    upsInvoiceNo: 'INV-1',
    upsInvoiceDate: '2026-11-20',
    actualWeightKg: 5,
    actualLengthCm: null,
    actualWidthCm: null,
    actualHeightCm: null,
    baseFreightHkd: 1000,
    baseFreightCurrency: 'KRW',
    fuelSurchargeHkd: 100,
    fuelSurchargeCurrency: 'KRW',
    surgeFeeHkd: 50,
    surgeFeeCurrency: 'KRW',
    otherChargesHkd: 30,
    otherCharges: [{ name: '주소정정', amount: 30, currency: 'KRW' }],
    calcVersion: 3,
    notes: null,
    totalCostKrw: 1232,
    krwBased: true,
    ...overrides,
  };
}

function detail(savedCost: SavedActualCost | null, overrides: Partial<OrderSettlementDetailData> = {}): OrderSettlementDetailData {
  return {
    orderId: 'order-1',
    orderNo: 'ORD-1',
    settlementStatus: 'NOT_SETTLED',
    costSettledAt: null,
    deliveredAt: '2026-11-10T00:00:00Z',
    releasedAt: '2026-11-15',
    shipperName: '화주A',
    agencyName: '대리점A',
    upsProductCode: 'WW_SAVER_NONDOC',
    recipientCountryCode: 'US',
    legacyInvoiced: false,
    system: {
      actualWeightKg: 5,
      volumetricWeightKg: 5,
      chargeableWeightKg: 5,
      billingWeightKg: 5,
      totalSellingPrice: 120,
      baseCostPriceKrw: 47727.9171,
      fuelSurchargeCostKrw: 22312.80124425,
      surgeFeeCostKrw: 5283,
      otherChargeItems: [],
      packageDimensions: [{ lengthCm: 20, widthCm: 20, heightCm: 20 }],
    },
    revenueBaseline: { agencyTotal: 90, shipperTotal: 130 },
    savedCost,
    releasedBasisFallback: false,
    ...overrides,
  };
}

const PREVIEW_RESULT = {
  success: true,
  preview: {
    releasedDate: '2026-11-15',
    chargeWeightKg: 5,
    cost: { totalCostKrw: 1232, exchangeRates: { KRW: 1 }, releasedDate: '2026-11-15' },
    amounts: [
      { tier: 'ADMIN_TO_AGENCY', base_freight: 80, fuel_surcharge: 8, surge_fee: 4, other_charges: 4, freight_adjustment: -6, settlement_charges_total: 30, line_total: 120 },
      { tier: 'SHIPPER', base_freight: 100, fuel_surcharge: 10, surge_fee: 5, other_charges: 5, freight_adjustment: 10, settlement_charges_total: 30, line_total: 160 },
    ],
    charges: [],
    missingRates: [],
    display: {
      releasedDate: '2026-11-15',
      lines: [
        { key: 'base', amount: 1000, currency: 'KRW', rate: 1, rateDate: '2026-11-15', krw: 1000 },
        { key: 'fuel', amount: 100, currency: 'KRW', rate: 1, rateDate: '2026-11-15', krw: 100 },
        { key: 'surge', amount: 50, currency: 'KRW', rate: 1, rateDate: '2026-11-15', krw: 50 },
        { key: 'other', lineNo: 1, name: '주소정정', amount: 30, currency: 'KRW', rate: 1, rateDate: '2026-11-15', krw: 30 },
      ],
      missingRates: [],
      rates: { KRW: { rate: 1, rateDate: '2026-11-15' } },
    },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  actions.preview.mockResolvedValue(PREVIEW_RESULT);
  actions.save.mockResolvedValue({ success: true });
  actions.finalize.mockResolvedValue({ success: true, runId: 'run-1', version: 1 });
  actions.unmark.mockResolvedValue({ success: true });
});

afterEach(() => cleanup());

describe('TASK-B-410 — 스냅샷 기타 부가운임 항목 파싱', () => {
  const REAL_SNAPSHOT_PLATFORM = {
    currency: 'KRW',
    baseCostPrice: 47727.9171,
    fuelSurchargeCostAmount: 22312.80124425,
    surgeFeeCostAmount: 5283,
    breakdown: {
      otherChargeItems: [
        { chargeId: 'c1', chargeCode: 'ADDR', chargeName: '주소정정', unit: 'PCE', sellingBase: 12000, costBase: 10000, fuelSurchargeSelling: 5610, fuelSurchargeCost: 4675 },
        { chargeId: 'c2', chargeCode: 'RETURN', chargeName: '반송', unit: 'PCE', sellingBase: 6000, costBase: 5000, fuelSurchargeSelling: 2805, fuelSurchargeCost: 2337.5 },
      ],
    },
  };

  it('breakdown.otherChargeItems에서 항목명과 항목 원가만 읽는다(유류 원가 미가산)', () => {
    const items = extractOtherChargeItems(REAL_SNAPSHOT_PLATFORM);
    expect(items).toEqual([
      { name: '주소정정', amountKrw: 10000 },
      { name: '반송', amountKrw: 5000 },
    ]);
  });

  it('구형 스냅샷(platform 직하)도 보조로 읽고, 항목이 없으면 빈 배열이다', () => {
    expect(extractOtherChargeItems({ otherChargeItems: [{ chargeName: '주소정정', costBase: 30 }] }))
      .toEqual([{ name: '주소정정', amountKrw: 30 }]);
    expect(extractOtherChargeItems({})).toEqual([]);
    expect(extractOtherChargeItems(null)).toEqual([]);
  });
});

describe('TASK-B-381 PR-4a — 신규 정산마감 화면', () => {
  it('calc_version 3 초안은 원금액·통화·부가항목을 그대로 복원한다', () => {
    render(<OrderSettlementDetail detail={detail(saved())} locale="ko" />);

    expect((screen.getByLabelText('fieldBaseFreight') as HTMLInputElement).value).toBe('1000');
    expect((screen.getByLabelText('fieldFuelSurcharge') as HTMLInputElement).value).toBe('100');
    expect((screen.getByLabelText('fieldSurgeFee') as HTMLInputElement).value).toBe('50');
    expect((screen.getByLabelText('colChargeName 1') as HTMLInputElement).value).toBe('주소정정');
    expect((screen.getByLabelText('colChargeAmount 1') as HTMLInputElement).value).toBe('30');
  });

  it('calc_version < 3 초안은 금액을 복원하지 않고 재입력 안내를 보여 준다', () => {
    render(<OrderSettlementDetail detail={detail(saved({ calcVersion: 2 }))} locale="ko" />);

    expect((screen.getByLabelText('fieldBaseFreight') as HTMLInputElement).value).toBe('');
    expect(screen.queryByLabelText('colChargeName 1')).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('savedKrwNotice');
  });

  it('미리보기는 부가항목을 항목명·금액·통화 배열로 서버에 전달한다', async () => {
    render(<OrderSettlementDetail detail={detail(saved())} locale="ko" />);

    await waitFor(() => expect(actions.preview).toHaveBeenCalled(), { timeout: 2000 });
    const input = actions.preview.mock.calls.at(-1)![0];
    expect(input.orderId).toBe('order-1');
    expect(input.baseFreight).toEqual({ amount: 1000, currency: 'KRW' });
    expect(input.otherCharges).toEqual([{ name: '주소정정', amount: 30, currency: 'KRW' }]);
    await waitFor(() => expect(screen.getByText('tierAgencySettlement — 120')).toBeTruthy());
  });

  it('부가항목 행 추가·삭제가 가능하고 새 행도 미리보기에 포함된다', async () => {
    render(<OrderSettlementDetail detail={detail(null)} locale="ko" />);

    fireEvent.click(screen.getByText('addCharge'));
    fireEvent.change(screen.getByLabelText('colChargeName 1'), { target: { value: '반송' } });
    fireEvent.change(screen.getByLabelText('colChargeAmount 1'), { target: { value: '12.5' } });
    fireEvent.change(screen.getByLabelText('fieldBaseFreight'), { target: { value: '1000' } });

    await waitFor(() => expect(actions.preview).toHaveBeenCalled(), { timeout: 2000 });
    const input = actions.preview.mock.calls.at(-1)![0];
    expect(input.otherCharges).toEqual([{ name: '반송', amount: 12.5, currency: 'KRW' }]);

    fireEvent.click(screen.getByLabelText('removeCharge 1'));
    expect(screen.queryByLabelText('colChargeName 1')).toBeNull();
  });

  it('임시저장은 현재 입력을 그대로 saveUpsSettlementDraft로 보낸다', async () => {
    render(<OrderSettlementDetail detail={detail(saved())} locale="ko" />);

    fireEvent.click(screen.getByText('saveDraft'));
    await waitFor(() => expect(actions.save).toHaveBeenCalledTimes(1));
    const input = actions.save.mock.calls[0][0];
    expect(input.baseFreight).toEqual({ amount: 1000, currency: 'KRW' });
    expect(input.fuelSurcharge).toEqual({ amount: 100, currency: 'KRW' });
    expect(input.surgeFee).toEqual({ amount: 50, currency: 'KRW' });
    expect(input.otherCharges).toEqual([{ name: '주소정정', amount: 30, currency: 'KRW' }]);
    expect(toastMock.success).toHaveBeenCalled();
  });

  it('정산마감 확인 시 finalizeUpsSettlement를 호출하고 SETTLED로 전환한다', async () => {
    render(<OrderSettlementDetail detail={detail(saved())} locale="ko" />);

    fireEvent.click(screen.getByText('markSettled'));
    fireEvent.click(screen.getByText('markConfirm'));

    await waitFor(() => expect(actions.finalize).toHaveBeenCalledTimes(1));
    expect(actions.finalize.mock.calls[0][0].orderId).toBe('order-1');
    expect(screen.getByText('statusSettled')).toBeTruthy();
    expect(toastMock.success).toHaveBeenCalledWith('markSuccess');
  });

  it('시스템 등록값은 입력 통화와 무관하게 KRW로 표시한다(TASK-B-418)', () => {
    render(<OrderSettlementDetail detail={detail(saved())} locale="ko" />);

    expect(screen.getByText('47,728 KRW')).toBeTruthy();
    expect(screen.getByText('22,313 KRW')).toBeTruthy();
    expect(screen.getByText('5,283 KRW')).toBeTruthy();
  });

  it('통화를 HKD로 바꿔도 시스템 등록값은 KRW 그대로다(환산하지 않음)', () => {
    render(
      <OrderSettlementDetail
        detail={detail(saved())}
        locale="ko"
      />,
    );

    const currencySelects = screen.getAllByLabelText(/colChargeCurrency/);
    fireEvent.change(currencySelects[0], { target: { value: 'HKD' } });

    expect(screen.getByText('47,728 KRW')).toBeTruthy();
    expect(screen.queryByText('9,545.58')).toBeNull();
  });

  it('환율이 없는 행은 원화 칸을 -(환율없음)으로 표시하고 안내를 보여 준다(TASK-B-418)', async () => {
    actions.preview.mockResolvedValue({
      success: true,
      preview: {
        releasedDate: '2026-11-15',
        chargeWeightKg: 5,
        missingRates: ['HKD'],
        display: {
          releasedDate: '2026-11-15',
          lines: [
            { key: 'base', amount: 1000, currency: 'HKD', rate: null, rateDate: null, krw: null },
            { key: 'fuel', amount: 100, currency: 'KRW', rate: 1, rateDate: '2026-11-15', krw: 100 },
            { key: 'surge', amount: 50, currency: 'KRW', rate: 1, rateDate: '2026-11-15', krw: 50 },
          ],
          missingRates: ['HKD'],
          rates: { KRW: { rate: 1, rateDate: '2026-11-15' }, HKD: { rate: null, rateDate: null } },
        },
      },
    });
    render(<OrderSettlementDetail detail={detail(saved())} locale="ko" />);
    await waitFor(() => expect(screen.getByText('rateMissingNotice')).toBeTruthy());

    expect(screen.getAllByText('rateMissingValue').length).toBeGreaterThan(0);
  });

  it('청구서 행 원화는 서버 미리보기 값을 그대로 표시한다(TASK-B-418)', async () => {
    render(<OrderSettlementDetail detail={detail(saved())} locale="ko" />);

    await waitFor(() => expect(screen.getByText('1,000 KRW (1 · 2026-11-15)')).toBeTruthy());
    expect(screen.getByText('100 KRW (1 · 2026-11-15)')).toBeTruthy();
  });

  it('확정 후에는 저장된 적용 환율 값으로 행별 원화를 표시한다(TASK-B-418)', () => {
    render(
      <OrderSettlementDetail
        detail={detail(saved(), {
          settlementStatus: 'SETTLED',
          savedDisplay: {
            releasedDate: '2026-11-15',
            lines: [
              { key: 'base', amount: 1000, currency: 'KRW', rate: 1, rateDate: null, krw: 1000 },
              { key: 'fuel', amount: 100, currency: 'KRW', rate: 1, rateDate: null, krw: 100 },
              { key: 'surge', amount: 50, currency: 'KRW', rate: 1, rateDate: null, krw: 50 },
            ],
            missingRates: [],
            rates: { KRW: { rate: 1, rateDate: null } },
          },
        })}
        locale="ko"
      />,
    );

    expect(screen.getAllByText(/1,000 KRW/).length).toBeGreaterThan(0);
    expect(screen.getByText(/^100 KRW/)).toBeTruthy();
  });

  it('통화 선택이 금액 입력보다 먼저 배치된다(TASK-B-418)', () => {
    const { container } = render(<OrderSettlementDetail detail={detail(saved())} locale="ko" />);
    const row = container.querySelector('tr:has([aria-label="fieldBaseFreight"])');
    expect(row).toBeTruthy();
    const select = row!.querySelector('select');
    const input = row!.querySelector('input');
    expect(select && input).toBeTruthy();
    expect(select!.compareDocumentPosition(input!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('환율이 없으면 대체 환율 숫자를 표시하지 않는다(TASK-B-418, Aiden 조건 ①)', async () => {
    actions.preview.mockResolvedValue({
      success: true,
      preview: {
        releasedDate: '2026-11-15',
        chargeWeightKg: 5,
        missingRates: ['HKD'],
        display: {
          releasedDate: '2026-11-15',
          lines: [{ key: 'base', amount: 10, currency: 'HKD', rate: null, rateDate: null, krw: null }],
          missingRates: ['HKD'],
          rates: { KRW: { rate: 1, rateDate: '2026-11-15' }, HKD: { rate: null, rateDate: null } },
        },
      },
    });
    render(<OrderSettlementDetail detail={detail(saved())} locale="ko" />);
    await waitFor(() => expect(screen.getAllByText(/rateMissingValue/).length).toBeGreaterThan(0));

    // 대체(fallback) 환율 숫자가 화면에 나오면 안 된다.
    expect(screen.queryByText(/1,350/)).toBeNull();
  });

  it('확정 상태에서는 저장된 합계를 그대로 표시한다(저장 환율 누락이어도 합계 가림 없음, TASK-B-418)', () => {
    render(
      <OrderSettlementDetail
        detail={detail(saved({ totalCostKrw: 1232 }), {
          settlementStatus: 'SETTLED',
          savedDisplay: {
            releasedDate: '2026-11-15',
            lines: [{ key: 'base', amount: 1000, currency: 'USD', rate: null, rateDate: null, krw: null }],
            missingRates: ['USD'],
            rates: { KRW: { rate: 1, rateDate: null } },
          },
        })}
        locale="ko"
      />,
    );

    expect(screen.getByText('previewTotal:1,232')).toBeTruthy();
  });

  it('출고확정 이력이 없으면 등록일 기준 안내를 표시한다(TASK-B-418)', () => {
    render(<OrderSettlementDetail detail={detail(saved(), { releasedBasisFallback: true })} locale="ko" />);
    expect(screen.getByText('rateBasisFallbackNotice')).toBeTruthy();
  });

  it('기타 부가운임 항목과 패키지 치수를 시스템 등록값으로 표시한다', () => {
    render(
      <OrderSettlementDetail
        detail={detail(saved(), {
          system: {
            actualWeightKg: 5,
            volumetricWeightKg: 5,
            chargeableWeightKg: 5,
            billingWeightKg: 5,
            totalSellingPrice: 120,
            baseCostPriceKrw: 1000,
            fuelSurchargeCostKrw: 200,
            surgeFeeCostKrw: 50,
            otherChargeItems: [{ name: '주소정정', amountKrw: 30 }],
            packageDimensions: [{ lengthCm: 20, widthCm: 30, heightCm: 40 }],
          },
        })}
        locale="ko"
      />,
    );

    expect(screen.getByText('주소정정 30 KRW')).toBeTruthy();
    expect(screen.getByText('20×30×40')).toBeTruthy();
  });

  it('스냅샷이 없는 오더는 시스템 등록값을 모두 —로 표시하고 화면이 유지된다', () => {
    render(
      <OrderSettlementDetail
        detail={detail(saved(), { system: null })}
        locale="ko"
      />,
    );

    const cells = screen.getAllByText('—');
    expect(cells.length).toBeGreaterThanOrEqual(5);
    expect((screen.getByLabelText('fieldBaseFreight') as HTMLInputElement).value).toBe('1000');
  });

  it('되돌리기 실패 사유를 표시한다', async () => {
    actions.unmark.mockResolvedValue({ success: false, error: 'statement_includes_order' });
    render(<OrderSettlementDetail detail={detail(saved(), { settlementStatus: 'SETTLED' })} locale="ko" />);

    fireEvent.click(screen.getByText('unmarkSettled'));
    fireEvent.click(screen.getByText('unmarkConfirm'));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('statement_includes_order'));
    expect(actions.unmark).toHaveBeenCalledWith('order-1');
  });
});

// ── TASK-B-413 (Issue #1643): 기타 부가운임 행 key 안정성 ─────────────────────
// 원인: key={`${index}-${charge.name}`} — 항목명이 key에 들어가 글자 입력마다 행이 재마운트되어
// 포커스가 사라졌다. key를 변하지 않는 행 id(charge.id)로 바꿨다.
describe('TC-413: 기타 부가운임 행 key 안정성 (TASK-B-413)', () => {
  it('TC-413-1: 항목명에 여러 글자를 연속 입력해도 같은 입력란이 유지된다 (포커스·값)', () => {
    render(<OrderSettlementDetail detail={detail(null)} locale="ko" />);
    fireEvent.click(screen.getByText('addCharge'));

    const input = screen.getByLabelText('colChargeName 1') as HTMLInputElement;
    input.focus();
    fireEvent.change(input, { target: { value: '주' } });

    const after1 = screen.getByLabelText('colChargeName 1');
    expect(after1).toBe(input); // 같은 DOM node — 행 재마운트 없음
    expect(document.activeElement).toBe(input); // 포커스 유지

    fireEvent.change(after1, { target: { value: '주소' } });
    const after2 = screen.getByLabelText('colChargeName 1') as HTMLInputElement;
    expect(after2).toBe(input);
    expect(after2.value).toBe('주소');
    expect(document.activeElement).toBe(input);

    fireEvent.change(after2, { target: { value: '주소정정' } });
    const after3 = screen.getByLabelText('colChargeName 1') as HTMLInputElement;
    expect(after3).toBe(input);
    expect(after3.value).toBe('주소정정');
    expect(document.activeElement).toBe(input);
  });

  it('TC-413-2: 행 추가·삭제 후에도 입력값이 올바른 행에 남는다', () => {
    render(<OrderSettlementDetail detail={detail(null)} locale="ko" />);
    fireEvent.click(screen.getByText('addCharge'));
    fireEvent.click(screen.getByText('addCharge'));

    fireEvent.change(screen.getByLabelText('colChargeName 1'), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText('colChargeAmount 1'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('colChargeName 2'), { target: { value: 'B' } });
    fireEvent.change(screen.getByLabelText('colChargeAmount 2'), { target: { value: '200' } });

    // 첫 행 삭제 → 남은 행의 값이 B/200으로 올바르게 유지된다
    fireEvent.click(screen.getByLabelText('removeCharge 1'));
    expect((screen.getByLabelText('colChargeName 1') as HTMLInputElement).value).toBe('B');
    expect((screen.getByLabelText('colChargeAmount 1') as HTMLInputElement).value).toBe('200');
    expect(screen.queryByLabelText('colChargeName 2')).toBeNull();
  });

  it('TC-413-3: 임시저장 payload의 otherCharges에 id가 들어가지 않는다 (저장 로직 불변)', async () => {
    render(<OrderSettlementDetail detail={detail(null)} locale="ko" />);
    fireEvent.click(screen.getByText('addCharge'));
    fireEvent.change(screen.getByLabelText('colChargeName 1'), { target: { value: 'A' } });
    fireEvent.change(screen.getByLabelText('colChargeAmount 1'), { target: { value: '100' } });

    fireEvent.click(screen.getByText('saveDraft'));
    await waitFor(() => expect(actions.save).toHaveBeenCalledTimes(1));
    const charges = actions.save.mock.calls[0][0].otherCharges;
    expect(charges).toEqual([{ name: 'A', amount: 100, currency: 'KRW' }]);
    expect(charges[0]).not.toHaveProperty('id');
  });
});
