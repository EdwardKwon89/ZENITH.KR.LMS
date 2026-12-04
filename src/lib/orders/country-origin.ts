// TASK-B-421 (Issue #1677): 품목 원산지(ISO 3166-1 alpha-3) 단일 출처.
// - alpha-3 <-> alpha-2 변환·목록·언어별 기본값·표시 형식을 이 파일 한 곳에 모은다.
// - `country-state-city`는 alpha-2만 제공하므로(코드 확인) alpha-3 정적 표를 여기에 둔다.
// - 국가명은 Intl.DisplayNames(브라우저·Node 내장)로 얻어 신규 의존성을 추가하지 않는다.
/** ISO 3166-1 alpha-3 ↔ alpha-2 (249건, alpha-3 오름차순) */
export const COUNTRY_ORIGIN_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['ABW', 'AW'],
  ['AFG', 'AF'],
  ['AGO', 'AO'],
  ['AIA', 'AI'],
  ['ALA', 'AX'],
  ['ALB', 'AL'],
  ['AND', 'AD'],
  ['ARE', 'AE'],
  ['ARG', 'AR'],
  ['ARM', 'AM'],
  ['ASM', 'AS'],
  ['ATA', 'AQ'],
  ['ATF', 'TF'],
  ['ATG', 'AG'],
  ['AUS', 'AU'],
  ['AUT', 'AT'],
  ['AZE', 'AZ'],
  ['BDI', 'BI'],
  ['BEL', 'BE'],
  ['BEN', 'BJ'],
  ['BES', 'BQ'],
  ['BFA', 'BF'],
  ['BGD', 'BD'],
  ['BGR', 'BG'],
  ['BHR', 'BH'],
  ['BHS', 'BS'],
  ['BIH', 'BA'],
  ['BLM', 'BL'],
  ['BLR', 'BY'],
  ['BLZ', 'BZ'],
  ['BMU', 'BM'],
  ['BOL', 'BO'],
  ['BRA', 'BR'],
  ['BRB', 'BB'],
  ['BRN', 'BN'],
  ['BTN', 'BT'],
  ['BVT', 'BV'],
  ['BWA', 'BW'],
  ['CAF', 'CF'],
  ['CAN', 'CA'],
  ['CCK', 'CC'],
  ['CHE', 'CH'],
  ['CHL', 'CL'],
  ['CHN', 'CN'],
  ['CIV', 'CI'],
  ['CMR', 'CM'],
  ['COD', 'CD'],
  ['COG', 'CG'],
  ['COK', 'CK'],
  ['COL', 'CO'],
  ['COM', 'KM'],
  ['CPV', 'CV'],
  ['CRI', 'CR'],
  ['CUB', 'CU'],
  ['CUW', 'CW'],
  ['CXR', 'CX'],
  ['CYM', 'KY'],
  ['CYP', 'CY'],
  ['CZE', 'CZ'],
  ['DEU', 'DE'],
  ['DJI', 'DJ'],
  ['DMA', 'DM'],
  ['DNK', 'DK'],
  ['DOM', 'DO'],
  ['DZA', 'DZ'],
  ['ECU', 'EC'],
  ['EGY', 'EG'],
  ['ERI', 'ER'],
  ['ESH', 'EH'],
  ['ESP', 'ES'],
  ['EST', 'EE'],
  ['ETH', 'ET'],
  ['FIN', 'FI'],
  ['FJI', 'FJ'],
  ['FLK', 'FK'],
  ['FRA', 'FR'],
  ['FRO', 'FO'],
  ['FSM', 'FM'],
  ['GAB', 'GA'],
  ['GBR', 'GB'],
  ['GEO', 'GE'],
  ['GGY', 'GG'],
  ['GHA', 'GH'],
  ['GIB', 'GI'],
  ['GIN', 'GN'],
  ['GLP', 'GP'],
  ['GMB', 'GM'],
  ['GNB', 'GW'],
  ['GNQ', 'GQ'],
  ['GRC', 'GR'],
  ['GRD', 'GD'],
  ['GRL', 'GL'],
  ['GTM', 'GT'],
  ['GUF', 'GF'],
  ['GUM', 'GU'],
  ['GUY', 'GY'],
  ['HKG', 'HK'],
  ['HMD', 'HM'],
  ['HND', 'HN'],
  ['HRV', 'HR'],
  ['HTI', 'HT'],
  ['HUN', 'HU'],
  ['IDN', 'ID'],
  ['IMN', 'IM'],
  ['IND', 'IN'],
  ['IOT', 'IO'],
  ['IRL', 'IE'],
  ['IRN', 'IR'],
  ['IRQ', 'IQ'],
  ['ISL', 'IS'],
  ['ISR', 'IL'],
  ['ITA', 'IT'],
  ['JAM', 'JM'],
  ['JEY', 'JE'],
  ['JOR', 'JO'],
  ['JPN', 'JP'],
  ['KAZ', 'KZ'],
  ['KEN', 'KE'],
  ['KGZ', 'KG'],
  ['KHM', 'KH'],
  ['KIR', 'KI'],
  ['KNA', 'KN'],
  ['KOR', 'KR'],
  ['KWT', 'KW'],
  ['LAO', 'LA'],
  ['LBN', 'LB'],
  ['LBR', 'LR'],
  ['LBY', 'LY'],
  ['LCA', 'LC'],
  ['LIE', 'LI'],
  ['LKA', 'LK'],
  ['LSO', 'LS'],
  ['LTU', 'LT'],
  ['LUX', 'LU'],
  ['LVA', 'LV'],
  ['MAC', 'MO'],
  ['MAF', 'MF'],
  ['MAR', 'MA'],
  ['MCO', 'MC'],
  ['MDA', 'MD'],
  ['MDG', 'MG'],
  ['MDV', 'MV'],
  ['MEX', 'MX'],
  ['MHL', 'MH'],
  ['MKD', 'MK'],
  ['MLI', 'ML'],
  ['MLT', 'MT'],
  ['MMR', 'MM'],
  ['MNE', 'ME'],
  ['MNG', 'MN'],
  ['MNP', 'MP'],
  ['MOZ', 'MZ'],
  ['MRT', 'MR'],
  ['MSR', 'MS'],
  ['MTQ', 'MQ'],
  ['MUS', 'MU'],
  ['MWI', 'MW'],
  ['MYS', 'MY'],
  ['MYT', 'YT'],
  ['NAM', 'NA'],
  ['NCL', 'NC'],
  ['NER', 'NE'],
  ['NFK', 'NF'],
  ['NGA', 'NG'],
  ['NIC', 'NI'],
  ['NIU', 'NU'],
  ['NLD', 'NL'],
  ['NOR', 'NO'],
  ['NPL', 'NP'],
  ['NRU', 'NR'],
  ['NZL', 'NZ'],
  ['OMN', 'OM'],
  ['PAK', 'PK'],
  ['PAN', 'PA'],
  ['PCN', 'PN'],
  ['PER', 'PE'],
  ['PHL', 'PH'],
  ['PLW', 'PW'],
  ['PNG', 'PG'],
  ['POL', 'PL'],
  ['PRI', 'PR'],
  ['PRK', 'KP'],
  ['PRT', 'PT'],
  ['PRY', 'PY'],
  ['PSE', 'PS'],
  ['PYF', 'PF'],
  ['QAT', 'QA'],
  ['REU', 'RE'],
  ['ROU', 'RO'],
  ['RUS', 'RU'],
  ['RWA', 'RW'],
  ['SAU', 'SA'],
  ['SDN', 'SD'],
  ['SEN', 'SN'],
  ['SGP', 'SG'],
  ['SGS', 'GS'],
  ['SHN', 'SH'],
  ['SJM', 'SJ'],
  ['SLB', 'SB'],
  ['SLE', 'SL'],
  ['SLV', 'SV'],
  ['SMR', 'SM'],
  ['SOM', 'SO'],
  ['SPM', 'PM'],
  ['SRB', 'RS'],
  ['SSD', 'SS'],
  ['STP', 'ST'],
  ['SUR', 'SR'],
  ['SVK', 'SK'],
  ['SVN', 'SI'],
  ['SWE', 'SE'],
  ['SWZ', 'SZ'],
  ['SXM', 'SX'],
  ['SYC', 'SC'],
  ['SYR', 'SY'],
  ['TCA', 'TC'],
  ['TCD', 'TD'],
  ['TGO', 'TG'],
  ['THA', 'TH'],
  ['TJK', 'TJ'],
  ['TKL', 'TK'],
  ['TKM', 'TM'],
  ['TLS', 'TL'],
  ['TON', 'TO'],
  ['TTO', 'TT'],
  ['TUN', 'TN'],
  ['TUR', 'TR'],
  ['TUV', 'TV'],
  ['TWN', 'TW'],
  ['TZA', 'TZ'],
  ['UGA', 'UG'],
  ['UKR', 'UA'],
  ['UMI', 'UM'],
  ['URY', 'UY'],
  ['USA', 'US'],
  ['UZB', 'UZ'],
  ['VAT', 'VA'],
  ['VCT', 'VC'],
  ['VEN', 'VE'],
  ['VGB', 'VG'],
  ['VIR', 'VI'],
  ['VNM', 'VN'],
  ['VUT', 'VU'],
  ['WLF', 'WF'],
  ['WSM', 'WS'],
  ['YEM', 'YE'],
  ['ZAF', 'ZA'],
  ['ZMB', 'ZM'],
  ['ZWE', 'ZW'],
];

