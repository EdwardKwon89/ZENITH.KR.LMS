# [TASK-B-417] 화주 청구서 화면에 CORPORATE 역할 이용 허용 (Issue #1657)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-417 / [#1657](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1657) |
| **팀 / 작성일** | Team B (Mike) / 2026-12-03 |
| **대상 모듈 (231 연동)** | `src/components/finance/statements/page-helpers.ts`(`STATEMENT_ROUTES`·`guardStatementRoute`), `src/lib/auth/rbac.ts`(`STATIC_PERMISSIONS[CORPORATE]`), `supabase/migrations/20261203202219_task_b417_corporate_statement_permission.sql` |
| **설계 근거** | Aiden 권장안 A 확정(2026-12-03) — `/shipper/statements` 경로만 부여 · 목표 5(다른 /shipper 화면 역할 불변)·6(코드·DB 양쪽 일치) |
| **검증 차원 (231 D1~D9)** | D1, D3, D8 |
| **범위** | 코드 기본값 2파일 + 조건부 마이그레이션 1건 + 테스트. 서버 액션·RLS·미들웨어·Excel·사이드바 **변경 없음**(설계 §3 판정) |

**2026-12-03, Mike** — CORPORATE가 화주 청구서 **목록·상세·Excel만** 새로 이용한다(조회 전용, 생성·발행·취소·입금확인 거부). `permission`을 광역 `/shipper`가 아닌 **경로 한정**으로 바꾸고 `roles`에 CORPORATE를 추가하며, `STATIC_PERMISSIONS[CORPORATE]`에도 같은 경로를 추가한다(목표 5·6). 마이그레이션은 **허용 행이 있는 환경에서만** 이 경로 1행을 추가하는 조건부 블록(`ON CONFLICT DO UPDATE SET is_allowed=true`, 이 경로 1행만).

| ID | 검증 내용 | 기대 결과 | 테스트 위치 |
| :-- | :-- | :-- | :-- |
| TC-417-1 | 코드 기본값 | `STATEMENT_ROUTES.shipper.roles`에 CORPORATE 포함 · `permission === '/shipper/statements'` · `STATIC_PERMISSIONS[CORPORATE]`에 `/shipper/statements`만 있고 다른 `/shipper` 경로 **전수 단언** · DB 경로 계약 모사로 ups-rates/invoices 거부 | `tests/unit/auth/task-b417-corporate-statement-permissions.test.ts` |
| TC-417-2 | 페이지 가드 | CORPORATE 프로필로 `guardStatementRoute('shipper')`가 redirect **미호출** / 비대상 역할은 `/dashboard` redirect | 동일 |
| TC-417-3 | 변형 차단 | `createBillingStatement`·`cancelBillingStatement`·`issueBillingStatement`·`confirmStatementPayment`가 CORPORATE에서 **`permission_denied`** (ISSUER_ROLES에 CORPORATE 없음 단언 포함) | `tests/unit/finance/task-b417-corporate-mutation-denied.test.ts` |
| TC-417-4 | DB 마이그레이션 | `supabase db reset` 처음부터 적용 + 재적용 무변화 (실측 결과는 task file `[작업 결과]`) | 로컬 Supabase 실측 |
| TC-417-4b | 통합(RLS, 실DB) | 자기 조직 ISSUED·CLOSED 포함 / DRAFT·타 조직 비노출 / 타 상세는 기존 화주 화면과 동일 응답 형태(비노출) / 자기 상세 정상 | `tests/integration/task-b417-corporate-statements.test.ts` (5건) |
| TC-417-1b | 카탈로그 등재(Aiden R-01 필수 2) | 실제 `ALL_RESOURCE_PATHS` import로 `/shipper/statements` + 라벨 포함 단언 — **되돌리기 실실행**: 1줄 제거 `1 failed` → 원복 `7 passed` | `tests/unit/auth/task-b417-corporate-statement-permissions.test.ts` |
| TC-417-5 | 회귀 | `npm run test:regression` 전체 (R-08) — 결과는 PR 본문에 원문 | 전체 |

**가드 비활성 확인(되돌리기 3종 — 실실행 검증, FAIL→원복 PASS)**:
1. `STATEMENT_ROUTES.shipper.roles`에서 CORPORATE 제거 → TC-417-1·2 **FAIL** (2 failed) → 원복 **7 passed**.
2. `permission`을 `/shipper`로 되돌리면 → TC-417-1(경로 한정)·2 **FAIL** (2 failed) → 원복 **7 passed**.
3. DB 행 경로 모사를 `/shipper`로 바꾸면 → TC-417-1(ups-rates/invoices 거부) **FAIL** (1 failed) → 원복 **7 passed**.

**회귀**: `npm run test:regression` 결과는 PR 본문에 원문으로 기재합니다.
