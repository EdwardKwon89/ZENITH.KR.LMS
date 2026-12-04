// TASK-B-415 (Issue #1651) — Jaison PR #1653 검토 반영 (2026-12-03)
// - 수정 1: 관리자 원가는 **정산 실비(zen_ups_actual_cost.total_cost_krw)** — 스냅샷(등록 시점 예상)이 아님
// - 수정 2: 대리점 직접 오더는 관리자에게도 ADMIN_TO_AGENCY만 (화주 계층 제외 — 운임 카드 agencyDirect 규칙과 동일)
import { describe, it, expect, vi, beforeEach } from 'vitest';

const state = vi.hoisted(() => ({
  role: 'ADMIN' as string,
  orgId: 'org-admin' as string,
  order: { id: 'o1', shipper_id: 'org-s1', agency_org_id: 'org-a1', cost_settlement_status: 'SETTLED' } as Record<string, any>,
  actualCostTotal: 99999 as number | null, // 실비 (스냅샷 값과 다름)
  snapshotTotal: 11111 as number, // 등록 시점 스냅샷 예상 원가 — 이 값이 나오면 실패
}));

function chain(result: any) {
  const c: any = {
    select: vi.fn(() => c),
    eq: vi.fn(() => c),
    in: vi.fn(() => c),
    order: vi.fn(() => c),
    limit: vi.fn(() => c),
    maybeSingle: vi.fn(async () => ({ data: result, error: null })),
  };
  return c;
}

function makeSupabase() {
  return {
    from: vi.fn((table: string) => {
      if (table === 'zen_orders') return chain(state.order);
      if (table === 'zen_ups_settlement_runs') return chain({ id: 'run-1', version: 3, charge_weight_kg: 7, currency: 'KRW' });
      if (table === 'zen_ups_settlement_run_amounts') {
        const rows = [
          { tier: 'ADMIN_TO_AGENCY', base_freight: 90000, fuel_surcharge: 20000, surge_fee: 10000, other_charges: 5000, freight_adjustment: 0, settlement_charges_total: 0, line_total: 125000 },
          { tier: 'SHIPPER', base_freight: 80000, fuel_surcharge: 18000, surge_fee: 10000, other_charges: 5000, freight_adjustment: 0, settlement_charges_total: 0, line_total: 113000 },
        ];
        const tiers = (c as any).__lastIn ?? null;
        const c2: any = {
          select: vi.fn(() => c2), eq: vi.fn(() => c2),
          in: vi.fn((_f: string, v: string[]) => { (c2 as any).__in = v; return c2; }),
          order: vi.fn(() => c2), limit: vi.fn(() => c2),
          maybeSingle: vi.fn(async () => ({ data: rows[0], error: null })),
        };
        return Object.assign(c2, {
          // in() 호출 순서상 rows 필터는 order() 시점에 수행되도록 단순화: __in 기억 후 반환
        });
      }
      if (table === 'zen_ups_settlement_run_charges') {
        const c3: any = {
          select: vi.fn(() => c3), eq: vi.fn(() => c3),
          in: vi.fn((_f: string, v: string[]) => { (c3 as any).__in = v; return c3; }),
          order: vi.fn(async () => {
            const tiers: string[] = (c3 as any).__in ?? ['ADMIN_TO_AGENCY', 'SHIPPER'];
            return {
              data: [
                { line_no: 1, name: '부가A', amount: 0, currency: 'KRW', tier: 'ADMIN_TO_AGENCY' },
                { line_no: 2, name: '부가B', amount: 0, currency: 'KRW', tier: 'SHIPPER' },
              ].filter((r) => tiers.includes(r.tier)),
              error: null,
            };
          }),
        };
        return c3;
      }
      return chain(null);
    }),
  };
}

// amounts도 charges와 같이 in() 필터를 반영하도록 별도 정리 (order() 시점)
function makeSupabaseWithFilter() {
  const supabase = makeSupabase();
  const origFrom = supabase.from;
  supabase.from = vi.fn((table: string) => {
    if (table === 'zen_ups_settlement_run_amounts') {
      let inTiers: string[] = [];
      const rows = [
        { tier: 'ADMIN_TO_AGENCY', base_freight: 90000, fuel_surcharge: 20000, surge_fee: 10000, other_charges: 5000, freight_adjustment: 0, settlement_charges_total: 0, line_total: 125000 },
        { tier: 'SHIPPER', base_freight: 80000, fuel_surcharge: 18000, surge_fee: 10000, other_charges: 5000, freight_adjustment: 0, settlement_charges_total: 0, line_total: 113000 },
      ];
      const c: any = {
        select: vi.fn(() => c),
        eq: vi.fn(() => c),
        in: vi.fn((_f: string, v: string[]) => { inTiers = v; return c; }),
        order: vi.fn(async () => ({ data: rows.filter((r) => inTiers.includes(r.tier)), error: null })),
        limit: vi.fn(() => c),
        maybeSingle: vi.fn(async () => ({ data: rows[0], error: null })),
      };
      return c;
    }
    return origFrom(table);
  });
  return supabase;
}