const ALPHA3_TO_ALPHA2 = new Map(COUNTRY_ORIGIN_PAIRS.map(([a3, a2]) => [a3, a2]));
const ALPHA2_TO_ALPHA3 = new Map(COUNTRY_ORIGIN_PAIRS.map(([a3, a2]) => [a2, a3]));

/** 선택 컨트롤에 노출할 alpha-3 목록(오름차순, 빈 값 없음) */
export const COUNTRY_ORIGIN_CODES: readonly string[] = COUNTRY_ORIGIN_PAIRS.map(([a3]) => a3);

/** 저장·전송 기본값 — DB 기본값과 동일 */
export const DEFAULT_COUNTRY_ORIGIN = 'KOR';

/**
 * 화면 언어별 기본 선택값 (JSJung 확정 2026-12-04).
 * ko→KOR, ja→JPN, zh→CHN, en→USA, 그 외 로케일은 USA(권장안 승인).
 */
export function defaultOriginForLocale(locale: string | null | undefined): string {
  const base = String(locale ?? 'en').toLowerCase().split(/[-_]/)[0];
  switch (base) {
    case 'ko': return 'KOR';
    case 'ja': return 'JPN';
    case 'zh': return 'CHN';
    default: return 'USA';
  }
}

/** alpha-3 정규화 — 형식 위반이면 null(조용히 대체하지 않는다). */
export function normalizeCountryOrigin(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  return ALPHA3_TO_ALPHA2.has(code) ? code : null;
}

