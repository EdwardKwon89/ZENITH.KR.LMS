# [TASK-B-427] 계정 가입 주소 입력·내 정보 주소 수정 (Issue #1695)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-427 / [#1695](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1695) |
| **팀 / 작성일** | Team B (Mike) / 2026-12-06 |
| **대상 모듈 (231 연동)** | `supabase/migrations/20261206033500_task_b427_profile_address_columns.sql` · `src/lib/validation/address.ts`(신규) · `login/actions.ts signup` · `register/page.tsx` · `admin/member.ts getMyProfile/updateMyProfile` · `admin/corporate.ts canManageCorporate` · `mypage/profile/page.tsx` · `admin/master.ts getCurrentUserAffiliation` · `OrderRegistrationForm.tsx` · `edit-defaults.ts` · `AddressInput.tsx`(공용 규칙 단일 출처화) |
| **검증 차원 (231 D1~D9)** | D1 (값 단언·실DB 포함) · D6 (회귀) · D8 (권한) |
| **위험 등급 (R-01)** | **높음** (가입·권한) — 영향도 분석 선행(아래 [영향도]) |

**2026-12-06, Mike** — 가입 「계정 정보 입력」 단계에 주소를 받고(개인·법인 신규 필수, 합류 미입력), 「내 정보」에서 개인 주소를 수정하며, 오더 등록 「내 정보 사용」 자동채움에 주소를 채운다. 저장 위치·권한·격리는 아래 판정 기준대로 값 단언으로 확인한다.

## 판정 기준 (JSJung 확정 2026-12-06 · Jaison 보완 5건 반영)

| # | 기준 | 상태 |
|:--|:--|:--|
| 1 | 개인·법인 신규는 주소 필수 항목이 없으면 진행 안 됨 + **서버에서도 거부** | 해소 |
| 2 | 저장 위치 = 개인→프로필 / 법인 신규→조직 / 합류→저장 안 함 | 해소 |
| 3 | 본인(법인 담당자)만 수정, 다른 계정·조직 주소는 조회·수정 불가 | 해소 (실DB 값 단언) |
| 4 | 「내 정보 사용」 자동채움 — 개인는 개인 주소, 법인 소속은법인 주소(국가~영문까지) | 해소 |
| 5 | 가입 유형별 역할 부여(DEF-B-039) 불변 | 해소 |
| 6 | 개인정보 동의 수집 항목에 주소 추가 | 해소 |
| 7 | 새 문구 4개 언어 | 해소 |
| 8 | 값 단언 테스트(수정 전 FAIL) · Ds-11 · 회귀 항목 · task file | 해소 |
| 10 | 「내 정보」수정=개인 주소 / 법인 주소는읽기 전용 + 「법인 관리」수정 경유 | 해소 |
| 확정 4 | 법인 주소 수정 권한(신규 등록 계정 자기 법인만) — 판별 기준 회신 후 적용 | **미해소 (회신 대기)** |

## 변경 파일

| 파일 | 변경 |
|:--|:--|
| `supabase/migrations/20261206033500_task_b427_profile_address_columns.sql` | `zen_profiles` 주소 8컬럼(`ADD COLUMN IF NOT EXISTS` + `COMMENT`) · 롤백 SQL 주석 첨부 · 로컬 적용 완료(reset 없음) |
| `src/lib/validation/address.ts` (신규) | 공용 규칙 — `sanitizeAddressComma`(TASK-B-343) · `ADDRESS_ENGLISH_ONLY_REGEX`(TASK-B-305) · 길이 사전검증(CSIGNEE_* 상수 재사용) · `validateSignupAddress` · `toAddressUpdatePayload` |
| `src/components/common/AddressInput.tsx` | 로컬 함수·정규식을 공용 모듈로 교체(단일 출처) — 렌더 동작 불변 |
| `src/app/[locale]/(auth)/register/page.tsx` | INFO 단계 주소 블록(개인·법인 신규 한정) · 화면 게이트(필수 미비 시 진행 차단) · FormData 주소 전달 · 저장 실패 시 「내 정보에서 주소를 입력해 주세요」 토스트 · 동의 문구 수집 항목에 주소 추가 |
| `src/app/[locale]/(auth)/login/actions.ts signup` | 주소 파싱 → `signUp` **전** 공용 검증(미비 시 거부) → 성공 후 개인→`zen_profiles` / 법인 신규→`zen_organizations` 저장 · `error` 확인 + `logger.error` · `addressSaved:false` 반환 |
| `src/app/actions/admin/member.ts` | `getMyProfile`(본인 주소 + 소속 조직 법인 주소 읽기 전용 조회) · `updateMyProfile`(주소 선택 저장 — 공용 검증 + 본인 행 한정) |
| `src/app/actions/admin/corporate.ts` | `canManageCorporate()` 신규(「법인 관리」 링크 조건 — 현행 허용 역할 기준) |
| `src/app/[locale]/(dashboard)/mypage/profile/page.tsx` | 개인 주소 섹션(`AddressInput` + 필수 게이트 + 빈 주소 안내) · 법인 주소 읽기 전용 카드 + 「법인 관리」 링크 |
| `src/app/actions/admin/master.ts getCurrentUserAffiliation` | 개인 프로필 주소(`personalAddress`) + 조직 영문 주소(`orgAddressEnglish`, `orgAddressDetailEnglish`) 반환 |
| `src/components/orders/OrderRegistrationForm.tsx` · `src/lib/orders/edit-defaults.ts` | 「내 정보 사용」 자동채움 — 개인 분기 주소 채움, 법인 분기 영문 주소 추가, `resolveShipperAddressDefaults` auto 분기(개인 주소 / 법인 영문) |
| `messages/{ko,en,ja,zh}.json` | 새 문구 6종(오류·안내·섹션 라벨) + 동의 문구 수집 항목에 주소 (판정 7) |
| Ds-11 `Ds_11_01_Auth_Master.md` | `signup` 입출력 갱신 · `canManageCorporate` 신규 · `getCurrentUserAffiliation` Output 갱신 |
| 회귀 항목 `regression-items/TASK-B-427_*.md` | 아래 테스트 행 |

