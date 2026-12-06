# 회귀 항목 — TASK-B-428 (Issue #1700) 프로필 보호 항목 변경 경로 정렬

> 등록일: 2026-12-6 · 담당: Mike · 근거: R-09/LRTM · R-01 높음

## 대상 모듈

- `supabase/migrations/20261206180000_task_b428_profile_protected_columns.sql` — 보호 항목 차단 트리거 + anon UPDATE 회수
- `src/app/actions/admin/member.ts` — `withdrawUser`(서버 권한 전환)
- `zen_profiles` UPDATE 경로 전체(사용자 세션·서버 권한·DEFINER RPC)

## 회귀 케이스

| ID | 구분 | 검증 내용 | 테스트 파일 | 실행 |
|:--|:--|:--|:--|:--|
| TC-B428-1 | 신규 (실DB 값 단언) | 7개 역할 세션 보호 항목 변경 시도 → **값 불변** | `tests/integration/task-b428-profile-protected-columns.test.ts` | CI (vitest) |
| TC-B428-2 | 신규 | anon 세션 보호 항목 → 값 불변 (조건 1) | 동상 | CI |
| TC-B428-3 | 신규 | 허용 항목(이름·주소) 정상 저장 | 동상 | CI |
| TC-B428-4 | 신규 | **ADMIN·최고관리자 한정** 타인 행 보호 항목 변경 → 값 저장 | 동상 | CI |
| TC-B428-5 | 신규 | MANAGER·SUB_ADMIN 타인 행 변경 → **전후 동일**(반환+저장값) | 동상 | CI |
| TC-B428-6 | 신규 | `user_metadata` 관리자 역할 → 값 불변 (Aiden 조건 5) | 동상 | CI |
| TC-B428-7 | 신규 | 같은 값 재쓰기 통과 — 값 유지 (Jaison 보완 3) | 동상 | CI |
| TC-B428-8 | 신규 (무회귀) | 탈퇴 — 서버 권한으로 본인 `is_active`만 변경 | 동상 | CI |
| TC-B428-9 | 신규 (무회귀) | `approve_organization`(DEFINER) 보호 항목 변경 → 값 저장 | 동상 | CI |
| TC-B428-10 | 신규 (무회귀) | 가입 트리거 `handle_new_user` 프로필 생성 | 동상 | CI |
| TC-B428-11 | 신규 | 서버 권한의 upsert(충돌 시 갱신) 통과 — 값 단언 · anon의 표·열 단위 UPDATE·INSERT 권한 회수 단언 포함 | 동상 | CI |
| 갱신 | 기존 계약 | `updateMyProfile` 허용 항목 저장 · `getMyProfile` 조회 · affiliation | `tests/unit/member/profile.test.ts` · `tests/unit/logistics/affiliation.test.ts` | CI |

**수정 전 검증 실측 완료, 상세 비공개**(R-21 §2) — 같은 테스트로 적용 전후 상태를 검증.
