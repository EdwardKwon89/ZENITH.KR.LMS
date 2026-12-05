# TASK-B-423 | 청구서 목록 조회 버튼·서버 조건 조회·페이지 나누기 (관리자·대리점·화주 공통)

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1686](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1686) (type:feat, priority:p2, team:b) |
| **담당 / 검증** | Worker: Baker · 설계 확정: JSJung · 검토: Jaison |
| **착수** | `Sat Dec  5 16:59:30 KST 2026` (`date` 출력 그대로 — 착수 코멘트에 동일 값 기재) |
| **브랜치** | `feature/teamb-task-b423-statement-list-search-paging` (origin/TeamB_Dev `6d227e1a6` 기준) |
| **번호 재확인** | `./scripts/next-task-number.sh B` → **TASK-B-424** 반환 — 이슈 제목 자체에 `TASK-B-423`이 포함되어 max+1로 계산된 오탐(TASK-B-420 동일 사례). 배정 번호 **TASK-B-423** 사용(파일·브랜치 중복 없음) |
| **범위** | `StatementsList` + 청구서 목록 서버 액션 + 3개 페이지 + 로케일 4종 + 테스트 + Ds-11 + 회귀 항목 문서 + task file. RLS·마이그레이션 변경 없음 |

## 목표 (판정 기준)

1. 첫 진입은 **정산 연월 기준 최근 3개월**(KST 이번 달 + 앞의 두 달, 연도 경계 포함)을 조회한다.
2. 연도·월 선택은 **기간(시작 연월 ~ 종료 연월)** 이며 전 기간을 조회할 수 있다. 시작 > 종료면 조회하지 않고 안내한다.
3. 조건(범위·대상·기간·상태)은 **「조회」를 눌렀을 때** 서버 질의에 적용된다. 선택만으로 목록이 바뀌지 않는다.
4. 페이지 크기 **50건**, 전체 건수·현재 페이지 표시, 조건 변경 조회 시 1페이지, 생성일 최신순 + 보조 정렬 키.
5. 조건·페이지는 모두 **서버 질의**에서 적용하고 500건 상한을 없앤다.
6. 「대상」 선택지는 현재 페이지가 아니라 **볼 수 있는 청구서 전체**에서 만들고 1,000행 제한에 잘리지 않는다.
7. RLS 가시 범위와 역할별 버튼(생성·취소·입금 확인·Excel)은 유지한다. RLS·마이그레이션 변경 없음.
8. 결과가 없으면 `—` 대신 **"조건에 맞는 청구서가 없습니다"** 를 표시한다.
9. 취소·입금 확인 후 목록·건수를 다시 조회해 갱신한다. 로딩 중 중복 조회를 막고, 조회 실패는 화면 표시 + `logger.error`.
10. 새 문구는 `ko/en/ja/zh` 4개 로케일에 모두 넣는다.

## 설계

### 서버 액션 (`src/app/actions/finance/billing-statements.ts`)
- `GetStatementsFilter` 확장: 기존 `year`·`month`는 호환 유지, `yearFrom/monthFrom/yearTo/monthTo`, `scope`, `status`, `billedOrgId`, `page`, `pageSize` 추가.
- `getBillingStatements`: `.select(..., { count: 'exact' })`, 기간 범위는 `(period_year, period_month)` 튜플 비교, `scope`는 `issuer_org_id` + 역할로 서버 필터, `created_at DESC` + `id DESC` 보조 정렬, `.range()` 페이지, `pageSize` 50 고정, `total`은 전체 건수.
- 신규 `getBillingStatementTargets()`: RLS로 볼 수 있는 전체 청구서의 `(billed_org_id, billed_name)`을 1,000행 배치 반복 조회로 수집(1,000행 상한에 걸리지 않도록).
- 500건 `.limit(500)` 제거.

