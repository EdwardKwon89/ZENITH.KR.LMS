# [TASK-B-422] 화주 역할 4종의 경로 권한 정렬 (Issue #1679)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-422 / [#1679](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1679) |
| **팀 / 작성일** | Team B (Mike) / 2026-12-05 |
| **대상 모듈 (231 연동)** | `src/lib/auth/rbac.ts`(기본값·카탈로그) · `src/lib/auth/proxy.ts`(입구 역할 거부) · `src/lib/auth/guards.ts`(화면·액션 가드) · 거부 경로 하위 페이지 5 · `src/app/actions/finance/*` 5 · `src/components/finance/statements/page-helpers.ts` · `supabase/migrations/20261205000100_task_b422_*.sql` |
| **검증 차원 (231 D1~D9)** | D1 (값 단위·3계층) · D6 (회귀) · D8 (권한) |
| **범위 밖** | 다른 역할의 권한 · `SHIPPER_FAMILY_ROLES`·정산 소유 판정 · 신규 화면 · 운영 DB 적용(Edward 승인) |

**2026-12-05, Mike** — 화주 4역할(SHIPPER·AGENCY_SHIPPER·CORPORATE·INDIVIDUAL)의 목표표 경로 집합을 코드 기본값·DB 마이그레이션·프록시(입구)·화면 가드·서버 액션 5곳에 동일하게 적용했다. 거부 경로(`/billing/invoice`·`/finance`·`/settlement`)는 프록시 역할 분기(Q1)로 직접 주소 접근을 막고, 화면 계층 `denyShipperTargetRoute`와 거부 경로 액션 전용 `validateUserAction({ denyShipperTargetRoles: true })` 옵션으로 이중 방어한다. 오더 상세의 청구서 PDF(판정 기준 10 — JSJung 2026-12-05 변경 확정)는 **버튼을 4역할에게 표시하지 않고 액션도 같은 방식으로 거부**하며, 버튼 외 표시는 바꾸지 않는다. 스냅샷 테이블은 RLS·권한 회수로 접근을 통제한다. 다른 역할의 동작은 기존 화이트리스트·역할 상수를 그대로 둔다.

| ID | 테스트 항목 | 기대 결과 | 파일 경로 | 실행 구분 |
|:--|:--|:--|:--|:--:|
| TC-B422-A | 4역할 × 목표표 — 코드 기본값(행 없는 환경) | 허용 10종 true · 거부 5종 false · 집합 정확 일치 | `tests/unit/auth/task-b422-shipper-role-path-permissions.test.ts` | CI (vitest) |
| TC-B422-B | 4역할 × 목표표 — DB(행 있는 환경) 모사 | 허용/거부 양쪽 동일 + 집합 밖 경로 거부 | 동일 파일 | CI (vitest) |
| TC-B422-C | 프록시 직접 주소 접근 (Q1) | 거부 경로 4건 리다이렉트 · 허용 경로 통과 · 다른 역할 불변 | 동일 파일 | CI (vitest) |
| TC-B422-D | 화면 계층 가드 (Q4) | 4역할 리다이렉트 · 다른 역할 통과 · 허용/거부 영역 가드 구분 | 동일 파일 | CI (vitest) |
| TC-B422-E | 서버 액션 계층 가드 (Q4) | 4역할 권한 오류 · 다른 역할 통과 | 동일 파일 | CI (vitest) |
| TC-B422-F | 권한 설정 화면 경로 카탈로그 (판정 기준 6) | 목표표 11경로 전부 등재 | 동일 파일 | CI (vitest) |
| TC-B422-G | 소속 없는 계정 데이터 격리 (판정 기준 9) | 본인 조직 필터 적용 + 빈 결과 | 동일 파일 | CI (vitest) |
| TC-B422-PDF | 청구서 PDF 액션 거부 (판정 기준 10) | 4역할 호출 시 권한 오류(거부 옵션) · 다른 역할 기존 동작 통과 | `tests/unit/finance/task-b422-pdf-action-denied.test.tsx` | CI (vitest) |
| TC-B422-PDF-BTN | 청구서 PDF 버튼 표시 여부 (판정 기준 10, 렌더) | 4역할 버튼 미표시 + 인보이스 번호 등 버튼 외 표시 유지 · 다른 역할 버튼 표시 | `tests/unit/finance/task-b422-pdf-button-visibility.test.tsx` | CI (vitest) |
| TC-B422-RLS | 스냅샷 테이블 접근 통제 (재검토 1) | RLS 활성 · anon/authenticated 권한 0 · 정책 0 · 롤백 후 잔존 없음 | `tests/integration/task-b422-snapshot-rls.test.ts` | CI (vitest) |
| TC-417-1 (갱신) | B-417 범위 단언 → 목표표 기준 (Q3 승인) | 허용 집합 포함 · 거부 3경로 부재 | `tests/unit/auth/task-b417-corporate-statement-permissions.test.ts` | CI (vitest) |
| R-10 (갱신) | `/finance/daily-billing` 화주 역할 | 거부(리다이렉트)로 전환 | `tests/e2e/r10-daily-billing-role-screenshots.spec.ts` | CI 미실행 (수동 E2E) |

**회귀**: `npm run test:regression` 결과와 `npm run check:lrtm` 결과는 PR 본문·task file에 원문으로 기재합니다.
