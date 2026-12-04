/**
 * TASK-B-422 (Issue #1679): 화주 4역할(SHIPPER·AGENCY_SHIPPER·CORPORATE·INDIVIDUAL) 경로 권한 정렬.
 *
 * 목표표(JSJung 확정):
 *   허용 = /orders /tracking /voc /support /mypage /address-book /shipper(전체) /ups-rates
 *   거부 = /billing/invoice /finance /settlement
 *
 * 판정 기준:
 *  1) 코드 기본값(행 없는 환경)과 DB(행 있는 환경) 양쪽에서 표와 같음
 *  2) 거부 경로는 프록시(입구)·화면·서버 액션 3계층에서 거부
 *  6) 권한 설정 화면 경로 카탈로그가 목표표 집합을 모두 포함
 *  9) 소속 조직이 없는 계정은 본인 범위 밖 데이터를 보지 못함
 *
 * 단언은 값·상태로만 한다 (소스 문자열 검사 금지).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({
  isFeatureEnabled: vi.fn(),
  createClient: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('@/lib/params/feature-flags', () => ({ isFeatureEnabled: h.isFeatureEnabled }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/i18n/routing', () => ({
  routing: { locales: ['ko', 'en', 'zh', 'ja'], defaultLocale: 'ko' },
}));
vi.mock('@/utils/supabase/server', () => ({ createClient: (...a: any[]) => h.createClient(...a) }));
vi.mock('next/navigation', () => ({ redirect: (...a: any[]) => h.redirect(...a) }));
vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue({ get: () => null }),
  cookies: vi.fn().mockResolvedValue({ get: () => undefined }),
}));
vi.mock('@/lib/logging/request-context.server', () => ({
  withRequestContext: (fn: any) => fn(),
}));
vi.mock('server-only', () => ({}));

import { checkPermission, STATIC_PERMISSIONS, ALL_RESOURCE_PATHS, USER_ROLES } from '@/lib/auth/rbac';
import { authGuard } from '@/lib/auth/proxy';
import { denyShipperTargetRoute, validateUserAction } from '@/lib/auth/guards';
import { STATEMENT_ROUTES } from '@/components/finance/statements/page-helpers';

const TARGET_ROLES = [
  USER_ROLES.SHIPPER,
  USER_ROLES.AGENCY_SHIPPER,
  USER_ROLES.CORPORATE,
  USER_ROLES.INDIVIDUAL,
] as const;

const ALLOWED_PATHS = [
  '/orders',
  '/tracking',
  '/voc',
  '/support',
  '/mypage',
  '/address-book',
  '/shipper',
  '/shipper/statements',
  '/shipper/ups-rates',
  '/ups-rates',
];

const DENIED_PATHS = [
  '/billing/invoice',
  '/finance',
  '/finance/daily-billing',
  '/finance/statements',
  '/settlement',
];

function makeRequest(pathname: string) {
  const url = new URL(`http://localhost${pathname}`);
  (url as any).clone = () => new URL(url.href);
  return {
    nextUrl: url,
    cookies: { get: vi.fn(() => undefined) },
    headers: new Headers(),
    method: 'GET',
  } as any;
}

const makeSupabaseResponse = () =>
  ({ headers: { getSetCookie: () => [] }, cookies: { set: vi.fn() } }) as any;

function makeUser(role: string, orgType: string) {
  return {
    id: `u-${role}`,
    app_metadata: { role, org_type: orgType, status: 'ACTIVE' },
  } as any;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.isFeatureEnabled.mockResolvedValue(false);
});

describe('TC-B422-A: 코드 기본값(행 없는 환경) — 4역할 × 목표표', () => {
  it.each(TARGET_ROLES)('%s: 허용 경로 10종이 모두 허용된다', (role) => {
    for (const p of ALLOWED_PATHS) {
      expect(checkPermission(role, p), `${role} ${p}`).toBe(true);
    }
  });

  it.each(TARGET_ROLES)('%s: 거부 경로 5종이 모두 거부된다', (role) => {
    for (const p of DENIED_PATHS) {
      expect(checkPermission(role, p), `${role} ${p}`).toBe(false);
    }
  });

  it('TC-B422-A-01: 4역할의 코드 기본값 집합이 목표 허용 집합과 정확히 일치한다', () => {
    const goal = ALLOWED_PATHS.filter((p) => p === '/shipper' || p === '/ups-rates' || !p.startsWith('/shipper/'));
    for (const role of TARGET_ROLES) {
      const actual = [...(STATIC_PERMISSIONS[role as keyof typeof STATIC_PERMISSIONS] || [])].sort();
      expect(actual, role).toEqual([...goal].sort());
    }
  });
});

describe('TC-B422-B: DB(행 있는 환경) — 허용 목록이 주어졌을 때도 표와 같다 (판정 기준 1)', () => {
  it.each(TARGET_ROLES)('%s: DB 허용 목록 모사로 허용/거부 양쪽 판정', (role) => {
    const dbAllowed = ALLOWED_PATHS.filter((p) => !p.startsWith('/shipper/') || p === '/shipper');
    for (const p of ALLOWED_PATHS) {
      expect(checkPermission(role, p, dbAllowed as string[]), `${role} ${p}`).toBe(true);
    }
    for (const p of DENIED_PATHS) {
      expect(checkPermission(role, p, dbAllowed as string[]), `${role} ${p}`).toBe(false);
    }
    // 집합 밖 경로는 DB 목록에 없으면 거부된다 (일부 행 환경에서 다른 경로가 새는 일이 없다)
    expect(checkPermission(role, '/admin', dbAllowed as string[])).toBe(false);
  });
});

describe('TC-B422-C: 프록시(입구) — 거부 경로 직접 주소 접근 거부 (Q1)', () => {
  it('TC-B422-C-01: SHIPPER가 /finance 요청 → 허용 루트로 리다이렉트', async () => {
    const decision = await authGuard(makeRequest('/ko/finance'), makeSupabaseResponse(), {} as any, makeUser(USER_ROLES.SHIPPER, 'SHIPPER'));
    expect(decision?.redirectUrl).toBe('/ko/orders');
  });

  it('TC-B422-C-02: AGENCY_SHIPPER가 /settlement 요청 → 리다이렉트', async () => {
    const decision = await authGuard(makeRequest('/ko/settlement'), makeSupabaseResponse(), {} as any, makeUser(USER_ROLES.AGENCY_SHIPPER, 'AGENCY'));
    expect(decision?.redirectUrl).toBe('/ko/agency');
  });

  it('TC-B422-C-03: CORPORATE가 /billing/invoice 요청 → 리다이렉트', async () => {
    const decision = await authGuard(makeRequest('/ko/billing/invoice'), makeSupabaseResponse(), {} as any, makeUser(USER_ROLES.CORPORATE, 'SHIPPER'));
    expect(decision?.redirectUrl).toBe('/ko/orders');
  });

  it('TC-B422-C-04: INDIVIDUAL가 /finance 하위 화면 요청 → 리다이렉트', async () => {
    const decision = await authGuard(makeRequest('/ko/finance/daily-billing'), makeSupabaseResponse(), {} as any, makeUser(USER_ROLES.INDIVIDUAL, 'SHIPPER'));
    expect(decision?.redirectUrl).toBe('/ko/orders');
  });

  it('TC-B422-C-05: 허용 경로는 리다이렉트 없다 (프록시 통과)', async () => {
    const shipperOnOrders = await authGuard(makeRequest('/ko/orders'), makeSupabaseResponse(), {} as any, makeUser(USER_ROLES.SHIPPER, 'SHIPPER'));
    expect(shipperOnOrders).toBeNull();
    const corporateOnShipper = await authGuard(makeRequest('/ko/shipper/statements'), makeSupabaseResponse(), {} as any, makeUser(USER_ROLES.CORPORATE, 'SHIPPER'));
    expect(corporateOnShipper).toBeNull();
    const individualOnUpsRates = await authGuard(makeRequest('/ko/shipper/ups-rates'), makeSupabaseResponse(), {} as any, makeUser(USER_ROLES.INDIVIDUAL, 'SHIPPER'));
    expect(individualOnUpsRates).toBeNull();
  });

  it('TC-B422-C-06: 다른 역할의 프록시 동작은 바뀌지 않는다 (판정 기준 5·Q4)', async () => {
    // 플랫폼 관리자는 기존과 같이 거부 경로도 통과
    const admin = await authGuard(makeRequest('/ko/finance'), makeSupabaseResponse(), {} as any, makeUser(USER_ROLES.ADMIN, 'PLATFORM'));
    expect(admin).toBeNull();
    // AGENCY는 기존 허용 경로 그대로
    const agency = await authGuard(makeRequest('/ko/agency'), makeSupabaseResponse(), {} as any, makeUser(USER_ROLES.AGENCY, 'AGENCY'));
    expect(agency).toBeNull();
    // AGENCY는 거부 경로에서 기존 화이트리스트대로 리다이렉트(역할 분기 전과 동일한 결과)
    const agencyFinance = await authGuard(makeRequest('/ko/finance'), makeSupabaseResponse(), {} as any, makeUser(USER_ROLES.AGENCY, 'AGENCY'));
    expect(agencyFinance?.redirectUrl).toBe('/ko/agency');
  });
});

describe('TC-B422-D: 화면 계층 — denyShipperTargetRoute (Q4)', () => {
  it.each(TARGET_ROLES)('%s: 거부 경로 페이지에서 리다이렉트가 호출된다', (role) => {
    h.redirect.mockImplementation(() => {
      throw new Error('NEXT_REDIRECT');
    });
    expect(() => denyShipperTargetRoute({ role })).toThrow('NEXT_REDIRECT');
    expect(h.redirect).toHaveBeenCalledWith('/');
  });

  it('TC-B422-D-01: 다른 역할은 통과(false)한다', () => {
    expect(denyShipperTargetRoute({ role: USER_ROLES.AGENCY })).toBe(false);
    expect(denyShipperTargetRoute({ role: USER_ROLES.ADMIN })).toBe(false);
    expect(denyShipperTargetRoute(null)).toBe(false);
    expect(h.redirect).not.toHaveBeenCalled();
  });

  it('TC-B422-D-02: 화주 청구서(허용 경로) 페이지 가드는 4역할을막지 않는다', () => {
    // STATEMENT_ROUTES.shipper는 /shipper(허용) 영역 — 목표표 4역할이 이용 역할에 포함돼야 한다
    for (const role of TARGET_ROLES) {
      expect(STATEMENT_ROUTES.shipper.roles, role).toContain(role);
    }
    // 거부 영역(finance)의 가드는 4역할을 포함하지 않는다
    for (const role of TARGET_ROLES) {
      expect(STATEMENT_ROUTES.finance.roles, role).not.toContain(role);
    }
  });
});

describe('TC-B422-E: 서버 액션 계층 — validateUserAction({ denyShipperTargetRoles }) (Q4)', () => {
  function mockSession(role: string | null) {
    h.createClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-1', email: 'x@x.kr' } }, error: null }) },
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: role ? { id: 'u-1', role, org_id: 'org-1' } : null, error: null }),
    });
  }

  it.each(TARGET_ROLES)('%s: 거부 경로 액션 호출 시 권한 오류로 거부된다', async (role) => {
    mockSession(role);
    await expect(validateUserAction({ denyShipperTargetRoles: true })).rejects.toThrow('Unauthorized access');
  });

  it('TC-B422-E-01: 다른 역할은 기존대로 통과한다', async () => {
    mockSession(USER_ROLES.AGENCY);
    const ctx = await validateUserAction({ denyShipperTargetRoles: true });
    expect(ctx.profile.role).toBe(USER_ROLES.AGENCY);
  });

  it('TC-B422-E-02: 옵션을 주지 않는 기존 호출(허용 경로 액션)은 화주 역할도 통과한다', async () => {
    mockSession(USER_ROLES.CORPORATE);
    const ctx = await validateUserAction();
    expect(ctx.profile.role).toBe(USER_ROLES.CORPORATE);
  });
});

describe('TC-B422-F: 판정 기준 6 — 권한 설정 화면 경로 카탈로그', () => {
  it('TC-B422-F-01: 목표표의 모든 경로가 카탈로그에 등재돼 있다', () => {
    const goalPaths = [
      '/orders', '/tracking', '/voc', '/support', '/mypage', '/address-book',
      '/shipper', '/ups-rates', '/billing/invoice', '/finance', '/settlement',
    ];
    const catalog = ALL_RESOURCE_PATHS.map((e) => e.path);
    for (const p of goalPaths) {
      expect(catalog, p).toContain(p);
    }
  });
});

describe('TC-B422-G: 판정 기준 9 — 소속 조직이 없는 계정은 범위 밖 데이터를 보지 못한다', () => {
  it('TC-B422-G-01: 소속 없는 화주 역할은 본인 조직 필터(org 없음)로 조회하고 빈 결과를 받는다', async () => {
    const queryChain: any = {};
    const eqCalls: Array<[string, unknown]> = [];
    queryChain.select = () => queryChain;
    queryChain.neq = () => queryChain;
    queryChain.order = () => queryChain;
    queryChain.eq = (col: string, val: unknown) => {
      eqCalls.push([col, val]);
      return queryChain;
    };
    queryChain.single = () =>
      Promise.resolve({
        data: { id: 'u-1', role: USER_ROLES.SHIPPER, org_id: null },
        error: null,
      });
    queryChain.then = (resolve: any, reject: any) =>
      Promise.resolve({ data: [], error: null }).then(resolve, reject);

    h.createClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u-1', email: 'x@x.kr' } }, error: null }) },
      from: vi.fn().mockReturnValue(queryChain),
      select: () => queryChain,
      single: vi.fn().mockResolvedValue({ data: { id: 'u-1', role: USER_ROLES.SHIPPER, org_id: null }, error: null }),
    });

    const { getShipperInvoices } = await import('@/app/actions/finance/shipper-invoices');
    const rows = await getShipperInvoices();

    // 본인 조직 필터가 적용되고(org_id 없음 = 어떤 조직 데이터도 반환하지 않음) 결과는 빈 목록
    expect(eqCalls).toContainEqual(['billed_org_id', null]);
    expect(rows).toEqual([]);
  });
});
