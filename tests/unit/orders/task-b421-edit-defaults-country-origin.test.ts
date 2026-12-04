// TASK-B-421 후속 (Issue #1677) — 수정 화면 원산지(alpha-2) 저장값 유지 테스트.
// 요구사항 7: 수정 화면은 저장값이 선택된 상태여야 하며, 없을 때만 KR 폴백.
import { describe, it, expect } from 'vitest';
import { buildOrderEditDefaults } from '@/lib/orders/edit-defaults';

function orderWithItems(items: Array<Record<string, unknown>>) {
  return {
    order_type: 'B2B',
    shipper_id: 'shipper-1',
    transport_mode: 'UPS',
    shipper_name: 'Saved Shipper',
    shipper_address: '서울',
    shipper_address_english: 'Seoul',
    shipper_contact_phone: '010-1234-5678',
    recipient_phone: '010-2222-3333',
    packages: [
      {
        id: 'pkg-1',
        packing_unit: 'BOX',
        packing_count: 1,
        gross_weight: 5,
        special_cargo_type: 'NONE',
        content_type: 'NONDOC',
        items,
      },
    ],
  } as any;
}

describe('TC-421-6: 수정 화면 원산지', () => {
  it('저장값을 그대로 유지한다(화면 언어 기본값으로 덮지 않음)', () => {
    const defaults = buildOrderEditDefaults(orderWithItems([
      { item_name: 'Widget', quantity: 1, unit_price: 10, currency: 'USD', hs_code: '8471300000', item_packing_unit: 'PCE', country_origin: 'JP' },
    ]));
    expect((defaults.packages[0] as any).items[0].country_origin).toBe('JP');
  });

  it('저장값이 없는 구 데이터만 KR로 폴백한다', () => {
    const defaults = buildOrderEditDefaults(orderWithItems([
      { item_name: 'Widget', quantity: 1, unit_price: 10, currency: 'USD', hs_code: '8471300000', item_packing_unit: 'PCE' },
    ]));
    expect((defaults.packages[0] as any).items[0].country_origin).toBe('KR');
  });

  it('여러 품목의 원산지를 각각 유지한다', () => {
    const defaults = buildOrderEditDefaults(orderWithItems([
      { item_name: 'A', quantity: 1, unit_price: 1, currency: 'USD', item_packing_unit: 'PCE', country_origin: 'CN' },
      { item_name: 'B', quantity: 1, unit_price: 1, currency: 'USD', item_packing_unit: 'PCE', country_origin: 'US' },
    ]));
    const items = (defaults.packages[0] as any).items;
    expect(items.map((item: any) => item.country_origin)).toEqual(['CN', 'US']);
  });
});
