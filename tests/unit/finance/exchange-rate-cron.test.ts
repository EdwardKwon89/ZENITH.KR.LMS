import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/lib/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

vi.mock('@/utils/supabase/server', () => ({
  createAdminClient: vi.fn(),
}));

vi.mock('@/app/actions/misc/monitoring', () => ({
  logClientError: vi.fn().mockResolvedValue({ data: 1, error: null }),
}));

import { createAdminClient } from '@/utils/supabase/server';
import { fetchKoreaEximRate, GET, POST } from '@/app/api/cron/exchange-rate-sync/route';

const CRON_SECRET = 'test-secret';
const BEARER = { Authorization: `Bearer ${CRON_SECRET}` };
const handlers = { GET, POST };

function makeChain(result: any) {
  const chain: any = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.upsert = vi.fn().mockResolvedValue(result);
  return chain;
}

function setupWorkEnv() {
  vi.stubEnv('CRON_SECRET', CRON_SECRET);
  vi.stubEnv('KOREAEXIM_API_KEY', 'test-exim-key');
  global.fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: vi.fn().mockResolvedValue([
      { cur_unit: 'USD', deal_bas_r: '1,380.00' },
      { cur_unit: 'HKD', deal_bas_r: '175.00' },
    ]),
  });
  (createAdminClient as any).mockResolvedValue({
    from: vi.fn().mockReturnValue(makeChain({ error: null })),
  });
}

function makeReq(method: string, headers: Record<string, string>) {
  return new Request('http://localhost/api/cron/exchange-rate-sync', { method, headers });
}

describe('TASK-B-444: 환율 수집 Cron Bearer 인증 (Issue #1765)', () => {
  const realFetch = global.fetch;

  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    global.fetch = realFetch;
    delete process.env.CRON_SECRET;
    delete process.env.KOREAEXIM_API_KEY;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    global.fetch = realFetch;
    delete process.env.CRON_SECRET;
    delete process.env.KOREAEXIM_API_KEY;
  });

  it('TC-999-EXR-C6: 인증 헤더 없으면 401, 작업 미수행', async () => {
    setupWorkEnv();
    const res = await POST(makeReq('POST', {}));
    expect(res.status).toBe(401);
    expect((createAdminClient as any).mock.calls.length).toBe(0);
  });

  it('TC-999-EXR-C7: KOREAEXIM_API_KEY 미설정이어도 Bearer 인증 통과 시 200 스킵', async () => {
    vi.stubEnv('CRON_SECRET', CRON_SECRET);
    const res = await POST(makeReq('POST', BEARER));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.skipped).toBe('KOREAEXIM_API_KEY not configured');
    expect((createAdminClient as any).mock.calls.length).toBe(0);
  });

  it('TC-B444-EXR-01: GET + 올바른 Bearer → 200, 작업 수행(DB upsert 호출)', async () => {
    setupWorkEnv();
    const res = await GET(makeReq('GET', BEARER));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect((createAdminClient as any).mock.calls.length).toBe(1);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('TC-B444-EXR-02: POST + 올바른 Bearer → 200, 작업 수행(DB upsert 호출)', async () => {
    setupWorkEnv();
    const res = await POST(makeReq('POST', BEARER));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect((createAdminClient as any).mock.calls.length).toBe(1);
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it.each(['GET', 'POST'] as const)(
    'TC-B444-EXR-03(%s): 헤더 없음 → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      const res = await handlers[m](makeReq(m, {}));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(global.fetch).toHaveBeenCalledTimes(0);
    }
  );

  it.each(['GET', 'POST'] as const)(
    'TC-B444-EXR-04(%s): 틀린 Bearer → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      const res = await handlers[m](makeReq(m, { Authorization: 'Bearer wrong-secret' }));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(global.fetch).toHaveBeenCalledTimes(0);
    }
  );

  it.each(['GET', 'POST'] as const)(
    'TC-B444-EXR-05(%s): x-vercel-cron 헤더만 → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      const res = await handlers[m](makeReq(m, { 'x-vercel-cron': '1' }));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(global.fetch).toHaveBeenCalledTimes(0);
    }
  );

  it.each(['GET', 'POST'] as const)(
    'TC-B444-EXR-06(%s): x-api-key 헤더만 → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      const res = await handlers[m](makeReq(m, { 'x-api-key': CRON_SECRET }));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(global.fetch).toHaveBeenCalledTimes(0);
    }
  );

  it.each(['GET', 'POST'] as const)(
    'TC-B444-EXR-07(%s): 서버 CRON_SECRET 미설정 + Authorization: Bearer → 401, 작업 0회',
    async (m) => {
      setupWorkEnv();
      delete process.env.CRON_SECRET;
      const res = await handlers[m](makeReq(m, { Authorization: 'Bearer ' }));
      expect(res.status).toBe(401);
      expect((createAdminClient as any).mock.calls.length).toBe(0);
      expect(global.fetch).toHaveBeenCalledTimes(0);
    }
  );
});

describe('TASK-B-257: 환율 수집 Cron / KoreaExim 파싱 (Issue #999)', () => {
  const realFetch = global.fetch;

  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    global.fetch = realFetch;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    global.fetch = realFetch;
  });

  it('TC-999-EXR-C1: deal_bas_r 콤마 제거 후 수치 파싱', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue([
        { cur_unit: 'USD', deal_bas_r: '1,382.50' },
        { cur_unit: 'JPY(100)', deal_bas_r: '900.00' },
      ]),
    });

    const rate = await fetchKoreaEximRate('test-key', '2026-08-09');
    expect(rate).toBe(1382.5);
  });

  it('TC-999-EXR-C2: USD 행 없음 → null', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue([{ cur_unit: 'JPY(100)', deal_bas_r: '900.00' }]),
    });

    const rate = await fetchKoreaEximRate('test-key', '2026-08-09');
    expect(rate).toBeNull();
  });

  it('TC-999-EXR-C3: result=2 (고시 없음) → null', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue([{ cur_unit: 'USD', result: 2, deal_bas_r: '0' }]),
    });

    const rate = await fetchKoreaEximRate('test-key', '2026-08-09');
    expect(rate).toBeNull();
  });

  it('TC-999-EXR-C4: 비정상 응답(비배열) → null', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ error: 'NODATA' }),
    });

    const rate = await fetchKoreaEximRate('test-key', '2026-08-09');
    expect(rate).toBeNull();
  });

  it('TC-999-EXR-C5: searchdate 하이픈 제거 (YYYYMMDD)', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue([{ cur_unit: 'USD', deal_bas_r: '1,380' }]),
    });

    await fetchKoreaEximRate('test-key', '2026-08-09');
    const calledUrl = new URL((global.fetch as any).mock.calls[0][0] as string);
    expect(calledUrl.searchParams.get('searchdate')).toBe('20260809');
    expect(calledUrl.searchParams.get('authkey')).toBe('test-key');
    expect(calledUrl.searchParams.get('data')).toBe('AP01');
  });
});
