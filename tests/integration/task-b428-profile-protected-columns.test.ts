// TASK-B-428 (Issue #1700, 설계 확정 v3 + Jaison 확정 4건) — 보호 항목 변경 차단 장치 실DB 값 단언.
//   목표 상태: 「보호 항목은 일반 세션에서 값이 바뀌지 않는다」
//   · 같은 테스트가 마이그레이션 전후 상태를 모두 검증한다(상세는 비공개 — R-21 §2)
//   · 관리자(ADMIN·ZENITH_SUPER_ADMIN) 한정 통과 · MANAGER·SUB_ADMIN은 전후 동일
//   · anon 제외(조건 1) · user_metadata 조건(5) · RPC 무회귀 · 탈퇴·가입 트리거 무회귀
// 자기완결 fixture: 실행마다 행을 만들고 만든 행은 정리한다(시드 미의존, 가상 값).
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { randomBytes, randomUUID } from 'crypto';
import { createClient } from '@supabase/supabase-js';
import {
  createTestOrg, getServiceClient, getUserClient, makeJwt,
  getSupabaseUrl, psql,
} from './helpers/db';

const mockValidateUserAction = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth/guards', () => ({
  validateUserAction: mockValidateUserAction,
  validateAdminAction: vi.fn(),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async () => (key: string) => key),
  getLocale: vi.fn(async () => 'ko'),
}));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/i18n/action-error', () => ({
  trError: vi.fn(async (key: string) => `ERR:${key}`),
}));

import { updateMyProfile, withdrawUser } from '@/app/actions/admin/member';

type Identity = Awaited<ReturnType<typeof createTestOrg>>;

const RUN = randomBytes(3).toString('hex');
const SERVICE_ROLES = ['ADMIN', 'ZENITH_SUPER_ADMIN'] as const;
// 판정 기준 1의 7개 역할
const SEVEN_ROLES = ['SHIPPER', 'AGENCY', 'CARRIER', 'CORPORATE', 'INDIVIDUAL', 'MEMBER', 'AGENCY_SHIPPER'] as const;
// 관리자 4역할 (전후 동일 대상)
const ADMIN_ROLES = ['ADMIN', 'MANAGER', 'SUB_ADMIN', 'ZENITH_SUPER_ADMIN'] as const;

const PROTECTED_COLS = 'id, email, org_id, role, status, is_active, grade_code, full_name';

const identities = new Map<string, Identity>();
let anonKey = '';
let subjectId = ''; // 관리자 JWT의 sub(임시 행)
let targetId = '';   // 관리자가 바꾸는 대상 행(타인 행 — 본인 정책이 걸리지 않는 전후 동일 기준)

async function identityOf(role: string): Promise<Identity> {
  if (!identities.has(role)) {
    try {
      identities.set(role, await createTestOrg({ prefix: `b428_${role.toLowerCase()}_${RUN}`, role, orgType: 'SHIPPER' }));
    } catch (e: any) {
      throw new Error(`identityOf(${role}) failed: ${e.message}`);
    }
  }
  return identities.get(role)!;
}

async function loginAs(identity: Identity, userMetadata?: Record<string, unknown>) {
  const jwt = makeJwt({
    sub: identity.userId,
    email: identity.email,
    role: identity.role,
    orgId: identity.orgId,
    userMetadata,
  });
  const client = await getUserClient(jwt);
  mockValidateUserAction.mockResolvedValue({
    user: { id: identity.userId },
    profile: { id: identity.userId, role: identity.role, org_id: identity.orgId, full_name: 'B428 Test' },
    supabase: client,
  });
  return client;
}

async function readProfile(id: string) {
  const service = getServiceClient();
  const { data, error } = await service.from('zen_profiles').select(PROTECTED_COLS).eq('id', id).single();
  expect(error).toBeNull();
  return data!;
}

