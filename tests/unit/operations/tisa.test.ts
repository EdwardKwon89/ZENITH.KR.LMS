import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getOrderRateSnapshot } from '@/app/actions/operations/tisa';
import { validateUserAction } from '@/lib/auth/guards';

vi.mock('@/lib/auth/guards', () => ({ validateUserAction: vi.fn(), checkPermission: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

import { checkPermission } from '@/lib/auth/guards';

function makeQuery() {
  const chain: any = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    single: vi.fn(),
    maybeSingle: vi.fn(),
    insert: vi.fn().mockReturnThis(),
    then: vi.fn(),
  };
  return chain;
}

describe('TC-TISA: getOrderRateSnapshot', () => {
  let mockSupabase: any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabase = { from: vi.fn(() => makeQuery()), rpc: vi.fn() };

    (validateUserAction as any).mockResolvedValue({
      user: { id: 'user-001', role: 'ADMIN' },
      profile: { id: 'user-001', role: 'ADMIN', org_id: 'org-001' },
      supabase: mockSupabase,
    });
    (checkPermission as any).mockReturnValue(true);
  });

  it('TC-TISA-01: metadata 포함된 스냅샷 조회 시 metadata 필드 반환', async () => {
    const metadata = { platform: { totalSellingPrice: 526236.81, breakdown: { baseFreight: 500000 } } };
    // getOrderRateSnapshot calls from() 3 times: snapshot, rateCard, weight
    const qSnap = makeQuery();
    qSnap.maybeSingle.mockResolvedValueOnce({
      data: {
        id: 'snap-001', rate_card_id: 'rc-001', applied_unit_price: 50000,
        applied_currency: 'KRW', applied_rule: 'AUTO', snapshot_at: '2026-07-01T00:00:00Z',
        is_manual: false, override_reason: null, carrier_cost_amount: null,
        platform_fee_amount: null, metadata,
      },
      error: null,
    });
    const qRate = makeQuery();
    qRate.maybeSingle.mockResolvedValueOnce({
      data: { valid_from: '2026-01-01T00:00:00Z', valid_until: null },
      error: null,
    });
    // TASK-B-412 PR-E: order을 항상 조회한다(역할별 블록 판정용 shipper_id·agency_org_id)
    const qOrder = makeQuery();
    qOrder.maybeSingle.mockResolvedValueOnce({
      data: { created_at: '2026-01-01T00:00:00Z', shipper_id: 'org-shipper-1', agency_org_id: 'org-agency-1' },
      error: null,
    });
    const qWeight = makeQuery();
    qWeight.eq.mockReturnValueOnce(Promise.resolve({
      data: [{ gross_weight: 10 }], error: null,
    }));

    mockSupabase.from
      .mockReturnValueOnce(qSnap)
      .mockReturnValueOnce(qRate)
      .mockReturnValueOnce(qOrder)
      .mockReturnValueOnce(qWeight);

    const result = await getOrderRateSnapshot('order-001');
    expect(result).not.toBeNull();
    expect(result!.metadata).toEqual(metadata);
    expect(result!.totalFreight).toBe(500000);
  });

  it('TC-TISA-02: metadata null인 스냅샷 — undefined 반환 (에러 없음)', async () => {
    const qSnap = makeQuery();
    qSnap.maybeSingle.mockResolvedValueOnce({
      data: {
        id: 'snap-002', rate_card_id: 'rc-001', applied_unit_price: 30000,
        applied_currency: 'KRW', applied_rule: 'AUTO', snapshot_at: '2026-07-01T00:00:00Z',
        is_manual: false, override_reason: null, carrier_cost_amount: null,
        platform_fee_amount: null, metadata: null,
      },
      error: null,
    });
    const qRate = makeQuery();
    qRate.maybeSingle.mockResolvedValueOnce({
      data: { valid_from: '2026-01-01T00:00:00Z', valid_until: null },
      error: null,
    });
    // TASK-B-412 PR-E: order을 항상 조회한다(역할별 블록 판정용 shipper_id·agency_org_id)
    const qOrder = makeQuery();
    qOrder.maybeSingle.mockResolvedValueOnce({
      data: { created_at: '2026-01-01T00:00:00Z', shipper_id: 'org-shipper-1', agency_org_id: 'org-agency-1' },
      error: null,
    });
    const qWeight = makeQuery();
    qWeight.eq.mockReturnValueOnce(Promise.resolve({
      data: [{ gross_weight: 5 }], error: null,
    }));

    mockSupabase.from
      .mockReturnValueOnce(qSnap)
      .mockReturnValueOnce(qRate)
      .mockReturnValueOnce(qOrder)
      .mockReturnValueOnce(qWeight);

    const result = await getOrderRateSnapshot('order-002');
    expect(result).not.toBeNull();
    expect(result!.metadata).toBeUndefined();
  });

  it('TC-TISA-03: 스냅샷 없음 — null 반환', async () => {
    const qSnap = makeQuery();
    qSnap.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    const qRoute = makeQuery();
    qRoute.maybeSingle.mockResolvedValueOnce({ data: null, error: null });

    mockSupabase.from
      .mockReturnValueOnce(qSnap)
      .mockReturnValueOnce(qRoute);

    const result = await getOrderRateSnapshot('order-003');
    expect(result).toBeNull();
  });

  it('TC-TISA-04: select 쿼리에 metadata 컬럼 포함 확인', async () => {
    const qSnap = makeQuery();
    qSnap.maybeSingle.mockResolvedValueOnce({
      data: {
        id: 'snap-004', rate_card_id: 'rc-001', applied_unit_price: 100,
        applied_currency: 'USD', applied_rule: 'AUTO', snapshot_at: '2026-07-01T00:00:00Z',
        is_manual: false, override_reason: null, carrier_cost_amount: null,
        platform_fee_amount: null, metadata: { test: true },
      },
      error: null,
    });
    const qRate = makeQuery();
    qRate.maybeSingle.mockResolvedValueOnce({
      data: { valid_from: '2026-01-01T00:00:00Z', valid_until: null },
      error: null,
    });
    // TASK-B-412 PR-E: order을 항상 조회한다(역할별 블록 판정용 shipper_id·agency_org_id)
    const qOrder = makeQuery();
    qOrder.maybeSingle.mockResolvedValueOnce({
      data: { created_at: '2026-01-01T00:00:00Z', shipper_id: 'org-shipper-1', agency_org_id: 'org-agency-1' },
      error: null,
    });
    const qWeight = makeQuery();
    qWeight.eq.mockReturnValueOnce(Promise.resolve({
      data: [{ gross_weight: 1 }], error: null,
    }));

    mockSupabase.from
      .mockReturnValueOnce(qSnap)
      .mockReturnValueOnce(qRate)
      .mockReturnValueOnce(qOrder)
      .mockReturnValueOnce(qWeight);

    await getOrderRateSnapshot('order-004');
    const selectArg = qSnap.select.mock.calls[0][0];
    expect(selectArg).toContain('metadata');
    expect(mockSupabase.from).toHaveBeenCalledWith('zen_order_rate_snapshots');
  });

  it('TC-TISA-05: 비관리자는 base table의 metadata만 조회한다 — 원가 컬럼 미선택 + 역할별 필터로 원가·타계층 키 제거 (PR-E)', async () => {
    (checkPermission as any).mockReturnValue(false);
    // 대리점(AGENCY) 프로필로 재정의 — 역할별 필터가 agency 블록만 남기는지 검증
    (validateUserAction as any).mockResolvedValue({
      user: { id: 'user-agency' },
      profile: { id: 'user-agency', role: 'AGENCY', org_id: 'org-agency-1' },
      supabase: mockSupabase,
    });
    const metadata = { platform: { totalSellingPrice: 150000 }, agency: { agencySellingPrice: 140000 } };
    const qSnap = makeQuery();
    qSnap.maybeSingle.mockResolvedValueOnce({
      data: {
        id: 'snap-005', rate_card_id: 'rc-005', applied_unit_price: 150000,
        applied_currency: 'KRW', applied_rule: 'UPS_3TIER', snapshot_at: '2026-11-22T00:00:00Z',
        is_manual: false, override_reason: null, metadata,
      },
      error: null,
    });
    const qRate = makeQuery();
    qRate.maybeSingle.mockResolvedValueOnce({
      data: { valid_from: '2026-01-01T00:00:00Z', valid_until: null },
      error: null,
    });
    // TASK-B-412 PR-E: order을 항상 조회한다(역할별 블록 판정용 shipper_id·agency_org_id)
    const qOrder = makeQuery();
    qOrder.maybeSingle.mockResolvedValueOnce({
      data: { created_at: '2026-01-01T00:00:00Z', shipper_id: 'org-shipper-1', agency_org_id: 'org-agency-1' },
      error: null,
    });
    const qWeight = makeQuery();
    qWeight.eq.mockReturnValueOnce(Promise.resolve({
      data: [{ gross_weight: 2 }], error: null,
    }));

    mockSupabase.from
      .mockReturnValueOnce(qSnap)
      .mockReturnValueOnce(qRate)
      .mockReturnValueOnce(qOrder)
      .mockReturnValueOnce(qWeight);

    const result = await getOrderRateSnapshot('order-005');
    // PR-E: safe view 대신 base table에서 metadata만 select (원가 컬럼 미포함 — DEF-157 취지 유지)
    expect(mockSupabase.from).toHaveBeenCalledWith('zen_order_rate_snapshots');
    const selectArg = qSnap.select.mock.calls[0][0] as string;
    expect(selectArg).not.toContain('carrier_cost_amount');
    expect(selectArg).not.toContain('platform_fee_amount');
    expect(result).not.toBeNull();
    expect(result!.carrierCostAmount).toBeUndefined();
    expect(result!.platformFeeAmount).toBeUndefined();
    // 역할별 필터: 비관리자 경로에서 자기 계층 블록(agency)만 남고 platform은 제거된다 (TC-412-E1·E2와 연결)
    expect(result!.metadata).toHaveProperty('agency');
    expect(result!.metadata).not.toHaveProperty('platform');
    expect(JSON.stringify(result!.metadata)).not.toMatch(/Cost/i);
  });

  // ── Aiden R-01 (PR #1639) 필수 1: 소유 검증 실패 시 metadata 비움 ──────────
  function setupSnapshotWithMeta(metadata: Record<string, any>) {
    const qSnap = makeQuery();
    qSnap.maybeSingle.mockResolvedValueOnce({
      data: {
        id: 'snap-own', rate_card_id: 'rc-own', applied_unit_price: 100,
        applied_currency: 'KRW', applied_rule: 'UPS_3TIER', snapshot_at: '2026-11-22T00:00:00Z',
        is_manual: false, override_reason: null, metadata,
      },
      error: null,
    });
    const qRate = makeQuery();
    qRate.maybeSingle.mockResolvedValueOnce({ data: { valid_from: '2026-01-01T00:00:00Z', valid_until: null }, error: null });
    const qWeight = makeQuery();
    qWeight.eq.mockReturnValueOnce(Promise.resolve({ data: [{ gross_weight: 1 }], error: null }));
    return { qSnap, qRate, qWeight };
  }

  it('TC-TISA-06: 소유 검증 실패 — 다른 조직의 대리점은 metadata가 비어 있다 (Aiden R-01 필수 1)', async () => {
    (checkPermission as any).mockReturnValue(false);
    const metadata = { platform: { totalSellingPrice: 100 }, agency: { agencySellingPrice: 90 } };
    const { qSnap, qRate, qWeight } = setupSnapshotWithMeta(metadata);
    const qOrder = makeQuery();
    // 오더의 agency_org_id와 프로필 org_id가 다르다 (다른 조직의 대리점)
    qOrder.maybeSingle.mockResolvedValueOnce({
      data: { created_at: '2026-01-01T00:00:00Z', shipper_id: 'org-shipper-9', agency_org_id: 'org-agency-other' },
      error: null,
    });
    (validateUserAction as any).mockResolvedValue({
      user: { id: 'user-agency-other' },
      profile: { id: 'user-agency-other', role: 'AGENCY', org_id: 'org-agency-1' },
      supabase: mockSupabase,
    });
    mockSupabase.from
      .mockReturnValueOnce(qSnap).mockReturnValueOnce(qRate)
      .mockReturnValueOnce(qOrder).mockReturnValueOnce(qWeight);

    const result = await getOrderRateSnapshot('order-own-1');
    expect(result).not.toBeNull(); // 스냅샷 자체는 조회됐다
    expect(result!.metadata).toBeUndefined(); // 소유 불일치 → 아무것도 반환하지 않음
  });

  it('TC-TISA-07: 소유 검증 실패 — 오더 조회 자체가 안 되면 metadata가 비어 있다 (Aiden R-01 필수 1)', async () => {
    (checkPermission as any).mockReturnValue(false);
    const metadata = { platform: { totalSellingPrice: 100 }, shipper: { finalFreight: 90 } };
    const { qSnap, qRate, qWeight } = setupSnapshotWithMeta(metadata);
    const qOrder = makeQuery();
    qOrder.maybeSingle.mockResolvedValueOnce({ data: null, error: null }); // 접근 불가 → 조회 결과 없음
    (validateUserAction as any).mockResolvedValue({
      user: { id: 'user-stranger' },
      profile: { id: 'user-stranger', role: 'SHIPPER', org_id: 'org-stranger' },
      supabase: mockSupabase,
    });
    mockSupabase.from
      .mockReturnValueOnce(qSnap).mockReturnValueOnce(qRate)
      .mockReturnValueOnce(qOrder).mockReturnValueOnce(qWeight);

    const result = await getOrderRateSnapshot('order-own-2');
    expect(result).not.toBeNull();
    expect(result!.metadata).toBeUndefined();
  });
});
