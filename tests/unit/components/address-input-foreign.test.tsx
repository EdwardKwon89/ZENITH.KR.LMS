// TASK-B-429 (Issue #1702, 설계 확정: 안 A + 보완 3건) — 해외 주소 영문 입력 경로.
// 판정 기준: 해외는 주소 칸 영문 직접 입력(영문만 허용) → 영문 주소 값에 동일 반영,
//            주소 미변경 시 기존 영문 유지(보완 1), 국가 전환 시 이전 값 정리(보완 2, form-action),
//            해외 상세주소 영문 반영(보완 3), 국내(KR) 경로는 동작 불변(판정 기준 3), 오더(rhf)는 불변(판정 기준 4).
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { AddressInput } from '@/components/common/AddressInput';

vi.mock('react-daum-postcode', () => ({
  DaumPostcodeEmbed: ({ onComplete }: { onComplete: (data: any) => void }) => (
    <button data-testid="select-address" onClick={() => onComplete({
      roadAddress: '서울시 강남구 테헤란로 123',
      roadAddressEnglish: '123 Teheran-ro, Gangnam-gu, Seoul',
      zonecode: '061234',
      sido: '서울',
      sigungu: '강남구',
    })}>select-address</button>
  ),
}));

vi.mock('country-state-city', () => ({
  Country: { getAllCountries: () => [{ isoCode: 'KR', name: 'South Korea' }, { isoCode: 'US', name: 'United States' }] },
  State: { getStatesOfCountry: () => [{ isoCode: '11', name: 'Seoul' }, { isoCode: 'CA', name: 'California' }] },
  City: { getCitiesOfState: () => [{ name: 'Seoul', stateCode: '11' }, { name: 'Los Angeles', stateCode: 'CA' }] },
}));

const mockT = (key: string) => {
  const map: Record<string, string> = {
    form_address: 'Address', form_country: 'Country', form_zipcode: 'Zip Code',
    form_state_province: 'State/Province', form_city: 'City',
    form_address_detail: 'Address Detail', form_address_search: 'Search',
  };
  return map[key] || key;
};

function getHidden(container: HTMLElement, name: string): HTMLInputElement {
  const el = container.querySelector(`input[name="${name}"]`) as HTMLInputElement;
  expect(el, `hidden input ${name} not found`).not.toBeNull();
  return el;
}

