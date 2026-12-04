// TASK-B-401 (Issue #1573, IMP-220): UPS 오더 수정 모드 화주명 자동 모드 오인·
// "내 정보 사용" 전환 시 화주 정보 소실 방지 — 값 단언 회귀 테스트.
//
// ① 저장된 화주명이 조직명과 같은 오더의 수정 모드는 auto(내 정보 사용)로 열려야 한다
// ② 조직 정보가 비어 있는 오더에서 "내 정보 사용" 전환 시 저장값이 빈 값으로 덮어써지지 않는다
// ②b affiliation 로드 실패(복원할 값 없음) 시 전환을 막고 기존 입력을 유지한다
// ③ 화주 배지가 Checking... 대신 affiliation/저장값으로 결정된다
//
// 실제 OrderRegistrationForm 컴포넌트를 RTL로 렌더링한다 (그림자 테스트 금지).
// 단언은 입력값·disabled 상태·DOM 쿼리로 한다 (소스 문자열 검사 금지).
import { render, fireEvent, cleanup, waitFor, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';

const h = vi.hoisted(() => ({ mockGetCurrentUserAffiliation: vi.fn() }));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => {
    const map: Record<string, string> = {
      shipper_label: 'Shipper', submit: 'Submit', shipper_company: 'Shipper company',
      shipper_company_required: 'Shipper company is required.',
      contact_person: 'Contact', shipper_contact: 'Phone',
    };
    return map[key] ?? key;
  },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() }, Toaster: () => null }));
vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: any) => <div>{children}</div> },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/app/actions/master', () => ({
  getCurrentUserAffiliation: (...args: any[]) => h.mockGetCurrentUserAffiliation(...args),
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
vi.mock('@/app/actions/orders', () => ({ createOrder: vi.fn().mockResolvedValue({ id: 'x', order_no: 'Z' }) }));
vi.mock('@/app/actions/operations/orders', () => ({ updateOrder: vi.fn().mockResolvedValue({ success: true }) }));
vi.mock('@/components/orders/UpsServiceSelector', () => ({ UpsServiceSelector: () => <div /> }));
vi.mock('@/components/orders/UpsFreightEstimateSection', () => ({ UpsFreightEstimateSection: () => <div /> }));
vi.mock('@/components/address-book/AddressBookSelector', () => ({ default: () => <div /> }));
vi.mock('@/components/common/AddressInput', () => ({ AddressInput: () => <div data-testid="address-input" /> }));

import { OrderRegistrationForm } from '@/components/orders/OrderRegistrationForm';
import { toast } from 'sonner';

const SHIPPER_ORG = '550e8400-e29b-41d4-a716-446655440001';
const ORG_NAME = 'MASTER AIR';

function affiliationFull(overrides: Record<string, unknown> = {}) {
  return {
    userId: 'u', userName: 'User Kim', userEmail: 'kim@fixture.invalid', userPhone: '010-9999-9999',
    role: 'SHIPPER', orgId: SHIPPER_ORG, orgName: ORG_NAME, orgAddress: 'Seoul HQ',
    orgBizNo: '111-11-22222', orgCountryCode: 'KR', orgStateProvince: '41', orgCity: 'Seongnam-si',
    orgAddressStreet: 'Street 1', orgAddressDetail: 'Bldg 2', orgZipcode: '04515',
    isIndividual: false, dummyIndividualId: '11111111-1111-4111-8111-111111111111',
    ...overrides,
  };
}

// 조직 정보가 비어 있는 소속 (orgName/userName/주소 전부 null)
function affiliationEmptyOrg() {
  return affiliationFull({
    orgId: '99999999-9999-4999-8999-999999999999',
    orgName: null, userName: null, userEmail: null, userPhone: null,
    orgAddress: null, orgBizNo: null, orgStateProvince: null, orgCity: null,
    orgAddressStreet: null, orgAddressDetail: null, orgZipcode: null,
  });
}

function defaults(overrides: Record<string, unknown> = {}) {
  return {
    order_type: 'B2B',
    shipper_id: SHIPPER_ORG,
    shipper_name: ORG_NAME,
    shipper_contact_name: 'Kim',
    shipper_contact_email: 'orig@test.kr',
    recipient_name: 'John',
    recipient_address: '123 St',
    recipient_phone: '010-2',
    transport_mode: 'AIR',
    packages: [{
      packing_unit: 'BOX', packing_count: 1, physical_box_count: 1, length: 0, width: 0, height: 0,
      gross_weight: 5, special_cargo_type: 'NONE', content_type: 'GENERAL',
      items: [{ item_name: 'W', quantity: 1, unit_price: 1, currency: 'USD', item_packing_unit: 'EA' }],
    }],
    ...overrides,
  };
}

