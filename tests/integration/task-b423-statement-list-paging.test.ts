// TASK-B-423 (Issue #1686) — 청구서 목록 서버 조건 조회·페이지 나누기 실DB 검증.
// 판정 기준(이슈 설계 확정 4·5·6): 페이지 50건, 전체 건수, 500건 상한 없음,
// 「대상」 선택지는 현재 페이지가 아니라 볼 수 있는 전체(1,000행 제한을 넘어서 수집).
//
// 수정 전 코드는 `.limit(500)` + 페이지 없음 + 대상 선택지 1회 조회라 아래 단언이 FAIL한다:
//   · 1005건 중 21페이지(5건) 조회 불가
//   · total 이 500 으로 잘림
//   · 대상 선택지가 1,000행에서 잘려 1007개를 모두 볼 수 없음
//
// Jaison 보완(PR #1687) 이후 추가 검증:
//   · 역할(관리자·대리점·화주) × 범위(MINE/RECEIVED/SUPERVISED) 결과를 값으로 단언한다.
//     관리자의 RECEIVED는 배지 계산상 존재하지 않으므로 0건이어야 한다(수정 전 FAIL).
//   · 연도를 걸치는 기간(11월~다음 해 1월)에서 경계 안·밖 청구서의 포함·제외를 단언한다.
//   · 서버 액션이 기간 인자의 정수·범위·순서를 검증한다.
//
// 자기완결 fixture: 실행마다 새 조직(관리자·대리점·화주)을 만들고, 만든 행은 정리한다(시드 미의존).
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { randomBytes } from 'crypto';
import { createTestOrg, getServiceClient, getUserClient, psql, assertOrgIdClaim } from './helpers/db';

const mockValidateUserAction = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth/guards', () => ({ validateUserAction: mockValidateUserAction }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

import { getBillingStatements, getBillingStatementTargets } from '@/app/actions/finance/billing-statements';
import { encodeStatementTarget } from '@/lib/finance/billing/statement-target';

type Identity = Awaited<ReturnType<typeof createTestOrg>>;

const RUN = randomBytes(3).toString('hex'); // 6 hex — uuid 마지막 12자리 중 앞 6자
// 실행 간 statement_no 충돌을 줄이기 위해 기간·2번째 그룹을 RUN에서 파생한다.
const PERIOD_YEAR = 2090 + (parseInt(RUN.slice(0, 2), 16) % 10); // 2090~2099
const PERIOD_MONTH = 1 + (parseInt(RUN.slice(2, 4), 16) % 12); // 1~12
const PERIOD = `${PERIOD_YEAR}${String(PERIOD_MONTH).padStart(2, '0')}`;
const GROUP2 = String(parseInt(RUN.slice(4, 6), 16) % 100).padStart(2, '0');
const OLD_YEAR = 2080;
const OLD_MONTH = 1;

// 범위(scope) 검증용 — 다른 단언과 겹치지 않도록 먼 연도로 분리한다.
const SCOPE_YEAR = 2050 + (parseInt(RUN.slice(4, 6), 16) % 10); // 2050~2059
const SCOPE_GROUP = String(10 + (parseInt(RUN.slice(0, 2), 16) % 90)); // 10~99
// 연도 경계 검증용 — 11월·12월(해당 연도), 1월·2월(다음 연도).
const BOUNDARY_YEAR = 2040 + (parseInt(RUN.slice(2, 4), 16) % 10); // 2040~2049
const ym = (year: number, month: number) => `${year}${String(month).padStart(2, '0')}`;

const pad6 = (n: number) => String(n).padStart(6, '0');
const pad4 = (n: number) => String(n).padStart(4, '0');
const uuid = (n: number) => `42300000-0000-4000-8000-${RUN}${pad6(n)}`;
const stmtNo = (n: number) => `ST-${PERIOD}-${GROUP2}-${pad4(n)}`;
const oldStmtNo = (n: number) => `ST-${OLD_YEAR}${String(OLD_MONTH).padStart(2, '0')}-${GROUP2}-${pad4(n)}`;
/** 범위·경계 fixture 전용 번호 — RUN에서 파생한 연도·그룹을 쓴다. */
const fixtureNo = (year: number, month: number, n: number) => `ST-${ym(year, month)}-${SCOPE_GROUP}-${pad4(n)}`;
const bigName = (n: number) =>
  `${n <= 1000 ? 'A' : 'Z'} Target 423-${RUN}-${pad4(n)}`;
