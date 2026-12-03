# TASK-B-417 | 화주 청구서 화면에 CORPORATE 역할 이용 허용 — 설계 의견

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1657](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1657) (type:feat, priority:p2, EPIC #1364) |
| **담당 / 검증** | Worker: Baker · Auditor: Jaison(범위·검토), Aiden(설계 확정 R-01) |
| **착수** | 2026-12-03 18:09 KST (`date` 출력 그대로) |
| **브랜치** | `feature/teamb-task-b417-corporate-statements-design` (origin/TeamB_Dev `e7c865d31` 기준) |
| **워크트리** | `agent-worktree-init.sh baker`가 생성한 전용 워크트리 |
| **설계 커밋** | `c5ddc2ea1` (설계 의견·task file) |
| **상태** | 🔔 검토 요청 (설계 의견 제출 — Aiden 설계 확정 대기) |
| **단계 범위** | **설계 의견만.** Aiden 확정(`status:ready`) 전 구현 코드 작성 금지 |

## 채번 메모

- `./scripts/next-task-number.sh B`는 `TASK-B-418`을 반환했습니다. 이 스크립트는 `.agent/tasks` 파일명·Issue 제목까지 스캔해 최댓값+1을 반환하며, **이 Issue 제목 자체에 `TASK-B-417`이 포함**되어 418이 산출된 것으로 확인했습니다(`scripts/next-task-number.sh:43-57`).
- `ls .agent/tasks | grep -i B-417` → 파일 없음, `git branch -a | grep -i b417` → 브랜치 없음. 충돌 없음을 확인하고 **Jaison 배정 번호 `TASK-B-417`**을 사용합니다(배정 코멘트).

## 목표 상태 (Issue 본문 그대로)

| # | 항목 | 목표 |
|:-:|:--|:--|
| 1 | 이용 가능 역할 | 청구서 화주 화면 이용 역할에 **CORPORATE 추가**(기존 이용 역할 불변) |
| 2 | 조회 범위 | 청구 대상이 **자기 조직**이고 상태가 **발행·마감**인 청구서만(초안 비노출). 다른 조직 청구서 비노출 |
| 3 | 화면 | 목록·상세·Excel 저장은 기존 화주 화면과 동일(조회 전용, 생성 버튼 없음) |
| 4 | 메뉴 | CORPORATE 사이드바에 청구서 메뉴 노출 |
| 5 | **허용 범위 최소화** | CORPORATE에 추가하는 접근은 **청구서 화면(목록·상세)만**. `/shipper` 하위 다른 화면(요율·기존 청구서 조회 등)의 이용 역할은 변경하지 않음 |
| 6 | 권한 설정 일치 | 권한 경로 판정에 쓰이는 **코드 기본값과 DB 설정 양쪽**에서 목표 5가 동일하게 성립(한쪽만 바꾸면 화면 반영 안 될 수 있음) |
| 7 | 운영 반영 | DB 설정 변경이 필요하면 마이그레이션 또는 반영 계획서에 포함(적용은 Edward 승인, R-14) |

## 전제조건·규칙

- R-21 §2: 현행 역할별 접근 결과·가드 동작·절차 서술·응답 값은 저장소에 쓰지 않는다. **목표 상태 표만** 기재. 실측은 "실측 완료, 상세 비공개".
- R-20: `gitnexus_impact` 시도 + 인덱스 staleness 확인. 도구 미가용이면 사유와 grep 전수 대체 명령 기재.
- R-11/R-12: 서버 액션 시그니처 변경 여부 판정, Ds-11 반영 시점 명시.
- R-14: 로컬 Supabase만 사용. 운영·Pilot 접속 금지.
- R-17: PR base `TeamB_Dev`, TeamB_Dev 직접 커밋 금지. 병합 없음.

## DoD 체크리스트

- [x] 1. 설계 의견에 목표 5·2번(허용 범위 최소화·조직 한정)이 그대로 반영됨 — §1·§4·§5
- [x] 2. 권한 경로 부여 방식 + 대안 2개 비교(파급 없는 이유 포함) — §2
- [x] 3. 코드 기본값·DB 설정 양쪽 반영 방법(마이그레이션/계획서 구분) — §1-1·§1-2 (신규 마이그레이션 1건, Edward 승인)
- [x] 4. 화면 진입 검사·사이드바·서버 액션·RLS 각각 변경 필요/불필요 판정 + 근거 명령 — §3 (`rg` 결과 기재)
- [x] 5. 영향 화면 전수 목록 + 역할별 목표 허용/거부 결과표(변경 후만) — §4·§5
- [x] 6. 검증 계획(다른 화면 역할 불변 확인, 거부 케이스 단언, 필터 제거 시 FAIL 되돌리기) — §6
- [x] 7. R-20 GitNexus 시도·staleness 기재 — §8 (도구 미가용, 전수 검색 대체)
- [x] 8. R-21 `text` A=0, 커밋 해시 실제값 기재, task file 상태 🔔 전환 — A=0 / B=2(마이그레이션 파일명 인용 2줄, 문맥 확인), `c5ddc2ea1`
- [x] 9. `check-R17-DoD` ❌ 0건, PR 생성(base `TeamB_Dev`, `Refs #1657`), `status:draft` — PR [#1660](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1660) 생성, Issue 라벨 `status:draft` 전환(설계 확정 대기)

## [설계 의견]

> 이 문서는 **목표 상태**만 기술합니다. 실측 상세·계정·절차 서술은 저장소에 기재하지 않습니다(R-21 §2).

### 1. 권장안 — 청구서 경로만 세분 부여

CORPORATE에는 `/shipper`가 아니라 **`/shipper/statements`** 경로를 부여합니다. 목록(`/shipper/statements`)과 상세(`/shipper/statements/[id]`)만 `checkPermission()`의 접두 일치(`normalizedPath === ap || normalizedPath.startsWith(ap + '/')`, `src/lib/auth/rbac.ts:82,93`)로 허용되고, `/shipper/ups-rates`·`/shipper/invoices`는 같은 접두에 포함되지 않습니다.

#### 1-1. 코드 기본값 변경 (2파일)

| 파일 | 변경 | 이유 |
|:--|:--|:--|
| `src/components/finance/statements/page-helpers.ts:39-46` | `shipper.roles`에 `USER_ROLES.CORPORATE` 추가 | 진입 가드의 역할 목록에 CORPORATE 포함 |
| 같은 파일 `:41` | `shipper.permission`을 `/shipper` → `/shipper/statements` | 가드가 요구하는 경로를 청구서 경로로 한정 |
| `src/lib/auth/rbac.ts:57` | `STATIC_PERMISSIONS[CORPORATE]`에 `/shipper/statements` 추가 | `guardStatementRoute()`가 `allowedPaths` 없이 동기 `checkPermission()`을 호출하므로 **코드 기본값**에 없으면 목표 상태 진입 불가 |

#### 1-2. DB 설정 변경 (신규 마이그레이션 1건)

```sql
INSERT INTO zen_role_permissions (role_code, menu_id, path, is_allowed) VALUES
  ('CORPORATE', 'statements', '/shipper/statements', true)
ON CONFLICT (role_code, path) DO NOTHING;
```

- 사이드바는 `src/app/[locale]/(dashboard)/layout.tsx:32,39`가 `getPermissionsByRole()`로 DB 경로를 읽어 `NaviSidebar`에 `allowedPaths`로 전달합니다. 따라서 **DB 행이 있어야 메뉴가 노출**됩니다.
- 페이지 가드는 DB를 읽지 않고 `STATIC_PERMISSIONS`로 판정합니다. 따라서 **코드 기본값이 있어야 목표 상태 진입**이 됩니다. **양쪽에 같은 경로**를 두는 것이 목표 6(권한 설정 일치)의 충족 조건입니다.
- `zen_role_permissions`는 `UNIQUE(role_code, path)`(`supabase/migrations/20260420063723_zen_governance_infra_v4_1.sql:18`)라 재적용에 안전합니다. `menu_id`는 NOT NULL 텍스트이며 FK가 없어 `'statements'` 슬러그로 지정합니다(기존 seed의 `menu_id` 관례와 동일).
- 적용은 Edward 승인 후 `supabase db push`(R-14). 로컬 검증은 `supabase db reset` 후 수행합니다.

### 2. 대안과 비교

| 대안 | 내용 | 판정 |
|:--|:--|:--|
| **A. 경로 세분 부여(권장)** | `/shipper/statements`만 코드·DB에 추가 | 목표 5 충족. 목록·상세만 열리고 다른 `/shipper` 화면의 역할 지정은 그대로 |
| B. `/shipper` 광역 부여 | CORPORATE에 `/shipper` 추가 | 접두 일치로 `/shipper/ups-rates`·`/shipper/invoices`까지 열려 **목표 5 위반** |
| C. 가드에 역할 예외 하드코딩 | `guardStatementRoute`에서 `role === 'CORPORATE'`면 통과 | RBAC 단일 출처가 둘로 갈라지고 DB 설정과 불일치. **목표 6 위반** |

### 3. 변경 필요/불필요 판정

| 계층 | 파일 | 판정 | 근거(명령) |
|:--|:--|:--|:--|
| 페이지 진입 가드 | `src/components/finance/statements/page-helpers.ts` | **변경 필요**(역할·경로) | `rg -l 'STATEMENT_ROUTES\|guardStatementRoute' src tests` → `src` 9파일, `tests` 0파일 |
| 코드 기본 권한 | `src/lib/auth/rbac.ts` | **변경 필요**(CORPORATE 경로 1개) | `rg -n 'STATIC_PERMISSIONS\|checkPermission' src/lib/auth/rbac.ts` |
| DB 권한 | `zen_role_permissions` | **변경 필요**(행 1개) | `rg -n 'zen_role_permissions' supabase/migrations` → 31건 |
| 사이드바 | `src/components/layout/NaviSidebar.tsx:262-266` | 변경 없음 | 메뉴 노출은 `checkPermission(role, child.href, allowedPaths)` 일반 필터가 담당 |
| 레이아웃 주입 | `src/app/[locale]/(dashboard)/layout.tsx:32,39` | 변경 없음 | DB 경로를 그대로 전달 |
| 미들웨어 | `src/lib/auth/proxy.ts:218` | 변경 없음 | `/shipper` 접두는 비플랫폼 조직에 공통 허용. 세분 경로는 앱 가드에서 판정 |
| 조회 서버 액션 | `src/app/actions/finance/billing-statements.ts:797,900` | 변경 없음 | 읽기 액션은 역할 조건 없이 RLS 범위를 사용 |
| 변형 서버 액션 | 같은 파일 `:120,148` | 변경 없음 | `ISSUER_ROLES`(ADMIN·ZENITH_SUPER_ADMIN·AGENCY)만 허용, 화주 화면은 호출하지 않음 |
| Excel 라우트 | `src/app/api/finance/statements/[id]/export/route.ts:20-25` | 변경 없음 | 인증 세션 + 상세와 동일 RLS(404 비노출) |
| RLS | `supabase/migrations/20261119090000_task_b359_billing_statement_db.sql:434-440`, `supabase/migrations/20261124090000_task_b383_platform_statement_role_condition.sql:60-63` | 변경 없음 | 수신자 분기가 `billed_org_id = 내 org AND status IN ('ISSUED','CLOSED')`로 역할과 무관 |
| 공용 컴포넌트 | `StatementsList`·`StatementDetail` | 변경 없음 | `cfg.canCreate=false`로 생성 버튼 미노출, 조회 전용 |
| 권한 설정 UI 카탈로그 | `src/lib/auth/rbac.ts:128-154` `ALL_RESOURCE_PATHS` | 변경 없음(후속 판단) | 목표 1~7 동작에는 영향 없음. 관리자 UI에서 직접 토글해야 할 경우 별도 반영 |

#### RLS 근거 보강

- 헤더 수신자 정책 `bill_stmt_select_billed` — `billed_org_id = (내 org)` AND `status IN ('ISSUED','CLOSED')`. 역할 컬럼을 참조하지 않습니다.
- 항목 수신자 분기 `bsi_select` — 같은 조건으로 `ISSUED`·`CLOSED`만 조회됩니다.
- 따라서 CORPORATE가 자기 조직 앞으로 발행된 청구서를 읽는 데 DB 정책 변경은 필요 없습니다. 초안(`DRAFT`)과 타 조직 청구서는 정책에서 제외됩니다.

### 4. 영향 화면 목록

| 구분 | 경로 | 목표 |
|:--|:--|:--|
| 허용(추가) | `/shipper/statements` | 목록 조회 |
| 허용(추가) | `/shipper/statements/[id]` | 상세 조회(조회 전용) |
| 허용(추가) | `/api/finance/statements/[id]/export` | Excel 저장 |
| 메뉴 | 사이드바 「청구서 (월 차수)」 | CORPORATE에 노출 |
| 변경 없음 | `/shipper/ups-rates` | 역할 지정 변경 없음 |
| 변경 없음 | `/shipper/invoices` | 역할 지정 변경 없음 |
| 변경 없음 | `/agency/statements*`, `/finance/statements*` | 역할 지정 변경 없음 |

### 5. 역할별 목표 허용/거부 표 (변경 후)

> 셀 값은 **이 설계 적용 후 목표 상태**입니다. 기존 이용 역할의 지정은 바꾸지 않습니다.

| 역할 | 청구서 목록 | 청구서 상세 | Excel | 생성·발행·취소·입금확인 | `/shipper/ups-rates` | `/shipper/invoices` |
|:--|:-:|:-:|:-:|:-:|:-:|:-:|
| **CORPORATE** | 허용 | 허용(조회 전용) | 허용 | 없음(버튼 미노출, 액션 대상 아님) | 변경 없음(추가 허용 없음) | 변경 없음(추가 허용 없음) |
| SHIPPER | 기존 지정 유지 | 기존 지정 유지 | 기존 지정 유지 | 없음 | 기존 지정 유지 | 기존 지정 유지 |
| AGENCY_SHIPPER | 기존 지정 유지 | 기존 지정 유지 | 기존 지정 유지 | 없음 | 기존 지정 유지 | 기존 지정 유지 |
| AGENCY | 대상 아님(대리점 화면 별도) | 대상 아님 | 대상 아님 | 해당 없음 | 변경 없음 | 변경 없음 |
| ADMIN·ZENITH_SUPER_ADMIN | 기존 지정 유지 | 기존 지정 유지 | 기존 지정 유지 | 기존 지정 유지 | 변경 없음 | 변경 없음 |

- 이번 설계가 **새로 허용하는 경로는 청구서 목록·상세·Excel 3개**뿐입니다. 그 외 경로는 허용·거부 어느 방향으로도 역할 지정을 바꾸지 않습니다.

#### 데이터 조회 범위 (CORPORATE 목표)

| 데이터 조건 | 목표 |
|:--|:--|
| 청구 대상 = 자기 조직, 상태 `ISSUED` | 표시 |
| 청구 대상 = 자기 조직, 상태 `CLOSED` | 표시 |
| 청구 대상 = 자기 조직, 상태 `DRAFT` | 비표시 |
| 청구 대상 = 다른 조직 (`ISSUED`·`CLOSED` 포함) | 비표시 |

- 범위는 RLS가 강제하며 앱에 별도 필터를 추가하지 않습니다(기존 화주 화면과 동일 구조, Ds-11 §4.3의 "역할 무관 — RLS 범위" 계약 유지).

### 6. 검증 계획 (구현 단계, Aiden 확정 후)

| # | 구분 | 대상 | 단언 |
|:-:|:--|:--|:--|
| 1 | 단위 | `tests/unit/auth/task-b417-corporate-statement-permissions.test.ts` (신규) | `checkPermission('CORPORATE','/shipper/statements')`·`/shipper/statements/<id>` = true. DB 경로 계약을 모사한 `checkPermission('CORPORATE','/shipper/ups-rates', ['/shipper/statements'])`·`/shipper/invoices` = false. `STATEMENT_ROUTES.shipper.roles`에 CORPORATE 포함, `permission === '/shipper/statements'` |
| 2 | 단위(가드) | 같은 파일 — `vi.mock('server-only')`·`next/navigation`·`@/lib/auth/guards` | CORPORATE 프로필로 `guardStatementRoute('shipper')`가 `redirect`를 호출하지 않음. 비대상 역할은 `/dashboard`로 `redirect` |
| 3 | 단위(변형 차단) | `tests/unit/finance/task-b417-corporate-mutation-denied.test.ts` (신규 또는 기존 확장) | `createBillingStatement`·`cancelBillingStatement`·`issueBillingStatement`·`confirmStatementPayment`가 CORPORATE 프로필에서 `permission_denied` 반환 |
| 4 | 통합(RLS) | `tests/integration/task-b417-corporate-statements.test.ts` (신규, 로컬 Supabase) | 자기 조직 `ISSUED`·`CLOSED` 목록 포함, `DRAFT`·타 조직 미포함. 타 조직 상세는 `statement_not_found`. Excel 라우트는 자기 조직 200 / 타 조직 404 |
| 5 | E2E(R-10) | `tests/e2e/task-b417-corporate-statements.spec.ts` (신규) 또는 `e2e-31` 확장 | CORPORATE 실제 로그인 → `page.goto('/ko/shipper/statements')` 목록·사이드바 메뉴 노출, 상세 이동, Excel 링크 동작, 변형 버튼 0개. 다른 `/shipper` 화면은 **코드·DB 변경 0건**과 단위 테스트의 허용 역할 집합 불변 단언으로 확인(해당 화면 접근 결과는 저장소에 쓰지 않음) |
| 6 | DB | 마이그레이션 적용 후 | `SELECT ... FROM zen_role_permissions WHERE role_code='CORPORATE' AND path='/shipper/statements'` 1행. `supabase db reset` 성공 |
| 7 | 회귀 | `npm run test:regression`(R-08) | 전체 PASS(기존 실DB 의존 실패 제외 시 사유 기재) |

**필터 제거 시 FAIL 되돌리기(테스트 결속 확인)**

1. `shipper.roles`에서 CORPORATE를 빼면 #1·#2·#5 목록 단언이 FAIL.
2. `shipper.permission`을 `/shipper`로 되돌리면 CORPORATE static 경로와 불일치하여 #2·#5 진입 단언이 FAIL.
3. DB 행 경로를 `/shipper`로 바꾸면 #1의 `allowedPaths` 모사 단언(`/shipper/ups-rates`·`/shipper/invoices` = false)이 FAIL.

### 7. 리스크·후속

- **DB 행 누락**: 코드 기본값만으로 페이지는 열리지만 사이드바 메뉴가 노출되지 않아 정상 진입 경로가 없습니다. 마이그레이션 누락은 DoD 실패로 간주합니다.
- **코드 기본값 누락**: 사이드바 메뉴는 보이나 페이지 가드에서 목표 상태 진입이 되지 않습니다. 코드·DB를 같은 PR에서 함께 반영합니다.
- **`ALL_RESOURCE_PATHS` 미등재**: 관리자 권한 설정 UI의 리소스 목록에 `/shipper/statements`가 보이지 않을 수 있습니다. 이번 목표 동작과 무관하므로 Aiden 판단으로 후속 포함 여부를 정합니다.
- **상세 하위 경로**: 접두 일치로 `/shipper/statements/[id]`까지만 추가 허용되며, 그 외 `/shipper/*`는 대상이 아닙니다.
- **Excel 라우트**: `/api/finance/...` 경로라 미들웨어의 `isApi` 분기로 라우팅 가드를 타지 않습니다. 인증 + RLS로 범위가 결정되므로 변경 없다는 판정을 유지합니다.

### 8. R-20 GitNexus 시도 기록

- `tools.opencode.list_mcp_resources({})` → `resources: []`, `templates: []` (MCP 미연결).
- `ls node_modules/.bin | grep -i gitnexus` → 로컬 실행 파일 없음.
- `command -v gitnexus` → 전역 명령 없음.
- 따라서 `gitnexus_impact` 호출과 인덱스 staleness 확인을 수행할 수 없었습니다. 동일 범위를 **전수 검색**으로 대체했습니다.
  - `rg -l 'STATEMENT_ROUTES|guardStatementRoute' src tests` → `src` 9파일, `tests` 0파일
  - `rg -n 'shipper/statements|/shipper/ups-rates|/shipper/invoices' src supabase/migrations` → 6건
  - `rg -n 'zen_role_permissions' supabase/migrations` → 31건
  - `rg -n 'bill_stmt_select_billed|bsi_select' supabase/migrations` → 8건
  - `rg -n 'guardStatementRoute|STATEMENT_ROUTES|page-helpers' tests` → 0건
- 인덱스 staleness: 도구 미가용으로 확인 불가(위 전수 검색으로 대체).

### 9. Ds-11 반영 시점

- `docs/02_Analysis/ds11/Ds_11_04_Finance_Settlement.md` §4.3은 청구서 목록·상세를 "역할 무관 — RLS 범위"로 이미 기술하고 있어 **API 계약 변경 없음**. 구현 PR에서 "화주 화면 이용 역할에 CORPORATE 포함(목표 상태)" 한 줄만 보강합니다. 서버 액션 시그니처 변경 없음(R-11/R-12).

### 10. 승인 요청 사항

- **Aiden**: 권장안 A 확정 + `status:ready` 전환. 확정 시 구현 PR에서 코드 2파일 + 마이그레이션 1건 + 테스트로 진행합니다.
- **Edward**: DB 마이그레이션 적용 승인(R-14) — 구현 PR에서 로컬 검증 후 반영 절차를 별도 보고합니다.

## [작업 결과]

- **산출물**: 설계 의견 §1~§10 — 설계 커밋 `c5ddc2ea1` (task file 단일 파일).
- **권장안**: CORPORATE에 `/shipper`가 아니라 **`/shipper/statements`** 경로만 부여합니다. 코드 2파일(가드 `roles`·`permission`, `STATIC_PERMISSIONS[CORPORATE]`) + 신규 마이그레이션 1행입니다.
- **변경 없음 판정**: 사이드바 컴포넌트·레이아웃 주입·미들웨어·조회/변형 서버 액션·Excel 라우트·RLS·공용 컴포넌트 (근거 §3).
- **검증**: 이번 단계는 **설계 문서 단계**이므로 구현 코드·테스트 실행은 없습니다. 설계 근거는 전수 검색 결과로 §3·§8에 기재했습니다. R-21 `text` 점검 **A=0 / B=2**(마이그레이션 파일명 인용 2줄, 문맥 확인).
- **다음 단계**: Aiden 설계 확정(`status:ready`) 후 구현 PR에서 코드 2파일 + 마이그레이션 1건 + 단위·통합·E2E 테스트를 반영하고 Ds-11 §4.3에 한 줄 보강합니다.
- **하지 않은 것**: 구현 코드·마이그레이션 파일 생성·기존 화면 수정 없음.

## [발견 이슈]

1. **GitNexus 도구 미가용** — R-20 대체 기록은 §8. 설계 판정은 전수 검색으로 수행했습니다.
2. **권한 설정 UI 카탈로그 미등재** — `ALL_RESOURCE_PATHS`(`src/lib/auth/rbac.ts:128-154`)에 `/shipper/statements`가 없습니다. 관리자 권한 설정 UI에서 이 경로를 항목으로 다루려면 별도 반영이 필요하며, 이번 목표 동작(코드 가드+DB 행)에는 영향이 없습니다. Aiden 후속 판단 사항입니다.
3. **페이지 가드 회귀 테스트 부재** — `rg -n 'guardStatementRoute|STATEMENT_ROUTES|page-helpers' tests` → 0건. 구현 PR에서 신규 단위 테스트로 보강해야 합니다.
4. **레거시 화면 분리** — `/shipper/invoices`는 별도 서버 액션(`src/app/actions/finance/shipper-invoices.ts`)의 자체 역할 목록으로 동작하며 이번 설계 범위 밖입니다. 변경하지 않습니다.
