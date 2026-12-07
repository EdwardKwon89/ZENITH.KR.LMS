// TASK-B-421 후속 (Issue #1677) — 원산지 alpha-2 유틸·검증 단위 테스트.
// 값 단언: 목록에 빈 값 없음, 로케일별 기본값, 2자리 형식 강제, 표시는 코드 우선.
import { describe, it, expect } from 'vitest';
import {
  COUNTRY_ORIGIN_CODES,
  DEFAULT_COUNTRY_ORIGIN,
  defaultOriginForLocale,
  formatCountryOrigin,
  isCountryOrigin,
  normalizeCountryOrigin,
} from '@/lib/orders/country-origin';
import { orderItemSchema } from '@/lib/validation/order';

describe('TC-421-1: alpha-2 목록', () => {
  it('빈 값이 없고 249건이며 중복이 없다', () => {
    expect(COUNTRY_ORIGIN_CODES.length).toBe(249);
    expect(COUNTRY_ORIGIN_CODES.every((code) => /^[A-Z]{2}$/.test(code))).toBe(true);
    expect(new Set(COUNTRY_ORIGIN_CODES).size).toBe(COUNTRY_ORIGIN_CODES.length);
    expect(COUNTRY_ORIGIN_CODES).not.toContain('');
  });

  it('alpha-2 오름차순으로 정렬되어 있다', () => {
    expect([...COUNTRY_ORIGIN_CODES]).toEqual([...COUNTRY_ORIGIN_CODES].sort());
  });

  it('표준 코드가 포함되어 있고 alpha-3는 포함되지 않는다 (KR·JP·CN·US)', () => {
    for (const code of ['KR', 'JP', 'CN', 'US']) {
      expect(isCountryOrigin(code)).toBe(true);
    }
    for (const code of ['KOR', 'JPN', 'CHN', 'USA']) {
      expect(isCountryOrigin(code)).toBe(false);
    }
  });
});

describe('TC-421-2: 언어별 기본값', () => {
  it('ko→KR, ja→JP, zh→CN, en→US', () => {
    expect(defaultOriginForLocale('ko')).toBe('KR');
    expect(defaultOriginForLocale('ja')).toBe('JP');
    expect(defaultOriginForLocale('zh')).toBe('CN');
    expect(defaultOriginForLocale('en')).toBe('US');
  });

  it('지역 코드가 붙은 로케일도 언어 기준으로 판정한다', () => {
    expect(defaultOriginForLocale('ko-KR')).toBe('KR');
    expect(defaultOriginForLocale('zh-CN')).toBe('CN');
    expect(defaultOriginForLocale('ja-JP')).toBe('JP');
    expect(defaultOriginForLocale('en-US')).toBe('US');
  });

  it('미지원 로케일·빈 값은 US로 폴백한다', () => {
    expect(defaultOriginForLocale('fr')).toBe('US');
    expect(defaultOriginForLocale('')).toBe('US');
    expect(defaultOriginForLocale(null)).toBe('US');
    expect(defaultOriginForLocale(undefined)).toBe('US');
  });

  it('기본 상수는 KR이다', () => {
    expect(DEFAULT_COUNTRY_ORIGIN).toBe('KR');
  });
});

describe('TC-421-3: 정규화', () => {
  it('앞뒤 공백·소문자를 정규화한다', () => {
    expect(normalizeCountryOrigin('  kr ')).toBe('KR');
    expect(normalizeCountryOrigin('jp')).toBe('JP');
  });

  it('목록에 없는 값·3자리는 null(조용히 대체하지 않음)', () => {
    expect(normalizeCountryOrigin('ZZ')).toBeNull();
    expect(normalizeCountryOrigin('KOR')).toBeNull();
    expect(normalizeCountryOrigin('KRW')).toBeNull();
    expect(normalizeCountryOrigin('')).toBeNull();
    expect(normalizeCountryOrigin(null)).toBeNull();
    expect(normalizeCountryOrigin(123)).toBeNull();
  });
});

describe('TC-421-4: 표시 형식(코드 우선)', () => {
  it('KR - 국가명 형태로 코드가 먼저 나온다', () => {
    expect(formatCountryOrigin('KR', 'ko')).toBe('KR - 대한민국');
    expect(formatCountryOrigin('JP', 'ko')).toBe('JP - 일본');
    expect(formatCountryOrigin('US', 'en')).toBe('US - United States');
  });

  it('로케일이 바뀌면 국가명도 바뀐다(코드는 유지)', () => {
    const ko = formatCountryOrigin('KR', 'ko');
    const en = formatCountryOrigin('KR', 'en');
    expect(ko.startsWith('KR - ')).toBe(true);
    expect(en.startsWith('KR - ')).toBe(true);
    expect(ko).not.toBe(en);
  });

  it('목록 밖 코드는 코드만 반환한다', () => {
    expect(formatCountryOrigin('ZZ', 'ko')).toBe('ZZ');
  });
});

describe('TC-421-5: orderItemSchema 값 단언', () => {
  const base = { item_name: 'Widget', quantity: 1, unit_price: 1, currency: 'USD' };

  it('미전달·빈 문자열은 KR로 채운다 (A안)', () => {
    expect(orderItemSchema.parse(base).country_origin).toBe('KR');
    expect(orderItemSchema.parse({ ...base, country_origin: '' }).country_origin).toBe('KR');
    expect(orderItemSchema.parse({ ...base, country_origin: '   ' }).country_origin).toBe('KR');
  });

  it('소문자·공백은 대문자로 정규화한다', () => {
    expect(orderItemSchema.parse({ ...base, country_origin: 'jp' }).country_origin).toBe('JP');
    expect(orderItemSchema.parse({ ...base, country_origin: ' kr ' }).country_origin).toBe('KR');
  });

  it('목록 밖·형식 위반 값은 거부한다 (3자리 포함)', () => {
    for (const value of ['ZZ', 'KOR', 'JPN', 'K1', '1R']) {
      expect(orderItemSchema.safeParse({ ...base, country_origin: value }).success).toBe(false);
    }
  });
});
