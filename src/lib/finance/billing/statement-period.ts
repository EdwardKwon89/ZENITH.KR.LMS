// TASK-B-423 (Issue #1686) — 청구서 목록 기간(정산 연월) 계산.
// 「최근 3개월」은 정산 연월 기준이며 KST 이번 달과 앞의 두 달이다(연도 경계 포함).

export interface YearMonthRange {
  yearFrom: number;
  monthFrom: number;
  yearTo: number;
  monthTo: number;
}

/** 청구서 목록 페이지 크기 — 서버 질의 상한과 화면 표시가 같은 값을 쓴다. */
export const STATEMENT_PAGE_SIZE = 50;

/** 연월을 0부터 시작하는 단조 증가 인덱스로 바꾼다(연도 경계 계산용). */
function toIndex(year: number, month: number): number {
  return year * 12 + (month - 1);
}

function fromIndex(index: number): { year: number; month: number } {
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** KST 기준 오늘의 연·월. UTC 경계(00:00~09:00 KST)에서도 KST 달력을 쓴다. */
export function kstYearMonth(now: Date = new Date()): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const year = Number(parts.find((p) => p.type === 'year')?.value);
  const month = Number(parts.find((p) => p.type === 'month')?.value);
  return { year, month };
}

/**
 * KST 이번 달을 끝으로 하는 최근 `months`개월 범위.
 * 예: 2027-01, months=3 → { yearFrom: 2026, monthFrom: 11, yearTo: 2027, monthTo: 1 }
 */
export function recentYearMonthRange(now: Date = new Date(), months = 3): YearMonthRange {
  const { year, month } = kstYearMonth(now);
  const end = toIndex(year, month);
  const start = end - (Math.max(1, months) - 1);
  const from = fromIndex(start);
  const to = fromIndex(end);
  return { yearFrom: from.year, monthFrom: from.month, yearTo: to.year, monthTo: to.month };
}

/** 시작 연월이 종료 연월보다 늦으면 false. */
export function isValidYearMonthRange(range: YearMonthRange): boolean {
  return toIndex(range.yearFrom, range.monthFrom) <= toIndex(range.yearTo, range.monthTo);
}

/** `<input type="month">` 값(YYYY-MM)으로 변환. */
export function formatYearMonth(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/** `<input type="month">` 값(YYYY-MM)을 연·월로 파싱한다. 형식이 틀리면 null. */
export function parseYearMonth(value: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}
