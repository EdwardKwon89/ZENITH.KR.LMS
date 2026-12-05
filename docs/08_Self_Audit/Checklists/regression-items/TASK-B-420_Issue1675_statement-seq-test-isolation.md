# [TASK-B-420] 청구서 DB 테스트의 카운터 삭제 범위 격리 (Issue #1675)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-420 / [#1675](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1675) |
| **팀 / 작성일** | Team B (Baker) / 2026-12-04 |
| **대상 모듈 (231 연동)** | `tests/unit/migrations/taskb359-billing-statement-db.test.ts` — 카운터 삭제 범위를 테스트 전용 연도(2088)로 격리. 제품 코드·마이그레이션 변경 0 |
| **검증 차원 (231 D1~D9)** | D1, D6 |
| **범위 밖** | 번호 생성 함수, 청구서 RPC, 마이그레이션, 제품 코드 |

**2026-12-04, Baker** — `cleanupFixture()`가 `zen_billing_statement_seq`의 2026년 행을 전부 삭제해, 테스트가 만들지 않은 카운터까지 지우던 문제(DEF-B-174 원인 후보)를 수정했다. 카운터를 쓰는 케이스를 **테스트 전용 연도 2088**(`period_year` 허용 범위 2000~2100, 2099 직접 INSERT 거부 케이스와 비충돌)로 옮기고, 정리도 2088년 행으로만 한정했다. 기존 권한·상한·충돌·상태 전이 판정은 그대로 유지한다.

| ID | 검증 내용 | 기대 결과 | 테스트 위치 |
| :-- | :-- | :-- | :-- |
| TC-420-1 | 카운터 삭제 범위 격리 | `cleanupFixture`가 `period_year=2088` 행만 삭제하고, 테스트 밖 2026년 행은 실행 전후 동일 | `tests/unit/migrations/taskb359-billing-statement-db.test.ts` |
| TC-420-2 | 기존 판정 유지 | 채번 형식·차수·정규화·동시성·RLS 3경로·상태 전이·UNIQUE 등 기존 36건 PASS | 동일 파일 |
| TC-420-3 | 전후 비교·되돌리기 | 2026년 카운터 행 1건: 수정 전 코드 실행 시 삭제, 수정 후 코드 실행 시 유지(로컬 DB 조회 실측) | 로컬 DB 조회(수동 확인) |

**회귀**: `npm run test:regression` 결과와 `npm run check:lrtm` 결과는 PR 본문·task file에 원문으로 기재합니다.
