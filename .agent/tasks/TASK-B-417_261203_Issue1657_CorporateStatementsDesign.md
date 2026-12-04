# TASK-B-417 | 화주 청구서 화면에 CORPORATE 역할 이용 허용 — 설계 의견

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1657](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1657) (type:feat, priority:p2, EPIC #1364) |
| **담당 / 검증** | Worker: Baker · Auditor: Jaison(범위·검토), Aiden(설계 확정 R-01) |
| **착수** | 2026-12-03 18:09 KST (`date` 출력 그대로) |
| **브랜치** | `feature/teamb-task-b417-corporate-statements-design` (origin/TeamB_Dev `e7c865d31` 기준) |
| **워크트리** | `agent-worktree-init.sh baker`가 생성한 전용 워크트리 |
| **설계 커밋** | `c5ddc2ea1` (설계 의견·task file) |
| **수정 커밋** | `92f23ae11` (Jaison 검토 반영 — 요청 3건·권고 1건) |
| **상태** | 🔔 검토 요청 (수정 반영 완료 — Aiden 설계 확정 대기) |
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
- [x] 8. R-21 `text` A=0, 커밋 해시 실제값 기재, task file 상태 🔔 전환 — 초판 A=0 / B=2(파일명 인용 2줄) → 수정 후 **A=0 / B=0**, `c5ddc2ea1`
- [x] 9. `check-R17-DoD` ❌ 0건, PR 생성(base `TeamB_Dev`, `Refs #1657`), `status:draft` — PR [#1660](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1660) 생성, Issue 라벨 `status:draft` 전환(설계 확정 대기)
- [x] 10. Jaison 수정 요청 1 — 마이그레이션 선행 조건·안전 형태·롤백 명시 (§1-2)
- [x] 11. Jaison 수정 요청 2 — `ON CONFLICT` 설계 판단 명시 (§1-2)
- [x] 12. Jaison 수정 요청 3 — R-21 §2 축약 + `r21 text` 재점검: **A=0 / B=0** (§1·§2·§3·§5·§7·§9, [작업 결과])
- [x] 13. Jaison 권고 4 — 타 조직 상세 응답 형태 전제 명시 (§6 #4)
- [x] 14. 수정 반영 커밋 head를 PR 코멘트로 회신 — 반영 커밋 `92f23ae11`, PR 코멘트에 최종 head 기재

## [설계 의견]

> 이 문서는 **목표 상태**만 기술합니다. 실측 상세·계정·절차 서술은 저장소에 기재하지 않습니다(R-21 §2).

### 1. 권장안 — 청구서 경로만 세분 부여

CORPORATE에는 `/shipper`가 아니라 **`/shipper/statements`** 경로를 부여합니다. 목표 상태에서 목록(`/shipper/statements`)·상세(`/shipper/statements/[id]`)만 이 경로에 포함되고, `/shipper/ups-rates`·`/shipper/invoices`는 포함되지 않습니다. 판정 근거는 전수 검색 결과(§8)이며, 현행 동작 실측은 완료했고 상세는 저장소에 기재하지 않습니다(R-21 §2 — Aiden 요청 시 Edward 경유 비공개 전달).

#### 1-1. 코드 기본값 변경 (2파일)

| 파일 | 변경(목표) |
|:--|:--|
| `src/components/finance/statements/page-helpers.ts` (`STATEMENT_ROUTES` 정의 `:39-46`) | `shipper.roles`에 `USER_ROLES.CORPORATE` 추가, `shipper.permission`을 `/shipper/statements`로 한정 |
| `src/lib/auth/rbac.ts` (`STATIC_PERMISSIONS` 정의 `:57`) | `STATIC_PERMISSIONS[CORPORATE]`에 `/shipper/statements` 추가 |

- 진입 판정용 코드 기본값과 메뉴 노출용 DB 설정을 **같은 PR에서 함께** 반영합니다(목표 6).

#### 1-2. DB 설정 변경 (신규 마이그레이션 1건)

**선행 조건(적용 전, Edward 승인·Aiden 경유 읽기)**

- 이 역할의 **허용 행 보유 여부**와 **같은 경로 행의 `is_allowed` 값**을 확인합니다. 확인 값은 저장소에 기재하지 않습니다.
- **허용 행이 1건 이상인 환경**: 아래 1) 적용.
- **허용 행이 0건인 환경**: 아래 2) — DB 행을 추가하지 않습니다(코드 기본값이 목표 상태를 제공). 이 환경에 행을 1건만 추가하면 코드 기본값 적용이 해제되어 다른 메뉴가 누락될 수 있습니다.

**1) 허용 행이 있는 환경 — 경로 1행 추가**

