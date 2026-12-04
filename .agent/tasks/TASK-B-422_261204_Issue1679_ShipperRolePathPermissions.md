# TASK-B-422 | 화주 역할 4종의 경로 권한 정렬 — 설계 의견 (미착수)

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1679](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1679) (type:fix, priority:p1, 보안) |
| **담당 / 검증** | Worker: Mike · Auditor: Jaison · **설계 확정: JSJung** |
| **상태** | `status:draft` — **설계 확정 후 착수** (본 Task file은 설계 의견만 기재, 코드 변경 0건) |
| **작성** | 2026-12-04 23:0x KST (`date` 출력은 Issue 코멘트에 기재) |
| **R-21** | 보안 Task — 본 file에는 **목표 상태·판정 기준·구조(위치/유무)·해소됨/미해소만** 기재. 현재 권한 값·실측 결과·재현 절차는 쓰지 않는다 |
| **범위 밖** | 다른 역할의 권한 · `SHIPPER_FAMILY_ROLES` · 정산 소유 판정 (판정 기준 5) · 신규 `/ups-rates` 화면(판정 기준 4) · 운영 DB 적용(Edward 승인, R-14) |

## 목표 상태 (JSJung 확정 2026-12-04 — #1679 원문 그대로)

| 경로 | SHIPPER · AGENCY_SHIPPER · CORPORATE · INDIVIDUAL |
|:--|:-:|
| `/orders` `/tracking` `/voc` `/support` `/mypage` `/address-book` | 허용 |
| `/shipper` (화주 화면 전체) | 허용 |
| `/ups-rates` | 허용 |
| `/billing/invoice` `/finance` `/settlement` | 거부 |

