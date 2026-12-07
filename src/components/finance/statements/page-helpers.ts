import 'server-only';

// TASK-B-361 (Issue #1367) — 3경로 서버 페이지 공통 가드/설정.
// 조회 범위·버튼 노출은 서버가 역할로 결정해 props로 내려준다(UI 숨김만으로 권한 통제하지 않음).
import { redirect } from 'next/navigation';
import { requireAuth } from '@/lib/auth/guards';
import { checkPermission, USER_ROLES } from '@/lib/auth/rbac';

export type StatementArea = 'finance' | 'agency' | 'shipper';

export interface StatementRouteConfig {
  basePath: string;
  permission: string;
  roles: string[];
  canCreate: boolean;
  allowAdhoc: boolean;
  /** 원가 정산 표시 권한(Admin) — 현재 S1·S2 화면 미구현으로 안내 문구 분기에만 사용. */
  canSettleOrders: boolean;
}

export const STATEMENT_ROUTES: Record<StatementArea, StatementRouteConfig> = {
  finance: {
    basePath: '/finance/statements',
    permission: '/finance',
    roles: [USER_ROLES.ADMIN, USER_ROLES.ZENITH_SUPER_ADMIN],
    canCreate: true,
    // 설계 §6-5d: Admin 수기 화주 청구는 범위 외 (등록 조직만)
    allowAdhoc: false,
    canSettleOrders: true,
  },
  agency: {
    basePath: '/agency/statements',
    permission: '/agency',
    roles: [USER_ROLES.AGENCY],
    canCreate: true,
    allowAdhoc: true,
    canSettleOrders: false,
  },
  shipper: {
    basePath: '/shipper/statements',
    // TASK-B-417 (Issue #1657, Aiden 권장안 A 확정): 화주 청구서 화면 이용 역할에 CORPORATE 추가.
    // permission을 `/shipper` 광역이 아닌 **경로 한정**으로 바꾼다 — 목표 5(다른 /shipper 화면
    // 이용 역할 불변)와 목표 6(코드 기본값·DB 설정 양쪽 일치)을 같은 변경으로 충족한다.
    permission: '/shipper/statements',
    // TASK-B-422 (Issue #1679): 목표표는 `/shipper (화주 화면 전체) 허용`을 네 역할 모두에 적용 —
    //   B-417의 3역할(INDIVIDUAL 제외)에서 목표표 기준 4역할로 확장한다(Q3: 표가 범위 결정을 대체).
    roles: [USER_ROLES.SHIPPER, USER_ROLES.AGENCY_SHIPPER, USER_ROLES.CORPORATE, USER_ROLES.INDIVIDUAL],
    canCreate: false,
    allowAdhoc: false,
    canSettleOrders: false,
  },
};

export async function guardStatementRoute(area: StatementArea) {
  const { profile } = await requireAuth();
  const cfg = STATEMENT_ROUTES[area];
  if (!profile || !cfg.roles.includes(profile.role) || !checkPermission(profile.role, cfg.permission)) {
    redirect('/dashboard');
  }
  return { profile, cfg };
}
