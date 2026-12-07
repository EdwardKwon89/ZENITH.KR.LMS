// TASK-B-430 (Issue #1713) — 관리자 회원관리 등급 선택지 6→4 (Edward 결정: PLATINUM·VIP 미운영).
// 판정: 선택지가 4개이고 PLATINUM·VIP가 없다. (zen_profiles.grade_code는 grade_master 외래 키)
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

vi.mock('@/app/actions/admin/member', () => ({
  listMembers: vi.fn(),
  changeMemberStatus: vi.fn(),
  changeMemberGrade: vi.fn(),
}));

vi.mock('@/components/ui/ZenUI', () => ({
  ZenCard: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('lucide-react', () => ({
  Users: () => null, Search: () => null, ShieldAlert: () => null,
  RefreshCw: () => null, ArrowUpDown: () => null,
}));

import { listMembers } from '@/app/actions/admin/member';
import AdminMembersPage from '@/app/[locale]/(dashboard)/admin/members/page';

describe('TC-B430-GRADE: 회원관리 등급 선택지 (6→4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (listMembers as any).mockResolvedValue({
      members: [{
        id: 'user-1',
        email: 'member@zenith.kr',
        full_name: 'Test Member',
        role: 'INDIVIDUAL',
        status: 'ACTIVE',
        grade_code: 'BRONZE',
        created_at: '2026-12-07T00:00:00Z',
      }],
      total: 1,
    });
  });

  it('TC-B430-GRADE-1: 등급 선택지가 4개(IRON·BRONZE·SILVER·GOLD)이고 PLATINUM·VIP가 없다 (판정 4)', async () => {
    render(<AdminMembersPage />);

    await waitFor(() => {
      expect(listMembers).toHaveBeenCalledTimes(1);
    });

    // 등급 변경 select의 option을 찾는다 (status select와 구분)
    const selects = await screen.findAllByRole('combobox');
    const gradeSelect = selects.find((s) => {
      const opts = Array.from(s.querySelectorAll('option')).map((o) => o.value);
      return opts.includes('GOLD');
    });
    expect(gradeSelect, '등급 select를 찾지 못했다').toBeTruthy();

    const values = Array.from(gradeSelect!.querySelectorAll('option')).map((o) => o.value);
    expect(values).toHaveLength(4);
    expect(values).toEqual(expect.arrayContaining(['IRON', 'BRONZE', 'SILVER', 'GOLD']));
    expect(values).not.toContain('PLATINUM');
    expect(values).not.toContain('VIP');
  });
});
