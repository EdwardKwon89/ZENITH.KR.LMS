// TASK-B-399 PR2 (Issue #1566):表单 shipper_company 컨트롤 — 수기 모드 전용 노출·초기화·수정 복원.
// 구현 전 이 파일은 현행 코드에서 실패해야 한다(R-09 test-first).
import { render, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';

const h = vi.hoisted(() => ({ mockGetCurrentUserAffiliation: vi.fn() }));

vi.mock('next-intl', () => ({
  // TASK-B-421: 폼이 화면 언어를 읽으므로 useLocale 목을 추가한다.
  useLocale: () => 'ko',
  useTranslations: () => (key: string) => {
    const map: Record<string, string> = {
      shipper_label: 'Shipper',
      shipper_company: 'Shipper company',
      shipper_company_required: 'Shipper company is required.',
      submit: 'Submit',
      shipper_biz_no: 'Biz No',
      shipper_contact: 'Shipper Contact',
      form_address: 'Address',
      form_address_detail: 'Detail Address',
      form_country: 'Country',
      form_zipcode: 'Zip Code',
      form_state_province: 'State / Province',
      form_city: 'City',
      form_address_search: 'Search',
    };
    return map[key] ?? key;
  },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() }, Toaster: () => null }));
vi.mock('framer-motion', () => ({ motion: { div: ({ children }: any) => <div>{children}</div> }, AnimatePresence: ({ children }: any) => <>{children}</> }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/app/actions/master', () => ({ getCurrentUserAffiliation: (...args: any[]) => h.mockGetCurrentUserAffiliation(...args) }));
vi.mock('@/app/actions/agency/shipper-link', () => ({ getAgencyOrgIdByShipper: vi.fn().mockResolvedValue(null) }));
vi.mock('@/app/actions/ups/rates', () => ({ getUpsProducts: vi.fn().mockResolvedValue([]) }));
vi.mock('@/app/actions/ups/freight', () => ({ estimateUpsFreight: vi.fn().mockResolvedValue({}) }));
vi.mock('@/app/actions/operations/order-services', () => ({ createOrderServices: vi.fn().mockResolvedValue({}) }));
vi.mock('@/app/actions/operations/address-book', () => ({ createAddressBookEntry: vi.fn().mockResolvedValue({}) }));
vi.mock('@/app/actions/operations/service-rates', () => ({ getAvailableServiceRates: vi.fn().mockResolvedValue({ rates: {}, combinations: [] }), getUsdKrwRate: vi.fn().mockResolvedValue(1350), getBaseCurrency: vi.fn().mockResolvedValue('KRW') }));
vi.mock('@/app/actions/orders', () => ({ createOrder: vi.fn().mockResolvedValue({}) }));
vi.mock('@/app/actions/operations/orders', () => ({ updateOrder: vi.fn().mockResolvedValue({}) }));
vi.mock('@/components/orders/UpsServiceSelector', () => ({ UpsServiceSelector: () => <div /> }));
vi.mock('@/components/orders/UpsFreightEstimateSection', () => ({ UpsFreightEstimateSection: () => <div /> }));
vi.mock('@/components/address-book/AddressBookSelector', () => ({ default: () => <div /> }));

import { OrderRegistrationForm } from '@/components/orders/OrderRegistrationForm';

const SHIPPER_ORG = '39900000-0000-4000-8000-000000000001';

function defaults(overrides: Record<string, unknown> = {}) {
  return {
    order_type: 'B2B',
    shipper_id: SHIPPER_ORG,
    shipper_name: 'MASTER AIR',
    shipper_contact_name: 'Kim',
    recipient_name: 'John',
    recipient_address: '123 St',
    recipient_phone: '010-2',
    recipient_country_code: 'US',
    recipient_zipcode: '90001',
    recipient_city: 'LA',
    shipper_contact_phone: '010-0000-0000',
    transport_mode: 'UPS',
    origins_port_id: undefined,
    packages: [{
      packing_unit: 'BOX', packing_count: 1, physical_box_count: 1, length: 0, width: 0, height: 0,
      gross_weight: 5, special_cargo_type: 'NONE', content_type: 'GENERAL',
      items: [{ item_name: 'W', quantity: 1, unit_price: 1, currency: 'USD', item_packing_unit: 'EA' }],
    }],
    ...overrides,
  };
}

function renderForm(overrides: Record<string, unknown> = {}, props: Record<string, unknown> = {}) {
  return render(
    <OrderRegistrationForm
      shippers={[{ id: SHIPPER_ORG, name: 'MASTER AIR' }]}
      ports={[]}
      defaultValues={defaults(overrides) as any}
      {...props}
    />
  );
}

function clickToggle(container: HTMLElement, text: string) {
  const button = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === text);
  expect(button).toBeTruthy();
  fireEvent.click(button!);
}

afterEach(() => cleanup());

describe('TASK-B-399 PR2 — shipper_company 컨트롤 모드 전환', () => {
  beforeEach(() => {
    h.mockGetCurrentUserAffiliation.mockResolvedValue({
      userId: 'u', userName: 'User Kim', userEmail: 'kim@fixture.invalid', userPhone: '010-9999-9999', role: 'SHIPPER',
      orgId: SHIPPER_ORG, orgName: 'MASTER AIR', orgAddress: 'Seoul HQ',
      orgBizNo: '111-11-22222', orgCountryCode: 'KR', orgStateProvince: '41', orgCity: 'Seongnam-si',
      orgAddressStreet: 'Street 1', orgAddressDetail: 'Bldg 2', orgZipcode: '04515',
      isIndividual: false, dummyIndividualId: '11111111-1111-4111-8111-111111111111',
    });
  });

  it('TC-PR2-30: 내 정보 사용(auto)에서는 컨트롤 미노출', () => {
    const { container } = renderForm();
    expect(container.querySelector('input[name="shipper_company"]')).toBeNull();
  });

  it('TC-PR2-31: 수기입력 전환 시 필수 표기 컨트롤 노출 + 값 초기화', async () => {
    const { container } = renderForm({ shipper_company: 'Stale Co' });
    clickToggle(container, '수기입력');

    const input = container.querySelector('input[name="shipper_company"]') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.value).toBe('');
    expect(input.maxLength).toBe(200);
    expect(container.textContent).toContain('Shipper company *');
  });

  it('TC-PR2-32: 다시 내 정보 사용 전환 시 컨트롤 숨김', () => {
    const { container } = renderForm();
    clickToggle(container, '수기입력');
    clickToggle(container, '내 정보 사용');
    expect(container.querySelector('input[name="shipper_company"]')).toBeNull();
  });

  it('TC-PR2-33: 수정 모드에서 저장된 수기 값 복원', async () => {
    const { container } = renderForm(
      { shipper_name: 'Saved Different Name', shipper_company: 'Stored Manual Co' },
      { orderId: '39900000-0000-4000-8000-000000000099' },
    );
    await waitFor(() => {
      const input = container.querySelector('input[name="shipper_company"]') as HTMLInputElement | null;
      expect(input?.value).toBe('Stored Manual Co');
    });
  });
});
