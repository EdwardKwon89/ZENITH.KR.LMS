# [TASK-B-426] 대리점 정산 요약 표 화주명 중복 표시 수정 (Issue #1693)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-426 / [#1693](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1693) (연관 DEF-B-176) |
| **팀 / 작성일** | Team B (Mike) / 2026-12-06 |
| **대상 모듈 (231 연동)** | `src/app/[locale]/(dashboard)/agency/settlements/ShipperSettlementTable.tsx` (표 렌더) |
| **검증 차원 (231 D1~D9)** | D1 (렌더 값 단언) · D6 (회귀) |
| **범위 밖** | 다른 화면·문구·스타일 · 서버 액션 · DB · `UpsBaseRateMatrix.tsx`의 `optgroup` |

**2026-12-06, Mike** — `<tbody>` 안의 행 묶음에 쓰인 `select` 전용 요소 `optgroup`의 `label`이 브라우저에 별도 글자로 그려져 화주명이 중복 표시되던 결함을, 행 묶음을 `Fragment`로 바꾸어 수정했다(데이터 행의 첫 `<td>`가 화주명을 표시하므로 화주당 1회). key는 `row.shipperId`로 유지된다.

| ID | 테스트 항목 | 기대 결과 | 파일 경로 | 실행 구분 |
|:--|:--|:--|:--|:--:|
| TC-B426-1 | 화주당 화주명 1회 + `optgroup` 0개 + 행 구조 | `getAllByText(화주명)` 각 1건, `tbody optgroup` 없음, `tbody > tr` = 화주 수 | `tests/unit/agency/shipper-settlement-table.test.tsx` | CI (vitest) |
| TC-B426-2 | 행 값 유지 + 펼치기·접기 | 건수·마진률 텍스트 존재, 펼치기 후 하위 오더 표시 → 접기 후 제거 | 동일 파일 | CI (vitest) |
| TC-B426-3 | 빈 결과 표시 | `empty_settlements` 문구 표시 | 동일 파일 | CI (vitest) |
| TC-B426-4 | 행 간 화주명 혼입 없음 | 각 행의 첫 셀 = 자기 화주명, 다른 화주명 0건 | 동일 파일 | CI (vitest) |

**수정 전 FAIL 근거**: 수정 전 코드는 행 묶음이 `optgroup`이라 ① `optgroup` 0개 단언, ② `tbody > tr` 직접 자식 단언, ③ 행 기반 펼치기 단언이 실패한다(재실행 결과 `3 failed | 1 passed (4)` — 빈 결과 표시 1건은 불변 단언으로 통과).

**회귀**: `npm run test:regression` 결과와 `npm run check:lrtm` 결과는 PR 본문·task file에 원문으로 기재한다.
