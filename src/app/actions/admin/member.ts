"use server";

import { logger } from '@/lib/logger';
import { trError } from '@/lib/i18n/action-error';
import { withAction } from '@/lib/actions/wrapper';
import { revalidatePath } from "next/cache";
import { validateUserAction, validateAdminAction } from "@/lib/auth/guards";
import { syncAuthMetadata } from '@/lib/auth/sync';
import { sendInAppNotification } from "../notifications";
import { USER_ROLES } from '@/lib/auth/rbac';
import { AdminRepository } from '@/lib/repositories';
import { createAdminClient } from '@/utils/supabase/server';
// TASK-B-427 (Issue #1695): 개인 주소 조회·수정의 공용 규칙
import { validateSignupAddress, toAddressUpdatePayload, type SignupAddressInput } from '@/lib/validation/address';

export interface GradeMasterItem {
  grade_code: string;
  grade_name_ko: string;
  grade_name_en: string | null;
  discount_rate: number | null;
  benefit_desc: string | null;
}

export interface GradePromotionRequest {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  current_grade: string;
  target_grade: string;
  request_reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  admin_comment: string | null;
  processed_at: string | null;
  created_at: string;
}

/**
 * 1. 등급 마스터 조회 (승급 가능 등급 목록)
 */
export async function getGradeMaster(): Promise<GradeMasterItem[]> {
  const { supabase } = await validateUserAction();
  const adminRepo = new AdminRepository(supabase);
  return adminRepo.findGradeMaster();
}

/**
 * 1.1. 내 프로필 정보 조회
 * TASK-B-427 (Issue #1695): 개인 주소(본인 zen_profiles)와 소속 조직의 법인 주소(읽기 전용)를 함께 반환한다.
 */
const PROFILE_ADDRESS_COLUMNS =
  'country_code, state_province, city, address, address_detail, zipcode, address_english, address_detail_english';