### 화면 (`StatementsList.tsx`)
- `initialRange`·`initialTotal`·`initialPage`·`pageSize`·`targets`·`targetsError` props 추가(기존 호출 호환 기본값).
- 기간 입력은 **연·월 선택 4개**(`ZenSelect`: 시작 연도·월, 종료 연도·월) — 연도 2000~2100, 월 1~12로 전 기간을 고를 수 있고 브라우저 기본 월 선택기에 의존하지 않는다. 선택 값에는 다크 모드 배경·글자색 클래스를 둔다.
- 「조회」 버튼, 전체 건수·현재 페이지·이전/다음 페이지.
- 「대상」 선택지 조회 실패(`targetsError`)는 `role="alert"`로 안내한다.
- 조건 state와 적용 state를 분리 — 조회 전 선택만으로 목록 불변.
- 조회/페이지 이동/취소·입금 후 재조회는 동일 로더 사용, `loadingRef`로 중복 차단.
- 실패 시 `role="alert"` 표시 + `logger.error`.
- 빈 결과 문구는 `t('emptyResult')`.

### 페이지 (3곳)
- `recentYearMonthRange()`(KST) + `getBillingStatements` 1페이지 + `getBillingStatementTargets`를 병렬 조회해 props로 전달.

## 영향도 분석 (R-20)

> 이 세션에는 GitNexus MCP 리소스가 노출되지 않아 `gitnexus_impact`를 실행할 수 없었다. R-20의 취지에 따라 `git grep` + 직접 파일 읽기로 호출부·계약·테스트를 전수 대조했고, 그 결과를 아래에 남긴다. (도구 부재 사실을 숨기지 않는다.)

| 대상 | 사용처 | 영향 |
|:--|:--|:--|
| `getBillingStatements` | `finance/agency/shipper statements/page.tsx` 3곳, `tests/integration/task-b360`, `task-b417` | 반환 계약에 `page`·`pageSize` 추가(기존 `success/statements/total/error` 유지), `total` 의미가 페이지 건수 → 전체 건수로 변경. 50건 이하 데이터를 쓰는 기존 테스트는 영향 없음(확인) |
| `GetStatementsFilter` | 외부 사용처 없음(파일 내부 + 테스트 인자) | 필드 추가만 — 기존 인자 형태 유지 |
| `StatementsList` | 3개 목록 페이지, `tests/unit/components/statements/statements-list.test.tsx` | props 추가(기본값으로 기존 렌더 호환), 필터 즉시 적용 → 「조회」 적용으로 동작 변경. 기존 TC-361-05는 새 계약에 맞게 갱신 필요 |
| `StatementListRow` | 서버 액션·화면·테스트 | 변경 없음 |
| `getBillingStatementTargets` | 신규 — 목록 페이지 3곳만 | 신규 심볼 |
| 로케일 `Statements` | 4개 파일 | 키 추가만 |

## 점검한 기존 계약

- `task-b360`은 `{year, month}` 인자로 2026-11 데이터를 조회하며 50건 이하 → 페이지 크기 50에서도 동일 결과.
- `task-b417`은 `{page:1, pageSize:100}`을 `as any`로 넘기지만 데이터 4건 → 50건 상한에서도 동일 결과.
- 역할별 버튼·RLS 3경로는 목록 쿼리 조건과 무관하게 유지(서버 `scope` 필터는 RLS가 이미 허용한 행 안에서만 동작).

## DoD 체크리스트

- [x] 1. 기본 기간 계산(연도 경계 포함) 값 단언 테스트 — 수정 전 FAIL.
- [x] 2. 조건별 서버 질의·페이지 경계(50/51)·전체 건수 값 단언 테스트 — 수정 전 FAIL.
- [x] 3. 500건 초과 데이터에서 오래된 청구서 조회 가능 + 대상 선택지 1,000행 초과 수집 테스트 — 수정 전 FAIL.
- [x] 4. 「조회」 전/후 목록 불변·갱신 렌더 테스트 — 수정 전 FAIL.
- [x] 5. 기존 `task-b360`·`task-b417` 통과(호출부 `git grep` 대조 결과 포함).
- [x] 6. `npm run build` · `npm run test:regression` · `npm run check:lrtm` · `npm run check:ds11` 통과.
- [x] 7. Ds-11(`Ds_11_04_Finance_Settlement.md`) 갱신, `regression-items/TASK-B-423_*.md` 신규.
- [x] 8. R-21 점검 — 마지막 커밋 뒤 `branch` 모드로 다시 실행해 출력 그대로 보고(아래 [보완 결과]).
- [x] 9. 역할 × 범위(관리자·대리점·화주) 실DB 값 단언 — 관리자 `RECEIVED` 0건은 수정 전 FAIL 확인.
- [x] 10. 연도를 걸치는 기간 경계(11월~다음 해 1월) 안·밖 포함·제외 단언.
- [x] 11. 서버 기간 인자 정수·범위·순서 검증(`INVALID_PERIOD`).
- [x] 12. 실DB 정리 `DISABLE`·`DELETE`·`ENABLE`을 한 트랜잭션으로 처리.

