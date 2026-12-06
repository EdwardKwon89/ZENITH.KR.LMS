# [TASK-B-427] 계정 가입 주소 입력·내 정보 주소 수정 (Issue #1695)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-427 / [#1695](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1695) |
| **팀 / 작성일** | Team B (Mike) / 2026-12-06 |
| **대상 모듈 (231 연동)** | `src/lib/validation/address.ts`(신규 공용 규칙) · `login/actions.ts signup` · `register/page.tsx` · `admin/member.ts` · `mypage/profile/page.tsx` · `admin/master.ts getCurrentUserAffiliation` · `OrderRegistrationForm.tsx` · `edit-defaults.ts` · `AddressInput.tsx` · `supabase/migrations/20261206033500_task_b427_profile_address_columns.sql` |
| **검증 차원 (231 D1~D9)** | D1 (값 단언·실DB 포함) · D6 (회귀) · D8 (권한·소유 격리) |
| **범위 밖** | 확정 4(법인 주소 수정 권한 — 판별 기준 회신 대기) · 다른 화면·문구 · 운영 DB 적용(Edward 승인) |

**2026-12-06, Mike** — 가입 주소 입력(개인·법인 신규 필수, 합류 미입력)·저장(개인→프로필, 법인 신규→조직)·내 정보 개인 주소 수정과 읽기 전용 법인 주소 표시·오더 「내 정보 사용」 자동채움(개인 주소, 법인 영문 포함)을 구현하고, 소유 격리와 공용 규칙을 값 단언으로 확인했다.

| ID | 테스트 항목 | 기대 결과 | 파일 경로 | 실행 구분 |
|:--|:--|:--|:--|:--:|
| TC-B427-A | 공용 주소 규칙(화면·서버 공용) | 필수 5항목 미비 시 실패 · 길이 상한 초과 실패 · 영문 필드 영문만 허용 · 쉼표 정제 · payload 8키 | `tests/unit/validation/address.test.ts` | CI (vitest) |
| TC-B427-S | signup 주소 검증·저장 위치 | 미비 시 거부(signUp 미호출) · 개인→`zen_profiles` · 법인 신규→`zen_organizations` · 합류 미저장 · 저장 실패 시 `addressSaved:false` | `tests/unit/auth/signup-address.test.ts` | CI (vitest) |
| TC-B427-R | 가입 화면 게이트 | 주소 미비 시 진행 차단 + 안내 + signup 미호출 · 주소 입력 렌더 · 동의 문구에 주소 포함 | `tests/unit/auth/register-address-gate.test.tsx` | CI (vitest) |
| TC-B427-DB | 소유 격리 (실DB) | 본인 저장·재조회 성공 · 타 계정 조회 0행 · 타 계정 수정 시 본인 값 불변 | `tests/integration/task-b427-profile-address-isolation.test.ts` | CI (vitest) |
| TC-B427-F | 오더 「내 정보 사용」 자동채움 | 개인 주소 채움 ·법인 주소 채움 · 주소 없음 시 빈 값 유지 | `tests/unit/orders/b427-personal-affiliation-address.test.tsx` | CI (vitest) |
| TC-B427-ED | defaultValues 계산(순수 함수) | 개인 8필드 ·법인+영문 8필드 · 빈 주소 유지 | `tests/unit/orders/edit-defaults.test.ts` (추가 3건) | CI (vitest) |
| TC-B427-C | 안 A 주소 수정 권한 (단위) | 신규 유형 6종 주소 전용 저장 성공(현행 역할=사용자 스코프 / 신규 3종=서버 권한 분기) · 주소 외 거부 · MEMBER/AGENCY_SHIPPER 거부 · 링크 조건 진실표 · **영문 주소 미입력 거부(C-4)** · **관리자 클라이언트 own-org 8컬럼 저장(C-5)** | `tests/unit/member/corporate.test.ts` (추가 5건 + TC-267-05 갱신) | CI (vitest) |
| TC-B427-CORP | 안 A 자기 법인 주소 저장 (실DB 값 단언) | **(rework)** 사용자 세션 직접 DB 접근 시 주소·주소 외 **전부 값 불변**(정책 4역할 복원) + 앱 저장은 서버 권한(관리자)로 성공 + `canEditAddress/canEditInfo` 신호 · 다른 법인 값 불변 · AGENCY_SHIPPER·MEMBER 조회만 · **영문 주소 미입력 payload 거부(CORP-6)** | `tests/integration/task-b427-corporate-address-roles.test.ts` | CI (vitest) |
| 갱신 | 기존 계약 반영 | 가입 주소 필수로 인한 기존 테스트 FormData 보강 · `getMyProfile` 주소 조회 계약 · 개인 affiliation 주소 계약 · Errors 키 동기화 기준 | `tests/unit/auth/signup-role-mapping.test.ts` · `tests/unit/auth/task-b356-login-locale.test.ts` · `tests/unit/member/profile.test.ts` · `tests/unit/logistics/affiliation.test.ts` · `tests/unit/i18n/errors-key-sync.test.ts` | CI (vitest) |

**수정 전 FAIL 근거**: ① 보완 `src/` 일괄 revert → **`Tests 14 failed | 25 passed (39)`**(게이트·서버 거부·저장 위치·자동채움·defaultValues·내 정보 조회 전부 FAIL) → 복원 후 전부 PASS. ② 안 A(`src/` revert) → **`Tests 8 failed | 13 passed (21)`**(주소 전용 저장·주소 외 거부·링크 조건·실DB 저장/신호 전부 FAIL) → 복원 후 전부 PASS.

**회귀**: `npm run test:regression` 결과와 `npm run check:lrtm` 결과는 PR 본문·task file에 원문으로 기재한다.
