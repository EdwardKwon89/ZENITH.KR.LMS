import React from 'react';
import { sumItemAmountByCurrency, type PackageAmountInput } from '@/lib/orders/item-totals';

interface ItemsTotalSummaryProps {
  packages: PackageAmountInput[] | null | undefined;
  className?: string;
}

export function formatCurrencyAmount(amount: number, currency: string): string {
  try {
    // TASK-B-416 (Issue #1652): 저장·전송 코드는 RMB지만 Intl 통화 코드는 CNY만 지원한다.
    // 숫자 서식은 CNY 기준으로 만들고, 라벨은 저장 코드(RMB)를 유지한다.
    const intlCurrency = currency.toUpperCase() === 'RMB' ? 'CNY' : currency;
    const parts = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: intlCurrency,
      currencyDisplay: 'code',
    }).formatToParts(amount);
    const number = parts
      .filter((p) => p.type !== 'currency' && p.type !== 'literal')
      .map((p) => p.value)
      .join('');
    return `${number} ${currency}`;
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

/**
 * 품목 (수량 × 단가) 통화별 소계 요약. 부모의 text 색상을 상속해
 * 다크/라이트 배경 모두에서 사용할 수 있다. 합계가 없으면 렌더링하지 않는다.
 */
export default function ItemsTotalSummary({ packages, className }: ItemsTotalSummaryProps) {
  const rows = Object.entries(sumItemAmountByCurrency(packages));
  if (rows.length === 0) return null;

  return (
    <div className={className} data-testid="items-total-summary">
      <p className="text-[9px] font-bold tracking-tight mb-0.5 opacity-60">품목 총금액</p>
      {rows.map(([currency, amount]) => (
        <p
          key={currency}
          className="text-lg font-black leading-tight whitespace-nowrap"
          data-currency={currency}
        >
          {formatCurrencyAmount(amount, currency)}
        </p>
      ))}
    </div>
  );
}
