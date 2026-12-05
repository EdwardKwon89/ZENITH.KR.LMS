// TASK-B-361 (Issue #1367) T1/T2 — S3 청구서 목록: scope·status별 버튼 노출을 렌더 결과로 단언.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor, cleanup } from '@testing-library/react';
import React from 'react';

const m = vi.hoisted(() => ({
  cancel: vi.fn(),
  payment: vi.fn(),
  query: vi.fn(),
  targets: vi.fn(),
}));

vi.mock('@/app/actions/finance/billing-statements', () => ({
  cancelBillingStatement: (...a: unknown[]) => m.cancel(...a),
  confirmStatementPayment: (...a: unknown[]) => m.payment(...a),
  getBillingStatements: (...a: unknown[]) => m.query(...a),
  getBillingStatementTargets: (...a: unknown[]) => m.targets(...a),
  listBillableOrders: vi.fn(),
  listAdhocShipperNames: vi.fn(),
  createBillingStatement: vi.fn(),
  issueBillingStatement: vi.fn(),
}));

vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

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

function row(id: string, scope: StatementListRow['scope'], status: string): StatementListRow {
  return {
    id, statementNo: `ST-${id}`, billedName: `대상-${id}`, billedOrgId: `org-${id}`,
    billedPartyType: 'ORG', tier: 'ADMIN_TO_AGENCY', periodYear: 2026, periodMonth: 10,
    roundNo: 1, totalAmount: 1000, status, scope, createdAt: '2026-10-01T00:00:00Z',
  };
}

const base = { basePath: '/finance/statements', locale: 'ko', canCreate: true };
const tbl = () => within(screen.getByRole('table'));

beforeEach(() => { vi.clearAllMocks(); });
afterEach(() => cleanup());

