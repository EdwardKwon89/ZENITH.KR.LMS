// TASK-B-421 (Issue #1677) — country_origin 실DB 값 단언 회귀 (R-09/R-14).
//
// 정적 검사가 아니라 실제 DB 동작을 증명한다. 로컬 Supabase 전용(원격 호출 없음).
// 런타임 난수 UUID 픽스처 + BEGIN…ROLLBACK(잔여 행 없음) + afterAll 방어 정리.
//
// 케이스:
//   TC-421-DB-01 컬럼 NOT NULL·DEFAULT 'KOR'·CHECK(alpha-3) 존재
//   TC-421-DB-02 RPC v9: country_origin 미전달(구버전 앱) → KOR 저장
//   TC-421-DB-03 RPC v9: 'JPN' 전달 → JPN 저장
//   TC-421-DB-04 RPC v9: ' jpn ' 전달 → JPN 정규화 저장
//   TC-421-DB-05 RPC v9: 빈 문자열 전달 → KOR 저장
//   TC-421-DB-06 DB CHECK: 소문자/2자리 직접 UPDATE는 거부된다
//   TC-421-DB-07 v9 함수 시그니처·DEFINER·search_path 유지
import { describe, it, expect, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { psql } from './helpers/db';

const USER_ID = randomUUID();
const ORG_ID = randomUUID();
const EMAIL = `b421-${randomUUID().slice(0, 8)}@test.invalid`;

type ResultRow = {
  case_id: string;
  origin: string | null;
};

function fixtureSql(): string {
  return `
\\set ON_ERROR_STOP on
BEGIN;

INSERT INTO auth.users (id, email) VALUES ('${USER_ID}', '${EMAIL}');
INSERT INTO public.zen_organizations (id, name, type, status)
VALUES ('${ORG_ID}', 'B421 Regression Org', 'SHIPPER', 'ACTIVE');
INSERT INTO public.zen_profiles (id, org_id, email, role, status)
VALUES ('${USER_ID}', '${ORG_ID}', '${EMAIL}', 'SHIPPER', 'ACTIVE')
ON CONFLICT (id) DO UPDATE
  SET org_id = EXCLUDED.org_id, role = EXCLUDED.role, status = EXCLUDED.status;

CREATE TEMP TABLE tb421_results (
  case_id text, order_id uuid, origin text, check_rejected boolean
) ON COMMIT DROP;

DO $b421$
DECLARE
  v_user uuid := '${USER_ID}';
  v_org uuid := '${ORG_ID}';
  v_origin_port uuid;
  v_dest_port uuid;
  v_base jsonb;
  v_res jsonb;
  v_order uuid;
  v_rejected boolean;
BEGIN
  SELECT id INTO v_origin_port FROM public.zen_ports WHERE type = 'AIR' ORDER BY code LIMIT 1;
  SELECT id INTO v_dest_port  FROM public.zen_ports WHERE type = 'AIR' ORDER BY code DESC LIMIT 1;

  v_base := jsonb_build_object(
    'order_type', 'B2B',
    'shipper_id', v_org,
    'shipper_name', 'B421 Shipper',
    'origin_port_id', v_origin_port,
    'dest_port_id', v_dest_port,
    'recipient_name', 'Recv B421',
    'recipient_country_code', 'US',
    'transport_mode', 'AIR'
  );

  -- (a) country_origin 미전달 — 구버전 앱
  v_res := public.create_order_atomic(
    v_base || jsonb_build_object('packages', jsonb_build_array(jsonb_build_object(
      'packing_unit', 'BOX', 'packing_count', 1,
      'gross_weight', 5, 'special_cargo_type', 'NONE', 'content_type', 'GENERAL',
      'items', jsonb_build_array(jsonb_build_object(
        'item_name', 'Item No Origin', 'quantity', 1, 'unit_price', 10,
        'currency', 'USD', 'item_packing_unit', 'PCE'))
    ))), v_user, v_org);
  v_order := (v_res->>'id')::uuid;
  INSERT INTO tb421_results (case_id, order_id) VALUES ('a', v_order);
  INSERT INTO tb421_results (case_id, origin)
    SELECT 'a', i.country_origin FROM public.zen_order_items i WHERE i.order_id = v_order;

  -- (b) 'JPN'
  v_res := public.create_order_atomic(
    v_base || jsonb_build_object('packages', jsonb_build_array(jsonb_build_object(
      'packing_unit', 'BOX', 'packing_count', 1,
      'gross_weight', 5, 'special_cargo_type', 'NONE', 'content_type', 'GENERAL',
      'items', jsonb_build_array(jsonb_build_object(
        'item_name', 'Item JPN', 'quantity', 1, 'unit_price', 10,
        'currency', 'USD', 'item_packing_unit', 'PCE', 'country_origin', 'JPN'))
    ))), v_user, v_org);
  v_order := (v_res->>'id')::uuid;
  INSERT INTO tb421_results (case_id, origin)
    SELECT 'b', i.country_origin FROM public.zen_order_items i WHERE i.order_id = v_order;

  -- (c) ' jpn '
  v_res := public.create_order_atomic(
    v_base || jsonb_build_object('packages', jsonb_build_array(jsonb_build_object(
      'packing_unit', 'BOX', 'packing_count', 1,
      'gross_weight', 5, 'special_cargo_type', 'NONE', 'content_type', 'GENERAL',
      'items', jsonb_build_array(jsonb_build_object(
        'item_name', 'Item Lower', 'quantity', 1, 'unit_price', 10,
        'currency', 'USD', 'item_packing_unit', 'PCE', 'country_origin', ' jpn '))
    ))), v_user, v_org);
  v_order := (v_res->>'id')::uuid;
  INSERT INTO tb421_results (case_id, origin)
    SELECT 'c', i.country_origin FROM public.zen_order_items i WHERE i.order_id = v_order;

  -- (d) 빈 문자열
  v_res := public.create_order_atomic(
    v_base || jsonb_build_object('packages', jsonb_build_array(jsonb_build_object(
      'packing_unit', 'BOX', 'packing_count', 1,
      'gross_weight', 5, 'special_cargo_type', 'NONE', 'content_type', 'GENERAL',
      'items', jsonb_build_array(jsonb_build_object(
        'item_name', 'Item Empty', 'quantity', 1, 'unit_price', 10,
        'currency', 'USD', 'item_packing_unit', 'PCE', 'country_origin', ''))
    ))), v_user, v_org);
  v_order := (v_res->>'id')::uuid;
  INSERT INTO tb421_results (case_id, origin)
    SELECT 'd', i.country_origin FROM public.zen_order_items i WHERE i.order_id = v_order;

  -- (e) CHECK 위반 — 소문자/2자리 직접 UPDATE
  v_rejected := false;
  BEGIN
    UPDATE public.zen_order_items SET country_origin = 'kor'
    WHERE order_id = (SELECT order_id FROM public.zen_order_items LIMIT 1);
  EXCEPTION WHEN check_violation THEN
    v_rejected := true;
  END;
  INSERT INTO tb421_results (case_id, check_rejected) VALUES ('e1', v_rejected);

  v_rejected := false;
  BEGIN
    UPDATE public.zen_order_items SET country_origin = 'KR'
    WHERE order_id = (SELECT order_id FROM public.zen_order_items LIMIT 1);
  EXCEPTION WHEN check_violation THEN
    v_rejected := true;
  END;
  INSERT INTO tb421_results (case_id, check_rejected) VALUES ('e2', v_rejected);
END $b421$;

SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb)::text FROM tb421_results t;
ROLLBACK;
`;
}

function columnMeta(): string {
  return psql(`
SELECT coalesce(jsonb_agg(jsonb_build_object(
  'nullable', is_nullable, 'default', column_default
)), '[]'::jsonb)::text
FROM information_schema.columns
WHERE table_name = 'zen_order_items' AND column_name = 'country_origin';
SELECT coalesce(jsonb_agg(jsonb_build_object('name', conname, 'def', pg_get_constraintdef(oid))), '[]'::jsonb)::text
FROM pg_constraint
WHERE conrelid = 'public.zen_order_items'::regclass
  AND conname = 'zen_order_items_country_origin_alpha3';
`);
}

function functionMeta(): string {
  return psql(`
SELECT coalesce(jsonb_agg(jsonb_build_object(
  'name', p.proname,
  'args', pg_get_function_arguments(p.oid),
  'security', p.prosecdef,
  'config', p.proconfig::text
)), '[]'::jsonb)::text
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'create_order_atomic';
`);
}

afterAll(() => {
  try {
    psql(`DELETE FROM public.zen_order_items WHERE order_id IN (SELECT id FROM public.zen_orders WHERE shipper_id = '${ORG_ID}');`);
    psql(`DELETE FROM public.zen_orders WHERE shipper_id = '${ORG_ID}';`);
    psql(`DELETE FROM public.zen_profiles WHERE id = '${USER_ID}';`);
    psql(`DELETE FROM public.zen_organizations WHERE id = '${ORG_ID}';`);
    psql(`DELETE FROM auth.users WHERE id = '${USER_ID}';`);
  } catch {
    // 방어적 정리 실패는 테스트 결과에 영향 없음
  }
});

describe('TC-421-DB: 원산지 컬럼·RPC v9 실DB 단언', () => {
  it('TC-421-DB-01 컬럼이 NOT NULL·DEFAULT KOR이고 alpha-3 CHECK가 있다', () => {
    const out = columnMeta();
    const [colsJson, consJson] = out.split('\n').filter((line) => line.trim().startsWith('['));
    const cols = JSON.parse(colsJson);
    const cons = JSON.parse(consJson);

    expect(cols).toHaveLength(1);
    expect(cols[0].nullable).toBe('NO');
    expect(cols[0].default).toContain("'KOR'");

    expect(cons).toHaveLength(1);
    expect(cons[0].def).toContain('[A-Z]');
  });

  it('TC-421-DB-02~05 RPC v9가 미전달·정상·정규화·빈 값을 올바르게 저장한다', () => {
    const rows = JSON.parse(psql(fixtureSql())) as ResultRow[];
    const byId = new Map(rows.filter((r) => r.case_id).map((r) => [r.case_id, r.origin]));

    expect(byId.get('a')).toBe('KOR'); // 미전달 → 기본값
    expect(byId.get('b')).toBe('JPN'); // 그대로
    expect(byId.get('c')).toBe('JPN'); // 공백·소문자 정규화
    expect(byId.get('d')).toBe('KOR'); // 빈 문자열 → 기본값
  });

  it('TC-421-DB-06 소문자·2자리 값은 CHECK가 거부한다', () => {
    const rows = JSON.parse(psql(fixtureSql())) as Array<ResultRow & { check_rejected?: boolean }>;
    const rejected = rows.filter((r) => r.check_rejected !== undefined && r.check_rejected !== null);
    // e1·e2 두 케이스 모두 true
    expect(rejected.length).toBeGreaterThanOrEqual(2);
    expect(rejected.every((r) => r.check_rejected === true)).toBe(true);
  });

  it('TC-421-DB-07 v9 함수 시그니처·DEFINER·search_path가 유지된다', () => {
    const rows = JSON.parse(functionMeta());
    const fn = rows.find((row: any) => row.name === 'create_order_atomic');
    expect(fn.args).toBe('p_payload jsonb, p_user_id uuid, p_org_id uuid');
    expect(fn.security).toBe(true);
    expect(fn.config).toContain('search_path=public, auth');
  });
});
