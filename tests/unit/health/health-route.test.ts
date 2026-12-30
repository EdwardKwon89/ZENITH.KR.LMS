import { describe, it, expect, vi } from 'vitest';
import { tryToParsePath } from 'next/dist/lib/try-to-parse-path';

// next-intl의 ESM 엔트리는 Vitest(CJS 변환)에서 next/navigation 해석이 충돌하므로
// 라우팅 값만 실제 설정과 동일하게 주입한다. matcher 자체는 실제 middleware.ts의 config를 사용한다.
vi.mock('next-intl/middleware', () => ({ default: () => () => undefined }));
vi.mock('@/i18n/routing', () => ({
  routing: { locales: ['ko', 'en', 'zh', 'ja'], defaultLocale: 'ko' },
}));

import { GET } from '@/app/api/health/route';
import { config } from '@/middleware';

// TASK-B-438 (Issue #1767): /api/health 값 단언 회귀 테스트.
// 응답 본문·상태·캐시 헤더와 실제 미들웨어 matcher 제외 여부를 값으로 검증한다.

function matcherPatterns(): RegExp[] {
  return (config.matcher as string[]).map((pattern) => {
    const parsed = tryToParsePath(pattern);
    expect(parsed.error).toBeUndefined();
    return new RegExp(parsed.regexStr!);
  });
}

function isMatchedByMiddleware(pathname: string): boolean {
  return matcherPatterns().some((re) => re.test(pathname));
}

describe('GET /api/health (TASK-B-438)', () => {
  it('로그인 없이 200과 정확히 {"status":"ok"} 본문만 반환한다', async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toBe('{"status":"ok"}');
    expect(Object.keys(JSON.parse(body))).toEqual(['status']);
  });

  it('환경·버전·DB 정보를 포함하지 않고 캐시하지 않는다', async () => {
    const response = await GET();
    const body = await response.json();

    expect(body).toEqual({ status: 'ok' });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('Set-Cookie')).toBeNull();
  });
});

describe('미들웨어 matcher /api/health 제외 (TASK-B-438)', () => {
  it('/api/health는 세션 확인·요청 제한을 거치지 않도록 matcher에서 제외된다', () => {
    expect(isMatchedByMiddleware('/api/health')).toBe(false);
    expect(isMatchedByMiddleware('/api/health/')).toBe(false);
  });

  it('다른 /api/* 경로와 페이지 경로의 미들웨어 적용은 변경되지 않는다', () => {
    for (const pathname of [
      '/',
      '/ko/orders',
      '/api/orders',
      '/api/hs-lookup',
      '/api/healthcheck',
    ]) {
      expect(isMatchedByMiddleware(pathname), pathname).toBe(true);
    }
  });
});
