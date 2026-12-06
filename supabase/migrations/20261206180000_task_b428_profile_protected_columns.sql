-- ============================================================================
-- TASK-B-428 (Issue #1700, 설계 확정 v3 + Jaison 확정 4건 반영 2026-12-06):
-- zen_profiles 보호 항목 변경 차단 장치 + 익명(anon) 변경 권한 회수
--
-- 목표: 일반 사용자 세션은 보호 항목(id·email·org_id·role·status·is_active·grade_code)을
--       어떤 접근 경로로도 바꾸지 못한다. 관리자 경로(JWT 관리자)·서버 권한은 현행 유지.
--
-- 조합 규칙 (v3 확정):
--   1단계 실행 주체(current_user) 판별:
--     · 'authenticated'가 아닌 주체 중 **anon은 제외** → anon의 보호 항목 변경은 거부
--     · 그 밖(service_role, SECURITY DEFINER 함수 소유자로 전환된 주체)은 통과
--   2단계 authenticated 세션:
--     · app_metadata.role이 ADMIN·ZENITH_SUPER_ADMIN(관리자) → 통과 (전후 동일)
--     · 그 밖의 역할 → 보호 항목의 **실제 변경(IS DISTINCT FROM)** 만 거부
--       (같은 값을 다시 쓰는 요청은 통과 — 일반 저장 화면이 보호 항목을 함께 보내도 동작)
--   · 거부 오류 문구에는 항목명·현재 값을 넣지 않는다(범용 메시지).
--   · app_metadata는 사용자가 수정할 수 없는 메타데이터(user_metadata와 별개) —
--     사용자가 user_metadata에 관리자 역할을 넣어도 판별에 쓰지 않는다.
--
-- 적용 순서 (Aiden 조건 4 / v2 보완 5): **앱(탈퇴 경로 서버 전환) 먼저, 마이그레이션 마지막.**
--   같은 배포에서 앱 적용 후 마이그레이션. 배포 파이프라인이 마이그레이션을 먼저
--   수행한다면 탈퇴 경로 앱 변경을 마이그레이션보다 먼저 병합한다.
--
-- 롤백 (장치 제거 + 익명 권한 복원, 1회로끝나는 멱등):
--   DROP TRIGGER IF EXISTS zen_profiles_protect_columns_trg ON public.zen_profiles;
--   DROP FUNCTION IF EXISTS public.zen_profiles_protect_columns();
--   GRANT UPDATE, INSERT ON public.zen_profiles TO anon;
--
-- 적용: 로컬은 사전 통보 후 supabase migration up (db reset 아님). 운영은 Edward 승인(R-14).
-- ============================================================================

BEGIN;

-- 1. 보호 항목 변경 차단 함수 (BEFORE UPDATE — SECURITY DEFINER를 쓰지 않는다:
--    current_user가 실행 세션의 역할 그대로여야 판별이 성립)
CREATE OR REPLACE FUNCTION public.zen_profiles_protect_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  jwt_role text;
BEGIN
  -- 보호 항목의 값이 실제로 달라질 때만 개입한다 (같은 값 재쓰기는 통과)
  IF TG_OP = 'UPDATE' AND (
       NEW.id          IS DISTINCT FROM OLD.id
    OR NEW.email       IS DISTINCT FROM OLD.email
    OR NEW.org_id      IS DISTINCT FROM OLD.org_id
    OR NEW.role        IS DISTINCT FROM OLD.role
    OR NEW.status      IS DISTINCT FROM OLD.status
    OR NEW.is_active   IS DISTINCT FROM OLD.is_active
    OR NEW.grade_code  IS DISTINCT FROM OLD.grade_code
  ) THEN
    -- 1단계: 실행 주체 — authenticated가 아니면 통과, 단 anon은 제외(거부)
    IF current_user <> 'authenticated' THEN
      IF current_user = 'anon' THEN
        RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'not allowed';
      END IF;
      RETURN NEW; -- service_role(서버 권한)·함수 소유자(DEFINER 전환) 통과
    END IF;

    -- 2단계: authenticated — app_metadata.role로 관리자 판별
    jwt_role := auth.jwt() -> 'app_metadata' ->> 'role';
    IF jwt_role IN ('ADMIN', 'ZENITH_SUPER_ADMIN') THEN
      RETURN NEW; -- 관리자 세션 경로 (전후 동일)
    END IF;

    -- 일반 세션의 보호 항목 실제 변경 — 거부 (범용 메시지: 항목명·값 없음)
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'not allowed';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS zen_profiles_protect_columns_trg ON public.zen_profiles;

CREATE TRIGGER zen_profiles_protect_columns_trg
  BEFORE UPDATE ON public.zen_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.zen_profiles_protect_columns();

-- 2. 익명(anon)의 컬럼 변경 권한 회수 (Aiden 조건 4 — 정책이 막고 있는 것의 위생 정리)
--    anon은 어떤 앱 경로로도 이 테이블을쓰지 않으며, 본인 행 정책도 TO authenticated 한정이라 무회귀.
REVOKE UPDATE, INSERT ON public.zen_profiles FROM anon;

-- 열 단위 GRANT도 함께 회수한다 (표 수준 REVOKE만으로는 열 단위 부여가 남는다 — IMP-222).
-- has_any_column_privilege 단언(TC-B428-2)으로 확인한다.
DO $$
DECLARE col text;
BEGIN
  FOR col IN
    SELECT column_name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'zen_profiles'
  LOOP
    EXECUTE format('REVOKE UPDATE (%I) ON public.zen_profiles FROM anon', col);
    EXECUTE format('REVOKE INSERT (%I) ON public.zen_profiles FROM anon', col);
  END LOOP;
END $$;

COMMENT ON FUNCTION public.zen_profiles_protect_columns() IS
  'TASK-B-428 (Issue #1700): 보호 항목 변경 차단 — 실행 주체+app_metadata 판별, IS DISTINCT FROM으로 실제 변경만 거부';

COMMIT;

-- ============================================================================
-- 롤백 SQL (위 주석의 롤백 블록과 동일 — 1회로끝나는 멱등)
--   DROP TRIGGER IF EXISTS zen_profiles_protect_columns_trg ON public.zen_profiles;
--   DROP FUNCTION IF EXISTS public.zen_profiles_protect_columns();
--   GRANT UPDATE ON public.zen_profiles TO anon;
-- ============================================================================
