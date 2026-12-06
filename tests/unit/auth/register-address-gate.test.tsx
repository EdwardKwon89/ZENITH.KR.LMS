// TASK-B-427 (Issue #1695) — 가입 「계정 정보 입력」 단계의 주소 입력·화면 게이트 (판정 1·6).
//   1) 개인 가입: 주소 필수 항목이 없으면 다음 단계로 진행하지 않고 안내한다 (서버 게이트는 signup 테스트)
//   2) 개인정보 수집·이용 동의 문구의 수집 항목에 주소가 포함된다 (판정 6)
// 실제 컴포넌트를 렌더한다 (소스 문자열 검사 금지 — 렌더된 텍스트로 단언).
import { render, cleanup, fireEvent, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';

const m = vi.hoisted(() => ({ signup: vi.fn() }));

vi.mock('@/app/[locale]/(auth)/login/actions', () => ({
  signup: (...a: unknown[]) => m.signup(...a),
}));
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock('next/navigation', () => ({
  useParams: () => ({ locale: 'ko' }),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));
vi.mock('@/utils/supabase/client', () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({ ilike: () => ({ limit: async () => ({ data: [] }) }) }),
    }),
  }),
}));
vi.mock('react-daum-postcode', () => ({ DaumPostcodeEmbed: () => null }));

import RegisterPage from '@/app/[locale]/(auth)/register/page';

function gotoInfoStep(container: HTMLElement) {
  const personal = Array.from(container.querySelectorAll('button')).find(
    (b) => b.textContent?.includes('개인회원'),
  );
  expect(personal).toBeTruthy();
  fireEvent.click(personal!);
  // 유형 선택 → 「다음 단계로」 → 계정 정보 입력
  const nextType = Array.from(container.querySelectorAll('button')).find(
    (b) => b.textContent?.includes('다음 단계로'),
  );
  expect(nextType).toBeTruthy();
  fireEvent.click(nextType!);
  expect(screen.getByText('계정 정보 입력')).toBeTruthy();
}

beforeEach(() => {
  vi.clearAllMocks();
  m.signup.mockResolvedValue({ success: true });
});

afterEach(() => cleanup());

describe('TC-B427-R: 가입 주소 입력 화면 게이트 (판정 1·6)', () => {
  it('TC-B427-R-1: 개인 가입 INFO 단계에 주소 입력이 렌더된다', () => {
    const { container } = render(<RegisterPage />);
    gotoInfoStep(container);

    // AddressInput의 필수 필드가 실제로 렌더된다 (요소 존재 단언)
    expect(container.querySelector('[name="address"]')).toBeTruthy();
    expect(container.querySelector('[name="zipcode"]')).toBeTruthy();
    expect(container.querySelector('[name="address_english"]')).toBeTruthy();
    expect(container.querySelector('[name="country_code"]')).toBeTruthy();
  });

  it('TC-B427-R-2: 주소 필수 항목이 비어 있으면 진행되지 않는다 — 안내가 뜨고 signup이 호출되지 않는다 (판정 1)', async () => {
    const { container } = render(<RegisterPage />);
    gotoInfoStep(container);

    const next = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('다음 단계로'),
    );
    expect(next).toBeTruthy();
    // 계정 정보(이메일·비밀번호·동의)는 채워져 있고 주소만 비어 있는 상태
    fireEvent.change(screen.getByPlaceholderText('이메일 주소'), { target: { value: 'new@example.test' } });
    fireEvent.change(screen.getByPlaceholderText('비밀번호'), { target: { value: 'Passw0rd!123' } });
    const checks = container.querySelectorAll('input[type="checkbox"]');
    fireEvent.click(checks[0]);
    fireEvent.click(checks[1]);

    fireEvent.click(next!);

    // 화면 게이트: 안내 문구 표시 + 다음 단계로 진행하지 않는다 + 서버 호출 없음
    expect(screen.getByText('signup_address_invalid')).toBeTruthy();
    expect(m.signup).not.toHaveBeenCalled();
    expect(screen.getByText('계정 정보 입력')).toBeTruthy();
  });

  it('TC-B427-R-3: 개인정보 수집·이용 동의 문구의 수집 항목에 주소가 포함된다 (판정 6)', () => {
    const { container } = render(<RegisterPage />);
    gotoInfoStep(container);

    const consent = screen.getByText((content) =>
      typeof content === 'string' && content.includes('수집항목'),
    );
    expect(consent.textContent).toContain('주소');
  });
});
