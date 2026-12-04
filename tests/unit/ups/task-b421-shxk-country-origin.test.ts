// TASK-B-421 (Issue #1677): SHXK invoice[].country_origin — 실제 함수 호출 검증.
// buildInvoiceFromItems / validateShxkPayload를 그대로 실행해 반환값을 단언한다(문자열 검사 금지).
import { describe, it, expect } from 'vitest';

import { buildInvoiceFromItems, SHXK_COUNTRY_ORIGIN_FORMAT, toShxkCountryOrigin } from '@/lib/ups/label-mapping';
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
  it('전송 형식은 alpha-2다 (실호출에서 alpha-3 거절 확인)', () => {
    expect(SHXK_COUNTRY_ORIGIN_FORMAT).toBe('alpha2');
  });

  it('저장값(alpha-3)을 전송 형식(alpha-2)으로 변환한다', () => {
    const invoice = invoiceOf('JPN');
    expect(invoice[0].country_origin).toBe('JP');
  });

  it('원산지가 없으면 KOR의 alpha-2(KR)를 싣는다', () => {
    const invoice = invoiceOf();
    expect(invoice[0].country_origin).toBe('KR');
  });

  it('소문자·공백은 정규화한다', () => {
    expect(invoiceOf(' jpn ')[0].country_origin).toBe('JP');
  });

  it('품목이 없을 때의 기본 품목에도 KOR을 넣는다(요구사항 5)', () => {
    const invoice = buildInvoiceFromItems([{ items: [] }]) as Array<Record<string, unknown>>;
    expect(invoice).toHaveLength(1);
    expect(invoice[0].invoice_enname).toBe('General Merchandise');
    expect(invoice[0].country_origin).toBe('KR');
  });

  it('toShxkCountryOrigin은 alpha-2로 변환한다', () => {
    expect(toShxkCountryOrigin('KOR')).toBe('KR');
    expect(toShxkCountryOrigin('USA')).toBe('US');
    expect(toShxkCountryOrigin(undefined)).toBe('KR');
  });

  it('정상 payload는 검증을 통과한다', () => {
    expect(validateShxkPayload(validPayload('KR'))).toEqual([]);
  });

  it('원산지가 없으면 전송 검증은 통과한다(명세에 필수 규정 없음 — builder가 항상 채움)', () => {
    expect(validateShxkPayload(validPayload())).toEqual([]);
  });

  it('형식 위반·길이 초과는 전송 직전 차단한다', () => {
    const badFormat = validateShxkPayload(validPayload('kor'));
    expect(badFormat.some((e) => e.includes('원산지'))).toBe(true);

    const tooLong = validateShxkPayload(validPayload('K'.repeat(51)));
    expect(tooLong.some((e) => e.includes('원산지'))).toBe(true);
  });
});
