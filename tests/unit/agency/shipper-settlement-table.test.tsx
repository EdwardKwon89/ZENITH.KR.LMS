// TASK-B-426 (Issue #1693) — 대리점 정산 「화주별 정산 요약」 표 중복 화주명 수정.
//   원인: <tbody> 안의 행 묶음에 select 전용 요소 <optgroup label={화주명}>을 써서
//   브라우저가 label을 별도 글자로 그렸다(화주당 화주명 2회 노출).
//   수정: <Fragment key={row.shipperId}>로 교체 — key는 유지되고 optgroup은 사라진다.
//
// 판정 기준:
//   1. 화주당 화주명이 한 번만 보인다
//   2. 행 펼치기·접기, 하위 오더 표, 빈 결과 표시는 그대로다
//   3. tbody 안에 optgroup이 없다
//   4. 실제 컴포넌트 렌더로 값 단언 — 수정 전 FAIL 확인
//
// 단언은 렌더 결과(요소 유무·텍스트·횟수)로만 한다 (소스 문자열 검사 금지).
import { render, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import React from 'react';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

import { ShipperSettlementTable } from '@/app/[locale]/(dashboard)/agency/settlements/ShipperSettlementTable';

const ALPHA = 'Alpha Transport';
const BETA = 'Beta Cargo';

const shippers = [
  { shipperId: 'sp-1', shipperName: ALPHA, orderCount: 3, revenue: 3000, cost: 2000, margin: 1000, marginRate: 33.3 },
  { shipperId: 'sp-2', shipperName: BETA, orderCount: 1, revenue: 1000, cost: 500, margin: 500, marginRate: 50.0 },
];

const orders = [
  {
    orderId: 'ord-1', orderNo: 'ORD-2026-001', shipperId: 'sp-1', shipperName: ALPHA,
    createdAt: '2026-12-01', packagesCount: 2, totalWeight: 10.5,
    revenue: 3000, cost: 2000, margin: 1000, marginRate: 33.3, breakdown: null,
  },
];

function renderTable(shippersData = shippers, ordersData = orders) {
  return render(<ShipperSettlementTable shippersData={shippersData} ordersData={ordersData} />);
}

/** 2번째 열부터는 값 컬럼 — 화주명 칸(td 첫 셀)만 세어 화주당 노출 횟수를 값을 쓴다. */
function nameCellCount(container: HTMLElement, name: string): number {
  const tds = Array.from(container.querySelectorAll('tbody td'));
  return tds.filter((td) => td.textContent?.trim() === name).length;
}

afterEach(() => cleanup());

describe('TC-B426: 화주별 정산 요약 표 중복 화주명 (Issue #1693)', () => {
  it('TC-B426-1: 화주당 화주명이 한 번만 보이고 tbody에 optgroup이 없다 (판정 기준 1·3)', () => {
    const { container } = renderTable();

    // 판정 기준 1: 화주명 텍스트 노출 횟수 = 화주당 1회 (데이터 행의 td만)
    expect(screen.getAllByText(ALPHA)).toHaveLength(1);
    expect(screen.getAllByText(BETA)).toHaveLength(1);
    expect(nameCellCount(container, ALPHA)).toBe(1);
    expect(nameCellCount(container, BETA)).toBe(1);

    // 판정 기준 3: select 전용 요소가 표 안에 없다 (수정 전 FAIL)
    expect(container.querySelectorAll('optgroup')).toHaveLength(0);
    expect(container.querySelector('tbody optgroup')).toBeNull();

    // Fragment는 렌더 결과가 없으므로 행이 tbody의 직접 자식으로 남는다 (key 유지 구조)
    expect(container.querySelectorAll('tbody > tr')).toHaveLength(2);
  });

  it('TC-B426-2: 행 값(건수·합계)은 그대로이고 펼치기·접기가 동작한다 (판정 기준 2)', () => {
    const { container } = renderTable();

    // 데이터 행의 값 컬럼 유지 (행이 있는 단언)
    const rows = container.querySelectorAll('tbody > tr');
    expect(rows[0].textContent).toContain('3'); // orderCount
    expect(rows[0].textContent).toContain('33.3%');
    expect(rows[1].textContent).toContain('1');

    // 접힌 상태: 하위 오더 표 없음
    expect(screen.queryByText('ORD-2026-001')).toBeNull();

    // 펼치기 — 첫 행의 펼치기 버튼
    const toggle = rows[0].querySelector('button') as HTMLButtonElement;
    expect(toggle).toBeTruthy();
    fireEvent.click(toggle);

    // 하위 오더 표가 나타난다 (행 있는 단언)
    expect(screen.getByText('ORD-2026-001')).toBeTruthy();
    const subRows = container.querySelectorAll('tbody > tr');
    expect(subRows.length).toBeGreaterThan(2);

    // 접기 — 하위 오더 표가 사라진다
    fireEvent.click(toggle);
    expect(screen.queryByText('ORD-2026-001')).toBeNull();
  });

  it('TC-B426-3: 빈 결과 표시는 그대로다 (판정 기준 2)', () => {
    renderTable([], []);
    expect(screen.getByText('empty_settlements')).toBeTruthy();
    expect(screen.queryByText(ALPHA)).toBeNull();
  });

  it('TC-B426-4: 두 화주가 있을 때 각 화주명이 자기 행에서만 1회씩 나타난다', () => {
    const { container } = renderTable();
    const rows = Array.from(container.querySelectorAll('tbody > tr'));
    // 각 행의 첫 번째 셀이 자기 화주명이고, 다른 행의 화주명이 섞이지 않는다
    expect(rows[0].querySelector('td')?.textContent?.trim()).toBe(ALPHA);
    expect(rows[1].querySelector('td')?.textContent?.trim()).toBe(BETA);
    // 자기 행에 다른 화주명이 섞이지 않는다 (0건 단언은 queryAll로)
    expect(within(rows[0]).queryAllByText(BETA)).toHaveLength(0);
    expect(within(rows[1]).queryAllByText(ALPHA)).toHaveLength(0);
  });
});
