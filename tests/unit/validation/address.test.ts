// TASK-B-427 (Issue #1695) — 가입/내 정보 주소 공용 규칙 단위 테스트.
// 오더 주소와 같은 규칙(쉼표 차단 TASK-B-343 · 길이 사전검증 TASK-B-344 계열 · 영문 필수)을
// 화면 게이트와 서버가 같은 함수로 쓴다.
// 신규 모듈이라 수정 전에는 import 단계에서 FAIL한다(계약 우선 테스트).
import { describe, it, expect } from 'vitest';
import {
  sanitizeAddressComma,
  validateSignupAddress,
  normalizeSignupAddress,
  toAddressUpdatePayload,
  SIGNUP_ADDRESS_REQUIRED,
  ADDRESS_ENGLISH_ONLY_REGEX,
} from '@/lib/validation/address';

const validAddress = {
  country_code: 'KR',
  state_province: '서울특별시',
  city: '강남구',
  address: '테헤란로 123',
  address_detail: '3층',
  zipcode: '06236',
  address_english: '123 Teheran-ro',
  address_detail_english: '3F',
};

describe('TC-B427-A: 주소 공용 규칙 (화면·서버 공용)', () => {
  it('TC-B427-A-1: 유효한 주소는 통과한다', () => {
    expect(validateSignupAddress(validAddress)).toEqual({ valid: true, invalidFields: [] });
  });

  it('TC-B427-A-2: 필수 항목(국가·도시·주소·우편번호·영문 주소)이 하나라도 없으면 실패한다', () => {
    SIGNUP_ADDRESS_REQUIRED.forEach((field) => {
      const broken = { ...validAddress, [field]: '' };
      const result = validateSignupAddress(broken);
      expect(result.valid, field).toBe(false);
      expect(result.invalidFields).toContain(field);
    });
    // 필수 항목 5개 모두 확인했는지 값으로 재단언
    expect(SIGNUP_ADDRESS_REQUIRED).toHaveLength(5);
  });

  it('TC-B427-A-3: 쉼표는 차단(정제)되고 연속 공백은 정리된다 (TASK-B-343)', () => {
    expect(sanitizeAddressComma('서울, 강남구  테헤란로')).toBe('서울 강남구 테헤란로');
    const normalized = normalizeSignupAddress({ ...validAddress, address_detail: '3층,호수  101' });
    expect(normalized.address_detail).toBe('3층 호수 101');
    // 정제 후에는 통과한다 (입력 차단 규칙 — 거부가 아니라 정제)
    expect(validateSignupAddress({ ...validAddress, address_detail: '3층,호수' }).valid).toBe(true);
  });

  it('TC-B427-A-4: 길이 사전검증 — 국가코드·우편번호·시/군/구 상한 초과 시 실패', () => {
    expect(validateSignupAddress({ ...validAddress, country_code: 'KOR' }).valid).toBe(false);
    expect(validateSignupAddress({ ...validAddress, zipcode: '9'.repeat(101) }).valid).toBe(false);
    expect(validateSignupAddress({ ...validAddress, city: '시'.repeat(301) }).valid).toBe(false);
    expect(validateSignupAddress({ ...validAddress, state_province: '주'.repeat(301) }).valid).toBe(false);
  });

  it('TC-B427-A-5: 영문 주소 필드는 영문만 허용한다 (판정 5 — 영문 필수)', () => {
    // 영문 주소는 필수
    expect(validateSignupAddress({ ...validAddress, address_english: '' }).valid).toBe(false);
    // 비영문 문자가 섞이면 실패
    expect(validateSignupAddress({ ...validAddress, address_english: '서울 Teheran-ro' }).valid).toBe(false);
    expect(validateSignupAddress({ ...validAddress, address_detail_english: '3층' }).valid).toBe(false);
    // 영문만 있으면 통과
    expect(validateSignupAddress({ ...validAddress, address_english: '123 Teheran-ro, Gangnam-gu' }).valid).toBe(true);
    expect(ADDRESS_ENGLISH_ONLY_REGEX.test('123 Teheran-ro')).toBe(true);
  });

  it('TC-B427-A-6: DB 업데이트 페이로드는 컬럼 8개 키를 만든다 (판정 2의 저장 대상)', () => {
    const payload = toAddressUpdatePayload(validAddress);
    expect(Object.keys(payload).sort()).toEqual([
      'address', 'address_detail', 'address_detail_english', 'address_english',
      'city', 'country_code', 'state_province', 'zipcode',
    ]);
    expect(payload.city).toBe('강남구');
    // 빈 값은 null로 기록한다 (컬럼 기본과 일치)
    expect(toAddressUpdatePayload({ ...validAddress, address_detail: '' }).address_detail).toBeNull();
  });
});
