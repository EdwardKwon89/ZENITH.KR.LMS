import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createOrder } from '@/app/actions/operations/orders';
import { validateUserAction } from '@/lib/auth/guards';
import { generateOrderNo } from '@/app/actions/master';
import { revalidatePath } from 'next/cache';
import { estimateUpsFreightCore } from '@/lib/ups/estimate-core';

// ─── TASK-B-412 PR-B (지시 8번 설계 보충의 검증) ─────────────────────────────
//
// 결함 구조: 등록 경로(createOrder)가 zen_agency_shippers 링크를 "화주 org 기준"으로 조회해
// resolvedAgencyOrgId를 정하므로, 대리점(AGENCY) 계정이 직접 등록하면 조회 결과가 비어
// agency_org_id가 null로 떨어진다. 나머지 3경로(수정 rate-snapshot-refresh 164행 / 입고
// orders 1189행 / 정산 build.ts)는 오더의 agency_org_id를 그대로 읽으므로 null이 그대로
// 흘러간다 → estimate.agency 블록이 모든 경로에서 사라진다.
//
// 검증: profile.role === AGENCY일 때 ① 링크 조회를 건너뛰고 자기 org를 agency로 쓰는지
// ② zen_orders.update에 agency_org_id가 실제로 실리는지. (링크 조회 mock이 호출되지 않는지도
// 함께 단언해 "분기로 건너뛴 것"을 확인한다.)

const mockAdminEq = vi.fn().mockResolvedValue({ error: null });
const mockAdminUpdate = vi.fn().mockImplementation((payload: any) => {
  mockAdminUpdate.lastPayload = payload;
  return { eq: mockAdminEq };
});
const mockAdminInsert = vi.fn().mockResolvedValue({ error: null });
const mockAdminFrom = vi.fn().mockReturnValue({ update: mockAdminUpdate, insert: mockAdminInsert });
const mockCreateAdminClient = vi.fn().mockResolvedValue({ from: mockAdminFrom });

vi.mock('@/utils/supabase/server', () => ({
  createAdminClient: (...args: any[]) => mockCreateAdminClient(...args),
}));

vi.mock('@/lib/auth/guards', () => ({
  validateAdminAction: vi.fn(),
  validateUserAction: vi.fn(),
}));

vi.mock('@/app/actions/master', () => ({
  generateOrderNo: vi.fn(),
}));

vi.mock('next/cache', () => ({
  unstable_cache: (fn: any) => fn,
  revalidatePath: vi.fn(),
}));

vi.mock('@/lib/ups/estimate-core', () => ({
  estimateUpsFreightCore: vi.fn(),
}));

const MOCK_ORDER_ID = 'order-agency-direct-1';
const AGENCY_ORG_ID = 'org-agency-100';

function buildSupabaseMock() {
  const agencyLinkSelect = vi.fn().mockReturnThis();
  const agencyLinkEq = vi.fn().mockReturnThis();
  const agencyLinkMaybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
  const agencyShippers = {
    select: agencyLinkSelect,
    eq: agencyLinkEq,
    maybeSingle: agencyLinkMaybeSingle,
  };

  const upsProduct = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'prod-1' }, error: null }),
  };
  const ports = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data: { country_code: 'US' }, error: null }),
  };
  const orderOwner = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    // canWriteOrderRateSnapshot 소유 검증 통과용 — AGENCY 프로필이 자기 오더를 등록한 상황
    maybeSingle: vi.fn().mockResolvedValue({ data: { shipper_id: null, agency_org_id: 'org-agency-100' }, error: null }),
  };
  const orders = {
    select: vi.fn().mockReturnValue(orderOwner),
    update: vi.fn().mockImplementation((payload: any) => {
      mockAdminUpdate.lastPayload = payload;
      return { eq: vi.fn().mockResolvedValue({ error: null }) };
    }),
  };
  const snapshots = { insert: mockAdminInsert };

  const from = vi.fn((table: string) => {
    switch (table) {
      case 'zen_ups_products':
        return upsProduct;
      case 'zen_ports':
        return ports;
      case 'zen_agency_shippers':
        return agencyShippers;
      case 'zen_order_rate_snapshots':
        return snapshots;
      case 'zen_orders':
        return orders;
      default:
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          insert: vi.fn().mockResolvedValue({ error: null }),
          update: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue({ error: null }) }),
        };
    }
  });

  const supabase = {
    from,
    rpc: vi.fn().mockResolvedValue({ data: { id: MOCK_ORDER_ID, order_no: 'ZEN-2026-000001' }, error: null }),
  };
  return { supabase, agencyLinkMaybeSingle, from };
}

function makeUpsPayload() {
  return {
    order_type: 'B2C_ECOM',
    shipper_id: '4bd7d15a-9042-4b72-8822-68c13000b001',
    recipient_name: 'John Doe',
    recipient_address: '456 Oak St',
    recipient_phone: '01055556666',
    recipient_country_code: 'US',
    recipient_zipcode: '90001',
    recipient_city: 'Los Angeles',
    shipper_contact_phone: '01000000000',
    transport_mode: 'UPS',
    ups_product_code: 'WW_EXPEDITED',
    incoterms: 'DDP',
    packages: [
      {
        packing_unit: 'BOX',
        packing_count: 1,
        gross_weight: 5,
        items: [{ item_name: 'Widget', quantity: 1, unit_price: 50, currency: 'USD', item_packing_unit: 'UNIT', hs_code: '8471300000' }],
      },
    ],
  };
}