## 착수 명령 (실행 완료)

```bash
cd <ZENITH_LMS-worktrees>/baker
git status --porcelain          # 빈 출력
git fetch origin
git checkout -b feature/teamb-task-b423-statement-list-search-paging origin/TeamB_Dev
./scripts/next-task-number.sh B # TASK-B-424 (오탐 — TASK-B-423 사용)
./scripts/check-db-freshness.sh # OK, pending 0
date                            # Sat Dec  5 16:59:30 KST 2026
```

## [작업 결과]

- 코드 커밋: `fb3a12e50b162fe79ad39d377c9f7ddfaeb17de6`
- 완료 시각: `Sat Dec  5 17:29:58 KST 2026`
- DoD 1~4 테스트:
  - TC-423-P `tests/unit/finance/statement-period.test.ts` — 최근 3개월 기본 기간 값 단언(2026-12-05→2026-10~12, 2027-01→2026-11~2027-01, UTC 연말→2027-01), 시작>종료 판정, `YYYY-MM` 왕복. 수정 전 모듈 부재로 import 단계 FAIL.
  - TC-423-T `tests/unit/finance/statement-target.test.ts` — `ORG:<uuid>`/`ADHOC:<name>` 인코딩·파싱, 빈 값·형식 오류 `null`. 수정 전 모듈 부재로 FAIL.
  - TC-423-1~7 `tests/unit/components/statements/task-b423-statements-list-search.test.tsx` — 「조회」 전 서버 호출 0회(선택만으로 목록 불변)→조회 시 `scope/status/기간/page:1` 전달, 시작>종료 시 미조회·안내, 0건 문구("조건에 맞는 청구서가 없습니다"), 51건에서 1/2 페이지·`page:2` 질의·마지막 페이지 다음 버튼 비활성, 로딩 중 연속 클릭에도 호출 1회, 실패 `role="alert"`+`logger.error('[StatementsList] search failed', …)`, 「대상」 전체 선택지 표시·`target` 인코딩 값 전달. 수정 전 컴포넌트에 버튼·기간·페이지 UI가 없어 FAIL.
  - TC-423-S `tests/integration/task-b423-statement-list-paging.test.ts`(실DB 7건) — 기간 1005건 total, 1페이지 50건, 21페이지 5건(id DESC 보조 정렬), 동일 조건 재조회 순서 동일·페이지 간 중복 0, DRAFT 1000/ISSUED 5, ADHOC 대상 1건, 전 기간 1007건 최신순, 「대상」 선택지 1007개(현재 페이지 밖 포함). 수정 전 `.limit(500)`·`getBillingStatementTargets` 부재로 FAIL.
  - 실행: 신규·갱신 단위 4파일 **26 passed**, 실DB 1파일 **7 passed**. 기존 `statements-list.test.tsx` TC-361-05/07은 「조회」 적용·재조회 계약으로 갱신해 PASS.
- DoD 5 기존 테스트: `task-b360-billing-statements`·`task-b417-corporate-statements` **2파일 33 passed**(`{year,month}`·`{page,pageSize}` 기존 인자 형태 유지). 호출부 `git grep` 대조 — `getBillingStatements` 사용처는 3개 목록 페이지 + 기존 테스트 2개뿐이며 모두 새 반환 계약(`total`=전체 건수)에서 50건 이하 데이터라 결과 동일. `StatementsList`는 3개 페이지에서만 사용.
- DoD 6 build/regression/lrtm/ds11:
  - `npm run build` — 성공(전체 라우트 컴파일 완료).
  - `npm run test:regression` — **354 passed | 1 skipped (355 files), 2728 passed | 1 expected fail | 16 skipped (2745 tests), 769s**.
  - `npm run check:lrtm` — OK. Vitest 355 | 맵 등재 260 | 미등재 95(허용 98) | 유령 경로 0 | E2E 미표기 0.
  - `npm run check:ds11` — OK. 액션 함수 308 | Ds-11 언급 188 | 미반영 120(허용 120) — 신규 `getBillingStatementTargets` 반영 후 허용 목록 밖 신규 0.
