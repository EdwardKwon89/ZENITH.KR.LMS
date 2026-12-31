# 회귀 항목 — TASK-B-438 (Issue #1767) AWS 컨테이너 배포 선행 정비

> 등록일: 2026-12-31 · 담당: Baker · 근거: R-09/LRTM · p2

## 대상 모듈

- `Dockerfile` — 3개 스테이지 Node 24 · `NEXT_PUBLIC_SITE_URL` 빌드 인자 · `HOSTNAME=0.0.0.0`
- `src/app/api/health/route.ts` — `GET /api/health` (200 · `{"status":"ok"}` · `Cache-Control: no-store`)
- `src/middleware.ts` — `config.matcher`에서 `/api/health` 제외(정적 리터럴 유지)

## 회귀 케이스

| ID | 구분 | 검증 내용 | 테스트 파일 | 실행 |
|:--|:--|:--|:--|:--|
| TC-B438-HEALTH-1 | 신규 | 인증 없이 200 + 응답 본문 정확히 `{"status":"ok"}`(키 1개) | `tests/unit/health/health-route.test.ts` | CI (vitest) |
| TC-B438-HEALTH-2 | 신규 | 환경·버전·DB 정보 부재, `Cache-Control: no-store`, `Set-Cookie` 부재 | 동상 | CI |
| TC-B438-MATCHER-1 | 신규 | 실제 matcher 컴파일 결과 `/api/health`·`/api/health/` 미적용(세션·요청 제한 미경유) | 동상 | CI |
| TC-B438-MATCHER-2 | 신규 | `/`·`/ko/orders`·`/api/orders`·`/api/hs-lookup`·`/api/healthcheck` 적용 유지 | 동상 | CI |
| 무회귀 | 기존 계약 | authGuard·globalRateLimiter 로직 미변경, 기존 인증/제한 테스트 전체 PASS | 기존 회귀 스위트 | CI |
