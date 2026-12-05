import 'server-only';

// TASK-B-423 (Issue #1686) — 청구서 목록 첫 진입 데이터.
// 기간은 KST 기준 최근 3개월(정산 연월)이고, 「대상」 선택지는 현재 페이지가 아니라
// 볼 수 있는 청구서 전체에서 만든다.
import {
  getBillingStatementTargets,
  getBillingStatements,
} from '@/app/actions/finance/billing-statements';
import {
  recentYearMonthRange,
  STATEMENT_PAGE_SIZE,
  type YearMonthRange,
} from '@/lib/finance/billing/statement-period';
import type { StatementListRow, StatementTargetOption } from './types';

export interface StatementListInitialData {
  range: YearMonthRange;
  statements: StatementListRow[];
  total: number;
  page: number;
  pageSize: number;
  targets: StatementTargetOption[];
  /** TASK-B-423 보완: 「대상」 선택지 조회 실패 여부(화면에서 알린다). */
  targetsError: boolean;
  loadError: string | null;
}

export async function loadStatementListInitialData(): Promise<StatementListInitialData> {
  const range = recentYearMonthRange();
  const [list, targetResult] = await Promise.all([
    getBillingStatements({ ...range, page: 1 }),
    getBillingStatementTargets(),
  ]);

  return {
    range,
    statements: list.statements ?? [],
    total: list.total ?? 0,
    page: list.page ?? 1,
    pageSize: list.pageSize ?? STATEMENT_PAGE_SIZE,
    targets: targetResult.success ? (targetResult.targets ?? []) : [],
    targetsError: !targetResult.success,
    loadError: list.success ? null : (list.error ?? null),
  };
}