## [영향도] (R-20 — GitNexus 재색인 2026-12-06 후)

- `signup` upstream: **impacted 228 (d1 100 / d2 3 / d3 125) · processes 16 · modules 4 · risk CRITICAL** — 인자를 확장(주소 FormData)만 하고 기존 계약은 유지해 영향을 최소화했다.
- `updateMyProfile` upstream 228 · CRITICAL — 반환에 `address`를 더하는 확장(기존 호출은 무시).
- `getCurrentUserAffiliation`·`AddressInput`은 동명 심볼 다수(11~12후보)로 일부 미해석(UNKNOWN) → 직접 읽기로 호출부 교차 확인(주문 폼 3곳·법인정보·대리점 화주 등록).

## 테스트 (값 단언 · 소스 문자열 검사 0건)

| ID | 파일 | 건수 | 내용 |
|:--|:--|--:|:--|
| TC-B427-A | `tests/unit/validation/address.test.ts` | 6 | 공용 규칙 — 필수 5항목·길이·영문·쉼표 정제·payload 8키 |
| TC-B427-S | `tests/unit/auth/signup-address.test.ts` | 5 | 서버 거부(signUp 미호출)·개인 저장·법인 신규 조직 저장·합류 미저장·저장 실패 시 `addressSaved:false` |
| TC-B427-R | `tests/unit/auth/register-address-gate.test.tsx` | 3 | 화면 게이트(진행 차단 + signup 미호출)·주소 렌더·동의 문구 주소 포함 |
| TC-B427-DB | `tests/integration/task-b427-profile-address-isolation.test.ts` | 3 | 실DB — 본인 저장/재조회, 타 계정 조회 격리, 타 계정 수정 불가(값 불변) |
| TC-B427-F | `tests/unit/orders/b427-personal-affiliation-address.test.tsx` | 3 | 오더 자동채움 — 개인 주소 채움·법인 채움·주소 없음 유지 |
| TC-B427-ED | `tests/unit/orders/edit-defaults.test.ts` (추가) | 3 | defaultValues 계산 — 개인 8필드·법인+영문 8필드·빈 주소 유지 |
| 갱신 | `signup-role-mapping` · `task-b356-login-locale` · `profile.test` · `edit-defaults` | — | 가입 주소 필수 반영 · `getMyProfile` 주소 조회 계약 반영 |

- **수정 전 FAIL**: 보완 `src/` 일괄 revert → **`Tests 14 failed | 25 passed (39)`** → 복원 후 **511 passed (74 files, 재베이스 후)**.

## DoD

- [x] 판정 기준 1~10 반영(확정 4만 회신 대기) · R-01 높음 검토
- [x] 값 단언 테스트(수정 전 FAIL) · Ds-11 · 회귀 항목 · task file
- [ ] `npm run build` · `npm run test:regression` · `npm run check:lrtm` · `check:ds11`
- [ ] R-21 점검(`branch`·`text`) → PR(base `TeamB_Dev`, `Refs #1695`) → `gh pr checks` 최종 head → `status:review`

## [작업 결과]
