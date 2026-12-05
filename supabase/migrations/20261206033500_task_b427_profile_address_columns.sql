-- ============================================================================
-- TASK-B-427 (Issue #1695): 개인 주소 컬럼 추가 (가입 시 주소 입력 · 내 정보 수정)
--
-- 대상: public.zen_profiles (개인 프로필 — 조직 주소와 분리해 자기 주소를 기록)
-- 구성: 조직 주소(zen_organizations)와 동일한 한글 6컬럼 + 영문 2컬럼
--       country_code(기본 KR) · state_province · city · address · address_detail
--       · zipcode · address_english · address_detail_english
--
-- 멱등: ADD COLUMN IF NOT EXISTS + COMMENT ON COLUMN — 재실행 결과 불변.
-- GRANT 불필요: 프로필 주변 컬럼 선례(IMP-089 phone_number)에도 GRANT가 없고
--               기록은 서버 액션(본인 세션/관리자 클라이언트) 경유로만 한다.
--
-- 롤백(적용 전 스냅샷 확보 후 실행):
--   ALTER TABLE public.zen_profiles DROP COLUMN IF EXISTS address_detail_english;
--   ALTER TABLE public.zen_profiles DROP COLUMN IF EXISTS address_english;
--   ALTER TABLE public.zen_profiles DROP COLUMN IF EXISTS zipcode;
--   ALTER TABLE public.zen_profiles DROP COLUMN IF EXISTS address_detail;
--   ALTER TABLE public.zen_profiles DROP COLUMN IF EXISTS address;
--   ALTER TABLE public.zen_profiles DROP COLUMN IF EXISTS city;
--   ALTER TABLE public.zen_profiles DROP COLUMN IF EXISTS state_province;
--   ALTER TABLE public.zen_profiles DROP COLUMN IF EXISTS country_code;
--   (DROP은 저장된 주소 데이터를 함께 지우므로 운영 적용은 Edward 승인 후 Aiden이 수행한다 — R-14)
--
-- 적용: 로컬 supabase db reset은 사전 통보 후(현재는 마이그레이션만 적용 예정).
-- ============================================================================

ALTER TABLE public.zen_profiles ADD COLUMN IF NOT EXISTS country_code text DEFAULT 'KR';
ALTER TABLE public.zen_profiles ADD COLUMN IF NOT EXISTS state_province text;
ALTER TABLE public.zen_profiles ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE public.zen_profiles ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE public.zen_profiles ADD COLUMN IF NOT EXISTS address_detail text;
ALTER TABLE public.zen_profiles ADD COLUMN IF NOT EXISTS zipcode text;
ALTER TABLE public.zen_profiles ADD COLUMN IF NOT EXISTS address_english text;
ALTER TABLE public.zen_profiles ADD COLUMN IF NOT EXISTS address_detail_english text;

COMMENT ON COLUMN public.zen_profiles.country_code IS '개인 주소 국가코드 (TASK-B-427, 기본 KR)';
COMMENT ON COLUMN public.zen_profiles.state_province IS '개인 주소 주/도 (TASK-B-427)';
COMMENT ON COLUMN public.zen_profiles.city IS '개인 주소 시/군/구 (TASK-B-427)';
COMMENT ON COLUMN public.zen_profiles.address IS '개인 주소 도로명/지번 (TASK-B-427)';
COMMENT ON COLUMN public.zen_profiles.address_detail IS '개인 주소 상세 (TASK-B-427)';
COMMENT ON COLUMN public.zen_profiles.zipcode IS '개인 주소 우편번호 (TASK-B-427)';
COMMENT ON COLUMN public.zen_profiles.address_english IS '개인 주소 영문 (TASK-B-427, 필수)';
COMMENT ON COLUMN public.zen_profiles.address_detail_english IS '개인 주소 영문 상세 (TASK-B-427)';