const OLD_NAME_1 = `A Target 423-${RUN}-9001`;
const OLD_NAME_2 = `A Target 423-${RUN}-9002`;

const TOTAL_BIG = 1005; // 1..1000 DRAFT, 1001..1005 ISSUED
const TOTAL_ALL = TOTAL_BIG + 2;

let admin: Identity;
let agency: Identity;
let shipper: Identity;

async function loginAs(identity: Identity) {
  const client = await getUserClient(identity.jwt);
  mockValidateUserAction.mockResolvedValue({
    user: { id: identity.userId },
    profile: { id: identity.userId, role: identity.role, org_id: identity.orgId },
    supabase: client,
  });
}

/** 관리자(ADMIN)·플랫폼 조직이 발행한 자기 청구서만 보이도록 org를 고정한다. */
const MINE = { scope: 'MINE' as const };

beforeAll(async () => {
  getServiceClient();
  admin = await createTestOrg({
    prefix: `b423_admin_${RUN}`,
    role: 'ADMIN',
    orgType: 'PLATFORM',
  });
  agency = await createTestOrg({
    prefix: `b423_agency_${RUN}`,
    role: 'AGENCY',
    orgType: 'AGENCY',
  });
  shipper = await createTestOrg({
    prefix: `b423_shipper_${RUN}`,
    role: 'SHIPPER',
    orgType: 'SHIPPER',
  });
  await assertOrgIdClaim(admin.jwt, admin.orgId);
  await assertOrgIdClaim(agency.jwt, agency.orgId);
  await assertOrgIdClaim(shipper.jwt, shipper.orgId);

  // 1005건 — created_at 동일(보조 정렬 키 id 검증), 일부는 ISSUED(상태 조건 검증)
  psql(`
    INSERT INTO public.zen_billing_statements
      (id, statement_no, issuer_org_id, billed_party_type, billed_org_id, billed_name, tier,
       period_year, period_month, round_no, total_amount, status, issued_at, created_at)
    SELECT
      ('42300000-0000-4000-8000-' || '${RUN}' || lpad(g::text, 6, '0'))::uuid,
      'ST-${PERIOD}-${GROUP2}-' || lpad(g::text, 4, '0'),
      '${admin.orgId}',
      'ADHOC', NULL,
      CASE WHEN g <= 1000 THEN 'A Target 423-${RUN}-' ELSE 'Z Target 423-${RUN}-' END || lpad(g::text, 4, '0'),
      'ADMIN_TO_SHIPPER',
      ${PERIOD_YEAR}, ${PERIOD_MONTH}, g, 1000,
      CASE WHEN g <= 1000 THEN 'DRAFT' ELSE 'ISSUED' END,
      CASE WHEN g <= 1000 THEN NULL ELSE now() END,
      timestamptz '2091-01-01 00:00:00+09'
    FROM generate_series(1, ${TOTAL_BIG}) AS g;
  `);
  // 전 기간 조회·대상 선택지(현재 페이지 밖) 검증용 2건 — 더 오래된 기간·생성시각
  psql(`
    INSERT INTO public.zen_billing_statements
      (id, statement_no, issuer_org_id, billed_party_type, billed_org_id, billed_name, tier,
       period_year, period_month, round_no, total_amount, status, created_at)
    VALUES
      ('${uuid(9001)}', '${oldStmtNo(9001)}', '${admin.orgId}', 'ADHOC', NULL,
       '${OLD_NAME_1}', 'ADMIN_TO_SHIPPER', ${OLD_YEAR}, ${OLD_MONTH}, 1, 1000, 'DRAFT',
       timestamptz '2080-01-01 00:00:00+09'),
      ('${uuid(9002)}', '${oldStmtNo(9002)}', '${admin.orgId}', 'ADHOC', NULL,
       '${OLD_NAME_2}', 'ADMIN_TO_SHIPPER', ${OLD_YEAR}, ${OLD_MONTH}, 2, 1000, 'DRAFT',
       timestamptz '2080-01-01 00:00:00+09');
  `);

  // 범위(scope) fixture — 역할 × 범위를 값으로 단언하기 위한 3건(기간 분리).
  //   ① 관리자 발행 → 대리점 청구 : 관리자 MINE / 대리점 RECEIVED
  //   ② 대리점 발행 → 화주 청구   : 대리점 MINE / 관리자 SUPERVISED / 화주 RECEIVED
  //   ③ 관리자 발행 → 화주 청구   : 관리자 MINE / 화주 RECEIVED
  psql(`
    INSERT INTO public.zen_billing_statements
      (id, statement_no, issuer_org_id, billed_party_type, billed_org_id, billed_name, tier,
       period_year, period_month, round_no, total_amount, status, issued_at)
    VALUES
      ('${uuid(9101)}', '${fixtureNo(SCOPE_YEAR, 3, 9101)}', '${admin.orgId}', 'ORG', '${agency.orgId}',
       '${agency.prefix}', 'ADMIN_TO_AGENCY', ${SCOPE_YEAR}, 3, 1, 1000, 'ISSUED', now()),
      ('${uuid(9102)}', '${fixtureNo(SCOPE_YEAR, 4, 9102)}', '${agency.orgId}', 'ORG', '${shipper.orgId}',
       '${shipper.prefix}', 'AGENCY_TO_SHIPPER', ${SCOPE_YEAR}, 4, 1, 1000, 'ISSUED', now()),
      ('${uuid(9103)}', '${fixtureNo(SCOPE_YEAR, 5, 9103)}', '${admin.orgId}', 'ORG', '${shipper.orgId}',
       '${shipper.prefix}', 'ADMIN_TO_SHIPPER', ${SCOPE_YEAR}, 5, 1, 1000, 'ISSUED', now());
  `);

  // 연도 경계 fixture — 2040년대 10·11·12월 + 다음 해 1·2월(모두 관리자 발행 DRAFT).
  psql(`
    INSERT INTO public.zen_billing_statements
      (id, statement_no, issuer_org_id, billed_party_type, billed_org_id, billed_name, tier,
       period_year, period_month, round_no, total_amount, status)
    VALUES
      ('${uuid(9201)}', '${fixtureNo(BOUNDARY_YEAR, 10, 9201)}', '${admin.orgId}', 'ADHOC', NULL,
       'Boundary ${RUN}-10', 'ADMIN_TO_SHIPPER', ${BOUNDARY_YEAR}, 10, 1, 1000, 'DRAFT'),
      ('${uuid(9202)}', '${fixtureNo(BOUNDARY_YEAR, 11, 9202)}', '${admin.orgId}', 'ADHOC', NULL,
       'Boundary ${RUN}-11', 'ADMIN_TO_SHIPPER', ${BOUNDARY_YEAR}, 11, 1, 1000, 'DRAFT'),
      ('${uuid(9203)}', '${fixtureNo(BOUNDARY_YEAR, 12, 9203)}', '${admin.orgId}', 'ADHOC', NULL,
       'Boundary ${RUN}-12', 'ADMIN_TO_SHIPPER', ${BOUNDARY_YEAR}, 12, 1, 1000, 'DRAFT'),
      ('${uuid(9204)}', '${fixtureNo(BOUNDARY_YEAR + 1, 1, 9204)}', '${admin.orgId}', 'ADHOC', NULL,
       'Boundary ${RUN}-01', 'ADMIN_TO_SHIPPER', ${BOUNDARY_YEAR + 1}, 1, 1, 1000, 'DRAFT'),
      ('${uuid(9205)}', '${fixtureNo(BOUNDARY_YEAR + 1, 2, 9205)}', '${admin.orgId}', 'ADHOC', NULL,
       'Boundary ${RUN}-02', 'ADMIN_TO_SHIPPER', ${BOUNDARY_YEAR + 1}, 2, 1, 1000, 'DRAFT');
  `);

  const cnt = psql(`SELECT COUNT(*) FROM public.zen_billing_statements WHERE issuer_org_id = '${admin.orgId}';`);
  if (cnt !== String(TOTAL_ALL + 2 + 5)) {
    throw new Error(`[B423 setup] statement insert failed: cnt=${cnt}, expected=${TOTAL_ALL + 2 + 5}`);
  }

  // 정리: ISSUED 삭제는 상태 트리거가 막는다. DISABLE/DELETE/ENABLE을 한 트랜잭션으로 묶어
  // 실패해도(ON_ERROR_STOP) 트리거가 비활성인 채 남지 않게 한다(다른 데이터 무영향).
  admin.addCleanup(() => {
    psql(`
      \\set ON_ERROR_STOP on
      BEGIN;
      ALTER TABLE public.zen_billing_statements DISABLE TRIGGER trg_billing_statement_before_delete;
      DELETE FROM public.zen_billing_statements
       WHERE issuer_org_id IN ('${admin.orgId}', '${agency.orgId}', '${shipper.orgId}')
          OR billed_org_id IN ('${admin.orgId}', '${agency.orgId}', '${shipper.orgId}');
      ALTER TABLE public.zen_billing_statements ENABLE TRIGGER trg_billing_statement_before_delete;
      COMMIT;
    `);
  });
});

