// TASK-B-430 (Issue #1713) — 등급 승급 신청 user_id 외래 키 복구 실DB 값 단언.
//   ① 승급 신청 생성 → 목록 조회 임베드가 신청자 프로필 값을 함께 반환함을 **값**으로 단언
//   ② 존재하지 않는 user_id의 신청은 **거부**됨 (FK)
//   ③ 프로필 삭제 시 해당 신청이 함께 삭제됨 (CASCADE)
// 자기완결 fixture: 실행마다 행을 만들고 만든 행은 정리한다(시드 미의존, 가상 값).
// 수정 전 FAIL: FK 마이그레이션 적용 전에는 ① 임베드 오류 · ② 거부 안됨 · ③ 미삭제로 FAIL.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomBytes, randomUUID } from 'crypto';
import { createTestOrg, getServiceClient } from './helpers/db';

type Identity = Awaited<ReturnType<typeof createTestOrg>>;

const RUN = randomBytes(3).toString('hex');
const PROMOTION_COLUMNS = 'id, user_id, current_grade, target_grade, request_reason, status, created_at';

let applicant: Identity;
let requester: Identity; // 신청 생성 주체(자신의 신청)
let subjectId = '';      // CASCADE 확인용 피실험자

async function insertRequest(userId: string, targetGrade = 'GOLD') {
  const service = getServiceClient();
  return service.from('grade_promotion_request').insert({
    user_id: userId,
    current_grade: 'BRONZE',
    target_grade: targetGrade,
    request_reason: `B430 test ${RUN}`,
    status: 'PENDING',
  }).select('id, user_id').single();
}

beforeAll(async () => {
  getServiceClient();
  applicant = await createTestOrg({ prefix: `b430_appl_${RUN}`, role: 'INDIVIDUAL', orgType: 'SHIPPER' });
  requester = await createTestOrg({ prefix: `b430_req_${RUN}`, role: 'INDIVIDUAL', orgType: 'SHIPPER' });

  // CASCADE 확인용 피실험자(임시 프로필)
  const service = getServiceClient();
  const { data, error } = await service.from('zen_profiles').insert({
    id: randomUUID(),
    email: `b430_subject_${RUN}@test.kr`,
    full_name: 'B430 Subject',
    role: 'INDIVIDUAL',
    status: 'ACTIVE',
    is_active: true,
    grade_code: 'IRON',
    org_id: null,
  }).select('id').single();
  expect(error).toBeNull();
  subjectId = data!.id;
});

afterAll(async () => {
  const service = getServiceClient();
  if (subjectId) {
    await service.from('grade_promotion_request').delete().eq('user_id', subjectId);
    await service.from('zen_profiles').delete().eq('id', subjectId);
  }
  if (applicant) await applicant.cleanup();
  if (requester) await requester.cleanup();
});

describe('TC-B430-FK: 등급 승급 신청 user_id 외래 키 (실DB 값 단언)', () => {
  it('TC-B430-FK-1: 승급 신청 생성 → 목록 조회 임베드가 신청자 프로필 값을 함께 반환한다 (판정 1)', async () => {
    const service = getServiceClient();
    const created = await insertRequest(requester.userId);
    expect(created.error).toBeNull();

    try {
      // AdminRepository.findPromotionRequests와 동일한 임베드 조회
      const { data, error } = await service.from('grade_promotion_request')
        .select(`
          ${PROMOTION_COLUMNS},
          zen_profiles:user_id (full_name, email)
        `, { count: 'exact' })
        .eq('id', created.data!.id)
        .single();

      expect(error).toBeNull();
      // 호출 성공 여부가 아닌 **반환 값**으로 단언: 프로필 값이 함께 온다
      expect(data).toBeTruthy();
      const embedded = (data as any).zen_profiles;
      expect(embedded).toBeTruthy();
      expect(embedded.email).toBe(requester.email);
      expect(typeof embedded.full_name).toBe('string');
      expect(embedded.full_name.length).toBeGreaterThan(0);
    } finally {
      await service.from('grade_promotion_request').delete().eq('id', created.data!.id);
    }
  });

  it('TC-B430-FK-2: 존재하지 않는 user_id의 승급 신청은 거부된다 (판정 2)', async () => {
    const service = getServiceClient();
    const ghostId = randomUUID();

    const { error } = await insertRequest(ghostId);

    // FK가 있으면 거부된다 (수정 전: FK 없어 성공 = FAIL)
    expect(error).toBeTruthy();
    expect(error?.code).toBe('23503');

    // 값 단언: 행이 남지 않는다
    const { data: rows } = await service.from('grade_promotion_request')
      .select('id').eq('user_id', ghostId);
    expect(rows ?? []).toHaveLength(0);
  });

  it('TC-B430-FK-3: 프로필 삭제 시 해당 승급 신청이 함께 삭제된다 — CASCADE (판정 3)', async () => {
    const service = getServiceClient();
    const created = await insertRequest(subjectId, 'SILVER');
    expect(created.error).toBeNull();

    // 피실험자 프로필 삭제
    const { error: delError } = await service.from('zen_profiles').delete().eq('id', subjectId);
    expect(delError).toBeNull();

    // CASCADE로 신청도 삭제된다 (수정 전: 신청 잔존 = FAIL)
    const { data: rows } = await service.from('grade_promotion_request')
      .select('id').eq('user_id', subjectId);
    expect(rows ?? []).toHaveLength(0);
  });
});
