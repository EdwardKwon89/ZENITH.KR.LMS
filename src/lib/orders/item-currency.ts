/**
 * TASK-B-416 (Issue #1652): SHXK 품목 단가 화폐(invoice_currencycode) 단일 정본.
 *
 * - 허용 화폐는 USD·RMB·EUR 3종 (JSJung 2026-12-03 결정), 기본값 USD.
 * - 저장값(`zen_order_items.currency`)과 SHXK 전송 코드(`invoice_currencycode`)를 1:1로 맞춘다.
 * - 화면(등록·수정 선택지)·서버 액션(zod)·대량 등록(엑셀 행)·SHXK 전송 직전 검증이 모두 이 파일을 공유한다.
 * - 레거시 `CNY`는 `RMB`로 간주한다(전송·저장 정규화). 그 밖의 값(KRW·JPY 등)은 거부/차단한다.
 */

export const ITEM_CURRENCIES = ['USD', 'RMB', 'EUR'] as const;

export type ItemCurrency = (typeof ITEM_CURRENCIES)[number];

export const DEFAULT_ITEM_CURRENCY: ItemCurrency = 'USD';

/** 오류 문구에 쓰는 허용 목록 표기 */
export const ITEM_CURRENCY_ALLOWED_LABEL = ITEM_CURRENCIES.join('·');

function toUpper(value: unknown): string {
  return typeof value === 'string' ? value.trim().toUpperCase() : '';
}

/**
 * 허용 3종(대문자)인지 검사한다. 레거시 `CNY`는 여기서 허용하지 않는다
 * (허용 판정은 `normalizeItemCurrency`가 CNY→RMB 정규화로 처리한다).
 */
export function isItemCurrency(value: unknown): value is ItemCurrency {
  return (ITEM_CURRENCIES as readonly string[]).includes(toUpper(value));
}

/**
 * 저장·전송 정본 코드로 정규화한다.
 * - null·undefined·빈 값 → `USD` (기본값)
 * - 레거시 `CNY` → `RMB`
 * - 허용 3종 → 그대로
 * - 그 외 → `null` (호출자가 거부·차단해야 한다. 조용히 USD로 대체하지 않는다)
 */
export function normalizeItemCurrency(value: unknown): ItemCurrency | null {
  const raw = toUpper(value);
  if (!raw) return DEFAULT_ITEM_CURRENCY;
  if (raw === 'CNY') return 'RMB';
  return (ITEM_CURRENCIES as readonly string[]).includes(raw) ? (raw as ItemCurrency) : null;
}

/**
 * SHXK `invoice_currencycode`로 변환한다(전송 직전 검증과 동일 규칙).
 * 허용 밖 값은 원문을 대문자로 돌려주어 `validateShxkPayload`가 명확한 오류로 차단하게 한다.
 */
export function toShxkInvoiceCurrencyCode(value: unknown): string {
  return normalizeItemCurrency(value) ?? toUpper(value);
}

/** 서버·화면 공통 오류 문구 */
export function itemCurrencyErrorMessage(value: unknown): string {
  const raw = String(value ?? '').trim();
  return `화폐 코드 ${raw || '(빈 값)'}은(는) 허용되지 않습니다 (${ITEM_CURRENCY_ALLOWED_LABEL}만 허용)`;
}