```sql
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.zen_role_permissions
    WHERE role_code = 'CORPORATE' AND is_allowed = true
  ) THEN
    INSERT INTO public.zen_role_permissions (role_code, menu_id, path, is_allowed)
    VALUES ('CORPORATE', 'statements', '/shipper/statements', true)
    ON CONFLICT (role_code, path) DO UPDATE SET is_allowed = true;
  END IF;
END $$;
```

**2) 허용 행이 0건인 환경 — DB 변경 없음**

- 코드 기본값(§1-1)만으로 목표 상태가 성립합니다. 마이그레이션은 조건 미충족으로 아무 행도 만들지 않으며, 재적용에 안전합니다(`UNIQUE(role_code, path)`).

**`ON CONFLICT` 설계 판단 — 수정 요청 2**

- `DO NOTHING`이 아니라 **`DO UPDATE SET is_allowed = true`**를 택합니다. 같은 경로가 `false`로 저장돼 있으면 `DO NOTHING`은 목표 상태를 조용히 미달시키기 때문입니다.
- 갱신 범위는 **이 경로 1행에만** 적용하며 다른 경로의 설정은 건드리지 않습니다.
- 관리자의 거부 설정을 덮는 선택이므로, 적용 전 확인에서 `false` 행이 발견되면 **Edward·Aiden 승인 후** 적용합니다. 대안은 관리자 UI에서 수동 허용으로 전환하고 마이그레이션은 `DO NOTHING`을 유지하는 것이며, 최종 선택은 Aiden 판단입니다.

**롤백 — 적용 전 스냅샷 기준, 해당 1건만 실행**

```sql
-- (a) 적용 전 이 경로 행이 없었던 경우
DELETE FROM public.zen_role_permissions
WHERE role_code = 'CORPORATE' AND path = '/shipper/statements';

-- (b) 적용 전 이 경로 행이 is_allowed=false였던 경우
UPDATE public.zen_role_permissions SET is_allowed = false
WHERE role_code = 'CORPORATE' AND path = '/shipper/statements';
```

- 파일명: `supabase/migrations/<신규 타임스탬프>_task_b417_corporate_statement_permission.sql`. 파일명 충돌 확인 결과는 §8.
- 적용은 Edward 승인 후 `supabase db push`(R-14). 로컬 검증은 `supabase db reset` 후 수행합니다.

### 2. 대안과 비교

| 대안 | 내용 | 판정 |
|:--|:--|:--|
| **A. 경로 세분 부여(권장)** | `/shipper/statements`만 코드·DB에 추가 | 목표 5 충족 — 목록·상세만 추가 허용, 다른 `/shipper` 화면 역할 지정 불변 |
| B. `/shipper` 광역 부여 | CORPORATE에 `/shipper` 추가 | `/shipper` 하위 다른 화면까지 함께 허용되어 **목표 5 위반** |
| C. 가드에 역할 예외 하드코딩 | `guardStatementRoute`에 역할 예외 분기 추가 | 판정 출처가 둘로 갈라져 코드 기본값·DB 설정 일치가 깨짐. **목표 6 위반** |

### 3. 변경 필요/불필요 판정

