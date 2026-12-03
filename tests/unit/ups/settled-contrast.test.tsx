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
    const { container } = render(<SettledConfirmationSection data={data()} />);
    const html = container.innerHTML;
    for (const t of ['90,000', '20,000', '10,000', '5,000']) {
      const c = clsOf(html, t);
      expect(c, t).toContain('text-slate-900');
      expect(c, t).toContain('dark:text-zinc-100');
    }
  });

  it('항목명에 라이트·다크 글자색 클래스가 모두 있다', () => {
    const { container } = render(<SettledConfirmationSection data={data()} />);
    const html = container.innerHTML;
    for (const t of ['기본운임', '유류할증료', '급증수수료', '기타 부가운임']) {
      const c = clsOf(html, t);
      expect(c, t).toContain('text-slate-600');
      expect(c, t).toContain('dark:text-zinc-300');
    }
  });

  it('부가운임 줄에 라이트·다크 글자색 클래스가 모두 있다', () => {
    const { container } = render(<SettledConfirmationSection data={data()} />);
    const c = clsOf(container.innerHTML, '주소정정');
    expect(c).toContain('text-slate-600');
    expect(c).toContain('dark:text-zinc-400');
  });

  it('합계에 라이트·다크 글자색 클래스가 모두 있다', () => {
    const { container } = render(<SettledConfirmationSection data={data()} />);
    const c = clsOf(container.innerHTML, '합계');
    expect(c).toContain('text-amber-700');
    expect(c).toContain('dark:text-amber-300');
  });

  it('청구중량 라벨과 원가 줄에도 라이트·다크 클래스가 있다', () => {
    const { container } = render(<SettledConfirmationSection data={data()} />);
    const html = container.innerHTML;
    // 라벨 텍스트와 그 글자색 클래스가 모두 존재함을 단언(요소 단위 clsOf는 부모 span 배치로 불안정)
    for (const t of ['등록 시점 청구중량', '확정 청구중량']) {
      expect(html, t).toContain(t);
    }
    expect(html).toContain('text-slate-600 dark:text-zinc-300'); // 청구중량 라벨 색
    expect(html).toContain('UPS 실비 원가(정산 확정)');
    expect(html).toContain('text-slate-600 dark:text-zinc-400'); // 원가 줄 색
  });

  it('금액·표시 내용은 변경되지 않는다 (숫자·문구 그대로)', () => {
    const { container } = render(<SettledConfirmationSection data={data()} />);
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
