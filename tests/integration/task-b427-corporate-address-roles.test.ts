// TASK-B-427 (Issue #1695, 판별 기준 안 A) — 자기 법인 주소 저장 권한 실DB 검증.
//   ① 신규 법인 등록 역할 6종이 자기 법인 주소를 **저장된 값**으로 저장한다(앱 + DB 양쪽)
//   ② 주소 외 항목·다른 법인 주소는 거부된다(서버 액션 + own-org RLS)
//   ③ 대리점 화주 계정(AGENCY_SHIPPER)·합류 구성원(MEMBER)은 조회만 한다(수정 거부 + DB 0행)
// 자기완결 fixture: 실행마다 새 조직을 만들고, 만든 조직은 정리한다(시드 미의존).
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { randomBytes } from 'crypto';
import { createTestOrg, getServiceClient, getUserClient, assertOrgIdClaim } from './helpers/db';

const mockValidateUserAction = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth/guards', () => ({
  validateUserAction: mockValidateUserAction,
  validateAdminAction: vi.fn(),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), unstable_cache: (fn: unknown) => fn }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

import { updateOrganizationInfo, getOrganizationInfo } from '@/app/actions/corporate';

type Identity = Awaited<ReturnType<typeof createTestOrg>>;

const RUN = randomBytes(3).toString('hex');

const NEW_ADDRESS = {
  address: '427 Test-ro',
  address_detail: '101',
  city: 'Seoul',
  state_province: 'Seoul',
  zipcode: '06000',
  country_code: 'KR',
  address_english: '427 Test-ro',
  address_detail_english: '101',
};

let carrier: Identity;
let carrier2: Identity; // 다른 법인 (값 불변 대조군)
let agencyShipper: Identity;
let member: Identity;

async function loginAs(identity: Identity) {
  const client = await getUserClient(identity.jwt);
  mockValidateUserAction.mockResolvedValue({
    user: { id: identity.userId },
    profile: { id: identity.userId, role: identity.role, org_id: identity.orgId, full_name: 'B427 Corp' },
    supabase: client,
  });
}

beforeAll(async () => {
  getServiceClient();
  carrier = await createTestOrg({ prefix: `b427_car_${RUN}`, role: 'CARRIER', orgType: 'CARRIER' });
  carrier2 = await createTestOrg({ prefix: `b427_car2_${RUN}`, role: 'CARRIER', orgType: 'CARRIER' });
  agencyShipper = await createTestOrg({ prefix: `b427_agsh_${RUN}`, role: 'AGENCY_SHIPPER', orgType: 'SHIPPER' });
  member = await createTestOrg({ prefix: `b427_mem_${RUN}`, role: 'MEMBER', orgType: 'SHIPPER' });
  await Promise.all(
    [carrier, carrier2, agencyShipper, member].map((id) => assertOrgIdClaim(id.jwt, id.orgId))
  );
});

afterAll(async () => {
  if (carrier) await carrier.cleanup();
  if (carrier2) await carrier2.cleanup();
  if (agencyShipper) await agencyShipper.cleanup();
  if (member) await member.cleanup();
});