export function isCountryOrigin(value: unknown): boolean {
  return normalizeCountryOrigin(value) !== null;
}

export function toAlpha2(alpha3: string): string | null {
  return ALPHA3_TO_ALPHA2.get(String(alpha3 ?? '').trim().toUpperCase()) ?? null;
}

export function alpha2ToAlpha3(alpha2: string): string | null {
  return ALPHA2_TO_ALPHA3.get(String(alpha2 ?? '').trim().toUpperCase()) ?? null;
}

const displayNamesCache = new Map<string, Intl.DisplayNames | null>();

function displayNameFor(alpha3: string, locale: string): string | null {
  const alpha2 = toAlpha2(alpha3);
  if (!alpha2) return null;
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
    return display.of(alpha2) ?? null;
  } catch {
    return null;
  }
}

/** 요구사항 7: `KOR - 대한민국` 처럼 코드를 먼저 보여 준다. */
export function formatCountryOrigin(alpha3: string, locale: string | null | undefined): string {
  const code = String(alpha3 ?? '').trim().toUpperCase();
  const name = displayNameFor(code, String(locale ?? 'en'));
  return name && name !== code ? `${code} - ${name}` : code;
}

/** 검증 오류 문구 */
export function countryOriginErrorMessage(value: unknown): string {
  return `원산지는 ISO 3166-1 alpha-3 코드여야 합니다(예: KOR). 입력값: ${String(value ?? '')}`;
}
