// TASK-B-412 PR-E (JSJung 확정 역할별 표시, DEF-157 취지 연장): 스냅샷 metadata 역할별 필터
// tisa.ts("use server")와 분리한다 — Server Action 파일의 모든 export는 async여야 하므로
// 이 순수 함수를 같은 파일에 둘 수 없다(빌드 오류 "Server Actions must be async functions" 방지).
//
// - **admin**: platform·agency·shipper 전체 + 원가 — 단, 대리점 직접 오더는 shipper 제외
// - **대리점**: agency + shipper (대리점 직접 오더는 agency만 — 지시: 화주 탭 없음)
// - **화주**: shipper만
// 응답·DOM에 타 계층 블록과 원가 키가 내려가지 않도록 서버에서 제거한다.

export interface SnapshotRoleFilterOptions {
  isAdmin: boolean;
  isAgency: boolean;
  isShipper: boolean;
  agencyDirect: boolean;
}

export function filterSnapshotMetaForRole(
  meta: Record<string, any> | null | undefined,
  opts: SnapshotRoleFilterOptions
): Record<string, any> | null {
  if (!meta) return null;

  // 관리자: platform·agency·shipper 전체 + 원가 — 단, 대리점 직접 오더는 shipper 블록이
  // 의미가 없으므로 지시(역할별 표)에 따라 제외한다.
  if (opts.isAdmin) {
    if (opts.agencyDirect && meta.shipper) {
      const { shipper: _omit, ...rest } = meta;
      return rest;
    }
    return meta;
  }

  const out: Record<string, any> = {};
  if (opts.isAgency) {
    if (meta.agency) out.agency = meta.agency;
    if (!opts.agencyDirect && meta.shipper) out.shipper = meta.shipper;
  }
  // 대리점 직접 오더는 화주 탭이 없다(지시) — agency@의 org_id가 오더 shipper_id와 같아
  // isShipper가 true로 잡히는 경우까지 여기서 막는다.
  if (opts.isShipper && !opts.agencyDirect && meta.shipper) {
    out.shipper = meta.shipper;
  }
  // 원가·타 계층 키는 위에서 골라낸 블록 외에는 복사하지 않는다 (carrierCostAmount 등 최상위 키도 제외)
  return Object.keys(out).length > 0 ? out : null;
}
