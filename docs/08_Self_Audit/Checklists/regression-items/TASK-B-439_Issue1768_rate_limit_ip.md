# 회귀 항목 — TASK-B-439 (Issue #1768) 로드밸런서 뒤 요청 제한 IP 판정

> 등록일: 2026-12-31 · 담당: Dave · 근거: R-09/LRTM · p2

## 대상 모듈

- `src/lib/security/client-ip.ts` — 공통 클라이언트 IP 판정 함수(신규)
- `src/middleware.ts` — 요청 제한 키를 공통 판정 결과로 교체, 제한기 예외 시 허용+오류 로그
- `src/app/[locale]/(auth)/login/actions.ts` — 로그인·가입 요청 제한 IP 판정을 공통 함수로 교체

## 회귀 케이스

| ID | 구분 | 검증 내용(값 단언) | 테스트 파일 | 실행 |
|:--|:--|:--|:--|:--|
| TC-B439-IP-1 | 신규 | XFF 맨 오른쪽 값만 사용, 앞쪽 위조 값 무시, `x-real-ip` 미사용 | `tests/unit/security/client-ip.test.ts` | CI (vitest) |
| TC-B439-IP-2 | 신규 | 누락·형식 오류·끝 쉼표·빈 항목에서 공유 고정 키, IPv4/IPv6·선택적 포트 표기 처리 | 동상 | CI |
| TC-B439-IP-3 | 신규 | 대소문자가 섞인 IPv6를 소문자로 정규화 | 동상 | CI |
| TC-B439-MW-1 | 신규 | 미들웨어 요청 제한 키가 공통 판정 결과, 429 응답 상태·`Retry-After`·메시지 계약 유지 | `tests/unit/security/middleware-rate-limit.test.ts` | CI |
| TC-B439-MW-2 | 신규 | 헤더 없는 로컬 요청과 `x-real-ip`만 있는 요청은 공유 고정 키로 제한 | 동상 | CI |
| TC-B439-MW-3 | 신규 | 제한기 예외 시 요청 허용 + `logger.error` 호출 | 동상 | CI |
| TC-B439-STORE-1 | 신규 | 태스크 1개 조건: 100번째 허용·101번째 거부·키 분리·60초 윈도 회복 | `tests/unit/security/rate-limit.test.ts` | CI |
| TC-B439-LOGIN-1 | 신규 | 로그인 제한 키·차단 경고가 XFF 맨 오른쪽 값 사용 | `tests/unit/auth/task-b356-login-locale.test.ts` | CI |
| TC-B439-LOGIN-2 | 신규 | 가입 제한 키·차단 경고가 `x-real-ip` 무시, 누락 시 공유 고정 키 사용 | 동상 | CI |
| 무회귀 | 기존 계약 | 기존 로그인·가입·인증·요청 제한 테스트 전체 PASS, `npm run test:regression` PASS | 기존 회귀 스위트 | CI |
