// TASK-B-415 (Issue #1651, JSJung 결정 2026-12-03): 오더 상세 "정산 확정" 섹션
// - 정산 확정(SETTLED) 오더에만 표시 (settled=false면 이 컴포넌트 자체를 렌더하지 않음)
// - 금액은 정산 런(zero_ups_settlement_runs*)의 **최신 버전** 서버 응답값 — 클라이언트 재계산 금지
// - 등록 시점 예상 카드와 나란히 비교(청구중량) · 기존 카드는 변경 없음
// - 부가운임 줄: 청구서 상세와 같은 규칙 — 기타 칸 0이어도 별도 줄로 표시
// - 원가(UPS 실비): 관리자 응답에만 필드가 포함되므로, 필드가 없으면 그대로 표시하지 않는다
import type { OrderSettlementConfirmedResult, SettledTierAmount } from '@/app/actions/finance/settled-confirmation';

const TIER_LABEL: Record<string, string> = {
  ADMIN_TO_AGENCY: '대리점 청구',
  SHIPPER: '화주 청구',
};

function TierBlock({ label, amount, currency, charges }: {
  label: string;
  amount: SettledTierAmount;
  currency: string;
  charges: Array<{ lineNo: number; name: string; amount: number; tier: string }>;
}) {
  const fmt = (n: number) => (currency === 'KRW' ? Math.round(n).toLocaleString() : n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4">
      <h4 className="text-sm font-bold text-slate-800 dark:text-zinc-100 mb-3">{label}</h4>
      <dl className="text-sm space-y-1.5">
        <div className="flex justify-between"><dt className="text-slate-600 dark:text-zinc-300">기본운임</dt><dd className="font-mono font-semibold text-slate-900 dark:text-zinc-100">{fmt(amount.baseFreight)}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-600 dark:text-zinc-300">유류할증료</dt><dd className="font-mono font-semibold text-slate-900 dark:text-zinc-100">{fmt(amount.fuelSurcharge)}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-600 dark:text-zinc-300">급증수수료</dt><dd className="font-mono font-semibold text-slate-900 dark:text-zinc-100">{fmt(amount.surgeFee)}</dd></div>
        <div className="flex justify-between"><dt className="text-slate-600 dark:text-zinc-300">기타 부가운임</dt><dd className="font-mono font-semibold text-slate-900 dark:text-zinc-100">{fmt(amount.otherCharges)}</dd></div>
        {amount.freightAdjustment !== 0 && (
          <div className="flex justify-between"><dt className="text-slate-600 dark:text-zinc-300">운임 조정</dt><dd className="font-mono font-semibold text-slate-900 dark:text-zinc-100">{fmt(amount.freightAdjustment)}</dd></div>
        )}
        {amount.settlementChargesTotal !== 0 && (
          <div className="flex justify-between"><dt className="text-slate-600 dark:text-zinc-300">정산 부가 합계</dt><dd className="font-mono font-semibold text-slate-900 dark:text-zinc-100">{fmt(amount.settlementChargesTotal)}</dd></div>
        )}
        {/* 부가운임 줄 — 청구서 상세와 같은 규칙: line이 있으면 0이어도 표시 */}
        {charges
          .filter((c) => c.tier === amount.tier)
          .map((c) => (
            <div key={c.lineNo} className="flex justify-between pl-3 text-slate-600 dark:text-zinc-400">
              <dt>· {c.name}</dt><dd className="font-mono">{fmt(c.amount)}</dd>
            </div>
          ))}
        <div className="flex justify-between pt-2 mt-1 border-t border-slate-200 dark:border-zinc-700 text-base font-extrabold">
          <dt className="text-amber-700 dark:text-amber-300">합계</dt>
          <dd className="font-mono text-amber-700 dark:text-amber-300">{fmt(amount.lineTotal)} {currency}</dd>
        </div>
      </dl>
    </div>
  );
}

export default function SettledConfirmationSection({
  data,
  registeredChargeWeightKg,
}: {
  data: OrderSettlementConfirmedResult;
  registeredChargeWeightKg?: number | null;
}) {
  // 미확정·실패는 섹션 미표시 (현행 유지) — 부모(page)에서 거르지만 방어적으로 한 번 더
  if (!data.success || !data.settled) return null;

  const currency = data.currency;
  const fmt = (n: number | null | undefined) =>
    n == null ? '—' : (currency === 'KRW' ? Math.round(n).toLocaleString() : n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

  return (
    <section className="rounded-2xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/60 dark:bg-emerald-950/40 p-5 space-y-4" aria-label="정산 확정">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h3 className="text-base font-extrabold text-emerald-800 dark:text-emerald-300">정산 확정 (Settled)</h3>
        <div className="flex items-center gap-4 text-sm">
          <div className="text-slate-500">
            <span className="text-slate-600 dark:text-zinc-300">등록 시점 청구중량</span>{' '}
            <span className="font-mono font-bold text-slate-600 dark:text-zinc-300">{registeredChargeWeightKg != null ? `${registeredChargeWeightKg} kg` : '—'}</span>
          </div>
          <div className="text-emerald-800 dark:text-emerald-300 font-bold">
            <span className="text-slate-600 dark:text-zinc-300">확정 청구중량</span>{' '}
            <span className="font-mono">{fmt(data.chargeWeightKg)} kg</span>
          </div>
        </div>
      </div>

      <div className={`grid gap-4 ${data.amounts.length > 1 ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
        {data.amounts.map((a) => (
          <TierBlock key={a.tier} label={TIER_LABEL[a.tier] ?? a.tier} amount={a} currency={currency} charges={data.charges} />
        ))}
      </div>

      {/* UPS 실비 원가 — 관리자 응답에만 필드가 포함된다(대리점·화주에게는 키 자체가 없음)
          값 출처: zen_ups_actual_cost.total_cost_krw (정산에서 입력한 실비 — 등록 시점 스냅샷 아님)
          단위는 값의 컬럼 단위인 KRW로 고정 표기한다(run 통화와 무관 — Aiden IMP-222 권고 2) */}
      {typeof data.costTotalPrice === 'number' && (
        <div className="text-xs text-slate-600 dark:text-zinc-400 border-t border-emerald-200 dark:border-emerald-900 pt-2">
          UPS 실비 원가(정산 확정): <span className="font-mono font-semibold">{fmt(data.costTotalPrice)} KRW</span>
        </div>
      )}
    </section>
  );
}