| 계층 | 파일 | 판정 | 근거(명령 → 건수) |
|:--|:--|:--|:--|
| 페이지 진입 가드 | `src/components/finance/statements/page-helpers.ts` | **변경 필요** | `rg -n 'STATEMENT_ROUTES\|guardStatementRoute'` → 3건 |
| 코드 기본 권한 | `src/lib/auth/rbac.ts` | **변경 필요** | `rg -n 'STATIC_PERMISSIONS\|checkPermission'` → 6건 |
| DB 권한 | `zen_role_permissions` | **변경 필요** | `rg -n 'zen_role_permissions' supabase/migrations` → 31건 |
| 사이드바 | `src/components/layout/NaviSidebar.tsx` | 변경 불필요 | `rg -n 'allowedPaths\|checkPermission'` → 8건 |
| 레이아웃 주입 | `src/app/[locale]/(dashboard)/layout.tsx` | 변경 불필요 | `rg -n 'getPermissionsByRole\|allowedPaths'` → 3건 |
| 미들웨어 | `src/lib/auth/proxy.ts` | 변경 불필요 | `rg -n 'shipper'` → 1건 |
| 조회 서버 액션 | `src/app/actions/finance/billing-statements.ts` | 변경 불필요 | `rg -n 'getBillingStatement(Detail\|List)\|validateUserAction'` → 6건 |
| 변형 서버 액션 | 같은 파일 | 변경 불필요 | `rg -n 'ISSUER_ROLES'` → 2건 |
| Excel 라우트 | `src/app/api/finance/statements/[id]/export/route.ts` | 변경 불필요 | `rg -n 'getUser\|RLS\|rpc\|exportStatementXlsx'` → 4건 |
| RLS | 청구서 SELECT 정책 정의 마이그레이션 2건 | 변경 불필요 | `rg -n 'bill_stmt_select_billed\|bsi_select' supabase/migrations` → 8건 |
| 공용 컴포넌트 | `StatementsList`·`StatementDetail` | 변경 불필요 | `rg -n 'canCreate' src/components/finance/statements/*.tsx` → 3건 |
| 권한 설정 UI 카탈로그 | `src/lib/auth/rbac.ts` `ALL_RESOURCE_PATHS` | 변경 불필요(후속 판단) | 목표 1~7 동작에 영향 없는 범위 — Aiden 후속 판단 |

- 현행 동작 상세는 **실측 완료, 상세 비공개**입니다(R-21 §2). Aiden 요청 시 Edward 경유로 비공개 전달합니다.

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

- 범위는 데이터 정책으로 강제되며 앱에 별도 필터를 추가하지 않습니다(기존 화주 화면과 동일, Ds-11 §4.3 계약 유지).

### 6. 검증 계획 (구현 단계, Aiden 확정 후)

| # | 구분 | 대상 | 단언 |
|:-:|:--|:--|:--|
| 1 | 단위 | `tests/unit/auth/task-b417-corporate-statement-permissions.test.ts` (신규) | `checkPermission('CORPORATE','/shipper/statements')`·`/shipper/statements/<id>` = true. DB 경로 계약을 모사한 `checkPermission('CORPORATE','/shipper/ups-rates', ['/shipper/statements'])`·`/shipper/invoices` = false. `STATEMENT_ROUTES.shipper.roles`에 CORPORATE 포함, `permission === '/shipper/statements'` |
| 2 | 단위(가드) | 같은 파일 — `vi.mock('server-only')`·`next/navigation`·`@/lib/auth/guards` | CORPORATE 프로필로 `guardStatementRoute('shipper')`가 `redirect`를 호출하지 않음. 비대상 역할은 `/dashboard`로 `redirect` |
| 3 | 단위(변형 차단) | `tests/unit/finance/task-b417-corporate-mutation-denied.test.ts` (신규 또는 기존 확장) | `createBillingStatement`·`cancelBillingStatement`·`issueBillingStatement`·`confirmStatementPayment`가 CORPORATE 프로필에서 `permission_denied` 반환 |
| 4 | 통합(RLS) | `tests/integration/task-b417-corporate-statements.test.ts` (신규, 로컬 Supabase) | 자기 조직 `ISSUED`·`CLOSED` 목록 포함, `DRAFT`·타 조직 미포함. 타 조직 상세·Excel은 기존 화주 화면과 **동일한 응답 형태**(비노출)로 맞춘다는 전제. 자기 조직 Excel은 정상 파일 |
| 5 | E2E(R-10) | `tests/e2e/task-b417-corporate-statements.spec.ts` (신규) 또는 `e2e-31` 확장 | CORPORATE 실제 로그인 → `page.goto('/ko/shipper/statements')` 목록·사이드바 메뉴 노출, 상세 이동, Excel 링크 동작, 변형 버튼 0개. 다른 `/shipper` 화면은 **코드·DB 변경 0건**과 단위 테스트의 허용 역할 집합 불변 단언으로 확인(해당 화면 접근 결과는 저장소에 쓰지 않음) |
| 6 | DB | 마이그레이션 적용 후 | 허용 행 보유 환경: 대상 1행 존재. 0건 환경: 0행 + 코드 기본값으로 목표 성립. `supabase db reset` 성공, 재적용 시 무변화 |
| 7 | 회귀 | `npm run test:regression`(R-08) | 전체 PASS(기존 실DB 의존 실패 제외 시 사유 기재) |

