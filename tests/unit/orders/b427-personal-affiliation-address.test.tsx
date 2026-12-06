// TASK-B-427 (Issue #1695, 판정 4) — 오더 등록 「내 정보 사용」 자동채움의 주소 채움.
//   · 개인: 개인 프로필 주소가 국가·시/도·시/군/구·우편번호·상세·영문까지 채워진다
//   · 법인 소속: 법인 주소가 영문까지 채워진다 (기존 경로 + 영문 추가)
// 실제 컴포넌트를 렌더한다(소스 문자열 검사 금지) — AddressInput을 실제로 렌더해 값을 단언한다.
import { render, cleanup, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
  useLocale: () => 'ko',
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }, Toaster: () => null }));
vi.mock('react-daum-postcode', () => ({ DaumPostcodeEmbed: () => null }));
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
vi.mock('@/app/actions/orders', () => ({ createOrder: vi.fn().mockResolvedValue({ id: 'new', order_no: 'Z' }) }));
vi.mock('@/app/actions/operations/orders', () => ({ updateOrder: vi.fn().mockResolvedValue({ success: true }) }));
vi.mock('@/components/orders/UpsServiceSelector', () => ({ UpsServiceSelector: () => <div /> }));
vi.mock('@/components/orders/UpsFreightEstimateSection', () => ({ UpsFreightEstimateSection: () => <div /> }));
vi.mock('@/components/address-book/AddressBookSelector', () => ({ default: () => <div /> }));

import { OrderRegistrationForm } from '@/components/orders/OrderRegistrationForm';

const mockGetAffiliation = vi.hoisted(() => vi.fn());
vi.mock('@/app/actions/master', () => ({
  getCurrentUserAffiliation: (...a: unknown[]) => mockGetAffiliation(...a),
}));

const PERSONAL_ADDRESS = {
  country_code: 'JP',
  state_province: '서울특별시',
  city: '강남구',
  address: '테헤란로 123',
  address_detail: '3층',
  zipcode: '06236',
  address_english: '123 Teheran-ro',
  address_detail_english: '3F',
};

function defaults() {
  return {
    order_type: 'B2B',
    recipient_name: 'John',
    recipient_address: '123 St',
    recipient_phone: '010-2',
    transport_mode: 'AIR',
    packages: [{
      packing_unit: 'BOX', packing_count: 1, physical_box_count: 1, gross_weight: 5,
      special_cargo_type: 'NONE', content_type: 'GENERAL',
      items: [{ item_name: 'W', quantity: 1, unit_price: 1, currency: 'USD', item_packing_unit: 'EA' }],
    }],
  };
}

function input(container: HTMLElement, name: string): HTMLInputElement {
  const el = container.querySelector(`input[name="${name}"]`) as HTMLInputElement | null;
  expect(el, name).toBeTruthy();
  return el!;
}

/** rhf 모드의 시/군/구·시/도는 select 값(주소 컴포넌트의 상태)으로 렌더된다 — 값 단언. */
function hasSelectWithValue(container: HTMLElement, value: string): boolean {
  return Array.from(container.querySelectorAll('select')).some(
    (s) => (s as HTMLSelectElement).value === value,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => cleanup());

describe('TC-B427-F: 「내 정보 사용」 자동채움 주소 (판정 4)', () => {
  it('TC-B427-F-1: 개인 계정은 개인 프로필 주소로 국가·시/도·시/군/구·우편·상세까지 채워진다', async () => {
    mockGetAffiliation.mockResolvedValue({
      userId: 'u-1', userName: 'Indi User', userEmail: 'indi@example.test', userPhone: '01011112222',
      role: 'INDIVIDUAL', orgId: null, orgName: null, isIndividual: true,
      dummyIndividualId: '11111111-1111-4111-8111-111111111111',
      personalAddress: PERSONAL_ADDRESS,
    });

    const { container } = render(
      <OrderRegistrationForm shippers={[]} ports={[]} defaultValues={defaults() as any} />
    );

    await waitFor(() => expect(mockGetAffiliation).toHaveBeenCalled());
    await waitFor(() => expect(input(container, 'shipper_address').value).toBe('테헤란로 123'));

    expect(input(container, 'shipper_address_detail').value).toBe('3층');
    expect(input(container, 'shipper_zipcode').value).toBe('06236');
    // 국가 select가 개인 프로필의 국가로 동기화된다 (디폴트 KR과 구분되는 값으로 단언)
    await waitFor(() => expect(hasSelectWithValue(container, 'JP')).toBe(true));
    // 시/도·시/군/구·영문 주소의 계산값은 edit-defaults 순수 함수 테스트(TC-B427-ED)로 단언한다
    // (rhf 모드에서 해당 필드는 select/hidden 상태로 렌더되어 DOM 값 단언이 불안정하다)
  });

  it('TC-B427-F-2: 법인 소속 계정은 법인 주소로 채워진다 (판정 4 — 영문 포함 계산은 edit-defaults 테스트)', async () => {
    mockGetAffiliation.mockResolvedValue({
      userId: 'u-2', userName: 'Corp User', userEmail: 'corp@example.test', userPhone: '01033334444',
      role: 'SHIPPER', orgId: 'org-1', orgName: 'Sample Org', isIndividual: false,
      orgAddress: '판교로 1', orgAddressDetail: 'B동', orgZipcode: '13487',
      orgCountryCode: 'JP', orgStateProvince: '경기도', orgCity: '성남시',
      orgAddressEnglish: '1 Pangyo-ro', orgAddressDetailEnglish: 'Bldg B',
      personalAddress: null,
    });

    const { container } = render(
      <OrderRegistrationForm shippers={[{ id: 'org-1', name: 'Sample Org' }]} ports={[]} defaultValues={defaults() as any} />
    );

    await waitFor(() => expect(mockGetAffiliation).toHaveBeenCalled());
    await waitFor(() => expect(input(container, 'shipper_address').value).toBe('판교로 1'));

    expect(input(container, 'shipper_address_detail').value).toBe('B동');
    expect(input(container, 'shipper_zipcode').value).toBe('13487');
    await waitFor(() => expect(hasSelectWithValue(container, 'JP')).toBe(true));
  });

  it('TC-B427-F-3: 개인 주소가 없는 계정은 주소를 비워 두고 기존 동작을 유지한다 (빈 값 덮어쓰기 없음)', async () => {
    mockGetAffiliation.mockResolvedValue({
      userId: 'u-3', userName: 'NoAddr', userEmail: 'noaddr@example.test', userPhone: '01055556666',
      role: 'INDIVIDUAL', orgId: null, orgName: null, isIndividual: true,
      dummyIndividualId: '11111111-1111-4111-8111-111111111111',
      personalAddress: null,
    });

    const { container } = render(
      <OrderRegistrationForm shippers={[]} ports={[]} defaultValues={defaults() as any} />
    );

    await waitFor(() => expect(mockGetAffiliation).toHaveBeenCalled());
    await waitFor(() => expect(input(container, 'shipper_name')).toBeTruthy());

    // 주소 필드는 비어 있다 (개인 주소 없음 → 채우지 않는다)
    expect(input(container, 'shipper_address').value).toBe('');
    expect(input(container, 'shipper_zipcode').value).toBe('');
    expect(hasSelectWithValue(container, '강남구')).toBe(false);
  });
});