describe('TC-B429-UI: 해외 주소 영문 입력 경로 (안 A)', () => {
  it('TC-B429-UI-1: 해외에서 주소에 영문을 입력하면 영문 주소 값에 동일하게 반영된다 (form-action)', () => {
    const { container } = render(<AddressInput t={mockT} />);
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'US' } });

    const address = document.querySelector('input[name="address"]') as HTMLInputElement;
    fireEvent.change(address, { target: { value: '123 Test-ro Suite 100' } });

    expect(address.value).toBe('123 Test-ro Suite 100');
    expect(getHidden(container, 'address_english').value).toBe('123 Test-ro Suite 100');
  });

  it('TC-B429-UI-2: 해외 주소에 영문이 아닌 문자를 입력하면 차단되고 값이 바뀌지 않는다', () => {
    const { container } = render(<AddressInput t={mockT} />);
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'US' } });

    const address = document.querySelector('input[name="address"]') as HTMLInputElement;
    fireEvent.change(address, { target: { value: '123 Test' } });
    fireEvent.change(address, { target: { value: '123 테스트로' } });

    // 영문 값은 앞선 입력 유지, 비영문은 반영 안 됨
    expect(address.value).toBe('123 Test');
    expect(getHidden(container, 'address_english').value).toBe('123 Test');
  });

  it('TC-B429-UI-3 (보완 1): 주소를 건드리지 않으면 저장된 영문 주소가 유지된다', () => {
    const { container } = render(
      <AddressInput t={mockT} defaultValues={{
        country_code: 'US', address: '42 Existing St',
        address_english: '42 Existing St', address_detail_english: 'Apt 5',
      }} />
    );
    // 주소 입력 없이 상세주소만 입력하는 시나리오
    const detail = document.querySelector('input[name="address_detail"]') as HTMLInputElement;
    fireEvent.change(detail, { target: { value: 'Suite 7' } });

    expect(getHidden(container, 'address_english').value).toBe('42 Existing St');
    expect(getHidden(container, 'address_detail_english').value).toBe('Suite 7');
  });

  it('TC-B429-UI-4 (보완 3): 해외 상세주소도 영문만 허용되고 영문 상세주소에 동일 반영된다', () => {
    const { container } = render(<AddressInput t={mockT} />);
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'US' } });

    const detail = document.querySelector('input[name="address_detail"]') as HTMLInputElement;
    fireEvent.change(detail, { target: { value: 'Apt 101' } });
    expect(getHidden(container, 'address_detail_english').value).toBe('Apt 101');

    fireEvent.change(detail, { target: { value: '101호' } });
    expect(detail.value).toBe('Apt 101');
    expect(getHidden(container, 'address_detail_english').value).toBe('Apt 101');
  });

  it('TC-B429-UI-5 (보완 2): 국가를 전환하면 이전 국가의 주소·영문 값이 정리된다 (form-action)', () => {
    const { container } = render(<AddressInput t={mockT} />);
    const country = screen.getAllByRole('combobox')[0];

    // KR에서 주소검색으로 채움
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    fireEvent.click(screen.getByRole('button', { name: 'select-address' }));
    expect(getHidden(container, 'address_english').value).toBe('123 Teheran-ro, Gangnam-gu, Seoul');

    // US로 전환 → 이전 국가 값 정리
    fireEvent.change(country, { target: { value: 'US' } });
    const address = document.querySelector('input[name="address"]') as HTMLInputElement;
    expect(address.value).toBe('');
    expect(getHidden(container, 'address_english').value).toBe('');
    expect(getHidden(container, 'zipcode').value ?? '').toBe('');
  });

  it('TC-B429-UI-6 (판정 기준 3): 국내(KR) 주소 검색 경로는 동작이 바뀌지 않는다', () => {
    const { container } = render(<AddressInput t={mockT} />);
    // KR이 기본 — 주소 입력은 readOnly(주소검색 전용)
    const address = document.querySelector('input[name="address"]') as HTMLInputElement;
    expect(address.readOnly).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    fireEvent.click(screen.getByRole('button', { name: 'select-address' }));

    expect(address.value).toBe('서울시 강남구 테헤란로 123');
    expect(getHidden(container, 'address_english').value).toBe('123 Teheran-ro, Gangnam-gu, Seoul');
    expect(getHidden(container, 'zipcode').value).toBe('061234');
  });

  it('TC-B429-UI-8 (판정 기준 4): 오더(rhf)의 해외 국가에서 영문 외 문자 입력이 이전과 같이 허용된다', () => {
    const mockSetValue = vi.fn();
    const mockRegister = vi.fn((n: string) => ({ name: n }));
    render(
      <AddressInput t={mockT} mode="rhf" prefix="shipper" register={mockRegister} setValue={mockSetValue} />
    );
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'US' } });

    const address = document.querySelector('input[name="shipper_address"]') as HTMLInputElement;
    expect(address).not.toBeNull();

    // rhf(오더)는 영문 게이트가 적용되지 않는다 — 비영문도 이전과 같이 입력·반영된다
    fireEvent.change(address, { target: { value: '서울시 테스트로' } });
    expect(address.value).toBe('서울시 테스트로');
    expect(screen.queryByText('form_english_only')).toBeNull();

    // 상세주소도 동일 (게이트 없음 · placeholder도 기존 방식)
    const detail = document.querySelector('input[name="shipper_address_detail"]') as HTMLInputElement;
    fireEvent.change(detail, { target: { value: '101호' } });
    expect(detail.value).toBe('101호');
  });

  it('TC-B429-UI-7 (판정 기준 4): 오더(rhf mode)의 국가 전환 시 값 정리·영문 반영이 적용되지 않는다', () => {
    const mockSetValue = vi.fn();
    const { container } = render(
      <AddressInput t={mockT} mode="rhf" prefix="shipper" setValue={mockSetValue}
        defaultValues={{ country_code: 'US', address: '42 Existing St' }} />
    );

    // 국가 전환 → form-action의 값 정리가 rhf에 적용되면 안됨 (setValue로 주소가 비워지면 안됨)
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'KR' } });
    const addressClears = mockSetValue.mock.calls.filter((c) => c[0] === 'shipper_address');
    expect(addressClears).toHaveLength(0);

    // rhf mode에는 address_english hidden input이 없다 (별도 rhf 필드로 관리)
    expect(container.querySelector('input[name="address_english"]')).toBeNull();
  });
});
