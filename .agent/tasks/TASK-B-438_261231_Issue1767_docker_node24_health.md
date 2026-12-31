# TASK-B-438 — AWS 컨테이너 배포 선행 정비 (Issue #1767)

> **문서번호:** TASK-B-438 | **작성일:** 2026-12-31 | **담당:** Baker (Team B) | **발령:** JSJung/Jaison
> **관련:** p2 · EPIC TASK-B-436 · IS #995

## 목표

| # | 대상 | 목표 상태 |
|:-:|:--|:--|
| 1 | `Dockerfile` | 3개 스테이지 모두 `node:24-alpine` (앱 `package.json` engines `24.x`·CI와 동일) |
| 2 | `Dockerfile` | 빌드 인자 `NEXT_PUBLIC_SITE_URL` 추가(빌드 시 값 주입) |
| 4 | `Dockerfile` | runner 단계 `ENV PORT=3000` 바로 아래 `ENV HOSTNAME=0.0.0.0` |
| 3 | `GET /api/health` | 로그인 없이 200 + `{"status":"ok}"` 단일 본문, 캐시 안 함, 환경·버전·DB 정보 미포함 |

## 판정 기준 (Issue #1767)

1. 로컬 이미지 빌드 성공 + 컨테이너 기동 후 호스트 매핑 포트로 `/api/health` 200 확인(`HOSTNAME` 반영 이미지)
2. `/api/health`는 세션 확인·요청 제한을 거치지 않음 — **미들웨어 matcher에서 경로 제외** 방식, 다른 `/api/*` 동작 불변
3. `npm run test:regression` 전체 PASS + `/api/health` **값 단언** 테스트(본문 정확히 `{"status":"ok"}`)

## 영향도 (R-20)

GitNexus CLI(`impact`/`context`) 실행 결과 + 텍스트 재검증(인덱스 57커밋 뒤처짐 경고로 인덱스 결과 단독 신뢰 금지):

| 대상 | GitNexus | 텍스트 재검증 | 판단 |
|:--|:--|:--|:--|
| `middleware` (`src/middleware.ts`) | upstream 0건, risk UNKNOWN | Next.js 엔트리(프레임워크 호출). `authGuard`·`globalRateLimiter`·`updateSession`·`handleI18nRouting` 호출 | matcher 제외는 `/api/health` 요청에만 적용, 나머지 경로 분기 동일 |
| `authGuard` (`src/lib/auth/proxy.ts`) | upstream 1건(`src/middleware.ts:117`), affected_module Logging 1건 | 호출처 `src/middleware.ts` 1곳 + 단위 테스트 2파일(`task-b422-*`·`maintenance-route`) | 수정 없음(미들웨어 진입 자체를 건너뜀) |
| `globalRateLimiter` (`src/lib/security/rate-limit.ts`) | — | `src/middleware.ts:51` 1곳, 로직 변경 없음 | `/api/health` 외 경로 제한 동작 불변 |

**Ds-11 확인**: 신규 서버 액션·RPC 없음(GET Route Handler 추가) → API 명세 변경 대상 아님.

## 변경 파일 (계획)

| 파일 | 내용 |
|:--|:--|
| `Dockerfile` | Node 24 통일 · `ARG/ENV NEXT_PUBLIC_SITE_URL` · `ENV HOSTNAME=0.0.0.0` |
| `src/middleware.ts` | `config.matcher` 제3 패턴 negative lookahead에 `api/health(?:/\|$)` 제외 추가(Next.js 정적 리터럴 요구 유지) |
| `src/app/api/health/route.ts` | `GET` → `NextResponse.json({ status: 'ok' }, { headers: { 'Cache-Control': 'no-store' } })` |
| `tests/unit/...` | `/api/health` 값 단언 + matcher 제외 검증 테스트 |
| `docs/08_Self_Audit/Checklists/regression-items/TASK-B-438.md` | R-09 회귀 항목 등재 |

## 범위 밖

