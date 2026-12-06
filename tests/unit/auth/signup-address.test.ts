// TASK-B-427 (Issue #1695) — signup 액션의 주소 검증·저장 위치 (판정 1·2).
//   1) 주소 필수 항목이 없으면 서버에서 거부한다(signUp 자체를 호출하지 않는다)
//   2) 저장 위치: 개인 → zen_profiles / 법인 신규(is_new_org) → zen_organizations / 합류 → 저장 안 함
// 서버 검증은 화면 게이트와 같은 공용 함수(validateSignupAddress)를 쓴다.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const m = vi.hoisted(() => ({
  signUp: vi.fn(),
  adminCalls: [] as Array<{ table: string; op: string; payload: any; eq: string | null }>,
  profileRow: null as any,
  failAddressUpdate: false,
  reset() {
    this.adminCalls.length = 0;
    this.profileRow = null;
    this.failAddressUpdate = false;
  },
}));

vi.mock('next/navigation', () => ({ redirect: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue({ get: () => '127.0.0.1' }),
  cookies: vi.fn().mockResolvedValue({ get: () => undefined }),
}));
vi.mock('next-intl/server', () => ({
  getTranslations: vi.fn(async () => (key: string) => key),
}));
vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('@/lib/notifications/email', () => ({
  sendSignupWelcomeEmail: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/utils/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: { signUp: (...a: unknown[]) => m.signUp(...a) },
  })),
  createAdminClient: vi.fn(async () => {
    const chainFor = (table: string) => {
      const rec = { table, op: '', payload: null as any, eq: null as string | null };
      const chain: any = {};
      chain.select = () => chain;
      chain.update = (payload: any) => {
        rec.op = 'update';
        rec.payload = payload;
        m.adminCalls.push(rec);
        if (m.failAddressUpdate && payload && 'city' in payload) {
          // 주소 UPDATE 실패 시뮬레이션
          chain.then = (res: unknown, rej: unknown) =>
            Promise.resolve({ data: null, error: { message: 'address update failed' } }).then(res, rej);
        }
        return chain;
      };
      chain.eq = (col: string, val: unknown) => {
        rec.eq = `${col}=${String(val)}`;
        return chain;
      };
      chain.single = async () => ({ data: m.profileRow, error: null });
      chain.maybeSingle = async () => ({ data: null, error: null });
      chain.then = (res: unknown, rej: unknown) =>
        Promise.resolve({ data: null, error: null }).then(res, rej);
      return chain;
    };
    return {
      rpc: vi.fn().mockResolvedValue({ data: { allowed: true, retry_after: 0 }, error: null }),
      from: (table: string) => chainFor(table),
    };
  }),
}));

import { signup } from '@/app/[locale]/(auth)/login/actions';

const VALID_ADDRESS: Record<string, string> = {
  country_code: 'KR',
  state_province: '서울특별시',
  city: '강남구',
  address: '테헤란로 123',
  address_detail: '3층',
  zipcode: '06236',
  address_english: '123 Teheran-ro',
  address_detail_english: '3F',
};

function makeFormData(extra: Record<string, string> = {}, withAddress = true): FormData {
  const fd = new FormData();
  fd.set('email', 'new@example.test');
  fd.set('password', 'Passw0rd!123');
  fd.set('full_name', 'Test User');
  fd.set('phone_number', '01000000000');
  if (withAddress) Object.entries(VALID_ADDRESS).forEach(([k, v]) => fd.set(k, v));
  Object.entries(extra).forEach(([k, v]) => fd.set(k, v));
  return fd;
}

beforeEach(() => {
  vi.clearAllMocks();
  m.reset();
  m.signUp.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });
});

describe('TC-B427-S: signup 주소 검증·저장 (판정 1·2)', () => {
  it('TC-B427-S-1: 개인 가입인데 주소 필수 항목이 없으면 서버가 거부한다 — 계정 생성 자체가 없다 (판정 1)', async () => {
    const fd = makeFormData({}, true);
    fd.set('address', ''); // 도로명 비움
    fd.set('address_english', '');

    const result = await signup(fd, 'ko');

    expect(result.error).toBe('signup_address_invalid');
    // signUp 호출 전에 거부한다 (서버 거부)
    expect(m.signUp).not.toHaveBeenCalled();
    expect(m.adminCalls).toHaveLength(0);
  });

  it('TC-B427-S-2: 개인 가입은 주소를 zen_profiles(본인 프로필)에 저장한다 (판정 2)', async () => {
    const result = await signup(makeFormData(), 'ko');

    expect(result).toEqual({ success: true });
    expect(m.signUp).toHaveBeenCalledTimes(1);
    const addrUpdate = m.adminCalls.find((c) => c.table === 'zen_profiles' && c.op === 'update' && c.payload?.city);
    expect(addrUpdate).toBeTruthy();
    expect(addrUpdate!.payload.city).toBe('강남구');
    expect(addrUpdate!.payload.address_english).toBe('123 Teheran-ro');
    expect(addrUpdate!.eq).toBe('id=user-1');
    // 조직 테이블은 건드리지 않는다
    expect(m.adminCalls.some((c) => c.table === 'zen_organizations')).toBe(false);
  });

  it('TC-B427-S-3: 법인 신규 가입은 주소를 zen_organizations(새 조직)에 저장한다 (판정 2)', async () => {
    m.profileRow = { org_id: 'org-9' };
    const fd = makeFormData({
      is_new_org: 'true',
      org_name: 'New Corp',
      business_number: '1234567890',
      org_type: 'CARRIER',
    });

    const result = await signup(fd, 'ko');

    expect(result).toEqual({ success: true });
    expect(m.signUp).toHaveBeenCalledTimes(1);
    const orgUpdate = m.adminCalls.find((c) => c.table === 'zen_organizations' && c.op === 'update');
    expect(orgUpdate).toBeTruthy();
    expect(orgUpdate!.payload.city).toBe('강남구');
    expect(orgUpdate!.eq).toBe('id=org-9');
    // 개인 프로필 테이블에는 주소를 저장하지 않는다
    const profileAddrUpdate = m.adminCalls.find((c) => c.table === 'zen_profiles' && c.op === 'update' && c.payload?.city);
    expect(profileAddrUpdate).toBeUndefined();
  });

  it('TC-B427-S-4: 기존 법인 합류는 주소를 입력하지 않으며 아무데도 저장하지 않는다 (판정 2)', async () => {
    // 합류: is_new_org 없음 + org_id 존재 → 주소 미입력도 서버가 거부하지 않는다
    const fd = makeFormData({ org_id: 'org-7' }, false);

    const result = await signup(fd, 'ko');

    expect(result).toEqual({ success: true });
    expect(m.signUp).toHaveBeenCalledTimes(1);
    expect(m.adminCalls.filter((c) => c.op === 'update')).toHaveLength(0);
    expect(m.adminCalls.some((c) => c.table === 'zen_organizations')).toBe(false);
  });

  it('TC-B427-S-5: 개인 가입의 주소 미저장(업데이트 실패)은 가입을 막지 않고 알림용 값을 돌려준다', async () => {
    m.failAddressUpdate = true;

    const result = await signup(makeFormData(), 'ko');

    expect(result.success).toBe(true);
    expect(result.addressSaved).toBe(false);
  });
});
