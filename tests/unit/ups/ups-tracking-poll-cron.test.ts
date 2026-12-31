import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/app/actions/misc/monitoring', () => ({
  logClientError: vi.fn().mockResolvedValue({ data: 1, error: null }),
}));

const mockTrackData = {
  server_hawbcode: 'TRACK123',
  destination_country: 'JP',
  track_status: 'DL',
  track_status_name: 'Delivered',
  signatory_name: 'TANAKA',
  details: [
    { track_occur_date: '2026-07-21 10:00', track_location: 'Tokyo', track_description: 'Delivered' },
  ],
};

const pollTrackingMock = vi.fn().mockResolvedValue(mockTrackData);
const storeTrackingEventsMock = vi.fn().mockResolvedValue(undefined);

vi.mock('@/lib/shxk/tracking', () => ({
  pollTracking: (...args: any[]) => pollTrackingMock(...args),
  storeTrackingEvents: (...args: any[]) => storeTrackingEventsMock(...args),
  isDelivered: (status: string) => status === 'DL',
}));

function createChainableMock(returnValue: any) {
  const chain: any = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.limit = vi.fn().mockReturnValue(chain);
  chain.maybeSingle = vi.fn().mockResolvedValue(returnValue);
  chain.update = vi.fn().mockReturnValue(chain);
  chain.then = vi.fn().mockImplementation((resolve: any) => resolve(returnValue));
  return chain;
}

const ordersQueryResult = { data: [{ id: 'order-1' }], error: null };
const emptyOrdersResult = { data: [], error: null };
const labelResult = { data: { id: 'label-1', tracking_number: 'TRACK123' } };

const fromMock = vi.fn();
vi.mock('@/utils/supabase/server', () => ({
  createAdminClient: vi.fn(),
}));

import { createAdminClient } from '@/utils/supabase/server';
import { GET, POST } from '@/app/api/cron/ups-tracking-poll/route';

const CRON_SECRET = 'test-secret';
const BEARER = { Authorization: `Bearer ${CRON_SECRET}` };
const handlers = { GET, POST };

function setupWorkEnv() {
  vi.stubEnv('CRON_SECRET', CRON_SECRET);
  (createAdminClient as any).mockResolvedValue({ from: fromMock });
  fromMock.mockImplementation((table: string) => {
    if (table === 'zen_orders') return createChainableMock(ordersQueryResult);
    if (table === 'zen_ups_labels') return createChainableMock(labelResult);
    if (table === 'zen_ups_tracking_events') return createChainableMock({ data: [], error: null });
    if (table === 'zen_tracking_configs') return createChainableMock({ error: null });
    return createChainableMock({ error: null });
  });
}

function makeReq(method: string, headers: Record<string, string>) {
  return new Request('http://localhost/api/cron/ups-tracking-poll', { method, headers });
}

describe('TASK-B-444: UPS Tracking Poll Cron Bearer 인증 (Issue #1765)', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    delete process.env.CRON_SECRET;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.CRON_SECRET;
  });

  it('TC-B444-UPS-01: GET + 올바른 Bearer → 200, 작업 수행(DB 조회 호출)', async () => {
    setupWorkEnv();
    const res = await GET(makeReq('GET', BEARER));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect((createAdminClient as any).mock.calls.length).toBe(1);
    expect(fromMock).toHaveBeenCalledWith('zen_orders');
  });

  it('TC-B444-UPS-02: POST + 올바른 Bearer → 200, 작업 수행(DB 조회 호출)', async () => {
    setupWorkEnv();
    const res = await POST(makeReq('POST', BEARER));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect((createAdminClient as any).mock.calls.length).toBe(1);
    expect(fromMock).toHaveBeenCalledWith('zen_orders');
  });

  it.each(['GET', 'POST'] as const)(
    'TC-B444-UPS-03(%s): 헤더 없음 → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      const res = await handlers[m](makeReq(m, {}));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(fromMock.mock.calls.length).toBe(0);
    }
  );

  it.each(['GET', 'POST'] as const)(
    'TC-B444-UPS-04(%s): 틀린 Bearer → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      const res = await handlers[m](makeReq(m, { Authorization: 'Bearer wrong-secret' }));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(fromMock.mock.calls.length).toBe(0);
    }
  );

  it.each(['GET', 'POST'] as const)(
    'TC-B444-UPS-05(%s): x-vercel-cron 헤더만 → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      const res = await handlers[m](makeReq(m, { 'x-vercel-cron': '1' }));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(fromMock.mock.calls.length).toBe(0);
    }
  );

  it.each(['GET', 'POST'] as const)(
    'TC-B444-UPS-06(%s): x-api-key 헤더만 → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      const res = await handlers[m](makeReq(m, { 'x-api-key': CRON_SECRET }));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(fromMock.mock.calls.length).toBe(0);
    }
  );

  it.each(['GET', 'POST'] as const)(
    'TC-B444-UPS-07(%s): 서버 CRON_SECRET 미설정 + Authorization: Bearer → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      delete process.env.CRON_SECRET;
      const res = await handlers[m](makeReq(m, { Authorization: 'Bearer ' }));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(fromMock.mock.calls.length).toBe(0);
    }
  );
});

describe('TC-ISS635-E02: UPS Tracking Poll Cron 로직', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    vi.stubEnv('CRON_SECRET', CRON_SECRET);
    setupWorkEnv();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('IN_TRANSIT UPS 오더를 폴링하고 결과 반환', async () => {
    const res = await POST(makeReq('POST', BEARER));
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.polled).toBeGreaterThanOrEqual(0);
    expect(body.delivered).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(body.errors)).toBe(true);
  });

  it('IN_TRANSIT UPS 오더가 없으면 polled:0 반환', async () => {
    fromMock.mockImplementation((table: string) => {
      if (table === 'zen_orders') return createChainableMock(emptyOrdersResult);
      return createChainableMock({ error: null });
    });
    const res = await POST(makeReq('POST', BEARER));
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.polled).toBe(0);
  });
});
