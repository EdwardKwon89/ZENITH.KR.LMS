# TASK-B-428 — 계정 프로필 보호 항목의 변경 경로 정렬 (Issue #1700)

> **문서번호:** TASK-B-428 | **작성일:** 2026-12-06 | **담당:** Mike (Team B) | **검토:** Jaison · Aiden(R-01)
> **관련:** DEF-B-177 · 시연 전 처리(Edward 결정) · R-01 위험 등급 높음

## 목표

일반 사용자 세션으로는 프로필의 보호 항목(`id`·`email`·`org_id`·`role`·`status`·`is_active`·`grade_code`)을 어떤 접근 경로로도 바꿀 수 없다. 관리자 경로(JWT 관리자)·서버 권한은 현행 유지(전후 동일).

## 판정 기준 (Issue #1700)

1. 7개 역할(Shipper·Agency·Carrier·Corporate·Individual·Member·AgencyShipper) 세션에서 보호 항목 변경 시도 → **값 불변 또는 거부**
2. 같은 세션에서 허용 항목(이름·전화·언어·동의·주소) 변경은 정상
3. ADMIN·MANAGER·SUB_ADMIN·최고관리자의 상태·등급·활성 변경에 **회귀 없음**
4. 회원 탈퇴·승인/반려/보완 요청 흐름에 회귀 없음
5. 신규 가입(`handle_new_user`)·가입 직후 저장에 회귀 없음
6. 마이그레이션 파일 1개, 롤백 SQL 포함, 멱등

## 설계 확정 (v3 + Jaison 확정 4건 — 2026-12-06)

- **조합 규칙**: 1단계 실행 주체(`current_user`) — `authenticated`가 아닌 주체 중 **anon 제외**(거부), 서버 권한·함수 소유자 전환은 통과 / 2단계 authenticated — **`app_metadata.role`**이 ADMIN·최고관리자면 통과, 그 외는 **`IS DISTINCT FROM`으로 실제 변경만** 거부(같은 값 재쓰기 통과)
- **거부 문구**: 범용 1종(항목명·현재 값 없음)
- **Jaison 확정 반영**: ① anon 제외(TC-B428-2) ② Aiden 조건 3·4 대응 표(아래) ③ 관리자 통과 단언은 **ADMIN·최고관리자 한정**(TC-B428-4), MANAGER·SUB_ADMIN은 전후 동일(TC-B428-5) ④ **같은 테스트로 전후 검증** + 로컬 적용 전 사전 통보

### Aiden 조건 3·4 대응 표