afterAll(async () => {
  // statements를 먼저 지운 뒤(admin cleanup) 조직을 정리한다 — FK 역참조 순서.
  if (admin) await admin.cleanup();
  if (agency) await agency.cleanup();
  if (shipper) await shipper.cleanup();
});

describe('TC-423-S: 서버 조건 조회·페이지 나누기 (실DB)', () => {
  it('기간 조건의 전체 건수는 1005건이고 1페이지는 50건이다 (500건 상한 없음)', async () => {
    await loginAs(admin);
    const r = await getBillingStatements({
      ...MINE, yearFrom: PERIOD_YEAR, monthFrom: PERIOD_MONTH,
      yearTo: PERIOD_YEAR, monthTo: PERIOD_MONTH, page: 1,
    });
    expect(r.success).toBe(true);
    expect(r.total).toBe(TOTAL_BIG);
    expect(r.pageSize).toBe(50);
    expect(r.statements).toHaveLength(50);
  });

  it('21페이지는 마지막 5건이며 id 보조 정렬로 가장 오래된 항목이 마지막이다', async () => {
    await loginAs(admin);
    const r = await getBillingStatements({
      ...MINE, yearFrom: PERIOD_YEAR, monthFrom: PERIOD_MONTH,
      yearTo: PERIOD_YEAR, monthTo: PERIOD_MONTH, page: 21,
    });
    expect(r.success).toBe(true);
    expect(r.statements).toHaveLength(5);
    // created_at이 모두 같으므로 id DESC — n=5,4,3,2,1 순
    expect(r.statements!.map((s) => s.statementNo)).toEqual([5, 4, 3, 2, 1].map(stmtNo));
  });

  it('같은 조건의 같은 페이지를 다시 조회하면 순서가 흔들리지 않는다', async () => {
    await loginAs(admin);
    const filter = {
      ...MINE, yearFrom: PERIOD_YEAR, monthFrom: PERIOD_MONTH,
      yearTo: PERIOD_YEAR, monthTo: PERIOD_MONTH, page: 2,
    };
    const first = await getBillingStatements(filter);
    const second = await getBillingStatements(filter);
    expect(second.statements!.map((s) => s.id)).toEqual(first.statements!.map((s) => s.id));
    // 1페이지와 2페이지는 겹치지 않는다.
    const p1 = await getBillingStatements({ ...filter, page: 1 });
    const overlap = p1.statements!.filter((s) => second.statements!.some((t) => t.id === s.id));
    expect(overlap).toHaveLength(0);
  });

  it('상태 조건은 서버에서 적용된다 (DRAFT 1000 / ISSUED 5)', async () => {
    await loginAs(admin);
    const base = {
      ...MINE, yearFrom: PERIOD_YEAR, monthFrom: PERIOD_MONTH,
      yearTo: PERIOD_YEAR, monthTo: PERIOD_MONTH, page: 1,
    };
    const draft = await getBillingStatements({ ...base, status: 'DRAFT' });
    const issued = await getBillingStatements({ ...base, status: 'ISSUED' });
    expect(draft.total).toBe(1000);
    expect(issued.total).toBe(5);
    expect(issued.statements!.every((s) => s.status === 'ISSUED')).toBe(true);
  });

  it('대상 조건은 ORG/ADHOC 구분 없이 정확히 그 대상만 조회한다', async () => {
    await loginAs(admin);
    const r = await getBillingStatements({
      ...MINE,
      yearFrom: PERIOD_YEAR, monthFrom: PERIOD_MONTH,
      yearTo: PERIOD_YEAR, monthTo: PERIOD_MONTH,
      target: encodeStatementTarget(null, bigName(7)),
      page: 1,
    });
    expect(r.total).toBe(1);
    expect(r.statements![0].statementNo).toBe(stmtNo(7));
    expect(r.statements![0].billedName).toBe(bigName(7));
  });

  it('전 기간(시작~종료) 조회가 가능하고 최신 생성분이 먼저 온다', async () => {
    await loginAs(admin);
    const r = await getBillingStatements({
      ...MINE,
      yearFrom: OLD_YEAR, monthFrom: OLD_MONTH,
      yearTo: PERIOD_YEAR, monthTo: PERIOD_MONTH, page: 1,
    });
    expect(r.total).toBe(TOTAL_ALL);
    expect(r.statements).toHaveLength(50);
    // 2091년 생성분(최신)이 2080년 생성분보다 먼저 — 1페이지는 모두 2091년 생성분이다.
    expect(r.statements!.every((s) => s.createdAt.startsWith('2090-12-31'))).toBe(true);
  });

  it('「대상」 선택지는 현재 페이지가 아니라 볼 수 있는 전체에서 만들고 1,000행에서 자르지 않는다', async () => {
    await loginAs(admin);
    const r = await getBillingStatementTargets();
    expect(r.success).toBe(true);
    const mine = (r.targets ?? []).filter((t) => t.label.includes(`423-${RUN}-`));
    // 1005 + 이전 기간 2건 = 1007개 고유 대상. 1회 1,000행 조회로는 도달할 수 없다.
    expect(mine).toHaveLength(TOTAL_ALL);
    expect(mine.map((t) => t.label)).toContain(OLD_NAME_1); // 현재 페이지 밖 대상 포함
    const z = mine.find((t) => t.label === bigName(1005));
    expect(z?.value).toBe(encodeStatementTarget(null, bigName(1005)));
  });
});

