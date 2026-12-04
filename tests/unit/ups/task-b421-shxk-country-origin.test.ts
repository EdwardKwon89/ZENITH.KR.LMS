// TASK-B-421 후속 (Issue #1677): SHXK invoice[].country_origin — 저장값(alpha-2) 그대로 전송.
// 실제 함수 호출 결과를 단언한다(문자열 검사 금지).
import { describe, it, expect } from 'vitest';

import { buildInvoiceFromItems, resolveShxkCountryOrigin } from '@/lib/ups/label-mapping';
import { validateShxkPayload, type ShxkPayloadShape } from '@/lib/shxk/validate-payload';

function invoiceOf(countryOrigin?: string) {
  return buildInvoiceFromItems([
    {
      items: [{
        item_name: 'Widget',
        quantity: 1,
        unit_price: 10,
        hs_code: '8471300000',
        item_packing_unit: 'PCE',
        ...(countryOrigin === undefined ? {} : { country_origin: countryOrigin }),
      }],
    },
  ]) as Array<Record<string, unknown>>;
}

function validPayload(countryOrigin?: string): ShxkPayloadShape {
  return {
    reference_no: 'ZEN2026000001',
    shipping_method: 'SHP',
    shipper: {
      shipper_name: 'SNTL',
      shipper_countrycode: 'KR',
      shipper_street: '123 Zenith St',
      shipper_telephone: '01011112222',
    },
    consignee: {
      consignee_name: 'John Doe',
      consignee_countrycode: 'US',
      consignee_street: '456 Oak St',
      consignee_city: 'Los Angeles',
      consignee_postcode: '90001',
      consignee_telephone: '01033334444',
    },
    invoice: [
      {
        invoice_enname: 'Widget',
        invoice_quantity: '1',
        invoice_unitcharge: '10.00',
        hs_code: '8471300000',
        invoice_currencycode: 'USD',
        unit_code: 'PCE',
        ...(countryOrigin === undefined ? {} : { country_origin: countryOrigin }),
      },
    ],
  };
}

describe('TC-421-7: SHXK payload country_origin', () => {
  it('저장값 alpha-2를 그대로 싣는다(변환 없음)', () => {
    expect(invoiceOf('JP')[0].country_origin).toBe('JP');
    expect(invoiceOf('US')[0].country_origin).toBe('US');
    expect(invoiceOf('KR')[0].country_origin).toBe('KR');
  });

  it('원산지가 없으면 KR을 싣는다', () => {
    expect(invoiceOf()[0].country_origin).toBe('KR');
  });

  it('소문자·공백은 정규화한다', () => {
    expect(invoiceOf(' jp ')[0].country_origin).toBe('JP');
  });

  it('품목이 없을 때의 기본 품목에도 KR을 넣는다(요구사항 5)', () => {
    const invoice = buildInvoiceFromItems([{ items: [] }]) as Array<Record<string, unknown>>;
    expect(invoice).toHaveLength(1);
    expect(invoice[0].invoice_enname).toBe('General Merchandise');
    expect(invoice[0].country_origin).toBe('KR');
  });

  it('resolveShxkCountryOrigin은 alpha-2를 유지하고 없으면 KR', () => {
    expect(resolveShxkCountryOrigin('KR')).toBe('KR');
    expect(resolveShxkCountryOrigin('JP')).toBe('JP');
    expect(resolveShxkCountryOrigin(undefined)).toBe('KR');
    expect(resolveShxkCountryOrigin('KOR')).toBe('KR'); // 3자리는 목록 밖 → 기본값
  });

  it('정상 payload는 검증을 통과한다', () => {
    expect(validateShxkPayload(validPayload('KR'))).toEqual([]);
  });

  it('3자리·형식 위반·길이 초과는 전송 직전 차단한다', () => {
    for (const bad of ['KOR', 'kor', 'K', 'K1', 'K'.repeat(51)]) {
      const errors = validateShxkPayload(validPayload(bad));
      expect(errors.some((e) => e.includes('원산지'))).toBe(true);
    }
  });
});