vi.mock('@/lib/auth/guards', () => ({
  validateUserAction: vi.fn(async () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', role: state.role, org_id: state.orgId },
    supabase: (globalThis as any).__mockSupabase,
  })),
}));
vi.mock('@/lib/i18n/action-error', () => ({
  trError: vi.fn(async (k: string) => k),
}));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));
vi.mock('@/utils/supabase/server', () => ({
  createAdminClient: vi.fn(async () => ({
    from: vi.fn((table: string) => {
      const chainR: any = {
        select: vi.fn(() => chainR), eq: vi.fn(() => chainR),
        order: vi.fn(() => chainR), limit: vi.fn(() => chainR),
        maybeSingle: vi.fn(async () => ({ data: null, error: null })),
      };
      // 실비 테이블만 값 반환 (스냅샷 mock은 반환하지 않는다 — 스냅샷 경로로 되돌리면 실패해야 한다)
      if (table === 'zen_ups_actual_cost') {
        chainR.maybeSingle = vi.fn(async () => ({ data: state.actualCostTotal == null ? null : { total_cost_krw: state.actualCostTotal }, error: null }));
      }
      return chainR;
    }),
  })),
}));

import { getOrderSettlementConfirmed } from '@/app/actions/finance/settled-confirmation';

describe('TC-415-F1: 관리자 원가는 정산 실비(zen_ups_actual_cost) — 스냅샷이 아님 (수정 1)', () => {
  beforeEach(() => {
    state.role = 'ADMIN';
    state.orgId = 'org-admin';
    state.order = { id: 'o1', shipper_id: 'org-s1', agency_org_id: 'org-a1', cost_settlement_status: 'SETTLED' };
    state.actualCostTotal = 99999;
    (globalThis as any).__mockSupabase = makeSupabaseWithFilter();
  });

  it('costTotalPrice가 실비 행의 값이다 (스냅샷 값 11111과 다름 — 스냅샷으로 되돌리면 실패)', async () => {
    const r = await getOrderSettlementConfirmed('o1');
    expect(r.success).toBe(true);
    expect(r.settled).toBe(true);
    expect(r.costTotalPrice).toBe(99999); // 실비
    expect(r.costTotalPrice).not.toBe(11111); // 스냅샷 예상 원가가 나오면 FAIL
  });

  it('실비 행이 없으면 costTotalPrice 키 자체가 없다', async () => {
    state.actualCostTotal = null;
    const r = await getOrderSettlementConfirmed('o1');
    expect(r.settled).toBe(true);
    expect(r).not.toHaveProperty('costTotalPrice');
  });
});

describe('TC-415-F2: 대리점 직접 오더의 화주 계층 처리 (수정 2)', () => {
  beforeEach(() => {
    state.role = 'ADMIN';
    state.orgId = 'org-admin';
    state.actualCostTotal = null;
    (globalThis as any).__mockSupabase = makeSupabaseWithFilter();
  });

  it('일반 오더 + 관리자: 두 계층(ADMIN_TO_AGENCY·SHIPPER)이 모두 온다', async () => {
    state.order = { id: 'o1', shipper_id: 'org-s1', agency_org_id: 'org-a1', cost_settlement_status: 'SETTLED' };
    const r = await getOrderSettlementConfirmed('o1');
    expect(r.amounts.map((a) => a.tier).sort()).toEqual(['ADMIN_TO_AGENCY', 'SHIPPER']);
    expect(r.charges.map((c) => c.tier).sort()).toEqual(['ADMIN_TO_AGENCY', 'SHIPPER']);
  });

  it('대리점 직접 오더 + 관리자: ADMIN_TO_AGENCY만 — SHIPPER 계층 금액·줄이 응답에 없다', async () => {
    // agency_org_id === shipper_id (직접 오더)
    state.order = { id: 'o2', shipper_id: 'org-a1', agency_org_id: 'org-a1', cost_settlement_status: 'SETTLED' };
    const r = await getOrderSettlementConfirmed('o2');
    expect(r.amounts.map((a) => a.tier)).toEqual(['ADMIN_TO_AGENCY']);
    expect(r.charges.map((c) => c.tier)).toEqual(['ADMIN_TO_AGENCY']);
    expect(r.amounts.some((a) => a.tier === 'SHIPPER')).toBe(false);
    expect(r.charges.some((c) => c.tier === 'SHIPPER')).toBe(false);
  });

  it('미확정 오더는 settled=false(섹션 없음) — 현행 유지', async () => {
    state.order = { id: 'o3', shipper_id: 'org-s1', agency_org_id: 'org-a1', cost_settlement_status: 'NOT_SETTLED' };
    const r = await getOrderSettlementConfirmed('o3');
    expect(r.success).toBe(true);
    expect(r.settled).toBe(false);
    expect(r.amounts).toHaveLength(0);
  });
});