describe('TC-423-R: 역할 × 범위(scope) 조건과 배지 일치 (실DB)', () => {
  it('관리자 「내 청구」는 자기 조직이 발행한 청구서만 나온다', async () => {
    await loginAs(admin);
    const r = await getBillingStatements({
      billedOrgId: agency.orgId,
      scope: 'MINE',
      yearFrom: SCOPE_YEAR, monthFrom: 3, yearTo: SCOPE_YEAR, monthTo: 3, page: 1,
    });
    expect(r.success).toBe(true);
    expect(r.total).toBe(1);
    expect(r.statements!.map((s) => s.statementNo)).toEqual([fixtureNo(SCOPE_YEAR, 3, 9101)]);
    expect(r.statements![0].scope).toBe('MINE');
  });

  it('관리자 「감독 조회」는 대리점 발행분만 나오고 배지도 SUPERVISED다', async () => {
    await loginAs(admin);
    const r = await getBillingStatements({
      billedOrgId: shipper.orgId,
      scope: 'SUPERVISED',
      yearFrom: SCOPE_YEAR, monthFrom: 4, yearTo: SCOPE_YEAR, monthTo: 4, page: 1,
    });
    expect(r.success).toBe(true);
    expect(r.total).toBe(1);
    expect(r.statements!.map((s) => s.statementNo)).toEqual([fixtureNo(SCOPE_YEAR, 4, 9102)]);
    expect(r.statements![0].scope).toBe('SUPERVISED');
  });

  it('관리자 「나에게 청구된」은 배지 계산상 존재하지 않으므로 0건이다 (수정 전 FAIL)', async () => {
    await loginAs(admin);
    const r = await getBillingStatements({
      billedOrgId: shipper.orgId,
      scope: 'RECEIVED',
      yearFrom: SCOPE_YEAR, monthFrom: 3, yearTo: SCOPE_YEAR, monthTo: 5, page: 1,
    });
    // 수정 전에는 RECEIVED도 SUPERVISED와 같은 "발행 org 불일치" 질의라
    // 대리점 발행분(9102)이 1건 나왔다.
    expect(r.success).toBe(true);
    expect(r.total).toBe(0);
    expect(r.statements).toEqual([]);
  });

  it('대리점 「내 청구」/「나에게 청구된」/「감독 조회」가 역할에 맞게 나뉜다', async () => {
    await loginAs(agency);

    const mine = await getBillingStatements({
      billedOrgId: shipper.orgId,
      scope: 'MINE',
      yearFrom: SCOPE_YEAR, monthFrom: 4, yearTo: SCOPE_YEAR, monthTo: 4, page: 1,
    });
    expect(mine.total).toBe(1);
    expect(mine.statements!.map((s) => s.statementNo)).toEqual([fixtureNo(SCOPE_YEAR, 4, 9102)]);
    expect(mine.statements![0].scope).toBe('MINE');

    const received = await getBillingStatements({
      billedOrgId: agency.orgId,
      scope: 'RECEIVED',
      yearFrom: SCOPE_YEAR, monthFrom: 3, yearTo: SCOPE_YEAR, monthTo: 3, page: 1,
    });
    expect(received.total).toBe(1);
    expect(received.statements!.map((s) => s.statementNo)).toEqual([fixtureNo(SCOPE_YEAR, 3, 9101)]);
    expect(received.statements![0].scope).toBe('RECEIVED');

    const supervised = await getBillingStatements({
      scope: 'SUPERVISED',
      yearFrom: SCOPE_YEAR, monthFrom: 3, yearTo: SCOPE_YEAR, monthTo: 5, page: 1,
    });
    expect(supervised.total).toBe(0);
    expect(supervised.statements).toEqual([]);
  });

  it('화주 「나에게 청구된」은 자기 조직이 청구받은 발행분만 나오고 「내 청구」는 0건이다', async () => {
    await loginAs(shipper);

    const received = await getBillingStatements({
      billedOrgId: shipper.orgId,
      scope: 'RECEIVED',
      yearFrom: SCOPE_YEAR, monthFrom: 4, yearTo: SCOPE_YEAR, monthTo: 5, page: 1,
    });
    expect(received.total).toBe(2);
    expect(received.statements!.map((s) => s.statementNo).sort()).toEqual(
      [fixtureNo(SCOPE_YEAR, 4, 9102), fixtureNo(SCOPE_YEAR, 5, 9103)].sort(),
    );
    expect(received.statements!.every((s) => s.scope === 'RECEIVED')).toBe(true);

    const mine = await getBillingStatements({
      billedOrgId: shipper.orgId,
      scope: 'MINE',
      yearFrom: SCOPE_YEAR, monthFrom: 4, yearTo: SCOPE_YEAR, monthTo: 5, page: 1,
    });
    expect(mine.total).toBe(0);
    expect(mine.statements).toEqual([]);
  });
});

