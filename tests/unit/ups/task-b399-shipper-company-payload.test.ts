// TASK-B-399 PR2 (Issue #1566): payload 모드 규칙 값 단언 + 환경변수 경로 제거.
// 구현 전 이 파일은 현행 코드에서 실패해야 한다(R-09 test-first).
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildCreateOrderPayload } from '@/lib/ups/label-mapping';
import { validateShxkPayload } from '@/lib/shxk/validate-payload';

vi.mock('server-only', () => ({}));

const DEFAULTS = { name: 'Default Shipper Name', country: 'KR' };

const baseOrder = {
  order_no: 'ORD-B399-TEST',
  shipper_name: 'ABC Trading',
  shipper_org: { name: 'Org Shipper Name' },
  shipper_country_code: 'KR',
  shipper_state_province: 'Seoul',
  shipper_city: 'Mapo-gu',
  shipper_zipcode: '04515',
  shipper_contact_phone: '0212345678',
  recipient_name: 'John Doe',
  recipient_country_code: 'US',
  recipient_state_province: 'CA',
  recipient_city: 'Los Angeles',
  recipient_address: '123 Main St',
  recipient_zipcode: '90001',
  recipient_phone: '2135550100',
  recipient_email: 'john@fixture.invalid',
  recipient_pccc: '123456',
};

function companyOf(order: Record<string, unknown>) {
  const payload = buildCreateOrderPayload('FXUPS', { ...baseOrder, ...order }, 'US', [], DEFAULTS);
  return (payload.shipper as Record<string, unknown>).shipper_company;
}

describe('TASK-B-399 PR2 — payload 모드별 값 단언 (buildCreateOrderPayload)', () => {
  it('TC-PR2-10: auto(company 없음) → 화주명 결정값 전송', () => {
    expect(companyOf({})).toBe('ABC Trading');
  });

  it('TC-PR2-11: auto + 화주명 없음 → 조직명 폴백', () => {
    expect(companyOf({ shipper_name: '' })).toBe('Org Shipper Name');
  });

  it('TC-PR2-12: auto + 화주명·조직명 없음 → 기본값 허용', () => {
    expect(companyOf({ shipper_name: '', shipper_org: undefined })).toBe('Default Shipper Name');
  });

  it('TC-PR2-13: manual 저장 원문 → 전송 직전 쉼표 제거', () => {
    expect(companyOf({ shipper_company: '  Acme, Trading  ' })).toBe('Acme Trading');
  });

  it('TC-PR2-14: company가 공백만(DB NULL) → auto 규칙으로 폴백', () => {
    expect(companyOf({ shipper_company: '   ' })).toBe('ABC Trading');
  });

  it('TC-PR2-15: manual 값은 shipper_name과 무관하게 유지', () => {
    expect(companyOf({ shipper_name: 'Other Name', shipper_company: 'Manual Co' })).toBe('Manual Co');
  });
});

describe('TASK-B-399 PR2 — ③ 사전검증은 구조 방어만', () => {
  const validPayload = () => buildCreateOrderPayload('FXUPS', baseOrder, 'US', [], DEFAULTS);

  it('TC-PR2-16: shipper_company 200자 초과 → 오류 배열에 필드 키 포함', () => {
    const payload = validPayload();
    (payload.shipper as Record<string, unknown>).shipper_company = 'A'.repeat(201);
    const errors = validateShxkPayload(payload as any);
    expect(errors.some((error) => error.includes('shipper_company'))).toBe(true);
  });

  it('TC-PR2-17: shipper_company 공백만 → 오류 배열에 필드 키 포함', () => {
    const payload = validPayload();
    (payload.shipper as Record<string, unknown>).shipper_company = '   ';
    const errors = validateShxkPayload(payload as any);
    expect(errors.some((error) => error.includes('shipper_company'))).toBe(true);
  });

  it('TC-PR2-18: shipper_company 키 없음(모드 미상태) → company 오류 없음(수기 누락 차단 아님)', () => {
    const errors = validateShxkPayload(validPayload() as any);
    expect(errors.some((error) => error.includes('shipper_company'))).toBe(false);
  });
});

describe('TASK-B-399 PR2 — 환경변수 의존 제거', () => {
  it('TC-PR2-19: config·label-mapping·ups-labels 소스에 SHXK_SHIPPER_COMPANY 참조 0건', () => {
    const files = [
      'src/lib/shxk/config.ts',
      'src/lib/ups/label-mapping.ts',
      'src/app/actions/operations/ups-labels.ts',
    ];
    for (const file of files) {
      const source = readFileSync(path.join(process.cwd(), file), 'utf8');
      expect(source.includes('SHXK_SHIPPER_COMPANY')).toBe(false);
    }
  });
});
