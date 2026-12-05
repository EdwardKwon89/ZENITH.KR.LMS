'use client';

// TASK-B-361 (Issue #1367) — S3 청구서 목록.
// TASK-B-423 (Issue #1686) — 조회 버튼·서버 조건 조회·페이지 나누기 (3경로 공통).
// 3개 경로(/finance, /agency, /shipper)가 이 컴포넌트를 재사용한다.
// scope·status는 서버 액션 응답값만 사용하며 클라이언트에서 권한을 계산하지 않는다.
import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { FileText, Plus, Download } from 'lucide-react';
import { ZenCard, ZenButton, ZenSelect } from '@/components/ui/ZenUI';
import { getBillingStatements } from '@/app/actions/finance/billing-statements';
import { logger } from '@/lib/logger';
import {
  STATEMENT_PAGE_SIZE,
  STATEMENT_YEAR_MAX,
  STATEMENT_YEAR_MIN,
  formatYearMonth,
  isValidYearMonthRange,
  parseYearMonth,
  recentYearMonthRange,
  type YearMonthRange,
} from '@/lib/finance/billing/statement-period';
import { StatementStatusBadge, StatementScopeBadge } from './Badges';
import { CancelConfirmModal, PaymentConfirmModal } from './StatementModals';
import type { StatementListRow, StatementScope, StatementTargetOption } from './types';
import { encodeStatementTarget, formatKrw, formatPeriod } from './types';

export interface StatementsListProps {
  statements: StatementListRow[];
  basePath: string;
  canCreate: boolean;
  locale: string;
  loadError?: string | null;
  // TASK-B-423 — 서버 1페이지 조회 결과와 기간 기본값.
  initialTotal?: number;
  initialPage?: number;
  pageSize?: number;
  initialRange?: YearMonthRange;
  targets?: StatementTargetOption[];
  /** TASK-B-423 보완: 「대상」 선택지 조회 실패를 화면에 알린다. */
  targetsError?: boolean;
}

interface AppliedFilters {
  scope: string;
  target: string;
  from: string;
  to: string;
  status: string;
}

const SCOPES: StatementScope[] = ['MINE', 'RECEIVED', 'SUPERVISED'];
const STATUSES = ['DRAFT', 'ISSUED', 'CLOSED'];

/** 연·월 선택은 브라우저 기본 월 선택기(input type=month)에 의존하지 않고 ZenSelect로 고른다. */
const YEAR_OPTIONS = Array.from(
  { length: STATEMENT_YEAR_MAX - STATEMENT_YEAR_MIN + 1 },
  (_, i) => {
    const year = STATEMENT_YEAR_MIN + i;
    return { value: String(year), label: String(year) };
  },
);
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1),
  label: String(i + 1),
}));
/** 다크 모드에서도 선택 값이 보이도록 배경·글자색을 명시한다. */
const SELECT_CLASS = 'dark:bg-neutral-800 dark:text-slate-100';

function scopeKey(scope: string): 'scopeMine' | 'scopeReceived' | 'scopeSupervised' | 'scopeAll' {
  if (scope === 'MINE') return 'scopeMine';
  if (scope === 'RECEIVED') return 'scopeReceived';
  if (scope === 'SUPERVISED') return 'scopeSupervised';
  return 'scopeAll';
}

function statusKey(status: string): 'statusDraft' | 'statusIssued' | 'statusClosed' | 'statusAll' {
  if (status === 'DRAFT') return 'statusDraft';
  if (status === 'ISSUED') return 'statusIssued';
  if (status === 'CLOSED') return 'statusClosed';
  return 'statusAll';
}

