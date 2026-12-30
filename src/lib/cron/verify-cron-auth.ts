import { timingSafeEqual } from 'node:crypto';

/**
 * Cron 라우트 공통 인증 (Issue #1765 / DEF-170)
 *
 * Vercel 예약 실행은 `GET`으로, 수동 실행은 `POST`로 호출되며
 * 둘 다 동일한 `Authorization: Bearer <CRON_SECRET>` 헤더로 인증한다.
 *
 * - 서버에 `CRON_SECRET`가 없거나 빈 문자열이면 모든 메서드 거부 (false)
 * - `Authorization` 헤더가 정확히 `Bearer <CRON_SECRET>`일 때만 true
 * - 비교는 `node:crypto`의 `timingSafeEqual` (길이가 다르면 즉시 false)
 * - `x-vercel-cron`·`x-api-key` 헤더는 인증 수단으로 사용하지 않는다
 *
 * @param req - 크론 라우트가 받은 요청
 * @returns 인증 성공 시 true, 그 외(미설정·없음·불일치) false
 */
export function verifyCronAuth(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const header = req.headers.get('authorization');
  if (!header) return false;

  const prefix = 'Bearer ';
  if (!header.startsWith(prefix)) return false;

  const presented = Buffer.from(header.slice(prefix.length), 'utf8');
  const expected = Buffer.from(secret, 'utf8');
  if (presented.length !== expected.length) return false;

  return timingSafeEqual(presented, expected);
}