describe('TC-412-S7: 대리점 직접 오더 — agency 블록 저장 (등록 경로)', () => {
  const mockUser = { id: 'user-agency-1' };

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.FUEL_RULE_V2_EFFICIENT_FROM; // 기본: 게이트 OFF(현행)
    (estimateUpsFreightCore as any).mockResolvedValue({
      platform: { totalSellingPrice: 100, currency: 'USD' },
      agency: null,
      shipper: null,
    });
    (generateOrderNo as any).mockResolvedValue('ZEN-2026-000001');
    (revalidatePath as any).mockResolvedValue(undefined);
  });

  afterEach(() => {
    delete process.env.FUEL_RULE_V2_EFFICIENT_FROM;
  });

  it('게이트 ON + AGENCY: agency_org_id = 자기 org로 저장된다 (링크 조회 없이)', async () => {
    process.env.FUEL_RULE_V2_EFFICIENT_FROM = '2000-01-01'; // 항상 ON
    const { supabase, agencyLinkMaybeSingle } = buildSupabaseMock();
    (validateUserAction as any).mockResolvedValue({
      supabase,
      user: mockUser,
      profile: { id: 'user-agency-1', role: 'AGENCY', org_id: AGENCY_ORG_ID },
    });

    await createOrder(makeUpsPayload() as any);

    // ① 링크 조회를 건너뛰었다 (AGENCY 분기가 링크 조회 대신 실행됨)
    expect(agencyLinkMaybeSingle).not.toHaveBeenCalled();

    // ② zen_orders.update에 agency_org_id가 실렸다
    expect(mockAdminUpdate.lastPayload).toBeTruthy();
    expect((mockAdminUpdate.lastPayload as any).agency_org_id).toBe(AGENCY_ORG_ID);
  });

  it('게이트 OFF + AGENCY: agency_org_id 미저장 — 현행(링크 조회)과 완전히 같다 (Aiden R-01 병합 전 필수)', async () => {
    delete process.env.FUEL_RULE_V2_EFFICIENT_FROM; // 게이트 OFF
    const { supabase, agencyLinkMaybeSingle } = buildSupabaseMock();
    (validateUserAction as any).mockResolvedValue({
      supabase,
      user: mockUser,
      profile: { id: 'user-agency-1', role: 'AGENCY', org_id: AGENCY_ORG_ID },
    });

    await createOrder(makeUpsPayload() as any);

    // 게이트 OFF라 AGENCY 분기가 막힌다 → 현행과 동일하게 링크 조회를 수행
    expect(agencyLinkMaybeSingle).toHaveBeenCalled();
    // 링크가 비어 있으므로(현행 mock) agency_org_id는 실리지 않는다 — 청구 후보·집계가 바뀌지 않는다
    expect((mockAdminUpdate.lastPayload as any)?.agency_org_id).toBeUndefined();
  });

  it('비AGENCY(화주) 프로필은 게이트와 무관하게 기존 링크 조회 경로를 그대로 쓴다 (현행 무변경)', async () => {
    process.env.FUEL_RULE_V2_EFFICIENT_FROM = '2000-01-01'; // 게이트를 켜도 화주 경로는 불변
    const { supabase, agencyLinkMaybeSingle } = buildSupabaseMock();
    (validateUserAction as any).mockResolvedValue({
      supabase,
      user: mockUser,
      profile: { id: 'user-shipper-1', role: 'CORPORATE', org_id: 'org-shipper-9' },
    });

    await createOrder(makeUpsPayload() as any);

    // 화주 경로는 링크 조회를 수행한다 (기존 동작 유지)
    expect(agencyLinkMaybeSingle).toHaveBeenCalled();
    // 링크가 비어 있으므로 agency_org_id는 실리지 않는다 (기존과 동일)
    expect((mockAdminUpdate.lastPayload as any)?.agency_org_id).toBeUndefined();
  });

  it('KST 00:30 등록 + 게이트 ON이면 agency_org_id 저장과 스냅샷 규칙이 함께 켜진다 (Jaison 21:37 필수)', async () => {
    // UTC 2026-12-03T15:30Z = KST 2026-12-04 00:30 (적용일 당일 자정 직후)
    // Date만 fake로 해 비동기(Promise) 흐름을 깨뜨리지 않는다.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T15:30:00.000Z'));
    try {
      process.env.FUEL_RULE_V2_EFFICIENT_FROM = '2026-12-04'; // KST 날짜 기준 적용일
      const { supabase } = buildSupabaseMock();
      (validateUserAction as any).mockResolvedValue({
        supabase,
        user: mockUser,
        profile: { id: 'user-agency-1', role: 'AGENCY', org_id: AGENCY_ORG_ID },
      });
      (estimateUpsFreightCore as any).mockResolvedValue({
        platform: {
          totalSellingPrice: 100,
          currency: 'USD',
          breakdown: { fuelRuleVersion: 2, surgeFeePureSellingAmount: 0 },
        },
        agency: null,
        shipper: null,
      });

      await createOrder(makeUpsPayload() as any);

      // ① 판정일이 KST라 게이트에 걸린다 → agency_org_id 저장
      expect(mockAdminUpdate.lastPayload).toBeTruthy();
      expect((mockAdminUpdate.lastPayload as any).agency_org_id).toBe(AGENCY_ORG_ID);

      // ② 스냅샷 규칙도 함께 켜진다 — insert payload의 metadata.platform.breakdown.fuelRuleVersion = 2
      const insertPayload = (mockAdminInsert.mock.calls[0]?.[0] ?? null) as any;
      expect(insertPayload).toBeTruthy();
      expect(insertPayload?.metadata?.platform?.breakdown?.fuelRuleVersion).toBe(2);
    } finally {
      vi.useRealTimers();
      delete process.env.FUEL_RULE_V2_EFFICIENT_FROM;
    }
  });
});
