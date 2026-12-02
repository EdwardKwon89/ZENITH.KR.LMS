# [TASK-B-413] 오더정산 기타 부가운임 항목명 입력 시 포커스 소실 수정 (Issue #1643)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-413 / [#1643](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1643) |
| **팀 / 작성일** | Team B (Mike) / 2026-12-03 |
| **대상 모듈 (231 연동)** | `src/components/finance/order-settlement/OrderSettlementDetail.tsx` (기타 부가운임 행 렌더링) |
| **검증 차원 (231 D1~D9)** | D1, D4 |
| **범위** | 행 `key`만 변경 — 저장·계산·검증 로직, 행 추가·삭제 동작, 금액·통화 입력, 화면 문구·레이아웃 불변 |

**2026-12-03, Mike** — 기타 부가운임 행의 `key={`${index}-${charge.name}`}`이 항목명을 포함해 글자 입력마다 key가 바뀌고 React가 행 전체를 재마운트하면서 포커스가 사라졌다. key를 **변하지 않는 행 id(`charge.id`)**로 교체했다. id는 행 추가(371행)·저장값 복원(72행 map) 시점에 `newChargeId()`로 발급하며, 저장 payload(145행 map)는 name/amount/currency만 뽑으므로 **id는 저장·검증에 들어가지 않는다**.

| ID | 검증 내용 | 기대 결과 | 테스트 위치 |
| :-- | :-- | :-- | :-- |
| TC-413-1 | 항목명 연속 입력 | 여러 글자를 연속 입력해도 **같은 DOM node 유지**(재마운트 없음) · `document.activeElement` 포커스 유지 · 값 유지 | `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` |
| TC-413-2 | 행 추가·삭제 | 두 행에 각각 값 입력 후 첫 행 삭제 → 남은 행의 값이 올바르게 유지, 삭제된 행은 제거됨 | 동일 |
| TC-413-3 | 저장 로직 불변 | 임시저장 payload의 `otherCharges`에 **id 키가 없음** (`{ name, amount, currency }`만) | 동일 |

**가드 비활성 확인**:
- `key`를 다시 `${index}-${charge.name}`으로 되돌리면 TC-413-1 FAIL(입력마다 DOM node 변경 → `toBe(input)` 실패).
- `key={index}`로 바꾸면 TC-413-1은 통과할 수 있으나 행 삭제 시 입력 상태 섞임 위험이 있어 채택하지 않았다(이슈 본문의 대안 불채택 사유).
- 복원 map의 `id: newChargeId()`를 제거하면 저장값 복원 시 id가 없어 TC-413-1이 정상 경로가 아닌 추가 경로만 검증하게 된다.

**회귀**: `npm run test:regression` 결과는 PR 본문에 원문으로 기재합니다.