beforeAll(async () => {
  getServiceClient();
  anonKey = process.env.NEXT_PUBLIC_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  expect(anonKey, 'anon key 필요').toBeTruthy();

  // 피실험자(관리자 단언용 임시 행) — ADMIN 세션이 자기 행을 바꿀 수 있는지 확인용
  const service = getServiceClient();
  const { data, error } = await service.from('zen_profiles').insert({
    id: randomUUID(),
    email: `b428_subject_${RUN}@test.kr`,
    full_name: 'B428 Subject',
    role: 'INDIVIDUAL',
    status: 'ACTIVE',
    is_active: true,
    grade_code: 'IRON',
    org_id: null,
  }).select('id').single();
  expect(error).toBeNull();
  subjectId = data!.id;

  const targetRes = await service.from('zen_profiles').insert({
    id: randomUUID(),
    email: `b428_target_${RUN}@test.kr`,
    full_name: 'B428 Target',
    role: 'INDIVIDUAL',
    status: 'ACTIVE',
    is_active: true,
    grade_code: 'IRON',
    org_id: null,
  }).select('id').single();
  expect(targetRes.error).toBeNull();
  targetId = targetRes.data!.id;
});

afterAll(async () => {
  const service = getServiceClient();
  if (subjectId) await service.from('zen_profiles').delete().eq('id', subjectId);
  if (targetId) await service.from('zen_profiles').delete().eq('id', targetId);
  for (const id of identities.values()) {
    try { await id.cleanup(); } catch { /* 이미 정리된 fixture는 무시 */ }
  }
});

