// TASK-B-422 (Issue #1679, 판정 기준 10 — JSJung 2026-12-05 변경 확정) — 액션 테스트:
//   `generateInvoicePdf`는 화주 4역할을 거부한다(다른 거부 대상 액션과 같은 방식 =
//   `validateUserAction({ denyShipperTargetRoles: true })`).
//   다른 역할은 기존 동작 그대로 통과한다.
// 단언은 값·상태로만 한다 (소스 문자열 검사 금지).
import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({ createClient: vi.fn() }));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue({ get: () => null }),
  cookies: vi.fn().mockResolvedValue({ get: () => undefined }),
}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/logging/request-context.server', () => ({ withRequestContext: (fn: any) => fn() }));
vi.mock('@/utils/supabase/server', () => ({ createClient: (...a: any[]) => h.createClient(...a) }));
vi.mock('@/lib/finance/pdf', () => ({ generateInvoicePdfBuffer: vi.fn() }));

import { generateInvoicePdf } from '@/app/actions/finance/invoice-files';

const ORDER_ID = '42200000-0000-4000-8000-000000000011';

function makeSupabase(role: string) {
  const rows: Record<string, any> = {
    zen_profiles: { id: 'user-1', role, org_id: 'org-1' },
    zen_order_costs: { invoice_id: 'inv-9' },
    zen_invoice_files: { file_url: 'inv/file.pdf', file_name: 'invoice.pdf' },
  };
  const chainFor = (table: string) => {
    const c: any = {};
    const result = () => Promise.resolve({ data: rows[table] ?? null, error: null });
    c.select = () => c;
    c.eq = () => c;
    c.not = () => c;
    c.limit = () => c;
    c.order = () => c;
    c.single = result;
    c.maybeSingle = result;
    c.then = (res: any, rej: any) => result().then(res, rej);
    return c;
  };
  return {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'user-1', email: 'x@x.kr' } }, error: null }),
    },
    from: vi.fn((table: string) => chainFor(table)),
    storage: {
      from: vi.fn(() => ({
        createSignedUrl: vi.fn().mockResolvedValue({
          data: { signedUrl: 'https://signed.example/inv/file.pdf' },
          error: null,
        }),
      })),
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('TC-B422-PDF-ACTION: generateInvoicePdf 역할 거부 (판정 기준 10)', () => {
  it.each(['SHIPPER', 'AGENCY_SHIPPER', 'CORPORATE', 'INDIVIDUAL'])(
    '%s: 거부 대상 액션과 같은 방식으로 권한 오류',
    async (role) => {
      h.createClient.mockResolvedValue(makeSupabase(role));
      await expect(generateInvoicePdf(ORDER_ID)).rejects.toThrow('Unauthorized access');
    }
  );

  it('TC-B422-PDF-ACTION-01: 다른 역할(ADMIN)은 기존 동작 그대로 통과 (불변)', async () => {
    const supabase = makeSupabase('ADMIN');
    h.createClient.mockResolvedValue(supabase);

    const result = await generateInvoicePdf(ORDER_ID);

    expect(result.fileUrl).toBe('https://signed.example/inv/file.pdf');
    expect(result.fileName).toBe('invoice.pdf');
  });
});
