// TASK-B-421 후속 (Issue #1677) — alpha-2 전환 실DB 값 단언 (R-09/R-14).
//
// 중요: 이 테스트는 **로컬 DB에 마이그레이션을 영구 적용하지 않는다**.
//   BEGIN → (기존 제약 임시 해제) → alpha-3 픽스처 → 마이그레이션 실행 → 값 단언 → ROLLBACK
//   로컬(alpha-3 스키마)과 CI(alpha-2 스키마) 모두에서 동작하며, 트랜잭션 종료 시 원상복구된다.
//   근거: 팀 공용 로컬 DB에 영구 적용하면 3자리를 보내는 현재 앱의 직접 INSERT가 CHECK에 걸릴 수 있음(Jaison 2026-12-05).
//
// 케이스:
//   TC-421-DB-01 기존 alpha-3 값이 **목록 전체 대응표**로 alpha-2로 변환된다(3자리 0건)
//   TC-421-DB-02 컬럼 기본값이 KR, CHECK가 2자리만 허용
//   TC-421-DB-03 RPC v10: 3자리 입력(병합 시점 앱) → alpha-2 저장
//   TC-421-DB-04 RPC v10: 2자리 입력 → 그대로, 미전달 → KR
//   TC-421-DB-05 직접 INSERT에 3자리를 넣으면 CHECK가 거부한다
//   TC-421-DB-06 v10 함수 시그니처·DEFINER·search_path 유지
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { psql } from './helpers/db';

const ROOT = process.cwd();
const MIGRATION = readFileSync(
  path.join(ROOT, 'supabase/migrations/20261205010000_task_b421_country_origin_alpha2.sql'),
  'utf8',
);

const USER_ID = randomUUID();
const ORG_ID = randomUUID();
const ORDER_ID = randomUUID();
const EMAIL = `b421a2-${randomUUID().slice(0, 8)}@test.invalid`;

type Row = Record<string, unknown>;

function runScenario(): Row[] {
  const script = `
\\set ON_ERROR_STOP on
BEGIN;

INSERT INTO auth.users (id, email) VALUES ('${USER_ID}', '${EMAIL}');
INSERT INTO public.zen_organizations (id, name, type, status)
VALUES ('${ORG_ID}', 'B421A2 Org', 'SHIPPER', 'ACTIVE');
INSERT INTO public.zen_profiles (id, org_id, email, role, status)
VALUES ('${USER_ID}', '${ORG_ID}', '${EMAIL}', 'SHIPPER', 'ACTIVE')
ON CONFLICT (id) DO UPDATE SET org_id = EXCLUDED.org_id, role = EXCLUDED.role;

INSERT INTO public.zen_orders (id, order_no, shipper_id, status, transport_mode, recipient_name, recipient_country_code, cargo_details)
VALUES ('${ORDER_ID}', 'B421A2-${randomUUID().slice(0, 6)}', '${ORG_ID}', 'REGISTERED', 'AIR', 'Recv', 'US', '{}'::jsonb);

CREATE TEMP TABLE tb421a2 (case_id text, val text, flag boolean) ON COMMIT DROP;

-- 전 상태를 alpha-3로 재현한다(로컬·CI 공통): 제약을 임시로 내리고 3자리 행을 넣는다.
ALTER TABLE public.zen_order_items DROP CONSTRAINT IF EXISTS zen_order_items_country_origin_alpha2;
ALTER TABLE public.zen_order_items DROP CONSTRAINT IF EXISTS zen_order_items_country_origin_alpha3;

INSERT INTO public.zen_order_items (order_id, item_name, quantity, country_origin) VALUES
  ('${ORDER_ID}', 'Legacy KOR', 1, 'KOR'),
  ('${ORDER_ID}', 'Legacy JPN', 1, 'JPN'),
  ('${ORDER_ID}', 'Legacy USA', 1, 'USA');

-- 마이그레이션 전체 실행(멱등)
${MIGRATION}

-- TC-01: 변환 결과(목록 전체 대응표 사용 확인 — KOR/JPN/USA)
INSERT INTO tb421a2
SELECT 'converted', string_agg(country_origin, ',' ORDER BY item_name), count(*) FILTER (WHERE country_origin ~ '^[A-Z]{3}$') = 0
FROM public.zen_order_items WHERE order_id = '${ORDER_ID}';

-- TC-02: 기본값·제약
INSERT INTO tb421a2
SELECT 'default', column_default, true
FROM information_schema.columns
WHERE table_name = 'zen_order_items' AND column_name = 'country_origin';

INSERT INTO tb421a2
SELECT 'alpha2_constraint', conname, true
FROM pg_constraint
WHERE conrelid = 'public.zen_order_items'::regclass AND conname = 'zen_order_items_country_origin_alpha2';

-- TC-05: 직접 INSERT에 3자리 → CHECK 거부
DO $t$
BEGIN
  BEGIN
    INSERT INTO public.zen_order_items (order_id, item_name, quantity, country_origin)
    VALUES ('${ORDER_ID}', 'Direct Insert KOR', 1, 'KOR');
    INSERT INTO tb421a2 VALUES ('direct_alpha3_rejected', 'no', false);
  EXCEPTION WHEN check_violation THEN
    INSERT INTO tb421a2 VALUES ('direct_alpha3_rejected', 'yes', true);
  END;
END $t$;

-- TC-03/04: RPC v10 — 3자리/2자리/미전달
DO $t$
DECLARE
  v_user uuid := '${USER_ID}';
  v_org uuid := '${ORG_ID}';
  v_origin_port uuid;
  v_dest_port uuid;
  v_base jsonb;
  v_extra jsonb;
  v_payload jsonb;
  v_res jsonb;
  v_order uuid;
  v_stored text;
  v_label text;
BEGIN
  SELECT id INTO v_origin_port FROM public.zen_ports WHERE type = 'AIR' ORDER BY code LIMIT 1;
  SELECT id INTO v_dest_port FROM public.zen_ports WHERE type = 'AIR' ORDER BY code DESC LIMIT 1;
  v_base := jsonb_build_object(
    'order_type','B2B','shipper_id',v_org,'shipper_name','B421A2 RPC',
    'origin_port_id',v_origin_port,'dest_port_id',v_dest_port,
    'recipient_name','Recv','recipient_country_code','US','transport_mode','AIR');

  FOREACH v_extra IN ARRAY ARRAY[
    jsonb_build_object('country_origin','JPN'),
    jsonb_build_object('country_origin','US'),
    jsonb_build_object()
  ] LOOP
    v_payload := v_base || jsonb_build_object('packages', jsonb_build_array(jsonb_build_object(
      'packing_unit','BOX','packing_count',1,'gross_weight',5,
      'special_cargo_type','NONE','content_type','GENERAL',
      'items', jsonb_build_array(jsonb_build_object(
        'item_name','Item','quantity',1,'unit_price',10,'currency','USD',
        'item_packing_unit','PCE') || v_extra))));
    v_res := public.create_order_atomic(v_payload, v_user, v_org);
    v_order := (v_res->>'id')::uuid;
    SELECT string_agg(country_origin, ',') INTO v_stored FROM public.zen_order_items WHERE order_id = v_order;
    v_label := coalesce(v_extra->>'country_origin', '(none)');
    INSERT INTO tb421a2 VALUES ('rpc', v_label || '->' || v_stored, v_stored ~ '^[A-Z]{2}$');
  END LOOP;
END $t$;

-- TC-06: 함수 메타
INSERT INTO tb421a2
SELECT 'func', pg_get_function_arguments(p.oid) || '|' || p.prosecdef::text || '|' || coalesce(p.proconfig::text, ''), true
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'create_order_atomic';

SELECT coalesce(jsonb_agg(jsonb_build_object('case', case_id, 'val', val, 'flag', flag)), '[]'::jsonb)::text
FROM tb421a2;

ROLLBACK;
`;
  const out = psql(script);
  return JSON.parse(out.split('\n').filter((line) => line.trim().startsWith('[')).pop() ?? '[]');
}

