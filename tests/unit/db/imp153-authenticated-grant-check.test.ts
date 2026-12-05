import { describe, it, expect, beforeAll } from 'vitest';
import { execSync } from 'child_process';

function psql(sql: string): string {
  const result = execSync(
    `docker exec -i supabase_db_ZENITH_LMS_001 psql -U postgres -d postgres -t -A -c "${sql.replace(/"/g, '\\"')}"`,
    { encoding: 'utf-8' }
  );
  return result.trim();
}

function psqlMulti(sql: string): string[] {
  const result = execSync(
    `docker exec -i supabase_db_ZENITH_LMS_001 psql -U postgres -d postgres -t -A -c "${sql.replace(/"/g, '\\"')}"`,
    { encoding: 'utf-8' }
  );
  return result.trim().split('\n').filter((line: string) => {
    const trimmed = line.trim();
    return trimmed !== '' && !trimmed.startsWith('SET') && !trimmed.startsWith('UPDATE');
  });
}

describe('IMP-153: authenticated 롤 SELECT GRANT 검증', () => {
  beforeAll(() => {
    // 마이그레이션이 적용된 상태에서 검증
    // supabase db reset 시 20260728110000_imp153_authenticated_grant_일괄.sql이 실행되어야 함
  });

  describe('ALTER DEFAULT PRIVILEGES 검증', () => {
    it('ALTER DEFAULT PRIVILEGES 설정 존재 — authenticated가 public 스키마에 SELECT 권한 포함', () => {
      // defaclrole은 객체 소유자(postgres)이고, authenticated는 ACL 문자열 안에 있음
      const result = psql(`
        SELECT COUNT(*) FROM pg_default_acl
        WHERE defaclnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
        AND defaclacl::text LIKE '%authenticated=ar%'
      `);
      const count = parseInt(result, 10);
      expect(count).toBeGreaterThanOrEqual(1);
    });
  });

  describe('기존 테이블 GRANT 검증', () => {
    it('모든 public 테이블에 authenticated SELECT GRANT 존재', () => {
      const result = psql(`
        SELECT COUNT(*) FROM information_schema.tables t
        WHERE t.table_schema = 'public'
        AND t.table_type = 'BASE TABLE'
        AND NOT EXISTS (
          SELECT 1 FROM information_schema.role_table_grants g
          WHERE g.table_name = t.table_name
          AND g.grantee = 'authenticated'
          AND g.privilege_type = 'SELECT'
          AND g.table_schema = 'public'
        )
        -- TASK-B-422 (Issue #1679): 마이그레이션 스냅샷 테이블만 제외한다.
        -- 접근 통제(권한 회수 + RLS 정책 0건)가 목표인 일시 테이블이라 IMP-153의
        -- "authenticated SELECT GRANT" 범위에 넣지 않는다(제외 근거: 이 테이블의 인증된
        -- 역할 접근 거부가 이 Task의 판정 기준).
        AND t.table_name <> 'zen_role_permissions_b422_snapshot'
      `);
      const missingCount = parseInt(result, 10);
      expect(missingCount).toBe(0);
    });

    it('zen_orders 테이블에 authenticated SELECT GRANT 존재', () => {
      const result = psql(`
        SELECT COUNT(*) FROM information_schema.role_table_grants
        WHERE table_name = 'zen_orders'
        AND grantee = 'authenticated'
        AND privilege_type = 'SELECT'
      `);
      const count = parseInt(result, 10);
      expect(count).toBe(1);
    });

    it('zen_profiles 테이블에 authenticated SELECT GRANT 존재', () => {
      const result = psql(`
        SELECT COUNT(*) FROM information_schema.role_table_grants
        WHERE table_name = 'zen_profiles'
        AND grantee = 'authenticated'
        AND privilege_type = 'SELECT'
      `);
      const count = parseInt(result, 10);
      expect(count).toBe(1);
    });

    it('zen_organizations 테이블에 authenticated SELECT GRANT 존재', () => {
      const result = psql(`
        SELECT COUNT(*) FROM information_schema.role_table_grants
        WHERE table_name = 'zen_organizations'
        AND grantee = 'authenticated'
        AND privilege_type = 'SELECT'
      `);
      const count = parseInt(result, 10);
      expect(count).toBe(1);
    });

    it('zen_ups_labels 테이블에 authenticated SELECT GRANT 존재', () => {
      const result = psql(`
        SELECT COUNT(*) FROM information_schema.role_table_grants
        WHERE table_name = 'zen_ups_labels'
        AND grantee = 'authenticated'
        AND privilege_type = 'SELECT'
      `);
      const count = parseInt(result, 10);
      expect(count).toBe(1);
    });
  });

  describe('실제 DB 쿼리 검증', () => {
    it('authenticated 세션으로 zen_orders SELECT 성공', () => {
      const lines = psqlMulti(`
        SET LOCAL role TO authenticated;
        SELECT COUNT(*) FROM zen_orders;
      `);
      const countStr = lines[lines.length - 1];
      expect(countStr).not.toContain('permission denied');
      const count = parseInt(countStr, 10);
      expect(count).toBeGreaterThanOrEqual(0);
    });

    it('authenticated 세션으로 zen_profiles SELECT 성공', () => {
      const lines = psqlMulti(`
        SET LOCAL role TO authenticated;
        SELECT COUNT(*) FROM zen_profiles;
      `);
      const countStr = lines[lines.length - 1];
      expect(countStr).not.toContain('permission denied');
      const count = parseInt(countStr, 10);
      expect(count).toBeGreaterThanOrEqual(0);
    });
  });
});
