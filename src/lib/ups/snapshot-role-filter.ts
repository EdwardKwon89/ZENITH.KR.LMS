// TASK-B-412 PR-E (JSJung 확정 역할별 표시, DEF-157 취지 연장): 스냅샷 metadata 역할별 필터
// tisa.ts("use server")와 분리한다 — Server Action 파일의 모든 export는 async여야 하므로
// 이 순수 함수를 같은 파일에 둘 수 없다(빌드 오류 "Server Actions must be async functions" 방지).
//
// Aiden R-01 (PR #1639, 2026-12-03) 반영:
//  - **소유 검증**(함수 호출 전 tisa.ts에서 수행): order가 조회되고 대리점은
//    `order.agency_org_id === profile.org_id`, 화주는 `order.shipper_id === profile.org_id`일 때만
//    이 필터를 거친다. 그 외에는 metadata를 비운다(null).
//  - **키 단위 허용 목록**: 블록 객체를 통째로 복사하지 않는다. 표시에 필요한 키만 새 객체로 만든다.
//    새 키가 타입에 추가돼도 기본적으로 비노출되도록(allowlist) 한다.
//    대리점 블록의 `platformSellingTotal`(플랫폼 계층 합계)·`agencyCostPrice`(내부 산정 원가)는
//    대리점에게 내려가지 않는다.

/** 대리점 블록에 내려줄 키 — UpsAgencyFreightResult에서 표시용만 허용 */
const AGENCY_DISPLAY_KEYS = [
  'baseSellingPrice', // 기본(할인 후)
  'fuelSurchargeSellingAmount', // 유류할증
  'surgeFeeSellingAmount', // 급증수수료
  'otherChargesSellingTotal', // 기타
  'agencySellingPrice', // 합계
  'discountRate', // 할인율
  'agencyOtherChargesTotal', // 대리점 부가 합계(기타 계열)
  'currency', // TASK-B-431: 통화 값 1개(오더 전체 통화 — 플랫폼 블록은 내리지 않음)
] as const;

/** 화주 블록에 내려줄 키 — UpsShipperFreightResult에서 표시용만 허용 */
const SHIPPER_DISPLAY_KEYS = [
  'baseSellingPrice',
  'fuelSurchargeSellingAmount',
  'surgeFeeSellingAmount',
  'otherChargesSellingTotal',
  'finalFreight', // 합계
  'shipperDiscountRate',
  'currency', // TASK-B-431: 통화 값 1개
] as const;

/** 플랫폼 블록(관리자 전용)에 내려줄 키 — 원가 키는 여기서도 제외해 방어를 겹친다 */
const PLATFORM_DISPLAY_KEYS = [
  'totalSellingPrice',
  'baseSellingPrice',
  'fuelSurchargeSellingAmount',
  'surgeFeeSellingAmount',
  'otherChargesSellingTotal',
  'currency',
  'billingWeightKg',
  'chargeableWeightKg',
  'breakdown',
] as const;

function pickDisplayKeys(
  block: Record<string, any> | null | undefined,
  allowed: readonly string[]
): Record<string, any> | null {
  if (!block || typeof block !== 'object') return null;
  const out: Record<string, any> = {};
  for (const k of allowed) {
    if (k in block) out[k] = block[k];
  }
  return Object.keys(out).length > 0 ? out : null;
}

/**
 * TASK-B-431 (Issue #1715): 대리점·화주 블록에도 **통화 값 하나**를 내려준다.
 * - 기존 오더의 대리점·화주 블록에는 `currency` 키가 저장돼 있지 않으므로 **저장 데이터에 의존하지 않는다**:
 *   플랫폼 블록(오더 전체 통화)의 값을 채운다. 플랫폼 **블록 자체는 내리지 않는다**(키 단위 허용 유지).
 * - 통화를 알 수 없으면(undefined/null) 키를 만들지 않는다 — 카드가 미상으로 표시한다.
 */
function fillCurrency<T extends Record<string, any> | null>(
  block: T,
  platformCurrency: unknown
): T {
  // TASK-B-432 (Aiden R-01 권고): 통화 값은 **문자열일 때만** 채운다.
  if (!block || !('currency' in block)) {
    if (block && typeof platformCurrency === 'string' && platformCurrency) {
      (block as Record<string, any>).currency = platformCurrency;
    }
  }
  return block;
}

/**
 * TASK-B-432 (Issue #1721): 자기 계층 블록이 저장돼 있지 않은 오더의 판매 계열 값.
 * - 플랫폼 블록의 **판매 계열 6키만** 새 객체로 만든다(브록 통째 복사 금지 · 새 계산 금지).
 * - 정산 빌더·일일 마감이 이미 쓰는 「블록 없으면 플랫폼 합계」와 같은 기준(저장값 사용).
 * - 원가·플랫폼 비판매 키(`breakdown`·원가·청구중량 등)는 이 키 목록에 없으므로 내려가지 않는다.
 */