| Aiden 조건 | 대응 (Jaison 코멘트) | 본 구현에서의 처리 |
|:--|:--|:--|
| **3.** 탈퇴 대상은 세션에서만 정하고 입력으로 받지 않음 | v2 보완 4 — 탈퇴 전환의 범위 제한 | `withdrawUser()`는 **인자를 받지 않는다** — 세션 검증(`validateUserAction`) 후 `eq('id', user.id)`로 **본인 행의 `is_active` 한 항목만** 서버 권한 업데이트 (TC-B428-8) |
| **4.** 적용 순서는 앱 먼저·DB 장치 마지막 | v2 보완 5 — 롤백·적용 순서 | 브랜치에 **앱(탈퇴 전환) 먼저 커밋 → 마이그레이션**. 로컬 적용 전 사전 통보 게시(#1700), `db reset` 없음 |

## 변경 파일

| 파일 | 내용 |
|:--|:--|
| `supabase/migrations/20261206180000_task_b428_profile_protected_columns.sql` | 보호 항목 차단 트리거(`zen_profiles_protect_columns`) + `anon` **표·열 단위** UPDATE·INSERT 권한 회수(IMP-222) · 롤백 SQL 포함(장치 제거 + 권한 복원 1회) · 멱등 |
| `src/app/actions/admin/member.ts` | `withdrawUser` — 사용자 스코프 → **서버 권한**(본인 행 `is_active` 1항목만) |
| `tests/integration/helpers/db.ts` | `makeJwt`에 `userMetadata` 옵션(Aiden 조건 5 단언용, 기존 호출 무영향) |

## 영향도 (R-20)

- `withdrawUser`: GitNexus impact **LOW** (direct 2 · process 1) — 탈퇴 UI 1곳
- `zen_profiles` UPDATE 경로 8곳(사용자 세션 6·서버 권한 5·RPC 3 표의 교집합)은 경로 전수 표로 검증. `updateMyProfile`는 허용 항목만 갱신해 무관(TC-B428-3으로 값 단언)

## 테스트 (값 단언 · 같은 테스트로 전후 검증)

`tests/integration/task-b428-profile-protected-columns.test.ts` **10건**:

| ID | 내용 | 해소 |
|:--|:--|:--|
| TC-B428-1 | 7개 역할 보호 항목 변경 시도 → **값 불변** | 해소 |
| TC-B428-2 | anon 세션 보호 항목 → 값 불변 (조건 1) | 해소 |
| TC-B428-3 | 허용 항목(이름·주소) 정상 저장 | 해소 |
| TC-B428-4 | **ADMIN·최고관리자 한정** — 타인 행 보호 항목 변경 → **값 저장** | 해소 |
| TC-B428-5 | MANAGER·SUB_ADMIN 타인 행 변경 → **전후 동일**(기준값 비공개) | 해소 |
| TC-B428-6 | `user_metadata`에 관리자 역할 → 값 불변 (Aiden 조건 5) | 해소 |
| TC-B428-7 | 같은 값 재쓰기 통과 — 값 유지 (Jaison 보완 3) | 해소 |
| TC-B428-8 | 탈퇴 — 서버 권한으로 본인 `is_active`만 (무회귀) | 해소 |
| TC-B428-9 | `approve_organization`(DEFINER) 보호 항목 변경 → 값 저장 (무회귀) | 해소 |
| TC-B428-10 | 가입 트리거 `handle_new_user` 프로필 생성 (무회귀) | 해소 |

- ***anon 단언**: `anon`은 정책(`TO authenticated`)으로도 차단되며, 장치+GRANT 회수로 이중 차단 — 어느 시점에도 값 불변.
- **수정 전 검증 실측 완료, 상세 비공개**(R-21 §2) — 같은 테스트가 전후 상태를 모두 검증(Jaison 확정 4).

## DoD

- [x] 설계 v3 + Jaison 확정 4건 반영 · Aiden 조건 3·4 대응 표 · task file
- [x] 값 단언 테스트(전후 같은 테스트 · 상세 비공개) · 사전 통보 게시 · `db reset` 없음
- [x] `npm run build` 성공 · `npm run test:regression` `Tests 2788 passed`(실패 0건) · `check:ds11`·`check:lrtm`·`check:evidence`·`check:doc-links` OK
- [x] R-21(`branch`·`text`, 출력은 아래 [R-21 점검 결과]) → PR(base `TeamB_Dev`, `Refs #1700`) → `gh pr checks` 최종 head(결과는 PR 코멘트) → `status:review`

### Aiden 비차단 권고(IMP-222) 반영 (2026-12-06)

| 권고 | 반영 |
|:--|:--|
| 열 단위 권한 단언 | `has_any_column_privilege` 단언 추가(TC-B428-2) — 실제로 **표 수준 REVOKE만으로는 열 단위 INSERT 권한이 남아 있음**을 확인하고, 마이그레이션에 **표·열 단위 UPDATE·INSERT 회수** 추가(로컬 적용·단언 PASS) |
| 서버 권한 upsert 값 단언 | **TC-B428-11** 추가 — 충돌 시 갱신(upsert)이 서버 권한 통과 단계에서 값을 저장함을 값으로 단언 |
| `SET search_path`·`deactivateProfile` 정리 | **후속**으로 둔다(비차단) |

## [작업 결과] — 해소됨 / 미해소

### 해소됨

| 판정 | 상태 |
|:--|:--|
| 1 (7개 역할 보호 항목 값 불변) | **해소** — 트리거(실행 주체+app_metadata 판별 · `IS DISTINCT FROM`) 적용. 실DB 값 단언 TC-B428-1 |
| 2 (허용 항목 정상) | **해소** — 이름·주소 저장 정상(TC-B428-3, 실DB 값 단언) |
| 3 (관리자 경로 무회귀) | **해소** — ADMIN·최고관리자는 타인 행 보호 항목 변경 **값 저장**(TC-B428-4) · MANAGER·SUB_ADMIN은 **전후 동일**(TC-B428-5, 비공개 기준값과 같은 반환+같은 저장값) |
| 4 (탈퇴·승인 흐름 무회귀) | **해소** — 탈퇴는 서버 권한으로 본인 `is_active`만(TC-B428-8) · `approve_organization`(DEFINER) 값 저장(TC-B428-9) |
| 5 (가입 트리거·직후 저장 무회귀) | **해소** — `handle_new_user` 프로필 생성(TC-B428-10) |
| 6 (마이그레이션 1개·롤백·멱등) | **해소** — 트리거+anon 회수 한 파일 · 롤백 SQL(장치 제거+권한 복원 1회) · 멱등 |
| Jaison 확정 4건 | **해소** — ① anon 제외(TC-B428-2) ② Aiden 조건 3·4 대응 표(위) ③ 관리자 한정 구분(TC-B428-4/5) ④ 같은 테스트 전후 검증(상세 비공개) + 사전 통보 게시 |
| Aiden 조건 5 | **해소** — `user_metadata` 관리자 역할 → 값 불변(TC-B428-6) |

### 미해소 · 대기

| 항목 | 상태 |
|:--|:--|
| 운영 DB 적용 | **미해소** — Edward R-14 쓰기 승인 + 211 런북 후 Aiden이 수행. 로컬은 사전 통보 후 적용 완료(`db reset` 없음) |
| 같은 패턴의 다른 테이블 점검 | **미해소 (범위 밖)** — Aiden 조건상 이번 범위 밖, 필요 시 별도 후속(Efward/Edward 결정) |

### 기록 (건수·메타)

- **커밋**: 마이그레이션·`withdrawUser`·테스트·문서 (아래 R-21)
- **테스트 1파일 10건**(실DB 값 단언) + 기존 테스트 갱신 2파일(`profile.test` TC-03/04·`task-b355` withdraw 경로)
- **전후 같은 테스트**: 적용 전후를 같은 테스트로 검증 — **수정 전 검증 실측 완료, 상세 비공개**(R-21 §2) · 적용 후 PASS
- **사전 통보 2건**(#1700): 적용 전(reset 없음) · 적용 후(트리거 설치·anon 회수·전후 결과)
- **`npm run build` 성공** · **`npm run test:regression` = `Test Files 362 passed | 1 skipped (363)` / `Tests 2788 passed | 1 expected fail | 16 skipped (2805)` — 실패 0건**
- **점검**: `ds11`·`lrtm`·`evidence`·`doc-links` OK
- **fixture 이슈 해결**: `AGENCY`/`AGENCY_SHIPPER` prefix 충돌(`slice(0,6)`) 수정 — TC-B428-1의 마지막 실패 원인

## [R-21 점검 결과]

- **`branch`**: 커밋 후 실행해 PR 코멘트에 출력 그대로 기재
- **`text`**: PR 본문·완료 코멘트 게시 전 실행해 기재
