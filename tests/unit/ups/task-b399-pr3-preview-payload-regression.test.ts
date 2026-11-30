// TASK-B-399 PR3 (Issue #1566): previewShxkPayload 경로의 shipper_company 구성 회귀.
// Jaison `#1566` 7271398255 요청 — mock·단위 검증만 수행(외부 SHXK 호출 없음).
// 검증 원칙: 실제 서버 액션/빌더를 호출해 값을 toBe로 단언(소스 문자열 검사 금지).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { SHIPPER_COMPANY_MAX } from '@/lib/validation/shxk-limits';
import { validateShxkPayload } from '@/lib/shxk/validate-payload';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/shxk/config', () => ({ SHXK_SHIPPER_NAME: 'ENV FALLBACK NAME', SHXK_SHIPPER_COUNTRY: 'KR' }));

const mockCallShxk = vi.fn();
vi.mock('@/lib/shxk/client', () => ({ callShxk: (...args: any[]) => mockCallShxk(...args) }));

const mockCreateorder = vi.fn();
vi.mock('@/lib/shxk/order', () => ({
  createorder: (...args: any[]) => mockCreateorder(...args),
  getnewlabel: vi.fn(),
  removeorder: vi.fn(),
}));

const mockValidateUserAction = vi.fn();
vi.mock('@/lib/auth/guards', () => ({
  validateUserAction: (...args: any[]) => mockValidateUserAction(...args),
}));

const baseOrderRow = {
  id: 'order-b399-pr3',
  order_no: 'ORD-B399-PR3',
  shipper_name: '화주 표시명',
  shipper_company: null,
  shipper_country_code: 'KR',
  shipper_state_province: 'Seoul',
  shipper_city: 'Mapo-gu',
  shipper_zipcode: '04515',
  shipper_contact_phone: '0212345678',
  recipient_name: 'John Doe',
  recipient_country_code: 'US',
  recipient_state_province: 'CA',
  recipient_city: 'Los Angeles',
  recipient_address: '123 Main St',
  recipient_address_local: '',
  recipient_zipcode: '90001',
  recipient_phone: '2135550100',
  recipient_email: 'john@fixture.invalid',
  recipient_pccc: '123456',
  dest_port_id: 'port-1',
  ups_product_code: 'STD',
  incoterms: 'DAP',
  shipper_org: { id: 'org-1', name: '조직 화주명', address: 'Seoul', address_english: 'Seoul St' },
};

function createMockSupabase(orderOverrides: Record<string, unknown> = {}) {
  const orderTable = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: { ...baseOrderRow, ...orderOverrides }, error: null }),
  };
  const chain: any = {
    from: vi.fn((table: string) => {
      if (table === 'zen_orders') return orderTable;
      if (table === 'zen_order_packages') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({
            data: [{
              id: 'pkg-b399-pr3',
              order_id: 'order-b399-pr3',
              length: 10, width: 10, height: 10,
              gross_weight: 0.5,
              physical_box_count: 1,
              content_type: 'DOC',
              items: [{ item_name: 'Document', quantity: 1, unit_price: '1.00', hs_code: '4901990000', item_packing_unit: 'PCE' }],
            }],
            error: null,
          }),
        };
      }
      if (table === 'zen_ports') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: { country_code: 'US' }, error: null }),
        };
      }
      if (table === 'zen_ups_shxk_country_map') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: { shxk_code: 'FXUPS' }, error: null }),
        };
      }
      if (table === 'zen_ups_labels') {
        return {
          select: vi.fn().mockReturnThis(),
          insert: vi.fn().mockResolvedValue({ error: null }),
          eq: vi.fn().mockReturnThis(),
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        };
      }
      if (table === 'zen_tracking_configs') {
        return {
          select: vi.fn().mockReturnThis(),
          update: vi.fn().mockReturnThis(),
          eq: vi.fn().mockResolvedValue({ error: null }),
        };
      }
      if (table === 'zen_ups_label_errors') return { insert: vi.fn().mockResolvedValue({ error: null }) };
      return {
        select: vi.fn().mockReturnThis(),
        insert: vi.fn().mockResolvedValue({ error: null }),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: null }),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        then: (resolve: any) => Promise.resolve({ data: null, error: null }).then(resolve),
      };
    }),
  };
  return { chain };
}