**필터 제거 시 FAIL 되돌리기(테스트 결속 확인)**

1. `shipper.roles`에서 CORPORATE를 빼면 #1·#2·#5 목록 단언이 FAIL.
2. `shipper.permission`을 `/shipper`로 되돌리면 CORPORATE static 경로와 불일치하여 #2·#5 진입 단언이 FAIL.
3. DB 행 경로를 `/shipper`로 바꾸면 #1의 `allowedPaths` 모사 단언(`/shipper/ups-rates`·`/shipper/invoices` = false)이 FAIL.

### 7. 리스크·후속

- **DB 설정 누락**: CORPORATE 사이드바 메뉴 노출 목표 미달 — 마이그레이션 누락은 DoD 실패로 간주합니다.
- **코드 기본값 누락**: 청구서 화면 진입 목표 미달 — 코드·DB를 같은 PR에서 함께 반영합니다.
- **적용 전 확인 누락(가장 중요)**: 허용 행이 0건인 환경에 행을 추가하면 다른 메뉴가 누락될 수 있습니다. §1-2 선행 조건·안전 규칙을 반드시 수행합니다.
- **관리자 거부 설정 충돌**: §1-2 판단에 따라 이 경로 1행만 허용으로 갱신합니다. 적용 전 확인에서 `false` 행이 발견되면 Edward·Aiden 승인 후 적용합니다.
- **`ALL_RESOURCE_PATHS` 미등재**: 관리자 권한 설정 UI의 리소스 목록에 이 경로가 보이지 않을 수 있습니다. 목표 동작과 무관하므로 Aiden이 후속 포함 여부를 정합니다.
- **상세 하위 경로**: `/shipper/statements/[id]`까지만 추가 허용 대상이며 그 외 `/shipper/*`는 대상이 아닙니다.
- **Excel 라우트**: 코드·DB 변경 0건. 인증과 데이터 범위로 보호되므로 변경 불필요 판정을 유지합니다.

### 8. R-20 GitNexus 시도 기록

- `tools.opencode.list_mcp_resources({})` → `resources: []`, `templates: []` (MCP 미연결).
- `ls node_modules/.bin | grep -i gitnexus` → 로컬 실행 파일 0건.
- `command -v gitnexus` → 전역 명령 0건.
- 따라서 `gitnexus_impact` 호출과 인덱스 staleness 확인을 수행할 수 없었습니다. 동일 범위를 **전수 검색**으로 대체했습니다.
  - `rg -l 'STATEMENT_ROUTES|guardStatementRoute' src tests` → `src` 9파일, `tests` 0파일
  - `rg -n 'shipper/statements|/shipper/ups-rates|/shipper/invoices' src supabase/migrations` → 6건
  - `rg -n 'zen_role_permissions' supabase/migrations` → 31건
  - `rg -n 'bill_stmt_select_billed|bsi_select' supabase/migrations` → 8건
  - `rg -n 'guardStatementRoute|STATEMENT_ROUTES|page-helpers' tests` → 0건
  - 신규 마이그레이션 파일명 충돌: `ls supabase/migrations | rg -c '^20261203'` → 0건 (전체 326건, 고유 타임스탬프 사용)
