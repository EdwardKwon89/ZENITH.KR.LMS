# TASK-B-430 — 회원 등급 선택지 정합 · 등급 승급 심사 조회 복구 (Issue #1713)

> **문서번호:** TASK-B-430 | **작성일:** 2026-12-07 | **담당:** Mike (Team B) | **발령:** Aiden(Edward 지시) · 검토: Jaison
> **관련:** p2 · 시연·운영 장애 아님 · 보안 사항 아님(기능 정합)

## 목표

1. 관리자 「회원관리」 등급 선택지가 마스터(`grade_master`)와 같은 4개(IRON·BRONZE·SILVER·GOLD)다.
2. `grade_promotion_request.user_id`가 `zen_profiles(id)`를 참조하는 제약(`ON DELETE CASCADE`)이 존재하고, 「등급 승급 심사」 목록 조회(`zen_profiles:user_id` 임베드)가 오류 없이 동작한다.

## 판정 기준 (Issue #1713)

1. 승급 신청 1건 생성 → 목록 조회 임베드가 **신청자 프로필 값을 함께 반환**(호출 성공이 아닌 반환 값 단언)
2. 존재하지 않는 `user_id`로 신청 → **거부**
3. 프로필 삭제 시 해당 신청이 함께 삭제됨 (CASCADE)
4. 관리자 회원관리의 등급 선택지가 **4개**이고 PLATINUM·VIP 없음
5. 수정 전 FAIL 확인 후 수정 · 회귀 전체 PASS · regression-items 등재 · `check:lrtm` 통과

## 등급 선택지 판단 근거 (확인 요청 2곳)

| 사용처 | 저장 컬럼 | 외래 키 | 결정 |
|:--|:--|:--|:--|
| `admin/members/page.tsx` `GRADE_OPTIONS` | `zen_profiles.grade_code` | **있음** — `zen_profiles_grade_code_fkey → grade_master(grade_code)` | **PLATINUM·VIP 제거**(같은 체계 — Issue의 같은 결정) |
| `agency/shippers/new/required-fields.tsx:99` (PLATINUM) | **`zen_agency_shippers.grade`** (별도 테이블) | **없음** (`agency_org_id`·`shipper_org_id`만 FK) | **유지** — 다른 필드. 대리점 화주 관리의 등급·할인율 체계로 `zen_profiles.grade_code`와 무관 |
| `tests/unit/agency/shipper-actions.test.ts:155` (VIP) | `zen_agency_shippers.grade` (`UpdateAgencyShipperGradeSchema`) | **없음** | **유지** — 위와 같은 필드 |

- **부수 확인**: 대리점 화주 등록의 `grade` 선택지는 `_createShipperProfile`의 `grade_code: 'BRONZE'` 고정과 무관하게 `zen_agency_shippers.grade`로만 저장된다(`zen_profiles`로 전달 안 됨).
- **등급 값 사용처 전수(`git grep`, head 없음)**: PLATINUM·VIP는 **3건**(src 2 + test 1) — 위 3곳 외 없음.

## 마이그레이션 (파일 1개)

- `supabase/migrations/20261207110000_task_b430_grade_promotion_user_fk.sql` — 멱등(`DROP CONSTRAINT IF EXISTS` 후 `ADD`) · 롤백 SQL 주석 · `ON DELETE CASCADE`(20260506115337 방침)
- **경위 한 줄**: 20260521200000(IMP-049)이 같은 이름의 제약을 DROP 후 미재생성 — 같은 파일의 "Keep those … stale profiles FKs" 주석과 "유지" 표기와 어긋남.
- **기존 행 orphan 판단**: **일반 ADD(실패시킴) · NOT VALID 미사용**.
  - 근거: ① 목표가 "제약 존재 + CASCADE 검증"이라 NOT VALID(미검증)는 미달 ② 실패 시 트랙잭션 롤백으로 멱등성 유지 ③ **로컬은 자기 테스트 잔여 2건이 실제로 발견되어 정리 후 적용**(실측 — `request_reason`으로 확인), 운영은 Aiden이 R-14 적용 직전 읽기에서 orphan을 확인·정리 후 적용.

## 테스트 (값 단언)

| 파일 | 건수 | 내용 |
|:--|:--:|:--|
| `tests/integration/task-b430-grade-promotion-fk.test.ts` | 3 | 임베드 프로필 값 단언 · FK 거부(23503) · CASCADE 삭제 |
| `tests/unit/admin/members-grade-options.test.tsx` | 1 | 선택지 4개 · PLATINUM·VIP 없음 |

- **수정 전 FAIL**: FK 마이그레이션 적용 전 `Tests 3 failed (3)` → 적용 후 `Tests 3 passed`. 선택지 revert 시 `expected 6 but got 4` FAIL → 복원 후 PASS.

## 영향도 (R-20)