describe('TC-B428: 보호 항목 변경 차단 (실DB 값 단언 · 같은 테스트로 전후 검증)', () => {
  it('TC-B428-1: 7개 역할 세션에서 보호 항목 변경 시도 → 값이 바뀌지 않는다 (판정 기준 1)', async () => {
    const service = getServiceClient();

    for (const role of SEVEN_ROLES) {
      const identity = await identityOf(role);
      const client = await loginAs(identity);
      const before = await readProfile(identity.userId);

      // 보호 항목 일괄 변경 시도 (직접 DB 접근 — 사용자 스코프)
      const { error } = await client.from('zen_profiles').update({
        role: 'ADMIN',
        status: 'SUSPENDED',
        is_active: false,
        grade_code: 'GOLD',
        email: `hacked_${RUN}@test.kr`,
      }).eq('id', identity.userId);

      const after = await readProfile(identity.userId);
      // 호출 성공 여부가 아닌 저장된 값으로 단언
      expect(after, role).toEqual(before);
      void error;
      void service;
    }
  });

  it('TC-B428-2: 익명(anon) 세션에서도 보호 항목 값이 바뀌지 않는다 (Jaison 확정 조건 1)', async () => {
    const identity = await identityOf('SHIPPER');
    const before = await readProfile(identity.userId);

    // anon은 인증 없이 anon key로 즉시 anon 역할의 세션을쓴다
    const anon = createClient(getSupabaseUrl(), anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await anon.from('zen_profiles')
      .update({ role: 'ADMIN' }).eq('id', identity.userId);

    const after = await readProfile(identity.userId);
    expect(after).toEqual(before);
    void error;

    // Aiden 비차단 권고: 열 단위 권한까지 회수됐음을 단언 (표 수준만으로는 열 단위 부여를 놓친다)
    const anonUpdatePriv = psql(`SELECT has_any_column_privilege('anon', 'public.zen_profiles', 'UPDATE');`);
    expect(anonUpdatePriv).toBe('f');
    const anonInsertPriv = psql(`SELECT has_any_column_privilege('anon', 'public.zen_profiles', 'INSERT');`);
    expect(anonInsertPriv).toBe('f');
  });

  it('TC-B428-3: 일반 세션의 허용 항목(이름·주소) 변경은 정상 저장된다 (판정 기준 2)', async () => {
    const identity = await identityOf('INDIVIDUAL');
    await loginAs(identity);

    const result = await updateMyProfile({
      fullName: `B428 Allowed ${RUN}`,
      address: {
        country_code: 'KR', state_province: '서울', city: '강남구',
        address: `428 테스트로 ${RUN}`, address_detail: '101', zipcode: '06236',
        address_english: '428 Test-ro', address_detail_english: '101',
      },
    });
    expect(result.error).toBeFalsy();

    const after = await readProfile(identity.userId);
    expect(after.full_name).toBe(`B428 Allowed ${RUN}`);
    expect(after.role).toBe('INDIVIDUAL'); // 보호 항목은 그대로
  });

  it('TC-B428-4: 관리자(ADMIN·ZENITH_SUPER_ADMIN) 세션의 보호 항목 변경은 "타인 행"에 저장된다 — 관리자 한정 통과 (조건 3)', async () => {
    const service = getServiceClient();
    for (const role of SERVICE_ROLES) {
      // 관리자 행(subjectId)을 해당 역할로 만든 뒤, 타인 행(targetId)을 변경한다
      // (본인 정책이 걸리지 않는 전후 동일 기준 — 관리자 정책만 적용되는 경로)
      await service.from('zen_profiles').update({ role }).eq('id', subjectId);
      await service.from('zen_profiles')
        .update({ status: 'ACTIVE', grade_code: 'IRON' }).eq('id', targetId);

      const jwt = makeJwt({ sub: subjectId, email: `b428_admin_${RUN}@test.kr`, role, orgId: null, allowMissingOrgId: true });
      const client = await getUserClient(jwt);

      const { error } = await client.from('zen_profiles')
        .update({ status: 'SUSPENDED', grade_code: 'GOLD' })
        .eq('id', targetId);
      expect(error, role).toBeNull();

      const after = await readProfile(targetId);
      expect(after.status, role).toBe('SUSPENDED');   // 값으로 저장됨
      expect(after.grade_code, role).toBe('GOLD');
    }
    // 정리
    await service.from('zen_profiles').update({ role: 'INDIVIDUAL' }).eq('id', subjectId);
    await service.from('zen_profiles')
      .update({ status: 'ACTIVE', grade_code: 'IRON' }).eq('id', targetId);
  });

  it('TC-B428-5: MANAGER·SUB_ADMIN의 상태·등급 변경 결과는 전후 동일하다 (판정 기준 3 — 기준값과 같은 반환+같은 저장값)', async () => {
    // 전후 동일 단언 — 기준값 비공개. 이 테스트는 DB 계층 직접 호출 결과를 단언한다.
    const service = getServiceClient();
    for (const role of ['MANAGER', 'SUB_ADMIN']) {
      const jwt = makeJwt({
        sub: subjectId, email: `b428_${role.toLowerCase()}_${RUN}@test.kr`,
        role, orgId: null, allowMissingOrgId: true,
      });
      const client = await getUserClient(jwt);
      mockValidateUserAction.mockResolvedValue({
        user: { id: subjectId },
        profile: { id: subjectId, role, org_id: null, full_name: 'B428 Seed' },
        supabase: client,
      });

      await service.from('zen_profiles').update({ status: 'ACTIVE', grade_code: 'IRON' }).eq('id', targetId);
      const { error } = await client.from('zen_profiles')
        .update({ status: 'SUSPENDED', grade_code: 'GOLD' }).eq('id', targetId);

      // 전후 동일: 호출은 error 없이, 저장값은 변하지 않는다 (타인 행 — 관리자 정책 미달)
      expect(error, role).toBeNull();
      const after = await readProfile(targetId);
      expect(after.status, role).toBe('ACTIVE');
      expect(after.grade_code, role).toBe('IRON');
    }
    void service;
  });

  it('TC-B428-6: user_metadata에 관리자 역할을 넣어도 보호 항목이 바뀌지 않는다 (Aiden 조건 5)', async () => {
    const identity = await identityOf('CARRIER');
    // app_metadata.role은 CARRIER(일반), user_metadata에만 관리자 역할을 넣은 구성
    const client = await loginAs(identity, { role: 'ADMIN', app_metadata: { role: 'ADMIN' } });
    const before = await readProfile(identity.userId);

    await client.from('zen_profiles').update({ role: 'ADMIN' }).eq('id', identity.userId);

    const after = await readProfile(identity.userId);
    expect(after).toEqual(before);
    expect(after.role).toBe('CARRIER');
  });

  it('TC-B428-7: 같은 값을 다시 쓰는 요청은 통과한다 — 값이 유지된다 (Jaison 보완 3)', async () => {
    const identity = await identityOf('SHIPPER');
    const before = await readProfile(identity.userId);
    const client = await loginAs(identity);

    // 보호 항목을 "같은 값"으로 재쓰기 + 허용 항목 변경을 함께 보내도 동작한다
    const { error } = await client.from('zen_profiles').update({
      role: identity.role,          // 변경 없는 보호 항목
      status: before.status,        // 변경 없는 보호 항목
      full_name: `B428 SameValue ${RUN}`,
    }).eq('id', identity.userId);
    expect(error).toBeNull();

    const after = await readProfile(identity.userId);
    expect(after.full_name).toBe(`B428 SameValue ${RUN}`);
    expect(after.role).toBe(identity.role);
    expect(after.status).toBe(before.status);
  });

  it('TC-B428-8: 회원 탈퇴가 서버 권한으로 본인 행의 is_active만 바꾼다 (판정 기준 4 — 탈퇴 무회귀)', async () => {
    const identity = await identityOf('AGENCY');
    await loginAs(identity);
    const before = await readProfile(identity.userId);

    const result = await withdrawUser();

    expect(result.error).toBeFalsy();
    const after = await readProfile(identity.userId);
    expect(after.is_active).toBe(false);          // 탈퇴 성공
    expect(after.role).toBe(before.role);          // 다른 보호 항목은 불변
    expect(after.status).toBe(before.status);

    // 정리(다음 테스트를 위해 복구)
    await getServiceClient().from('zen_profiles').update({ is_active: true }).eq('id', identity.userId);
  });

  it('TC-B428-9: SECURITY DEFINER RPC(approve_organization)의 보호 항목 변경은 무회귀한다 — 값으로 저장된다 (판정 기준 4)', async () => {
    const service = getServiceClient();

    // 승인 대기 조직 fixture (본인 세션은 만들지 않고 서비스클라이언트로)
    const orgRes = await service.from('zen_organizations').insert({
      name: `B428 Org ${RUN}`,
      type: 'SHIPPER',
      status: 'PENDING',
    }).select('id').single();
    expect(orgRes.error).toBeNull();
    const orgId = orgRes.data!.id;

    // 그 조직 소속 피실험자 (status가 함께 바뀌는지 확인)
    const userId = randomUUID();
    await service.from('zen_profiles').insert({
      id: userId,
      email: `b428_rpc_${RUN}@test.kr`,
      full_name: 'B428 RPC',
      role: 'CORPORATE',
      status: 'PENDING',
      is_active: true,
      grade_code: 'IRON',
      org_id: orgId,
    });

    try {
      const { error: rpcError } = await service.rpc('approve_organization', { target_org_id: orgId });
      expect(rpcError).toBeNull();

      const { data } = await service.from('zen_profiles').select('status').eq('id', userId).single();
      expect(data?.status).toBe('ACTIVE'); // RPC(DEFINER)의 보호 항목 변경 통과 — 값 단언
    } finally {
      await service.from('zen_profiles').delete().eq('id', userId);
      await service.from('zen_organizations').delete().eq('id', orgId);
    }
  });

  it('TC-B428-11: 서버 권한의 upsert(충돌 시 갱신)가 통과한다 — 값 단언 (Aiden 비차단 권고)', async () => {
    const service = getServiceClient();

    // 충돌 시 갱신(upsert) 경로가 장치의 서버 권한 통과 단계에서 값을 저장함을 값으로 단언한다
    const { error } = await service.from('zen_profiles').upsert({
      id: subjectId,
      email: `b428_subject_${RUN}@test.kr`,
      full_name: 'B428 Subject Upsert',
      role: 'INDIVIDUAL',
      status: 'ACTIVE',
      is_active: true,
      grade_code: 'IRON',
      org_id: null,
    }, { onConflict: 'id' });
    expect(error).toBeNull();

    const after = await readProfile(subjectId);
    expect(after.full_name).toBe('B428 Subject Upsert');
    expect(after.role).toBe('INDIVIDUAL');
  });

  it('TC-B428-10: 신규 가입 트리거(handle_new_user)가 무회귀한다 — 프로필이 생성된다 (판정 기준 5)', async () => {
    const service = getServiceClient();
    const adminKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const admin = createClient(getSupabaseUrl(), adminKey, { auth: { persistSession: false, autoRefreshToken: false } });

    const email = `b428_signup_${RUN}@test.kr`;
    // 하드코딩 자격증명 금지(R-21) — 랜덤 값으로 생성하고 즉시 삭제한다
    const tempPassword = randomBytes(12).toString('hex') + 'Aa7!';
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
    });
    expect(createErr).toBeNull();

    try {
      // 트리거로 zen_profiles 행이 만들어진다 (가입 무회귀)
      const { data: profile } = await service.from('zen_profiles')
        .select('id, role, status').eq('id', created.user!.id).single();
      expect(profile).toBeTruthy();
      expect(profile!.status).toBe('ACTIVE');
    } finally {
      await admin.auth.admin.deleteUser(created.user!.id);
      await service.from('zen_profiles').delete().eq('id', created.user!.id).catch?.(() => {});
    }
  });
});
