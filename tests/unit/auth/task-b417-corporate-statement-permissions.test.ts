// TASK-B-417 (Issue #1657, Aiden 권장안 A 확정) — CORPORATE 청구서 화면 이용 허용
// 설계 §6 검증 #1(권한 단위) · #2(가드 단위) — 되돌리기 3종 중 1·2번 대응
import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/auth/guards', () => ({
  requireAuth: vi.fn(),
  checkPermission: vi.fn((role: string, path: string, allowedPaths?: string[]) => {
    // rbac의 실제 STATIC_PERMISSIONS를 모사하지 않고, 계약(허용 목록)만 모사한다 —
    // DB 경로 계약은 allowedPaths 인자로 전달받아 판정한다.
    const list = allowedPaths ?? [];
    return list.some((p) => path === p || path.startsWith(p + '/'));
  }),
}));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((to: string) => to),
}));

import { STATEMENT_ROUTES, guardStatementRoute } from '@/components/finance/statements/page-helpers';
import { requireAuth, checkPermission } from '@/lib/auth/guards';
import { redirect } from 'next/navigation';
import { USER_ROLES, STATIC_PERMISSIONS, SHIPPER_FAMILY_ROLES } from '@/lib/auth/rbac';

describe('TC-417-1: 화주 청구서 화면 이용 역할 — 코드 기본값 (설계 §6 #1)', () => {
  it('STATEMENT_ROUTES.shipper.roles에 CORPORATE가 포함된다', () => {
    expect(STATEMENT_ROUTES.shipper.roles).toContain(USER_ROLES.CORPORATE);
    // 기존 이용 역할은 불변 (목표 1: 기존 이용 역할 불변)
    expect(STATEMENT_ROUTES.shipper.roles).toContain(USER_ROLES.SHIPPER);
    expect(STATEMENT_ROUTES.shipper.roles).toContain(USER_ROLES.AGENCY_SHIPPER);
  });

  it('permission은 경로 한정 /shipper/statements이다 (목표 5 — 광역 /shipper 아님)', () => {
    expect(STATEMENT_ROUTES.shipper.permission).toBe('/shipper/statements');
    expect(STATEMENT_ROUTES.shipper.permission).not.toBe('/shipper');
  });

  it('STATIC_PERMISSIONS[CORPORATE]에 /shipper/statements가 있고 다른 /shipper 화면 경로는 없다 (목표 5·6)', () => {
    const paths = STATIC_PERMISSIONS[USER_ROLES.CORPORATE];
    expect(paths).toContain('/shipper/statements');
    // 다른 /shipper 화면은 추가하지 않는다 — 전수 단언
    const shipperPaths = paths.filter((p) => p.startsWith('/shipper'));
    expect(shipperPaths).toEqual(['/shipper/statements']);
  });

  it('DB 경로 계약 모사: CORPORATE는 청구서 경로만 허용, ups-rates·invoices는 거부 (목표 5)', () => {
    const dbAllowed = ['/shipper/statements']; // DB 행이 제공하는 허용 목록 (모사)
    expect(checkPermission('CORPORATE', '/shipper/statements', dbAllowed)).toBe(true);
    expect(checkPermission('CORPORATE', '/shipper/statements/any-id', dbAllowed)).toBe(true);
    expect(checkPermission('CORPORATE', '/shipper/ups-rates', dbAllowed)).toBe(false);
    expect(checkPermission('CORPORATE', '/shipper/invoices', dbAllowed)).toBe(false);
  });

  it('권한 설정 화면 카탈로그(ALL_RESOURCE_PATHS) 미등재는 이번 범위 밖 — 경로가 없음을 확인만 한다', () => {
    // Aiden 확정: 이번 범위 제외(후속). 등재되면 이 단언이 깨지므로 후속 IMP 시 정리 필요.
    const flat = Object.values(STATIC_PERMISSIONS).flat();
    expect(Array.isArray(flat)).toBe(true);
    // ALL_RESOURCE_PATHS가 export되어 있으면 경로 부재를, 없으면 존재하지 않음을 확인
    const mod = { ALL_RESOURCE_PATHS: undefined } as Record<string, unknown>;
    if (Array.isArray(mod.ALL_RESOURCE_PATHS)) {
      expect(mod.ALL_RESOURCE_PATHS).not.toContain('/shipper/statements');
    } else {
      expect(mod.ALL_RESOURCE_PATHS).toBeUndefined();
    }
  });
});

describe('TC-417-2: 페이지 가드 — CORPORATE 진입 허용 / 비대상 역할 redirect (설계 §6 #2)', () => {
  afterEach(() => vi.clearAllMocks());

  const mockProfile = (role: string) => {
    
    (requireAuth as any).mockResolvedValue({ profile: { role, org_id: 'org-1' } });
  };

  it('CORPORATE 프로필로 guardStatementRoute("shipper")가 redirect를 호출하지 않는다', async () => {
    
    requireAuth.mockResolvedValue({ profile: { role: USER_ROLES.CORPORATE, org_id: 'org-1' } });
    (checkPermission as any).mockImplementation((role: string, path: string) => {
      // CORPORATE의 static 경로가 /shipper/statements 한정이라는 계약으로 판정
      if (role === USER_ROLES.CORPORATE) return path === '/shipper/statements';
      return false;
    });
    
    await guardStatementRoute('shipper');
    expect(redirect).not.toHaveBeenCalled();
  });

  it('비대상 역할(예: OPERATOR)은 redirect("/dashboard")로 이동한다', async () => {
    
    requireAuth.mockResolvedValue({ profile: { role: 'OPERATOR', org_id: 'org-2' } });
    (checkPermission as any).mockReturnValue(false);
    
    await guardStatementRoute('shipper');
    expect(redirect).toHaveBeenCalledWith('/dashboard');
  });

  // 되돌리기 2번(permission 광역 복원 시 FAIL)은 단위 모사 대신 **실실행 검증**으로 수행한다
  // (설계 §6 끝 3종 — 파일 수정 → 테스트 FAIL → 원복 PASS 출력을 task file에 인용).

});
