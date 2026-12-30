# TASK-B-444 — 예약 작업 3개 Cron 인증을 `Authorization: Bearer`로 통일 (Issue #1765, DEF-170)

> **문서번호:** TASK-B-444 | **작성일:** 2026-12-29 | **담당:** Mike (Team B) | **발령:** Jaison · EPIC #1773 1-A 단계 · **상태:** status:review
> **관련:** p1 · defect:high · Aiden 본문 기준

## DoD

- [x] 세 작업 모두 위 표대로 동작하고, 허용·거부 회귀 테스트 추가 (세 라우트 × 7행 매트릭스, 값 단언 45건 PASS · mutation `return true` 시 31건 FAIL 확인)
- [x] `vercel.json` 실행 주기 하루 1회 이하 유지 (세 크론 일 1회, 변경 없음 — IS #1111)
- [x] 실패 관측성 — GOV 핵심 지점 기준으로 판단·기재 (4/4 해당 → `catch`→500 지점 `logClientError` CRITICAL)
- [x] Vercel 외 다른 스케줄러에서도 같은 인증으로 호출 가능 (표준 `Authorization: Bearer`)
- [x] 배포 후 예약 시각 실제 실행 확인 — **이 Task 범위 밖 이관**(운영 `CRON_SECRET` 설정·처리 대상 확인은 Edward 승인 후 Aiden·Edward가 병합 후 진행, Jaison 배정 코멘트 기준)

## 목표

Vercel 예약 실행(`GET`)이 호출하는 세 크론 라우트가 현재 `GET`에서 상태 문구만 반환하고 작업을 수행하지 않는다. 인증을 `verifyCronAuth` 헬퍼(`Authorization: Bearer <CRON_SECRET>`, `timingSafeEqual`)로 통일하고, `GET`·`POST` 모두 동일한 작업을 수행하도록 전환한다. **운영 반영(운영 `CRON_SECRET` 설정·처리 대상 확인)은 이 Task 범위 밖**(Edward 승인 사항).

| 요청 | 기대 응답 | 작업 수행 |
|:--|:--|:--|
| GET/POST + 올바른 Bearer | 200 | 수행 |
| 헤더 없음·틀린 Bearer·`x-vercel-cron`만·`x-api-key`만 | 401 | 수행 안 함 |
| 서버 `CRON_SECRET` 미설정 (모든 메서드) | 401 | 수행 안 함 |

## 대상 파일

- `src/lib/cron/verify-cron-auth.ts` (신규)
- `src/app/api/cron/exchange-rate-sync/route.ts`
- `src/app/api/cron/pricing-schedule-apply/route.ts`
- `src/app/api/cron/ups-tracking-poll/route.ts`
- `tests/unit/finance/exchange-rate-cron.test.ts` (갱신)
- `tests/unit/ups/ups-tracking-poll-cron.test.ts` (갱신)
- `tests/unit/ups/pricing-schedule-apply-cron.test.ts` (신규)
- `docs/08_Self_Audit/Checklists/regression-items/TASK-B-444.md` (신규, R-09)

## 영향도 (R-20, GitNexus 재인덱싱 후 분석 — 인덱스 57커밋 뒤처짐 확인 후 `analyze` 재실행)

| 대상 | risk | upstream 결과 | 텍스트 검증 (UNKNOWN 보완) |
|:--|:--|:--|:--|
| `exchange-rate-sync` `POST` | UNKNOWN (호출처 0) | 프레임워크 진입점 | 라우트 모듈 import = `tests/unit/finance/exchange-rate-cron.test.ts` 1곳 |
| `ups-tracking-poll` `POST` | UNKNOWN (호출처 0) | 프레임워크 진입점 | 라우트 모듈 import = `tests/unit/ups/ups-tracking-poll-cron.test.ts` 1곳 |
| `pricing-schedule-apply` `POST` | UNKNOWN (호출처 0) | 프레임워크 진입점 | 라우트 모듈 import = 신규 테스트 1곳 |
| `fetchKoreaEximRates` | **LOW** | direct 2 (`POST` · `fetchKoreaEximRate`), process `POST`(8스텝) 1개, module Finance | export 유지 (테스트·라우트 내부) |
| `fetchKoreaEximRate` | UNKNOWN (호출처 0) | — | 텍스트: `tests/unit/finance/exchange-rate-cron.test.ts` 6곳 (프로덕션 호출처 없음) |

- 세 라우트는 Next.js HTTP 진입점이라 그래프상 호출처가 없다(UNKNOWN). 텍스트 검증 결과 라우트 모듈의 실제 호출 주체는 Next 라우터 + 해당 라우트 테스트뿐이며, 라우트 시그니처(`GET`/`POST`가 `Request`를 받아 `NextResponse` 반환)는 그대로 유지한다.
- `fetchKoreaEximRate(s)`는 **수정하지 않는다**(export·시그니처 동일) → Ds-11 영향 없음.

## 실패 관측성 판정 (DoD 3번, GOV 핵심 지점 4기준)

| 기준 | 해당 | 근거 |
|:--|:--|:--|
| ① 금전적 영향 | **해당** | 환율 → UPS 정산 원화 환산, 요금 스케줄 적용이 금액 계산·정산에 직결 (Issue 본문: 환율 없으면 대체값 사용, 외화 UPS 정산마감 확정 실패) |
| ② 외부 SLA/고객 접점 | **해당** | 배송 중 UPS 오더 추적·배송완료 자동 전환이 고객 추적 정보 제공에 직결 |
| ③ 침묵성 | **해당** | 예약 실행 실패가 화면·운영자에게 가시 신호 없이 통과 (이번 DEF가 4개월간 무검출로 방치된 유형) |
| ④ 과거 사고 이력 | **해당** | DEF-170 자체가 이 유형의 무검출 방치 사례 |

→ **4/4 해당 (≥2)**: `catch` 후 500 반환 지점에 `logger.error(..., err)` 유지 + `logClientError({ severity: 'CRITICAL', error_type: 'SERVER' })` 호출(실시간 알림: 인앱+이메일 경로는 `logClientError` CRITICAL 분기에서 처리).

## Ds-11 (R-12)

- **대상 아님**: R-12 트리거는 `src/app/actions/**`(use server) export · Supabase RPC · 외부 연동 payload 계약. 이번 변경은 `src/app/api/cron/**` 라우트 핸들러 + `src/lib` 헬퍼로, 세 라우트와 `fetchKoreaEximRate(s)`는 Ds-11에 등재돼 있지 않음(2026-12-29 `grep` 확인 — `docs/02_Analysis/` 내 크론 라우트 언급 0건). 시그니처(`GET`/`POST` `Request → NextResponse`)도 변경 없음.
- `x-api-key`·`x-vercel-cron` 언급 문서: `docs/` 0건 → 문서 수정 대상 없음.

## vercel.json (IS #1111)

- 세 크론 모두 `0 15 * * *` · `30 15 * * *` · `30 2 * * *` = **하루 1회** → 기준 충족, **이 Task에서 변경하지 않음**.

## 설계 의견

없음 (Jaison 지침 그대로 구현).

## [발견 이슈]

_(담당 Task 범위 밖 이슈. 없으면 "없음" 기재)_

없음

## [작업 결과] — 해소됨 / 미해소

### DoD 대조

| DoD (Issue #1765) | 상태 |
|:--|:--|
| 세 작업 모두 표대로 동작 + 허용·거부 회귀 테스트 추가 | **해소** — 세 라우트 × (GET·POST + 올바른 Bearer → 200·작업 수행) + 거부 5유형(헤더 없음·틀린 Bearer·`x-vercel-cron`만·`x-api-key`만·서버 `CRON_SECRET` 미설정) → 401·호출 0회를 **값 단언**. 신규·갱신 45건 PASS |
| `vercel.json` 실행 주기 하루 1회 이하 (IS #1111) | **해소** — 세 크론 모두 일 1회(`0 15 * * *`·`30 15 * * *`·`30 2 * * *`), 이 Task에서 변경 없음 |
| 실패 관측성 — GOV 핵심 지점 기준으로 판단·기재 | **해소** — 4/4 해당(금전 영향·외부 SLA·침묵성·과거 사고 이력) → `catch`→500 지점에 `logger.error` 유지 + `logClientError({ severity: 'CRITICAL', error_type: 'SERVER' })` 호출(인앱+이메일 알림 경로) |
| Vercel 외 다른 스케줄러에서도 같은 인증으로 호출 가능 | **해소** — 표준 `Authorization: Bearer <CRON_SECRET>` 방식으로 통일 |
| 배포 후 예약 시각 실제 실행 확인 | **미완(범위 밖)** — 운영 `CRON_SECRET` 설정·처리 대상 확인은 Edward 승인 후 Aiden·Edward 진행 사항 |

### 작업 내용

| 파일 | 내용 |
|:--|:--|
| `src/lib/cron/verify-cron-auth.ts` (신규) | `verifyCronAuth(req): boolean` — 서버 `CRON_SECRET` 없음·빈 문자열 → 무조건 false, `Authorization: Bearer <CRON_SECRET>` 정확 일치만 true, `node:crypto` `timingSafeEqual`(길이 다르면 false) |
| `src/app/api/cron/exchange-rate-sync/route.ts` | POST 로직을 `handle(req)`로 이전, `GET`·`POST` 모두 위임(예약 실행 GET이 작업 수행), `x-vercel-cron`·`x-api-key` 검사 제거, 인증 주문 갱신, 상태 문구 GET 삭제, catch에 CRITICAL 알림 |
| `src/app/api/cron/pricing-schedule-apply/route.ts` | 동일 방식 변환 + CRITICAL 알림 |
| `src/app/api/cron/ups-tracking-poll/route.ts` | 동일 방식 변환 + CRITICAL 알림 |
| `tests/unit/ups/pricing-schedule-apply-cron.test.ts` (신규) | 7행 인증 매트릭스(PG·GET/POST 이중화) |
| `tests/unit/finance/exchange-rate-cron.test.ts` (갱신) | 인증 매트릭스 7행 + 기존 KoreaExim 파싱 5건 유지(C5를 `URL.searchParams` 값 단언으로 전환) |
| `tests/unit/ups/ups-tracking-poll-cron.test.ts` (갱신) | 인증 매트릭스 7행 + 기존 로직 2건 유지(Bearer 전환), 상태 문구 GET 테스트(TC-ISS1098)는 GET 삭제로 매트릭스 행으로 대체 |
| `docs/08_Self_Audit/Checklists/regression-items/TASK-B-444.md` (신규) | R-09 회귀 항목 등재 |

- `fetchKoreaEximRate`·`fetchKoreaEximRates`는 **수정하지 않음**(export·시그니처 유지).

### 테스트 · 자가 검증

- **값 단언 45건 PASS** (`Test Files 3 passed`, 실패 0건)
- `grep -n "toContain" <변경 테스트 3파일>` = **0건**
- **Mutation Check**: `verifyCronAuth` 일시 `return true` 변이 → **31건 FAIL**(거부 매트릭스가 실제 인증 로직을 검증함을 확인) → 원복 후 SHA-256 동일 확인, 45건 재PASS
- 로컬 절대경로·자격증명·개인 이메일 패턴 자체 점검 = **A=0 / B=0 / C=0**(확인 완료, R-21)

### 검증 결과 (R-08·점검)

- 코드 커밋: `ad62ec25a49565477679d02d0fb4c2b38d5a38e7`
- **`npm run test:regression` = `Test Files 367 passed | 1 skipped (368)` / `Tests 2857 passed | 1 expected fail | 16 skipped (2874)` — 실패 0건**
- `npm run build` 성공 (세 크론 라우트 모두 `ƒ (Dynamic)`)
- 점검: `check:lrtm` OK · `check:ds11` OK(대상 아님 — R-12 트리거에 해당 없고 Ds-11 미등재) · `check:doc-links` OK · `check:evidence` OK
- GitNexus: 재인덱싱 후 impact 분석(영향도 표는 상단) · `detect-changes` risk **critical** — 변경 심볼은 세 크론 라우트 `GET`/`POST` 핸들러와 해당 테스트로 의도 범위 내, 영향 플로우도 크론 3개 진입점뿐

### 유의사항 (검증 환경)

- 1·2회차 전체 회귀에서 실DB 통합 테스트가 **타 세션(Baker)의 vitest 동시 실행·`supabase db reset` 간섭**으로실패(2파일 5건 → 5파일 27건,실패 파일 매번 상이). 해당 통합 테스트 단독 실행 PASS, 타 세션 종료 후 재실행한 3회차에서 **전체 PASS** — 코드와 무관함을 확인.

### R-17 완료 보고 순서

코드 커밋 → task file `[작업 결과]` → `status:review` → `check-R17-DoD` → 문서 커밋 → PR(`Closes #1765`)
