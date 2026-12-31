import { describe, it, expect, beforeEach, vi } from 'vitest';
import { InMemoryRateLimiter } from '@/lib/security/rate-limit';

describe('InMemoryRateLimiter Unit Tests', () => {
  let limiter: InMemoryRateLimiter;

  beforeEach(() => {
    // Limit to 5 requests per 1 second for testing speed
    limiter = new InMemoryRateLimiter(1000, 5);
  });

  it('should allow requests under the maximum limit', () => {
    for (let i = 0; i < 5; i++) {
      const result = limiter.check('ip-address-1');
      expect(result.allowed).toBe(true);
      expect(result.current).toBe(i + 1);
      expect(result.retryAfter).toBe(0);
    }
  });

  it('should reject requests exceeding the maximum limit', () => {
    for (let i = 0; i < 5; i++) {
      limiter.check('ip-address-2');
    }

    const result = limiter.check('ip-address-2');
    expect(result.allowed).toBe(false);
    expect(result.current).toBe(5);
    expect(result.retryAfter).toBeGreaterThan(0);
  });

  it('should separate limits for different keys/IPs', () => {
    for (let i = 0; i < 5; i++) {
      limiter.check('ip-address-a');
    }

    expect(limiter.check('ip-address-a').allowed).toBe(false);
    expect(limiter.check('ip-address-b').allowed).toBe(true);
  });

  it('should allow requests again after sliding window duration expires', async () => {
    for (let i = 0; i < 5; i++) {
      limiter.check('ip-address-expire');
    }
    expect(limiter.check('ip-address-expire').allowed).toBe(false);

    // Wait for window duration (1 second + small buffer)
    await new Promise((resolve) => setTimeout(resolve, 1050));

    expect(limiter.check('ip-address-expire').allowed).toBe(true);
  });

  it('태스크 1개 조건: 100번째 허용·101번째 거부·키 분리·60초 윈도 회복', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    try {
      const standardLimiter = new InMemoryRateLimiter(60000, 100);

      for (let i = 0; i < 100; i++) {
        const result = standardLimiter.check('client-a');
        expect(result.allowed).toBe(true);
        expect(result.current).toBe(i + 1);
      }

      const blocked = standardLimiter.check('client-a');
      expect(blocked.allowed).toBe(false);
      expect(blocked.current).toBe(100);
      expect(blocked.retryAfter).toBeGreaterThan(0);

      expect(standardLimiter.check('client-b').allowed).toBe(true);

      vi.advanceTimersByTime(60000);
      const recovered = standardLimiter.check('client-a');
      expect(recovered.allowed).toBe(true);
      expect(recovered.current).toBe(1);
      expect(recovered.retryAfter).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
