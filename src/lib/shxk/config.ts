import 'server-only'

export const SHXK_ENDPOINT =
  'http://shxk.rtb56.com/webservice/PublicService.asmx/ServiceInterfaceUTF8'

export const SHXK_APP_KEY   = process.env.SHXK_APP_KEY   ?? ''
export const SHXK_APP_TOKEN = process.env.SHXK_APP_TOKEN ?? ''

export function assertShxkConfig(): void {
  if (!SHXK_APP_KEY || !SHXK_APP_TOKEN) {
    throw new Error(
      'SHXK_APP_KEY / SHXK_APP_TOKEN 환경변수가 설정되지 않았습니다.',
    )
  }
}

// TASK-B-397 보완: 환경변수가 빈 문자열·공백이어도 대체값이 비지 않도록 trim 후 빈 값 판정.
export const SHXK_SHIPPER_NAME     = process.env.SHXK_SHIPPER_NAME?.trim() || 'SNTL Korea Co Ltd'

// TASK-B-399 PR2 (Issue #1566 / [설계 확정]): 발송인 회사명은 오더 저장값(수기) 또는
// 화주명 결정값(auto)에서 가져온다 — 발송인 회사명 환경변수 주입 경로는 제거됐다.
export const SHXK_SHIPPER_COUNTRY  = process.env.SHXK_SHIPPER_COUNTRY  ?? 'KR'
export const SHXK_SHIPPER_PROVINCE = process.env.SHXK_SHIPPER_PROVINCE ?? 'Seoul'
export const SHXK_SHIPPER_CITY     = process.env.SHXK_SHIPPER_CITY     ?? 'Mapo-gu'
export const SHXK_SHIPPER_STREET   = process.env.SHXK_SHIPPER_STREET   ?? '123 Logistics Blvd Mapo'
export const SHXK_SHIPPER_POSTCODE = process.env.SHXK_SHIPPER_POSTCODE ?? '04515'
export const SHXK_SHIPPER_PHONE    = process.env.SHXK_SHIPPER_PHONE    ?? '02-1234-5678'
