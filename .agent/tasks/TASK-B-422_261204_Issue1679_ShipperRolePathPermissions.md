# TASK-B-422 | 화주 역할 4종의 경로 권한 정렬

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1679](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1679) (type:fix, priority:p1, 보안) |
| **담당 / 검증** | Worker: Mike · Auditor: Jaison · 설계 확정: JSJung (2026-12-04 23:12 KST) |
| **착수** | 2026-12-04 23:52 KST (`date` 출력 — 착수 코멘트) · 예상 PR 2026-12-05 04:30 KST |
| **브랜치** | `feature/teamb-task-b422-shipper-role-permissions` (origin/TeamB_Dev `b52de7c9b` 기준, 선행 커밋 0건) |
| **번호** | **TASK-B-422** (Jaison 배정) · 마이그레이션 번호는 B-421(`20261204235500_task_b421_item_country_origin.sql`)보다 뒤, PR 직전 Dave 파일과 재대조 |
| **상태** | `status:in-progress` |
| **R-21** | 본 file에는 **목표 상태·판정 기준·변경 파일 목록만** 기재. 점검 상세·실측 결과·재현 절차는 저장소 밖(JSJung 경유) |

## 목표 상태 (JSJung 확정 2026-12-04)

| 경로 | SHIPPER · AGENCY_SHIPPER · CORPORATE · INDIVIDUAL |
|:--|:-:|
| `/orders` `/tracking` `/voc` `/support` `/mypage` `/address-book` | 허용 |
| `/shipper` (화주 화면 전체) | 허용 |
| `/ups-rates` | 허용 |
| `/billing/invoice` `/finance` `/settlement` | 거부 |

