'use client';

import React, { useState } from 'react';
import { Package, ShieldCheck, Scale, Zap, Globe, DollarSign } from 'lucide-react';
import { ZenBadge } from '@/components/ui/ZenUI';

// TASK-B-412 PR-E (JSJung 확정 역할별 표시): metadata에 어떤블록이 있는지로 탭을 결정한다.
// tisa.ts filterSnapshotMetaForRole이 역할별로 블록을 골라주므로, 카드는 보이는 블록만 표시한다.
// - 화주: shipper만 / 대리점: agency(+shipper, 직접 오더는 agency만) / 관리자: platform+agency+shipper
// - 블록이 1개면 탭을 표시하지 않는다(기존 v1 오더·단일 블록 안전).
type RateBlockKey = 'platform' | 'agency' | 'shipper';
const BLOCK_LABEL: Record<RateBlockKey, string> = {
  platform: '플랫폼 운임',
  agency: '대리점 운임',
  shipper: '화주 운임',
};

function pickBlocks(meta: Record<string, any> | null | undefined): RateBlockKey[] {
  if (!meta) return [];
  // TASK-B-415 (JSJung 결정 2026-12-03): 플랫폼 운임 탭은 **관리자에게도 표시하지 않는다** —
  // 역할별 표시(PR-E) 이후 관리자도 대리점·화주 운임만 본다.
  // 단, 플랫폼 블록 데이터 자체는 서버 응답에서 제거하지 않고(Zone·상품·청구중량이 이 블록을 읽는다),
  // **agency·shipper가 하나도 없는 기존(플랫폼만) 오더**는 빈 화면이 되지 않도록 platform을
  // fallback으로 남긴다. (서버 필터 snapshot-role-filter.ts는 변경하지 않는다)
  const display = (['agency', 'shipper'] as RateBlockKey[]).filter((k) => !!meta[k]);
  if (display.length > 0) return display;
  return meta.platform ? ['platform'] : [];
}

interface UpsOrderBreakdownCardProps {
  orderNo: string;
  destCountryCode: string;
  transportMode: string;
  snapshotMeta?: Record<string, any> | null;
  cargoDetails?: Record<string, any> | null;
  packages?: any[];
}

