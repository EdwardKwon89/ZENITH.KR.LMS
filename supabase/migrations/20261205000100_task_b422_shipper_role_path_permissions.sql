-- ============================================================================
-- TASK-B-422 (Issue #1679): 화주 4역할(SHIPPER·AGENCY_SHIPPER·CORPORATE·INDIVIDUAL)
--                        경로 권한을 목표표로 정렬
--
-- 목표표(JSJung 확정):
--   허용 = /orders /tracking /voc /support /mypage /address-book /shipper(전체) /ups-rates
--   거부 = /billing/invoice /finance /settlement
--
-- 안전 규칙(판정 기준 1·7):
--   - `getPermissionsByRole`는 **허용 행이 1건 이상인 역할은 DB 값만 쓰고 코드 기본값을
--     무시한다.** 따라서 행이 있는 역할은 **허용 집합 전체(8경로)를 한 번에 기록**하고,
--     그 밖의 기존 허용 행은 전부 거부로 정정한다(일부 행만 남겨 다른 경로가 사라지는 현상 방지).
--   - 허용 행이 **0건인 역할은 DB 변경을 하지 않는다** — 코드 기본값(rbac.ts STATIC_PERMISSIONS)
--     만으로 목표표가 성립하며, 이 환경에 일부 행만 만들면 집합이 깨진다.
--   - 멱등: 재실행 결과 불변(허용집합 upsert + 집합 밖 revoke).
--
-- 롤백(이 마이그레이션으로 만든/정정한 행만 되돌림):
--   DELETE FROM public.zen_role_permissions
--   WHERE role_code IN ('SHIPPER','AGENCY_SHIPPER','CORPORATE','INDIVIDUAL')
--     AND path IN ('/orders','/tracking','/voc','/support','/mypage',
--                  '/address-book','/shipper','/ups-rates');
--   (집합 밖으로 is_allowed=false로 정정한 행은 적용 전 스냅샷이 없으므로
--    되돌리기가 필요하면 적용 전 백업 테이블을 만들어 두고 재적용한다.)
--
-- 적용: 로컬은 supabase db reset(R-14) 사전 통보 후. 운영은 Edward 승인(R-14) 후.
-- 마이그레이션 번호: B-421(`20261204235500_task_b421_item_country_origin.sql`)보다 뒤 —
--   PR 직전에 Dave의 파일과 재대조한다.
-- ============================================================================

DO $$
DECLARE
  role_rec TEXT;
  allowed_paths TEXT[] := ARRAY[
    '/orders', '/tracking', '/voc', '/support',
    '/mypage', '/address-book', '/shipper', '/ups-rates'
  ];
  p TEXT;
BEGIN
  FOREACH role_rec IN ARRAY ARRAY['SHIPPER', 'AGENCY_SHIPPER', 'CORPORATE', 'INDIVIDUAL'] LOOP
    -- 행이 있는 역할만 정렬한다 (없는 환경은 코드 기본값이 목표 상태를 만든다)
    IF EXISTS (
      SELECT 1 FROM public.zen_role_permissions
      WHERE role_code = role_rec AND is_allowed = true
    ) THEN
      -- 1) 목표 허용 집합 전체를 upsert (부재 경로 추가 + 기존 행은 is_allowed=true)
      FOREACH p IN ARRAY allowed_paths LOOP
        INSERT INTO public.zen_role_permissions (role_code, menu_id, path, is_allowed)
        VALUES (role_rec, split_part(p, '/', 2), p, true)
        ON CONFLICT (role_code, path) DO UPDATE SET is_allowed = true;
      END LOOP;

      -- 2) 집합 밖의 기존 허용 행은 전부 거부로 정정 (DB 허용 집합 == 목표표)
      UPDATE public.zen_role_permissions
      SET is_allowed = false
      WHERE role_code = role_rec
        AND is_allowed = true
        AND NOT (path = ANY(allowed_paths));
    END IF;
  END LOOP;
END $$;
