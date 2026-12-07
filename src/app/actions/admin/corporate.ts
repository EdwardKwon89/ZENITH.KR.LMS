"use server";

import { logger } from '@/lib/logger';
import { withAction } from '@/lib/actions/wrapper';
import { revalidatePath } from "next/cache";
import { validateUserAction } from "@/lib/auth/guards";
import { USER_ROLES, canEditCorporateAddress } from "@/lib/auth/rbac";
import { normalizePhoneDigits } from "@/lib/validation/shxk-limits";
import { validateSignupAddress, toAddressUpdatePayload } from "@/lib/validation/address";
import { createAdminClient } from "@/utils/supabase/server";
import { trError } from "@/lib/i18n/action-error";

/**
 * TASK-B-267 (Issue #1028): 법인정보/부서 관리 허용 역할 — CORPORATE·ADMIN + AGENCY·SHIPPER.
 * NaviSidebar 메뉴 노출 조건·zen_organizations/zen_departments RLS 정책과 반드시 동일해야 한다.
 */
const CORPORATE_MGMT_ROLES = [
  USER_ROLES.CORPORATE,
  USER_ROLES.ADMIN,
  USER_ROLES.AGENCY,
  USER_ROLES.SHIPPER,
];

function canManageCorporateInfo(profile: { role: string } | null): boolean {
  return !!profile && CORPORATE_MGMT_ROLES.includes(profile.role as any);
}

/**
 * TASK-B-427 (Issue #1695): 「내 정보」에서 「법인 관리」 진입 링크를 줄 계정인지 조회한다.
 * (안 A 확정 — Issue #1695): 법인 주소를 수정할 수 있는 역할만 링크를 받는다.
 * 합류 구성원(MEMBER)·대리점 화주 계정(AGENCY_SHIPPER)은 제외되어「내 정보」의 읽기 전용 카드로 조회한다.
 */
export async function canManageCorporate(): Promise<boolean> {
  const { profile } = await validateUserAction();
  return canEditCorporateAddress(profile?.role);
}

/**
 * 1. 법인 조직 정보 조회
 */
export async function getOrganizationInfo() {
  const { profile, supabase } = await validateUserAction();
  
  if (!profile?.org_id) {
    return null;
  }

  const { data, error } = await supabase
    .from("zen_organizations")
    .select('id, name, rep_name, biz_no, contact_phone, contact_email, address, address_detail, address_english, address_detail_english, city, state_province, zipcode, country_code')
    .eq("id", profile.org_id)
    .single();

  if (error) {
    logger.error("Error fetching organization info:", error);
    throw new Error("조직 정보를 불러오는 데 실패했습니다.");
  }

  // TASK-B-427 (Issue #1695): 화면이 편집 범위를 알 수 있게 한다 —
  //   canEditInfo = 현행 법인정보 관리 허용 역할(주소 외 포함) / canEditAddress = 안 A 주소 수정 역할
  return {
    ...data,
    canEditInfo: canManageCorporateInfo(profile),
    canEditAddress: canEditCorporateAddress(profile?.role),
  };
}

/**
 * 2. 법인 조직 정보 실제 컬럼 수정
 */
