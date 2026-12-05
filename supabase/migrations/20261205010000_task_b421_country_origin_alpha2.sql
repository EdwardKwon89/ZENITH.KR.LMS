-- TASK-B-421 후속 (Issue #1677): 품목 원산지를 **alpha-3 → alpha-2**로 통일 (JSJung 확정 2026-12-05)
--
-- 1) 기존 alpha-3 CHECK 제거 → **목록 전체(249건)** alpha-3→alpha-2 변환 → DEFAULT 'KR'·CHECK(2자리) 교체
--    - KOR만 바꾸지 않고 대응표 전체로 변환한다(멱등: 이미 2자리면 그대로).
--    - 남은 값이 2자리 형식이 아니면 안전하게 'KR'로 정규화한다.
-- 2) create_order_atomic v10 = v9 전문 복제 + country_origin 입력을 alpha-2로 정규화
--    - **병합 시점 앱(3자리 전송)이 RPC를 호출해도 실패하지 않아야 한다**(DB 선적용) — 3자리는 대응표로 변환.
--    - 단, `updateOrder`의 **직접 INSERT 경로는 이 보호를 받지 않는다** → DB와 앱은 같은 배포에 묶는다.
-- 3) 새 테이블·백업 테이블을 만들지 않는다(권한 차단 대상 없음).
-- 4) 기존 마이그레이션 파일은 수정하지 않는다.
--
-- ROLLBACK: 앱 롤백 → v9 전문 재적용 → 아래 주석의 DROP/ADD 문(alpha-2 → alpha-3 복원은 대응표 역변환 필요).
-- ── 1. 제약·기본값·값 변환 ───────────────────────────────────────────────────
ALTER TABLE public.zen_order_items
  DROP CONSTRAINT IF EXISTS zen_order_items_country_origin_alpha3;

