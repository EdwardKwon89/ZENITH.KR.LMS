// TASK-B-422 (Issue #1679, 판정 기준 10) — generateInvoicePdf 범위:
//   화주 4역할은 **본인 오더**의 청구서 PDF를 내려받고, 다른 화주의 오더는 거부한다.
//   범위 확인은 액션이 호출되는 방식과 무관하게 액션 안에서 성립해야 한다.
//   다른 역할(예: ADMIN)의 동작은 바꾸지 않는다 — 범위 검사 자체가 수행되지 않는다.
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

const ORDER_ID = '42200000-0000-4000-8000-000000000001';

interface Fixture {
  profile: Record<string, unknown>;
  orders?: Record<string, unknown> | null;
}

function makeSupabase({ profile, orders = null }: Fixture) {
  const rows: Record<string, Record<string, unknown> | null> = {
    zen_profiles: profile as any,
    zen_orders: orders as any,
    zen_order_costs: { invoice_id: '42200000-0000-4000-8000-000000000009' },
    zen_invoice_files: { file_url: 'inv/file.pdf', file_name: 'invoice.pdf' },
    zen_invoices: null,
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
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: profile.id, email: 'x@x.kr' } }, error: null }),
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
    _rows: rows,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('TC-B422-PDF: generateInvoicePdf 범위 (판정 기준 10)', () => {
  it('TC-B422-PDF-01: 화주 역할(SHIPPER)이 본인 오더 → 성공 (signed URL 반환)', async () => {
    const supabase = makeSupabase({
      profile: { id: 'user-1', role: 'SHIPPER', org_id: 'org-own' },
      orders: { id: ORDER_ID, shipper_id: 'org-own', created_by: 'user-1' },
    });
    h.createClient.mockResolvedValue(supabase);

    const result = await generateInvoicePdf(ORDER_ID);

    expect(result.fileUrl).toBe('https://signed.example/inv/file.pdf');
    expect(result.fileName).toBe('invoice.pdf');
    // 본인 오더 범위 확인이 수행됨 (zen_orders 조회)
    expect(supabase.from).toHaveBeenCalledWith('zen_orders');
  });

  it('TC-B422-PDF-02: 화주 역할이 다른 화주의 오더 → 거부 (PDF 생성·인보이스 조회 도달 전에 차단)', async () => {
    const supabase = makeSupabase({
      profile: { id: 'user-1', role: 'CORPORATE', org_id: 'org-own' },
      orders: { id: ORDER_ID, shipper_id: 'org-other', created_by: 'user-9' },
    });
    h.createClient.mockResolvedValue(supabase);

    await expect(generateInvoicePdf(ORDER_ID)).rejects.toThrow(
      '본인 오더의 청구서만 내려받을 수 있습니다.'
    );
    // 거부 시 인보이스 경로로 진행하지 않는다
    expect(supabase.from).not.toHaveBeenCalledWith('zen_order_costs');
    expect(supabase.storage.from).not.toHaveBeenCalled();
  });

  it('TC-B422-PDF-03: 개인 화주(INDIVIDUAL)가 본인 생성 오더 → 성공, 타인 생성 오더 → 거부', async () => {
    const own = makeSupabase({
      profile: { id: 'user-1', role: 'INDIVIDUAL', org_id: null },
      orders: { id: ORDER_ID, shipper_id: 'e8b8a8b8-c8b8-48b8-a8b8-d8b8a8b8c8d8', created_by: 'user-1' },
    });
    h.createClient.mockResolvedValue(own);
    await expect(generateInvoicePdf(ORDER_ID)).resolves.toMatchObject({ fileName: 'invoice.pdf' });

    const other = makeSupabase({
      profile: { id: 'user-1', role: 'INDIVIDUAL', org_id: null },
      orders: { id: ORDER_ID, shipper_id: 'e8b8a8b8-c8b8-48b8-a8b8-d8b8a8b8c8d8', created_by: 'user-9' },
    });
    h.createClient.mockResolvedValue(other);
    await expect(generateInvoicePdf(ORDER_ID)).rejects.toThrow(
      '본인 오더의 청구서만 내려받을 수 있습니다.'
    );
  });

  it('TC-B422-PDF-04: 다른 역할(ADMIN)은 기존 동작 — 범위 검사 없이 통과 (판정 기준 10의 불변)', async () => {
    const supabase = makeSupabase({
      profile: { id: 'user-1', role: 'ADMIN', org_id: null },
      orders: null, // 범위 검사를 하지 않으므로 오더 조회 자체가 없다
    });
    h.createClient.mockResolvedValue(supabase);

    const result = await generateInvoicePdf(ORDER_ID);

    expect(result.fileUrl).toBe('https://signed.example/inv/file.pdf');
    expect(supabase.from).not.toHaveBeenCalledWith('zen_orders');
  });
});
