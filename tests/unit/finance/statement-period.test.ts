// TASK-B-423 (Issue #1686) — 청구서 목록 기본 기간(최근 3개월, KST 정산 연월) 값 단언.
// 수정 전에는 statement-period 모듈이 없어 FAIL한다(계약 우선 테스트).
import { describe, it, expect } from 'vitest';
import {
  kstYearMonth,
  recentYearMonthRange,
  isValidYearMonthRange,
  formatYearMonth,
  parseYearMonth,
} from '@/lib/finance/billing/statement-period';

describe('TC-423-P: 최근 3개월 기간 계산 (KST 정산 연월)', () => {
  it('2026-12-05 KST → 2026-10 ~ 2026-12', () => {
    expect(recentYearMonthRange(new Date('2026-12-05T09:00:00+09:00'), 3))
      .toEqual({ yearFrom: 2026, monthFrom: 10, yearTo: 2026, monthTo: 12 });
  });

  it('연도 경계: 2027-01-15 KST → 2026-11 ~ 2027-01', () => {
    expect(recentYearMonthRange(new Date('2027-01-15T12:00:00+09:00'), 3))
      .toEqual({ yearFrom: 2026, monthFrom: 11, yearTo: 2027, monthTo: 1 });
  });

  it('연도 경계: 2026-02-01 KST → 2025-12 ~ 2026-02', () => {
    expect(recentYearMonthRange(new Date('2026-02-01T00:00:00+09:00'), 3))
      .toEqual({ yearFrom: 2025, monthFrom: 12, yearTo: 2026, monthTo: 2 });
  });

  it('UTC 2026-12-31T16:00Z는 KST 2027-01-01 → 종료 2027-01', () => {
    expect(kstYearMonth(new Date('2026-12-31T16:00:00Z')))
      .toEqual({ year: 2027, month: 1 });
    expect(recentYearMonthRange(new Date('2026-12-31T16:00:00Z'), 3))
      .toEqual({ yearFrom: 2026, monthFrom: 11, yearTo: 2027, monthTo: 1 });
  });

  it('시작 > 종료 판정은 연·월 순서로 한다', () => {
    expect(isValidYearMonthRange({ yearFrom: 2026, monthFrom: 12, yearTo: 2026, monthTo: 10 })).toBe(false);
    expect(isValidYearMonthRange({ yearFrom: 2026, monthFrom: 10, yearTo: 2026, monthTo: 10 })).toBe(true);
    expect(isValidYearMonthRange({ yearFrom: 2026, monthFrom: 10, yearTo: 2027, monthTo: 1 })).toBe(true);
  });

  it('YYYY-MM 변환·파싱', () => {
    expect(formatYearMonth(2026, 1)).toBe('2026-01');
    expect(parseYearMonth('2026-12')).toEqual({ year: 2026, month: 12 });
    expect(parseYearMonth('2026-13')).toBeNull();
    expect(parseYearMonth('nope')).toBeNull();
  });
});