const PLATFORM_SALES_KEYS = [
  'baseSellingPrice', // 기본운임
  'fuelSurchargeSellingAmount', // 유류할증
  'surgeFeeSellingAmount', // 급증수수료
  'otherChargesSellingTotal', // 기타
  'totalSellingPrice', // 합계
  'currency', // 통화
] as const;

function fallbackSalesBlock(
  platform: Record<string, any> | null | undefined
): Record<string, any> | null {
  if (!platform || typeof platform !== 'object') return null;
  const out: Record<string, any> = {};
  for (const k of PLATFORM_SALES_KEYS) {
    if (!(k in platform)) continue;
    // TASK-B-432 (Aiden R-01 권고): 통화는 문자열일 때만 복사한다
    if (k === 'currency' && typeof platform[k] !== 'string') continue;
    out[k] = platform[k];
  }
  return Object.keys(out).length > 0 ? out : null;
}

export interface SnapshotRoleFilterOptions {
  isAdmin: boolean;
  isAgency: boolean;
  isShipper: boolean;
  agencyDirect: boolean;
}

/** 대리점 직접 오더 판정 — `agency_org_id === shipper_id`(등록자 자기 org가 둘 다).
 *  PR-E(tisa.ts)와 PR-B-415(settled-confirmation.ts)가 **같은 판정**을 쓰도록 공용으로 추출한다
 *  (Jaison PR #1653 검토: "같은 판정을 재사용 — 복제하지 말 것"). */
export function isAgencyDirectOrder(
  order: { agency_org_id?: string | null; shipper_id?: string | null } | null | undefined
): boolean {
  return !!order?.agency_org_id && !!order.shipper_id && order.agency_org_id === order.shipper_id;
}

export function filterSnapshotMetaForRole(
  meta: Record<string, any> | null | undefined,
  opts: SnapshotRoleFilterOptions
): Record<string, any> | null {
  if (!meta) return null;

  // 관리자: platform·agency·shipper — 단, 대리점 직접 오더는 shipper 블록이
  // 의미가 없으므로 지시(역할별 표)에 따라 제외한다. 키는 allowlist로 거른다.
  if (opts.isAdmin) {
    const out: Record<string, any> = {};
    const platform = pickDisplayKeys(meta.platform, PLATFORM_DISPLAY_KEYS);
    const agency = fillCurrency(pickDisplayKeys(meta.agency, AGENCY_DISPLAY_KEYS), meta.platform?.currency);
    const shipper = fillCurrency(pickDisplayKeys(meta.shipper, SHIPPER_DISPLAY_KEYS), meta.platform?.currency);
    if (platform) out.platform = platform;
    if (agency) out.agency = agency;
    if (!opts.agencyDirect && shipper) out.shipper = shipper;
    return Object.keys(out).length > 0 ? out : null;
  }

  const out: Record<string, any> = {};
  if (opts.isAgency) {
    // TASK-B-432: 자기 블록(대리점)이 없으면 플랫폼 판매 계열 값으로 표시한다(0 아님 · 저장값 그대로)
    const agency = fillCurrency(pickDisplayKeys(meta.agency, AGENCY_DISPLAY_KEYS), meta.platform?.currency)
      ?? fallbackSalesBlock(meta.platform);
    if (agency) out.agency = agency;
    if (!opts.agencyDirect) {
      // Jaison PR #1723 검토: **대리점 계정의 화주 탭에는 fallback을 적용하지 않는다** —
      // 화주 블록이 저장돼 있을 때만 표시한다(플랫폼 판매값은 화주가 실제 내는 금액이 아니다).
      const shipper = fillCurrency(pickDisplayKeys(meta.shipper, SHIPPER_DISPLAY_KEYS), meta.platform?.currency);
      if (shipper) out.shipper = shipper;
    }
  }
  // 대리점 직접 오더는 화주 탭이 없다(지시).
  // 주의: agencyDirect 오더에서 isShipper는 참이 될 수 있다 — 대리점 계정의 org_id가
  // 오더 shipper_id와 agency_org_id에 모두 쓰이기 때문이다(등록 경로가 자기 org를
  // shipper_id로 저장). role이 shipper인 경우도 마찬가지로 agencyDirect이면 화주 탭을 막는다.
  if (opts.isShipper && !opts.agencyDirect) {
    // TASK-B-432: 자기 블록이 없으면 플랫폼 판매 계열 값으로 표시한다
    const shipper = fillCurrency(pickDisplayKeys(meta.shipper, SHIPPER_DISPLAY_KEYS), meta.platform?.currency)
      ?? fallbackSalesBlock(meta.platform);
    if (shipper) out.shipper = shipper;
  }
  return Object.keys(out).length > 0 ? out : null;
}