describe('S3 청구서 목록 — scope/status별 버튼 노출 (TASK-B-361)', () => {
  it('TC-361-01: 내 청구 DRAFT는 취소를 렌더하고 입금확인은 렌더하지 않는다', () => {
    render(<StatementsList {...base} statements={[row('a', 'MINE', 'DRAFT')]} />);
    expect(tbl().getByText('ST-a')).toBeTruthy();
    expect(tbl().getByRole('button', { name: '취소' })).toBeTruthy();
    expect(tbl().queryByRole('button', { name: '입금확인' })).toBeNull();
    expect(tbl().getAllByText('보기').length).toBe(1);
    expect(tbl().getByText('내 청구')).toBeTruthy();
    expect(tbl().getByText('초안')).toBeTruthy();
  });

  it('TC-361-02: 내 청구 ISSUED는 입금확인을 렌더하고 취소는 렌더하지 않는다', () => {
    render(<StatementsList {...base} statements={[row('b', 'MINE', 'ISSUED')]} />);
    expect(tbl().getByRole('button', { name: '입금확인' })).toBeTruthy();
    expect(tbl().queryByRole('button', { name: '취소' })).toBeNull();
    expect(tbl().getByText('발행')).toBeTruthy();
  });

  it('TC-361-03: 나에게 청구된(읽기 전용) 행은 변형 버튼 없이 보기만 렌더한다', () => {
    render(<StatementsList {...base} basePath="/shipper/statements" canCreate={false} statements={[row('c', 'RECEIVED', 'ISSUED')]} />);
    expect(tbl().getByText('ST-c')).toBeTruthy();
    expect(tbl().getAllByText('보기').length).toBe(1);
    expect(tbl().queryByRole('button', { name: '취소' })).toBeNull();
    expect(tbl().queryByRole('button', { name: '입금확인' })).toBeNull();
    expect(screen.queryByText('+ 청구서 생성')).toBeNull();
    expect(tbl().getByText('나에게 청구된')).toBeTruthy();
  });

  it('TC-361-04: Admin 감독 조회(DRAFT 포함)는 읽기 전용 — 취소/입금확인 미렌더', () => {
    render(<StatementsList {...base} statements={[row('d', 'SUPERVISED', 'DRAFT')]} />);
    expect(tbl().getByText('ST-d')).toBeTruthy();
    expect(tbl().getByText('초안')).toBeTruthy();
    expect(tbl().getByText('감독 조회')).toBeTruthy();
    expect(tbl().queryByRole('button', { name: '취소' })).toBeNull();
    expect(tbl().queryByRole('button', { name: '입금확인' })).toBeNull();
  });

  it('TC-361-05: 조회 범위를 바꿔도 「조회」 전에는 목록이 그대로이고, 조회 후 서버 결과로 갱신된다', async () => {
    m.query.mockResolvedValue({ success: true, statements: [row('s', 'SUPERVISED', 'DRAFT')], total: 1, page: 1 });
    render(<StatementsList {...base} statements={[row('m', 'MINE', 'DRAFT'), row('s', 'SUPERVISED', 'DRAFT')]} initialTotal={2} />);
    expect(tbl().getByText('ST-m')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('조회 범위'), { target: { value: 'SUPERVISED' } });
    // TASK-B-423: 선택만으로는 목록이 바뀌지 않는다.
    expect(tbl().getByText('ST-m')).toBeTruthy();
    expect(m.query).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '조회' }));
    await waitFor(() => expect(m.query).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(tbl().queryByText('ST-m')).toBeNull());
    expect(tbl().getByText('ST-s')).toBeTruthy();
    expect(m.query.mock.calls[0][0]).toMatchObject({ scope: 'SUPERVISED', page: 1 });
  });

  it('TC-361-06: canCreate=true면 생성 링크가, false면 렌더되지 않는다', () => {
    const { unmount } = render(<StatementsList {...base} statements={[]} />);
    expect(screen.getByText('+ 청구서 생성').closest('a')?.getAttribute('href')).toBe('/ko/finance/statements/new');
    unmount();
    render(<StatementsList {...base} canCreate={false} statements={[]} />);
    expect(screen.queryByText('+ 청구서 생성')).toBeNull();
  });

  it('TC-361-07: 취소 클릭은 확인 모달을 열고, 확정 시 서버 호출 후 목록을 다시 조회한다 (Jaison 리뷰)', async () => {
    m.cancel.mockResolvedValue({ success: true });
    m.query.mockResolvedValue({ success: true, statements: [row('b', 'MINE', 'DRAFT')], total: 1, page: 1 });
    render(<StatementsList {...base} statements={[row('a', 'MINE', 'DRAFT'), row('b', 'MINE', 'DRAFT')]} initialTotal={2} />);
    fireEvent.click(tbl().getAllByRole('button', { name: '취소' })[0]);
    // 클릭 직후에는 서버 호출 없이 모달만 열린다.
    expect(m.cancel).not.toHaveBeenCalled();
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText(/초안을 취소하면 삭제되며/)).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: '취소 확정' }));
    await waitFor(() => expect(m.cancel).toHaveBeenCalledWith('a'));
    // TASK-B-423: 취소 후 목록·건수를 서버에서 다시 조회한다.
    await waitFor(() => expect(m.query).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(tbl().queryByText('ST-a')).toBeNull());
    expect(tbl().getByText('ST-b')).toBeTruthy();
  });

  it('TC-361-32: 확인 모달에서 닫기를 누르면 서버 호출 없이 행이 유지된다', async () => {
    render(<StatementsList {...base} statements={[row('a', 'MINE', 'DRAFT')]} />);
    fireEvent.click(tbl().getByRole('button', { name: '취소' }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(m.cancel).not.toHaveBeenCalled();
    expect(tbl().getByText('ST-a')).toBeTruthy();
  });

  it('TC-361-29: 내 청구 행은 Excel 저장 링크를 렌더한다', () => {
    render(<StatementsList {...base} statements={[row('x', 'MINE', 'DRAFT')]} />);
    const link = tbl().getByRole('link', { name: 'Excel 저장' });
    expect(link.getAttribute('href')).toBe('/api/finance/statements/x/export');
    expect(link.hasAttribute('download')).toBe(true);
  });

  it('TC-361-30: 읽기 전용(나에게 청구된) 행에서도 Excel 저장 링크를 렌더한다', () => {
    render(<StatementsList {...base} basePath="/shipper/statements" canCreate={false} statements={[row('r', 'RECEIVED', 'ISSUED')]} />);
    expect(tbl().queryByRole('button', { name: '취소' })).toBeNull();
    expect(tbl().getByRole('link', { name: 'Excel 저장' }).getAttribute('href')).toBe('/api/finance/statements/r/export');
  });
});