- 요청 제한 로직 자체 변경(TASK-B-439), 예약 작업 인증(#1765) — 건드리지 않음
- 라이브 UI 검증은 병합 후 JSJung 수행

## [착수 기록]

- `status:open` → `status:in-progress` (2026-12-31)
- 워크트리 초기화 및 브랜치 `feature/teamb-438-docker-health-baker` 생성
- R-08-2 로컬 DB 최신화 확인: `node_modules/.bin`을 PATH에 추가해 `check-db-freshness.sh --fix` 실행 → **pending 마이그레이션 0건(최신)** 확인 후 회귀 테스트 실행

## [작업 결과]

- **코드 커밋**: `ec595ee6` — `[Baker] feat: TASK-B-438 AWS 컨테이너 배포 선행 — Dockerfile Node 24 통일·빌드 인자·HOSTNAME·/api/health`
- **변경 파일(5)**: `Dockerfile`, `src/middleware.ts`, `src/app/api/health/route.ts`, `tests/unit/health/health-route.test.ts`, `docs/08_Self_Audit/Checklists/regression-items/TASK-B-438_Issue1767_docker_node24_health.md`

| # | 목표 상태 | 해소 여부 | 검증 근거 |
|:-:|:--|:--:|:--|
| 1 | Dockerfile 3스테이지 `node:24-alpine` | 해소됨 | 로컬 이미지 빌드 성공(3스테이지 모두Node 24 기준) |
| 2 | `NEXT_PUBLIC_SITE_URL` 빌드 인자 | 해소됨 | `ARG`+`ENV` 추가, 이미지 빌드 시 값 주입 성공 |
| 4 | runner `ENV HOSTNAME=0.0.0.0` | 해소됨 | 컨테이너 `printenv HOSTNAME` = `0.0.0.0`, 호스트 매핑 포트로 접속 성공 |
| 3 | `GET /api/health` 200 `{"status":"ok"}`·캐시 안 함 | 해소됨 | 컨테이너 호출 `HTTP/1.1 200 OK` · 본문 `{"status":"ok"}` · `cache-control: no-store` · `x-request-id` 부재(matcher 미경유) |

### 판정 기준 증거

1. **이미지·컨테이너**: `docker build` 성공 → 컨테이너 기동 후 호스트 매핑 포트로 `GET /api/health` → **`200` / `{"status":"ok"}`**, `HOSTNAME=0.0.0.0` 확인.
2. **미들웨어 제외**: `src/middleware.ts`의 `config.matcher` 제3 패턴 negative lookahead에 `api/health(?:/|$)` 추가(Next.js 정적 리터럴 요구 유지). 실제 `config.matcher`를 Next.js `tryToParsePath`로 컴파일해 값 단언 — `/api/health`·`/api/health/` **미적용**, `/`·`/ko/orders`·`/api/orders`·`/api/hs-lookup`·`/api/healthcheck` **적용 유지**. `authGuard`·`globalRateLimiter` 로직 무변경.
3. **테스트**: `tests/unit/health/health-route.test.ts` 4건 값 단언(본문 정확 일치·키 1개·캐시/쿠키 부재·matcher 경로 판정) **4/4 PASS**. R-08 전체 회귀 **367 passed | 1 skipped (368 파일), 2828 passed | 1 expected fail | 16 skipped (2845 테스트)** — CI 동일 조건(`supabase db reset --yes`, 로컬 전용 시드 미적용)에서 확인. `npm run check:lrtm`·`check:ds11`·`check:doc-links` 모두 허용 목록 밖 신규 위반 0건.

### 참고(로컬 검증 환경)

- CI 동일 조건에서는 전체 PASS. `scripts/seed-local.ts`를 추가로 적용한 로컬 DB에서는 기존 통합 테스트 일부가 데모 픽스처와 충돌해 실패했으므로, 회귀 검증은 CI와 동일한 fresh DB(`supabase db reset --yes`) 기준으로 확정했다.
- GitNexus 인덱스는 타 워크트리 기준으로 뒤처져 있어 `impact`/`detect-changes` 결과를 단독 신뢰하지 않고 텍스트 재검증으로 영향 범위를 확정했다(상단 영향도 표 참조).

### DoD 자가 점검

- [x] 목표 상태 4건 모두 해소 + 판정 기준 3건 충족
- [x] 값 단언 테스트 신규 추가 및 R-09 회귀 항목 등재
- [x] `npm run test:regression` 전체 PASS (증거 수치 기재)
- [x] R-21 공개 저장소 기재 기준 준수(자격 증명·실식별자·로컬 절대경로 미기재)
- [x] 범위 밖(TASK-B-439 요청 제한, #1765 예약 작업 인증) 미수정

## [발견 이슈]

없음
