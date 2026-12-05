// TASK-B-422 (Issue #1679, 재검토 1) — 스냅샷 테이블 접근 통제 실DB 검증:
//   마이그레이션을 **트랜잭션 안에서** 적용한 뒤
//     ① `relrowsecurity` = t (RLS 활성)
//     ② `role_table_grants` = 0 (anon·authenticated·PUBLIC 권한 회수)
//     ③ `has_table_privilege` = f (anon·authenticated의 SELECT/INSERT/UPDATE/DELETE 전부 거부)
//     ④ `pg_policies` = 0 (부여된 정책 없음 — RLS + 권한 회수 이중 차단)
//   를 값으로 단언하고 `ROLLBACK`으로 로컬 DB를 원상태로 되돌린다(DB 변경 없음).
//   롤백 후 스냅샷 테이블이 남아 있지 않은지도 단언한다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { psql } from './helpers/db';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/20261205000100_task_b422_shipper_role_path_permissions.sql'
);
const SNAPSHOT = 'zen_role_permissions_b422_snapshot';

describe('TASK-B-422 재검토 1: 스냅샷 테이블 접근 통제 (실DB · 트랜잭션 + ROLLBACK)', () => {
  it('TC-B422-RLS-01: 적용 후 RLS 활성·권한 0·정책 0 → 롤백 후 잔존 여부가 적용 전과 같다', () => {
    const migrationSql = readFileSync(MIGRATION_PATH, 'utf-8');

    // 스냅샷 테이블이 이미 존재하는 환경(CI/적용 완료)과 없는 환경(로컬 미적용)을 모두 수용한다:
    // - 이미 존재: 트랜잭션 롤백으로 **그대로 유지**(적용 분은 롤백된다)
    // - 없는 환경: 트랜잭션 안에서만 만들어지므로 롤백 후 남지 않는다
    const existedBefore =
      psql(`SELECT to_regclass('public.${SNAPSHOT}') IS NOT NULL;`).trim() === 't';

    const lines: string[] = [];
    const script = [
      'BEGIN;',
      migrationSql,
      // ① RLS 활성
      `SELECT 'RLS|' || relrowsecurity::text
         FROM pg_class WHERE oid = to_regclass('public.${SNAPSHOT}');`,
      // ② 역할별 테이블 권한 부재 (anon·authenticated·PUBLIC)
      `SELECT 'GRANTS|' || count(*)::text
         FROM information_schema.role_table_grants
        WHERE table_name = '${SNAPSHOT}'
          AND grantee IN ('anon', 'authenticated', 'PUBLIC');`,
      // ③ 실제 권한 판정 (부재 역할은 어떤 DML/조회도 거부)
      `SELECT 'PRIV|' || p.role || '.' || p.priv || '=' || has_table_privilege(p.role, 'public.${SNAPSHOT}', p.priv)
         FROM (VALUES ('anon','SELECT'),('anon','INSERT'),('anon','UPDATE'),('anon','DELETE'),
                      ('authenticated','SELECT'),('authenticated','INSERT'),('authenticated','UPDATE'),('authenticated','DELETE')) AS p(role, priv);`,
      // ④ 부여된 RLS 정책 없음 (권한 회수와 이중 차단)
      `SELECT 'POLICIES|' || count(*)::text
         FROM pg_policies WHERE tablename = '${SNAPSHOT}';`,
      'ROLLBACK;',
      '',
    ].join('\n');

    lines.push(
      ...psql(script)
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
    );

    // ① RLS 활성
    expect(lines).toContain('RLS|true');
    // ② 권한 부여 0건
    expect(lines).toContain('GRANTS|0');
    // ③ anon·authenticated의 8개 권한 전부 거부
    const privLines = lines.filter((l) => l.startsWith('PRIV|'));
    expect(privLines).toHaveLength(8);
    for (const l of privLines) expect(l.endsWith('=false'), l).toBe(true);
    // ④ 정책 0건
    expect(lines).toContain('POLICIES|0');

    // ⑤ 롤백 후 스냅샷 테이블 잔존 여부가 적용 전과 같다 (DB 원상태)
    const after = psql(`SELECT to_regclass('public.${SNAPSHOT}') IS NULL;`).trim();
    expect(after).toBe(existedBefore ? 'f' : 't');
  });
});