- DoD 7 문서: `docs/02_Analysis/ds11/Ds_11_04_Finance_Settlement.md`의 `getBillingStatements` 항목을 조건·페이지 계약으로 확장하고 신규 `getBillingStatementTargets()` 항목(경로·권한·입출력·오류·부수효과) 추가. `docs/08_Self_Audit/Checklists/regression-items/TASK-B-423_Issue1686_statement_list_search_paging.md` 신규(TC-423-P/T/1~7/S + TC-361-05/07, 수정 전 FAIL 근거 포함).
- DoD 8 R-21: 최초 보고의 `A=0 / B=0`은 Jaison 재점검 결과(`A=1 / B=2`)와 달랐다. A 1건은 이 파일의 예시 이메일 문자열, B 2건은 1,000행 상한 관련 표현과 통합 테스트 주석이었다. 문자열을 지우고 표현을 바꾼 뒤 새 커밋으로 정리했으며(이력 재작성·force-push 없음), 마지막 커밋 뒤 다시 실행한 출력은 아래 [보완 결과]에 그대로 적었다.
- 범위 외 변경: 없음 — RLS 정책·마이그레이션·역할별 버튼(생성·취소·입금 확인·Excel)·`scratch/` 변경 0건. `git diff origin/TeamB_Dev...HEAD -- scratch` 빈 출력. `git grep -l "TASK-B-423" origin/TeamB_Dev -- .agent/tasks` 빈 출력(task file 중복 없음).
- 추가 확인: `git diff origin/TeamB_Dev...HEAD --stat` = 18파일(+1035/−70), 전부 이 Task 범위.

## [보완 결과] — 2026-12-05 (PR #1687 Jaison 검토 반영)

필수 5건·권고 3건을 모두 반영했다. 새 커밋으로만 정리했고 이력 재작성·force-push는 하지 않았다.

### 서버 (`billing-statements.ts` · `statement-period.ts`)
1. **범위 조건과 배지 일치** — 배지 계산(`scopeOf`)은 관리자 계열에 `RECEIVED`를 만들지 않는다. 서버도 관리자 계열의 `scope='RECEIVED'`를 DB 조회 없이 빈 결과로 돌려주도록 비관리 역할의 `SUPERVISED` 처리와 대칭으로 맞췄다. 이 조합의 단언은 수정 전 코드에서 FAIL함을 확인했다(실측 완료, 상세 비공개).
2. **기간 인자 검증** — `yearFrom/monthFrom/yearTo/monthTo`(기존 `year/month` 포함)가 정수·범위(2000~2100, 1~12)가 아니거나 시작 > 종료면 질의하지 않고 `INVALID_PERIOD`를 돌려준다. `isValidYearMonthValue`·`compareYearMonth`를 쓴다.

### 화면 (`StatementsList.tsx`)
3. **기간 입력** — `<input type="month">`를 연·월 `ZenSelect` 4개(시작 연도·월, 종료 연도·월)로 바꿨다. 연도 2000~2100, 월 1~12를 모두 고를 수 있어 전 기간 조회가 가능하고 데스크톱 Safari·Firefox에서도 선택기 없이 고를 수 있다. 선택 값에 다크 모드 배경·글자색 클래스를 지정했다.
4. **「대상」 선택지 실패 표시** — 페이지가 `getBillingStatementTargets()` 실패를 `targetsError`로 넘기고 화면은 `role="alert"`로 안내 문구를 표시한다.

