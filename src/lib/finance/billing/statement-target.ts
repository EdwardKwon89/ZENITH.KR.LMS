// TASK-B-423 (Issue #1686) — 「대상」 선택지 값 인코딩.
// 목록 행의 billedOrgId(ORG)와 billedName(ADHOC)은 서로 다른 컬럼이므로,
// 하나의 선택지 값으로 왕복하려면 종류를 접두어로 구분해야 한다.
// 서버는 이 값을 파싱해 billed_org_id / billed_name 조건으로 바꾼다.

export type StatementTargetType = 'ORG' | 'ADHOC';

export interface ParsedStatementTarget {
  type: StatementTargetType;
  value: string;
}

const ORG_PREFIX = 'ORG:';
const ADHOC_PREFIX = 'ADHOC:';

/** 목록 행의 대상 컬럼을 선택지 값으로 만든다. 둘 다 없으면 빈 문자열. */
export function encodeStatementTarget(
  billedOrgId: string | null | undefined,
  billedName: string | null | undefined,
): string {
  if (billedOrgId) return `${ORG_PREFIX}${billedOrgId}`;
  if (billedName) return `${ADHOC_PREFIX}${billedName}`;
  return '';
}

/** 선택지 값을 종류·값으로 되돌린다. 형식이 아니면 null. */
export function parseStatementTarget(value: string | null | undefined): ParsedStatementTarget | null {
  if (!value) return null;
  if (value.startsWith(ORG_PREFIX)) {
    const rest = value.slice(ORG_PREFIX.length);
    return rest ? { type: 'ORG', value: rest } : null;
  }
  if (value.startsWith(ADHOC_PREFIX)) {
    const rest = value.slice(ADHOC_PREFIX.length);
    return rest ? { type: 'ADHOC', value: rest } : null;
  }
  return null;
}
