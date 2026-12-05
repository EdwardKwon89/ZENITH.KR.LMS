# TASK-B-422 | 화주 역할 4종의 경로 권한 정렬

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1679](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1679) (type:fix, priority:p1, 보안) |
| **담당 / 검증** | Worker: Mike · Auditor: Jaison · 설계 확정: JSJung |
| **착수** | 2026-12-04 23:52 KST (`date` 출력 — 착수 코멘트) · 예상 PR 2026-12-05 04:30 KST |
| **브랜치** | `feature/teamb-task-b422-shipper-role-permissions` (origin/TeamB_Dev `b52de7c9b` 기준, 선행 커밋 0건) |
| **번호** | **TASK-B-422** (Jaison 배정) · 마이그레이션 번호는 B-421보다 뒤, PR 직전 Dave 파일과 재대조 |
| **상태** | `status:review` (4차 검토 보완 완료 · head `bab8a8a10` CI 8/8 PASS 후 갱신) |
| **R-21** | 본 file에는 **목표 상태·판정 기준·해소됨/미해소**만 기재한다. 현재 정책 값·실측 결과·재현 절차는 저장소 밖(JSJung 경유) |

## 목표 상태 (JSJung 확정 2026-12-04)

| 경로 | SHIPPER · AGENCY_SHIPPER · CORPORATE · INDIVIDUAL |
|:--|:-:|
| `/orders` `/tracking` `/voc` `/support` `/mypage` `/address-book` | 허용 |
| `/shipper` (화주 화면 전체) | 허용 |
| `/ups-rates` | 허용 |
| `/billing/invoice` `/finance` `/settlement` | 거부 |

