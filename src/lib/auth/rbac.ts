/**
 * 🔐 ZENITH RBAC Engine (rbac.ts)
 * 8대 표준 역할 및 메뉴 접근 권한을 관리하는 중앙 브레인입니다.
 */

import { cache } from 'react';

export const USER_ROLES = {
  ZENITH_SUPER_ADMIN: 'ZENITH_SUPER_ADMIN',
  ADMIN: 'ADMIN',
  SUB_ADMIN: 'SUB_ADMIN',
  MANAGER: 'MANAGER',
  OPERATOR: 'OPERATOR',
  CARRIER: 'CARRIER',
  CUSTOMS_BROKER: 'CUSTOMS_BROKER',
  DELIVERY_AGENT: 'DELIVERY_AGENT',
  AGENCY: 'AGENCY',
  AGENCY_SHIPPER: 'AGENCY_SHIPPER',
  SHIPPER: 'SHIPPER',
  CORPORATE: 'CORPORATE',
  INDIVIDUAL: 'INDIVIDUAL',
  USER: 'USER',
} as const;

export type UserRole = keyof typeof USER_ROLES;

/** 화주 계열 역할 — 정산 확정 섹션 소유 판정 등에서 화주 계층(SHIPPER tier)을 인정하는 역할.
 *  선례(shipper-invoices.ts의 shipperRoles)와 같은 화주 계열이나, TASK-B-415(Jaison 7373108910 ·
 *  Aiden 정정 18:1x)의 목표 상태 결과표에는 `INDIVIDUAL`가 없으므로 **제외**한다 —
 *  INDIVIDUAL는 개인 화주로 조직(org_id) 소속 판정이 성립하지 않는 경로가 별도라, 조직 일치
 *  조건과 함께 쓰면 판정이 무의미해진다(설계 판단: 목표 상태 표에 없으면 제외 — 근거는 task file).
 *  포함이 필요해지면 이 상수만 바꾼다(선례와의 복제 금지 — 공용 정의). */
export const SHIPPER_FAMILY_ROLES = [
  USER_ROLES.SHIPPER,
  USER_ROLES.CORPORATE,
  USER_ROLES.AGENCY_SHIPPER,
] as const;

export type ShipperFamilyRole = (typeof SHIPPER_FAMILY_ROLES)[number];

/** TASK-B-422 (Issue #1679, JSJung 확정 목표표): 경로 권한 정렬의 대상 화주 역할 4종.
 *  목표표에 `INDIVIDUAL`가 포함되고 `AGENCY`는 없으므로 SHIPPER_FAMILY_ROLES(정산 소유 판정용,
 *  INDIVIDUAL 제외)와 구성이 다르다 — 판정 기준 5에 따라 **SHIPPER_FAMILY_ROLES는 건드리지 않고**
 *  이 상수를 별도로 쓴다(공용 정의 복제 금지, 상수만 관리). */
export const SHIPPER_PATH_TARGET_ROLES = [
  USER_ROLES.SHIPPER,
  USER_ROLES.AGENCY_SHIPPER,
  USER_ROLES.CORPORATE,
  USER_ROLES.INDIVIDUAL,
] as const;

export type ShipperPathTargetRole = (typeof SHIPPER_PATH_TARGET_ROLES)[number];

/** TASK-B-427 (Issue #1695, 판별 기준 안 A — JSJung 확정 2026-12-06):
 *  법인 주소를 수정할 수 있는 역할 = 신규 법인 가입 시 부여 역할 6종
 *  (SHIPPER·CARRIER·AGENCY·CORPORATE·CUSTOMS_BROKER·DELIVERY_AGENT = ORG_TYPE_TO_ROLE 값)
 *  + 관리자(현행 법인정보 관리 허용 역할과의 교집합 유지).
 *  합류 구성원(MEMBER)·화주 대리점 계정(AGENCY_SHIPPER)·개인(INDIVIDUAL)은 제외 — 조회만.
 *  주소 외 법인정보 수정 권한(CORPORATE_MGMT_ROLES)은 바꾸지 않는다(현행 유지). */
export const CORPORATE_ADDRESS_EDIT_ROLES = [
  USER_ROLES.SHIPPER,
  USER_ROLES.CARRIER,
  USER_ROLES.AGENCY,
  USER_ROLES.CORPORATE,
  USER_ROLES.CUSTOMS_BROKER,
  USER_ROLES.DELIVERY_AGENT,
  USER_ROLES.ADMIN,
] as const;

/** 자기 법인 주소를 수정할 수 있는 역할인지 (안 A 판별 기준). */
export function canEditCorporateAddress(role: string | null | undefined): boolean {
  return (CORPORATE_ADDRESS_EDIT_ROLES as readonly string[]).includes(role || '');
}