describe('TC-421-DB (alpha-2): 마이그레이션·RPC 실DB 단언 (트랜잭션 롤백)', () => {
  let rows: Row[] = [];
  beforeAll(() => {
    rows = runScenario();
  }, 120000);

  it('TC-421-DB-01 기존 alpha-3 값이 대응표로 변환되고 3자리가 남지 않는다', () => {
    const converted = rows.find((r) => r.case === 'converted');
    expect(String(converted?.val).split(',').sort()).toEqual(['JP', 'KR', 'US']);
    expect(converted?.flag).toBe(true);
  });

  it('TC-421-DB-02 기본값은 KR, CHECK는 2자리 제약이다', () => {
    expect(rows.find((r) => r.case === 'default')?.val).toContain("'KR'");
    expect(rows.find((r) => r.case === 'alpha2_constraint')?.val).toBe('zen_order_items_country_origin_alpha2');
  });

  it('TC-421-DB-03/04 RPC v10이 3자리는 변환하고 2자리·미전달을 올바르게 저장한다', () => {
    const rpcRows = rows.filter((r) => r.case === 'rpc');
    const byVal = new Map(rpcRows.map((r) => [r.val, r.flag]));
    expect(byVal.get('JPN->JP')).toBe(true);
    expect(byVal.get('US->US')).toBe(true);
    expect(byVal.get('(none)->KR')).toBe(true);
  });

  it('TC-421-DB-05 직접 INSERT의 3자리는 CHECK가 거부한다', () => {
    expect(rows.find((r) => r.case === 'direct_alpha3_rejected')?.val).toBe('yes');
  });

  it('TC-421-DB-06 v10 시그니처·DEFINER·search_path가 유지된다', () => {
    const fn = String(rows.find((r) => r.case === 'func')?.val ?? '');
    expect(fn).toContain('p_payload jsonb, p_user_id uuid, p_org_id uuid');
    expect(fn).toContain('true');
    expect(fn).toContain('search_path=public, auth');
  });
});