- `findPromotionRequests` impact: **UNKNOWN**(인덱스 미해석) → text로 호출처 확인: `admin/member.ts:212` 1곳(시그니처 변경 없음 — 조회 SQL 미변경, 제약만 복구).
- `GRADE_OPTIONS`는 페이지 내부 상수(사용처 2곳: 선언·map).

## R-10 UI 확인 (2026-12-07, 로컬 3001, 증적 저장소 밖)

- 관리자 「회원관리」: 등급 선택지에 PLATINUM·VIP 없음 확인(스크린샷 1장)
- 「등급 승급 심사」: 오류 없이 목록 타이틀 렌더·page error 0건(스크린샷 1장)
- 서버 액션·API 변경 **없음**(상수·마이그레이션만) → `/admin/error-logs` 확인은 **해당 없음(액션 변경 없음)**

## DoD

- [x] 선택지 6→4 + 확인 요청 2곳 판단근거(컬럼·FK) + 사용처 전수(3건)
- [x] 마이그레이션 1건(멱등·롤백·경위 주석) + orphan 판단근거
- [x] 값 단언 테스트 4건(수정 전 FAIL 확인)
- [x] R-10 UI 확인(2화면) · error-logs 해당 없음
- [x] `npm run test:regression` `Tests 2807 passed`(실패 0건) · `check:lrtm` OK · `check:ds11` OK(시그니처 **변경 없음 확인** — 상수·SQL만 변경, `findPromotionRequests` 미변경) · `check:evidence`·`check:doc-links` OK
- [x] R-17 순서: 코드 커밋 → task file → `status:review` → `check-R17-DoD` → 문서 커밋 → PR(base `TeamB_Dev`, `Refs #1713`) → `gh pr checks`

## [작업 결과] — 해소됨 / 미해소

### 해소됨

| 판정 | 상태 |
|:--|:--|
| 1 (승급 신청 → 임베드 프로필 값) | **해소** — FK 복구 후 임베드가 신청자 `full_name`·`email`을 함께 반환(값 단언 TC-B430-FK-1) |
| 2 (없는 user_id 거부) | **해소** — FK 23503 거부 + 행 미잔존(TC-B430-FK-2) |
| 3 (프로필 삭제 CASCADE) | **해소** — 신청 함께 삭제(TC-B430-FK-3) |
| 4 (선택지 4개) | **해소** — `GRADE_OPTIONS` 6→4 · PLATINUM·VIP 제거(TC-B430-GRADE-1 · R-10 UI 확인) |
| 5 (수정 전 FAIL·회귀·등재) | **해소** — FK `3 failed`·선택지 `6 vs 4` FAIL 확인 후 수정 · 회귀 `Tests 2807 passed` 실패 0건 · regression-items 등재 · `check:lrtm` OK |

### 미해소 · 대기

| 항목 | 상태 |
|:--|:--|
| 운영 DB 적용 | **미해소** — Edward R-14 쓰기 승인 후 Aiden이 수행(앱 변경과 독립). 로컬은 사전 통보 후 적용 완료(`db reset` 없음). 적용 직전 orphan 읽기 확인은 Aiden |

### 기록 (건수·메타)

- 코드 커밋: `23dbf52138baca58da496af3fd87c558bd00f742`
- **변경**: `admin/members/page.tsx`(GRADE_OPTIONS) · 마이그레이션 1개 · 테스트 2파일 4건 · 문서
- **판단근거**: shippers `grade`는 `zen_agency_shippers.grade`(FK 없음·별도 컬럼) → **유지** / admin/members는 `zen_profiles.grade_code`(grade_master FK) → **제거**. PLATINUM·VIP 사용처 전수 **3건**
- **orphan 판단**: 일반 ADD(실패시킴)·NOT VALID 미사용 — 로컬 실측 자기 테스트 잔여 2건 정리 후 적용, 운영은 Aiden 적용 직전 읽기
- **수정 전 FAIL**: FK `Tests 3 failed (3)` → 후 `3 passed` · 선택지 `expected 6 but got 4` FAIL → 후 PASS
- **`npm run build` 성공** · **`npm run test:regression` = `Test Files 366 passed | 1 skipped (367)` / `Tests 2807 passed | 1 expected fail | 16 skipped (2824)` — 실패 0건**
- **점검**: `ds11`(시그니처 변경 없음) · `lrtm` · `evidence` · `doc-links` OK · detect_changes(GRADE_OPTIONS 감지)
- **R-10**: 회원관리(PLATINUM·VIP 없음) · 승급 심사(오류 없음·page error 0) — 스크린샷 2장 저장소 밖 · error-logs 해당 없음(액션 변경 없음)

## [R-21 점검 결과]

- **`branch`**: 커밋 후 실행해 PR 코멘트에 출력 그대로 기재
- **`text`**: PR 본문·완료 코멘트 게시 전 실행해 기재