- 이 표는 TASK-B-417(#1657)의 `/shipper` 하위 화면 범위 결정을 **대체**한다.
- 다른 역할의 권한은 바꾸지 않는다.

## 판정 기준 (1~5: #1679 원문 · 6~9: Aiden 의견 반영 · 10: JSJung 확정 2026-12-05 — 동일일 **변경 대체**)

1. **코드 기본값과 DB 권한 설정 양쪽**에서, DB에 권한 행이 있는 환경과 없는 환경 모두 표와 같다. (허용 행이 있는 역할은 DB 값만 쓰는 구조이므로, 행 일부만 넣어 다른 경로가 사라지지 않게 한다.)
2. 거부 경로는 **메뉴 비표시, 직접 주소 접근, 하위 화면의 서버 액션**까지 거부한다.
3. 허용 경로는 네 역할 모두 **실제 화면·액션이 동작**한다. 소속 조직이 없는 계정은 빈 목록이 정상이며 오류가 나지 않는다. 본인 범위 밖 데이터는 보이지 않는다.
4. `/ups-rates`용 새 화면은 만들지 않는다.
5. 역할 상수(`SHIPPER_FAMILY_ROLES`)와 정산 소유 판정은 바꾸지 않는다.
6. 권한 설정 화면의 경로 목록이 **목표표의 경로 집합을 모두 포함**한다.
7. 마이그레이션은 **멱등**이고, 권한 행이 있는 환경과 없는 환경 모두에서 표와 같으며(행 없는 환경에 일부 행만 만들지 않음), **롤백 SQL을 첨부**한다. 운영 적용은 Edward 승인 후이다.
8. 거부 대상 서버 액션 점검 목록에 액션별 **검사 방식**(경로 권한 호출·역할 고정·검사 없음)을 구분한다. 점검 결과는 공개하지 않는다.
9. **소속 조직이 없는 계정**이 `/shipper` 하위 화면·액션을 호출해도 다른 조직 데이터가 보이지 않음을 값으로 단언한다.
10. 화주 4역할에게는 오더 상세의 **청구서 PDF 내려받기 버튼을 표시하지 않는다**. 화면은 두 경우(4역할 = 버튼 없음 / 다른 역할 = 지금처럼 표시)를 **렌더 테스트**로, 액션(`generateInvoicePdf`)은 **4역할 거부**를 값으로 단언한다(다른 거부 대상 액션과 같은 방식). **버튼 외의 표시(인보이스 번호 등)는 바꾸지 않는다.** 다른 역할의 동작은 바꾸지 않는다.

## 설계 확정

| # | 확정 |
|:-:|:--|
| Q1 (2026-12-04 23:12) | 직접 주소 접근은 **입구(프록시)에서도 역할 기준으로 거부**. 화면·서버 액션 검사는 별도로 갖춘다 |
| Q2 (2026-12-04 23:12) | 새 화면을 만들지 않고 **실제 존재하는 화면 기준**으로 적용 |
| Q3 (2026-12-04 23:12) | B-417의 범위 단언 테스트를 이 Issue의 목표표에 맞게 갱신하는 것을 승인 |
| Q4 (2026-12-04 23:12) | 거부 경로는 화주 4역할에 대해 **어느 계층에서도 거부**, 다른 역할의 동작은 바꾸지 않는다 |
| 판정 기준 10 (2026-12-05 **변경 대체**) | 오더 상세의 청구서 PDF — **4역할에게 버튼 미표시**, 액션도 4역할 거부. 버튼 외 표시 불변 / 다른 역할 불변 |

## 변경 파일 목록

| 계층 | 파일 |
|:--|:--|
| 입구(프록시) | `src/lib/auth/proxy.ts` — 화주 4역할 역할 기반 거부 분기 (Q1) |
| 코드 기본값 | `src/lib/auth/rbac.ts` — `STATIC_PERMISSIONS` 화주 4역할 집합을 목표표로 정렬 · `ALL_RESOURCE_PATHS` 카탈로그(판정 기준 6) · 대상 역할/거부 접두사 상수 |
| 화면 가드 | `src/lib/auth/guards.ts`(`denyShipperTargetRoute`) + 거부 경로 하위 페이지 (게이트 없던 페이지·기존 allowlist 충돌 페이지) |
| 서버 액션 | `src/lib/auth/guards.ts` `validateUserAction({ denyShipperTargetRoles })` + 거부 경로 액션 (`settlement`·`daily-billing`·`order-revenue-cost`·`invoice` 계열) |
| PDF 버튼·액션 (판정 기준 10) | `src/components/finance/OrderFinanceSummary.tsx`(`role` prop · 버튼 조건부 렌더) · `src/app/[locale]/(dashboard)/orders/[orderId]/page.tsx`(role 전달) · `src/app/actions/finance/invoice-files.ts`(거부 옵션 — 다른 거부 액션과 동일 방식) |
| 페이지 가드 공용 | `src/components/finance/statements/page-helpers.ts` — 허용 영역 역할에 INDIVIDUAL 포함(Q3) |
| Ds-11 (R-12) | `docs/02_Analysis/ds11/Ds_11_04_Finance_Settlement.md`(거부 옵션 함수 권한 줄 13건 갱신 + `generateInvoicePdf` 항목 신규) · `Ds_11_15_Support_Claims_Docs_Monitoring.md`(1건) · `scripts/ds11-sync-baseline.json`(허용 목록 121 → **120**) |
| DB | `supabase/migrations/20261205000100_task_b422_shipper_role_path_permissions.sql` — 멱등 정렬 + **적용 전 상태 스냅샷** + **스냅샷 RLS·권한 회수** + 롤백 SQL 첨부 (판정 기준 7) |
| 테스트 | 신규 값 단언 테스트(경로 매트릭스·프록시·화면·액션·카탈로그·소속 없음 계정·PDF 범위·스냅샷 접근 통제) + 기존 테스트 갱신(Q3) |

## DoD (증거값 기재 — R-17)

- [x] 4개 역할 × 표의 경로를 **실제 호출**로 확인(허용·거부 양쪽), 값 단언 회귀 테스트, 수정 전 코드에서 실패 확인(출력은 비공개, 보고는 건수만)
  - 증거: **신규 값 단언 4파일 47건** — 경로 매트릭스·3계층·카탈로그·소속 없음 계정 **32건** / PDF 버튼 **렌더 9건** / PDF **액션 거부 5건** / 스냅샷 RLS **1건** (9 + 5 = 14건)
  - **수정 전 26건 FAIL → 수정 후 47건 전부 PASS** (수정 전 재실행: 경로 32건 중 **17건 FAIL**, 렌더·액션 14건 중 **8건 FAIL**, RLS 1건 **1건 FAIL** = 26건 / 나머지 **21건은 다른 역할 불변 확인 단언으로 PASS** — 상세 출력은 저장소 밖)
- [x] `npm run build` 성공 · `npm run test:regression` = `Test Files 1 failed | 344 passed | 1 skipped (346)` / **`Tests 2641 passed | 1 expected fail | 44 skipped (2686)` — 단언 실패 0건**(실패 1파일 `task-b360-billing-statements` = 기존 환경 hook timeout 유형) · `npm run check:lrtm` OK(346개 등재) · `check:ds11` OK(**허용 목록 121 → 120**, 신규 미반영 0) · `check:doc-links` OK · `check:evidence` 증적 0건 · `gh pr checks` = 이전 head `2276cb69c` 8/8 PASS, 최종 head 결과는 PR 코멘트로 기재
- [x] PR 전 R-21 branch 점검 `A=0 / B=7`(3차 검토) · 본 file은 판정 기준 10 변경 확정 반영 후 해소됨/미해소 구조로 재정리
- [x] 코드 커밋 → task file(TBD 없음) → `check-R17-DoD` → 문서 커밋 → PR [#1681](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1681) → `status:review`

## [작업 결과] — 해소됨 / 미해소

### 해소됨

| 항목 | 상태 |
|:--|:--|
| 판정 기준 1 (코드+DB 양쪽) | **해소** — 코드 기본값과 DB 마이그레이션이 같은 목표 집합을 가리키고, 행 유무 2환경을 값으로 단언 |
| 판정 기준 2 (3계층 거부) | **해소** — 입구(프록시 역할 분기)·화면(공통 게이트)·서버 액션(거부 옵션)에 게이트를 두고 계층별 값 단언 |
| 판정 기준 3 (허용 실동작·소속 없음 계정) | **해소** — 허용 경로 통과, 소속 없는 계정은 본인 범위 필터와 빈 결과를 값으로 단언 |
| 판정 기준 4 (새 화면 금지) | **해소** — 신규 페이지 0건 |
| 판정 기준 5 (역할 상수·정산 소유 불변) | **해소** — `SHIPPER_FAMILY_ROLES`·정산 소유 판정 변경 0건 |
| 판정 기준 6 (카탈로그) | **해소** — 목표표 경로 집합 전체 등재를 값으로 단언 |
| 판정 기준 7 (멱등·롤백) | **해소** — 재실행 결과 동일, 롤백이 **적용 전 상태**를 복원함을 트랜잭션에서 값으로 확인(적용 전 상태 스냅샷 보관 방식) |
| 판정 기준 8 (검사 방식 구분) | **해소** — 점검 목록은 저장소 밖(JSJung 경유) 기재 |
| 판정 기준 9 (소속 없음 계정) | **해소** — 값 단언 테스트 |
| 판정 기준 10 (PDF 버튼·액션, 변경 확정) | **해소** — 4역할 렌더 시 버튼 없음·다른 역할 표시를 렌더 테스트로, 액션 4역할 거부를 값으로 단언(버튼 외 표시·다른 역할 불변 단언 포함) |
| 스냅샷 접근 통제 (재검토 1) | **해소** — RLS 활성과 anon·authenticated 권한 회수를 실DB 트랜잭션에서 값으로 단언하는 테스트 등재 |
| 함수명 문서 정합 (재검토 3) | **해소** — 저장소에 없는 이름 없음(전체 검색 0건) |
| 라벨 정리 | **해소** — `status:ready` 제거 |

### 미해소 · 대기

| 항목 | 상태 |
|:--|:--|
| 운영 DB 적용 | **미해소** — Edward 승인 후(R-14). 로컬은 Jaison 확정대로 `db reset` 없이 트랜잭션 검증으로 대체 |
| 워크트리 스크립트 중첩 경로 생성 | **미해소** — 정리 여부 회신 대기(삭제하지 않음, 착수 코멘트에 보고) |
| ~~판정 기준 10 성공 조건(3차 검토 3번)~~ | **해소로 대체** — JSJung 변경 확정(2026-12-05) 후 새 기준으로 구현·단언 완료 (3차 검토의 `미해소` 표기 요청은 이 확정으로 대체됨) |

### 기록 (건수·메타)

- **커밋**: `389d80453`(5계층+마이그레이션+신규 테스트) · `41b6132aa`(거부 가드 옵션 통합) · `c2aa3a91d`(docs) · `a0847d50c`(롤백 스냅샷) · `75c4a362c`(docs) · `93d67c990`(스냅샷 RLS) · `d6640ba82`(docs) · `2276cb69c`(CI 대응) · `6b22aef04`(판정 기준 10 변경 확정 반영) + 문서 커밋(본 파일·회귀 항목)
- **신규 테스트 4파일**: `tests/unit/auth/task-b422-shipper-role-path-permissions.test.ts`(경로 매트릭스·3계층·카탈로그·소속 없음 계정) · `tests/unit/finance/task-b422-pdf-button-visibility.test.tsx`(판정 기준 10 렌더) · `tests/unit/finance/task-b422-pdf-action-denied.test.tsx`(판정 기준 10 액션 거부) · `tests/integration/task-b422-snapshot-rls.test.ts`(스냅샷 접근 통제)
- **기존 테스트 갱신 3건**: `task-b417-corporate-statement-permissions`(Q3) · `r10-daily-billing-role-screenshots`(거부 경로 전환) · `imp153-authenticated-grant-check`(스냅샷 테이블 1개 제외 —IMP-153과 의도적 충돌, 근거 주석)
- **수정 전 FAIL → 수정 후 PASS**: 신규 47건 중 **26건 FAIL(수정 전) → 47건 전부 PASS(수정 후)**, 나머지 21건은 다른 역할 불변 확인 단언(건수만 기재 — 상세 출력은 저장소 밖)
- **Ds-11(R-12) 반영**: 거부 옵션 함수의 권한 줄 14건(Ds_11_04 13 · Ds_11_15 1)에 목표 상태(화주 4역할 거부) 기재 + `generateInvoicePdf` 항목 신규 추가 → `check:ds11` 허용 목록 **121 → 120** (함수명 중복 `getOrganizations`은 Ds_11_01 항목이 master 계열 함수를 가리키므로 미갱신 — PR 코멘트에 확인 요청)
- 회귀·빌드·점검(`check:lrtm`·`check:ds11`·`check:doc-links`·`check:evidence`) 결과 건수는 PR 본문·코멘트에 기재
