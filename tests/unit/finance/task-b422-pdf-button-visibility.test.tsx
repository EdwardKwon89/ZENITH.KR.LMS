// TASK-B-422 (Issue #1679, 판정 기준 10 — JSJung 2026-12-05 변경 확정) — 렌더 테스트:
//   화주 4역할(SHIPPER·AGENCY_SHIPPER·CORPORATE·INDIVIDUAL)은 오더 상세의
//   청구서 PDF 내려받기 버튼을 표시하지 않고, 다른 역할은 지금과 같이 표시한다.
//   버튼 외 표시(인보이스 번호 등)는 바꾸지 않는다.
// 단언은 렌더 결과(요소 유무)로만 한다 (소스 문자열 검사 금지).
import { render, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import React from 'react';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock('@/app/actions/finance', () => ({
  calculateSettlementAction: vi.fn(),
  generateInvoiceAction: vi.fn(),
  generateInvoicePdf: vi.fn(),
  addManualOrderCost: vi.fn(),
}));

import OrderFinanceSummary from '@/components/finance/OrderFinanceSummary';

const INVOICE_NO = 'INV-2026-001';
const invoice = {
  id: 'inv-1',
  invoice_no: INVOICE_NO,
  total_amount: 120000,
  status: 'ISSUED',
};

const SHIPPER_TARGET_ROLES = ['SHIPPER', 'AGENCY_SHIPPER', 'CORPORATE', 'INDIVIDUAL'];

function renderSummary(role?: string | null) {
  return render(
    <OrderFinanceSummary
      orderId="order-1"
      initialCosts={[]}
      initialInvoice={invoice}
      isAdmin={false}
      role={role ?? null}
    />
  );
}

afterEach(() => cleanup());

describe('TC-B422-PDF-BTN: 청구서 PDF 내려받기 버튼 표시 여부 (판정 기준 10)', () => {
  it.each(SHIPPER_TARGET_ROLES)('%s: 버튼 미표시 + 인보이스 번호 등 버튼 외 표시는 유지', (role) => {
    const { queryByText, getByText } = renderSummary(role);

    // 버튼 없음
    expect(queryByText('download_invoice_pdf')).toBeNull();
    // 버튼 외 표시는 바꾸지 않는다 (인보이스 번호 유지)
    expect(getByText(`#${INVOICE_NO}`)).toBeTruthy();
    expect(getByText('active_invoice')).toBeTruthy();
  });

  it.each(['ADMIN', 'ZENITH_SUPER_ADMIN', 'MANAGER', 'AGENCY'])('%s: 버튼 표시 (기존 동작 불변)', (role) => {
    const { getByText } = renderSummary(role);
    expect(getByText('download_invoice_pdf')).toBeTruthy();
    expect(getByText(`#${INVOICE_NO}`)).toBeTruthy();
  });

  it('역할 미지정(null): 버튼 표시 (기존 동작 불변)', () => {
    const { getByText } = renderSummary(null);
    expect(getByText('download_invoice_pdf')).toBeTruthy();
  });
});
