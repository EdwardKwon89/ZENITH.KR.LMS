import { describe, it, expect, vi, afterEach } from 'vitest';

// TASK-B-418 (Issue #1663): 출고확정일 헬퍼의 **최후 대체만 KST**임을 고정한다.
// 이력 분기·등록일 분기는 저장된 정산마감 기준일과의 일치를 위해 그대로 둔다(IMP-222).

import { getOrderReleasedDate } from '@/lib/orders/order-released-date';

function clientWith(row: { created_at: string } | null) {
  const chain: any = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    limit: () => chain,
    maybeSingle: async () => ({ data: row }),
  };
  return { from: () => chain };
}

afterEach(() => vi.useRealTimers());

describe('TASK-B-418 getOrderReleasedDate — 최후 대체 KST', () => {
  it('TC-418-20: 이력·등록일이 모두 없으면 오늘(KST)을 쓴다', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T16:30:00Z')); // UTC 12-03, KST 12-04
    const result = await getOrderReleasedDate(clientWith(null), 'order-1');
    expect(result).toBe('2026-12-04');
  });

  it('TC-418-21: 출고확정 이력이 있으면 그 날짜(UTC 슬라이스)를 그대로 쓴다', async () => {
    const result = await getOrderReleasedDate(clientWith({ created_at: '2026-11-20T23:30:00Z' }), 'order-1');
    expect(result).toBe('2026-11-20');
  });

  it('TC-418-22: 이력이 없고 등록일이 있으면 등록일(UTC 슬라이스)을 그대로 쓴다', async () => {
    const result = await getOrderReleasedDate(clientWith(null), 'order-1', '2026-11-10T10:00:00Z');
    expect(result).toBe('2026-11-10');
  });
});