- 이 표는 TASK-B-417(#1657)의 `/shipper` 하위 화면 범위 결정을 **대체**한다.
- 판정 기준 1~5는 #1679 원문 그대로이다(코드 기본값+DB 양쪽 환경 일치 / 메뉴·주소·서버 액션 3계층 거부 / 허용 화면 실동작·소속 없음 계정 빈 목록·범위 밖 데이터 미표시 / 새 화면 없음 / 역할 상수·정산 소유 판정 불변).

## 현황 구조 (조사 2026-12-04 · 위치/유무만, 값은 기재 금지)

### 게이트 3계층과 단일 정의 지점

| 계층 | 위치 | 구조 |
|:--|:--|:--|
| ① 프록시(직접 주소 접근) | `src/lib/auth/proxy.ts:197-226` | **org_type 기반 접두사 화이트리스트**(역할 아님). `allowedRoot`는 `src/config/routes.ts:12-20` `ORG_ROUTE_MAP` |
| ② 페이지 가드 | 페이지마다 상이 | 공통 가드 후보 `src/lib/auth/guards.ts`(`requireAuth` `:12`, `requireAdmin` `:33`), 3경로 공통 가드 `src/components/finance/statements/page-helpers.ts:52-59` + `STATEMENT_ROUTES` `:21-50`, 그 외 `checkPermission`/역할 상수/가드 없음(4페이지)이 혼재 |
| ③ 서버 액션 | `src/app/actions/finance/*` 등 | `validateUserAction`(인증만) 후 **파일별 역할 상수**가 혼재(`guards.ts:121-146`에는 역할 체크 없음) |
| 사이드바 | `src/components/layout/NaviSidebar.tsx:233,262,264,318,384` | `checkPermission(role, href, allowedPaths)` — `allowedPaths`는 `(dashboard)/layout.tsx:32`의 **DB 조회(`getPermissionsByRole`)가 prop 주입** |
| 권한 소스 | `src/lib/auth/rbac.ts` | 코드 기본값 `STATIC_PERMISSIONS` `:59-75` · DB `getPermissionsByRole` `:114-128`(행 0건/오류 시 기본값 fallback) · 카탈로그 `ALL_RESOURCE_PATHS` `:143-` |

### 목표 경로 ↔ 실제 라우트 대응 (구조적 사실)

| 목표 표기 | 실제 라우트 | 비고 |
|:--|:--|:--|
| `/finance` | `(dashboard)/finance/` 하위 page.tsx **11개** 존재 | `finance/page.tsx`, `revenue`, `costs`, `daily-billing`, `statements`(+`new`, `[id]`), `order-settlement`(+`[orderId]`), `order-revenue-cost`, `documents` |
| `/settlement` | `(dashboard)/settlement/page.tsx` 1개 | 가드: 인증만(역할 게이트 없음) |
| `/billing/invoice` | **최상위 `billing` 라우트 폴더 부재**(glob 0건) | 문자열은 `rbac.ts:72`에만 존재. 변형 액션은 `src/app/actions/finance/billing-statements.ts`에 존재 |
| `/ups-rates` | **최상위 라우트 부재**. 실체는 `shipper/ups-rates`, `agency/ups-rates`, `admin/ups-rates` 3개 | 문자열은 `rbac.ts`에만 존재 |
| `/shipper` | `(dashboard)/shipper/` 하위 4개(`ups-rates`, `invoices`, `statements`+`[id]`) — **인덱스 page.tsx 부재** | |
| 허용 6경로 | `orders`(6)·`tracking`(1)·`voc`(3)·`support`(6)·`mypage`(6)·`address-book`(1) | 페이지 레벨 가드 유무가 섞여 있음(가드 없음 4곳 포함 — 인증은 `(dashboard)/layout.tsx:20-22`) |

### 서버 액션 (거부 경로 하위 · 위치만)

- `src/app/actions/finance/` 13개 파일(settlement, ups-settlement, daily-billing, billing-statements, shipper-invoices, invoice, invoice-files, fees, additional-charges, order-revenue-cost, settled-confirmation, ups-actual-cost, ups-actual-charges) + `src/lib/actions/agency-settlement.ts`
- 역할 판정 지점은 파일별 상수/헬퍼로 분산 — 화주 4역할 열거 여부는 착수 시 항목별로 확인(결과는 비공개 보관)

## [설계 의견] (2026-12-04 Mike — JSJung 설계 확정 대기)

### A. 변경 파일 (예상)

| 파일 | 변경 |
|:--|:--|
| `src/lib/auth/rbac.ts` | `STATIC_PERMISSIONS`의 화주 4역할 집합을 목표 표로 정렬(허용 3행 추가·거부 3경로 제거) · `ALL_RESOURCE_PATHS` 카탈로그 정합 유지 · `SHIPPER_FAMILY_ROLES`·정산 소유 판정 **불변** |
| `src/lib/auth/proxy.ts` | ① 계층의 역할 기반 거부 분기 추가(아래 Q1) — org_type 화이트리스트는 **다른 역할에 영향 없이** 화주 4역할만 좁힘 |
| `src/app/[locale]/(dashboard)/...` 페이지 가드 | 거부 경로 하위 페이지에 공통 역할 게이트(가드 없는 페이지 포함) — `page-helpers.ts`의 `STATEMENT_ROUTES` 패턴 재사용 검토 |
| `src/app/actions/finance/*` | 거부 경로 하위 액션의 역할 판정 지점을 집중 점검 → 화주 4역할 거부 처리 |
| `src/components/layout/NaviSidebar.tsx` | **코드 변경 불필요(예상)** — `allowedPaths` 자동 필터 구조. 확인만 수행(아래 Q4) |
| `supabase/migrations/2026MMDDHHMMSS_task_b422_shipper_role_path_permissions.sql` | 아래 B |
| 테스트 | 아래 E |

### B. 마이그레이션 방식 (멱등·롤백)

- **선례**: `20261203202219_task_b417_corporate_statement_permission.sql`의 조건부 `INSERT ... ON CONFLICT (role_code, path) DO UPDATE` 패턴을 쓴다(파일명도 `task_b422_…` 패턴, 번호는 **B-417/B-421 마이그레이션보다 뒤** — B-421 진행 중이므로 착수 시 확정).
- **핵심 구조 제약**: `getPermissionsByRole`은 **행이 1건이라도 있으면 코드 기본값 대신 DB 값만 쓴다**(행 일부만 넣으면 다른 경로가 사라짐 — #1679 판정 기준 1). 따라서 화주 4역할 각각에 대해 **목표 허용 집합 전체를 한 번에 upsert**하고, 거부 경로는 `is_allowed=false` 행(또는 행 없음)으로 일치시킨다.
- **멱동**: `DO $$` 존재 여부 분기 + `ON CONFLICT DO UPDATE` (B-417 선례 동일). 재실행 결과 불변.
- **롤백**: 마이그레이션 주석에 이전 집합 복원 SQL을 기재(B-4417 선례 `:16-22`와 동일 형식). 적용은 Edward 승인 후(R-14), 로컬 `db reset`은 사전 통보.

### C. 사이드바 구성

- 구조: 메뉴 필터는 `allowedPaths`(DB) → `checkPermission` 1소스. **메뉴 항목 코드 추가·삭제 없이** 화주 4역할의 `allowedPaths`가 목표 표와 같아지면 거부 그룹은 부모 항목 단위로 자동 숨김, 허용 항목은 자동 표시된다.
- 확인 목표: ① 부모-자식 필터(`NaviSidebar:233,262-264`)가 `finance`/`settlement` 그룹 전체를 화주 4역할에게 숨기는지 ② `shipper` 그룹·`ups-rates` 항목이 4역할 모두에서 표시되는지 ③ 다른 역할의 메뉴 구성 불변.

### D. 거부 경로 하위 화면·서버 액션 점검 목록 (**목록과 목표만** — 점검 전 결과는 비공개)

**화면 (직접 주소 접근 거부 목표 = 리다이렉트/차단, 메뉴 비표시)**

| 경로 | 하위 화면 |
|:--|:--|
| `/finance` | `page`, `revenue`, `costs`, `daily-billing`, `statements`, `statements/new`, `statements/[id]`, `order-settlement`, `order-settlement/[orderId]`, `order-revenue-cost`, `documents` (11) |
| `/settlement` | `page` (1) |
| `/billing/invoice` | 라우트 부재 — 권한 문자열·DB 행·변형 액션만 점검 |

**서버 액션 (거부 목표 = 화주 4역할 호출 시 권한 오류)**

- `src/app/actions/finance/`: `settlement`, `ups-settlement`, `daily-billing`, `billing-statements`, `invoice`, `invoice-files`, `fees`, `additional-charges`, `order-revenue-cost`, `settled-confirmation`, `ups-actual-cost`, `ups-actual-charges`
- 판정 지점(역할 상수/헬퍼)이 파일별로 분산되어 있으므로 **파일 단위로 화주 4역할 포함 여부 확인** → 거부 필요 파일에 게이트 추가
- `shipper-invoices`는 화주 역할 열거 구조가 이미 있어 **허용 경로 액션**으로 분류해 실동작 확인

**허용 경로 실동작 목표**: `/orders`·`/tracking`·`/voc`·`/support`·`/mypage`·`/address-book`·`/shipper/*`(4)·`ups-rates` 화면에서 ① 화면 정상 렌더 ② 소속 없는 계정은 빈 목록·오류 없음 ③ 본인 범위 밖 데이터 미표시.

### E. 영향받는 기존 테스트

| 파일 | 영향 |
|:--|:--|
| `tests/unit/auth/task-b417-corporate-statement-permissions.test.ts` | **갱신 대상** — "/shipper 하위 범위 제한" 단언이 표(대체 선언)와 충돌 |
| `tests/e2e/r10-daily-billing-role-screenshots.spec.ts` | **확인·갱신 대상** — 화주 역할의 `/finance` 계열 긍정 단언 ↔ 거부 표 충돌 가능 |
| `tests/e2e/e2e-31-billing-flow-verification.spec.ts` | 매트릭스 실측형 — 기록 대상 경로·역할과 표의 정합 확인 |
| `tests/unit/finance/task-b417-corporate-mutation-denied.test.ts` | 거부 방향이라 **호환 유지 예상** — 재확인 |
| `tests/unit/auth/agency-rbac.test.ts`, `rbac.test.ts`, `ups-rate-permissions.test.ts` | **다른 역할 불변**(판정 기준 5) 단언 유지 확인 |
| `tests/e2e/e2e-27-subadmin-routing.spec.ts`, `e2e-28-…` | 프록시 화이트리스트 회귀 — 프록시 변경 시 재실행 필수 |
| 신규 | 값 단언 회귀 테스트: 4역할 × 표 경로(허용/거부 양쪽), DB 행 유무 환경 2종(기본값/DB), 메뉴 표시, 서버 액션 거부 — **수정 전 코드에서 실패 확인**(출력은 비공개, 보고는 건수만) |

### F. GitNexus impact (재색인 후 측정 · 2026-12-04 23:0x KST)

- **최신성**: 이전 색인은 `191039c`(b405-fuel-surcharge 브랜치, **34 commits behind**)로 stale → `analyze` 재색인 완료(48.0s, **25,373 symbols · 60,276 edges · 594 clusters · 1,288 flows**, worktree = 본 브랜치). FTS 확장 미설치로 전문검색만 비활성(그래프 분석은 정상).
- **`checkPermission` (rbac.ts:81)**: upstream **impacted 163 (d1 99 / d2 41 / d3 23) · processes 46 · modules 20 · risk CRITICAL** → 화면 필터 전반이 걸려 있으므로 변경 시 전체 회귀 필수.
- **`STATIC_PERMISSIONS` (rbac.ts)**: impact **0 callers = UNKNOWN** — riskNote상 bare-identifier/property read는 엣지로 기록되지 않아 0은 "미기록"이지 "미사용"이 아님 → 텍스트 검색으로 참조처 확인(rbac.ts 내 fallback, `scripts/audit-rbac.ts`, 단위 테스트 다수).
- **`getPermissionsByRole` · `authGuard`**: CLI 탐색이 잘못된 심볼로 해석(target id 오조작) → **측정 실패(UNKNOWN)**. MCP uid 재확인 후 재실행 필요(착수 시 보완).
- **`detect_changes --scope all`**: 변경 2파일(AGENTS.md 자동 블록) · affected processes 0 (제 미커밋 설계 파일은 미포함 — 커밋 전 재실행 예정).

### G. 설계 확인 요청 (JSJung · Jaison)

1. **Q1 — 프록시 계층의 역할 기반 거부**: ① 계층은 현재 **org_type 기반**인데 목표는 **역할 기준**이다. AGENCY_SHIPPER는 org_type이 AGENCY 계열일 수 있어 접두사만으로는 화주 역할과 구분되지 않는다. (안 a) `proxy.ts`에 `getProfileCached` role 분기 추가(요청1회·캐시 있음) (안 b) 프록시는 org_type 최소선만 유지하고 역할 거부는 ②③ 계층에서 담당 — **어느 안으로 확정할지**.
2. **Q2 — 최상위 `/ups-rates`·`/billing/invoice` 라우트 부재**: 표의 두 경로는 라우트 폴더가 없다. 실체(`shipper/ups-rates` 등) 기준으로 해석해도 되는지, 아니면 최상위 라우트 신설이 필요한지(판정 기준 4: 새 화면 금지와의 관계 포함).
3. **Q3 — B-417 단언과 표의 충돌**: "`/shipper` 하위 화면 범위 제외" 단언을 표가 대체함에 따라 해당 테스트를 갱신하는 것에 대한 승인(표가 대체한다는 #1679 선언 근거로 진행 예정).
4. **Q4 — `finance/daily-billing`의 org_type 전체 허용 분기**: 프록시·페이지 양쪽에 화주 역할과 무관하게 열려 있는 분기가 있다. 표의 `/finance` 거부와 충돌하므로 **화주 4역할 한정으로만 좁히고 다른 역할은 불변** 처리하는 것에 대한 승인.

## DoD (#1679 원문 그대로)

- [ ] 4개 역할 × 표의 경로를 **실제 호출**로 확인(허용·거부 양쪽), 값 단언 회귀 테스트, 수정 전 코드에서 실패 확인(출력은 비공개, 보고는 건수만)
- [ ] `npm run build` · `npm run test:regression` · `npm run check:lrtm` · `gh pr checks`, Ds-11·권한 문서(R-12)
- [ ] PR 전 R-21 branch 점검, 게시 전 text 점검: `A=0 / B=N(확인 완료)`
- [ ] 코드 커밋 → task file(TBD 금지) → `check-R17-DoD` → 문서 커밋 → PR(base `TeamB_Dev`, `Refs`) → `status:review`

## [작업 결과]
