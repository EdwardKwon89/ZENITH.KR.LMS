// TASK-B-427 (Issue #1695, 판정 3) — 개인 주소 컬럼의 소유 격리 실DB 검증.
//   · 본인은 자기 주소를 저장하고 다시 조회한다 (내 정보 저장 경로)
//   · 다른 계정은 그 주소 행을 조회·수정할 수 없다(RLS) — 값 단언
// 자기완결 fixture: 실행마다 새 조직2개를 만들고, 만든 주소는 정리한다(시드 미의존).
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { randomBytes } from 'crypto';
import { createTestOrg, getServiceClient, getUserClient, assertOrgIdClaim } from './helpers/db';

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

import { updateMyProfile, getMyProfile } from '@/app/actions/admin/member';

type Identity = Awaited<ReturnType<typeof createTestOrg>>;

const RUN = randomBytes(3).toString('hex');

const MY_ADDRESS = {
  country_code: 'KR',
  state_province: '서울특별시',
  city: '강남구',
  address: '테헤란로 123',
  address_detail: '3층',
  zipcode: '06236',
  address_english: '123 Teheran-ro',
  address_detail_english: '3F',
};
const ADDRESS_COLUMNS = Object.keys(MY_ADDRESS);

let userA: Identity;
let userB: Identity;

async function loginAs(identity: Identity) {
  const client = await getUserClient(identity.jwt);
  mockValidateUserAction.mockResolvedValue({
    user: { id: identity.userId },
    profile: { id: identity.userId, role: identity.role, org_id: identity.orgId, full_name: 'B427 Test' },
    supabase: client,
  });
}

beforeAll(async () => {
  getServiceClient();
  userA = await createTestOrg({ prefix: `b427_addr_a_${RUN}`, role: 'SHIPPER', orgType: 'SHIPPER' });
  userB = await createTestOrg({ prefix: `b427_addr_b_${RUN}`, role: 'SHIPPER', orgType: 'SHIPPER' });
  await assertOrgIdClaim(userA.jwt, userA.orgId);
  await assertOrgIdClaim(userB.jwt, userB.orgId);
});

afterAll(async () => {
  const service = getServiceClient();
  // 만든 주소 데이터 정리(본인 행만)
  await service
    .from('zen_profiles')
    .update(Object.fromEntries(ADDRESS_COLUMNS.map((c) => [c, null])))
    .eq('id', userA.userId);
  if (userA) await userA.cleanup();
  if (userB) await userB.cleanup();
});

describe('TC-B427-DB: 개인 주소 소유 격리 (판정 3, 실DB)', () => {
  it('TC-B427-DB-1: 본인은 주소를 저장하고 내 정보 조회로 되읽는다 (판정 2·3의 양쪽 단언)', async () => {
    await loginAs(userA);

    const save = await updateMyProfile({ fullName: 'B427 Owner', address: MY_ADDRESS });
    expect(save.error).toBeUndefined();

    const profile = await getMyProfile();
    expect(profile.address?.city).toBe('강남구');
    expect(profile.address?.address_english).toBe('123 Teheran-ro');
    // 자기 소속 조직의 법인 주소(읽기 전용)도 함께 조회된다 — 필드 존재 단언
    expect('orgAddress' in profile).toBe(true);
  });

  it('TC-B427-DB-2: 다른 계정은 그 주소 행을 조회할 수 없다 (RLS — 값 단언)', async () => {
    const clientB = await getUserClient(userB.jwt);

    const { data, error } = await clientB
      .from('zen_profiles')
      .select('id, city, address')
      .eq('id', userA.userId)
      .maybeSingle();

    expect(error).toBeNull();
    // RLS가 행을 숨긴다 — 격리된 행은 반환되지 않는다
    expect(data).toBeNull();

    // 대조군: 자기 행은 조회된다 (격리가 로그인 실패가 아니라 행 범위임을 값으로 확인)
    const { data: own } = await clientB
      .from('zen_profiles')
      .select('id')
      .eq('id', userB.userId)
      .maybeSingle();
    expect(own?.id).toBe(userB.userId);
  });

  it('TC-B427-DB-3: 다른 계정은 그 주소를 수정할 수 없다 (값 불변 단언)', async () => {
    const clientB = await getUserClient(userB.jwt);

    const { error } = await clientB
      .from('zen_profiles')
      .update({ city: 'HACKED', address: 'intruded' })
      .eq('id', userA.userId);
    expect(error).toBeNull(); // 정책 위반이 아니라 0행 처리(RLS)

    const service = getServiceClient();
    const { data } = await service
      .from('zen_profiles')
      .select('city, address')
      .eq('id', userA.userId)
      .single();
    // 본인 주소가 그대로다
    expect(data?.city).toBe('강남구');
    expect(data?.address).toBe('테헤란로 123');
  });
});