/** TASK-B-422 (Issue #1679): 목표표의 거부 경로 최상위 접두사 — 프록시(입구)·화면·서버 액션 공용. */
export const DENIED_PATH_PREFIXES = ['/billing', '/finance', '/settlement'] as const;

/** 화주 4역할이 거부 경로에 있는지 판정한다 (경로는 로케일 접두사 제거본). */
export function isDeniedShipperPath(purePath: string): boolean {
  return DENIED_PATH_PREFIXES.some(
    (prefix) => purePath === prefix || purePath.startsWith(prefix + '/'),
  );
}

/** 화주 4역할 여부 판정 (role은 프로필/메타데이터의 역할 문자열). */
export function isShipperPathTargetRole(role: string | null | undefined): boolean {
  return (SHIPPER_PATH_TARGET_ROLES as readonly string[]).includes(role || '');
}

/**
 * 경로에서 다국어 접두사(예: /ko, /en)를 제거하여 정규화합니다.
 */
function normalizePath(path: string): string {
  if (!path) return '/';
  const segments = path.split('/').filter(Boolean);
  const locales = ['ko', 'en', 'zh', 'ja'];
  
  if (segments.length > 0 && locales.includes(segments[0])) {
    return '/' + segments.slice(1).join('/');
  }
  
  return path.startsWith('/') ? path : '/' + path;
}

/**
 * Fallback: Static Permissions (DB 연동 전 또는 장애 시 대비)
 */
export const STATIC_PERMISSIONS: Record<string, string[]> = {
  [USER_ROLES.ADMIN]: ['/master', '/admin', '/orders', '/logistics', '/billing', '/tracking', '/inventory', '/finance', '/settlement', '/voc', '/support', '/mypage', '/warehouse', '/address-book'],
  // Issue #605: Master Agency(SNTL) 전용 — 본인 관리 Sub-Agency의 원가 할인율만 RLS로 제한(zen_agency_pricing_policies_sub_admin_scoped). 플랫폼 공용 데이터(요율/조직 승인 등)는 서버 액션 가드에서 별도 차단.
  [USER_ROLES.SUB_ADMIN]: ['/admin/ups-rates', '/voc', '/support', '/mypage', '/address-book'],
  [USER_ROLES.MANAGER]: ['/orders', '/logistics', '/billing', '/reports', '/tracking', '/inventory', '/finance', '/settlement', '/voc', '/support', '/mypage', '/warehouse', '/admin/ups-rates', '/address-book'],
  [USER_ROLES.OPERATOR]: ['/orders', '/logistics', '/tracking', '/voc', '/support', '/mypage', '/address-book'],
  [USER_ROLES.CARRIER]: ['/logistics/delivery', '/orders/assigned', '/admin/transport-costs', '/admin/rates', '/voc', '/support', '/mypage', '/address-book'],
  [USER_ROLES.CUSTOMS_BROKER]: ['/admin/customs-rates', '/orders/assigned', '/tracking', '/voc', '/mypage', '/address-book'],
  [USER_ROLES.DELIVERY_AGENT]: ['/admin/delivery-rates', '/orders/assigned', '/tracking', '/voc', '/mypage', '/address-book'],
  [USER_ROLES.AGENCY]: ['/orders', '/ups-rates', '/agency', '/tracking', '/settlement', '/voc', '/mypage', '/address-book', '/warehouse'],
  [USER_ROLES.AGENCY_SHIPPER]: ['/orders', '/shipper', '/ups-rates', '/tracking', '/voc', '/support', '/mypage', '/address-book'],
  [USER_ROLES.SHIPPER]: ['/orders', '/shipper', '/ups-rates', '/tracking', '/voc', '/support', '/mypage', '/address-book'],
  // TASK-B-422 (Issue #1679, JSJung 목표표): 화주 4역할 경로 집합 통일 —
  //   허용 = /orders·/tracking·/voc·/support·/mypage·/address-book·/shipper(전체)·/ups-rates
  //   거부 = /billing/invoice·/finance·/settlement (프록시·화면·서버 액션 3계층에서 함께 거부)
  //   (목표 집합과 일치 여부를 확인한 뒤 필요한 역할만 값 변경 — 다른 역할은 불변)
  [USER_ROLES.CORPORATE]: ['/orders', '/tracking', '/voc', '/support', '/mypage', '/address-book', '/shipper', '/ups-rates'],
  [USER_ROLES.INDIVIDUAL]: ['/orders', '/tracking', '/voc', '/support', '/mypage', '/address-book', '/shipper', '/ups-rates'],
  [USER_ROLES.USER]: ['/dashboard', '/mypage', '/support', '/address-book'],
};