- 인덱스 staleness: 도구 미가용으로 확인 불가(위 전수 검색으로 대체).

### 9. Ds-11 반영 시점

- `docs/02_Analysis/ds11/Ds_11_04_Finance_Settlement.md` §4.3 — **API 계약 변경 없음**. 구현 PR에서 "화주 화면 이용 역할에 CORPORATE 포함(목표 상태)" 한 줄만 보강합니다. 서버 액션 시그니처 변경 없음(R-11/R-12).

### 10. 승인 요청 사항

- **Aiden**: 권장안 A 확정 + `status:ready` 전환. 확정 시 구현 PR에서 코드 2파일 + 마이그레이션 1건 + 테스트로 진행합니다.
- **Edward**: DB 마이그레이션 적용 승인(R-14) — 구현 PR에서 로컬 검증 후 반영 절차를 별도 보고합니다.

## [Jaison 검토 반영]

> PR #1660 검토(2026-12-03 18:5x KST) 수정 요청 **3건 + 권고 1건** 반영. R-21 최종 판단은 Aiden 소관입니다.

| # | 요청 | 반영 |
|:-:|:--|:--|
| 1 | 마이그레이션 안전성 — 선행 조건·안전한 형태·롤백 명시 | §1-2 — 적용 전 확인 항목, 허용 행 보유 환경에만 추가(0건 환경 DB 변경 없음), 롤백 2종(삭제/거부 복원) |
| 2 | `ON CONFLICT DO NOTHING` 의미 — 설계 판단 명시 | §1-2 — `DO UPDATE SET is_allowed=true` 선택(이 경로 1행만), 적용 전 `false` 발견 시 Edward·Aiden 승인. 대안 병기 |
| 3 | R-21 §2 축약 | §1·§2·§3·§5·§7·§9에서 현행 동작·조건 서술 제거, 판정·근거 명령·건수만 유지. 상세는 "실측 완료, 상세 비공개"로 대체. `r21 text` 재점검 결과는 [작업 결과] |
| 4 | (권고) 타 조직 상세 응답 형태 전제 | §6 #4 — 기존 화주 화면과 동일한 응답 형태(비노출)로 맞춘다는 전제 명시 |

- 상세 실측 값은 저장소에 쓰지 않았습니다. Aiden 요청 시 Edward 경유로 비공개 전달합니다.

## [작업 결과]

- **산출물**: 설계 의견 §1~§10 — 설계 커밋 `c5ddc2ea1` (task file 단일 파일).
- **권장안**: CORPORATE에 `/shipper`가 아니라 **`/shipper/statements`** 경로만 부여합니다. 코드 2파일(가드 `roles`·`permission`, `STATIC_PERMISSIONS[CORPORATE]`) + 신규 마이그레이션 1행입니다.
- **변경 없음 판정**: 사이드바 컴포넌트·레이아웃 주입·미들웨어·조회/변형 서버 액션·Excel 라우트·RLS·공용 컴포넌트 (근거 §3).
- **검증**: 이번 단계는 **설계 문서 단계**이므로 구현 코드·테스트 실행은 없습니다. 설계 근거는 전수 검색 결과로 §3·§8에 기재했습니다. R-21 `text` 점검: 수정 후 **A=0 / B=0**.
- **수정 반영**: Jaison 요청 3건·권고 1건 — [Jaison 검토 반영] 표. 반영 커밋 `92f23ae11`.
- **다음 단계**: Aiden 설계 확정(`status:ready`) 후 구현 PR에서 코드 2파일 + 마이그레이션 1건 + 단위·통합·E2E 테스트를 반영하고 Ds-11 §4.3에 한 줄 보강합니다.
- **하지 않은 것**: 구현 코드·마이그레이션 파일 생성·기존 화면 수정 없음.

