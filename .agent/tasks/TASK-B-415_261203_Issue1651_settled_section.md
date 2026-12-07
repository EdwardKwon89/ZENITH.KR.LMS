# TASK-B-415 | 오더 상세 정산 확정 섹션 추가 + 관리자 플랫폼 운임 탭 제거

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1651](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1651) (type:feat, priority:p1) |
| **담당 / 검증** | Worker: Mike · Auditor: Jaison(범위·병합), Aiden(압축 R-01) |
| **착수 / 완료** | 2026-12-03 11:47 KST / 2026-12-03 12:34 KST |
| **브랜치** | `feature/teamb-task-b415-settled-section` (origin/TeamB_Dev `12e406db8` 기준) |
| **PR #1653** | MERGED (2026-12-03 12:52 KST, squash `0fc218bc4`) — Aiden R-01 승인 권고 |
| **반려 수정 커밋** | `94a8dd9e7` (Jaison #1661 반려 — 화주 계열 3종 · 메인 48줄 · 오류 코드 구분 복원) |
| **보강 커밋** | `1dff1c92b` (IMP-222 반영) — 별도 PR `feature/teamb-task-b415-imp222` |
| **수정 코드 커밋** | `a8bf0de18` (Jaison #1653 수정 2건 — 원가 실비·직접 오더 화주 계층 제외) / 초기 구현 `083bc8a6d` |
| **변경 파일** | 신규 2(`settled-confirmation.ts`·`SettledConfirmationSection.tsx`) + 수정 2(ups-detail page·`UpsOrderBreakdownCard`) + Ds-11 + regression-items + 테스트 |

## 배경 (JSJung 결정, 2026-12-03)

오더정산마감에서 변경·추가한 값이 오더 상세에 나오지 않는다(오더 상세는 등록 시점 스냅샷만 읽음). 선택안 1번: **오더 상세에 "정산 확정" 섹션 추가**. 스냅샷은 갱신하지 않는다. 아울러 **관리자에게도 플랫폼 운임 탭을 표시하지 않는다**.

## 구현

1. **서버 액션** `getOrderSettlementConfirmed(orderId)` — 정산 런의 **최신 version** 조회 + 자기 tier만 select (관리자 = 두 tier, 화주 = SHIPPER, 대리점 = ADMIN_TO_AGENCY, 그 외 permission_denied). **원가 `costTotalPrice`는 `isAdmin`일 때만 키 포함**(대리점·화주 응답에는 키 자체 없음). 미확정 = `settled:false`(정상, 섹션 없음). 실패 지점마다 `logger.error/warn`.
2. **섹션 컴포넌트** — 확정 청구중량(등록 시점과 나란히)·기본·유류·급증·기타·부가운임 줄(**0이어도 표시** — 청구서 상세 동일 규칙)·합계. 금액은 서버 응답값만(**클라이언트 재계산 없음**).
3. **ups-detail page** — 액션 호출, SETTLED에만 섹션 렌더, 등록 청구중량 전달, 기존 카드 제목에 **"등록 시점 예상"** 표기(정산 확정값과 구분).
4. **플랫폼 탭 제거** — `pickBlocks`가 `['agency','shipper']` 우선, **둘 다 없으면 platform fallback**(빈 화면 방지). 서버 필터 `snapshot-role-filter.ts` **변경 없음**.

## 검증 (DoD)

| # | 항목 | 결과 |
|:-:|:-----|:-----|
| 1 | 정산 확정 오더에 청구중량·부가운임 줄·금액 표시 | 단위 테스트 TC-415-S1 통과 (로컬 신규 오더 라이브 확인은 DoD 6에 따라 Jaison·JSJung 몫) |
| 2 | 미확정 오더 섹션 없음 | TC-415-S2 통과 (settled=false/success=false → 렌더 없음) |
| 3 | 대리점·화주에 원가·타 계층 금액 미노출 | TC-415-R1·R2 통과 — **응답에 `costTotalPrice` 키 자체 미포함** + `.in("tier")` 필터 |
| 4 | 전체 회귀 + 회귀 등재 + Ds-11 | PR 본문에 원문 기재 / `regression-items/TASK-B-415_*.md` + `check:lrtm` OK / `Ds_11_04` §4.9 신규 액션 기재(함수명·경로·권한·입력·출력·오류) |
| 5 | 관리자 플랫폼 탭 없음 + Zone·상품·중량 유지 + 플랫폼만 오더 표시 | TC-415-E1·E2·E3 통과 |
| 6 | 라이브 UI 확인 | 지시에 따라 **병합 후 Jaison·JSJung이 로컬에서 수행**(담당 Agent 요구 없음) |
| 7 | Jaison #1653 수정 1: 원가를 정산 실비에서 | **반영** — `zen_ups_actual_cost.total_cost_krw`에서 읽음(스냅샷 아님), 행 없으면 키 없음, 라벨 "(정산 확정)" — 테스트 실비 vs 스냅샷 단언 |
| 9 | Aiden IMP-222 비차단 1~3 보강 | **반영(커밋 `1dff1c92b`)** — ① 액션을 `resolveSettledTiers`·`fetchLatestRun`·`fetchRunAmountsAndCharges`·`fetchActualCostKrw`로 분리(ZEN_A4) ② 원가 표시 단위 **KRW 고정**(`total_cost_krw`가 KRW) ③ `supabase: any` → `SupabaseClient` |
| 8 | Jaison #1653 수정 2: 직접 오더 화주 계층 제외 | **반영** — `isAgencyDirectOrder()` 공용 헬퍼(tisa.ts 복제 교체), 직접 오더+관리자 = ADMIN_TO_AGENCY만 — 테스트 2건 |
| — | 마이그레이션 / 운영 DB / R-21 | **없음 / 접근 없음 / branch A=0·B=0** |

## 반려 수정 기록 (Jaison PR #1661 검토, 2026-12-03 19:0x KST)

1. **(필수) 화주 계열 3종** — `resolveSettledTiers`의 화주 판정을 `SHIPPER` 1종 → **`SHIPPER_FAMILY_ROLES`(rbac.ts 공용 상수: SHIPPER·CORPORATE·AGENCY_SHIPPER)** 로 수정. 선례(`shipper-invoices.ts`의 `shipperRoles`)와 같은 화주 계열이나 **`INDIVIDUAL` 제외**(설계 판단 — Jaison 지시의 목표 상태 결과표에 없음 + 개인 화주는 조직(org_id) 소속 판정이 성립하는 경로가 별도라 조직 일치 조건과 쓰면 판정이 무의미해짐. Aiden 정정의 권고대로 "목표 상태에 없으면 제외" 채택). 조직 일치 조건은 유지(역할만 확대).
2. **(필수) ZEN_A4 50줄** — 메인 함수 61 → **48줄**: `fetchOrderForSettlement` 단계 분리 + 미확정·dataRes 분기 축약.
3. **(권고) 오류 코드** — `fetchRunAmountsAndCharges`의 실패 코드를 `AMOUNTS_LOOKUP` / `CHARGES_LOOKUP` **구분 복원**(합친 것은 의도하지 않았음).
4. **(확인) 브랜치 서술 정정(사실만)** — PR #1653 병합 확인 중 삭제된 원격 브랜치 `feature/teamb-task-b415-settled-section`에 **구 ref(`a2bffd78a`)를 push해 재생성했고, 즉시 원격 `--delete`와 로컬 `branch -D`로 삭제**했습니다. 현재 원격에 해당 브랜치는 없습니다(보강은 별도 브랜치 `feature/teamb-task-b415-imp222`).
5. **(회귀 파일명)** — 회귀 실패 건수의 파일명: `tests/unit/migrations/taskb359-billing-statement-db.test.ts`(기존 실DB 건) + `tests/integration/task-b360-billing-statements.test.ts`(hook timeout 환경 건 — 이전에도 동일 발생·stash로 변경 무관 확인, CI 통과 확인 건).

### 전수 grep + [발견 이슈] (지시 4)

- 조회: `git grep -n "role === USER_ROLES.SHIPPER\|role === 'SHIPPER'" -- 'src/**'` → **3건**
- 전부 **Task 범위 밖이라 미수정** → **[발견 이슈] #1662**로 기록(R-18): `additional-charges.ts:74`(부가운임 조회 — Jaison 언급 지점) · `ShipperDailyBillingClient.tsx:297` · `NaviSidebar.tsx:196`
- 범위 안: `settled-confirmation.ts` 수정 완료 / 스냅샷 필터(`tisa.ts`)는 역할 검사 없이 조직 일치만이라 3종 동작(확인함)

### 라이브 확인 (지시 5 — 2026-12-03 19:15 KST, 같은 계정·오더·ups-detail)

- **CORPORATE 화주**: 섹션 **표시(Y)** · 확정 청구중량 표시 · **원가 표시 없음(N)** · pageerror 0 (증상 해소)
- 대리점: 섹션 Y · 원가 N / 관리자: 섹션 Y · **원가 Y** · pageerror 0
- 서버 로그: `getOrderSettlementConfirmed` warn/error **0건**(성공 경로)
- 증적: 저장소 밖 비공개, 검토 후 파기

## 후속

- Aiden 압축 R-01 → Jaison이 Regression Tests 통과 확인 후 병합
- 병합 후 Jaison·JSJung의 라이브 UI 확인(DoD 6)