function renderForm(props: Record<string, unknown>, shippers: any[] = []) {
  return render(
    <OrderRegistrationForm
      shippers={shippers}
      ports={[]}
      defaultValues={defaults() as any}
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

describe('TASK-B-401: 수정 모드 화주명 자동 모드 오인·전환 시 정보 소실 방지 (Issue #1573)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.mockGetCurrentUserAffiliation.mockResolvedValue(affiliationFull());
  });

  it('TC-B401-01 (문제 ①): 저장 화주명 = 조직명인 오더의 수정 모드는 auto(내 정보 사용)로 열린다', async () => {
    // shippers 목록에 shipper_id가 없어 autoShipperName이 affiliation 로드 전에는 빈 값인 케이스
    const { container } = renderForm(
      { orderId: 'order-401', defaultValues: defaults({ shipper_name: ORG_NAME }) },
      [],
    );
    const input = container.querySelector('input[name="shipper_name"]') as HTMLInputElement;
    expect(input).toBeTruthy();

    // 조직 정보 로드 완료 후: 저장값('MASTER AIR') === autoShipperName(조직명) → auto 유지
    await waitFor(() => expect(input.disabled).toBe(true));
    expect(input.value).toBe(ORG_NAME);
    expect(h.mockGetCurrentUserAffiliation).toHaveBeenCalled();
  });

  it('TC-B401-02 (문제 ②): 조직 정보가 비어 있는 오더에서 "내 정보 사용" 전환 시 저장값이 유지된다', async () => {
    h.mockGetCurrentUserAffiliation.mockResolvedValue(affiliationEmptyOrg());
    const { container } = renderForm(
      {
        orderId: 'order-401',
        defaultValues: defaults({
          shipper_name: 'Saved Custom Shipper',
          shipper_contact_name: 'Saved Contact',
          shipper_contact_email: 'saved@test.kr',
        }),
      },
      [],
    );
    const nameInput = container.querySelector('input[name="shipper_name"]') as HTMLInputElement;
    await waitFor(() => expect(nameInput.disabled).toBe(false)); // 조직명과 다름 → 수기입력으로 열림
    expect(nameInput.value).toBe('Saved Custom Shipper');

    clickToggle(container, '내 정보 사용');

    // 빈 파생값으로 덮어쓰지 않는다 (수정 전: 화주명·담당자가 빈 값이 됨)
    await waitFor(() => expect(nameInput.value).toBe('Saved Custom Shipper'));
    const contactInput = container.querySelector('input[name="shipper_contact_name"]') as HTMLInputElement;
    expect(contactInput.value).toBe('Saved Contact');
    const emailInput = container.querySelector('input[name="shipper_contact_email"]') as HTMLInputElement;
    expect(emailInput.value).toBe('saved@test.kr');
  });

  it('TC-B401-02b (문제 ②b): affiliation 로드 실패(복원할 값 없음) 시 전환을 막고 기존 입력을 유지한다', async () => {
    h.mockGetCurrentUserAffiliation.mockRejectedValue(new Error('affiliation load failed'));
    const { container } = renderForm(
      {
        orderId: 'order-401',
        defaultValues: defaults({
          shipper_name: 'Saved Custom Shipper',
          shipper_contact_name: 'Saved Contact',
        }),
      },
      [],
    );
    const nameInput = container.querySelector('input[name="shipper_name"]') as HTMLInputElement;
    await waitFor(() => expect(nameInput.disabled).toBe(false));
    expect(nameInput.value).toBe('Saved Custom Shipper');

    clickToggle(container, '내 정보 사용');

    // 복원할 값이 없으면 전환 차단 + 토스트 안내 + 값 유지 + 모드 유지(manual)
    await waitFor(() => expect(toast.info).toHaveBeenCalled());
    expect(nameInput.disabled).toBe(false);
    expect(nameInput.value).toBe('Saved Custom Shipper');
    const contactInput = container.querySelector('input[name="shipper_contact_name"]') as HTMLInputElement;
    expect(contactInput.value).toBe('Saved Contact');
  });

  it('TC-B401-03 (문제 ③): affiliation 로드 완료 후 배지에 Checking...이 남지 않는다', async () => {
    renderForm({ orderId: 'order-401', defaultValues: defaults({ shipper_name: ORG_NAME }) }, []);

    // 로드 완료 → 배지가 Checking... 대신 소속 조직명으로 결정된다 (수정 전: 영구 Checking...)
    await waitFor(() => expect(h.mockGetCurrentUserAffiliation).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText('Checking...')).toBeNull());
    expect(screen.getAllByText(ORG_NAME).length).toBeGreaterThan(0);
  });
});