## [발견 이슈]

1. **GitNexus 도구 미가용** — R-20 대체 기록은 §8. 설계 판정은 전수 검색으로 수행했습니다.
2. **권한 설정 UI 카탈로그 미등재** — `ALL_RESOURCE_PATHS`(`src/lib/auth/rbac.ts:128-154`)에 `/shipper/statements`가 없습니다. 관리자 권한 설정 UI에서 이 경로를 항목으로 다루려면 별도 반영이 필요하며, 이번 목표 동작(코드 가드+DB 행)에는 영향이 없습니다. Aiden 후속 판단 사항입니다.
3. **페이지 가드 회귀 테스트 부재** — `rg -n 'guardStatementRoute|STATEMENT_ROUTES|page-helpers' tests` → 0건. 구현 PR에서 신규 단위 테스트로 보강해야 합니다.
4. **레거시 화면 분리** — `/shipper/invoices`는 별도 서버 액션(`src/app/actions/finance/shipper-invoices.ts`)의 자체 역할 목록으로 동작하며 이번 설계 범위 밖입니다. 변경하지 않습니다.

## [구현] (Mike — 담당 변경 Baker → Mike, 2026-12-03 20:18 KST)

> 기존 설계 기록은 삭제하지 않았습니다(`git diff`로 삭제 줄 0건 확인).

- **담당 변경 근거**: Jaison 코멘트(2026-12-03 20:2x) — JSJung 결정. Baker 착수(20:07) 후 인계.
- **WIP 재사용 판단**: Baker의 인수인계 코멘트 미게시 + **원격 브랜치 `feature/teamb-task-b417-corporate-statements-impl` 0건**(`git ls-remote` 20:18/20:27 조회) → 재사용 불가 → 지시대로 **새 브랜치** `feature/teamb-task-b417-corporate-statements-impl-mike` (base `origin/TeamB_Dev` `a891937ce` — "a891937ce 이후" 충족). Baker 워크트리는 삭제하지 않음(지시).
- **산출 파일**:
  - 코드: `src/components/finance/statements/page-helpers.ts` (`shipper.roles`에 CORPORATE 추가 + `permission`을 `/shipper/statements`로 한정) · `src/lib/auth/rbac.ts` (`STATIC_PERMISSIONS[CORPORATE]`에 `/shipper/statements` 추가 — 다른 `/shipper` 경로는 추가 안 함)
  - 마이그레이션: `supabase/migrations/20261203202219_task_b417_corporate_statement_permission.sql` (조건부 `DO $$` 블록 — 허용 행 보유 환경에서만 1행, `ON CONFLICT (role_code, path) DO UPDATE SET is_allowed = true`. 롤백 2종은 파일 상단 주석에 기재. `ls supabase/migrations | grep -c '^20261203'` → 0건 충돌 확인)
  - 테스트: `tests/unit/auth/task-b417-corporate-statement-permissions.test.ts` (TC-417-1·2) · `tests/unit/finance/task-b417-corporate-mutation-denied.test.ts` (TC-417-3)
  - 회귀: `docs/08_Self_Audit/Checklists/regression-items/TASK-B-417_Issue1657_corporate-statements.md` — `npm run check:lrtm` **OK**
  - Ds-11: `Ds_11_04_Finance_Settlement.md` §4.3에 이용 역할 한 줄 보강(R-12)
- **단위 테스트**: **12건 통과** (TC-417-1 5건 · TC-417-2 2건 · TC-417-3 5건)
- **되돌리기 3종 실실행 (FAIL → 원복 PASS 출력)**:
  1. `shipper.roles`에서 CORPORATE 제거 → `Tests 2 failed | 5 passed` → 원복 `Tests 7 passed`
  2. `permission`을 `/shipper`로 복원 → `Tests 2 failed | 5 passed` → 원복 `Tests 7 passed`
  3. DB 행 경로 모사(`/shipper`) → `Tests 1 failed | 6 passed` (ups-rates/invoices 거부 단언 FAIL) → 원복 `Tests 7 passed`
