// TASK-B-421 (Issue #1677) — 원산지 alpha-3 유틸·검증 단위 테스트.
// 값 단언: 목록에 빈 값 없음, 로케일별 기본값, 형식 위반 거부, 표시는 코드 우선.
import { describe, it, expect } from 'vitest';
import {
  COUNTRY_ORIGIN_CODES,
  COUNTRY_ORIGIN_PAIRS,
  alpha2ToAlpha3,
  defaultOriginForLocale,
  formatCountryOrigin,
  isCountryOrigin,
  normalizeCountryOrigin,
  toAlpha2,
} from '@/lib/orders/country-origin';
import { orderItemSchema } from '@/lib/validation/order';

describe('TC-421-1: alpha-3 목록', () => {
  it('빈 값이 없고 249건이며 중복이 없다', () => {
    expect(COUNTRY_ORIGIN_CODES.length).toBe(249);
    expect(COUNTRY_ORIGIN_CODES.every((code) => /^[A-Z]{3}$/.test(code))).toBe(true);
    expect(new Set(COUNTRY_ORIGIN_CODES).size).toBe(COUNTRY_ORIGIN_CODES.length);
    expect(COUNTRY_ORIGIN_CODES).not.toContain('');
  });

  it('alpha-3 오름차순으로 정렬되어 있다', () => {
    const sorted = [...COUNTRY_ORIGIN_CODES].sort();
    expect([...COUNTRY_ORIGIN_CODES]).toEqual(sorted);
  });

  it('표준 코드가 포함되어 있다 (KOR·JPN·CHN·USA)', () => {
    for (const code of ['KOR', 'JPN', 'CHN', 'USA']) {
      expect(isCountryOrigin(code)).toBe(true);
    }
  });
});

describe('TC-421-2: 언어별 기본값', () => {
  it('ko→KOR, ja→JPN, zh→CHN, en→USA', () => {
    expect(defaultOriginForLocale('ko')).toBe('KOR');
    expect(defaultOriginForLocale('ja')).toBe('JPN');
    expect(defaultOriginForLocale('zh')).toBe('CHN');
    expect(defaultOriginForLocale('en')).toBe('USA');
  });

  it('지역 코드가 붙은 로케일도 언어 기준으로 판정한다', () => {
    expect(defaultOriginForLocale('ko-KR')).toBe('KOR');
    expect(defaultOriginForLocale('zh-CN')).toBe('CHN');
    expect(defaultOriginForLocale('ja-JP')).toBe('JPN');
    expect(defaultOriginForLocale('en-US')).toBe('USA');
  });

  it('미지원 로케일·빈 값은 USA로 폴백한다 (JSJung 확정)', () => {
    expect(defaultOriginForLocale('fr')).toBe('USA');
    expect(defaultOriginForLocale('')).toBe('USA');
    expect(defaultOriginForLocale(null)).toBe('USA');
    expect(defaultOriginForLocale(undefined)).toBe('USA');
  });
});

describe('TC-421-3: 정규화·변환', () => {
  it('앞뒤 공백·소문자를 정규화한다', () => {
    expect(normalizeCountryOrigin('  kor ')).toBe('KOR');
    expect(normalizeCountryOrigin('Jpn')).toBe('JPN');
  });

  it('목록에 없는 값은 null(조용히 대체하지 않음)', () => {
    expect(normalizeCountryOrigin('ZZZ')).toBeNull();
    expect(normalizeCountryOrigin('KR')).toBeNull();
    expect(normalizeCountryOrigin('KOREA')).toBeNull();
    expect(normalizeCountryOrigin('')).toBeNull();
    expect(normalizeCountryOrigin(null)).toBeNull();
    expect(normalizeCountryOrigin(123)).toBeNull();
  });

  it('alpha-2와 왕복 변환된다', () => {
    expect(toAlpha2('KOR')).toBe('KR');
    expect(alpha2ToAlpha3('KR')).toBe('KOR');
    expect(alpha2ToAlpha3(toAlpha2('JPN')!)).toBe('JPN');
  });

  it('표 쌍이 249건이고 alpha-2도 2자리다', () => {
    expect(COUNTRY_ORIGIN_PAIRS.length).toBe(249);
    expect(COUNTRY_ORIGIN_PAIRS.every(([, a2]) => /^[A-Z]{2}$/.test(a2))).toBe(true);
  });
});

describe('TC-421-4: 표시 형식(코드 우선)', () => {
  it('KOR - 국가명 형태로 코드가 먼저 나온다', () => {
    expect(formatCountryOrigin('KOR', 'ko')).toBe('KOR - 대한민국');
    expect(formatCountryOrigin('JPN', 'ko')).toBe('JPN - 일본');
    expect(formatCountryOrigin('USA', 'en')).toBe('USA - United States');
  });

  it('로케일이 바뀌면 국가명도 바뀐다(코드는 유지)', () => {
    const ko = formatCountryOrigin('KOR', 'ko');
    const en = formatCountryOrigin('KOR', 'en');
    expect(ko.startsWith('KOR - ')).toBe(true);
    expect(en.startsWith('KOR - ')).toBe(true);
    expect(ko).not.toBe(en);
  });

  it('목록 밖 코드는 코드만 반환한다', () => {
    expect(formatCountryOrigin('ZZZ', 'ko')).toBe('ZZZ');
  });
});

describe('TC-421-5: orderItemSchema 값 단언', () => {
  const base = { item_name: 'Widget', quantity: 1, unit_price: 1, currency: 'USD' };

  it('미전달·빈 문자열은 KOR로 채운다 (A안)', () => {
    expect(orderItemSchema.parse(base).country_origin).toBe('KOR');
    expect(orderItemSchema.parse({ ...base, country_origin: '' }).country_origin).toBe('KOR');
    expect(orderItemSchema.parse({ ...base, country_origin: '   ' }).country_origin).toBe('KOR');
  });

  it('소문자·공백은 대문자로 정규화한다', () => {
    expect(orderItemSchema.parse({ ...base, country_origin: 'jpn' }).country_origin).toBe('JPN');
    expect(orderItemSchema.parse({ ...base, country_origin: ' kor ' }).country_origin).toBe('KOR');
  });

  it('목록 밖·형식 위반 값은 거부한다', () => {
    for (const value of ['ZZZ', 'KR', 'KOREA', '12A']) {
      expect(orderItemSchema.safeParse({ ...base, country_origin: value }).success).toBe(false);
    }
  });
});
