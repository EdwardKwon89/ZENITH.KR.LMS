import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/app/actions/misc/monitoring', () => ({
  logClientError: vi.fn().mockResolvedValue({ data: 1, error: null }),
}));

const fromMock = vi.fn();
vi.mock('@/utils/supabase/server', () => ({
  createAdminClient: vi.fn(),
}));

import { createAdminClient } from '@/utils/supabase/server';
import { GET, POST } from '@/app/api/cron/pricing-schedule-apply/route';

const CRON_SECRET = 'test-secret';
const BEARER = { Authorization: `Bearer ${CRON_SECRET}` };
const handlers = { GET, POST };

function makeChain(result: any) {
  const chain: any = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.lte = vi.fn().mockReturnValue(chain);
  chain.lt = vi.fn().mockReturnValue(chain);
  chain.not = vi.fn().mockReturnValue(chain);
  chain.then = vi.fn().mockImplementation((resolve: any) => resolve(result));
  return chain;
}

function setupWorkEnv() {
  vi.stubEnv('CRON_SECRET', CRON_SECRET);
  (createAdminClient as any).mockResolvedValue({ from: fromMock });
  fromMock.mockImplementation(() => makeChain({ data: [], error: null }));
}

function makeReq(method: string, headers: Record<string, string>) {
  return new Request('http://localhost/api/cron/pricing-schedule-apply', { method, headers });
}

describe('TASK-B-444: UPS 요금 예약 적용 Cron Bearer 인증 (Issue #1765)', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    delete process.env.CRON_SECRET;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    delete process.env.CRON_SECRET;
  });

  it('TC-B444-PSA-01: GET + 올바른 Bearer → 200, 작업 수행(DB 조회 호출)', async () => {
    setupWorkEnv();
    const res = await GET(makeReq('GET', BEARER));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect((createAdminClient as any).mock.calls.length).toBe(1);
    expect(fromMock).toHaveBeenCalledWith('zen_ups_pricing_schedule');
  });

  it('TC-B444-PSA-02: POST + 올바른 Bearer → 200, 작업 수행(DB 조회 호출)', async () => {
    setupWorkEnv();
    const res = await POST(makeReq('POST', BEARER));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect((createAdminClient as any).mock.calls.length).toBe(1);
    expect(fromMock).toHaveBeenCalledWith('zen_ups_pricing_schedule');
  });

  it.each(['GET', 'POST'] as const)(
    'TC-B444-PSA-03(%s): 헤더 없음 → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      const res = await handlers[m](makeReq(m, {}));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(fromMock.mock.calls.length).toBe(0);
    }
  );

  it.each(['GET', 'POST'] as const)(
    'TC-B444-PSA-04(%s): 틀린 Bearer → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      const res = await handlers[m](makeReq(m, { Authorization: 'Bearer wrong-secret' }));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(fromMock.mock.calls.length).toBe(0);
    }
  );

  it.each(['GET', 'POST'] as const)(
    'TC-B444-PSA-05(%s): x-vercel-cron 헤더만 → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      const res = await handlers[m](makeReq(m, { 'x-vercel-cron': '1' }));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(fromMock.mock.calls.length).toBe(0);
    }
  );

  it.each(['GET', 'POST'] as const)(
    'TC-B444-PSA-06(%s): x-api-key 헤더만 → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      const res = await handlers[m](makeReq(m, { 'x-api-key': CRON_SECRET }));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(fromMock.mock.calls.length).toBe(0);
    }
  );

  it.each(['GET', 'POST'] as const)(
    'TC-B444-PSA-07(%s): 서버 CRON_SECRET 미설정 + Authorization: Bearer → 401, 작업 0회',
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
