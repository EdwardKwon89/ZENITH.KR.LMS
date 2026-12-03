import { describe, it, expect } from 'vitest';

// TASK-B-416 (Issue #1652): SHXK 품목 단가 화폐(invoice_currencycode) — 실제 함수 호출 검증.
// 소스 문자열 검사(R-09 금지) 대신 buildInvoiceFromItems / validateShxkPayload / orderItemSchema /
// formatCurrencyAmount를 그대로 실행해 반환값을 단언한다.

import { buildInvoiceFromItems } from '@/lib/ups/label-mapping';
import { validateShxkPayload, type ShxkPayloadShape } from '@/lib/shxk/validate-payload';
import { orderItemSchema } from '@/lib/validation/order';
import {
  ITEM_CURRENCIES,
  DEFAULT_ITEM_CURRENCY,
  normalizeItemCurrency,
  toShxkInvoiceCurrencyCode,
} from '@/lib/orders/item-currency';
import { formatCurrencyAmount } from '@/components/orders/ItemsTotalSummary';
import { sumItemAmountByCurrency } from '@/lib/orders/item-totals';

function invoiceOf(currency?: string) {
  return buildInvoiceFromItems([
    { items: [{ item_name: 'Widget', quantity: 1, unit_price: 10, hs_code: '8471300000', item_packing_unit: 'PCE', ...(currency === undefined ? {} : { currency }) }] },
  ]);
}

function validPayload(currency?: string): ShxkPayloadShape {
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
        ...(currency === undefined ? {} : { invoice_currencycode: currency }),
      },
    ],
  };
}

const CURRENCY_ERRORS = (errors: string[]) => errors.filter((e) => e.includes('화폐 코드'));

describe('TASK-B-416 허용 화폐 정본', () => {
  it('TC-416-01: 허용 목록은 USD·EUR·JPY 3종이고 기본값은 USD', () => {
    expect([...ITEM_CURRENCIES]).toEqual(['USD', 'EUR', 'JPY']);
    expect(DEFAULT_ITEM_CURRENCY).toBe('USD');
    expect(normalizeItemCurrency(undefined)).toBe('USD');
    expect(normalizeItemCurrency('')).toBe('USD');
    expect(normalizeItemCurrency('usd')).toBe('USD');
    expect(normalizeItemCurrency('RMB')).toBeNull();
    expect(normalizeItemCurrency('CNY')).toBeNull();
    expect(normalizeItemCurrency('KRW')).toBeNull();
    expect(toShxkInvoiceCurrencyCode('RMB')).toBe('RMB');
    expect(toShxkInvoiceCurrencyCode('KRW')).toBe('KRW');
  });
});

describe('TASK-B-416 buildInvoiceFromItems — invoice_currencycode 전송값', () => {
  it('TC-416-02: USD·EUR·JPY 각각 코드가 그대로 실린다', () => {
    expect(invoiceOf('USD')[0].invoice_currencycode).toBe('USD');
    expect(invoiceOf('EUR')[0].invoice_currencycode).toBe('EUR');
    expect(invoiceOf('JPY')[0].invoice_currencycode).toBe('JPY');
  });

  it('TC-416-03: 화폐가 비어 있으면 USD로 채운다', () => {
    expect(invoiceOf(undefined)[0].invoice_currencycode).toBe('USD');
    expect(invoiceOf('')[0].invoice_currencycode).toBe('USD');
  });

  it('TC-416-04: 허용 밖 값은 조용히 USD로 대체하지 않고 원문을 실어 검증에서 차단되게 한다', () => {
    expect(invoiceOf('KRW')[0].invoice_currencycode).toBe('KRW');
    expect(invoiceOf('RMB')[0].invoice_currencycode).toBe('RMB');
    expect(invoiceOf('CNY')[0].invoice_currencycode).toBe('CNY');
  });

  it('TC-416-05: 품목이 없을 때 폴백도 invoice_currencycode=USD를 포함한다', () => {
    const fallback = buildInvoiceFromItems([{ items: [] }]);
    expect(fallback[0].invoice_currencycode).toBe('USD');
  });
});

describe('TASK-B-416 validateShxkPayload — 전송 직전 차단', () => {
  it('TC-416-06: USD·EUR·JPY는 화폐 오류가 없다', () => {
    for (const code of ['USD', 'EUR', 'JPY']) {
      expect(CURRENCY_ERRORS(validateShxkPayload(validPayload(code)))).toEqual([]);
    }
  });

  it('TC-416-07: 허용 밖 값(RMB·CNY·KRW)은 명확한 오류로 차단한다', () => {
    for (const code of ['RMB', 'CNY', 'KRW']) {
      const errors = CURRENCY_ERRORS(validateShxkPayload(validPayload(code)));
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain(`품목 1: 화폐 코드 ${code}`);
      expect(errors[0]).toContain('허용되지 않습니다');
    }
  });
});

describe('TASK-B-416 orderItemSchema — 화면·서버·엑셀 공통 거부', () => {
  const base = { item_name: 'Widget', quantity: 1, unit_price: 10 };

  it('TC-416-08: 허용 3종은 통과하고 기본값은 USD', () => {
    expect(orderItemSchema.parse({ ...base }).currency).toBe('USD');
    expect(orderItemSchema.parse({ ...base, currency: 'EUR' }).currency).toBe('EUR');
    expect(orderItemSchema.parse({ ...base, currency: 'JPY' }).currency).toBe('JPY');
  });

  it('TC-416-09: 허용 3종은 대소문자 정규화 없이 대문자 코드로 저장한다', () => {
    expect(orderItemSchema.parse({ ...base, currency: 'usd' }).currency).toBe('USD');
  });

  it('TC-416-10: 허용 밖 값은 자동 변환 없이 거부된다(대량 등록 행 오류와 동일 경로)', () => {
    for (const code of ['RMB', 'CNY', 'KRW', 'GBP']) {
      const result = orderItemSchema.safeParse({ ...base, currency: code });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain(`화폐 코드 ${code}`);
      }
    }
  });
});

describe('TASK-B-416 화폐 표시', () => {
  it('TC-416-11: USD·EUR은 소수 2자리, JPY는 표준 소수 0자리로 표시한다', () => {
    expect(formatCurrencyAmount(1234.5, 'USD')).toBe('1,234.50 USD');
    expect(formatCurrencyAmount(1234.5, 'EUR')).toBe('1,234.50 EUR');
    expect(formatCurrencyAmount(1234.5, 'JPY')).toBe('1,235 JPY');
  });

  it('TC-416-12: 합계 집계는 통화 코드별로 분리한다', () => {
    const totals = sumItemAmountByCurrency([
      { items: [{ quantity: 2, unit_price: 10, currency: 'USD' }] },
      { items: [{ quantity: 1, unit_price: 5, currency: 'JPY' }] },
    ]);
    expect(totals).toEqual({ USD: 20, JPY: 5 });
  });
});
