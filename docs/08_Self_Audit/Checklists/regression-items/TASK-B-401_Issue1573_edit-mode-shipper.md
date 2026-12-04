# [TASK-B-401] UPS 오더 수정 모드 화주명 자동 모드 오인·'내 정보 사용' 전환 시 화주 정보 소실 방지 (Issue #1573)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-401 / [#1573](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1573) (연관 [IS #1570](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1570) IMP-220) |
| **팀 / 작성일** | Team B (Mike) / 2026-12-04 |
| **대상 모듈 (231 연동)** | `src/components/orders/OrderRegistrationForm.tsx` — affiliation 읽기 전용 로드(수정 모드), 모드 판정 로드 완료 후 수행, `buildAutoShipperValues` 필드 단위 병합 + 무(無)복원 시 전환 차단, 배지 fallback |
| **검증 차원 (231 D1~D9)** | D1 (단위·값 단언), D6 (회귀) |
| **범위 밖** | 서버 API 계약·DB 스키마·`edit-defaults.ts`·신규 등록 자동완성 흐름·라이브 브라우저 확인(병합 후 JSJung) |

**2026-12-04, Mike** — 수정 모드에서 `getCurrentUserAffiliation()`이 조기 return으로 아예 로드되지 않아 `autoShipperName`이 빈 값으로 남고(문제 ① 자동 모드 오인), '내 정보 사용' 전환 시 `restoreAutoShipperInfo`가 빈 파생값으로 화주명·연락처·주소·회사명을 덮어써(문제 2) 저장된 화주 정보가 소실되던 문제를 수정했다. affiliation을 **읽기 전용으로 로드**(TASK-B-287 가드 유지 — 폼 값 자동완성 setValue는 신규 등록에서만), 모드 판정을 **로드 완료 후** 수행하며, 복원은 **비어 있지 않은 파생값만 덮어쓰는 필드 단위 병합**으로 바꾸고 affiliation 미로드로 복원할 값이 없으면 **전환을 차단**한다. 배지는 로드 실패·값 없음 시 `Checking...` 대신 저장값 기반으로 표시한다.

| ID | 검증 내용 | 기대 결과 | 테스트 위치 |
| :-- | :-- | :-- | :-- |
| TC-B401-01 | 문제 ① — 저장 화주명 = 조직명인 오더의 수정 모드 초기 렌더 | `shipper_name` input **disabled(auto)** + 값 유지 + affiliation 로드 호출 | `tests/unit/orders/task-b401-edit-mode-shipper.test.tsx` |
| TC-B401-02 | 문제 ② — 조직 정보가 비어 있는 오더에서 '내 정보 사용' 전환 | 화주명·담당자·이메일 **기존 값 유지**(빈 값 덮어쓰기 없음) | 동일 파일 |
| TC-B401-02b | 문제 ②b — affiliation 로드 실패(복원할 값 없음) 시 전환 | `toast.info` 안내 + mode 유지(manual) + 값 유지 | 동일 파일 |
| TC-B401-03 | 문제 ③ — affiliation 로드 완료 후 화주 배지 | `Checking...` 미표시 + 소속 조직명 표시 | 동일 파일 |
| TC-B401-04 | 코드 의견 2·JSJung 결정 — 다른 화주 오더에서 '내 정보 사용' 전환 | **전환 차단**(조직 식별자 불일치 안내) + **전체 값 불변** + 모드 유지 | 동일 파일 |
| TC-B401-05 | JSJung 결정 — 소속이 같으면 전환 허용 | 소속 값으로 복원(현행 동작 유지) + 차단 안내 없음 | 동일 파일 |
| TC-287-01 (갱신) | TASK-B-287 가드 — 수정 모드 자동완성 금지 | affiliation은 읽기 전용 로드 + 저장 연락처·이메일 유지 | `tests/unit/orders/defb058-edit-mode-autofill-overwrite.test.tsx` |
| TC-295-07 / TC-296-04 (타이밍 보강) | 수정 모드 수기입력 자동판정 | affiliation 로드 완료 후 manual 전환까지 대기(값 보존 단언 불변) | `tests/unit/orders/iss1100-shipper-name-toggle.test.tsx`, `tests/unit/orders/iss1102-shipper-info-ui-simplify.test.tsx` |

**회귀**: `npm run test:regression` 결과와 `npm run check:lrtm` 결과는 PR 본문·task file에 원문으로 기재합니다.
