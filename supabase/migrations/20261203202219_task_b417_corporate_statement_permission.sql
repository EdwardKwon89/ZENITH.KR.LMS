-- ============================================================================
-- TASK-B-417 (Issue #1657): CORPORATE 역할의 화주 청구서 화면 경로 허용
--
-- Aiden 권장안 A 확정(2026-12-03): /shipper/statements 경로만 부여 — 다른 /shipper
-- 화면(ups-rates·invoices 등)의 이용 역할은 바꾸지 않는다(목표 5).
--
-- 안전 규칙(설계 §1-2, Jaison 요청 1):
--   - 허용 행이 **1건 이상인 환경**에서만 이 경로 1행을 추가한다.
--   - 허용 행이 **0건인 환경**에서는 DB 변경을 하지 않는다 — 코드 기본값(rbac.ts의
--     STATIC_PERMISSIONS + page-helpers.ts)만으로 목표 상태가 성립하며, 이 환경에
--     행을 1건만 추가하면 다른 메뉴가 누락될 수 있다.
--   - ON CONFLICT는 DO UPDATE SET is_allowed=true (이 경로 1행만) — Aiden 설계 확정.
--     같은 경로가 false로 저장돼 있으면 DO NOTHING은 목표 상태를 조용히 미달시킨다.
--     적용 전 확인에서 false 행이 발견되면 Edward·Aiden 승인 후 적용한다.
--
-- 롤백(적용 전 스냅샷 기준, 해당 1건만 실행):
--   (a) 적용 전 이 경로 행이 없었던 경우
--   DELETE FROM public.zen_role_permissions
--   WHERE role_code = 'CORPORATE' AND path = '/shipper/statements';
--   (b) 적용 전 이 경로 행이 is_allowed=false였던 경우
--   UPDATE public.zen_role_permissions SET is_allowed = false
--   WHERE role_code = 'CORPORATE' AND path = '/shipper/statements';
--
-- 적용: 로컬은 supabase db reset(R-14). 운영은 Edward 승인(R-14) 후 Aiden이 수행한다.
-- ============================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.zen_role_permissions
    WHERE role_code = 'CORPORATE' AND is_allowed = true
  ) THEN
    INSERT INTO public.zen_role_permissions (role_code, menu_id, path, is_allowed)
    VALUES ('CORPORATE', 'statements', '/shipper/statements', true)
    ON CONFLICT (role_code, path) DO UPDATE SET is_allowed = true;
  END IF;
END $$;