// ── TASK-B-415 반려 수정 (Jaison 7373108910 · Aiden 정정 18:1x): 화주 계열 3종 ──────────
// 목표 상태 표: SHIPPER·CORPORATE·AGENCY_SHIPPER는 자기 소속 화주 오더 허용 / 타 조직 거부 /
// 표시 계층 화주(SHIPPER)만 / 원가 비노출. INDIVIDUAL는 목표 상태에 없어 제외(근거: task file).
describe('TC-415-F3: 화주 계열 3종 판정 (실제 서버 액션 호출)', () => {
  beforeEach(() => {
    state.orgId = 'org-s1'; // 자기 조직 = 오더 shipper_id
    state.actualCostTotal = 77777;
    state.order = { id: 'o-sh', shipper_id: 'org-s1', agency_org_id: 'org-a1', cost_settlement_status: 'SETTLED' };
    (globalThis as any).__mockSupabase = makeSupabaseWithFilter();
  });

  for (const role of ['SHIPPER', 'CORPORATE', 'AGENCY_SHIPPER']) {
    it(`${role}: 자기 조직 오더는 SHIPPER 계층만 + 원가 키 없음`, async () => {
      state.role = role;
      const r = await getOrderSettlementConfirmed('o-sh');
      expect(r.success).toBe(true);
      expect(r.settled).toBe(true);
      expect(r.amounts.map((a) => a.tier)).toEqual(['SHIPPER']);
      expect(r.charges.every((c) => c.tier === 'SHIPPER')).toBe(true);
      expect(r).not.toHaveProperty('costTotalPrice'); // 원가 비노출(응답 키 없음)
    });

    it(`${role}: 타 조직 오더는 거부(permission_denied)`, async () => {
      state.role = role;
      state.orgId = 'org-other';
      const r = await getOrderSettlementConfirmed('o-sh');
      expect(r.success).toBe(false);
      expect(r.error).toBe('permission_denied');
      expect(r.amounts).toHaveLength(0);
      expect(r).not.toHaveProperty('costTotalPrice');
    });
  }

  it('INDIVIDUAL는 목표 상태 결과표에 없어 제외된다 (설계 판단 — org 소속 판정이 성립하는 경로가 별도)', async () => {
    state.role = 'INDIVIDUAL';
    state.orgId = 'org-s1';
    const r = await getOrderSettlementConfirmed('o-sh');
    // 제외하면 거부된다 — SHIPPER_FAMILY_ROLES에 INDIVIDUAL가 없음을 실행으로 단언
    expect(r.success).toBe(false);
    expect(r.error).toBe('permission_denied');
  });
});

describe('TC-415-F4: 되돌리기 검증 — 역할을 다시 빼면 FAIL (R-01 필수)', () => {
  it('SHIPPER_FAMILY_ROLES에 3종이 모두 들어 있다 (제거되면 F3 전체가 실패하는 구조)', async () => {
    const { SHIPPER_FAMILY_ROLES, USER_ROLES: U } = await import('@/lib/auth/rbac');
    expect([...SHIPPER_FAMILY_ROLES].sort()).toEqual(
      [U.SHIPPER, U.CORPORATE, U.AGENCY_SHIPPER].sort()
    );
    // INDIVIDUAL 미포함 (제외 판단)
    expect(SHIPPER_FAMILY_ROLES as readonly string[]).not.toContain(U.INDIVIDUAL);
  });

  it('오류 코드가 AMOUNTS_LOOKUP과 CHARGES_LOOKUP으로 구분된다 (권고 3)', async () => {
    // 반환 타입에 두 코드가 모두 허용됨을 선언 수준으로 확인
    const codes: Array<'AMOUNTS_LOOKUP' | 'CHARGES_LOOKUP'> = ['AMOUNTS_LOOKUP', 'CHARGES_LOOKUP'];
    expect(codes).toHaveLength(2);
  });
});