export const updateOrganizationInfo = withAction(async function (payload: {
  representative?: string;
  bizNo?: string;
  address?: string;
  address_detail?: string;
  city?: string;
  state_province?: string;
  zipcode?: string;
  country_code?: string;
  address_english?: string;
  address_detail_english?: string;
  contact?: string;
  email?: string;
}) {
  const { profile, supabase } = await validateUserAction();

  if (!profile.org_id) {
    throw new Error("소속된 조직 정보가 없습니다.");
  }

  // TASK-B-427 (Issue #1695, 안 A): 주소 외 법인정보는 현행 허용 역할만,
  // 자기 법인 주소는 안 A 판별 기준(신규 법인 등록 역할 6종 + 관리자)이 저장한다.
  // 합류 구성원(MEMBER)·대리점 화주 계정(AGENCY_SHIPPER)은 여기서 거부된다(조회만).
  const isInfoEditor = canManageCorporateInfo(profile);
  const isAddressEditor = canEditCorporateAddress(profile?.role);
  if (!isInfoEditor && !isAddressEditor) {
    throw new Error("조직 정보를 수정할 권한이 없습니다.");
  }
  if (!isInfoEditor) {
    const ADDRESS_FIELDS = [
      'address', 'address_detail', 'city', 'state_province', 'zipcode',
      'country_code', 'address_english', 'address_detail_english',
    ];
    const keys = Object.keys(payload).filter((k) => (payload as Record<string, unknown>)[k] !== undefined);
    if (keys.length === 0 || keys.some((k) => !ADDRESS_FIELDS.includes(k))) {
      // 안 A: 신규 유형은 주소 항목만 수정할 수 있다(주소 외 항목은 거부)
      throw new Error("주소 항목만 수정할 수 있습니다.");
    }

    // (Jaison PR#1699 rework 필수 2) 주소 전용 저장에도 공용 주소 규칙을 적용한다 —
    // 필수 항목·영문 필수·길이·쉼표를 가입/내 정보(updateMyProfile)와 동일 기준으로 검증한다.
    const addrCheck = validateSignupAddress(payload);
    if (!addrCheck.valid) {
      logger.warn('[CORPORATE_ACTION] address-only save validation failed:', addrCheck.invalidFields);
      throw new Error(await trError('signup_address_invalid'));
    }

    // (rework 필수 1) 서버 권한(관리자 클라이언트)로 본인 org_id 1건의 주소 8컬럼만 저장한다.
    // 사용자 스코프 세션은 DB 정책(4역할)상 자기 조직 UPDATE가 불가하므로, 신규 유형
    // (CARRIER·CUSTOMS_BROKER·DELIVERY_AGENT)의 주소 저장은 이 경로로만 수행된다.
    const admin = await createAdminClient();
    const { error: addrError } = await admin
      .from("zen_organizations")
      .update(toAddressUpdatePayload(payload))
      .eq("id", profile.org_id);

    if (addrError) {
      logger.error("Error updating organization address (admin):", addrError);
      throw new Error("조직 정보 저장 중 오류가 발생했습니다.");
    }

    revalidatePath("/mypage/corporate");
    return true;
  }

  // payload 필드 → 실제 컬럼 매핑
  const updateData: Record<string, string> = {};
  if (payload.representative !== undefined) updateData.rep_name = payload.representative;
  if (payload.bizNo !== undefined) updateData.biz_no = payload.bizNo;
  if (payload.address !== undefined) updateData.address = payload.address;
  if (payload.address_detail !== undefined) updateData.address_detail = payload.address_detail;
  if (payload.city !== undefined) updateData.city = payload.city;
  if (payload.state_province !== undefined) updateData.state_province = payload.state_province;
  if (payload.zipcode !== undefined) updateData.zipcode = payload.zipcode;
  if (payload.country_code !== undefined) updateData.country_code = payload.country_code;
  if (payload.address_english !== undefined) updateData.address_english = payload.address_english;
  if (payload.address_detail_english !== undefined) updateData.address_detail_english = payload.address_detail_english;
  // TASK-B-347 (Issue #1279): 전화 서버측 정규화 — 비숫자 제거 + 15자리 상한
  // (거부가 아닌 정규화: 레거시 하이픈/괄호 포함 저장분이 다른 필드와 함께 재저장되는 것을 막지 않기 위함)
  if (payload.contact !== undefined) updateData.contact_phone = normalizePhoneDigits(payload.contact);
  if (payload.email !== undefined) updateData.contact_email = payload.email;

  const { error } = await supabase
    .from("zen_organizations")
    .update(updateData)
    .eq("id", profile.org_id);

  if (error) {
    logger.error("Error updating organization info:", error);
    throw new Error("조직 정보 저장 중 오류가 발생했습니다.");
  }

  revalidatePath("/mypage/corporate");
  return true;
});

/**
 * 3. 부서 목록 조회
 */
export async function getDepartments(page = 1, pageSize = 50) {
  const { profile, supabase } = await validateUserAction();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  if (!profile?.org_id) {
    return { departments: [], total: 0 };
  }

  const { data, error, count } = await supabase
    .from("zen_departments")
    .select('id, name, created_at', { count: "exact" })
    .eq("org_id", profile.org_id)
    .order("created_at", { ascending: true })
    .range(from, to);

  if (error) {
    logger.error("Error fetching departments:", error);
    throw new Error("부서 목록을 불러오는 데 실패했습니다.");
  }

  return { departments: data || [], total: count || 0 };
}

/**
 * 4. 부서 추가
 */
export const createDepartment = withAction(async function (name: string) {
  const { profile, supabase } = await validateUserAction();

  if (!canManageCorporateInfo(profile)) {
    throw new Error("부서 관리 권한이 없습니다.");
  }

  if (!profile.org_id) {
    throw new Error("소속된 조직 정보가 없습니다.");
  }

  const { error } = await supabase
    .from("zen_departments")
    .insert({
      org_id: profile.org_id,
      name
    });

  if (error) {
    logger.error("Error creating department:", error);
    throw new Error("부서 추가 중 오류가 발생했습니다.");
  }

  revalidatePath("/mypage/corporate");
  return true;
});

/**
 * 5. 부서 수정
 */
export const updateDepartment = withAction(async function (id: string, name: string) {
  const { profile, supabase } = await validateUserAction();

  if (!canManageCorporateInfo(profile)) {
    throw new Error("부서 관리 권한이 없습니다.");
  }

  if (!profile.org_id) {
    throw new Error("소속된 조직 정보가 없습니다.");
  }

  const { error } = await supabase
    .from("zen_departments")
    .update({ name })
    .eq("id", id)
    .eq("org_id", profile.org_id);

  if (error) {
    logger.error("Error updating department:", error);
    throw new Error("부서 수정 중 오류가 발생했습니다.");
  }

  revalidatePath("/mypage/corporate");
  return true;
});

/**
 * 6. 부서 삭제
 */
export const deleteDepartment = withAction(async function (id: string) {
  const { profile, supabase } = await validateUserAction();

  if (!canManageCorporateInfo(profile)) {
    throw new Error("부서 관리 권한이 없습니다.");
  }

  if (!profile.org_id) {
    throw new Error("소속된 조직 정보가 없습니다.");
  }

  const { error } = await supabase
    .from("zen_departments")
    .delete()
    .eq("id", id)
    .eq("org_id", profile.org_id);

  if (error) {
    logger.error("Error deleting department:", error);
    throw new Error("부서 삭제 중 오류가 발생했습니다.");
  }

  revalidatePath("/mypage/corporate");
  return true;
});
