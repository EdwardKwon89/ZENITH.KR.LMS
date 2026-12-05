// TASK-B-416 (Issue #1652): 등록·수정 화면 품목 통화 선택지 검증
// - 선택지는 USD·EUR·JPY 3종, 새 품목 기본 USD
// - 기존 오더의 허용 밖 값(KRW 등)은 USD로 덮어쓰지 않고 보존 표시 + 선택 불가(전송 차단)
import { render, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import React from 'react';

vi.mock('next-intl', () => ({
  // TASK-B-421: 폼이 화면 언어를 읽으므로 useLocale 목을 추가한다.
  useLocale: () => 'ko',
  useTranslations: () => (key: string) => key,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() }, Toaster: () => null }));
vi.mock('framer-motion', () => ({ motion: { div: ({ children }: any) => <div>{children}</div> }, AnimatePresence: ({ children }: any) => <>{children}</> }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/app/actions/master', () => ({
  getCurrentUserAffiliation: vi.fn().mockResolvedValue(null),
}));
vi.mock('@/app/actions/agency/shipper-link', () => ({ getAgencyOrgIdByShipper: vi.fn().mockResolvedValue(null) }));
vi.mock('@/app/actions/ups/rates', () => ({ getUpsProducts: vi.fn().mockResolvedValue([]) }));
vi.mock('@/app/actions/ups/freight', () => ({ estimateUpsFreight: vi.fn().mockResolvedValue({}) }));
vi.mock('@/app/actions/operations/order-services', () => ({ createOrderServices: vi.fn().mockResolvedValue({}) }));
vi.mock('@/app/actions/operations/address-book', () => ({ createAddressBookEntry: vi.fn().mockResolvedValue({}) }));
vi.mock('@/app/actions/operations/service-rates', () => ({
  getAvailableServiceRates: vi.fn().mockResolvedValue({ rates: {}, combinations: [] }),
  getUsdKrwRate: vi.fn().mockResolvedValue(1350),
  getBaseCurrency: vi.fn().mockResolvedValue('KRW'),
}));
vi.mock('@/app/actions/orders', () => ({ createOrder: vi.fn().mockResolvedValue({}) }));
vi.mock('@/app/actions/operations/orders', () => ({ updateOrder: vi.fn().mockResolvedValue({}) }));
vi.mock('@/components/orders/UpsServiceSelector', () => ({ UpsServiceSelector: () => <div /> }));
vi.mock('@/components/orders/UpsFreightEstimateSection', () => ({ UpsFreightEstimateSection: () => <div /> }));
vi.mock('@/components/address-book/AddressBookSelector', () => ({ default: () => <div /> }));

import { OrderRegistrationForm } from '@/components/orders/OrderRegistrationForm';

const SHIPPER_ORG = '550e8400-e29b-41d4-a716-446655440001';

function defaults(currency?: string, itemOverrides: Record<string, unknown> = {}) {
  return {
    order_type: 'B2B' as const,
    shipper_id: SHIPPER_ORG,
    shipper_contact_name: 'Kim',
    recipient_name: 'John',
    recipient_address: '123 St',
    recipient_phone: '010-2',
    recipient_country_code: 'US',
    recipient_zipcode: '90001',
    recipient_city: 'LA',
    shipper_contact_phone: '010-0000-0000',
    transport_mode: 'AIR' as const,
    packages: [{
      packing_unit: 'BOX', packing_count: 1, physical_box_count: 1, length: 0, width: 0, height: 0,
      gross_weight: 5, special_cargo_type: 'NONE', content_type: 'GENERAL',
      items: [{ item_name: 'Widget', quantity: 1, unit_price: 1, item_packing_unit: 'EA', ...(currency === undefined ? {} : { currency }), ...itemOverrides }],
    }],
  } as any;
}

function renderForm(defaultValues: any) {
  return render(
    <OrderRegistrationForm
      shippers={[{ id: SHIPPER_ORG, name: 'Shipper Co' }] as any}
      ports={[]}
      defaultValues={defaultValues}
    />
  );
}

function currencySelect(container: HTMLElement): HTMLSelectElement | null {
  return container.querySelector('select[name="packages.0.items.0.currency"]');
}

afterEach(() => cleanup());

describe('TASK-B-416 등록·수정 화면 통화 선택지', () => {
  it('TC-416-13: 선택지는 USD·EUR·JPY 3종이고 기본값은 USD', () => {
    const { container } = renderForm(defaults());
    const select = currencySelect(container);
    expect(select).not.toBeNull();
    const values = Array.from(select!.options).map((o) => o.value);
    expect(values).toEqual(['USD', 'EUR', 'JPY']);
    expect(select!.value).toBe('USD');
  });

  it('TC-416-14: 기존 오더의 허용 밖 값은 보존 표시되고 선택 불가(전송 차단)', () => {
    for (const code of ['RMB', 'KRW']) {
      const { container } = renderForm(defaults(code));
      const select = currencySelect(container)!;
      const legacy = Array.from(select.options).find((o) => o.value === code);
      expect(legacy).toBeTruthy();
      expect(legacy!.disabled).toBe(true);
      expect(legacy!.textContent).toContain('허용 외');
      expect(select.value).toBe(code);
      cleanup();
    }
  });

  it('TC-416-15: 제거된 CNY도 허용 외 값으로 표시된다', () => {
    const { container } = renderForm(defaults('CNY'));
    const select = currencySelect(container)!;
    const legacy = Array.from(select.options).find((o) => o.value === 'CNY');
    expect(legacy).toBeTruthy();
    expect(legacy!.textContent).toContain('허용 외');
  });
});