describe('TC-423-B: 연도를 걸치는 기간 경계 (실DB)', () => {
  it('11월~다음 해 1월은 경계 안 3건만 포함하고 10월·2월은 제외한다', async () => {
    await loginAs(admin);
    const r = await getBillingStatements({
      ...MINE,
      yearFrom: BOUNDARY_YEAR, monthFrom: 11,
      yearTo: BOUNDARY_YEAR + 1, monthTo: 1, page: 1,
    });
    expect(r.success).toBe(true);
    expect(r.total).toBe(3);
    expect(r.statements!.map((s) => s.statementNo).sort()).toEqual(
      [
        fixtureNo(BOUNDARY_YEAR, 11, 9202),
        fixtureNo(BOUNDARY_YEAR, 12, 9203),
        fixtureNo(BOUNDARY_YEAR + 1, 1, 9204),
      ].sort(),
    );
    expect(r.statements!.map((s) => s.statementNo)).not.toContain(fixtureNo(BOUNDARY_YEAR, 10, 9201));
    expect(r.statements!.map((s) => s.statementNo)).not.toContain(fixtureNo(BOUNDARY_YEAR + 1, 2, 9205));
  });

  it('12월~다음 해 2월도 경계 안 3건만 포함하고 10월·11월은 제외한다', async () => {
    await loginAs(admin);
    const r = await getBillingStatements({
      ...MINE,
      yearFrom: BOUNDARY_YEAR, monthFrom: 12,
      yearTo: BOUNDARY_YEAR + 1, monthTo: 2, page: 1,
    });
    expect(r.success).toBe(true);
    expect(r.total).toBe(3);
    expect(r.statements!.map((s) => s.statementNo).sort()).toEqual(
      [
        fixtureNo(BOUNDARY_YEAR, 12, 9203),
        fixtureNo(BOUNDARY_YEAR + 1, 1, 9204),
        fixtureNo(BOUNDARY_YEAR + 1, 2, 9205),
      ].sort(),
    );
  });
});

