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
-- 적용 전 상태 보관(스냅샷):
--   `zen_role_permissions_b422_snapshot` 테이블에 **4역할의 전체 행(적용 전 값 그대로)**을
--   보관한다. 스냅샷이 비어 있을 때만 넣는다 — 재실행해도 적용 전 값을 덮어쓰지 않는다.
--   접근 통제: RLS 활성화 + PUBLIC·anon·authenticated 권한 회수(마이그레이션 재실행은
--   소유자이므로 계속 가능 — FORCE RLS는 쓰지 않는다).
--   ※ IMP-153("모든 public 테이블에 authenticated SELECT GRANT")과 의도적으로 충돌한다 —
--     접근 통제가 목표인 일시 스냅샷이므로 해당 테스트에서 이 테이블만 제외했다
--     (tests/unit/db/imp153-authenticated-grant-check.test.ts의 제외 주석 참조).
--
-- 롤백(적용 전 상태로 **정확히 복원** — 적용 전부터 있던 행도 그대로 되돌아온다):
--   BEGIN;
--   DELETE FROM public.zen_role_permissions
--   WHERE role_code IN ('SHIPPER', 'AGENCY_SHIPPER', 'CORPORATE', 'INDIVIDUAL');
--   INSERT INTO public.zen_role_permissions (id, role_code, menu_id, path, is_allowed, created_at)
--     SELECT id, role_code, menu_id, path, is_allowed, created_at
--     FROM public.zen_role_permissions_b422_snapshot;
--   DROP TABLE public.zen_role_permissions_b422_snapshot;
--   COMMIT;
--   - 이 마이그레이션 이전에 4역할 행이 한 건도 없던 환경(= 이 마이그레이션이 최초로 행을
--     만든 환경)이면 스냅샷이 비므로 복원 후에도 행이 없다 — 코드 기본값이 목표 상태다.
--   - 다른 역할의 행은 이 마이그레이션이 건드리지 않으므로 복원 대상도 아니다.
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
  -- 0) 적용 전 상태 보관 (재실행해도 원본을 덮어쓰지 않도록 스냅샷이 비어 있을 때만)
  CREATE TABLE IF NOT EXISTS public.zen_role_permissions_b422_snapshot
    (LIKE public.zen_role_permissions INCLUDING ALL);

  IF NOT EXISTS (SELECT 1 FROM public.zen_role_permissions_b422_snapshot) THEN
    INSERT INTO public.zen_role_permissions_b422_snapshot
    SELECT * FROM public.zen_role_permissions
    WHERE role_code IN ('SHIPPER', 'AGENCY_SHIPPER', 'CORPORATE', 'INDIVIDUAL');
  END IF;

  -- 접근 통제(재검토 1): 스냅샷은 anon·authenticated가 조회·변경할 수 없어야 한다.
  -- RLS를켜되 FORCE는 쓰지 않는다 — 소유자(마이그레이션 실행 계정)가 재실행 시
  -- 스냅샷을 계속 쓸 수 있어야 하며, 권한 회수는 REVOKE로 확실히 한다.
  ALTER TABLE public.zen_role_permissions_b422_snapshot ENABLE ROW LEVEL SECURITY;
  REVOKE ALL ON public.zen_role_permissions_b422_snapshot FROM PUBLIC, anon, authenticated;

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
