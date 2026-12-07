// TASK-B-429 (Issue #1702, 설계 확정: 안 A + 보완 3건) — 해외 주소 저장 경로 실DB 값 단언.
//   ① 해외 국가 주소가 공용 규칙으로 저장되고 저장된 영문 주소 값이 채워진다 (판정 기준 1·2)
//   ② 영문 외 문자는 서버에서 거부되고 값이 변하지 않는다 (판정 기준 2)
//   ③ 「법인 관리」 주소 전용 저장 경로도 같은 규칙으로 저장된다 (판정 기준 2)
// 자기완결 fixture: 실행마다 새 계정을 만들고, 만든 행은 정리한다(시드 미의존).
import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { randomBytes } from 'crypto';
import { createTestOrg, getServiceClient, getUserClient } from './helpers/db';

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

import { updateMyProfile } from '@/app/actions/admin/member';
import { updateOrganizationInfo } from '@/app/actions/corporate';

type Identity = Awaited<ReturnType<typeof createTestOrg>>;

const RUN = randomBytes(3).toString('hex');

// 가상 값 (R-21: 실제 주소·개인정보 금지)
const FOREIGN_ADDRESS = {
  country_code: 'US',
  state_province: 'CA',
  city: 'Los Angeles',
  address: '123 Test-ro',
  address_detail: 'Suite 100',
  zipcode: '90001',
  address_english: '123 Test-ro',
  address_detail_english: 'Suite 100',
};
const ADDRESS_COLUMNS = Object.keys(FOREIGN_ADDRESS);

let individual: Identity;
let carrier: Identity;

async function loginAs(identity: Identity) {
  const client = await getUserClient(identity.jwt);
  mockValidateUserAction.mockResolvedValue({
    user: { id: identity.userId },
    profile: { id: identity.userId, role: identity.role, org_id: identity.orgId, full_name: 'B429 Test' },
    supabase: client,
  });
}

async function readAddress(orgId: string | null, userId: string, isOrg: boolean) {
  const service = getServiceClient();
  const q = service.from(isOrg ? 'zen_organizations' : 'zen_profiles')
    .select(ADDRESS_COLUMNS.join(', '))
    .eq('id', isOrg ? orgId! : userId)
    .single();
  const { data, error } = await q;
  expect(error).toBeNull();
  return data;
}

beforeAll(async () => {
  getServiceClient();
  individual = await createTestOrg({ prefix: `b429_ind_${RUN}`, role: 'INDIVIDUAL', orgType: 'SHIPPER' });
  carrier = await createTestOrg({ prefix: `b429_car_${RUN}`, role: 'CARRIER', orgType: 'CARRIER' });
});

afterAll(async () => {
  if (individual) await individual.cleanup();
  if (carrier) await carrier.cleanup();
});

describe('TC-B429-DB: 해외 주소 저장 (실DB 값 단언)', () => {
  it('TC-B429-DB-1: 해외 개인 주소가 공용 규칙으로 저장되고 영문 주소 값이 채워진다 (판정 기준 1·2)', async () => {
    await loginAs(individual);

    const result = await updateMyProfile({ fullName: 'B429 Test', address: FOREIGN_ADDRESS });
    expect(result.error).toBeFalsy();

    const saved = await readAddress(null, individual.userId, false);
    expect(saved).toMatchObject(FOREIGN_ADDRESS);
  });

  it('TC-B429-DB-2: 영문 외 문자가 있는 해외 주소는 서버에서 거부되고 값이 변하지 않는다 (판정 기준 2)', async () => {
    const service = getServiceClient();
    await loginAs(individual);

    // 먼저 정상값 저장 (기준선)
    await updateMyProfile({ fullName: 'B429 Test', address: FOREIGN_ADDRESS });
    const before = await readAddress(null, individual.userId, false);

    const result = await updateMyProfile({
      fullName: 'B429 Test',
      address: { ...FOREIGN_ADDRESS, address: '123 테스트로', address_english: '123 테스트로' },
    });

    expect(result.error).toContain('ERR:signup_address_invalid');

    const after = await readAddress(null, individual.userId, false);
    expect(after).toEqual(before);
    expect(after).not.toMatchObject({ address: '123 테스트로' });
    void service;
  });

  it('TC-B429-DB-3: 「법인 관리」 주소 전용 저장 경로도 해외 주소를 같은 규칙으로 저장한다 (판정 기준 2)', async () => {
    const service = getServiceClient();
    await loginAs(carrier);

    const result = await updateOrganizationInfo(FOREIGN_ADDRESS);
    expect(result.error).toBeNull();

    const saved = await readAddress(carrier.orgId, carrier.userId, true);
    expect(saved).toMatchObject(FOREIGN_ADDRESS);
    void service;
  });

  it('TC-B429-DB-4: 법인 주소 전용 경로에서도 영문 외 문자는 거부되고 값이 변하지 않는다 (판정 기준 2)', async () => {
    await loginAs(carrier);
    const before = await readAddress(carrier.orgId, carrier.userId, true);

    const result = await updateOrganizationInfo({
      ...FOREIGN_ADDRESS, address: '123 테스트로', address_english: '123 테스트로',
    });
    expect(result.error).toContain('ERR:signup_address_invalid');

    const after = await readAddress(carrier.orgId, carrier.userId, true);
    expect(after).toEqual(before);
  });
});