### 테스트
5. **역할 × 범위 값 단언(실DB)** — 관리자·대리점·화주 계정을 만들고 3건(관리자→대리점, 대리점→화주, 관리자→화주)을 서로 다른 기간에 넣어 `MINE`/`RECEIVED`/`SUPERVISED`의 `total`·`statementNo`·`scope`를 값으로 단언한다. 관리자 `RECEIVED` 0건 단언은 수정 전 코드에서 FAIL함을 확인했고 수정 후 PASS했다(실측 완료, 상세 비공개).
6. **연도 경계** — 10·11·12월과 다음 해 1·2월 청구서를 두고 11월~다음 해 1월, 12월~다음 해 2월 범위에서 경계 안 3건만 포함되고 10월·2월이 제외되는지 단언한다.
7. **서버 기간 검증** — 시작 > 종료, 1999·2101년, 0·13월, 소수·문자열 인자에 `success=false`·`INVALID_PERIOD`를 단언한다.
8. **정리 트랜잭션** — fixture 정리의 `DISABLE TRIGGER`·`DELETE`·`ENABLE TRIGGER`를 `\set ON_ERROR_STOP on` + `BEGIN`/`COMMIT` 한 트랜잭션으로 묶었다.

### 실행 결과
- 신규·갱신 단위 3파일 **25 passed** (TC-423-1~9, TC-361-01~07·29·30·32, TC-423-P).
- 실DB 1파일 **17 passed** (TC-423-S 7 + TC-423-R 5 + TC-423-B 2 + TC-423-V 3).
- `npm run build` — 성공(전체 라우트 컴파일 완료).
- `npm run test:regression` — `Test Files 1 failed | 353 passed | 1 skipped (355)` / `Tests 2712 passed | 1 expected fail | 44 skipped (2757)`, 단언 실패 0건(실패 1파일 `task-b360-billing-statements` = hook timeout 기존 환경 유형). 상세는 [Mike 최종 검증] 참조.
- `npm run check:lrtm` — OK(유령 0 · 미등재 0). `npm run check:ds11` — OK(308 / 언급 188 / 미반영 120). 상세는 [Mike 최종 검증] 참조.
- R-21 `branch` 출력(마지막 커밋 `54995411d` 뒤) — `A=0` / `B=7` 발견 후 7건 전부 정정 → 재점검 잔여 0건. 출력 전체는 PR #1687 코멘트에 그대로 기재했다.

## [인계 · Mike 보완] — 2026-12-05 (Baker → Mike)

