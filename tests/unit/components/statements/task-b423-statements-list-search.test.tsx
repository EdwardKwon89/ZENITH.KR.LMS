// TASK-B-423 (Issue #1686) — 청구서 목록 「조회」 버튼·서버 조건 조회·페이지 나누기 렌더 계약.
// 수정 전에는 StatementsList가 조건을 즉시 필터링하고 서버를 호출하지 않아 FAIL한다.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor, cleanup } from '@testing-library/react';
import React from 'react';

const m = vi.hoisted(() => ({
  query: vi.fn(),
  targets: vi.fn(),
  loggerError: vi.fn(),
}));

vi.mock('@/app/actions/finance/billing-statements', () => ({
  cancelBillingStatement: vi.fn(),
  confirmStatementPayment: vi.fn(),
  getBillingStatements: (...a: unknown[]) => m.query(...a),
  getBillingStatementTargets: (...a: unknown[]) => m.targets(...a),
  listBillableOrders: vi.fn(),
  listAdhocShipperNames: vi.fn(),
  createBillingStatement: vi.fn(),
  issueBillingStatement: vi.fn(),
}));

vi.mock('@/lib/logger', () => ({ logger: { error: (...a: unknown[]) => m.loggerError(...a), warn: vi.fn(), info: vi.fn() } }));

vi.mock('next-intl', () => {
  const ko: Record<string, string> = {
    title: '청구서 관리', createButton: '+ 청구서 생성', filterScope: '조회 범위',
    scopeAll: '전체', scopeMine: '내 청구', scopeReceived: '나에게 청구된', scopeSupervised: '감독 조회',
    statusDraft: '초안', statusIssued: '발행', statusClosed: '마감',
    filterTarget: '대상', filterStatus: '상태', statusAll: '전체',
    filterPeriodFrom: '시작 연월', filterPeriodTo: '종료 연월',
    periodFromYear: '시작 연도', periodFromMonth: '시작 월',
    periodToYear: '종료 연도', periodToMonth: '종료 월',
    targetsLoadFailed: '대상 목록을 불러오지 못했습니다.',
    search: '조회', loading: '조회 중...', prevPage: '이전', nextPage: '다음',
    pageStatus: '전체 {total}건 · {page} / {pages} 페이지',
    emptyResult: '조건에 맞는 청구서가 없습니다',
    invalidRange: '시작 연월은 종료 연월보다 늦을 수 없습니다.',
    loadFailed: '청구서 목록을 불러오지 못했습니다.',
    view: '보기', cancel: '취소', confirmPayment: '입금확인', excel: 'Excel 저장',
    cancelConfirmTitle: '초안 취소', cancelWarning: '초안을 취소하면 삭제되며 복구할 수 없습니다.',
    cancelConfirm: '취소 확정', close: '닫기', actionFailed: '요청을 처리하지 못했습니다.',
    colAction: '작업', onlyMineNote: '※본인 생성분만 표시',
  };
  return {
    useTranslations: () => (key: string, params?: Record<string, unknown>) => {
      const base = ko[key] ?? key;
      return params ? base.replace(/\{(\w+)\}/g, (_, k) => String(params[k])) : base;
    },
  };
});

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import StatementsList from '@/components/finance/statements/StatementsList';
import type { StatementListRow } from '@/components/finance/statements/types';

function row(id: string, scope: StatementListRow['scope'], status: string, billedName = `대상-${id}`): StatementListRow {
  return {
    id, statementNo: `ST-${id}`, billedName, billedOrgId: `org-${id}`,
    billedPartyType: 'ORG', tier: 'ADMIN_TO_AGENCY', periodYear: 2026, periodMonth: 10,
    roundNo: 1, totalAmount: 1000, status, scope, createdAt: '2026-10-01T00:00:00Z',
  };
}

const base = { basePath: '/finance/statements', locale: 'ko', canCreate: true };
const initialRange = { yearFrom: 2026, monthFrom: 10, yearTo: 2026, monthTo: 12 };
const tbl = () => within(screen.getByRole('table'));
const searchBtn = () => screen.getByRole('button', { name: '조회' });

