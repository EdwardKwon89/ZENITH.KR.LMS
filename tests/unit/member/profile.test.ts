import { describe, it, expect, vi, beforeEach } from 'vitest';
import { updateMyProfile, withdrawUser, getMyProfile } from '@/app/actions/member';
import { validateUserAction } from '@/lib/auth/guards';
import { createAdminClient } from '@/utils/supabase/server';

vi.mock('@/lib/auth/guards', () => ({
  validateUserAction: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

// TASK-B-428: withdrawUser가 서버 권한(관리자 클라이언트)으로 전환
vi.mock('@/utils/supabase/server', () => ({
  createAdminClient: vi.fn(),
}));

describe('Profile Actions Unit Tests', () => {
  const mockUser = { id: 'user-123', email: 'test@zenith.kr' };
  const mockProfile = { id: 'user-123', email: 'test@zenith.kr', full_name: 'Test User' };
  const mockSupabase = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockReturnThis(),
    single: vi.fn().mockReturnThis(),
    auth: {
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
    // For awaiting the result of the chain
    then: vi.fn(),
  };

  // withdrawUser의 서버 권한 경로 mock — then을 두지 않는다(non-thenable:
  // await createAdminClient()가 {data,error}로 풀리지 않도록)
  const mockAdmin = {
    from: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (validateUserAction as any).mockResolvedValue({ user: mockUser, profile: mockProfile, supabase: mockSupabase });
    mockSupabase.then.mockImplementation((cb) => cb({ data: {}, error: null }));
    (createAdminClient as any).mockResolvedValue(mockAdmin);
  });

  it('TC-PROFILE-01: should get my profile successfully', async () => {
    const result = await getMyProfile();
    // TASK-B-427: 프로필 + 개인 주소(없으면 null) + 소속 조직 법인 주소(조직 없으면 null)가 함께 조회된다
    expect(result).toMatchObject(mockProfile);
    expect('address' in result).toBe(true);
    expect(result.orgAddress).toBeNull();
  });

  it('TC-PROFILE-02: should update my profile successfully', async () => {
    const result = await updateMyProfile({ fullName: 'New Name' });
    
    expect(result.success).toBe(true);
    expect(mockSupabase.from).toHaveBeenCalledWith('zen_profiles');
    expect(mockSupabase.update).toHaveBeenCalledWith({ full_name: 'New Name' });
    expect(mockSupabase.eq).toHaveBeenCalledWith('id', mockUser.id);
  });

  it('TC-PROFILE-03: should withdraw user successfully (soft delete)', async () => {
    const result = await withdrawUser();
    
    expect(result.success).toBe(true);
    // TASK-B-428: 본인 행의 is_active 1항목을 서버 권한으로 변경
    expect(mockAdmin.from).toHaveBeenCalledWith('zen_profiles');
    expect(mockAdmin.update).toHaveBeenCalledWith({ is_active: false });
    expect(mockAdmin.eq).toHaveBeenCalledWith('id', mockUser.id);
    expect(mockSupabase.auth.signOut).toHaveBeenCalled();
  });

  it('TC-PROFILE-04: should handle error during withdrawal', async () => {
    // TASK-B-428: 서버 권한(관리자 클라이언트) 경로의 DB 에러로 전환
    mockAdmin.eq.mockResolvedValueOnce({ error: { message: 'DB Error' } });

    const result = await withdrawUser();

    expect(result.error).toBe('요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요. (코드: WITHDRAW)');
  });
});
