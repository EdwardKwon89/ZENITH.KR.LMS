# [TASK-B-423] 청구서 목록 조회 버튼·서버 조건 조회·페이지 나누기 (Issue #1686)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-423 / [#1686](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1686) |
| **팀 / 작성일** | Team B (Baker) / 2026-12-05 |
| **대상 모듈 (231 연동)** | `StatementsList`(3경로 공통) · `getBillingStatements` · `getBillingStatementTargets` · `statement-period` · `statement-target` |
| **검증 차원 (231 D1~D9)** | D1(값), D3(경계), D4(서버 질의), D6(실DB), D7(다국어 문구) |
| **범위 밖** | RLS 정책·마이그레이션·역할별 버튼·Excel 경로(변경 없음) |

**2026-12-05, Baker** — 청구서 목록의 조건(범위·대상·기간·상태)과 페이지를 **서버 질의**로 옮기고, 「조회」 버튼을 눌렀을 때만 적용하도록 바꿨다. 첫 진입은 KST 정산 연월 기준 최근 3개월이며, 기존 500건 상한을 없애고 페이지 크기 50건·전체 건수·현재 페이지를 표시한다. 「대상」 선택지는 현재 페이지가 아니라 볼 수 있는 전체에서 1,000행 배치 반복으로 만든다. 아래 테스트는 **수정 전 코드에서 FAIL**하고 수정 후 PASS하는 값 단언 회귀 테스트다(존재 여부만 보는 `toContain` 단독 단언 없음).

| ID | 검증 내용 | 기대 결과 (값 단언) | 테스트 위치 |
| :-- | :-- | :-- | :-- |
| TC-423-P | 최근 3개월 기본 기간(KST·연도 경계) | 2026-12-05 → 2026-10~2026-12 / 2027-01 → 2026-11~2027-01 / UTC 12-31T16:00Z → 2027-01 | `tests/unit/finance/statement-period.test.ts` |
| TC-423-T | 「대상」 값 인코딩/파싱 | `ORG:<uuid>`·`ADHOC:<name>` 왕복, 빈 값·형식 오류는 `null` | `tests/unit/finance/statement-target.test.ts` |
| TC-423-1 | 「조회」 전 목록 불변·조회 시 조건 적용 | 조회 전 `getBillingStatements` 미호출, 조회 후 `scope/status/기간/page:1` 전달 | `tests/unit/components/statements/task-b423-statements-list-search.test.tsx` |
| TC-423-2 | 시작 연월 > 종료 연월 | 조회하지 않고 안내 문구 표시(`getBillingStatements` 미호출) | 동일 파일 |
| TC-423-3 | 결과 0건 문구 | `—` 대신 "조건에 맞는 청구서가 없습니다" | 동일 파일 |
| TC-423-4 | 전체 51건 페이지 나누기 | 1/2 페이지 표시, 다음 페이지는 `page:2` 질의, 마지막에서 다음 버튼 비활성 | 동일 파일 |
| TC-423-5 | 로딩 중 중복 조회 방지 | 연속 클릭에도 서버 호출 1회 | 동일 파일 |
| TC-423-6 | 조회 실패 표시·기록 | `role="alert"` 문구 + `logger.error('[StatementsList] search failed', …)` | 동일 파일 |
| TC-423-7 | 「대상」 전체 선택지·전달 값 | 현재 페이지 밖 선택지 표시, 조회 시 인코딩 값(`target`) 전달 | 동일 파일 |
| TC-423-S | 실DB 서버 조건·페이지·대상 전체 수집 | 기간 1005건 total, 1페이지 50건, 21페이지 5건(오래된 순), 동일 조건 재조회 순서 동일, DRAFT 1000/ISSUED 5, ADHOC 대상 1건, 전 기간 1007건 최신순, 대상 선택지 1007개(현재 페이지 밖 포함) | `tests/integration/task-b423-statement-list-paging.test.ts` |
| TC-361-05 | 기존 목록 회귀(조회 버튼 계약으로 갱신) | 선택만으로 목록 불변, 조회 후 서버 결과로 갱신 | `tests/unit/components/statements/statements-list.test.tsx` |
| TC-361-07 | 기존 취소 회귀(재조회 계약으로 갱신) | 취소 확정 후 서버 재조회로 행·건수 갱신 | 동일 파일 |

**수정 전 FAIL 근거**: 수정 전 `StatementsList`에는 「조회」 버튼·기간 입력·페이지 UI가 없고 조건을 클라이언트에서 즉시 필터링했으므로 TC-423-1~7은 요소/값을 찾지 못해 FAIL한다. 수정 전 `getBillingStatements`에는 기간·범위·대상·페이지 인자가 없고 `.limit(500)`이 있어 TC-423-S의 total(1005)·21페이지·대상 1007개 단언이 FAIL하며, `getBillingStatementTargets` 자체가 없어 import 단계에서 FAIL한다. `statement-period`/`statement-target` 모듈도 수정 전에는 존재하지 않는다.

**정리**: 실DB 테스트는 실행마다 새 ADMIN 조직을 만들고, 만든 1007건만 `issuer_org_id` 기준으로 삭제한 뒤 조직·프로필·유저를 정리한다(ISSUED 삭제는 정리 중에만 상태 트리거 비활성). 시드·다른 조직 데이터는 건드리지 않는다.

**회귀**: `npm run test:regression` 결과와 `npm run check:lrtm` 결과는 PR 본문·task file에 원문으로 기재한다.
