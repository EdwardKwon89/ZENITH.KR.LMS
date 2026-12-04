// TASK-B-421 후속 (Issue #1677): 품목 원산지(ISO 3166-1 **alpha-2**) 단일 출처.
// - 2026-12-05 JSJung 확정으로 alpha-3 → alpha-2로 통일했다. 화면·저장·SHXK 전송 모두 2자리다.
// - 국가명은 Intl.DisplayNames(브라우저·Node 내장)로 얻어 신규 의존성을 추가하지 않는다.
// - alpha-3 변환은 DB 마이그레이션(20261205010000)에서만 수행한다(앱에는 변환 코드를 두지 않는다).

/** 선택 컨트롤에 노출할 alpha-2 목록(249건, 오름차순, 빈 값 없음) */
export const COUNTRY_ORIGIN_CODES: readonly string[] = [
  'AD',
  'AE',
  'AF',
  'AG',
  'AI',
  'AL',
  'AM',
  'AO',
  'AQ',
  'AR',
  'AS',
  'AT',
  'AU',
  'AW',
  'AX',
  'AZ',
  'BA',
  'BB',
  'BD',
  'BE',
  'BF',
  'BG',
  'BH',
  'BI',
  'BJ',
  'BL',
  'BM',
  'BN',
  'BO',
  'BQ',
  'BR',
  'BS',
  'BT',
  'BV',
  'BW',
  'BY',
  'BZ',
  'CA',
  'CC',
  'CD',
  'CF',
  'CG',
  'CH',
  'CI',
  'CK',
  'CL',
  'CM',
  'CN',
  'CO',
  'CR',
  'CU',
  'CV',
  'CW',
  'CX',
  'CY',
  'CZ',
  'DE',
  'DJ',
  'DK',
  'DM',
  'DO',
  'DZ',
  'EC',
  'EE',
  'EG',
  'EH',
  'ER',
  'ES',
  'ET',
  'FI',
  'FJ',
  'FK',
  'FM',
  'FO',
  'FR',
  'GA',
  'GB',
  'GD',
  'GE',
  'GF',
  'GG',
  'GH',
  'GI',
  'GL',
  'GM',
  'GN',
  'GP',
  'GQ',
  'GR',
  'GS',
  'GT',
  'GU',
  'GW',
  'GY',
  'HK',
  'HM',
  'HN',
  'HR',
  'HT',
  'HU',
  'ID',
  'IE',
  'IL',
  'IM',
  'IN',
  'IO',
  'IQ',
  'IR',
  'IS',
  'IT',
  'JE',
  'JM',
  'JO',
  'JP',
  'KE',
  'KG',
  'KH',
  'KI',
  'KM',
  'KN',
  'KP',
  'KR',
  'KW',
  'KY',
  'KZ',
  'LA',
  'LB',
  'LC',
  'LI',
  'LK',
  'LR',
  'LS',
  'LT',
  'LU',
  'LV',
  'LY',
  'MA',
  'MC',
  'MD',
  'ME',
  'MF',
  'MG',
  'MH',
  'MK',
  'ML',
  'MM',
  'MN',
  'MO',
  'MP',
  'MQ',
  'MR',
  'MS',
  'MT',
  'MU',
  'MV',
  'MW',
  'MX',
  'MY',
  'MZ',
  'NA',
  'NC',
  'NE',
  'NF',
  'NG',
  'NI',
  'NL',
  'NO',
  'NP',
  'NR',
  'NU',
  'NZ',
  'OM',
  'PA',
  'PE',
  'PF',
  'PG',
  'PH',
  'PK',
  'PL',
  'PM',
  'PN',
  'PR',
  'PS',
  'PT',
  'PW',
  'PY',
  'QA',
  'RE',
  'RO',
  'RS',
  'RU',
  'RW',
  'SA',
  'SB',
  'SC',
  'SD',
  'SE',
  'SG',
  'SH',
  'SI',
  'SJ',
  'SK',
  'SL',
  'SM',
  'SN',
  'SO',
  'SR',
  'SS',
  'ST',
  'SV',
  'SX',
  'SY',
  'SZ',
  'TC',
  'TD',
  'TF',
  'TG',
  'TH',
  'TJ',
  'TK',
  'TL',
  'TM',
  'TN',
  'TO',
  'TR',
  'TT',
  'TV',
  'TW',
  'TZ',
  'UA',
  'UG',
  'UM',
  'US',
  'UY',
  'UZ',
  'VA',
  'VC',
  'VE',
  'VG',
  'VI',
  'VN',
  'VU',
  'WF',
  'WS',
  'YE',
  'YT',
  'ZA',
  'ZM',
  'ZW',
];

const COUNTRY_ORIGIN_SET = new Set<string>(COUNTRY_ORIGIN_CODES);

/** 저장·전송 기본값 — DB 기본값과 동일 */
export const DEFAULT_COUNTRY_ORIGIN = 'KR';

/**
 * 화면 언어별 기본 선택값 (JSJung 확정 2026-12-05).
 * ko→KR, ja→JP, zh→CN, en 및 그 외 로케일→US.
 */
export function defaultOriginForLocale(locale: string | null | undefined): string {
  const base = String(locale ?? 'en').toLowerCase().split(/[-_]/)[0];
  switch (base) {
    case 'ko': return 'KR';
    case 'ja': return 'JP';
    case 'zh': return 'CN';
    default: return 'US';
  }
}

/** alpha-2 정규화 — 형식·목록 위반이면 null(조용히 대체하지 않는다). */
export function normalizeCountryOrigin(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return COUNTRY_ORIGIN_SET.has(code) ? code : null;
}

export function isCountryOrigin(value: unknown): boolean {
  return normalizeCountryOrigin(value) !== null;
}

const displayNamesCache = new Map<string, Intl.DisplayNames | null>();

function displayNameFor(code: string, locale: string): string | null {
  const base = String(locale || 'en').toLowerCase().split(/[-_]/)[0];
  const displayLocale = ['ko', 'ja', 'zh', 'en'].includes(base) ? base : 'en';
  if (!displayNamesCache.has(displayLocale)) {
    try {
      displayNamesCache.set(displayLocale, new Intl.DisplayNames([displayLocale], { type: 'region' }));
    } catch {
      displayNamesCache.set(displayLocale, null);
    }
  }
  const display = displayNamesCache.get(displayLocale);
  if (!display) return null;
  try {
    return display.of(code) ?? null;
  } catch {
    return null;
  }
}

/** 요구사항 7: `KR - 대한민국` 처럼 코드를 먼저 보여 준다. */
export function formatCountryOrigin(alpha2: string, locale: string | null | undefined): string {
  const code = String(alpha2 ?? '').trim().toUpperCase();
  // 목록 밖 코드는 Intl이 "알려지지 않은 지역"을 돌려줄 수 있으므로 코드만 표시한다.
  if (!COUNTRY_ORIGIN_SET.has(code)) return code;
  const name = displayNameFor(code, String(locale ?? 'en'));
  return name && name !== code ? `${code} - ${name}` : code;
}

/** 검증 오류 문구 */
export function countryOriginErrorMessage(value: unknown): string {
  return `원산지는 ISO 3166-1 alpha-2 코드여야 합니다(예: KR). 입력값: ${String(value ?? '')}`;
}
