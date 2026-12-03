# [TASK-B-415] 오더 상세 정산 확정 섹션 추가 + 관리자 플랫폼 운임 탭 제거 (Issue #1651)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-415 / [#1651](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1651) |
| **팀 / 작성일** | Team B (Mike) / 2026-12-03 |
| **대상 모듈 (231 연동)** | `src/app/actions/finance/settled-confirmation.ts`(신규), `src/components/finance/SettledConfirmationSection.tsx`(신규), `src/app/[locale]/(dashboard)/orders/[orderId]/ups-detail/page.tsx`, `src/components/ups/UpsOrderBreakdownCard.tsx` |
| **설계 근거** | JSJung 결정(2026-12-03) — 정산 확정 섹션 추가(선택안 1번) · 관리자 플랫폼 운임 탭 제거 |
| **검증 차원 (231 D1~D9)** | D1, D3, D8 |
| **범위** | 스냅샷 갱신·재계산, 정산·청구서 계산 규칙, 확정/발행 금액, 운영 DB **범위 밖** |

**2026-12-03, Mike** — 오더 상세에 **정산 확정(SETTLED) 전용 섹션**을 추가했다(미확정은 섹션 없음·현행 유지). 금액은 정산 런(`zen_ups_settlement_runs`·`_run_amounts`·`_run_charges`)의 **최신 version** 서버 응답값이며 클라이언트 재계산이 없다. 운임 카드에서는 **플랫폼 운임 탭을 관리자에게도 제거**(agency·shipper 없으면 platform fallback으로 빈 화면 방지) — 서버 필터(`snapshot-role-filter.ts`)는 변경하지 않았다.

| ID | 검증 내용 | 기대 결과 | 테스트 위치 |
| :-- | :-- | :-- | :-- |
| TC-415-E1 | 플랫폼 탭 제거 | 관리자(3블록)에서도 "플랫폼 운임" 탭 없음, 대리점·화주 2탭만 | `tests/unit/ups/settled-confirmation-section.test.tsx` |
| TC-415-E2 | 표시 유지 | Zone·상품·청구중량 표시 그대로 (플랫폼 블록에서 읽음) | 동일 |
| TC-415-E3 | 플랫폼만 있는 오더 | fallback으로 현행 표시 유지(빈 화면 아님), 탭 UI 없음(블록 1개) | 동일 |
| TC-415-S1 | 정산 확정 섹션 | SETTLED면 청구중량(등록/확정 나란히)·기본·유류·급증·기타·**부가운임 줄(0이어도 표시)**·합계 | 동일 |
| TC-415-S2 | 미확정 미표시 | `settled=false`/`success=false`면 섹션 렌더 없음(현행 유지) | 동일 |
| TC-415-R1 | 원가 차단 | 대리점·화주 응답에 `costTotalPrice` **키 자체가 없음** + 원가 미표시 + 자기 tier 금액만 표시 | 동일 |
| TC-415-R2 | 역할별 금액 | 화주 응답은 SHIPPER tier만, 대리점 청구 미표시 (역대칭도 동일) | 동일 |

**가드 비활성 확인**:
- `pickBlocks`의 platform fallback 제거 → TC-415-E3(빈 화면) FAIL.
- 탭 필터를 `['platform','agency','shipper']`로 되돌리면 TC-415-E1 FAIL.
- 서버 액션의 `costTotalPrice`를 `isAdmin` 무관으로 넣으면(키 공개) TC-415-R1 FAIL — **응답 수준 차단**.
- `.in("tier", tiers)` 필터 제거 시 TC-415-R2 FAIL(타 계층 금액 유출).
- `settled` 조건 제거 시 TC-415-S2 FAIL.

**회귀**: `npm run test:regression` 결과는 PR 본문에 원문으로 기재합니다.
