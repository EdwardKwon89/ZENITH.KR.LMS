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
| 확정 4 | 법인 주소 수정 권한(신규 등록 계정 자기 법인만) — 판별 기준 **안 A** 적용(앱·DB·화면) | 해소 |

## 판별 기준 (안 A — JSJung 확정, #1695 코멘트 2026-12-06)

「법인 등록 계정」 = **역할이 `ORG_TYPE_TO_ROLE` 값 6종(SHIPPER·CARRIER·AGENCY·CORPORATE·CUSTOMS_BROKER·DELIVERY_AGENT)이고 `org_id`가 있는 계정**. (시드·운영상 계정도 같은 역할이면 동일하게 취급 — 회귀 없음)

| 계정 | 자기 법인 주소 | 다른 법인 주소 |
|:--|:--:|:--:|
| 법인 등록 계정(모든 유형 6종) + 관리자(현행) | 조회·수정 | 거부 |
| 합류 구성원(`MEMBER`) | 조회 | 거부 |
| 대리점이 생성한 화주 계정(`AGENCY_SHIPPER`) | 조회 | 거부 |
| 개인(`INDIVIDUAL`) | 조회(내 정보에서 자기 개인 주소 수정은 별도) | 거부 |

- 주소 외 법인정보 수정 권한은 **바꾸지 않는다**(현행 허용 역할만).
- 「내 정보」의 법인 주소 카드와 `canManageCorporate` 링크도 이 기준을 쓴다.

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
| `src/lib/auth/rbac.ts` | `CORPORATE_ADDRESS_EDIT_ROLES`(안 A 6종 + 관리자)·`canEditCorporateAddress` 신규 |
| `src/app/actions/admin/corporate.ts` | `updateOrganizationInfo` — 주소 외 편집은 현행 허용 역할만, 주소는 안 A 역할까지(그 외·주소 외 항목은 거부) · `getOrganizationInfo`에 `canEditInfo`/`canEditAddress` 신호 추가 · `canManageCorporate` = 안 A 기준 |
| `src/components/layout/NaviSidebar.tsx` | 「법인 관리」 메뉴 노출 조건을 안 A 주소 수정 역할로 (현행 4종 + 신규 3종) |
| `src/app/[locale]/(dashboard)/mypage/corporate/page.tsx` | 주소 전용 편집 역할에는 주소 외 입력 숨김·부서 탭 숨김·주소만 전송, 주소 입력 `readOnly`는 `canEditAddress` 기준 |
| ~~`supabase/migrations/20261206043000_task_b427_corporate_address_update_rls.sql`~~ | **제거(Jaison PR#1699 rework 필수 1)** — 정책 확장 대신 서버 액션에서 서버 권한(관리자 클라이언트)로 처리. 로컬 정책은 이전 상태(4역할)로 복원 완료(사전 통보) · `schema_migrations` 행 제거 |
| `src/app/actions/admin/corporate.ts` (rework) | 주소 전용 저장 = 공용 규칙(`validateSignupAddress`·`toAddressUpdatePayload`) + **서버 권한(관리자 클라이언트)**로 자기 `org_id` 1건·주소 8컬럼만 저장 · `logger.warn`/`logger.error` |
| `src/app/actions/admin/member.ts` (rework) | `getMyProfile` 법인 주소 조회 `error` → `logger.error` |
| `src/app/actions/admin/master.ts` (rework) | `getCurrentUserAffiliation` 개인 주소 조회 `error` → `logger.error` |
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

- [x] 판정 기준 1~10 반영 — 확정 4는 **판별 기준 안 A** 적용 완료(앱·DB·화면) · R-01 높음 검토(영향도 분석 선행)
- [x] 값 단언 테스트(수정 전 FAIL 2차 확인) · Ds-11 · 회귀 항목 · task file
- [x] `npm run build` 성공 · `npm run test:regression` `Tests 2775 passed`(실패 0건) · `check:lrtm` OK · `check:ds11` OK
- [x] R-21 점검(`branch`·`text`, 출력은 아래 [R-21 점검 결과]) → PR(base `TeamB_Dev`, `Refs #1695`) → `gh pr checks` 최종 head(결과는 PR 코멘트 기재) → `status:review`
- [x] **rework (Jaison PR#1699)**: 필수 1(마이그레이션 제거·정책 복원·서버 권한 저장) · 필수 2(주소 전용 공용 규칙) · 필수 3(조회 실패 로깅 2건) · 확인(full-path 영향 기록 + Jaison 알림)

## [작업 결과] — 해소됨 / 미해소

### 해소됨

| 항목 | 상태 |
|:--|:--|
| 판정 1 (화면+서버 필수) | **해소** — INFO 단계 주소 렌더·게이트(진행 차단 + signup 미호출 단언) + `signup()`이 `signUp` 호출 전 공용 검증으로 거부 |
| 판정 2 (저장 위치) | **해소** — 개인→`zen_profiles` · 법인 신규→`zen_organizations` · 합류 미저장 (단언) |
| 판정 3 (소유 격리) | **해소** — 실DB: 본인 저장·재조회 성공, 타 계정 조회 0행, 타 계정 수정 시 값 불변 |
| 판정 4 (자동채움) | **해소** — 개인 프로필 주소·법인(영문 포함) 주소 채움 + 빈 주소 유지 (렌더 + 순수 함수 단언) |
| 판정 5 (역할 부여 불변) | **해소** — DEF-B-039 테스트 계열 유지(주소 필수 FormData 보강만) |
| 판정 6 (동의 문구) | **해소** — 수집 항목에 주소 (화면 렌더 단언 + 키) |
| 판정 7 (4개 언어) | **해소** — 새 문구 6종 ko/en/ja/zh + Errors 키 동기화 테스트 기준 갱신 |
| 판정 8 (테스트·문서) | **해소** — 값 단언 5파일 31건(신규/추가), 수정 전 FAIL 2차 확인, Ds-11·회귀 항목·task file 갱신 |
| 판정 10 (내 정보) | **해소** — 개인 주소 수정 + 법인 주소 읽기 전용 카드 + `canManageCorporate` 링크(안 A 기준) |
| 확정 4 (안 A) | **해소** — 6종+관리자 자기 법인 주소 저장(앱·DB·화면), 주소 외·타 법인 거부, `MEMBER`·`AGENCY_SHIPPER` 조회만 — 전부 **저장된 값** 단언 |
| **rework 필수 1** (주소만 DB 수준 제한) | **해소** — 정책 확장 마이그레이션 **제거**(로컬 정책 4역할 복원 + `schema_migrations` 행 제거, 사전 통보) → 주소 전용 저장은 **서버 권한(관리자 클라이언트)**로 자기 `org_id` 1건·주소 8컬럼만. 실DB 단언: 사용자 세션 직접 DB 접근 시 주소·주소 외 **전부 값 불변**(CORP-1) |
| **rework 필수 2** (주소 전용에도 공용 규칙) | **해소** — `validateSignupAddress`(필수 항목·영문 필수·길이·쉼표) + `toAddressUpdatePayload` 적용, 미충족 시 `signup_address_invalid` 거부 + 값 불변 단언(CORP-6, unit C-4) |
| **rework 필수 3** (조회 실패 로깅) | **해소** — `getMyProfile` 법인 주소·`getCurrentUserAffiliation` 개인 주소 조회 `error` → `logger.error` |

### 미해소 · 대기

| 항목 | 상태 |
|:--|:--|
| 운영 DB 적용 | **미해소** — Edward 승인 후 Aiden이 수행(R-14). 로컬은 정책 마이그레이션 적용 완료(사전 통보), `db reset` 없음 |
| 워크트리 스크립트 중첩 경로 | **미해소** — 정리 여부 회신 대기(삭제하지 않음, TASK-B-426 착수 시 보고) |
| **확인: 공용 규칙의 full-path 적용 여부** (Jaison PR#1699 rework 「확인」) | **미결정 · Jaison 회신 대기** — rework 필수 2는 **주소 전용 저장**에만 적용했다(현행 법인정보 관리 역할의 full-path save는 기존대로). **영향**: full-path에도 적용하면 기존 법인 중 **영문 주소 미입력** 계정은 주소 외 항목(대표자명 등)만 수정하려 해도 전체 주소 검증 실패로 저장이 거부될 수 있다(현재 영문 주소 미입력 법인 존재 가능성). 임의로 넓히지 않았다. |

### 기록 (건수·메타)

- **커밋**: `2ca840523`(가입·내 정보·자동채움) · `74894e5c3`(docs) · `79784431a`(안 A: 앱·DB·화면) · `70215d8a2`(테스트 보강) + 본 문서 커밋
- **신규/추가 테스트 5파일 31건**: `tests/unit/validation/address.test.ts`(6) · `tests/unit/auth/signup-address.test.ts`(5) · `tests/unit/auth/register-address-gate.test.tsx`(3) · `tests/integration/task-b427-profile-address-isolation.test.ts`(3) · `tests/unit/orders/b427-personal-affiliation-address.test.tsx`(3) · `tests/unit/orders/edit-defaults.test.ts` +3 · `tests/unit/member/corporate.test.ts` +3 · `tests/integration/task-b427-corporate-address-roles.test.ts`(5)
- **갱신**: `signup-role-mapping` · `task-b356-login-locale` · `profile.test` · `affiliation.test` · `errors-key-sync`(Errors 키 기준) · `corporate.test`(TC-267-05)
- **수정 전 FAIL 2차**: ① 1차 보완 `src/` revert → `14 failed | 25 passed (39)` ② 안 A `src/` revert → `8 failed | 13 passed (21)` → 복원 후 전부 PASS
- **`npm run build`** 성공 · **`npm run test:regression`** = `Test Files 361 passed | 1 skipped (362)` / `Tests 2775 passed | 1 expected fail | 16 skipped (2792)` — **실패 0건**
- **R-10 로컬 화면(실제 브라우저, 증적 저장소 밖 · dev 서버 3001 기동 후 종료)**: ① 가입 개인 INFO 주소 필드 4종 렌더 ② CARRIER: 부서 탭 없음·주소 외 입력 숨김·주소 입력 있음·사이드바 「법인 관리」 노출 ③ CORPORATE: 부서 탭·주소 외 입력 유지(현행 불변) ④ 개인: 「내 정보」 주소 섹션 + 법인 카드 없음 ⑤ AGENCY_SHIPPER: 법인 주소 카드·수정 불가(조회만) — 전부 기대값과 일치
- **점검**: `check:ds11` OK(신규 `canManageCorporate` 등재) · `check:lrtm` OK(회귀 항목 등재) · `check:evidence`·`check:doc-links` OK · `scratch` diff 빈 출력
- **R-21**: 아래 [R-21 점검 결과] 참조

## [R-21 점검 결과] — `r21_tools/r21_precheck.sh`

- **`branch` (기준 `origin/TeamB_Dev`, 마지막 커밋 뒤)**: **`A=0`** · B는 문맥 확인 후 게시 가능 판정(마이그레이션 파일명·롤백/정책 SQL 언급 = 판정 7의 필수 산출물과 변경 파일 표의 구조 참조 / 서버 거부 오류 문구 = 목표 상태의 거부 메시지이자 테스트 값 단언 대상). **세부(파일별) 출력은 PR 코멘트에 그대로 기재한다.**
- **`text` (PR 본문)**: PR 생성 시 동일 스크립트로 점검해 PR 코멘트에 기재한다.

## [메모] `getMyProfile` 반환 `address` 형태 (Aiden R-01 비차단 권고 3번 · Jaison 지시 2026-12-06)

`getMyProfile` 반환의 `address`는 프로필 행의 문자열 컬럼이 아니라 **주소 객체로 덮어쓴다**(`orgAddress`는 소속 조직 주소 객체). 사용처 전수 점검 결과 문자열로 쓰는 곳은 없다(2026-12-06, PR로 표 기재).
