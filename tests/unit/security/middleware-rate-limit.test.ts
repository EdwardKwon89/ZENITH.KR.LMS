import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

const mocks = vi.hoisted(() => ({
  check: vi.fn(),
  updateSession: vi.fn(),
  authGuard: vi.fn(),
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('next-intl/middleware', () => ({ default: () => () => undefined }));
vi.mock('@/i18n/routing', () => ({
  routing: { locales: ['ko', 'en', 'zh', 'ja'], defaultLocale: 'ko' },
}));
vi.mock('@/utils/supabase/middleware', () => ({ updateSession: mocks.updateSession }));
vi.mock('@/lib/auth/proxy', () => ({ authGuard: mocks.authGuard }));
vi.mock('@/lib/logger', () => ({ logger: mocks.logger }));
vi.mock('@/lib/security/rate-limit', () => ({
  globalRateLimiter: { check: mocks.check },
}));
vi.mock('@sentry/nextjs', () => ({ setUser: vi.fn() }));

import { middleware } from '@/middleware';

function apiRequest(path: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest(`http://localhost${path}`, { headers });
}

describe('middleware 요청 제한 — TASK-B-439', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.updateSession.mockResolvedValue({
      supabaseResponse: new NextResponse(null, { status: 200 }),
      user: null,
      supabase: {},
    });
  });

  it('요청 제한 키로 XFF 맨 오른쪽 값을 사용하고 429 응답 계약(상태·Retry-After·메시지)을 유지한다', async () => {
    mocks.check.mockReturnValue({ allowed: false, current: 100, retryAfter: 30 });

    const response = await middleware(
      apiRequest('/ko/api/orders', {
        'x-forwarded-for': '198.51.100.1, 203.0.113.7',
      }),
    );

    expect(mocks.check).toHaveBeenCalledWith('203.0.113.7');
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('30');
    expect(response.headers.get('x-request-id')).toBeTruthy();
    expect(await response.json()).toEqual({
      error: 'Too Many Requests',
      message: '요청 횟수가 너무 많습니다. 30초 후에 다시 시도해 주세요.',
      retryAfter: 30,
    });
    expect(mocks.updateSession).not.toHaveBeenCalled();
  });

  it('로컬 요청(헤더 없음)은 공유 고정 키로 제한하고 x-real-ip만 있으면 무시한다', async () => {
    mocks.check.mockReturnValue({ allowed: false, current: 100, retryAfter: 5 });

    await middleware(apiRequest('/ko/api/orders'));
    expect(mocks.check).toHaveBeenLastCalledWith('unknown');

    await middleware(apiRequest('/ko/api/orders', { 'x-real-ip': '198.51.100.9' }));
    expect(mocks.check).toHaveBeenLastCalledWith('unknown');
  });

  it('제한기 예외 시 요청을 허용하고 오류 로그를 남긴다', async () => {
    const limiterError = new Error('limiter boom');
    mocks.check.mockImplementation(() => {
      throw limiterError;
    });

    const response = await middleware(
      apiRequest('/api/orders', { 'x-forwarded-for': '203.0.113.7' }),
    );

    expect(response.status).not.toBe(429);
    expect(response.status).toBe(200);
    expect(mocks.logger.error).toHaveBeenCalledWith('[RATE_LIMIT] Limiter check failed:', limiterError);
    expect(mocks.updateSession).toHaveBeenCalledTimes(1);
  });
});