export default function UpsOrderBreakdownCard({
  orderNo,
  destCountryCode,
  transportMode,
  snapshotMeta,
  cargoDetails,
  packages = [],
}: UpsOrderBreakdownCardProps) {
  // Extract Zone and Product info
  const productCode =
    cargoDetails?.product_code
    ?? snapshotMeta?.platform?.breakdown?.product?.product_name
    ?? snapshotMeta?.platform?.breakdown?.product?.product_code
    ?? snapshotMeta?.productCode
    ?? '-';
  const zoneId =
    snapshotMeta?.platform?.breakdown?.zone?.zone_name
    ?? snapshotMeta?.platform?.breakdown?.zone?.zone_code
    ?? snapshotMeta?.zoneId ?? snapshotMeta?.zoneCode ?? snapshotMeta?.zone_id
    ?? '-';

  // Calculate weights
  const actualWeight = packages.reduce((sum, p) => sum + Number(p.gross_weight || 0), 0);
  const totalVolumetricWeight = packages.reduce((sum, p) => {
    const vol = p.volume ?? (p.length && p.width && p.height ? (p.length * p.width * p.height) / 1000000 : 0);
    return sum + (vol * 1000000) / 5000;
  }, 0);
  const billableWeight = Math.max(actualWeight, totalVolumetricWeight, Number(snapshotMeta?.chargeableWeight || 0));
  const billingWeightKg = Number(snapshotMeta?.platform?.breakdown?.billingWeightKg ?? snapshotMeta?.platform?.billingWeightKg ?? billableWeight);

  // Extract Breakdown — TASK-B-412 PR-E: 활성 탭 블록의 값을 표시한다 (재계산 없음, 저장값 그대로)
  const blocks = pickBlocks(snapshotMeta);
  const [activeBlock, setActiveBlock] = useState<RateBlockKey>(blocks[0] ?? 'platform');
  const activeData: Record<string, any> = (snapshotMeta as Record<string, any> | null | undefined)?.[activeBlock] ?? {};
  const platformMeta = snapshotMeta?.platform;
  const breakdown = (activeData.breakdown ?? platformMeta?.breakdown ?? {}) as Record<string, any>;

  const isPlatformBlock = activeBlock === 'platform';
  const baseFreight = isPlatformBlock
    ? Number(breakdown.baseSellingPrice ?? breakdown.baseFreight ?? breakdown.freight ?? platformMeta?.freightCostPrice ?? 0)
    : Number(activeData.baseSellingPrice ?? 0);
  const fuelSurcharge = isPlatformBlock
    ? Number(breakdown.fuelSurchargeSellingAmount ?? breakdown.fuelSurcharge ?? 0)
    : Number(activeData.fuelSurchargeSellingAmount ?? 0);
  const surgeFee = isPlatformBlock
    ? Number(breakdown.surgeFeeSellingAmount ?? breakdown.surgeFee ?? breakdown.surgeEmergencyFee ?? 0)
    : Number(activeData.surgeFeeSellingAmount ?? 0);
  const extraCharges = isPlatformBlock
    ? Number(breakdown.otherChargesSellingTotal ?? breakdown.extraCharges ?? breakdown.additionalCharges ?? 0)
    : Number(activeData.otherChargesSellingTotal ?? 0);
  // TASK-B-432 (Issue #1721): 자기 블록이 없는 오더는 플랫폼의 totalSellingPrice(저장값)를쓴다 —
  //   새 계산(4개 항목 합)보다 저장값을 우선한다. 기존 블록은 agencySellingPrice/finalFreight가 우선이라 전후 동일.
  const totalFreight = isPlatformBlock
    ? Number(platformMeta?.totalSellingPrice ?? (baseFreight + fuelSurcharge + surgeFee + extraCharges))
    : Number(activeData.agencySellingPrice ?? activeData.finalFreight ?? activeData.totalSellingPrice ?? (baseFreight + fuelSurcharge + surgeFee + extraCharges));
  // TASK-B-431 (Issue #1715): 통화를 알 수 없으면 달러로 단정하지 않는다.
  //   알 수 없는 통화는 기호 없이 정수로만 표시한다(금액 단위를 모르면 소수 자릿수도 단정할 수 없다).
  const currencyCode = String(activeData.currency || platformMeta?.currency || '');
  const currencySymbol = currencyCode === 'KRW' ? '₩' : currencyCode === 'USD' ? '$' : '';
  // TASK-B-302 (Issue #1123): KRW는 올림된 정수값이므로 소수점 미표시, USD는 2자리(센트) 표시 유지
  const fmtAmount = (n: number) =>
    currencyCode === 'KRW'
      ? n.toLocaleString()
      : currencyCode === 'USD'
        ? n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : n.toLocaleString();

  return (
    <div className="bg-gradient-to-br from-slate-900 via-zinc-900 to-amber-950 text-white rounded-3xl p-6 shadow-xl border border-amber-500/20 flex flex-col gap-6">
      {/* Header Badges */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center space-x-3">
          <div className="bg-amber-500/20 text-amber-400 p-2.5 rounded-2xl border border-amber-500/30">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-lg text-amber-200">UPS 특송 전용 상세 정보</span>
              <ZenBadge className="text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
                {productCode}
              </ZenBadge>
            </div>
            <p className="text-xs text-slate-400 font-mono">Order No: {orderNo}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="bg-white/5 border border-white/10 px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 text-slate-300">
            <Globe className="w-3.5 h-3.5 text-blue-400" />
            <span>도착국: <strong className="text-white">{destCountryCode}</strong></span>
          </div>
          <div className="bg-amber-500/10 border border-amber-500/30 px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 text-amber-300 font-bold">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <span>Zone: {zoneId}</span>
          </div>
        </div>
      </div>

      {/* Weight Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-white/5 p-4 rounded-2xl border border-white/10">
        <div className="flex flex-col gap-1">
          <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">실측 총 중량 (Gross)</span>
          <span className="text-sm font-bold font-mono text-slate-200">{actualWeight.toFixed(2)} kg</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">부피 중량 (Volumetric)</span>
          <span className="text-sm font-bold font-mono text-slate-200">{totalVolumetricWeight.toFixed(2)} kg</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider flex items-center gap-1">
            <Scale className="w-3 h-3" /> 과금 기준 중량 (Chargeable)
          </span>
          <span className="text-sm font-extrabold font-mono text-amber-300">{billableWeight.toFixed(2)} kg</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[10px] text-amber-400 font-bold uppercase tracking-wider flex items-center gap-1">
            <Scale className="w-3 h-3" /> 청구중량 (Billing Weight)
          </span>
          <span className="text-base font-extrabold font-mono text-amber-300">{billingWeightKg.toFixed(2)} kg</span>
        </div>
      </div>

      {/* Freight Breakdown */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <DollarSign className="w-3.5 h-3.5 text-amber-400" />
          운임 세부 내역 (Freight Breakdown)
        </h4>

        {/* TASK-B-412 PR-E: 역할별 운임 탭 — 블록이 2개 이상일 때만 표시 (단일 블록은 기존과 동일) */}
        {blocks.length > 1 && (
          <div className="flex gap-1.5 bg-white/5 p-1 rounded-xl border border-white/10" role="tablist" aria-label="운임 블록 선택">
            {blocks.map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={activeBlock === k}
                onClick={() => setActiveBlock(k)}
                className={`flex-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  activeBlock === k
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                    : 'text-slate-400 border border-transparent hover:text-slate-200'
                }`}
              >
                {BLOCK_LABEL[k]}
              </button>
            ))}
          </div>
        )}

        <div className="space-y-2 text-xs">
          <div className="flex justify-between items-center text-slate-300 py-1 border-b border-white/5">
            <span>기본 운임 (Base Freight)</span>
            <span className="font-mono text-white font-semibold">{currencySymbol}{fmtAmount(baseFreight)}</span>
          </div>
          <div className="flex justify-between items-center text-slate-300 py-1 border-b border-white/5">
            <span>유류 할증료 (Fuel Surcharge)</span>
            <span className="font-mono text-white font-semibold">{currencySymbol}{fmtAmount(fuelSurcharge)}</span>
          </div>
          {surgeFee > 0 && (
            <div className="flex justify-between items-center text-amber-300 py-1 border-b border-white/5 font-semibold">
              <span>UPS 급증 긴급 수수료 (Surge Fee)</span>
              <span className="font-mono">{currencySymbol}{fmtAmount(surgeFee)}</span>
            </div>
          )}
          {extraCharges > 0 && (
            <div className="flex justify-between items-center text-slate-300 py-1 border-b border-white/5">
              <span>기타 부가 수수료 (Surcharges)</span>
              <span className="font-mono text-white font-semibold">{currencySymbol}{fmtAmount(extraCharges)}</span>
            </div>
          )}
          <div className="flex justify-between items-center pt-2 text-sm font-extrabold">
            <span className="text-amber-200">추정 총 청구액 (Total Estimate)</span>
            {/* TASK-B-432 (Aiden R-01 권고): 통화 미상 시 끝 공백 없음 */}
            <span className="font-mono text-amber-400 text-base font-black">{currencySymbol}{fmtAmount(totalFreight)}{currencyCode ? ` ${currencyCode}` : ''}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
