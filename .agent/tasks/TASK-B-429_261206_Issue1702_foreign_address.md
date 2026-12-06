# TASK-B-429 — 해외 국가 주소 영문 입력 경로 완성 (Issue #1702)

> **문서번호:** TASK-B-429 | **작성일:** 2026-12-06 | **담당:** Mike (Team B) | **검토:** Jaison · 설계 확정: JSJung
> **관련:** DEF-B-177(번호 재확인용) · TASK-B-427 후속 · R-01 위험 등급 높음

## 목표

해외 국가를 선택해도 가입·「내 정보」·「법인 관리」 주소 저장이 **영문 주소 필수 규칙 아래에서 끝까지 진행**된다. 국내 주소 검색 경로는 동작 불변.

## 판정 기준 (Issue #1702)

1. 해외 개인·신규 법인 가입이 필수 항목을 입력하면 진행되고, 저장된 값에 영문 주소가 채워진다.
2. 해외 「내 정보」·「법인 관리」 주소 저장이 같은 규칙으로 저장된다. 영문 외 문자는 저장되지 않는다(서버 포함).
3. 국내 주소 검색 경로는 동작이 바뀌지 않는다(값 단언 회귀).
4. `AddressInput`을 쓰는 다른 화면(오더 등)의 동작은 바뀌지 않는다(영향도 R-20).
5. 권한 없는 계정의 법인 주소 카드에 수정 안내가 보이지 않는다.
6. 값 단언 테스트(수정 전 FAIL), 새 문구 4개 언어, 회귀 항목, task file.

## 설계 확정 (Jaison · JSJung — 2026-12-06)

- **안 A 확정**: 해외는 **주소 칸에 영문으로 직접 입력** → 영문 주소 값은 같은 입력 사용(영문만 허용).
- 국내 주소 검색 경로 불변 · `validateSignupAddress` 단일 출처 유지.
- **Jaison 보완 3건 (구현 반영)**:
  1. **영문 덮어쓰기 규칙**: 주소가 바뀌면 영문도 새 값. 주소를 건드리지 않으면 **저장된 영문 주소 유지**(법인 주소 전용 저장이 영문 값을 잃지 않게).
  2. **국가 전환 정리**: 국내↔해외 전환 시 이전 국가의 주소·영문 값이 저장되지 않게 정리(form-action 한정 — 오더 rhf 불변).
  3. **상세주소 영문**: 해외 상세주소도 영문만 허용하고 영문 상세주소에 동일 반영(오더 `englishDetailOnly`는 그대로).

## 변경 파일

| 파일 | 내용 |
|:--|:--|
| `src/components/common/AddressInput.tsx` | 해외 주소 칸 영문만 허용 게이트 + `address_english` 동일 반영(안 A, form-action) · 주소 미변경 시 기존 영문 유지(보완 1) · 국가 전환 시 이전 값 정리(보완 2, form-action) · 해외 상세주소 영문 반영(보완 3) · 오류/placeholder 키화 |
| `src/app/[locale]/(dashboard)/mypage/profile/page.tsx` | 법인 주소 카드의 수정 안내를 `canManageCorp` 조건 안으로 (판정 기준 5) |
| `messages/{ko,en,ja,zh}.json` | 새 문구 2종 × 2네임스페이스(Dashboard·Orders) × 4개 언어: `form_english_only`, `form_english_only_placeholder` |
| `src/lib/validation/address.ts` | **변경 없음** (단일 출처 유지) |

## 영향도 (R-20 — GitNexus impact upstream)

- `AddressInput`: **CRITICAL** (impacted 10 · direct 6 · process 7 · module 4) — 사용처 전수 7곳(가입·내 정보·법인·오더 2·대리점 화주 2) + 참조 4곳 표 기반으로 변경.
- `validateSignupAddress`: **HIGH** (impacted 9) — 변경 없음.
- **오더 충돌 분리**: 오더는 `mode="rhf"`라 영문 hidden 미렌더, 영문 값은 별도 rhf 필드 → 동일 반영·전환 정리를 **form-action로 한정**해 오더(TASK-B-305) 불변 보장.

## 테스트 (값 단언 · 수정 전 FAIL)

| 파일 | 건수 | 내용 |
|:--|:--:|:--|
| `tests/unit/components/address-input-foreign.test.tsx` | 7 | 해외 영문 동일 반영 · 비영문 차단 · 보완 1(기존 영문 유지) · 보완 2(전환 정리, rhf 불변) · 보완 3(상세주소) · KR 회귀 · 오더 rhf 불변 |
| `tests/integration/task-b429-foreign-address.test.ts` | 4 | 해외 개인 주소 저장값 단언 · 영문 외 문자 서버 거부+값 불변 · 법인 주소 전용 경로 저장값 단언 · 법인 경로 영문 외 거부 |
| `tests/unit/member/profile-page.test.tsx` | +2 | 카드 안내 권한 분기(표시/미표시) |

- **수정 전 FAIL**: `src/` revert → **`5 failed | 2 passed (7)`**(해외 경로 5건 전부 FAIL) → 복원 후 전부 PASS.
- **새 문구 4개 언어**: `form_english_only`, `form_english_only_placeholder` ko/en/ja/zh.

## DoD

