// TASK-B-417 (Issue #1657) — CORPORATE 청구서 조회 범위 실DB 검증 (설계 §6 #4)
// 원칙: 각 세션(authenticated JWT)로 검증 — helpers/db.ts 공용 헬퍼. 문자열 toContain 단독
// 단언 금지 → 실제 응답 결과로 단언. 자기 조직 ISSUED·CLOSED만 포함, DRAFT·타 조직 미포함.
// 타 조직 상세는 기존 화주 화면과 **동일한 응답 형태**(비노출)로 맞춘다는 전제(§6 #4).
// 실행마다 랜덤 suffix — 이전 잔여 email(stm/users_email_partial_key)과 충돌하지 않는다.
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { randomBytes } from 'crypto';
import {
  createTestOrg,
  getServiceClient,
  getUserClient,
  psql,
  assertOrgIdClaim,
} from './helpers/db';

const mockValidateUserAction = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth/guards', () => ({ validateUserAction: mockValidateUserAction }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));

import { getBillingStatements, getBillingStatementDetail } from '@/app/actions/finance/billing-statements';

type Identity = Awaited<ReturnType<typeof createTestOrg>>;

const RUN = randomBytes(3).toString('hex');
const uid = (n: number) => `41700000-0000-4000-8000-${RUN}${String(n).padStart(6, '0')}`;
// CHECK 제약: ^ST-[0-9]{6}-[0-9]{2}-[0-9]{4}$ — RUN에서 숫자 4자리를 뽑는다
const SEQ = String(parseInt(RUN.slice(0, 4), 16) % 9000 + 1000); // 1000~9999
const stmtNo = (n: number) => `ST-202612-01-${String(Number(SEQ) + n).padStart(4, '0')}`;
const orderNo = (n: number) => `ZEN-417-${RUN}${String(n).padStart(2, '0')}`;

const STMT_SELF_ID = uid(0x101);
const STMT_CLOSED_ID = uid(0x102);
const STMT_DRAFT_ID = uid(0x103);
const STMT_OTHER_ID = uid(0x104);

let corp: Identity;
let otherCorp: Identity;
let supabase: ReturnType<typeof getServiceClient>;

async function loginAs(identity: Identity) {
  const client = await getUserClient(identity.jwt);
  mockValidateUserAction.mockResolvedValue({
    user: { id: identity.userId },
    profile: { id: identity.userId, role: identity.role, org_id: identity.orgId },
    supabase: client,
  });
}

beforeAll(async () => {
  supabase = getServiceClient();
  // 이전 실행 잔여 정리 (CHECK·UNIQUE 충돌 방지) — 상태 트리거는 삭제 중에만 비활성
  psql(`ALTER TABLE public.zen_billing_statements DISABLE TRIGGER trg_billing_statement_before_delete;`);
  psql(`DELETE FROM public.zen_billing_statement_items WHERE statement_id IN (SELECT id FROM zen_billing_statements WHERE statement_no LIKE 'ST-202612-01-%');`);
  psql(`DELETE FROM public.zen_billing_statements WHERE statement_no LIKE 'ST-202612-01-%';`);
  psql(`ALTER TABLE public.zen_billing_statements ENABLE TRIGGER trg_billing_statement_before_delete;`);
  corp = await createTestOrg({ prefix: `b417_corp_${RUN}`, role: 'CORPORATE', orgType: 'SHIPPER' });
  otherCorp = await createTestOrg({ prefix: `b417_other_${RUN}`, role: 'CORPORATE', orgType: 'SHIPPER' });
  await assertOrgIdClaim(corp.jwt, corp.orgId);

  // zen_orders insert 제거 — 이 테스트는 청구서만 검증하며 cargo_details NOT NULL 등 미사용
  // issuer_org_id를 자기 org로 두면 bill_stmt_select_issuer 정책이 발동해 DRAFT까지 보인다 —
  // 실제 청구서는 플랫폼/대리점이 발행하므로 PLATFORM org을 발행자로 지정한다(현실 반영).
  const issuerOrg = psql(`SELECT id::text FROM zen_organizations WHERE type = 'PLATFORM' ORDER BY created_at LIMIT 1;`);
  const stmtSql = `
    INSERT INTO public.zen_billing_statements
      (id, statement_no, issuer_org_id, billed_party_type, billed_org_id, billed_name, tier, status, issued_at, paid_amount, round_no, period_year, period_month, created_at)
    VALUES
      ('${STMT_SELF_ID}',   '${stmtNo(1)}', '${issuerOrg}', 'ORG', '${corp.orgId}',     'B417 Self',   'AGENCY_TO_SHIPPER', 'ISSUED', now(), null, 1, 2026, 12, now()),
      ('${STMT_CLOSED_ID}', '${stmtNo(2)}', '${issuerOrg}', 'ORG', '${corp.orgId}',     'B417 Closed', 'AGENCY_TO_SHIPPER', 'CLOSED', now(), 0, 2, 2026, 12, now()),
      ('${STMT_DRAFT_ID}',  '${stmtNo(3)}', '${issuerOrg}', 'ORG', '${corp.orgId}',     'B417 Draft',  'AGENCY_TO_SHIPPER', 'DRAFT',  null, null, 3, 2026, 12, now()),
      ('${STMT_OTHER_ID}',  '${stmtNo(4)}', '${issuerOrg}', 'ORG', '${otherCorp.orgId}','B417 Other',  'AGENCY_TO_SHIPPER', 'ISSUED', now(), null, 1, 2026, 12, now())
    ON CONFLICT (id) DO NOTHING;
  `;
  psql(stmtSql);
  // 디버그: insert 실패를 삼키지 않도록 건수 assert (psql helper는 ON_ERROR_STOP 없음)
  const cnt = psql(`SELECT COUNT(*) FROM zen_billing_statements WHERE id IN ('${STMT_SELF_ID}','${STMT_CLOSED_ID}','${STMT_DRAFT_ID}','${STMT_OTHER_ID}');`);
  if (cnt !== '4') throw new Error(`[B417 setup] statement insert failed: cnt=${cnt}`);
});

