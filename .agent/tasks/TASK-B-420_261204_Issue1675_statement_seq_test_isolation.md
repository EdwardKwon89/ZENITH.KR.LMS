# TASK-B-420 | 청구서 DB 테스트의 카운터 삭제 범위 격리 (DEF-B-174 원인 후보)

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1675](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1675) (type:fix, priority:p2, team:b) |
| **담당 / 검증** | Worker: Baker · Auditor: Jaison(범위·병합), Aiden(압축 R-01) |
| **착수** | `Fri Dec  4 18:52:30 KST 2026` (`date` 출력 그대로 — 착수 코멘트에 동일 값 기재) |
| **브랜치** | `feature/teamb-task-b420-statement-seq-test-isolation` (origin/TeamB_Dev `b7afc5a89` 기준) |
| **번호 재확인** | `./scripts/next-task-number.sh B` → **421** 반환 — 이슈 제목 스캔 오탐(#1675 제목 자체에 `TASK-B-420` 포함, max+1 계산). 배정 번호는 이슈 제목·본문 기준 **TASK-B-420** 사용(파일·브랜치 중복 없음) |
| **범위** | 테스트 코드 + 회귀 항목 문서 + task file. 제품 코드·마이그레이션 변경 없음 |

## 목표 (판정 기준)

이 테스트를 실행해도, **테스트가 만들지 않은** 카운터 행과 청구서가 실행 전과 같다.

## 원인 (Jaison 보고, 확인함)

`tests/unit/migrations/taskb359-billing-statement-db.test.ts`의 `cleanupFixture()`가 `zen_billing_statement_seq`의 **2026년 행을 전부 삭제**한다(121행). 청구서 삭제는 테스트 조직(`B359%`)으로 한정되어 있으나, 카운터는 연도 전체를 지운다. 번호 생성 함수(`next_billing_statement_seq`)는 카운터만 보고 증가하므로, 로컬 DB에 청구서가 있는 상태에서 회귀 테스트를 실행하면 카운터가 사라져 번호 중복이 발생할 수 있다(DEF-B-174 원인 후보).

## 접근

- 테스트 전용 연도 상수 `TEST_PERIOD_YEAR = 2088` 도입 — `period_year` CHECK 허용 범위(2000~2100) 안이고, 기존 2099(직접 INSERT 거부 케이스)와 겹치지 않는다.
- 카운터를 쓰는 케이스(121·163·304·324~396, 332행의 연도 전체 UPDATE 포함)를 전부 2088로 이동하고, `cleanupFixture`의 seq 삭제도 2088로만 한정한다.
- `createStatement` 기본 연도·날짜 인자, `ST-YYYYMM-...` 번호 문자열, 정규식 단언을 2088 기준으로 맞춘다.
- 카운터를 쓰지 않는 직접 INSERT 케이스(RLS·tier·party check)는 기존 판정 내용을 그대로 유지한다.
- 기존 판정(권한·상한·충돌·상태 전이)은 약화시키지 않는다.

## 점검 대상

| 위치 | 내용 |
|:--|:--|
| 121 | `cleanupFixture`의 `DELETE ... period_year = 2026` |
| 163 | `createStatement` 기본 연도·날짜 인자 |
| 304, 324~396 | 동시성·카운터 보호·seq 역할·상한 케이스의 seq 삭제/삽입/갱신 |
| 328, 332 | 2099 직접 INSERT 거부 / 연도 전체 UPDATE 시도 |

## DoD 체크리스트

- [x] 1. **전후 비교** — 로컬 DB에 테스트 밖 2026년 카운터 행 1건을 둔 상태에서 해당 테스트 실행 → 실행 후 그대로임을 조회 결과로 보고. 직접 넣은 확인용 행은 끝나면 제거.
- [x] 2. **되돌리기 검증** — 수정 전 코드에서는 같은 행이 사라짐을 같은 방법(2026 행 삽입 → 실행 → 조회)으로 확인.
- [x] 3. 해당 테스트 파일 전체 PASS, `npm run test:regression` 결과(파일 수·테스트 수·시각), `npm run check:lrtm` 통과.
- [x] 4. R-21 점검 `A=0 / B=N(확인 완료)`.

## 착수 명령

```bash
./scripts/agent-worktree-init.sh baker
git fetch origin
./scripts/next-task-number.sh B
git checkout -b feature/teamb-task-b420-statement-seq-test-isolation origin/TeamB_Dev
git branch --show-current
```

## [작업 결과]

- 코드 커밋: `c75efd322ae796c78de5dd3ca01171d8f572aa21`
- 완료 시각: `2026-12-04 19:26:24 KST`
- DoD 1 전후 비교: **수정 후** 로컬 DB에 테스트 밖 카운터 행 1건 삽입 → 해당 테스트 실행(`Tests 36 passed (36)`) → 조회 결과 **잔존 1건·값 동일** → 확인용 행 제거(잔존 0건). 테스트 전용 연도 행도 정리 후 0건. 값은 R-21 §2에 따라 건수만 기재.
- DoD 2 되돌리기: **수정 전 코드**(`origin/TeamB_Dev` 기준)에서 같은 방식으로 행 1건 삽입 → 테스트 실행(`Tests 36 passed (36)`) → 조회 결과 **0건(삭제됨)** 확인.
- DoD 3 테스트 파일·회귀·lrtm: 단일 파일 `Test Files 1 passed (1)` / `Tests 36 passed (36)` (18:56:16 KST, 63.67s). `npm run test:regression` (18:58:08~19:24:45 KST): `Test Files 2 failed | 338 passed | 1 skipped (341)` / `Tests 2568 passed | 1 expected fail | 63 skipped (2632)` — **테스트 실패 0건**. 파일 실패 2건은 기존 환경 hook timeout(`task-b360-billing-statements`·`task-b360-excel-export`, TASK-B-419 시점과 동일 유형). `npm run check:lrtm` **OK**(유령 0건·허용 목록 밖 신규 미등재 0건). `npx tsc --noEmit`는 기존 advisory 오류만(이번 변경 파일 오류 0건).
- DoD 4 R-21: 게시 직전 `text` 점검 **A=0 / B=0**.
- 범위 외 변경: `git diff origin/TeamB_Dev...HEAD -- scratch` **빈 출력**. 제품 코드·마이그레이션 변경 0건. 이전 세션 B-417 stash는 PR에 미포함.

## [발견 이슈]

- 해당 없음. (`next-task-number.sh B`의 421 반환은 이슈 제목 스캔에 따른 max+1 오탐으로, 배정 번호 TASK-B-420을 사용했습니다 — 별도 결함 아님)
