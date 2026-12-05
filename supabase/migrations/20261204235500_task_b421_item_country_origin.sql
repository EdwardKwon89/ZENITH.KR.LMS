-- TASK-B-421 (Issue #1677): 품목 원산지(country_origin, ISO 3166-1 alpha-3) 추가
--
-- 1) zen_order_items.country_origin 컬럼·제약
--    - NOT NULL + DEFAULT 'KOR' 한 문장으로 기존 행 백필과 신규 INSERT 기본값을 동시에 처리한다.
--    - CHECK 는 alpha-3 형식만 허용한다(대문자 3자리).
-- 2) create_order_atomic v9 = v8 전문 복제 + country_origin 명시 INSERT
--    - 시그니처(p_payload jsonb, p_user_id uuid, p_org_id uuid)·RETURNS jsonb·SECURITY DEFINER 불변.
--    - **배포 순서(JSJung 확정 2026-12-04)**: 컬럼 + 이 함수(v9)를 **앱보다 먼저** 올린다.
--      v9는 country_origin 이 없는(구버전 앱) 호출도 성공해야 하므로
--      COALESCE(NULLIF(값,''),'KOR') 로 처리한다 — NULL 이면 NOT NULL 위반이 나기 때문.
-- 3) 기존 마이그레이션(v8 이하)은 수정하지 않는다.
--
-- ROLLBACK: 앱 롤백 → v8 전문 재적용 → (최후) 아래 주석의 DROP 2문.

-- ── 1. 컬럼·제약 (앱 배포 전 적용) ────────────────────────────────────────────
ALTER TABLE public.zen_order_items
  ADD COLUMN IF NOT EXISTS country_origin text NOT NULL DEFAULT 'KOR';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'zen_order_items_country_origin_alpha3'
      AND conrelid = 'public.zen_order_items'::regclass
  ) THEN
    ALTER TABLE public.zen_order_items
      ADD CONSTRAINT zen_order_items_country_origin_alpha3
      CHECK (country_origin ~ '^[A-Z]{3}$');
  END IF;
END $$;

COMMENT ON COLUMN public.zen_order_items.country_origin IS
  'TASK-B-421: 품목 원산지 ISO 3166-1 alpha-3 (기본 KOR)';

