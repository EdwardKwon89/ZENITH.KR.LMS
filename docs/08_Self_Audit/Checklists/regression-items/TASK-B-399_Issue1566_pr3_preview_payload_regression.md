# [TASK-B-399 PR3] previewShxkPayload shipper_company 구성 회귀 (Issue #1566)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-399 PR3 / [#1566](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1566) |
| **팀 / 작성일** | Team B / 2026-11-30 |
| **대상 모듈** | `tests/unit/ups/task-b399-pr3-preview-payload-regression.test.ts`(신규) — 구현 코드 변경 없음 |
| **검증 차원 (231 D1~D9)** | D1, D2, D8 |
| **범위 제한** | mock·단위 검증만. 실제 SHXK 호출 0건(Jaison `7271398255`의 추가 실호출 금지). auto 시나리오 미승인·미실행. |

**2026-11-30, Baker** — Jaison 요청에 따라 `previewShxkPayload('CREATEORDER')`가 만드는 `shipper.shipper_company`를 값 단언으로 검증한다. 쉼표 제거, 앞뒤 공백/trim, 한글·특수문자 보존, `SHIPPER_COMPANY_MAX`(200) 경계와 초과, auto 폴백, 외부 호출 0건, 미리보기↔실제 등록 경로 일치를 다룬다.

## 단위 검증 (값 단언 — 소스 문자열 대조를 쓰지 않음)

| ID | 검증 내용 | 기대 결과 | 테스트 위치 |
| :-- | :-- | :-- | :-- |
| TC-PR3-01 | 수기 값의 쉼표 제거 | 쉼표 0건, 나머지 문자 그대로 | `tests/unit/ups/task-b399-pr3-preview-payload-regression.test.ts` |
| TC-PR3-02 | 앞뒤 공백 trim / 내부 공백 유지 | `'Acme Trading Co'` | 동일 |
| TC-PR3-03 | 한글·특수문자 보존 | 입력값과 `toBe` 일치 | 동일 |
| TC-PR3-04 | 200자 경계값 | 길이 200, 잘림 없음 | 동일 |
| TC-PR3-05 | 201자 사전검증 | `shipper_company` 오류 1건 이상 | 동일 |
| TC-PR3-06 | 200자 사전검증 | `shipper_company` 오류 0건 | 동일 |
| TC-PR3-07 | auto(저장값 NULL) | 화주명 결정값, 환경변수 폴백 아님 | 동일 |
| TC-PR3-08 | 공백만 저장된 값 | auto 규칙으로 폴백 | 동일 |
| TC-PR3-09 | 미리보기 경로의 외부 호출 | `createorder`·`callShxk` 각 0회 | 동일 |
| TC-PR3-10 | 미리보기 ↔ 실제 등록 경로 | 같은 `shipper_company` 전달 | 동일 |

## 실행 증적

- 신규 파일 단독: `npx vitest run tests/unit/ups/task-b399-pr3-preview-payload-regression.test.ts` → **1 file / 10 tests passed**.
- 전체 회귀: `npm run test:regression` 결과는 PR 최종 코멘트에 원문 인용.
- 정적 검사: `check:ds11`·`check:lrtm`·`check:doc-links`·`check:evidence` 통과(신규 테스트 10건 본 문서에 등재).

## R-10 증적 처리

- PR3는 구현 코드 변경이 없는 mock·단위 회귀이며 UI 변경이 없다. R-10은 실제 서버 액션 경로(`previewShxkPayload`, `registerUpsOrder`) 호출 결과를 테스트 값 단언으로 대체한다.
- 화면 캡처 증적은 저장소 밖 비공개 경로에 보관하고, 보고에는 보유 여부만 기재한다(R-21). 실제 계정·오더 식별자·요청/응답 원문·절대경로는 기재하지 않는다.
- 운영 DB 접속·운영 SHXK 호출·`db reset`·TeamB_Dev 직접 병합은 하지 않았다(R-14).