export default function StatementsList({
  statements,
  basePath,
  canCreate,
  locale,
  loadError,
  initialTotal,
  initialPage,
  pageSize = STATEMENT_PAGE_SIZE,
  initialRange,
  targets,
  targetsError,
}: StatementsListProps) {
  const t = useTranslations('Statements');
  const defaultRange = useMemo(() => initialRange ?? recentYearMonthRange(), [initialRange]);

  const [rows, setRows] = useState<StatementListRow[]>(statements);
  const [total, setTotal] = useState<number>(initialTotal ?? statements.length);
  const [page, setPage] = useState<number>(initialPage ?? 1);
  const [loading, setLoading] = useState(false);
  const loadingRef = useRef(false);
  const [queryError, setQueryError] = useState<string | null>(null);

  // 선택 조건(아직 적용되지 않음)과 마지막으로 「조회」한 조건을 분리한다.
  const [scope, setScope] = useState<string>('ALL');
  const [target, setTarget] = useState<string>('ALL');
  const [status, setStatus] = useState<string>('ALL');
  // TASK-B-423 보완(Jaison): input type=month는 데스크톱 Safari·Firefox에서 월 선택기가 없다.
  // 연·월을 각각 선택하게 하고 전 기간(2000~2100)을 고를 수 있게 한다.
  const [fromYear, setFromYear] = useState<string>(String(defaultRange.yearFrom));
  const [fromMonth, setFromMonth] = useState<string>(String(defaultRange.monthFrom));
  const [toYear, setToYear] = useState<string>(String(defaultRange.yearTo));
  const [toMonth, setToMonth] = useState<string>(String(defaultRange.monthTo));
  const appliedFrom = formatYearMonth(defaultRange.yearFrom, defaultRange.monthFrom);
  const appliedTo = formatYearMonth(defaultRange.yearTo, defaultRange.monthTo);
  const [applied, setApplied] = useState<AppliedFilters>({
    scope: 'ALL', target: 'ALL', from: appliedFrom, to: appliedTo, status: 'ALL',
  });

  const [cancelRow, setCancelRow] = useState<StatementListRow | null>(null);
  const [paymentRow, setPaymentRow] = useState<StatementListRow | null>(null);

  const targetOptions = useMemo<StatementTargetOption[]>(() => {
    if (targets && targets.length) return targets;
    // targets 미전달(단위 테스트·구버전 호출) 시 현재 행에서 만든다.
    const map = new Map<string, string>();
    rows.forEach((r) => {
      const value = encodeStatementTarget(r.billedOrgId, r.billedName);
      if (value) map.set(value, r.billedName ?? value);
    });
    return Array.from(map.entries()).map(([value, label]) => ({ value, label }));
  }, [targets, rows]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  const load = async (filters: AppliedFilters, nextPage: number) => {
    const fromYm = parseYearMonth(filters.from);
    const toYm = parseYearMonth(filters.to);
    if (!fromYm || !toYm) {
      setQueryError(t('invalidRange'));
      return;
    }
    const range: YearMonthRange = {
      yearFrom: fromYm.year, monthFrom: fromYm.month, yearTo: toYm.year, monthTo: toYm.month,
    };
    if (!isValidYearMonthRange(range)) {
      setQueryError(t('invalidRange'));
      return;
    }
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setQueryError(null);
    try {
      const params = {
        scope: filters.scope === 'ALL' ? undefined : (filters.scope as StatementScope),
        target: filters.target === 'ALL' ? undefined : filters.target,
        status: filters.status === 'ALL' ? undefined : (filters.status as 'DRAFT' | 'ISSUED' | 'CLOSED'),
        ...range,
        page: nextPage,
      };
      let res = await getBillingStatements(params);
      if (!res.success) {
        logger.error('[StatementsList] search failed', res.error);
        setQueryError(res.error ?? t('loadFailed'));
        return;
      }
      const lastPage = Math.max(1, Math.ceil((res.total ?? 0) / pageSize));
      if (nextPage > lastPage) {
        // 취소·입금 확인으로 현재 페이지가 비면 마지막 페이지를 다시 조회한다.
        res = await getBillingStatements({ ...params, page: lastPage });
        if (!res.success) {
          logger.error('[StatementsList] search failed', res.error);
          setQueryError(res.error ?? t('loadFailed'));
          return;
        }
      }
      setRows(res.statements ?? []);
      setTotal(res.total ?? 0);
      setPage(res.page ?? Math.min(nextPage, lastPage));
      setApplied(filters);
    } catch (err) {
      logger.error('[StatementsList] search failed', err);
      setQueryError(t('loadFailed'));
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  };

  const search = () => {
    const from = formatYearMonth(Number(fromYear), Number(fromMonth));
    const to = formatYearMonth(Number(toYear), Number(toMonth));
    void load({ scope, target, from, to, status }, 1);
  };

  const gotoPage = (nextPage: number) => {
    if (nextPage < 1 || nextPage > pageCount) return;
    void load(applied, nextPage);
  };

  const refresh = () => {
    void load(applied, page);
  };

  const detailHref = (id: string) => `/${locale}${basePath}/${id}`;
  const displayError = queryError ?? loadError;

  return (
    <div className="flex-1 flex flex-col gap-6 p-4 md:p-8 max-w-7xl mx-auto w-full">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">{t('title')}</h1>
        {canCreate && (
          <Link href={`/${locale}${basePath}/new`}>
            <ZenButton><Plus size={16} />{t('createButton')}</ZenButton>
          </Link>
        )}
      </div>

      <ZenCard className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <label className="text-sm">
            <span className="block mb-1 text-stone-500">{t('filterScope')}</span>
            <ZenSelect
              value={scope}
              onValueChange={setScope}
              placeholder={t('scopeAll')}
              className={SELECT_CLASS}
              options={[
                { value: 'ALL', label: t('scopeAll') },
                ...SCOPES.map((s) => ({ value: s, label: t(scopeKey(s)) })),
              ]}
            />
          </label>
          <label className="text-sm">
            <span className="block mb-1 text-stone-500">{t('filterTarget')}</span>
            <ZenSelect
              value={target}
              onValueChange={setTarget}
              placeholder={t('scopeAll')}
              className={SELECT_CLASS}
              options={[{ value: 'ALL', label: t('scopeAll') }, ...targetOptions]}
            />
          </label>
          <label className="text-sm">
            <span className="block mb-1 text-stone-500">{t('filterStatus')}</span>
            <ZenSelect
              value={status}
              onValueChange={setStatus}
              placeholder={t('statusAll')}
              className={SELECT_CLASS}
              options={[{ value: 'ALL', label: t('statusAll') }, ...STATUSES.map((s) => ({ value: s, label: t(statusKey(s)) }))]}
            />
          </label>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
          <label className="text-sm">
            <span className="block mb-1 text-stone-500">{t('periodFromYear')}</span>
            <ZenSelect
              value={fromYear}
              onValueChange={setFromYear}
              options={YEAR_OPTIONS}
              className={SELECT_CLASS}
            />
          </label>
          <label className="text-sm">
            <span className="block mb-1 text-stone-500">{t('periodFromMonth')}</span>
            <ZenSelect
              value={fromMonth}
              onValueChange={setFromMonth}
              options={MONTH_OPTIONS}
              className={SELECT_CLASS}
            />
          </label>
          <label className="text-sm">
            <span className="block mb-1 text-stone-500">{t('periodToYear')}</span>
            <ZenSelect
              value={toYear}
              onValueChange={setToYear}
              options={YEAR_OPTIONS}
              className={SELECT_CLASS}
            />
          </label>
          <label className="text-sm">
            <span className="block mb-1 text-stone-500">{t('periodToMonth')}</span>
            <ZenSelect
              value={toMonth}
              onValueChange={setToMonth}
              options={MONTH_OPTIONS}
              className={SELECT_CLASS}
            />
          </label>
          <div>
            <ZenButton type="button" onClick={search} disabled={loading}>
              {loading ? t('loading') : t('search')}
            </ZenButton>
          </div>
        </div>
        <p className="text-xs text-stone-500">{t('onlyMineNote')}</p>
        {displayError && <p className="text-sm text-rose-600" role="alert">{displayError}</p>}
        {targetsError && (
          <p className="text-sm text-amber-600" role="alert">{t('targetsLoadFailed')}</p>
        )}
      </ZenCard>

      <ZenCard className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-stone-500">
              <th className="py-2 px-1">{t('colStatementNo')}</th>
              <th className="py-2 px-1">{t('colBilledTarget')}</th>
              <th className="py-2 px-1">{t('colPeriodRound')}</th>
              <th className="py-2 px-1">{t('colAmount')}</th>
              <th className="py-2 px-1">{t('colStatus')}</th>
              <th className="py-2 px-1">{t('filterScope')}</th>
              <th className="py-2 px-1">{t('colAction')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={7} className="py-6 text-center text-stone-400">{t('emptyResult')}</td></tr>
            )}
            {rows.map((row) => {
              const mine = row.scope === 'MINE';
              return (
                <tr key={row.id} className="border-b last:border-0">
                  <td className="py-2 px-1 font-mono">{row.statementNo}</td>
                  <td className="py-2 px-1">{row.billedName ?? '—'}</td>
                  <td className="py-2 px-1">{formatPeriod(row.periodYear, row.periodMonth)} {row.roundNo}차</td>
                  <td className="py-2 px-1">{formatKrw(row.totalAmount)}원</td>
                  <td className="py-2 px-1"><StatementStatusBadge status={row.status} /></td>
                  <td className="py-2 px-1"><StatementScopeBadge scope={row.scope} /></td>
                  <td className="py-2 px-1">
                    <div className="flex flex-wrap gap-2 items-center">
                      <Link href={detailHref(row.id)} className="text-blue-600 hover:underline inline-flex items-center gap-1">
                        <FileText size={14} />{t('view')}
                      </Link>
                      {/* 읽기 전용 경로에서도 Excel 저장 허용 (설계 §6-4 · 이슈 결정사항) */}
                      <a
                        href={`/api/finance/statements/${row.id}/export`}
                        download
                        className="text-emerald-700 hover:underline inline-flex items-center gap-1"
                      >
                        <Download size={14} />{t('excel')}
                      </a>
                      {/* 읽기 전용 경로(RECEIVED/SUPERVISED)에서는 변형 버튼을 렌더하지 않는다 */}
                      {mine && row.status === 'DRAFT' && (
                        <button type="button" className="text-rose-600 hover:underline" onClick={() => setCancelRow(row)}>
                          {t('cancel')}
                        </button>
                      )}
                      {mine && row.status === 'ISSUED' && (
                        <button type="button" className="text-emerald-600 hover:underline" onClick={() => setPaymentRow(row)}>
                          {t('confirmPayment')}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
          <span className="text-stone-500">{t('pageStatus', { total, page, pages: pageCount })}</span>
          <div className="flex gap-2">
            <ZenButton type="button" onClick={() => gotoPage(page - 1)} disabled={loading || page <= 1}>
              {t('prevPage')}
            </ZenButton>
            <ZenButton type="button" onClick={() => gotoPage(page + 1)} disabled={loading || page >= pageCount}>
              {t('nextPage')}
            </ZenButton>
          </div>
        </div>
      </ZenCard>

      {cancelRow && (
        <CancelConfirmModal
          statementId={cancelRow.id}
          open
          onClose={() => setCancelRow(null)}
          onSuccess={() => {
            setCancelRow(null);
            refresh();
          }}
        />
      )}

      {paymentRow && (
        <PaymentConfirmModal
          statementId={paymentRow.id}
          totalAmount={paymentRow.totalAmount}
          open
          onClose={() => setPaymentRow(null)}
          onSuccess={() => {
            setPaymentRow(null);
            refresh();
          }}
        />
      )}
    </div>
  );
}