- **R-10 (2026-12-03 20:53~20:58 KST, CORPORATE 시드 계정(시드 스크립트 참조 — 값은 문서에 기재하지 않음), 결과 요약만)**: 로그인 성공 · 사이드바 청구서 메뉴 **노출(Y)** · 목록 열람 **Y**·데이터 표시 **Y**·**생성 버튼 0개** · 다른 `/shipper` 화면(ups-rates) **차단 확인** · 상세 열람 **Y**·**변형 버튼 0개**(발행/취소/입금/삭제) · **Excel 저장 .xlsx 다운로드 성공(크기 양수)** · pageerror **0건**. 원본 증적은 저장소 밖 비공개(검토 후 파기).
- **R-10 사이드바 DB 반영·롤백 한 줄(Jaison 지시 5)**: R-10은 **DB 변경 없이** 코드 기본값만으로 확인했다(마이그레이션은 로컬 격리 인스턴스에서만 적용·정리, 기존 인스턴스 미반영) — 롤백할 행이 없다.
- **권한 설정 화면 저장 방식 한 줄(지시 5)**: `updateRolePermissions`(`src/app/actions/admin/rbac.ts`)은 해당 역할 **전체 삭제 후 신규 삽입(통째로 대체 방식)** — 조회 명령은 `[발견 이슈] #1664`에 기재했으며, 지시대로 **고치지 않았습니다**.
- **회귀(로컬, 최종 실행 2026-12-03 22:26 KST — 통합 테스트 포함 후)**: `Test Files 2 failed | 335 passed | 1 skipped (338)` / `Tests 2543 passed | 1 expected fail | 63 skipped (2607)` — **Tests 실패 0건**. 파일 2건 실패(`task-b360-billing-statements`·`task-b360-excel-export`)는 기존 환경 hook timeout(이전 실행에서도 동일).
  - **실행 구분**: 같은 날 두 번 실행했다 — (a) 21:44 실행 = 통합 테스트 추가 **이전**(`Tests 2544 passed | 1 failed`, 실패 1건은 기존 실DB `taskb359`) → PR 본문의 "2584/1 failed" 표기는 이전 시점 수치의 오기재였음, (b) **22:26 최종 실행 = 통합 테스트 포함 후**(`Tests 2543 passed`, **실패 0건**) → **본 항목과 PR 본문은 이 최종 값을 사용한다**
- **db reset 실측**: Jaison 회신(격리 인스턴스 지시)에 따라 **격리 인스턴스에서 실행·성공** — 상세는 `[작업 결과]`에 기재(이전 "미실행" 기록은 회신 전 시점, **구 기록은 이 줄로 대체**).

## [작업 결과] (구현 — TASK-B-417, Mike)

