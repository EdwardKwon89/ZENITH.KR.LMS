import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';

// TASK-B-421 (Issue #1677): 원산지 선택 컨트롤 — 실제 OrderRegistrationForm을 RTL로 렌더링해 값 단언.
//  - 선택지에 빈 값이 없다
//  - 화면 언어별 초기 선택값(ko→KOR, ja→JPN, zh→CHN, en→USA)
//  - 수정 화면은 저장값 유지
//  - 품목 추가 시에도 언어 기본값

const h = vi.hoisted(() => ({ locale: 'ko' }));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => h.locale,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() }, Toaster: () => null }));
vi.mock('framer-motion', () => ({ motion: { div: ({ children, ...p }: any) => <div>{children}</div> }, AnimatePresence: ({ children }: any) => <>{children}</> }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/app/actions/master', () => ({ getCurrentUserAffiliation: vi.fn().mockResolvedValue({ userId: 'u', userName: 'X', userEmail: 'x@x.kr', role: 'SHIPPER', orgId: '550e8400-e29b-41d4-a716-446655440001', orgName: 'M', orgAddress: 'S', orgBizNo: '1', orgCountryCode: 'KR', orgStateProvince: '', orgCity: '', orgAddressStreet: '', orgAddressDetail: '', orgZipcode: '', isIndividual: false, dummyIndividualId: '1' }) }));
vi.mock('@/app/actions/agency/shipper-link', () => ({ getAgencyOrgIdByShipper: vi.fn().mockResolvedValue(null) }));
vi.mock('@/app/actions/ups/rates', () => ({ getUpsProducts: vi.fn().mockResolvedValue([]) }));
vi.mock('@/app/actions/ups/freight', () => ({ estimateUpsFreight: vi.fn().mockResolvedValue({}) }));
vi.mock('@/app/actions/operations/order-services', () => ({ createOrderServices: vi.fn().mockResolvedValue({}) }));
vi.mock('@/app/actions/operations/address-book', () => ({ createAddressBookEntry: vi.fn().mockResolvedValue({}) }));
vi.mock('@/app/actions/operations/service-rates', () => ({ getAvailableServiceRates: vi.fn().mockResolvedValue({ rates: {}, combinations: [] }), getUsdKrwRate: vi.fn().mockResolvedValue(1350), getBaseCurrency: vi.fn().mockResolvedValue('KRW') }));
vi.mock('@/app/actions/orders', () => ({ createOrder: vi.fn().mockResolvedValue({ id: 'x', order_no: 'Z' }) }));
vi.mock('@/app/actions/operations/orders', () => ({ updateOrder: vi.fn().mockResolvedValue({ success: true }) }));
vi.mock('@/components/orders/UpsServiceSelector', () => ({ UpsServiceSelector: () => <div /> }));
vi.mock('@/components/orders/UpsFreightEstimateSection', () => ({ UpsFreightEstimateSection: () => <div /> }));
vi.mock('@/components/address-book/AddressBookSelector', () => ({ default: () => <div /> }));
vi.mock('@/components/common/AddressInput', () => ({ AddressInput: () => <div /> }));

import { OrderRegistrationForm } from '@/components/orders/OrderRegistrationForm';

const SHIPPER_ORG = '550e8400-e29b-41d4-a716-446655440001';

function editDefaults(countryOrigin?: string) {
  return {
    order_type: 'B2B' as const,
    shipper_id: SHIPPER_ORG,
    shipper_contact_name: 'Kim',
    shipper_contact_email: 'shipper@test.kr',
    shipper_contact_phone: '010-1',
    recipient_name: 'John',
    recipient_address: '123 St',
    recipient_phone: '010-2',
    recipient_country_code: 'US',
    recipient_city: 'LA',
    recipient_zipcode: '90001',
    delivery_method: 'DIRECT' as const,
    transport_mode: 'AIR' as const,
    origin_port_id: '550e8400-e29b-41d4-a716-446655440002',
    dest_port_id: '550e8400-e29b-41d4-a716-446655440003',
    packages: [{
      packing_unit: 'BOX', packing_count: 1, physical_box_count: 1, length: 0, width: 0, height: 0,
      gross_weight: 5, special_cargo_type: 'NONE', content_type: 'GENERAL',
      items: [{
        item_name: 'Widget', quantity: 1, unit_price: 1, currency: 'USD', item_packing_unit: 'PCE',
        ...(countryOrigin === undefined ? {} : { country_origin: countryOrigin }),
      }],
    }],
  } as any;
}

function renderForm(props: Record<string, unknown> = {}) {
  return render(<OrderRegistrationForm shippers={[]} ports={[]} {...props} />);
}

function originSelects(): HTMLSelectElement[] {
  return screen.queryAllByLabelText('Country of Origin') as HTMLSelectElement[];
}

beforeEach(() => {
  vi.clearAllMocks();
  h.locale = 'ko';
  global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) }) as any;
});

afterEach(() => {
  cleanup();
});

describe('TC-421-8: 원산지 선택 컨트롤', () => {
  it('선택지에 빈 값이 없고 alpha-3 249건이 들어 있다', () => {
    renderForm();
    const [select] = originSelects();
    expect(select).toBeTruthy();
    const values = Array.from(select.options).map((option) => option.value);
    expect(values).not.toContain('');
    expect(values.length).toBe(249);
    expect(values).toContain('KOR');
  });

  it('옵션 표시는 코드가 먼저 나온다 (KOR - 국가명)', () => {
    renderForm();
    const [select] = originSelects();
    const korean = Array.from(select.options).find((option) => option.value === 'KOR');
    expect(korean?.textContent?.startsWith('KOR - ')).toBe(true);
  });

  it('신규 등록 기본값 ko→KOR', () => {
    h.locale = 'ko';
    renderForm();
    expect(originSelects()[0].value).toBe('KOR');
  });

  it('신규 등록 기본값 ja→JPN / zh→CHN / en→USA', () => {
    for (const [locale, expected] of [['ja', 'JPN'], ['zh', 'CHN'], ['en', 'USA']] as const) {
      h.locale = locale;
      const view = renderForm();
      expect(originSelects()[0].value).toBe(expected);
      view.unmount();
    }
  });

  it('수정 화면은 저장값을 유지한다(언어 기본값으로 덮지 않음)', () => {
    h.locale = 'ko';
    renderForm({ defaultValues: editDefaults('JPN'), orderId: '550e8400-e29b-41d4-a716-446655440009' });
    expect(originSelects()[0].value).toBe('JPN');
  });

  it('품목을 추가해도 언어 기본값이 선택된다', () => {
    h.locale = 'ja';
    renderForm();
    expect(originSelects()).toHaveLength(1);
    fireEvent.click(screen.getByText('add_item'));
    const selects = originSelects();
    expect(selects.length).toBeGreaterThan(1);
    expect(selects[selects.length - 1].value).toBe('JPN');
  });
});
