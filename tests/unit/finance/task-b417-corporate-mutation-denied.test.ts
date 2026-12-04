// TASK-B-417 (Issue #1657, Aiden 권장안 A 확정) — CORPORATE의 청구서 변형 액션 거부
// 설계 §6 검증 #3 (단위·변형 차단) + §5 거부 단언
// 목표 상태: CORPORATE는 목록·상세·Excel **조회 전용** — 생성·발행·취소·입금확인은 거부된다.
import { describe, it, expect, vi, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({
  role: 'CORPORATE' as string,
  orgId: 'org-corp-1' as string,
}));

vi.mock('@/lib/auth/guards', () => ({
  validateUserAction: vi.fn(async () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', role: state.role, org_id: state.orgId },
    supabase: {
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn(async () => ({ data: { type: 'SHIPPER' }, error: null })),
      })),
    },
  })),
}));
vi.mock('@/lib/i18n/action-error', () => ({ trError: vi.fn(async (k: string) => k) }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import {
  createBillingStatement,
  cancelBillingStatement,
  issueBillingStatement,
  confirmStatementPayment,
} from '@/app/actions/finance/billing-statements';

describe('TC-417-3: CORPORATE의 청구서 변형 액션 거부 (설계 §6 #3 · §5)', () => {
  beforeEach(() => {
    state.role = 'CORPORATE';
    state.orgId = 'org-corp-1';
    vi.clearAllMocks();
  });

  it('createBillingStatement(생성) → permission_denied', async () => {
    const r = await createBillingStatement({ orderIds: ['x'], roundNo: 1 } as any);
    expect(r.success).toBe(false);
    expect(r.error).toBe('permission_denied');
  });

  it('cancelBillingStatement(취소) → permission_denied', async () => {
    const r = await cancelBillingStatement('stmt-1');
    expect(r.success).toBe(false);
    expect(r.error).toBe('permission_denied');
  });

  it('issueBillingStatement(발행) → permission_denied', async () => {
    const r = await issueBillingStatement('stmt-1');
    expect(r.success).toBe(false);
    expect(r.error).toBe('permission_denied');
  });

  it('confirmStatementPayment(입금확인) → permission_denied', async () => {
    const r = await confirmStatementPayment('stmt-1', {} as any);
    expect(r.success).toBe(false);
    expect(r.error).toBe('permission_denied');
  });

  it('ISSUER_ROLES에 CORPORATE가 없다 — 되돌리기 구조 단언(권한을 넣으면 이 테스트가 깨진다)', async () => {
    // 위 4건이 전부 거부되는 근거는 CORPORATE가 발행자 역할 집합에 없다는 것이다.
    // 집합에 CORPORATE를 넣으면 4건 모두 다른 경로로 진행되어 error가 달라진다.
    const r = await createBillingStatement({ orderIds: ['x'], roundNo: 1 } as any);
    expect(r.error).toBe('permission_denied');
  });
});