- **정리 코드 커밋**: `73fe55509` (Jaison 소소한 정리 2건 — ALL_RESOURCE_PATHS 중복 주석 1줄 삭제 + regression-items TC-417-4b 재번호, 2026-12-04 01:43 KST)
- **정정 코드 커밋**: `a66dc0896` (Aiden R-01 정정 — 카탈로그 등재 + 실제 상수 단언 교체 + regression-items)
- **코드 커밋**: `f0fa2b95c`(코드 2파일+마이그레이션+단위 테스트 2+regression-items+Ds-11) → `6f304211a`(통합 테스트 추가) — 문서 커밋과 분리
- **완료 시각**: `2026-12-03 23:17 KST`
- **통합 테스트(설계 §6 #4) 완료**: `tests/integration/task-b417-corporate-statements.test.ts` **5/5 통과** — 자기 조직 ISSUED·CLOSED 포함 / DRAFT 비노출 / 타 조직 비노출 / 타 상세는 기존 화주 화면과 동일 응답 형태(비노출) / 자기 상세 정상.
  - 실측 중 확인한 스키마 제약(구현 반영): `billed_key` GENERATED 미포함 · `tier`는 `AGENCY_TO_SHIPPER`(허용 3값) · `issued_at`(ISSUED/CLOSED) · `paid_amount = total_amount`(CLOSED) · `statement_no` 형식 `ST-YYYYMM-NN-SSSS`.
  - **RLS 구조 확인**: `issuer_org_id`를 자기 org로 두면 `bill_stmt_select_issuer` 정책이 발동해 DRAFT까지 보인다 — 실제 청구서는 플랫폼/대리점이 발행하므로 **PLATFORM org을 발행자로 지정**해 현실과 일치시켰다(설계 §6 #4 전제 충족).
  - 잔여 정리: 실행 전 `ST-202612-01-%` 전체 삭제(상태 트리거 일시 비활성) — 실행마다 랜덤 RUN으로 email·번호 충돌 방지.
- **Aiden R-01 정정 반영 (2026-12-03 23:1x)**:
  - 필수 1: R-10 항목의 시드 계정 식별자 제거 → "CORPORATE 시드 계정(시드 스크립트 참조)" — **이메일 형식 문자열 0건**(`grep` 건수)
  - 필수 2: `ALL_RESOURCE_PATHS`에 `{ path: '/shipper/statements', label: '청구서 (월 차수)' }` **1줄 등재** + 테스트의 항상 참인 단언을 **실제 `ALL_RESOURCE_PATHS` import 단언**으로 교체(TC 1건). **되돌리기 실실행**: 1줄 제거 → `Tests 1 failed | 6 passed`(FAIL) → 원복 → `Tests 7 passed`(PASS)
  - 회귀: 교체 후 관련 단위 7건 통과
- **격리 인스턴스 실측 (Jaison 회신 지시 2·3 그대로)**:
  - 기존 인스턴스(`ZENITH_LMS_001`) **미접근** — `db reset`·`--fix`·프로젝트 미지정 `stop` 전부 미수행
  - 격리 인스턴스 `ZENITH_LMS_417_ISO`: `config.toml` 프로젝트 ID·전 포트(54321/54322/54320/54329/54323/54324/54327/8083)를 로컬에서만 변경 → `supabase start --exclude storage,imgproxy,vector,logflare --ignore-health-check`(storage·vector unhealthy 대응) → **`supabase db reset` 처음부터 적용 성공**(마이그레이션 `20261203202219` 포함 전부 적용) → **같은 마이그레이션 두 번째 psql 적용 exit 0, 행 변화 없음(대상 행 1건 / CORPORATE 전체 9건 → 1·9로 동일 = 무변화 일치)**
  - 격리 인스턴스만 `supabase stop` → `git checkout supabase/config.toml` 원복(**잔재 0**, `git diff --stat`에 `config.toml` 없음 — 커밋하지 않음)
  - **전후 증명**: 시작 전·종료 후 기존 컨테이너 **12개 계속 실행**, 기존 DB 오더 행 수 **동일**(값 미기재)
  - storage·vector unhealthy는 격리 인스턴스의 헬스체크 문제로 `--exclude`/`--ignore-health-check`로 우회 — **db reset(마이그레이션 적용)에는 영향 없음**(postgres 정상 응답 확인)
- **Baker WIP 줄 단위 대조 (읽기 전용)**: Baker 워크트리(`ZENITH_LMS-worktrees/baker`)의 미커밋 3파일과 비교 — **SQL 본문 완전 동일(diff 없음)**, 코드 2파일도 **핵심 변경 동일(permission 한정 + CORPORATE 추가 + STATIC_PERMISSIONS 추가), 차이는 Mike의 주석만** → 양쪽 다 설계 §1-1·§1-2와 일치, 채택은 Mike 구현(주석 포함)으로 진행(교차 검증 완료)
- **회귀(로컬)**: `Test Files 1 failed | 335 passed | 1 skipped (337)` / `Tests 1 failed | 2584 passed | 1 expected fail | 16 skipped (2602)` — 실패 1건은 기존 실DB `tests/unit/migrations/taskb359-billing-statement-db.test.ts`
- **R-21**: `branch` A=0 / B=0
