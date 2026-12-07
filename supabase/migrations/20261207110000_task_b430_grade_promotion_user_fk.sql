-- ============================================================================
-- TASK-B-430 (Issue #1713): grade_promotion_request.user_id 외래 키 복구
--
-- 목표: user_id가 zen_profiles(id)를 참조하는 제약이 존재하고(ON DELETE CASCADE),
--       「등급 승급 심사」 목록 조회(zen_profiles:user_id 임베드)가 오류 없이 동작한다.
--
-- 경위 (마이그레이션 주석 한 줄): 20260506115337이 같은 이름의 제약을 zen_profiles로
--   재설정했으나, 20260521200000(IMP-049 통합)이 같은 이름의 제약을 DROP하고
--   재생성하지 않았다 — 같은 파일의 "Keep those ... stale profiles FKs" 주석과
--   "유지" 표기와 어긋난다.
--
-- 기존 행 처리 판단: ADD CONSTRAINT는 기존 행 중 zen_profiles에 없는 user_id가 있으면 실패한다.
--   → **실패시키는 방식(일반 ADD, NOT VALID 미사용)**을 택한다.
--   근거: ① 목표 상태가 "제약이 존재 + CASCADE 검증"이며 NOT VALID는 미검증 제약이라 미달
--         ② 실패 시 트랙잭션 롤백으로 멱등성이 유지된다(재실행 가능)
--         ③ 운영 적용은 Aiden이 R-14 읽기로 orphan을 먼저 확인한다(지시의 적용 직전 읽기와 정합)
--
-- 적용: 로컬은 사전 통보 후 supabase migration up (db reset 아님). 운영은 Edward 승인(R-14) 후 Aiden.
-- 롤백 (아래 주석 블록):
--   ALTER TABLE public.grade_promotion_request
--     DROP CONSTRAINT IF EXISTS grade_promotion_request_user_id_fkey;
--   -- 이전 상태(FK 없음)로 되돌린다. 목록 조회 임베드는 이전과 같이 오류로 돌아간다.
-- ============================================================================

BEGIN;

ALTER TABLE public.grade_promotion_request
  DROP CONSTRAINT IF EXISTS grade_promotion_request_user_id_fkey;

ALTER TABLE public.grade_promotion_request
  ADD CONSTRAINT grade_promotion_request_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES public.zen_profiles(id) ON DELETE CASCADE;

COMMENT ON CONSTRAINT grade_promotion_request_user_id_fkey ON public.grade_promotion_request IS
  'TASK-B-430 (Issue #1713): zen_profiles(id) 참조 · ON DELETE CASCADE (20260506115337 방침 복구)';

COMMIT;

-- ============================================================================
-- 롤백 SQL (멱등):
--   ALTER TABLE public.grade_promotion_request
--     DROP CONSTRAINT IF EXISTS grade_promotion_request_user_id_fkey;
-- ============================================================================