async function preview(overrides: Record<string, unknown> = {}) {
  const { chain } = createMockSupabase(overrides);
  mockValidateUserAction.mockResolvedValue({
    supabase: chain,
    profile: { id: 'user-pr3', role: 'ADMIN', org_id: 'org-1' },
  });
  const { previewShxkPayload } = await import('@/app/actions/operations/ups-labels');
  const result = await previewShxkPayload('order-b399-pr3', 'CREATEORDER');
  expect(result.success).toBe(true);
  return result.payload!;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockCreateorder.mockResolvedValue({
    success: 1,
    data: { order_id: 'SHXK-PR3', shipping_method_no: '1ZPR3000000000000', reference_no: 'REF-PR3' },
  });
});

describe('TASK-B-399 PR3 — previewShxkPayload의 shipper_company 구성 회귀 (mock, 외부 호출 0)', () => {
  it('TC-PR3-01: 수기 값의 쉼표만 제거되고 나머지 문자는 유지된다', async () => {
    const payload = await preview({ shipper_company: '더미, 주식회사 (Test) & Co.' });
    const shipper = payload.shipper as Record<string, unknown>;
    expect(shipper.shipper_company).toBe('더미 주식회사 (Test) & Co.');
    expect(String(shipper.shipper_company).includes(',')).toBe(false);
  });

  it('TC-PR3-02: 앞뒤 공백은 제거되고 내부 공백은 유지된다', async () => {
    const payload = await preview({ shipper_company: '  Acme   Trading Co  ' });
    expect((payload.shipper as Record<string, unknown>).shipper_company).toBe('Acme Trading Co');
  });

  it('TC-PR3-03: 한글·특수문자가 payload에 그대로 실린다', async () => {
    const company = '가나다(주) & Co.-TEST';
    const payload = await preview({ shipper_company: company });
    expect((payload.shipper as Record<string, unknown>).shipper_company).toBe(company);
  });

  it('TC-PR3-04: 200자 경계값은 잘리지 않고 전달된다', async () => {
    const company = '가'.repeat(SHIPPER_COMPANY_MAX);
    const payload = await preview({ shipper_company: company });
    const sent = (payload.shipper as Record<string, unknown>).shipper_company;
    expect(String(sent).length).toBe(SHIPPER_COMPANY_MAX);
    expect(sent).toBe(company);
  });

  it('TC-PR3-05: 200자 초과값은 사전검증에서 shipper_company 오류로 잡힌다', async () => {
    const payload = await preview({ shipper_company: 'A'.repeat(SHIPPER_COMPANY_MAX + 1) });
    const errors = validateShxkPayload(payload as any);
    expect(errors.some((error) => error.includes('shipper_company'))).toBe(true);
  });

  it('TC-PR3-06: 200자 경계값은 사전검증에서 shipper_company 오류가 없다', async () => {
    const payload = await preview({ shipper_company: 'A'.repeat(SHIPPER_COMPANY_MAX) });
    const errors = validateShxkPayload(payload as any);
    expect(errors.some((error) => error.includes('shipper_company'))).toBe(false);
  });

  it('TC-PR3-07: auto 모드(저장값 NULL)는 화주명 결정값을 쓰고 환경변수 폴백을 쓰지 않는다', async () => {
    const payload = await preview({ shipper_company: null });
    expect((payload.shipper as Record<string, unknown>).shipper_company).toBe('화주 표시명');
  });

  it('TC-PR3-08: 공백만 저장된 값도 auto 규칙으로 폴백한다', async () => {
    const payload = await preview({ shipper_company: '   ' });
    expect((payload.shipper as Record<string, unknown>).shipper_company).toBe('화주 표시명');
  });

  it('TC-PR3-09: 미리보기 경로는 SHXK 외부 호출을 하지 않는다', async () => {
    await preview({ shipper_company: 'Acme Trading' });
    expect(mockCreateorder).toHaveBeenCalledTimes(0);
    expect(mockCallShxk).toHaveBeenCalledTimes(0);
  });

  it('TC-PR3-10: 미리보기와 실제 등록 경로가 같은 shipper_company를 만든다', async () => {
    const company = '공동, 확인용 회사 & Co';
    const previewPayload = await preview({ shipper_company: company });
    const { chain } = createMockSupabase({ shipper_company: company });
    mockValidateUserAction.mockResolvedValue({
      supabase: chain,
      profile: { id: 'user-pr3', role: 'ADMIN', org_id: 'org-1' },
    });
    const { registerUpsOrder } = await import('@/app/actions/operations/ups-labels');
    const result = await registerUpsOrder('order-b399-pr3');
    expect(result.success, JSON.stringify(result)).toBe(true);
    expect(mockCreateorder).toHaveBeenCalledTimes(1);
    expect(mockCreateorder.mock.calls[0][0].shipper.shipper_company)
      .toBe((previewPayload.shipper as Record<string, unknown>).shipper_company);
  });
});