WITH origin_map(alpha3, alpha2) AS (
  VALUES
    ('ABW', 'AW'),
    ('AFG', 'AF'),
    ('AGO', 'AO'),
    ('AIA', 'AI'),
    ('ALA', 'AX'),
    ('ALB', 'AL'),
    ('AND', 'AD'),
    ('ARE', 'AE'),
    ('ARG', 'AR'),
    ('ARM', 'AM'),
    ('ASM', 'AS'),
    ('ATA', 'AQ'),
    ('ATF', 'TF'),
    ('ATG', 'AG'),
    ('AUS', 'AU'),
    ('AUT', 'AT'),
    ('AZE', 'AZ'),
    ('BDI', 'BI'),
    ('BEL', 'BE'),
    ('BEN', 'BJ'),
    ('BES', 'BQ'),
    ('BFA', 'BF'),
    ('BGD', 'BD'),
    ('BGR', 'BG'),
    ('BHR', 'BH'),
    ('BHS', 'BS'),
    ('BIH', 'BA'),
    ('BLM', 'BL'),
    ('BLR', 'BY'),
    ('BLZ', 'BZ'),
    ('BMU', 'BM'),
    ('BOL', 'BO'),
    ('BRA', 'BR'),
    ('BRB', 'BB'),
    ('BRN', 'BN'),
    ('BTN', 'BT'),
    ('BVT', 'BV'),
    ('BWA', 'BW'),
    ('CAF', 'CF'),
    ('CAN', 'CA'),
    ('CCK', 'CC'),
    ('CHE', 'CH'),
    ('CHL', 'CL'),
    ('CHN', 'CN'),
    ('CIV', 'CI'),
    ('CMR', 'CM'),
    ('COD', 'CD'),
    ('COG', 'CG'),
    ('COK', 'CK'),
    ('COL', 'CO'),
    ('COM', 'KM'),
    ('CPV', 'CV'),
    ('CRI', 'CR'),
    ('CUB', 'CU'),
    ('CUW', 'CW'),
    ('CXR', 'CX'),
    ('CYM', 'KY'),
    ('CYP', 'CY'),
    ('CZE', 'CZ'),
    ('DEU', 'DE'),
    ('DJI', 'DJ'),
    ('DMA', 'DM'),
    ('DNK', 'DK'),
    ('DOM', 'DO'),
    ('DZA', 'DZ'),
    ('ECU', 'EC'),
    ('EGY', 'EG'),
    ('ERI', 'ER'),
    ('ESH', 'EH'),
    ('ESP', 'ES'),
    ('EST', 'EE'),
    ('ETH', 'ET'),
    ('FIN', 'FI'),
    ('FJI', 'FJ'),
    ('FLK', 'FK'),
    ('FRA', 'FR'),
    ('FRO', 'FO'),
    ('FSM', 'FM'),
    ('GAB', 'GA'),
    ('GBR', 'GB'),
    ('GEO', 'GE'),
    ('GGY', 'GG'),
    ('GHA', 'GH'),
    ('GIB', 'GI'),
    ('GIN', 'GN'),
    ('GLP', 'GP'),
    ('GMB', 'GM'),
    ('GNB', 'GW'),
    ('GNQ', 'GQ'),
    ('GRC', 'GR'),
    ('GRD', 'GD'),
    ('GRL', 'GL'),
    ('GTM', 'GT'),
    ('GUF', 'GF'),
    ('GUM', 'GU'),
    ('GUY', 'GY'),
    ('HKG', 'HK'),
    ('HMD', 'HM'),
    ('HND', 'HN'),
    ('HRV', 'HR'),
    ('HTI', 'HT'),
    ('HUN', 'HU'),
    ('IDN', 'ID'),
    ('IMN', 'IM'),
    ('IND', 'IN'),
    ('IOT', 'IO'),
    ('IRL', 'IE'),
    ('IRN', 'IR'),
    ('IRQ', 'IQ'),
    ('ISL', 'IS'),
    ('ISR', 'IL'),
    ('ITA', 'IT'),
    ('JAM', 'JM'),
    ('JEY', 'JE'),
    ('JOR', 'JO'),
    ('JPN', 'JP'),
    ('KAZ', 'KZ'),
    ('KEN', 'KE'),
    ('KGZ', 'KG'),
    ('KHM', 'KH'),
    ('KIR', 'KI'),
    ('KNA', 'KN'),
    ('KOR', 'KR'),
    ('KWT', 'KW'),
    ('LAO', 'LA'),
    ('LBN', 'LB'),
    ('LBR', 'LR'),
    ('LBY', 'LY'),
    ('LCA', 'LC'),
    ('LIE', 'LI'),
    ('LKA', 'LK'),
    ('LSO', 'LS'),
    ('LTU', 'LT'),
    ('LUX', 'LU'),
    ('LVA', 'LV'),
    ('MAC', 'MO'),
    ('MAF', 'MF'),
    ('MAR', 'MA'),
    ('MCO', 'MC'),
    ('MDA', 'MD'),
    ('MDG', 'MG'),
    ('MDV', 'MV'),
    ('MEX', 'MX'),
    ('MHL', 'MH'),
    ('MKD', 'MK'),
    ('MLI', 'ML'),
    ('MLT', 'MT'),
    ('MMR', 'MM'),
    ('MNE', 'ME'),
    ('MNG', 'MN'),
    ('MNP', 'MP'),
    ('MOZ', 'MZ'),
    ('MRT', 'MR'),
    ('MSR', 'MS'),
    ('MTQ', 'MQ'),
    ('MUS', 'MU'),
    ('MWI', 'MW'),
    ('MYS', 'MY'),
    ('MYT', 'YT'),
    ('NAM', 'NA'),
    ('NCL', 'NC'),
    ('NER', 'NE'),
    ('NFK', 'NF'),
    ('NGA', 'NG'),
    ('NIC', 'NI'),
    ('NIU', 'NU'),
    ('NLD', 'NL'),
    ('NOR', 'NO'),
    ('NPL', 'NP'),
    ('NRU', 'NR'),
    ('NZL', 'NZ'),
    ('OMN', 'OM'),
    ('PAK', 'PK'),
    ('PAN', 'PA'),
    ('PCN', 'PN'),
    ('PER', 'PE'),
    ('PHL', 'PH'),
    ('PLW', 'PW'),
    ('PNG', 'PG'),
    ('POL', 'PL'),
    ('PRI', 'PR'),
    ('PRK', 'KP'),
    ('PRT', 'PT'),
    ('PRY', 'PY'),
    ('PSE', 'PS'),
    ('PYF', 'PF'),
    ('QAT', 'QA'),
    ('REU', 'RE'),
    ('ROU', 'RO'),
    ('RUS', 'RU'),
    ('RWA', 'RW'),
    ('SAU', 'SA'),
    ('SDN', 'SD'),
    ('SEN', 'SN'),
    ('SGP', 'SG'),
    ('SGS', 'GS'),
    ('SHN', 'SH'),
    ('SJM', 'SJ'),
    ('SLB', 'SB'),
    ('SLE', 'SL'),
    ('SLV', 'SV'),
    ('SMR', 'SM'),
    ('SOM', 'SO'),
    ('SPM', 'PM'),
    ('SRB', 'RS'),
    ('SSD', 'SS'),
    ('STP', 'ST'),
    ('SUR', 'SR'),
    ('SVK', 'SK'),
    ('SVN', 'SI'),
    ('SWE', 'SE'),
    ('SWZ', 'SZ'),
    ('SXM', 'SX'),
    ('SYC', 'SC'),
    ('SYR', 'SY'),
    ('TCA', 'TC'),
    ('TCD', 'TD'),
    ('TGO', 'TG'),
    ('THA', 'TH'),
    ('TJK', 'TJ'),
    ('TKL', 'TK'),
    ('TKM', 'TM'),
    ('TLS', 'TL'),
    ('TON', 'TO'),
    ('TTO', 'TT'),
    ('TUN', 'TN'),
    ('TUR', 'TR'),
    ('TUV', 'TV'),
    ('TWN', 'TW'),
    ('TZA', 'TZ'),
    ('UGA', 'UG'),
    ('UKR', 'UA'),
    ('UMI', 'UM'),
    ('URY', 'UY'),
    ('USA', 'US'),
    ('UZB', 'UZ'),
    ('VAT', 'VA'),
    ('VCT', 'VC'),
    ('VEN', 'VE'),
    ('VGB', 'VG'),
    ('VIR', 'VI'),
    ('VNM', 'VN'),
    ('VUT', 'VU'),
    ('WLF', 'WF'),
    ('WSM', 'WS'),
    ('YEM', 'YE'),
    ('ZAF', 'ZA'),
    ('ZMB', 'ZM'),
    ('ZWE', 'ZW')
)
UPDATE public.zen_order_items i
SET country_origin = m.alpha2
FROM origin_map m
WHERE upper(btrim(i.country_origin)) = m.alpha3;

