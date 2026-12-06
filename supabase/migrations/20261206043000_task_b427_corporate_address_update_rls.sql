-- ============================================================================
-- TASK-B-427 (Issue #1695, 판별 기준 안 A — JSJung 확정 2026-12-06): 자기 법인 주소
-- 저장 가능 역할 확장 — 신규 법인 가입 역할 6종(SHIPPER·CARRIER·AGENCY·CORPORATE·
-- CUSTOMS_BROKER·DELIVERY_AGENT = ORG_TYPE_TO_ROLE 값)이 자기 법인 주소를 저장할 수
-- 있도록 UPDATE RLS 정책의 role 목록을 확장한다. (관리자 ADMIN은 현행 포함)
--
-- 판정 기준 (함께 반영):
--   · 자기 법인 주소 저장: 앱(updateOrganizationInfo 주소 전용 경로) + DB(본 정책) 양쪽에서
--     성공하며 **저장된 값**으로 단언한다.
--   · 주소 외 항목·다른 법인 주소: 앱 레벨에서 거부한다(주소 외 편집은 현행 허용 역할만,
--     다른 조직 행은 정책의 own-org 조건과 RLS로 0행). GRANT는 주소 8컬럼 + 법인정보 5컬럼이
--     기존 마이그레이션(20260807100000, 20260811010000)에 이미 부여되어 있어 바꾸지 않는다 —
--     주소 외 항목의 최종 차단은 서버 액션이 수행한다(Jaison 확정: "서버에서 제한").
--   · 합류 구성원(MEMBER)·대리점 화주 계정(AGENCY_SHIPPER)은 본 정책의 role 목록에 없으므로
--     DB에서 0행 → 조회만 성립한다.
--
-- 롤백: 이전 정책(role 4종)으로 복원
--   DROP POLICY IF EXISTS "Allow org members to update their organization" ON public.zen_organizations;
--   CREATE POLICY "Allow org members to update their organization"
--   ON public.zen_organizations FOR UPDATE TO authenticated
--   USING (id = (SELECT org_id FROM public.zen_profiles WHERE id = auth.uid())
--     AND EXISTS (SELECT 1 FROM public.zen_profiles WHERE id = auth.uid()
--                 AND role IN ('CORPORATE', 'ADMIN', 'AGENCY', 'SHIPPER')))
--   WITH CHECK (id = (SELECT org_id FROM public.zen_profiles WHERE id = auth.uid())
--     AND EXISTS (SELECT 1 FROM public.zen_profiles WHERE id = auth.uid()
--                 AND role IN ('CORPORATE', 'ADMIN', 'AGENCY', 'SHIPPER')));
--
-- 적용: 로컬은 사전 통보 후 supabase migration up( db reset 아님 ). 운영은 Edward 승인(R-14).
-- ============================================================================

DROP POLICY IF EXISTS "Allow org members to update their organization" ON public.zen_organizations;

CREATE POLICY "Allow org members to update their organization"
ON public.zen_organizations
FOR UPDATE TO authenticated
USING (
  id = (SELECT org_id FROM public.zen_profiles WHERE id = auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.zen_profiles
    WHERE id = auth.uid() AND role IN (
      'CORPORATE', 'ADMIN', 'AGENCY', 'SHIPPER',
      'CARRIER', 'CUSTOMS_BROKER', 'DELIVERY_AGENT'
    )
  )
)
WITH CHECK (
  id = (SELECT org_id FROM public.zen_profiles WHERE id = auth.uid())
  AND EXISTS (
    SELECT 1 FROM public.zen_profiles
    WHERE id = auth.uid() AND role IN (
      'CORPORATE', 'ADMIN', 'AGENCY', 'SHIPPER',
      'CARRIER', 'CUSTOMS_BROKER', 'DELIVERY_AGENT'
    )
  )
);
