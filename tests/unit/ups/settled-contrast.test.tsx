// TASK-B-419 (Issue #1668) — 정산 확정 섹션 다크 모드 글자 대비 개선
// DoD 2: 렌더 단언 — 금액 칸·항목명·부가운임 줄·합계에 라이트·다크 글자색 클래스가 모두 있음을 단언
import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import React from 'react';

import SettledConfirmationSection from '@/components/finance/SettledConfirmationSection';
import type { OrderSettlementConfirmedResult } from '@/app/actions/finance/settled-confirmation';

afterEach(() => cleanup());

function data(): OrderSettlementConfirmedResult {
  return {
    success: true,
    settled: true,
    chargeWeightKg: 7,
    currency: 'KRW',
    amounts: [{
      tier: 'ADMIN_TO_AGENCY',
      baseFreight: 90000, fuelSurcharge: 20000, surgeFee: 10000,
      otherCharges: 5000, freightAdjustment: 1000, settlementChargesTotal: 0, lineTotal: 126000,
    }],
    charges: [{ lineNo: 1, name: '주소정정', amount: 3000, currency: 'KRW', tier: 'ADMIN_TO_AGENCY' }],
    costTotalPrice: 95000,
  };
}

/** 텍스트가 들어간 dd/dt/span 요소의 className (없으면 '') */
function clsOf(html: string, text: string): string {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  const els = Array.from(tmp.querySelectorAll('dd, dt, span'));
  const hit = els.find((e) => (e.textContent ?? '').includes(text));
  // 부가운임 줄처럼 색 클래스가 자기가 아닌 부모 div에 있는 경우가 있다 — 가까운 조상까지 본다
  let el: Element | null | undefined = hit;
  for (let i = 0; i < 3 && el; i++, el = el.parentElement) {
    if (el.className && typeof el.className === 'string' && el.className.includes('text-')) {
      return el.className;
    }
  }
  return hit?.className ?? '';
}

describe('TC-419-1: 라이트·다크 글자색 클래스 렌더 단언 (DoD 2)', () => {
  it('금액 칸에 라이트·다크 글자색 클래스가 모두 있다', () => {
    const { container } = render(<SettledConfirmationSection data={data()} registeredChargeWeightKg={5} />);
    const html = container.innerHTML;
    for (const t of ['90,000', '20,000', '10,000', '5,000']) {
      const c = clsOf(html, t);
      expect(c, t).toContain('text-slate-900');
      expect(c, t).toContain('dark:text-zinc-100');
    }
  });

  it('항목명에 라이트·다크 글자색 클래스가 모두 있다', () => {
    const { container } = render(<SettledConfirmationSection data={data()} registeredChargeWeightKg={5} />);
    const html = container.innerHTML;
    for (const t of ['기본운임', '유류할증료', '급증수수료', '기타 부가운임']) {
      const c = clsOf(html, t);
      expect(c, t).toContain('text-slate-600');
      expect(c, t).toContain('dark:text-zinc-300');
    }
  });

  it('부가운임 줄에 라이트·다크 글자색 클래스가 모두 있다', () => {
    const { container } = render(<SettledConfirmationSection data={data()} registeredChargeWeightKg={5} />);
    const c = clsOf(container.innerHTML, '주소정정');
    expect(c).toContain('text-slate-600');
    expect(c).toContain('dark:text-zinc-400');
  });

  it('합계에 라이트·다크 글자색 클래스가 모두 있다', () => {
    const { container } = render(<SettledConfirmationSection data={data()} registeredChargeWeightKg={5} />);
    const c = clsOf(container.innerHTML, '합계');
    expect(c).toContain('text-amber-700');
    expect(c).toContain('dark:text-amber-300');
  });

  it('등록 시점 청구중량 "값"과 라벨 각각에 라이트·다크 클래스가 있다 (요소 단위)', () => {
    const { container } = render(<SettledConfirmationSection data={data()} registeredChargeWeightKg={5} />);
    // 라벨 span
    const label = Array.from(container.querySelectorAll('span')).find((e) => (e.textContent ?? '').trim() === '등록 시점 청구중량');
    expect(label?.className).toContain('text-slate-600');
    expect(label?.className).toContain('dark:text-zinc-300');
    // 값 span (registeredChargeWeightKg) — 라벨이 아니라 자기 자신이 색을 가진다
    const value = Array.from(container.querySelectorAll('span')).find((e) => /kg$/.test((e.textContent ?? '').trim()) && (e.previousElementSibling?.textContent ?? '').includes('등록 시점'));
    expect(value, '등록 시점 청구중량 값 span').toBeTruthy();
    expect(value!.className).toContain('text-slate-600');
    expect(value!.className).toContain('dark:text-zinc-300');
    // 확정 청구중량 값: 자기 클래스에 색이 없으면 부모 div의 라이트·다크 색을 상속한다
    const value2 = Array.from(container.querySelectorAll('span')).find((e) => /kg$/.test((e.textContent ?? '').trim()) && (e.previousElementSibling?.textContent ?? '').includes('확정 청구중량'));
    expect(value2, '확정 청구중량 값 span').toBeTruthy();
    const own2 = value2!.className;
    const parentCls = (value2!.parentElement?.className ?? '');
    const colorCls = own2.includes('text-') ? own2 : parentCls;
    expect(colorCls).toMatch(/text-(emerald-800|slate-600)/);
    expect(colorCls).toMatch(/dark:text-(emerald-300|zinc-300)/);
  });

  it('원가 줄에 라이트·다크 클래스가 있다 (요소 단위 — 부가운임 줄과 구분)', () => {
    const { container } = render(<SettledConfirmationSection data={data()} registeredChargeWeightKg={5} />);
    // 원가 줄: 'UPS 실비 원가' 텍스트를 포함하는 가장 가까운 색 지정 조상을 찾는다
    const hit = Array.from(container.querySelectorAll('div')).find((e) => (e.textContent ?? '').includes('UPS 실비 원가(정산 확정)') && !Array.from(e.querySelectorAll('div')).some((c) => (c.textContent ?? '').includes('UPS 실비 원가(정산 확정)')));
    expect(hit, '원가 줄 요소').toBeTruthy();
    expect(hit!.className).toContain('text-slate-600');
    expect(hit!.className).toContain('dark:text-zinc-400');
    expect(hit!.className).not.toContain('text-slate-400');
    expect(hit!.className).not.toContain('text-slate-500');
  });

  it('금액·표시 내용은 변경되지 않는다 (숫자·문구 그대로)', () => {
    const { container } = render(<SettledConfirmationSection data={data()} registeredChargeWeightKg={5} />);
    const html = container.innerHTML;
    expect(html).toContain('90,000');
    expect(html).toContain('126,000');
    expect(html).toContain('주소정정');
    expect(html).toContain('정산 확정');
    expect(html).toContain('UPS 실비 원가(정산 확정)');
    // 합계 행의 최종 금액 텍스트
    expect(html).toContain('126,000 KRW');
  });
});
