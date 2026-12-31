import { describe, it, expect } from 'vitest';
import { resolveClientIp, UNKNOWN_CLIENT_IP } from '@/lib/security/client-ip';

function headers(values: Record<string, string>): Pick<Headers, 'get'> {
  const map = new Headers();
  for (const [name, value] of Object.entries(values)) map.set(name, value);
  return map;
}

describe('resolveClientIp — TASK-B-439 로드밸런서 뒤 클라이언트 IP 판정', () => {
  it('X-Forwarded-For 맨 오른쪽 값만 신뢰하고 앞쪽 위조 값은 무시한다', () => {
    expect(resolveClientIp(headers({ 'x-forwarded-for': '198.51.100.1, 203.0.113.7' }))).toBe(
      '203.0.113.7',
    );
  });

  it('x-real-ip만 있으면 사용하지 않고 공유 고정 키를 반환한다', () => {
    expect(resolveClientIp(headers({ 'x-real-ip': '198.51.100.9' }))).toBe(UNKNOWN_CLIENT_IP);
    expect(resolveClientIp(headers({ 'x-forwarded-for': '203.0.113.7', 'x-real-ip': '198.51.100.9' }))).toBe(
      '203.0.113.7',
    );
  });

  it('헤더가 없으면 공유 고정 키를 반환한다', () => {
    expect(resolveClientIp(headers({}))).toBe(UNKNOWN_CLIENT_IP);
  });

  it('맨 오른쪽 값이 IP 형식이 아니면 왼쪽 값으로 폴백하지 않고 공유 고정 키를 반환한다', () => {
    expect(resolveClientIp(headers({ 'x-forwarded-for': '203.0.113.7, not-an-ip' }))).toBe(
      UNKNOWN_CLIENT_IP,
    );
  });

  it('빈 항목이 중간에 있어도 맨 오른쪽의 유효한 값을 선택한다', () => {
    expect(resolveClientIp(headers({ 'x-forwarded-for': ', 203.0.113.7, , 198.51.100.4' }))).toBe(
      '198.51.100.4',
    );
  });

  it('끝 쉼표로 맨 오른쪽 항목이 비어 있으면 공유 고정 키를 반환한다', () => {
    expect(resolveClientIp(headers({ 'x-forwarded-for': '203.0.113.7, ' }))).toBe(
      UNKNOWN_CLIENT_IP,
    );
    expect(resolveClientIp(headers({ 'x-forwarded-for': '203.0.113.7,' }))).toBe(
      UNKNOWN_CLIENT_IP,
    );
  });

  it('IPv4의 선택적 포트 표기를 제거하고 IP만 사용한다', () => {
    expect(resolveClientIp(headers({ 'x-forwarded-for': '198.51.100.1, 203.0.113.7:8080' }))).toBe(
      '203.0.113.7',
    );
  });

  it('대소문자가 섞인 IPv6 표기를 소문자로 정규화해 반환한다', () => {
    expect(
      resolveClientIp(
        headers({ 'x-forwarded-for': '2001:DB8::21f:5BFF:Febf:ce22:8a2e' }),
      ),
    ).toBe('2001:db8::21f:5bff:febf:ce22:8a2e');
  });

  it('대괄호·포트가 붙은 IPv6 표기를 처리한다', () => {
    expect(
      resolveClientIp(headers({ 'x-forwarded-for': '198.51.100.1, [2001:DB8::1]:8080' })),
    ).toBe('2001:db8::1');
  });

  it('형식이 잘못된 포트 표기는 공유 고정 키로 처리한다', () => {
    expect(resolveClientIp(headers({ 'x-forwarded-for': '203.0.113.7:abc' }))).toBe(
      UNKNOWN_CLIENT_IP,
    );
  });
});