describe('TC-423-V: 서버 기간 인자 검증 (질의 문자열 주입 방지)', () => {
  const base = { ...MINE, page: 1 } as const;

  it('시작 > 종료는 서버에서 거부한다', async () => {
    await loginAs(admin);
    const r = await getBillingStatements({
      ...base,
      yearFrom: 2026, monthFrom: 12, yearTo: 2026, monthTo: 1,
    });
    expect(r.success).toBe(false);
    expect(r.error).toContain('INVALID_PERIOD');
    expect(r.statements).toBeUndefined();
  });

  it('정수가 아니거나 범위를 벗어난 연·월은 거부한다', async () => {
    await loginAs(admin);
    const invalidFilters = [
      { yearFrom: 1999, monthFrom: 1, yearTo: 2026, monthTo: 12 },
      { yearFrom: 2026, monthFrom: 0, yearTo: 2026, monthTo: 12 },
      { yearFrom: 2026, monthFrom: 1, yearTo: 2026, monthTo: 13 },
      { yearFrom: 2026, monthFrom: 1, yearTo: 2101, monthTo: 12 },
      { yearFrom: '2026', monthFrom: 1, yearTo: 2026, monthTo: 12 },
      { yearFrom: 2026.5, monthFrom: 1, yearTo: 2026, monthTo: 12 },
      { year: 2026.5, month: 1 },
      { year: 2026, month: 13 },
    ] as unknown as Array<NonNullable<Parameters<typeof getBillingStatements>[0]>>;

    for (const filter of invalidFilters) {
      const r = await getBillingStatements({ ...base, ...filter });
      expect(r.success, JSON.stringify(filter)).toBe(false);
      expect(r.error, JSON.stringify(filter)).toContain('INVALID_PERIOD');
    }
  });

  it('범위 안의 정상 값은 통과한다', async () => {
    await loginAs(admin);
    const r = await getBillingStatements({
      ...base,
      yearFrom: 2026, monthFrom: 1, yearTo: 2026, monthTo: 1,
    });
    expect(r.success).toBe(true);
    expect(r.total).toBe(0);
  });
});