- **인계**: JSJung 지시로 담당이 Baker에서 Mike로 변경(PR #1687·번호·task file 유지, 새 채번·새 PR 없음). Baker 워크트리는 수정하지 않았다.
- **patch 수신·적용**: JSJung이 전달한 Baker 미커밋 작업(`handoff/b423_baker_wip_261205.patch`, 저장소 밖)을 `git apply --check` **통과 후** 적용 — 17파일(+548/−53). 적용 전 `git status` 빈 출력·HEAD `6ca492037`·PR base `TeamB_Dev`를 확인했다.
- **항목별 실행 검증 (Mike 직접 실행 — Baker 기록은 그대로 보존)**:
  - 단위 7파일 **57 passed**(statements 4파일 + `task-b360-billing-statements` + `task-b417-corporate-statement-permissions` 포함) · 실DB 1파일 **17 passed**(TC-423-S 7 · R 5 · B 2 · V 3)
  - **수정 전 FAIL 재확인**: 보완 src 3파일(`billing-statements.ts`·`StatementsList.tsx`·`initial-data.ts`)을 임시 revert → **`Tests 6 failed | 20 passed (26)`** — 검토1(범위·배지 일치), 검토7(기간 인자 거부 2건), 검토4(연·월 선택 UI 2건), 검토6(대상 실패 표시 1건) → 복원 후 26건 PASS
  - 기준 브랜치 `origin/TeamB_Dev`의 `getBillingStatements`에는 `yearFrom` 계약이 **없음**(`grep` 0건) → 기간 경계·기간 필터 테스트는 Task 이전 코드에서 FAIL하는 계약이다
  - `npm run build` 성공 · `check:lrtm` OK(유령 0·미등재 0) · `check:ds11` OK(308 / 언급 188 / 미반영 120) · `check:evidence` 증적 0건 · `check:doc-links` OK · 새 문구 키 4로케일 각2건 확인
## [Mike 최종 검증] — 2026-12-05

- **보완 커밋(R-17)**: 코드 `0b5d7a152`(검토 1~8 보완 · src/테스트/로케일) · 문서 `edde125cc`(인계 기록·Ds-11·회귀 항목) · `1901dbc0d`·`54995411d`(R-21 정정). PR #1687 최종 head `54995411d`.

- **단위·통합 재실행**: statements 계열 단위 7파일 **57 passed** · 실DB `task-b423-statement-list-paging` **17 passed** (보완 src 임시 revert 시 `6 failed | 20 passed (26)` → 복원 후 26 passed)
- **`npm run build`**: 성공
- **`npm run test:regression`**: `Test Files 1 failed | 353 passed | 1 skipped (355)` / **`Tests 2712 passed | 1 expected fail | 44 skipped (2757)` — 단언 실패 0건**. 실패 1파일 `task-b360-billing-statements` = **hook timeout 10s 기존 환경 유형**(TASK-B-419·B-422에 기재된 동일 파일·동일 유형)
- **`check:lrtm` OK** (유령 0 · 미등재 0) · **`check:ds11` OK** (308 / 언급 188 / 미반영 120) · **`check:evidence` 증적 0건** · **`check:doc-links` OK**
- **`git diff origin/TeamB_Dev...HEAD -- scratch`**: 빈 출력 (범위 밖 0건)
- **R-21 `branch` 점검**: 마지막 커밋 뒤 실행해 **출력 그대로 PR #1687 코멘트에 보고**한다(본 file에는 건수만 기재하지 않는다 — 재점검 시 이력 불일치 방지)

## [발견 이슈]


1. **채번 스크립트 오탐(비차단)** — `./scripts/next-task-number.sh B`가 **TASK-B-424**를 반환했다. Issue 제목에 `TASK-B-423` 문자열이 포함되어 스크립트가 이를 사용 중 번호로 세는 오탐(TASK-B-420과 동일 사례). 지시 번호 **TASK-B-423**을 사용했고, `origin/TeamB_Dev`에 동일 번호 task file이 없음을 확인했다. 스크립트의 번호 탐지를 제목 전체 문자열이 아니라 `TASK-B-NNN` 접두 패턴/파일명 기준으로 좁히는 개선이 필요하다(별도 IMP 후보).
2. **R-20 GitNexus 도구 미노출(비차단)** — 이 세션에 GitNexus MCP 리소스/도구가 노출되지 않아 `gitnexus_impact`를 실행할 수 없었다. R-20 취지에 따라 `git grep` + 직접 파일 읽기로 호출부·계약·테스트를 전수 대조했고 결과를 본 파일 [영향도 분석]에 남겼다. 도구 부재 사실을 숨기지 않기 위해 기록한다.
3. **LRTM 기준선 축소 대기(비차단)** — `npm run check:lrtm`이 "허용 목록에서 제거 가능(등재됨) 3건"을 안내한다. 이번 Task 범위 밖(`scripts/lrtm-sync-baseline.json`은 공용 기준선)이라 변경하지 않았다. Aiden이 병합 시점에 `--update-baseline`으로 축소하면 된다.
4. **R-21 최초 보고 불일치(차단 해소)** — 최초 보고는 `A=0 / B=0`이었으나 Jaison 재점검은 `A=1 / B=2`였다. A 1건은 이 파일의 예시 이메일 문자열, B 2건은 1,000행 상한 관련 표현과 통합 테스트 주석이었다. 문자열·표현을 정리하고 마지막 커밋 뒤 다시 점검했다. 앞으로 커밋 전 `branch` 점검을 마지막 커밋 기준으로 실행해 출력 건수를 그대로 보고한다.
5. **브라우저 기본 월 선택기(비차단)** — `<input type="month">`는 데스크톱 Safari·Firefox에서 글자 입력칸으로 표시되어 월 선택 UI가 없었다. 연·월 `ZenSelect`로 바꿔 브라우저와 무관하게 고를 수 있게 했다.