afterAll(async () => {
  // ISSUED/CLOSED 삭제는 상태 트리거가 막는다 — 정리 중에만 비활성화(billing_statement_before_delete)
  psql(`ALTER TABLE public.zen_billing_statements DISABLE TRIGGER trg_billing_statement_before_delete;`);
  psql(`DELETE FROM public.zen_billing_statement_items WHERE statement_id IN ('${STMT_SELF_ID}','${STMT_CLOSED_ID}','${STMT_DRAFT_ID}','${STMT_OTHER_ID}');`);
  psql(`DELETE FROM public.zen_billing_statements WHERE id IN ('${STMT_SELF_ID}','${STMT_CLOSED_ID}','${STMT_DRAFT_ID}','${STMT_OTHER_ID}');`);
  psql(`ALTER TABLE public.zen_billing_statements ENABLE TRIGGER trg_billing_statement_before_delete;`);
  psql(`DELETE FROM public.zen_profiles WHERE id IN ('${corp.userId}','${otherCorp.userId}');`);
  psql(`DELETE FROM auth.users WHERE id IN ('${corp.userId}','${otherCorp.userId}');`);
  psql(`DELETE FROM public.zen_organizations WHERE id IN ('${corp.orgId}','${otherCorp.orgId}');`);
});

describe('TC-417-4: CORPORATE 청구서 조회 범위 (실DB · 설계 §6 #4)', () => {
  it('자기 조직 ISSUED·CLOSED는 목록에 포함된다', async () => {
    await loginAs(corp);
    const r = await getBillingStatements({ page: 1, pageSize: 100 } as any);
    expect(r.success).toBe(true);
    const nos = (r.statements ?? []).map((x: any) => x.statementNo);
    expect(nos).toContain(stmtNo(1)); // ISSUED
    expect(nos).toContain(stmtNo(2)); // CLOSED
  });

  it('자기 조직 DRAFT는 목록에 포함되지 않는다 (초안 비노출)', async () => {
    await loginAs(corp);
    const r = await getBillingStatements({ page: 1, pageSize: 100 } as any);
    const nos = (r.statements ?? []).map((x: any) => x.statementNo);
    expect(nos).not.toContain(stmtNo(3));
  });

  it('타 조직 청구서는 목록에 포함되지 않는다', async () => {
    await loginAs(corp);
    const r = await getBillingStatements({ page: 1, pageSize: 100 } as any);
    const nos = (r.statements ?? []).map((x: any) => x.statementNo);
    expect(nos).not.toContain(stmtNo(4));
  });

  it('타 조직 상세는 기존 화주 화면과 동일한 응답 형태로 비노출된다 (§6 #4 전제)', async () => {
    await loginAs(corp);
    const r = await getBillingStatementDetail(STMT_OTHER_ID);
    // RLS 미조회 행 → "미존재와 동일 응답"(존재 비노출) — success=false 또는 데이터 부재
    const visible = !!(r && r.success && (r.detail?.statementNo ?? (r as any).statementNo));
    expect(visible).toBe(false);
  });

  it('자기 조직 상세는 정상 조회된다', async () => {
    await loginAs(corp);
    const r = await getBillingStatementDetail(STMT_SELF_ID);
    expect(r.success).toBe(true);
    expect(JSON.stringify(r)).toContain(stmtNo(1));
  });
});