- [x] 설계 확정(안 A) + Jaison 보완 3건 반영 · task file 기록
- [x] 값 단언 테스트(수정 전 FAIL 확인) · 새 문구 4개 언어 · 회귀 항목
- [x] `npm run build` 성공 · `npm run test:regression` `Tests 2791 passed`(실패 0건) · `check:ds11` OK · `check:lrtm` OK · `check:evidence`·`check:doc-links` OK
- [x] R-21(`branch`·`text`, 출력은 아래 [R-21 점검 결과]) → PR(base `TeamB_Dev`, `Refs #1702`) → `gh pr checks` 최종 head(결과는 PR 코멘트) → `status:review`

## [작업 결과] — 해소됨 / 미해소

### 해소됨

| 판정 | 상태 |
|:--|:--|
| 1 (해외 가입 진행·영문 저장) | **해소** — 안 A(주소 칸 영문 직접 입력 → `address_english` 동일 반영, form-action). 실DB: 해외 주소 저장 시 영문 주소 값 포함 저장 단언 |
| 2 (해외 저장·영문 외 거부) | **해소** — `validateSignupAddress` 단일 출처(변경 없음). 실DB: 영문 외 문자 서버 거부 + 값 불변(개인·법인 주소 전용 경로 각각) |
| 3 (국내 경로 불변) | **해소** — KR 분기 미변경. 컴포넌트 단언: 주소 readOnly·검색 채움·영문/우편번호 값 |
| 4 (다른 화면 불변) | **해소** — 영문 동일 반영·전환 정리를 form-action로 한정, 오더(rhf) 미변경. 단언: rhf의 `setValue` 미호출·영문 hidden 없음. 영향도 R-20: `AddressInput` CRITICAL(사용처 7곳+참조 4곳 표 기반) |
| 5 (카드 안내 권한) | **해소** — `corp_address_edit_note`를 `canManageCorp` 조건 안으로. 단언: 권한 있으면 표시 / 없으면 미표시 |
| 6 (테스트·문구·문서) | **해소** — 신규 테스트 3파일 13건 + 갱신. **수정 전 FAIL** `5 failed \| 2 passed (7)`. 새 문구 2종 ko/en/ja/zh(2네임스페이스). task file·회귀 항목 |

### 미해소 · 대기

| 항목 | 상태 |
|:--|:--|
| 대리점 화주 등록·수정의 영문 필드 | **미해소 (범위 밖 제안)** — 발령 범위 밖이라 미변경. Jaison·JSJung의 별도 Issue 결정 대기 |

### PR #1703 검토 보완 (Jaison, 2026-12-06)

| 필수 | 반영 |
|:--|:--|
| 1. 영문 제한의 mode 한정 | 해외 주소 영문 게이트·상세주소 영문 게이트·placeholder를 **`mode === 'form-action'` 한정**으로 변경 — 오더(rhf)는 이번 변경 전과 같은 입력을 허용(판정 기준 4·TASK-B-305 유지). **값 단언**: `TC-B429-UI-8`(오더 해외 비영문 허용) — **수정 전 FAIL**(`AddressInput` 게이트 revert 시 `expected '' to be '서울시 테스트로'`) → 복원 후 PASS |
| **왜 기존 테스트가 못 잡았나** | 기존 UI-7은 rhf의 국가 전환 정리와 hidden input 부재만 확인하고 **영문 게이트·placeholder의 `mode` 적용 여부는 확인하지 않아** 누락 → UI-8 추가로 보완 |
| 2. 번역 파일 변경 범위 | json 재작성(재정렬·중복키·빈 줄 정리)을 되돌리고 **원본 복원 후 텍스트 삽입**으로 키만 추가 — diff `24 insertions`(키 2종 × ns 3(Orders·Dashboard·AgencyShippers) × 4개 언어), 재정렬 0건. 4ns × 4locale 키 보유 JSON 유효성 검증 |

### 기록 (건수·메타)

- **변경**: `AddressInput.tsx`(해외 경로) · `profile/page.tsx`(카드 안내) · `messages` 4개 언어(2종 × 2 ns) — `validation/address.ts`는 단일 출처 유지로 변경 없음
- **테스트 3파일 14건**: `address-input-foreign.test.tsx`(8, UI-8 오더 허용 포함) · `task-b429-foreign-address.test.ts`(4, 실DB 값 단언) · `profile-page.test.tsx` +2
- **수정 전 FAIL 2차**: ① 해외 경로 → `Tests 5 failed | 2 passed (7)` ② 오더 게이트 → UI-8 `1 failed` → 복원 후 전부 PASS
- **`npm run build` 성공** · **`npm run test:regression` = `Test Files 363 passed | 1 skipped (364)` / `Tests 2791 passed | 1 expected fail | 16 skipped (2808)` — 실패 0건**
- **점검**: `check:ds11` OK · `check:lrtm` OK · `check:evidence` OK · `check:doc-links` OK
- **보완 3건 반영 기록**: 덮어쓰기 규칙(주소 미변경 시 기존 영문 유지) · 국가 전환 정리(form-action 한정) · 상세주소 영문 반영

## [R-21 점검 결과]

- **`branch`**: 커밋 후 실행해 PR 코멘트에 출력 그대로 기재
- **`text`**: PR 본문·완료 코멘트 게시 전에 실행해 기재
