// TASK-B-423 (Issue #1686) — 「대상」 선택지 값 인코딩/파싱 값 단언.
import { describe, it, expect } from 'vitest';
import {
  encodeStatementTarget,
  parseStatementTarget,
} from '@/lib/finance/billing/statement-target';

describe('TC-423-T: 「대상」 선택지 값', () => {
  it('ORG는 billed_org_id, ADHOC은 billed_name으로 인코딩한다', () => {
    expect(encodeStatementTarget('11111111-1111-4111-8111-111111111111', null))
      .toBe('ORG:11111111-1111-4111-8111-111111111111');
    expect(encodeStatementTarget(null, 'Z Target 423-abc-0001'))
      .toBe('ADHOC:Z Target 423-abc-0001');
    expect(encodeStatementTarget(null, null)).toBe('');
  });

  it('인코딩 값을 종류와 값으로 되돌린다', () => {
    expect(parseStatementTarget('ORG:abc')).toEqual({ type: 'ORG', value: 'abc' });
    expect(parseStatementTarget('ADHOC:이름, (주)')).toEqual({ type: 'ADHOC', value: '이름, (주)' });
  });

  it('형식이 아니거나 값이 비면 null', () => {
    expect(parseStatementTarget('abc')).toBeNull();
    expect(parseStatementTarget('ORG:')).toBeNull();
    expect(parseStatementTarget('ADHOC:')).toBeNull();
    expect(parseStatementTarget(null)).toBeNull();
  });
});