export async function getMyProfile() {
  const { user, profile, supabase } = await validateUserAction();

  if (!profile) {
    throw new Error(await trError('profile_not_found'));
  }

  const [addressResult, orgAddressResult] = await Promise.all([
    supabase.from('zen_profiles').select(PROFILE_ADDRESS_COLUMNS).eq('id', user.id).maybeSingle(),
    profile.org_id
      ? supabase.from('zen_organizations').select(PROFILE_ADDRESS_COLUMNS).eq('id', profile.org_id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (addressResult.error) {
    logger.error('[MEMBER_ACTION] getMyProfile address lookup failed:', addressResult.error);
  }
  // (Jaison PR#1699 rework 필수 3) 소속 조직 법인 주소 조회 실패도 로그를 남긴다.
  if (orgAddressResult.error) {
    logger.error('[MEMBER_ACTION] getMyProfile org address lookup failed:', orgAddressResult.error);
  }

  return {
    ...profile,
    address: addressResult.data ?? null,
    orgAddress: orgAddressResult.data ?? null,
  };
}

/**
 * 1.1.1. 내 프로필 정보 수정
 */
export async function updateMyProfile(payload: {
  fullName: string;
  /** TASK-B-427: 개인 주소(없으면 주소는 수정하지 않음) */
  address?: SignupAddressInput | null;
}) {
  const { user, supabase } = await validateUserAction();
  const adminRepo = new AdminRepository(supabase);

  try {
    // TASK-B-427: 주소는 공용 규칙으로 검증한 뒤 본인 행(id = user.id)만 수정한다(판정 3).
    if (payload.address) {
      const addressCheck = validateSignupAddress(payload.address);
      if (!addressCheck.valid) {
        return { error: await trError('signup_address_invalid') };
      }
    }

    const { error: zenError } = await adminRepo.updateProfileFullName(user.id, payload.fullName);
    if (zenError) throw zenError;

    if (payload.address) {
      const { error: addressError } = await supabase
        .from('zen_profiles')
        .update(toAddressUpdatePayload(payload.address))
        .eq('id', user.id);
      if (addressError) {
        logger.error('[MEMBER_ACTION] updateMyProfile address save failed:', addressError);
        return { error: await trError('generic', { code: 'PROFILE_SAVE' }) };
      }
    }

    revalidatePath("/mypage/profile");
    return { success: true };
  } catch (err: any) {
    logger.error("[MEMBER_ACTION] updateMyProfile Error:", err);
    return { error: await trError('generic', { code: 'PROFILE_SAVE' }) };
  }
}

/**
 * 1.2. 내 대기 중인 승급 신청 조회
 */
export async function getMyPendingPromotionRequest() {
  const { user, supabase } = await validateUserAction();
  const adminRepo = new AdminRepository(supabase);

  const { data, error } = await adminRepo.findPendingPromotionByUserId(user.id);
  if (error) {
    logger.error("Error fetching pending request:", error);
    return null;
  }

  return data;
}

/**
 * 2. 승급 신청 (INDIVIDUAL 사용자 전용)
 */
export const requestGradePromotion = withAction(async function (payload: {
  targetGrade: string;
  requestReason: string;
}) {
  const { user, supabase } = await validateUserAction();
  const adminRepo = new AdminRepository(supabase);

  const { data: zenProfile, error: zenProfileError } = await adminRepo.findProfileById(user.id);
  const { data: profileGrade } = await adminRepo.findProfileGrade(user.id);

  const profile = zenProfile ? {
    role: zenProfile.role,
    grade_code: profileGrade?.grade_code || 'IRON'
  } : null;

  if (zenProfileError || !profile) {
    throw new Error(await trError('profile_not_found'));
  }

  if (profile.role !== USER_ROLES.INDIVIDUAL) {
    throw new Error(await trError('grade_promotion_individual_only'));
  }

  const { data: existing } = await adminRepo.findExistingPendingRequest(user.id);
  if (existing) {
    throw new Error(await trError('grade_promotion_pending_exists'));
  }

  const { data: request, error: requestError } = await adminRepo.insertPromotionRequest({
    user_id: user.id,
    current_grade: profile.grade_code,
    target_grade: payload.targetGrade,
    request_reason: payload.requestReason,
    status: "PENDING"
  });

  if (requestError || !request) {
    logger.error("Error requesting grade promotion:", requestError);
    throw new Error(await trError('generic', { code: 'GRADE_PROMOTION_SAVE' }));
  }

  const { data: admins } = await adminRepo.findAdminProfiles();
  if (admins && admins.length > 0) {
    for (const admin of admins) {
      await sendInAppNotification({
        userId: admin.id,
        type: "GRADE_PROMOTION_REQUESTED",
        title: "🚨 등급 승급 신청 알림",
        message: `${user.email} 회원의 승급 신청이 접수되었습니다.`,
      });
    }
  }

  revalidatePath("/mypage/grade");
  return request.id;
});

/**
 * 3. 승급 신청 목록 조회 (Admin 전용)
 */
export async function getGradePromotionRequests(params?: {
  status?: 'PENDING' | 'APPROVED' | 'REJECTED';
  limit?: number;
  offset?: number;
}): Promise<{ requests: GradePromotionRequest[]; total: number }> {
  const { supabase, profile } = await validateAdminAction();
  const adminRepo = new AdminRepository(supabase);

  const { data, count, error } = await adminRepo.findPromotionRequests(params);

  if (error) {
    logger.error("Error fetching promotion requests:", {
      error,
      adminRole: profile?.role,
      params,
    });
    throw new Error(await trError('fetch_failed'));
  }

  const requests: GradePromotionRequest[] = (data || []).map((item: any) => {
    const zenProfileValue = item.zen_profiles;
    const zenProfileItem = Array.isArray(zenProfileValue)
      ? zenProfileValue[0]
      : zenProfileValue;

    return {
      id: item.id,
      user_id: item.user_id,
      user_name: zenProfileItem?.full_name || "Unknown",
      user_email: zenProfileItem?.email || "Unknown",
      current_grade: item.current_grade,
      target_grade: item.target_grade,
      request_reason: item.request_reason,
      status: item.status,
      admin_comment: item.admin_comment,
      processed_at: item.processed_at,
      created_at: item.created_at
    };
  });

  return { requests, total: count || 0 };
}

/**
 * 4. 승급 심사 처리 (Admin 전용)
 */
export const reviewGradePromotion = withAction(async function (payload: {
  requestId: string;
  decision: 'APPROVED' | 'REJECTED';
  adminComment?: string;
}) {
  const { supabase } = await validateAdminAction();
  const adminRepo = new AdminRepository(supabase);

  const { data: request, error: fetchError } = await adminRepo.findPromotionRequestById(payload.requestId);
  if (fetchError || !request) {
    throw new Error(await trError('not_found'));
  }

  if (request.status !== "PENDING") {
    throw new Error(await trError('grade_promotion_already_processed'));
  }

  const { error: updateError } = await adminRepo.updatePromotionRequest(payload.requestId, {
    status: payload.decision,
    admin_comment: payload.adminComment,
    processed_at: new Date().toISOString()
  });

  if (updateError) {
    throw new Error(await trError('generic', { code: 'GRADE_REVIEW_SAVE' }));
  }

  if (payload.decision === "APPROVED") {
    const { error: profileUpdateError } = await adminRepo.updateProfileGrade(request.user_id, request.target_grade!);
    if (profileUpdateError) {
      logger.error("Failed to update profile grade:", profileUpdateError);
    }
  }

  const resultText = payload.decision === "APPROVED" ? "승인" : "반려";
  await sendInAppNotification({
    userId: request.user_id,
    type: "GRADE_PROMOTION_RESULT",
    title: `등급 승급 심사 결과 (${resultText})`,
    message: payload.decision === "APPROVED"
      ? `축하합니다! 등급 승급이 승인되었습니다. (${request.target_grade})`
      : `안타깝게도 등급 승급이 반려되었습니다. 사유: ${payload.adminComment || "사유 없음"}`,
  });

  revalidatePath("/admin/upgrade-requests");
  revalidatePath("/mypage/grade");
  return true;
});

/**
 * 5. 회원 탈퇴 (Soft Delete)
 */
export async function withdrawUser() {
  // TASK-B-428 (Issue #1700, v2 보완 4 · Aiden 조건 3): 본인 세션 검증 후
  // 본인 행의 is_active 한 항목만 서버 권한으로 변경한다(다른 컬럼·다른 행은 전달하지 않는다).
  // 대상 ID는 세션에서만 정한다(인자로 받지 않는다) — 보호 항목 장치 적용 후에도 탈퇴가 동작한다.
  const { user, supabase } = await validateUserAction();

  try {
    const admin = await createAdminClient();
    const { error } = await admin
      .from('zen_profiles')
      .update({ is_active: false })
      .eq('id', user.id);
    if (error) throw error;

    await supabase.auth.signOut();

    return { success: true };
  } catch (err: any) {
    logger.error("[MEMBER_ACTION] withdrawUser Error:", err);
    return { error: await trError('generic', { code: 'WITHDRAW' }) };
  }
}

/**
 * 6. 회원 목록 조회 (Admin 전용)
 */
export async function listMembers(params?: {
  status?: string;
  role?: string;
  keyword?: string;
  limit?: number;
  offset?: number;
}) {
  const { supabase } = await validateAdminAction();
  const repo = new AdminRepository(supabase);

  const { data, error, count } = await repo.findMembers({
    status: params?.status,
    role: params?.role,
    keyword: params?.keyword,
    limit: params?.limit || 20,
    offset: params?.offset || 0,
  });

  if (error) {
    logger.error("[MEMBER_ACTION] listMembers Error:", error);
    throw new Error(await trError('fetch_failed'));
  }

  return { members: data || [], total: count || 0 };
}

/**
 * 7. 회원 상태 변경 (Admin 전용)
 */
export async function changeMemberStatus(userId: string, status: string) {
  const { supabase, profile } = await validateAdminAction();
  const repo = new AdminRepository(supabase);

  if (status === 'SUSPENDED' && profile?.id === userId) {
    throw new Error(await trError('cannot_suspend_self'));
  }

  const { error } = await repo.updateProfileStatus(userId, status);
  if (error) {
    logger.error("[MEMBER_ACTION] changeMemberStatus Error:", error);
    throw new Error(await trError('generic', { code: 'MEMBER_STATUS_SAVE' }));
  }

  // Sync status to Supabase Auth app_metadata so proxy middleware reads fresh status
  await syncAuthMetadata(userId, { status });

  revalidatePath("/admin/members");
  return { success: true };
}

/**
 * 8. 회원 등급 변경 (Admin 전용)
 */
export async function changeMemberGrade(userId: string, gradeCode: string) {
  const { supabase } = await validateAdminAction();
  const repo = new AdminRepository(supabase);

  const { error } = await repo.updateProfileGrade(userId, gradeCode);
  if (error) {
    logger.error("[MEMBER_ACTION] changeMemberGrade Error:", error);
    throw new Error(await trError('generic', { code: 'MEMBER_GRADE_UPDATE' }));
  }

  // Sync grade to Supabase Auth app_metadata for consistency
  await syncAuthMetadata(userId, { grade_code: gradeCode });

  revalidatePath("/admin/members");
  return { success: true };
}
