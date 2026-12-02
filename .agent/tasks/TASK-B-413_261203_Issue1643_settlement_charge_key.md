# TASK-B-413 | 오더정산 기타 부가운임 항목명 입력 시 포커스 소실 수정

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1643](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1643) (type:fix, priority:p2) |
| **담당 / 검증** | Worker: Mike · Auditor: Jaison(범위·병합), Aiden(압축 R-01) |
| **착수 / 완료** | 2026-12-03 03:22 KST / (완료 시각 기재) |
| **브랜치** | `feature/teamb-task-b413-settlement-charge-key` (origin/TeamB_Dev `b143d14de` 기준) |
| **변경 파일** | `src/components/finance/order-settlement/OrderSettlementDetail.tsx` (1파일) |

## 원인 (이슈 본문)

기타 부가운임 행의 `key={`${index}-${charge.name}`}`이 항목명을 포함 — 글자 입력마다 key가 바뀌어 React가 행 전체를 재마운트하고 포커스를 잃었다. 금액·통화 입력은 key를 바꾸지 않아 증상이 없었다.

## 수정 (지시된 방향 그대로)

1. `ChargeRow`에 **`id: string`** 추가 (항목명과 무관한 안정된 행 식별자)
2. `newChargeId()` 헬퍼 신규 — 행 추가(371행)·저장값 복원(72행 map) 시점에 발급. 상수 `EMPTY_CHARGE`는 `Omit<ChargeRow, 'id'>`로 두고 추가 시점에 id 부여
3. `key`를 `charge.id`로 교체 (380행)

**불변 준수**: 저장 payload(145행 map)는 name/amount/currency만 뽑으므로 id는 저장·검증에 들어가지 않는다. 행 추가·삭제 동작, 금액·통화 입력, 화면 문구·레이아웃 변경 없음. 대안 `key={index}`는 이슈 본문의 불채택 사유(행 삭제 시 입력 상태 섞임)대로 채택하지 않았다.

## 검증 (DoD)

| # | 항목 | 결과 |
|:-:|:-----|:-----|
| 1 | 회귀 테스트 3건 | `order-settlement-detail.test.tsx` TC-413-1(연속 입력 포커스·DOM node 유지) · TC-413-2(행 추가·삭제 후 값 위치) · TC-413-3(저장 payload에 id 없음) — **17/17 통과** |
| 2 | R-09 등재 | `regression-items/TASK-B-413_Issue1643_settlement-charge-key.md` + `check:lrtm` **OK** |
| 3 | R-08 전체 회귀 | `1 failed | 329 passed | 1 skipped` / `1 failed | 2532 passed` — 실패 1건은 기존 실DB(taskb359) |
| 4 | `tsc` src 에러 | **0건** |
| 5 | R-10 로컬 화면 | 항목명 **4글자 연속 입력 → 포커스 4/4 유지**, 값 정상, pageerror 0건 · **신규 ERROR 0건** (증적 비공개, 검토 후 파기) |
| 6 | DB·마이그레이션 | 변경 없음 |
| 7 | R-21 | branch A=0 / B=0 |
| 8 | R-20 | staleness 뒤처짐(191039c→b143d14) 확인 → `grep`·Read로 원인 380행 직접 재검증. impact는 `OrderSettlementDetail` CRITICAL/16 — 단 key 변경은 렌더링 식별자만 바꾸므로 저장·계산 경로 무접촉을 코드로 확인 |

## 후속

- Aiden 압축 R-01 → Jaison이 Regression Tests 통과 확인 후 병합 → Aiden의 두 번째 통합 PR 포함
