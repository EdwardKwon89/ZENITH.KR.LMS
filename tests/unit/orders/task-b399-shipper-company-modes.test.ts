// TASK-B-399 PR2 (Issue #1566): shipper_company 모드별 검증·저장 키·수정 이력·로케일 값 단언.
// 구현 전 이 파일은 현행 코드에서 실패해야 한다(R-09 test-first).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { orderRegistrationSchema } from '@/lib/validation/order';
import {
  ORDER_EDIT_LOG_CORE_FIELDS,
  ORDER_EDIT_LOG_FIELD_LABELS,
  ORDER_EDIT_LOG_FIELD_GROUPS,
  extractOrderEditLogSnapshot,
} from '@/lib/orders/edit-log-fields';

const ROOT = process.cwd();
const SHIPPER_A = '39900000-0000-4000-8000-000000000001';
const ORIGIN_PORT = '39900000-0000-4000-8000-000000000002';
const DEST_PORT = '39900000-0000-4000-8000-000000000003';

function payload(overrides: Record<string, unknown> = {}) {
  return {
    order_type: 'B2B',
    shipper_id: SHIPPER_A,
    recipient_name: 'Recipient',
    recipient_address: 'Street 1',
    recipient_phone: '01012345678',
    recipient_country_code: 'US',
    recipient_zipcode: '90001',
    recipient_city: 'Los Angeles',
    origin_port_id: ORIGIN_PORT,
    dest_port_id: DEST_PORT,
    transport_mode: 'UPS',
    shipper_contact_phone: '01012345678',
    delivery_method: 'DIRECT',
    packages: [{
      packing_unit: 'BOX',
      packing_count: 1,
      gross_weight: 1,
      items: [{ item_name: 'Widget', quantity: 1, hs_code: '8471300000' }],
    }],
    ...overrides,
  };
}

function companyIssue(result: ReturnType<typeof orderRegistrationSchema.safeParse>) {
  if (result.success) return null;
  return result.error.issues.find((issue) => issue.path.join('.') === 'shipper_company') ?? null;
}

describe('TASK-B-399 PR2 — ① 클라이언트/서버 공용 Zod 규칙 (값 단언)', () => {
  it('TC-PR2-01: UPS + 수기 모드 빈 값 → shipper_company 경로 오류', () => {
    const result = orderRegistrationSchema.safeParse(payload({ shipper_company_mode: 'manual', shipper_company: '' }));
    expect(result.success).toBe(false);
    expect(companyIssue(result)).not.toBeNull();
    expect(companyIssue(result)!.message).toBe('Shipper company is required.');
  });

  it('TC-PR2-02: UPS + 수기 모드 공백만 → shipper_company 경로 오류', () => {
    const result = orderRegistrationSchema.safeParse(payload({ shipper_company_mode: 'manual', shipper_company: '   ' }));
    expect(result.success).toBe(false);
    expect(companyIssue(result)!.message).toBe('Shipper company is required.');
  });

  it('TC-PR2-03: UPS + 수기 모드 입력값 → 통과, 값 그대로 유지', () => {
    const result = orderRegistrationSchema.safeParse(payload({ shipper_company_mode: 'manual', shipper_company: 'Acme Trading' }));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.shipper_company).toBe('Acme Trading');
  });

  it('TC-PR2-04: 수기 모드 200자 초과 → shipper_company 경로 오류', () => {
    const result = orderRegistrationSchema.safeParse(payload({ shipper_company_mode: 'manual', shipper_company: 'A'.repeat(201) }));
    expect(result.success).toBe(false);
    expect(companyIssue(result)).not.toBeNull();
  });

  it('TC-PR2-05: 내 정보 사용 모드는 company 값이 있어도 통과(서버가 NULL로 정리)', () => {
    const result = orderRegistrationSchema.safeParse(payload({ shipper_company_mode: 'auto', shipper_company: 'Ignored Value' }));
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.shipper_company_mode).toBe('auto');
      expect(result.data.shipper_company).toBe('Ignored Value');
    }
  });

  it('TC-PR2-06: 모드 미전달 → 기본 auto, 비UPS 수기 빈 값은 통과', () => {
    const auto = orderRegistrationSchema.safeParse(payload());
    expect(auto.success).toBe(true);
    if (auto.success) expect(auto.data.shipper_company_mode).toBe('auto');

    const air = orderRegistrationSchema.safeParse(payload({ transport_mode: 'AIR', shipper_company_mode: 'manual', shipper_company: '' }));
    expect(air.success).toBe(true);
  });
});

describe('TASK-B-399 PR2 — 수정 이력 화이트리스트 3곳 + 스냅샷 값', () => {
  it('TC-PR2-07: CORE_FIELDS·라벨·화주 그룹에 shipper_company 포함', () => {
    expect(ORDER_EDIT_LOG_CORE_FIELDS).toContain('shipper_company');
    expect(ORDER_EDIT_LOG_FIELD_LABELS.shipper_company).toBe('발송인 회사명');
    const shipperGroup = ORDER_EDIT_LOG_FIELD_GROUPS.find((group) => group.key === 'shipper');
    expect(shipperGroup?.fields).toContain('shipper_company');
  });

  it('TC-PR2-08: 스냅샷이 shipper_company 값을 보존한다', () => {
    const snapshot = extractOrderEditLogSnapshot({ shipper_company: 'Stored Manual Co' });
    expect(snapshot.shipper_company).toBe('Stored Manual Co');
  });
});

describe('TASK-B-399 PR2 — 4로케일 신규 키 값', () => {
  const expected: Record<string, { company: string; required: string }> = {
    ko: { company: '발송인 회사명', required: '발송인 회사명은 필수 입력 항목입니다.' },
    en: { company: 'Shipper company', required: 'Shipper company is required.' },
    zh: { company: '发件人公司名称', required: '发件人公司名称为必填项。' },
    ja: { company: '発送者会社名', required: '発送者会社名は必須入力です。' },
  };

  for (const locale of ['ko', 'en', 'zh', 'ja'] as const) {
    it(`TC-PR2-09-${locale}: Orders.shipper_company / _required 값 일치`, () => {
      const messages = JSON.parse(readFileSync(path.join(ROOT, 'messages', `${locale}.json`), 'utf8'));
      expect(messages.Orders.shipper_company).toBe(expected[locale].company);
      expect(messages.Orders.shipper_company_required).toBe(expected[locale].required);
    });
  }
});