- 이 표는 TASK-B-417(#1657)의 `/shipper` 하위 화면 범위 결정을 **대체**한다.
- 다른 역할의 권한은 바꾸지 않는다.

## 판정 기준 (1~5: #1679 원문 · 6~9: Aiden 의견 반영 추가)

1. **코드 기본값과 DB 권한 설정 양쪽**에서, DB에 권한 행이 있는 환경과 없는 환경 모두 표와 같다. (허용 행이 있는 역할은 DB 값만 쓰는 구조이므로, 행 일부만 넣어 다른 경로가 사라지지 않게 한다.)
2. 거부 경로는 **메뉴 비표시, 직접 주소 접근, 하위 화면의 서버 액션**까지 거부한다.
3. 허용 경로는 네 역할 모두 **실제 화면·액션이 동작**한다. 소속 조직이 없는 계정은 빈 목록이 정상이며 오류가 나지 않는다. 본인 범위 밖 데이터는 보이지 않는다.
4. `/ups-rates`용 새 화면은 만들지 않는다.
5. 역할 상수(`SHIPPER_FAMILY_ROLES`)와 정산 소유 판정은 바꾸지 않는다.
6. 권한 설정 화면의 경로 목록이 **목표표의 경로 집합을 모두 포함**한다.
7. 마이그레이션은 **멱등**이고, 권한 행이 있는 환경과 없는 환경 모두에서 표와 같으며(행 없는 환경에 일부 행만 만들지 않음), **롤백 SQL을 첨부**한다. 운영 적용은 Edward 승인 후이다.
8. 거부 대상 서버 액션 점검 목록에 액션별 **검사 방식**(경로 권한 호출·역할 고정·검사 없음)을 구분한다. 점검 결과는 공개하지 않는다.
9. **소속 조직이 없는 계정**이 `/shipper` 하위 화면·액션을 호출해도 다른 조직 데이터가 보이지 않음을 값으로 단언한다.

## 설계 확정 (Q1~Q4, JSJung 2026-12-04 23:12 KST)

| # | 확정 |
|:-:|:--|
| Q1 | 직접 주소 접근은 **입구(프록시)에서도 역할 기준으로 거부**. 화면·서버 액션 검사는 별도로 갖춘다 |
| Q2 | 새 화면을 만들지 않고 **실제 존재하는 화면 기준**으로 적용 |
| Q3 | B-417의 범위 단언 테스트를 이 Issue의 목표표에 맞게 갱신하는 것을 승인 |
| Q4 | 거부 경로는 화주 4역할에 대해 **어느 계층에서도 거부**, 다른 역할의 동작은 바꾸지 않는다 |

## 변경 파일 목록 (착수 시 확정)

| 계층 | 파일 |
|:--|:--|
| 입구(프록시) | `src/lib/auth/proxy.ts` — 화주 4역할 역할 기반 거부 분기 (Q1) |
| 코드 기본값 | `src/lib/auth/rbac.ts` — `STATIC_PERMISSIONS` 화주 4역할 집합을 목표표로 정렬 · `ALL_RESOURCE_PATHS` 카탈로그(판정 기준 6) |
| 화면 가드 | 거부 경로 하위 페이지 공통 역할 게이트 (`src/components/finance/statements/page-helpers.ts` 패턴 재사용 검토) |
| 서버 액션 | `src/app/actions/finance/*` 등 거부 대상 액션의 검사 방식 구분·보강 (판정 기준 8) |
| 사이드바 | `src/components/layout/NaviSidebar.tsx` — 확인만 (allowedPaths 자동 필터 구조) |
| DB | `supabase/migrations/2026…_task_b422_….sql` — 멱등 upsert + 롤백 SQL 첨부 (판정 기준 7) |
| 테스트 | 신규 값 단언 테스트(4역할 × 표 · DB 행 유무 2환경 · 소속 없음 계정 · 프록시·화면·액션 3계층) + 기존 테스트 갱신(Q3) |

## DoD

- [ ] 4개 역할 × 표의 경로를 **실제 호출**로 확인(허용·거부 양쪽), 값 단언 회귀 테스트, 수정 전 코드에서 실패 확인(출력은 비공개, 보고는 건수만)
- [ ] `npm run build` · `npm run test:regression` · `npm run check:lrtm` · `gh pr checks`, Ds-11·권한 문서(R-12)
- [ ] PR 전 R-21 branch 점검, 게시 전 text 점검: `A=0 / B=N(확인 완료)`
- [ ] 코드 커밋 → task file(TBD 금지) → `check-R17-DoD` → 문서 커밋 → PR(base `TeamB_Dev`, `Refs #1679`) → `status:review`

## [작업 결과]

- **완료 시각**: 2026-12-05 00:4x KST (`date`는 PR 코멘트에 기재) · 예상 PR 04:30 대비 조기
- **커밋**: `389d80453`(5계층 구현 + 마이그레이션 + 신규 테스트) · `41b6132aa`(거부 가드를 `validateUserAction` 옵션으로 통합 — 부분 mock 호환)
- **설계 확정 반영**: Q1 입구 역할 거부 · Q2 실재 화면 기준(새 화면 0) · Q3 B-417 단언 갱신 · Q4 3계층 거부 + 다른 역할 불변 · 판정 기준 6~9 반영

### 변경 요약

| 대상 | 변경 |
|:--|:--|
| `src/lib/auth/rbac.ts` | `SHIPPER_PATH_TARGET_ROLES`(4역할)·`DENIED_PATH_PREFIXES`·`isDeniedShipperPath`·`isShipperPathTargetRole` 신설 (`SHIPPER_FAMILY_ROLES`·정산 소유 판정 **불변**) · `STATIC_PERMISSIONS` CORPORATE·INDIVIDUAL 목표 집합화 · `ALL_RESOURCE_PATHS`에 목표표 경로 4종 추가(판정 기준 6) |
| `src/lib/auth/proxy.ts` (Q1) | 화주 4역할이 거부 경로 요청 시 허용 루트로 리다이렉트 (레거시 세션은 DB fallback 역할 사용) — org_type 화이트리스트는 다른 역할 불변 |
| `src/lib/auth/guards.ts` | `denyShipperTargetRoute`(화면 계층) + `validateUserAction({ denyShipperTargetRoles })`(액션 계층) |
| 화면 5곳 | 게이트 없던 거부 경로 페이지(`finance`·`documents`·`order-revenue-cost`·`settlement`) + `daily-billing`(기존 allowlist가 화주 역할 포함 — 충돌 해소)에 화면 가드 |
| 액션 5파일 19진입점 | `settlement`(9)·`daily-billing`(3)·`order-revenue-cost`(3)·`invoice`(3)·`invoice-files`(1)에 거부 옵션 — 허용 화면 액션·정산 소유 판정·`billing-statements`(허용 `/shipper/statements`와 공용)은 불변 |
| `page-helpers.ts` | `STATEMENT_ROUTES.shipper.roles`에 INDIVIDUAL 추가(목표표 `/shipper` 전체 허용, Q3) |
| `supabase/migrations/20261205000100_task_b422_….sql` | 행 있는 역할만 허용 집합 8경로 upsert + 집합 밖 허용 행 전량 거부 정정 · 행 없는 환경 변경 없음(일부 행 생성 금지) · 롤백 SQL 첨부 · B-421(`20261204235500`)보다 뒤 번호 |

### 테스트 (값 단언 · 소스 문자열 검사 0건)

- **신규** `tests/unit/auth/task-b422-shipper-role-path-permissions.test.ts` **32건 PASS**
  - A 코드 기본값(행 없는 환경) 4역할 × 허용10/거부5 + 집합 정확 일치 · B DB(행 있는 환경) 모사 양쪽 + 집합 밖 거부 · C 프록시 4역할 거부/허용/다른역할 불변 · D 화면 가드 + 허용·거부 영역 구분 · E 액션 가드(옵션) + 옵션 없는 기존 호출 통과 · F 카탈로그(판정 기준 6) · G 소속 없는 계정 필터+빈 결과(판정 기준 9)
  - **수정 전 FAIL 증적(src 일괄 revert)**: `Tests 17 failed | 15 passed (32)` → 복원 후 `32 passed (32)`
- **갱신 2건**: `task-b417-corporate-statement-permissions`(Q3 — 목표 집합 기준으로 단언 교체), `r10-daily-billing-role-screenshots`(SHIPPER 케이스 → 거부 리다이렉트, e2e 수동)

### 검증

- `npm run build` 성공 (구현 후 재실행 포함)
- `npm run test:regression`: `Test Files 2 failed | 340 passed | 1 skipped (343)` / **`Tests 2607 passed | 1 expected fail | 63 skipped (2671)` — 단언 실패 0건**
  - 실패 2파일 = `task-b360-billing-statements`·`task-b360-excel-export` **hook timeout 10s (기존 환경 유형)** — TASK-B-419 작업 결과에 기재된 동일 파일·동일 유형이고, 개별 실행 시 포함 전체 통합 테스트는 PASS
  - (참고) 최초 회귀 실행은 가드 신규 export가 부분 mock을 깨뜨려 finance 테스트 다수 실패 → 옵션 통합 후 재실행에서 해소
- `npm run check:lrtm` OK (regression-items 등재) · `check:ds11` OK · `check:doc-links` OK · `check:evidence` 증적 0건
- `npm run check:audit`은 npm 취약점 점검 — 신규 4건이 **기존 상태**로 보고됨(이 Task 범위 밖)

### 검토 보완 (Jaison PR #1681 검토 — 1·3번 먼저 진행)

- **1. 롤백 SQL 개선**: `zen_role_permissions_b422_snapshot` 테이블에 **4역할의 적용 전 전체 행**을 보관(스냅샷이 비어 있을 때만 — 재실행 시 원본 덮어쓰기 없음)하고, 롤백을 "4역할 삭제 → 스냅샷 재삽입 → 스냅샷 테이블 삭제"로 교체. 주석의 "만든/정정한 행만 되돌림" 설명도 "적용 전 상태로 정확히 복원"으로 수정.
  - **트랜잭션 검증(로컬 DB, Jaison 방식 — `BEGIN` … `ROLLBACK`)**: PRE `CORPORATE 9/9 allowed · INDIVIDUAL 5/5 allowed`(SHIPPER·AGENCY_SHIPPER는 0행 = 행 없는 환경) → 마이그레이션 **2회 실행** 후 `CORPORATE total 12 · allowed 8 · out_of_goal 0`, `INDIVIDUAL total 8 · allowed 8 · out_of_goal 0`(2회 실행 결과 동일) → 롤백 SQL 적용 후 **`pre_minus_post 0건` / `post_minus_pre 0건`**, POST_ROLLBACK = PRE(9/9·5/5) → `ROLLBACK`으로 DB 원상태(스냅샷 테이블 잔존 없음 확인)
- **3. 문서 정합**: 회귀 항목 파일의 없는 이름 `validateDeniedShipperRouteAction` → `validateUserAction({ denyShipperTargetRoles: true })`로 정정 (전체 저장소 검색 0건)
- **라벨**: #1679 `status:ready` 제거 완료

### 허용 화면 호출 재대조 (Jaison 2번 — 수정 없이 결과만 보고, JSJung 결정 대기)

| 구분 | 액션 | 호출 화면 |
|:--|:--|:--|
| 거부 화면 호출(정상) | `getSettlementOverview`·`getWeeklyRevenueChart`·`finalizeInvoice`·`updatePaymentStatus`·`getInvoicePdfHistory`·`getTaxInvoiceHistory`·daily-billing 3종·order-revenue-cost 3종·`getOrderDocumentData` | `/settlement`·`/finance`·`/finance/daily-billing`·`/finance/order-revenue-cost`·`/finance/documents` |
| 플랫폼 전용(4역할 미호출) | `getSubAgencyProfitSummary` | `/admin/sub-agency-profit` |
| **허용 화면 호출 — 충돌(수정 보류)** | `generateInvoicePdf`(Jaison 지시 보류), **`calculateSettlementAction`·`addManualOrderCost`**(`OrderFinanceSummary`), **`generateInvoicesForOrder`**(+`rejectInvoice` 간접 — `operations/orders.ts` RELEASED 오더 상태변경) | **`/orders/[orderId]`(허용)** · 오더 상태변경 액션(허용 화면) |

- 충돌 3종(`calculateSettlementAction`·`addManualOrderCost`·`generateInvoicesForOrder`(+`rejectInvoice`))은 **JSJung 목표 동작 확정 전 수정하지 않는다**(지시 준수).

### 발견 이슈·미처리 (보고)

1. **로컬 `db reset` 불필요로 확정(Jaison 회신)**: 판정 기준 1의 "행 있는 환경" 실DB 검증은 트랜잭션 내 마이그레이션→롤백→`ROLLBACK` 방식으로 완료(위 1번 항목 참조). 운영 적용은 Edward 승인 후(R-14).
2. `agent-worktree-init.sh`가 워크트리 안에서 실행되면 경로가 한 겹 중첩된 빈 워크트리를 생성 (착수 코멘트에 보고, 삭제하지 않음)
3. R-21 `text` 점검은 Jaison 경유로 `A=0 / B=6` 확인됨(2026-12-05 검토 코멘트) — B 항목은 문맥을 직접 읽어 현재 상태 서술 여부 재확인 필요