describe('TC-B427-CORP: 자기 법인 주소 저장 권한 (안 A, 실DB 값 단언)', () => {
  it('TC-B427-CORP-1: 신규 법인 등록 역할(CARRIER)이 자기 법인 주소를 저장한다 — DB 정책과 액션 양쪽', async () => {
    const service = getServiceClient();

    // (a) DB 레벨(rework 필수 1): 사용자 스코프 클라이언트로 자기 조직을 직접 UPDATE해도
    //     정책(4역할)에 없으므로 0행 → 주소·주소 외 모두 값 불변 (정책 확장 마이그레이션 제거 후)
    const client = await getUserClient(carrier.jwt);
    const beforeDirect = await service.from('zen_organizations')
      .select('address, city, rep_name, biz_no, contact_phone')
      .eq('id', carrier.orgId).single();
    const { error: dbError } = await client
      .from('zen_organizations')
      .update({ address: '427 Direct-ro', city: 'Busan', rep_name: 'Hacker', biz_no: '999-99-99999' })
      .eq('id', carrier.orgId);
    expect(dbError).toBeNull();
    const afterDirect = await service.from('zen_organizations')
      .select('address, city, rep_name, biz_no, contact_phone')
      .eq('id', carrier.orgId).single();
    expect(afterDirect.data).toEqual(beforeDirect.data);
    expect(afterDirect.data?.address).not.toBe('427 Direct-ro');
    expect(afterDirect.data?.rep_name).not.toBe('Hacker');

    // (b) 앱 레벨(rework 필수 1·2): updateOrganizationInfo 주소 전용 = 공용 규칙 통과 후
    //     서버 권한(관리자 클라이언트)으로 자기 org 1건 주소 8컬럼만 저장 → 저장된 값으로 확인
    await loginAs(carrier);
    const result = await updateOrganizationInfo(NEW_ADDRESS);
    expect(result.error).toBeNull();
    const afterAction = await service.from('zen_organizations')
      .select('address, address_detail, city, state_province, zipcode, country_code, address_english, address_detail_english')
      .eq('id', carrier.orgId).single();
    expect(afterAction.data).toMatchObject(NEW_ADDRESS);

    // (c) 화면 편집 범위 신호: 주소만 편집 가능(주소 외는 현행 역할만)
    const access = await getOrganizationInfo();
    expect(access?.canEditAddress).toBe(true);
    expect(access?.canEditInfo).toBe(false);
  });

  it('TC-B427-CORP-2: 신규 유형은 주소 외 항목을 수정할 수 없다 (서버 거부 + 값 불변)', async () => {
    const service = getServiceClient();
    await loginAs(carrier);

    const before = await service.from('zen_organizations').select('rep_name, biz_no').eq('id', carrier.orgId).single();
    const result = await updateOrganizationInfo({ representative: 'Hacker', bizNo: '999-99-99999' });

    expect(result.data).toBeNull();
    expect(result.error).toBe('주소 항목만 수정할 수 있습니다.');
    const after = await service.from('zen_organizations').select('rep_name, biz_no').eq('id', carrier.orgId).single();
    expect(after.data).toEqual(before.data);
  });

  it('TC-B427-CORP-3: 다른 법인 주소는 수정할 수 없다 (서버 own-org + DB RLS 0행 — 값 불변)', async () => {
    const service = getServiceClient();
    await loginAs(carrier);

    // (a) 액션은 자기 org_id로만 갱신 → 다른 조직 값 불변
    // (공용 규칙 통과용 필수 항목 포함 — 영문 주소 필수)
    const result = await updateOrganizationInfo({
      address: 'Intruded-ro', city: 'Seoul', zipcode: '06236', country_code: 'KR',
      address_english: 'Intruded-ro', state_province: 'Seoul',
      address_detail: '101', address_detail_english: '101',
    });
    expect(result.error).toBeNull();
    const otherAfterAction = await service.from('zen_organizations').select('address').eq('id', carrier2.orgId).single();
    expect(otherAfterAction.data?.address).not.toBe('Intruded-ro');

    // (b) 다른 조직 행을 직접 UPDATE해도 RLS own-org 조건으로 0행 → 값 불변
    const { error: directError } = await (await getUserClient(carrier.jwt))
      .from('zen_organizations').update({ address: 'Intruded-ro' }).eq('id', carrier2.orgId);
    expect(directError).toBeNull();
    const otherAfterDirect = await service.from('zen_organizations').select('address').eq('id', carrier2.orgId).single();
    expect(otherAfterDirect.data?.address).not.toBe('Intruded-ro');
  });

  it('TC-B427-CORP-4: 대리점 화주 계정(AGENCY_SHIPPER)은 주소도 수정할 수 없다 — 조회 신호도 false', async () => {
    const service = getServiceClient();
    await loginAs(agencyShipper);

    // (a) 액션 거부
    const result = await updateOrganizationInfo({ address: 'Intruded-ro' });
    expect(result.data).toBeNull();
    expect(result.error).toBe('조직 정보를 수정할 권한이 없습니다.');

    // (b) DB 0행 — 자기 조직 주소도 바뀌지 않는다(조회만)
    const { error: directError } = await (await getUserClient(agencyShipper.jwt))
      .from('zen_organizations').update({ address: 'Intruded-ro' }).eq('id', agencyShipper.orgId);
    expect(directError).toBeNull();
    const own = await service.from('zen_organizations').select('address').eq('id', agencyShipper.orgId).single();
    expect(own.data?.address).not.toBe('Intruded-ro');

    // (c) 조회는 성립 + 편집 신호 false
    const access = await getOrganizationInfo();
    expect(access).toBeTruthy();
    expect(access?.canEditAddress).toBe(false);
  });

  it('TC-B427-CORP-6: 주소 전용 저장에도 공용 주소 규칙 — 영문 주소 없는 payload는 거부하고 값이 바뀌지 않는다 (rework 필수 2)', async () => {
    const service = getServiceClient();
    await loginAs(carrier);

    const before = await service.from('zen_organizations')
      .select('address, city, zipcode, country_code, address_english')
      .eq('id', carrier.orgId).single();

    // 영문 주소(address_english) 미입력 → 가입/내 정보와 동일한 공용 규칙으로 거부
    const result = await updateOrganizationInfo({
      address: '427 NoEng-ro', city: 'Seoul', zipcode: '06236', country_code: 'KR',
      state_province: 'Seoul', address_detail: '101',
    } as any);

    expect(result.data).toBeNull();
    expect(result.error).toContain('주소를 다시 확인해 주세요');

    const after = await service.from('zen_organizations')
      .select('address, city, zipcode, country_code, address_english')
      .eq('id', carrier.orgId).single();
    expect(after.data).toEqual(before.data);
  });

  it('TC-B427-CORP-5: 합류 구성원(MEMBER)도 조회만 한다 (수정 거부 + DB 0행)', async () => {
    const service = getServiceClient();
    await loginAs(member);

    const result = await updateOrganizationInfo({ address: 'Intruded-ro' });
    expect(result.data).toBeNull();
    expect(result.error).toBe('조직 정보를 수정할 권한이 없습니다.');

    const { error: directError } = await (await getUserClient(member.jwt))
      .from('zen_organizations').update({ address: 'Intruded-ro' }).eq('id', member.orgId);
    expect(directError).toBeNull();
    const own = await service.from('zen_organizations').select('address').eq('id', member.orgId).single();
    expect(own.data?.address).not.toBe('Intruded-ro');

    const access = await getOrganizationInfo();
    expect(access).toBeTruthy();
    expect(access?.canEditAddress).toBe(false);
  });
});
