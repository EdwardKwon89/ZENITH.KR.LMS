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
  it('TC-416-01: 허용 목록은 USD·RMB·EUR 3종이고 기본값은 USD', () => {
    expect([...ITEM_CURRENCIES]).toEqual(['USD', 'RMB', 'EUR']);
    expect(DEFAULT_ITEM_CURRENCY).toBe('USD');
    expect(normalizeItemCurrency(undefined)).toBe('USD');
    expect(normalizeItemCurrency('')).toBe('USD');
    expect(normalizeItemCurrency('usd')).toBe('USD');
    expect(normalizeItemCurrency('CNY')).toBe('RMB');
    expect(normalizeItemCurrency('KRW')).toBeNull();
    expect(toShxkInvoiceCurrencyCode('CNY')).toBe('RMB');
    expect(toShxkInvoiceCurrencyCode('KRW')).toBe('KRW');
  });
});

describe('TASK-B-416 buildInvoiceFromItems — invoice_currencycode 전송값', () => {
  it('TC-416-02: USD·RMB·EUR 각각 코드가 그대로 실린다', () => {
    expect(invoiceOf('USD')[0].invoice_currencycode).toBe('USD');
    expect(invoiceOf('RMB')[0].invoice_currencycode).toBe('RMB');
    expect(invoiceOf('EUR')[0].invoice_currencycode).toBe('EUR');
  });

  it('TC-416-03: 화폐가 비어 있으면 USD, 레거시 CNY는 RMB로 변환된다', () => {
    expect(invoiceOf(undefined)[0].invoice_currencycode).toBe('USD');
    expect(invoiceOf('')[0].invoice_currencycode).toBe('USD');
    expect(invoiceOf('CNY')[0].invoice_currencycode).toBe('RMB');
  });

  it('TC-416-04: 허용 밖 값은 조용히 USD로 대체하지 않고 원문을 실어 검증에서 차단되게 한다', () => {
    expect(invoiceOf('KRW')[0].invoice_currencycode).toBe('KRW');
    expect(invoiceOf('JPY')[0].invoice_currencycode).toBe('JPY');
  });

  it('TC-416-05: 품목이 없을 때 폴백도 invoice_currencycode=USD를 포함한다', () => {
    const fallback = buildInvoiceFromItems([{ items: [] }]);
    expect(fallback[0].invoice_currencycode).toBe('USD');
  });
});

describe('TASK-B-416 validateShxkPayload — 전송 직전 차단', () => {
  it('TC-416-06: USD·RMB·EUR는 화폐 오류가 없다', () => {
    for (const code of ['USD', 'RMB', 'EUR']) {
      expect(CURRENCY_ERRORS(validateShxkPayload(validPayload(code)))).toEqual([]);
    }
  });

  it('TC-416-07: 레거시 CNY는 통과(간주)하고, KRW·JPY는 명확한 오류로 차단한다', () => {
    expect(CURRENCY_ERRORS(validateShxkPayload(validPayload('CNY')))).toEqual([]);

    const krw = CURRENCY_ERRORS(validateShxkPayload(validPayload('KRW')));
    expect(krw).toHaveLength(1);
    expect(krw[0]).toContain('품목 1: 화폐 코드 KRW');
    expect(krw[0]).toContain('허용되지 않습니다');

    expect(CURRENCY_ERRORS(validateShxkPayload(validPayload('JPY')))).toHaveLength(1);
  });
});

describe('TASK-B-416 orderItemSchema — 화면·서버·엑셀 공통 거부', () => {
  const base = { item_name: 'Widget', quantity: 1, unit_price: 10 };

  it('TC-416-08: 허용 3종은 통과하고 기본값은 USD', () => {
    expect(orderItemSchema.parse({ ...base }).currency).toBe('USD');
    expect(orderItemSchema.parse({ ...base, currency: 'RMB' }).currency).toBe('RMB');
    expect(orderItemSchema.parse({ ...base, currency: 'EUR' }).currency).toBe('EUR');
  });

  it('TC-416-09: 레거시 CNY는 RMB로 정규화해 저장한다', () => {
    expect(orderItemSchema.parse({ ...base, currency: 'CNY' }).currency).toBe('RMB');
  });

  it('TC-416-10: 허용 밖 값은 자동 변환 없이 거부된다(대량 등록 행 오류와 동일 경로)', () => {
    for (const code of ['KRW', 'JPY', 'GBP']) {
      const result = orderItemSchema.safeParse({ ...base, currency: code });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toContain(`화폐 코드 ${code}`);
      }
    }
  });
});

describe('TASK-B-416 화폐 표시', () => {
  it('TC-416-11: RMB는 CNY 서식으로 숫자를 만들고 라벨은 RMB를 유지한다', () => {
    expect(formatCurrencyAmount(1234.5, 'RMB')).toBe('1,234.50 RMB');
    expect(formatCurrencyAmount(1234.5, 'USD')).toBe('1,234.50 USD');
  });

  it('TC-416-12: 합계 집계에서 레거시 CNY와 RMB는 같은 화폐로 묶인다', () => {
    const totals = sumItemAmountByCurrency([
      { items: [{ quantity: 2, unit_price: 10, currency: 'CNY' }] },
      { items: [{ quantity: 1, unit_price: 5, currency: 'RMB' }] },
    ]);
    expect(totals).toEqual({ RMB: 25 });
  });
});
