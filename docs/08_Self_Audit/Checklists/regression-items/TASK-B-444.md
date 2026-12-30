# [TASK-B-444] 예약 작업 3개 Cron Bearer 인증 통일 (Issue #1765)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-444 / #1765 |
| **팀 / 작성일** | Team B / 2026-12-29 |
| **대상 모듈 (231 연동)** | `src/app/api/cron/*/route.ts`, `src/lib/cron/verify-cron-auth.ts` |
| **검증 차원 (231 D1~D9)** | `D1, D5` |

| ID | 테스트 항목 | 기대 결과 | 파일 경로 | 실행 구분 |
|:--|:--|:--|:--|:--:|
| TC-B444-01 | 환율 Cron GET·POST + 올바른 Bearer | 200 + 작업 수행(DB·API 호출 단언) | `tests/unit/finance/exchange-rate-cron.test.ts` | CI (vitest) |
| TC-B444-02 | 환율 Cron 헤더 없음·틀린 Bearer·x-vercel-cron만·x-api-key만·`CRON_SECRET` 미설정 | 401 + 작업 호출 0회 | `tests/unit/finance/exchange-rate-cron.test.ts` | CI (vitest) |
| TC-B444-03 | UPS 추적 Cron GET·POST + 올바른 Bearer | 200 + 작업 수행(DB 조회 단언) | `tests/unit/ups/ups-tracking-poll-cron.test.ts` | CI (vitest) |
| TC-B444-04 | UPS 추적 Cron 거부 5유형(헤더 없음·틀린 Bearer·x-vercel-cron·x-api-key·미설정) | 401 + 작업 호출 0회 | `tests/unit/ups/ups-tracking-poll-cron.test.ts` | CI (vitest) |
| TC-B444-05 | 요금 예약 Cron GET·POST + 올바른 Bearer | 200 + 작업 수행(DB 조회 단언) | `tests/unit/ups/pricing-schedule-apply-cron.test.ts` | CI (vitest) |
| TC-B444-06 | 요금 예약 Cron 거부 5유형 | 401 + 작업 호출 0회 | `tests/unit/ups/pricing-schedule-apply-cron.test.ts` | CI (vitest) |
