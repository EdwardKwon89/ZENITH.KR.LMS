// TASK-B-427 (Issue #1695) — 가입/내 정보 주소 입력의 공용 규칙.
// 오더 주소와 같은 규칙을 화면(가입 게이트)과 서버(signup 액션)가 공용 함수로 함께 쓴다.
//   · 쉼표 차단: TASK-B-343 규칙(쉼표 → 공백, 연속 공백 정리) — AddressInput과 동일
//   · 길이 사전검증: TASK-B-344 계열 상수(CONSIGNEE_*)를 그대로 재사용
//   · 영문 주소: TASK-B-305 영문 전용 정규식 (영문 주소는 필수 — JSJung 확정 2026-12-06)

import { CONSIGNEE_POSTCODE_MAX, CONSIGNEE_PROVINCE_MAX, CONSIGNEE_CITY_MAX, CONSIGNEE_COUNTRYCODE_MAX } from './shxk-limits';

/** TASK-B-343: 주소 입력 시 쉼표 차단 — 공백 치환 후 연속 공백 정리. */
export function sanitizeAddressComma(value: string): string {
  if (!value) return value;
  return value.replace(/,/g, ' ').replace(/\s+/g, ' ');
}

/** TASK-B-305: 영문 전용 검증 정규식 (주소 영문 필드). */
export const ADDRESS_ENGLISH_ONLY_REGEX = /^[A-Za-z0-9\s.\-()&'"/#%+:]*$/;

export interface SignupAddressInput {
  country_code?: string | null;
  state_province?: string | null;
  city?: string | null;
  address?: string | null;
  address_detail?: string | null;
  zipcode?: string | null;
  address_english?: string | null;
  address_detail_english?: string | null;
}

export type SignupAddressField = keyof SignupAddressInput;

/** 필수 주소 항목 (JSJung 확정: 영문 주소 포함 필수 — 국내는 주소 검색 자동 입력, 해외는 직접 입력). */
export const SIGNUP_ADDRESS_REQUIRED: SignupAddressField[] = [
  'country_code',
  'city',
  'address',
  'zipcode',
  'address_english',
];

const TEXT_FIELDS: SignupAddressField[] = [
  'state_province', 'city', 'address', 'address_detail', 'zipcode',
  'address_english', 'address_detail_english',
];

/** 쉼표 차단 규칙을 모든 텍스트 필드에 적용해 정제된 주소를 만든다. */
export function normalizeSignupAddress(input: SignupAddressInput): SignupAddressInput {
  const out: SignupAddressInput = { ...input };
  TEXT_FIELDS.forEach((f) => {
    const v = out[f];
    if (typeof v === 'string') out[f] = sanitizeAddressComma(v.trim());
  });
  if (typeof out.country_code === 'string') out.country_code = out.country_code.trim().toUpperCase();
  return out;
}

/**
 * 가입/내 정보 주소 검증 — 화면 게이트와 서버 액션이 같은 기준을 쓴다.
 * - 필수 항목 미입력, 길이 초과, 영문 필드의 비영문 문자가 있으면 invalid.
 * - 반환값의 invalidFields로 필드별 안내를 만들 수 있다.
 */
export function validateSignupAddress(input: SignupAddressInput): {
  valid: boolean;
  invalidFields: SignupAddressField[];
} {
  const a = normalizeSignupAddress(input);
  const invalid: SignupAddressField[] = [];

  SIGNUP_ADDRESS_REQUIRED.forEach((f) => {
    const v = a[f];
    if (typeof v !== 'string' || v.length === 0) invalid.push(f);
  });

  if (typeof a.country_code === 'string' && a.country_code.length > 0 &&
      a.country_code.length !== CONSIGNEE_COUNTRYCODE_MAX) {
    invalid.push('country_code');
  }
  if (typeof a.state_province === 'string' && a.state_province.length > CONSIGNEE_PROVINCE_MAX) {
    invalid.push('state_province');
  }
  if (typeof a.city === 'string' && a.city.length > CONSIGNEE_CITY_MAX) {
    invalid.push('city');
  }
  if (typeof a.zipcode === 'string' && a.zipcode.length > CONSIGNEE_POSTCODE_MAX) {
    invalid.push('zipcode');
  }

  // 영문 주소 필드 — 영문만 허용(입력 자체가 정제되지는 않으므로 검증으로 차단)
  (['address_english', 'address_detail_english'] as SignupAddressField[]).forEach((f) => {
    const v = a[f];
    if (typeof v === 'string' && v.length > 0 && !ADDRESS_ENGLISH_ONLY_REGEX.test(v)) {
      invalid.push(f);
    }
  });

  return { valid: invalid.length === 0, invalidFields: Array.from(new Set(invalid)) };
}

/** 정제된 주소를 DB UPDATE 페이로드로 만든다 (컬럼과 동일한 키). */
export function toAddressUpdatePayload(input: SignupAddressInput): Record<string, string | null> {
  const a = normalizeSignupAddress(input);
  return {
    country_code: a.country_code || null,
    state_province: a.state_province || null,
    city: a.city || null,
    address: a.address || null,
    address_detail: a.address_detail || null,
    zipcode: a.zipcode || null,
    address_english: a.address_english || null,
    address_detail_english: a.address_detail_english || null,
  };
}