/**
 * 특정 경로(Path)에 대한 역할별 접근 권한을 검증합니다. (Sync version)
 * 주로 Client Component에서 UI 노출 여부를 결정할 때 사용합니다.
 */
export function checkPermission(
  role: string | null | undefined, 
  path: string, 
  allowedPaths?: string[]
): boolean {
  if (!role) return false;

  const normalizedPath = normalizePath(path);

  // 1. ZENITH_SUPER_ADMIN (Bypass) - 모든 권한 허용
  if (role === USER_ROLES.ZENITH_SUPER_ADMIN) {
    return true;
  }

  // 2. 미리 제공된 허용 경로 목록이 있는 경우 (Server -> Client 전달된 경우)
  if (allowedPaths && allowedPaths.length > 0) {
    return allowedPaths.some(ap => normalizedPath === ap || normalizedPath.startsWith(ap + '/'));
  }

  // 3. 공통 접근 가능 경로 (Common Access)
  const commonPaths = ['/dashboard', '/notifications', '/support', '/mypage'];
  if (normalizedPath === '/' || normalizedPath === '/dashboard' || commonPaths.some(cp => normalizedPath.startsWith(cp))) {
    return true;
  }

  // 4. Fallback: Static Permissions
  const allowed = STATIC_PERMISSIONS[role as UserRole] || [];
  return allowed.some(ap => normalizedPath === ap || normalizedPath.startsWith(ap + '/'));
}

/**
 * [Server-side] DB에서 역할별 권한 목록을 조회합니다. (Cached)
 */
export const getPermissionsByRole = cache(async (supabase: any, role: string): Promise<string[]> => {
  if (role === USER_ROLES.ZENITH_SUPER_ADMIN) return ['*'];
  
  const { data, error } = await supabase
    .from('zen_role_permissions')
    .select('path')
    .eq('role_code', role)
    .eq('is_allowed', true);

  if (error || !data || data.length === 0) {
    return STATIC_PERMISSIONS[role as UserRole] || [];
  }

  return data.map((p: any) => p.path);
});

/**
 * [Async] DB에서 역할별 권한을 조회하여 검증합니다. (Server Component용)
 */
export async function checkPermissionDB(supabase: any, role: string, path: string): Promise<boolean> {
  if (role === USER_ROLES.ZENITH_SUPER_ADMIN) return true;
  
  const allowedPaths = await getPermissionsByRole(supabase, role);
  return checkPermission(role, path, allowedPaths);
}

/**
 * 시스템의 모든 리소스 경로 목록입니다. (권한 설정 UI용)
 */
export const ALL_RESOURCE_PATHS = [
  { path: '/master', label: '기본 정보 (마스터)' },
  { path: '/admin', label: '관리자 전용 기능' },
  { path: '/orders', label: '운송 요청 관리' },
  // TASK-B-417 (Issue #1657, Aiden R-01): 화주 청구서 화면 — 저장(통째 대체) 시 행이 소실되지 않도록 카탈로그에 등재
  { path: '/shipper/statements', label: '청구서 (월 차수)' },
  // TASK-B-422 (Issue #1679, 판정 기준 6): 목표표의 경로 집합을 카탈로그에 모두 등재
  { path: '/shipper', label: '화주 화면 (전체)' },
  { path: '/billing/invoice', label: '화주 인보이스' },
  { path: '/mypage', label: '내 정보' },
  { path: '/address-book', label: '주소록' },
  { path: '/logistics', label: '물류/배송 관리' },
  { path: '/tracking', label: '통합 트래킹' },
  { path: '/inventory', label: '재고 관리' },
  { path: '/finance', label: '재무/정산 현황' },
  { path: '/settlement', label: '정산 처리' },
  { path: '/voc', label: 'VOC 관리' },
  { path: '/support', label: '고객지원' },
  { path: '/reports', label: '통계/보고서' },
  { path: '/admin/rates', label: '슬랩 구간율 (관리)' },
  { path: '/admin/transport-costs', label: '운송원가 (관리)' },
  { path: '/admin/organizations', label: '회원사 승인' },
  { path: '/admin/members', label: '회원 관리' },
  { path: '/admin/upgrade-requests', label: '등급 승급 심사' },
  { path: '/admin/customs', label: '통관 관리 (관리자)' },
  { path: '/admin/error-logs', label: '에러 로그 모니터링' },
  { path: '/admin/settings', label: '시스템 설정' },
  { path: '/admin/permissions', label: '권한 관리' },
  { path: '/agency', label: '대리점 관리' },
  { path: '/ups-rates', label: 'UPS 요율 조회' },
  { path: '/master/geo', label: '지리 정보' },
  { path: '/master-orders', label: '마스터 포장' },
  { path: '/notifications', label: '알림' },
];

