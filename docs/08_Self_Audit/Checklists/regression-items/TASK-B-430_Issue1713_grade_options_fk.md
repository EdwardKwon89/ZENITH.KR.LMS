# 회귀 항목 — TASK-B-430 (Issue #1713) 회원 등급 선택지 정합 · 승급 심사 조회 복구

> 등록일: 2026-12-7 · 담당: Mike · 근거: R-09/LRTM · p2

## 대상 모듈

- `src/app/[locale]/(dashboard)/admin/members/page.tsx` — `GRADE_OPTIONS` 6→4(PLATINUM·VIP 제거)
- `supabase/migrations/20261207110000_task_b430_grade_promotion_user_fk.sql` — `grade_promotion_request.user_id` FK 복구(`zen_profiles(id)` · CASCADE)
- `AdminRepository.findPromotionRequests` — `zen_profiles:user_id` 임베드 조회

## 회귀 케이스

| ID | 구분 | 검증 내용 | 테스트 파일 | 실행 |
|:--|:--|:--|:--|:--|
| TC-B430-GRADE-1 | 신규 | 등급 선택지 4개(IRON·BRONZE·SILVER·GOLD) · PLATINUM·VIP 없음 | `tests/unit/admin/members-grade-options.test.tsx` | CI (vitest) |
| TC-B430-FK-1 | 신규 (실DB 값 단언) | 승급 신청 생성 → 목록 조회 임베드가 **신청자 프로필 값** 반환 | `tests/integration/task-b430-grade-promotion-fk.test.ts` | CI |
| TC-B430-FK-2 | 신규 (실DB 값 단언) | 존재하지 않는 `user_id` 신청 **거부**(23503) + 행 미잔존 | 동상 | CI |
| TC-B430-FK-3 | 신규 (실DB 값 단언) | 프로필 삭제 → 승급 신청 **CASCADE 삭제** | 동상 | CI |
| 갱신 | 기존 계약 | 승급 신청 생성·조회·처리 흐름(`requestGradePromotion`·`reviewGradePromotion`) | `tests/unit/member/grade-promotion.test.ts` | CI |

**수정 전 FAIL 근거**: FK 마이그레이션 적용 전 같은 테스트 `Tests 3 failed (3)`(임베드·거부·CASCADE) → 적용 후 `Tests 3 passed`. 선택지는 `GRADE_OPTIONS` revert 시 `expected 6 but got 4` FAIL → 복원 후 PASS.