CREATE OR REPLACE FUNCTION public.create_order_atomic(
  p_payload jsonb,
  p_user_id uuid,
  p_org_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $$
DECLARE
  v_order_id UUID;
  v_order_no TEXT;
  v_year TEXT;
  v_prefix TEXT := 'ZEN';
  v_pkg RECORD;
  v_item RECORD;
  v_pkg_id UUID;
  v_order_result JSONB;
  v_inv_id UUID;
  v_new_on_hand NUMERIC;
  v_new_reserved NUMERIC;
BEGIN
  -- 1. order_no 생성
  v_year := to_char(NOW(), 'YYYY');
  SELECT public.get_next_order_sequence(v_year, v_prefix) INTO v_order_no;
  -- 2. zen_orders Header 삽입 (v8: shipper_company 추가)
  INSERT INTO public.zen_orders (
    order_no,
    order_type,
    shipper_id,
    shipper_name,
    shipper_company,
    origin_port_id,
    dest_port_id,
    description,
    shipper_contact_name,
    shipper_contact_phone,
    shipper_contact_email,
    recipient_name,
    recipient_company,
    recipient_address,
    recipient_address_local,
    recipient_address_detail,
    recipient_phone,
    recipient_zipcode,
    recipient_pccc,
    recipient_email,
    recipient_country_code,
    recipient_state_province,
    recipient_city,
    shipper_address,
    shipper_address_english,
    shipper_address_detail_english,
    shipper_country_code,
    shipper_state_province,
    shipper_city,
    shipper_address_detail,
    shipper_zipcode,
    shipper_biz_no,
    delivery_notes,
    transport_mode,
    estimated_cost,
    ups_product_code,
    incoterms,
    cargo_details,
    status,
    created_by,
    created_at,
    updated_at,
    delivery_method,
    pickup_location,
    pickup_contact_name,
    pickup_contact_tel
  ) VALUES (
    v_order_no,
    p_payload->>'order_type',
    (p_payload->>'shipper_id')::UUID,
    p_payload->>'shipper_name',
    NULLIF(BTRIM(p_payload->>'shipper_company', E' \t\n\r\u00A0\u3000'), ''),
    (p_payload->>'origin_port_id')::UUID,
    (p_payload->>'dest_port_id')::UUID,
    p_payload->>'description',
    p_payload->>'shipper_contact_name',
    p_payload->>'shipper_contact_phone',
    p_payload->>'shipper_contact_email',
    p_payload->>'recipient_name',
    p_payload->>'recipient_company',
    p_payload->>'recipient_address',
    p_payload->>'recipient_address_local',
    p_payload->>'recipient_address_detail',
    p_payload->>'recipient_phone',
    p_payload->>'recipient_zipcode',
    p_payload->>'recipient_pccc',
    p_payload->>'recipient_email',
    p_payload->>'recipient_country_code',
    p_payload->>'recipient_state_province',
    p_payload->>'recipient_city',
    p_payload->>'shipper_address',
    p_payload->>'shipper_address_english',
    p_payload->>'shipper_address_detail_english',
    p_payload->>'shipper_country_code',
    p_payload->>'shipper_state_province',
    p_payload->>'shipper_city',
    p_payload->>'shipper_address_detail',
    p_payload->>'shipper_zipcode',
    p_payload->>'shipper_biz_no',
    p_payload->>'delivery_notes',
    p_payload->>'transport_mode',
    (p_payload->>'estimated_cost')::NUMERIC,
    p_payload->>'ups_product_code',
    p_payload->>'incoterms',
    '{}'::jsonb,
    'REGISTERED',
    p_user_id,
    NOW(),
    NOW(),
    COALESCE(p_payload->>'delivery_method', 'DIRECT'),
    p_payload->>'pickup_location',
    p_payload->>'pickup_contact_name',
    p_payload->>'pickup_contact_tel'
  ) RETURNING id INTO v_order_id;
  -- 3. zen_tracking_configs 삽입
  INSERT INTO public.zen_tracking_configs (
    order_id, tracking_no, provider_type, provider_name
  ) VALUES (
    v_order_id, 'ZN-' || v_order_no, 'VIRTUAL', 'ZSim (Virtual)'
  );
  -- 4. Packages 및 Items 삽입
  FOR v_pkg IN SELECT * FROM jsonb_to_recordset(p_payload->'packages') AS x(
    packing_unit TEXT, packing_count INT,
    length NUMERIC, width NUMERIC, height NUMERIC,
    gross_weight NUMERIC, volume NUMERIC,
    special_cargo_type TEXT, content_type TEXT, domestic_ref_no TEXT,
    items JSONB
  ) LOOP
    INSERT INTO public.zen_order_packages (
      order_id, packing_unit, packing_count,
      length, width, height, gross_weight, volume,
      special_cargo_type, content_type, domestic_ref_no, created_at
    ) VALUES (
      v_order_id,
      v_pkg.packing_unit, v_pkg.packing_count,
      v_pkg.length, v_pkg.width, v_pkg.height,
      v_pkg.gross_weight, v_pkg.volume,
      COALESCE(v_pkg.special_cargo_type, 'NONE'),
      COALESCE(v_pkg.content_type, 'GENERAL'),
      v_pkg.domestic_ref_no, NOW()
    ) RETURNING id INTO v_pkg_id;
    FOR v_item IN SELECT * FROM jsonb_to_recordset(v_pkg.items) AS y(
      sku_code TEXT, item_name TEXT, quantity INT,
      unit_price NUMERIC, currency TEXT, hs_code TEXT,
      item_packing_unit TEXT,
      -- TASK-B-421: 원산지(alpha-3). 구버전 앱 payload에는 없으므로 NULL 로 들어온다.
      country_origin TEXT
    ) LOOP
      INSERT INTO public.zen_order_items (
        order_id, package_id, sku_code, item_name,
        quantity, unit_price, currency, hs_code,
        item_packing_unit, country_origin, created_at
      ) VALUES (
        v_order_id, v_pkg_id,
        v_item.sku_code, v_item.item_name,
        v_item.quantity, v_item.unit_price,
        COALESCE(v_item.currency, 'USD'),
        v_item.hs_code, v_item.item_packing_unit,
        -- TASK-B-421: 값이 없으면(구버전 앱) 기본 KOR. NOT NULL 위반 방지.
        COALESCE(NULLIF(UPPER(BTRIM(COALESCE(v_item.country_origin, ''))), ''), 'KOR'),
        NOW()
      );
    END LOOP;
  END LOOP;
  -- 5. 인벤토리 예약 동기화
  FOR v_item IN
    SELECT sku_code, quantity
    FROM public.zen_order_items WHERE order_id = v_order_id
  LOOP
    IF v_item.sku_code IS NOT NULL AND v_item.quantity > 0 THEN
      SELECT id, on_hand_qty, reserved_qty INTO v_inv_id, v_new_on_hand, v_new_reserved
      FROM public.zen_inventory
      WHERE org_id = (p_payload->>'shipper_id')::UUID AND sku_code = v_item.sku_code
      FOR UPDATE;
      IF v_inv_id IS NOT NULL THEN
        UPDATE public.zen_inventory
        SET reserved_qty = reserved_qty + v_item.quantity, updated_at = NOW()
        WHERE id = v_inv_id;
        INSERT INTO public.zen_inventory_history (
          inventory_id, org_id, transaction_type, change_qty, result_qty,
          reference_id, remarks, created_by, created_at
        ) VALUES (
          v_inv_id, (p_payload->>'shipper_id')::UUID,
          'RESERVATION', v_item.quantity, v_new_on_hand,
          v_order_id, 'Order Registered (Atomic RPC v8): ' || v_order_id,
          p_user_id, NOW()
        );
      END IF;
    END IF;
  END LOOP;
  -- 6. 초기 order status history 생성
  INSERT INTO public.order_status_history (
    order_id, prev_status, next_status, reason, changed_by, created_at
  ) VALUES (
    v_order_id, NULL, 'REGISTERED',
    'Order Registered (Atomic RPC v9)', p_user_id, NOW()
  );
  -- 7. 결과 JSONB 리턴
  SELECT row_to_json(o) INTO v_order_result
  FROM public.zen_orders o WHERE id = v_order_id;
  RETURN v_order_result;
END;
$$;

-- ── ROLLBACK (순서: 앱 롤백 → 이 함수를 v8 본문으로 재적용 → 최후에 컬럼 제거) ──
--   v8 전문 재적용: supabase/migrations/20261130090100_task_b399_create_order_atomic_v8.sql
--   컬럼 제거(최후, 값 소실 주의 — 실행 전 스냅샷 필요):
--   ALTER TABLE public.zen_order_items DROP CONSTRAINT IF EXISTS zen_order_items_country_origin_alpha3;
--   ALTER TABLE public.zen_order_items DROP COLUMN IF EXISTS country_origin;
