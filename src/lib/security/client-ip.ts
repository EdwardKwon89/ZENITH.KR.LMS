import { isIP } from 'node:net';

export const UNKNOWN_CLIENT_IP = 'unknown';

/**
 * ALB default `X-Forwarded-For` handling appends the client IP observed by the
 * load balancer to the right end of the header. Only that right-most value is
 * trusted. Client-supplied left entries and other headers such as
 * `x-real-ip` are never used.
 */
function stripOptionalPort(value: string): string {
  if (value.startsWith('[')) {
    const closingBracket = value.indexOf(']');
    if (closingBracket === -1) return value;
    const suffix = value.slice(closingBracket + 1);
    if (suffix === '' || /^:\d+$/.test(suffix)) {
      return value.slice(1, closingBracket);
    }
    return value;
  }

  const firstColon = value.indexOf(':');
  if (firstColon !== -1 && value.indexOf(':', firstColon + 1) === -1) {
    const port = value.slice(firstColon + 1);
    if (/^\d+$/.test(port)) return value.slice(0, firstColon);
  }
  return value;
}

export function resolveClientIp(headers: Pick<Headers, 'get'>): string {
  const forwardedFor = headers.get('x-forwarded-for');
  if (!forwardedFor) return UNKNOWN_CLIENT_IP;

  const parts = forwardedFor.split(',');
  const rightMost = parts[parts.length - 1]?.trim() ?? '';
  if (!rightMost) return UNKNOWN_CLIENT_IP;

  const candidate = stripOptionalPort(rightMost);
  const version = isIP(candidate);
  if (version === 4) return candidate;
  if (version === 6) return candidate.toLowerCase();
  return UNKNOWN_CLIENT_IP;
}