beforeEach(() => { vi.clearAllMocks(); });
afterEach(() => cleanup());

describe('TASK-B-423 — 조회 버튼·서버 조건·페이지 나누기', () => {
  it('TC-423-1: 선택만으로는 목록이 바뀌지 않고, 조회 시 서버 조건과 1페이지로 요청한다', async () => {
    m.query.mockResolvedValue({ success: true, statements: [row('s', 'SUPERVISED', 'DRAFT')], total: 1, page: 1, pageSize: 50 });
    render(
      <StatementsList
        {...base}
        statements={[row('m', 'MINE', 'DRAFT'), row('s', 'SUPERVISED', 'DRAFT')]}
        initialTotal={2}
        initialRange={initialRange}
      />,
    );
    fireEvent.change(screen.getByLabelText('조회 범위'), { target: { value: 'SUPERVISED' } });
    fireEvent.change(screen.getByLabelText('상태'), { target: { value: 'DRAFT' } });
    expect(tbl().getByText('ST-m')).toBeTruthy();
    expect(m.query).not.toHaveBeenCalled();

    fireEvent.click(searchBtn());
    await waitFor(() => expect(m.query).toHaveBeenCalledTimes(1));
    expect(m.query.mock.calls[0][0]).toMatchObject({
      scope: 'SUPERVISED', status: 'DRAFT', page: 1,
      yearFrom: 2026, monthFrom: 10, yearTo: 2026, monthTo: 12,
    });
    await waitFor(() => expect(tbl().queryByText('ST-m')).toBeNull());
    expect(tbl().getByText('ST-s')).toBeTruthy();
  });

  it('TC-423-2: 시작 연월이 종료 연월보다 늦으면 조회하지 않고 안내한다', async () => {
    render(<StatementsList {...base} statements={[]} initialRange={initialRange} />);
    fireEvent.change(screen.getByLabelText('시작 연도'), { target: { value: '2026' } });
    fireEvent.change(screen.getByLabelText('시작 월'), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText('종료 연도'), { target: { value: '2026' } });
    fireEvent.change(screen.getByLabelText('종료 월'), { target: { value: '10' } });
    fireEvent.click(searchBtn());
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('시작 연월은 종료 연월보다 늦을 수 없습니다.'));
    expect(m.query).not.toHaveBeenCalled();
  });

  it('TC-423-8: 기간은 브라우저 월 선택기 대신 연·월 선택으로 고르고 2000~2100 전 기간을 조회한다', async () => {
    m.query.mockResolvedValue({ success: true, statements: [], total: 0, page: 1, pageSize: 50 });
    render(<StatementsList {...base} statements={[]} initialRange={initialRange} />);
    // input type=month 는 데스크톱 Safari·Firefox에서 월 선택기가 없다 — select 여야 한다.
    expect((screen.getByLabelText('시작 연도') as HTMLSelectElement).tagName).toBe('SELECT');
    expect((screen.getByLabelText('시작 월') as HTMLSelectElement).tagName).toBe('SELECT');
    // 전 기간: 2000 ~ 2100 (첫 항목은 ZenSelect의 비활성 자리표시자)
    const yearSelect = screen.getByLabelText('시작 연도') as HTMLSelectElement;
    const yearValues = Array.from(yearSelect.options).map((o) => o.value).filter(Boolean);
    expect(yearValues[0]).toBe('2000');
    expect(yearValues[yearValues.length - 1]).toBe('2100');
    fireEvent.change(yearSelect, { target: { value: '2000' } });
    fireEvent.change(screen.getByLabelText('시작 월'), { target: { value: '1' } });
    fireEvent.click(searchBtn());
    await waitFor(() => expect(m.query).toHaveBeenCalledWith(expect.objectContaining({
      yearFrom: 2000, monthFrom: 1, yearTo: 2026, monthTo: 12,
    })));
  });

  it('TC-423-9: 「대상」 선택지 조회 실패는 화면에 알린다', () => {
    render(<StatementsList {...base} statements={[]} initialRange={initialRange} targetsError />);
    expect(screen.getByRole('alert').textContent).toBe('대상 목록을 불러오지 못했습니다.');
  });

  it('TC-423-3: 결과 0건이면 — 대신 "조건에 맞는 청구서가 없습니다"를 표시한다', async () => {
    m.query.mockResolvedValue({ success: true, statements: [], total: 0, page: 1, pageSize: 50 });
    render(<StatementsList {...base} statements={[row('a', 'MINE', 'DRAFT')]} initialTotal={1} initialRange={initialRange} />);
    fireEvent.click(searchBtn());
    await waitFor(() => expect(tbl().getByText('조건에 맞는 청구서가 없습니다')).toBeTruthy());
    expect(tbl().queryByText('—')).toBeNull();
  });

  it('TC-423-4: 전체 51건이면 1페이지 50건, 다음 페이지는 2페이지로 서버 조회한다', async () => {
    m.query.mockResolvedValue({ success: true, statements: [row('p2', 'MINE', 'DRAFT')], total: 51, page: 2, pageSize: 50 });
    render(<StatementsList {...base} statements={[row('p1', 'MINE', 'DRAFT')]} initialTotal={51} initialPage={1} initialRange={initialRange} />);
    expect(screen.getByText('전체 51건 · 1 / 2 페이지')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '다음' }));
    await waitFor(() => expect(m.query).toHaveBeenCalledWith(expect.objectContaining({ page: 2, yearFrom: 2026, monthFrom: 10 })));
    await waitFor(() => expect(screen.getByText('전체 51건 · 2 / 2 페이지')).toBeTruthy());
    expect(tbl().getByText('ST-p2')).toBeTruthy();
    // 마지막 페이지에서는 다음 버튼이 비활성화되어 중복 요청이 없다.
    expect((screen.getByRole('button', { name: '다음' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('TC-423-5: 조회 중에는 중복 요청을 보내지 않는다', async () => {
    let resolveQuery: (value: unknown) => void = () => {};
    m.query.mockReturnValue(new Promise((resolve) => { resolveQuery = resolve; }));
    render(<StatementsList {...base} statements={[]} initialRange={initialRange} />);
    const btn = searchBtn();
    fireEvent.click(btn);
    fireEvent.click(btn);
    expect(m.query).toHaveBeenCalledTimes(1);
    resolveQuery({ success: true, statements: [], total: 0, page: 1, pageSize: 50 });
    await waitFor(() => expect(screen.getByRole('button', { name: '조회' })).toBeTruthy());
  });

  it('TC-423-6: 조회 실패는 화면에 표시하고 logger.error를 남긴다', async () => {
    m.query.mockResolvedValue({ success: false, error: '서버 오류' });
    render(<StatementsList {...base} statements={[]} initialRange={initialRange} />);
    fireEvent.click(searchBtn());
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('서버 오류'));
    expect(m.loggerError).toHaveBeenCalledWith('[StatementsList] search failed', '서버 오류');
  });

  it('TC-423-7: 「대상」은 서버가 준 전체 선택지를 쓰고, 조회 시 인코딩 값으로 전달한다', async () => {
    m.query.mockResolvedValue({ success: true, statements: [], total: 0, page: 1, pageSize: 50 });
    render(
      <StatementsList
        {...base}
        statements={[]}
        initialRange={initialRange}
        targets={[{ value: 'ADHOC:전체 대상', label: '전체 대상' }]}
      />,
    );
    // 현재 페이지가 아니라 전달받은 선택지 전체를 보여준다.
    expect(within(screen.getByLabelText('대상')).getByText('전체 대상')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('대상'), { target: { value: 'ADHOC:전체 대상' } });
    fireEvent.click(searchBtn());
    await waitFor(() => expect(m.query).toHaveBeenCalledTimes(1));
    expect(m.query.mock.calls[0][0]).toMatchObject({ target: 'ADHOC:전체 대상' });
  });
});