-- 대응표에 없는 값(빈 값·형식 위반)은 안전하게 KR로 정규화한다.
UPDATE public.zen_order_items
SET country_origin = 'KR'
WHERE country_origin IS NULL OR country_origin !~ '^[A-Z]{2}$';

ALTER TABLE public.zen_order_items
  ALTER COLUMN country_origin SET DEFAULT 'KR';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'zen_order_items_country_origin_alpha2'
      AND conrelid = 'public.zen_order_items'::regclass
  ) THEN
    ALTER TABLE public.zen_order_items
      ADD CONSTRAINT zen_order_items_country_origin_alpha2
      CHECK (country_origin ~ '^[A-Z]{2}$');
  END IF;
END $$;

COMMENT ON COLUMN public.zen_order_items.country_origin IS
  'TASK-B-421 후속: 품목 원산지 ISO 3166-1 alpha-2 (기본 KR)';

-- ── 2. RPC v10 ───────────────────────────────────────────────────────────────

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
  -- alpha-3 → alpha-2 대응표(249건). 3자리 입력 보호용.
  v_origin_map jsonb := '{"ABW":"AW","AFG":"AF","AGO":"AO","AIA":"AI","ALA":"AX","ALB":"AL","AND":"AD","ARE":"AE","ARG":"AR","ARM":"AM","ASM":"AS","ATA":"AQ","ATF":"TF","ATG":"AG","AUS":"AU","AUT":"AT","AZE":"AZ","BDI":"BI","BEL":"BE","BEN":"BJ","BES":"BQ","BFA":"BF","BGD":"BD","BGR":"BG","BHR":"BH","BHS":"BS","BIH":"BA","BLM":"BL","BLR":"BY","BLZ":"BZ","BMU":"BM","BOL":"BO","BRA":"BR","BRB":"BB","BRN":"BN","BTN":"BT","BVT":"BV","BWA":"BW","CAF":"CF","CAN":"CA","CCK":"CC","CHE":"CH","CHL":"CL","CHN":"CN","CIV":"CI","CMR":"CM","COD":"CD","COG":"CG","COK":"CK","COL":"CO","COM":"KM","CPV":"CV","CRI":"CR","CUB":"CU","CUW":"CW","CXR":"CX","CYM":"KY","CYP":"CY","CZE":"CZ","DEU":"DE","DJI":"DJ","DMA":"DM","DNK":"DK","DOM":"DO","DZA":"DZ","ECU":"EC","EGY":"EG","ERI":"ER","ESH":"EH","ESP":"ES","EST":"EE","ETH":"ET","FIN":"FI","FJI":"FJ","FLK":"FK","FRA":"FR","FRO":"FO","FSM":"FM","GAB":"GA","GBR":"GB","GEO":"GE","GGY":"GG","GHA":"GH","GIB":"GI","GIN":"GN","GLP":"GP","GMB":"GM","GNB":"GW","GNQ":"GQ","GRC":"GR","GRD":"GD","GRL":"GL","GTM":"GT","GUF":"GF","GUM":"GU","GUY":"GY","HKG":"HK","HMD":"HM","HND":"HN","HRV":"HR","HTI":"HT","HUN":"HU","IDN":"ID","IMN":"IM","IND":"IN","IOT":"IO","IRL":"IE","IRN":"IR","IRQ":"IQ","ISL":"IS","ISR":"IL","ITA":"IT","JAM":"JM","JEY":"JE","JOR":"JO","JPN":"JP","KAZ":"KZ","KEN":"KE","KGZ":"KG","KHM":"KH","KIR":"KI","KNA":"KN","KOR":"KR","KWT":"KW","LAO":"LA","LBN":"LB","LBR":"LR","LBY":"LY","LCA":"LC","LIE":"LI","LKA":"LK","LSO":"LS","LTU":"LT","LUX":"LU","LVA":"LV","MAC":"MO","MAF":"MF","MAR":"MA","MCO":"MC","MDA":"MD","MDG":"MG","MDV":"MV","MEX":"MX","MHL":"MH","MKD":"MK","MLI":"ML","MLT":"MT","MMR":"MM","MNE":"ME","MNG":"MN","MNP":"MP","MOZ":"MZ","MRT":"MR","MSR":"MS","MTQ":"MQ","MUS":"MU","MWI":"MW","MYS":"MY","MYT":"YT","NAM":"NA","NCL":"NC","NER":"NE","NFK":"NF","NGA":"NG","NIC":"NI","NIU":"NU","NLD":"NL","NOR":"NO","NPL":"NP","NRU":"NR","NZL":"NZ","OMN":"OM","PAK":"PK","PAN":"PA","PCN":"PN","PER":"PE","PHL":"PH","PLW":"PW","PNG":"PG","POL":"PL","PRI":"PR","PRK":"KP","PRT":"PT","PRY":"PY","PSE":"PS","PYF":"PF","QAT":"QA","REU":"RE","ROU":"RO","RUS":"RU","RWA":"RW","SAU":"SA","SDN":"SD","SEN":"SN","SGP":"SG","SGS":"GS","SHN":"SH","SJM":"SJ","SLB":"SB","SLE":"SL","SLV":"SV","SMR":"SM","SOM":"SO","SPM":"PM","SRB":"RS","SSD":"SS","STP":"ST","SUR":"SR","SVK":"SK","SVN":"SI","SWE":"SE","SWZ":"SZ","SXM":"SX","SYC":"SC","SYR":"SY","TCA":"TC","TCD":"TD","TGO":"TG","THA":"TH","TJK":"TJ","TKL":"TK","TKM":"TM","TLS":"TL","TON":"TO","TTO":"TT","TUN":"TN","TUR":"TR","TUV":"TV","TWN":"TW","TZA":"TZ","UGA":"UG","UKR":"UA","UMI":"UM","URY":"UY","USA":"US","UZB":"UZ","VAT":"VA","VCT":"VC","VEN":"VE","VGB":"VG","VIR":"VI","VNM":"VN","VUT":"VU","WLF":"WF","WSM":"WS","YEM":"YE","ZAF":"ZA","ZMB":"ZM","ZWE":"ZW"}'::jsonb;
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
        -- TASK-B-421 후속: 입력을 alpha-2로 정규화한다.
        --   2자리 → 그대로, 3자리 → 대응표로 변환(병합 시점 3자리 앱 보호), 없음/기타 → KR.
        COALESCE(
          NULLIF(
            CASE
              WHEN length(btrim(coalesce(v_item.country_origin, ''))) = 2
                THEN upper(btrim(v_item.country_origin))
              WHEN length(btrim(coalesce(v_item.country_origin, ''))) = 3
                THEN COALESCE(v_origin_map ->> upper(btrim(v_item.country_origin)), 'KR')
              ELSE ''
            END, ''),
          'KR'),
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
    'Order Registered (Atomic RPC v10)', p_user_id, NOW()
  );
  -- 7. 결과 JSONB 리턴
  SELECT row_to_json(o) INTO v_order_result
  FROM public.zen_orders o WHERE id = v_order_id;
  RETURN v_order_result;
END;
$$;

-- ── ROLLBACK (순서: 앱 롤백 → v9 함수 재적용 → 제약/기본값 복원) ──
--   v9 전문 재적용: supabase/migrations/20261204235500_task_b421_item_country_origin.sql 의 함수 부분
--   제약·기본값 복원(값은 alpha-2로 남으므로 alpha-3 CHECK 복원 전에 역변환이 필요하다):
--   ALTER TABLE public.zen_order_items DROP CONSTRAINT IF EXISTS zen_order_items_country_origin_alpha2;
--   ALTER TABLE public.zen_order_items ALTER COLUMN country_origin SET DEFAULT 'KOR';
--   UPDATE public.zen_order_items SET country_origin = m.alpha3
--     FROM (VALUES ('AFG','AF'), ... ) AS m(alpha3, alpha2)
--     WHERE country_origin = m.alpha2;
--   ALTER TABLE public.zen_order_items ADD CONSTRAINT zen_order_items_country_origin_alpha3 CHECK (country_origin ~ '^[A-Z]{3}$');
