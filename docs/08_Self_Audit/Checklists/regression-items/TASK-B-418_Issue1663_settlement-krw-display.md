# [TASK-B-418] 오더정산 — 시스템 등록값 KRW 고정·행별 환율/원화 표시 (Issue #1663)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-418 / #1663 |
| **팀 / 작성일** | Team B / 2026-12-03 |
| **대상 모듈 (231 연동)** | `src/lib/ups/actual-cost.ts`, `src/lib/ups/settlement/build.ts`, `src/lib/ups/settlement/display.ts`(신규), `src/app/actions/finance/ups-settlement.ts`, `src/app/[locale]/(dashboard)/finance/order-settlement/[orderId]/page.tsx`, `src/components/finance/order-settlement/OrderSettlementDetail.tsx` |
| **검증 차원 (231 D1~D9)** | D1(기능), D5(경계·예외), D7(데이터 정합) |

| ID | 테스트 항목 | 기대 결과 | 파일 경로 | 실행 구분 |
|:--|:--|:--|:--|:--:|
| TC-418-01 | 표시용 환산 — 통화별 환율, 기본운임만 7% 가산 | 행별 원화 일치 | `tests/unit/ups/task-b418-settlement-display.test.ts` | CI (vitest) |
| TC-418-02 | 환율 없는 통화는 throw 없이 `krw=null`·`missingRates` | null·목록 | `tests/unit/ups/task-b418-settlement-display.test.ts` | CI (vitest) |
| TC-418-03 | 같은 환율이면 계산 경로(strict)와 표시 경로 원화 일치 | 전 항목 일치 | `tests/unit/ups/task-b418-settlement-display.test.ts` | CI (vitest) |
| TC-418-04 | 확정 후 표시는 저장된 적용 환율로만 재구성 | 저장값 기준 | `tests/unit/ups/task-b418-settlement-display.test.ts` | CI (vitest) |
| TC-418-05 | 저장 환율 누락 통화는 null·목록 | null·목록 | `tests/unit/ups/task-b418-settlement-display.test.ts` | CI (vitest) |
| TC-418-06 | `buildSettlementDisplay` — 행별 환율·환율일·원화 계산 | `rateDate`·`krw` 일치 | `tests/unit/ups/settlement-build.test.ts` | CI (vitest) |
| TC-418-07 | `buildSettlementDisplay` — 환율 누락 시 부분 결과 | null·목록 | `tests/unit/ups/settlement-build.test.ts` | CI (vitest) |
| TC-418-08 | 미리보기 응답 — 환율 누락 시 성공+`missingRates`(계산 필드 생략) / 정상 시 `totalCostKrw`·`amounts`·`charges` 값 불변 | 부분 결과·값 고정 | `tests/integration/task-b381-ups-settlement-actions.test.ts` | CI (vitest, 실DB) |
| TC-418-09 | 임시저장·정산확정 — 환율 누락 시 `currency_conversion_failed` | 차단 | `tests/integration/task-b381-ups-settlement-actions.test.ts` | CI (vitest, 실DB) |
| TC-418-10 | 시스템 등록값은 입력 통화와 무관하게 KRW 표시 | `47,728 KRW` 등 | `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` | CI (vitest) |
| TC-418-11 | 통화를 바꿔도 시스템 등록값은 KRW 그대로(환산 없음) | 환산값 미표시 | `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` | CI (vitest) |
| TC-418-12 | 환율 없는 행 `-(환율없음)` + 안내 | 표기·안내 | `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` | CI (vitest) |
| TC-418-13 | 청구서 행 원화는 서버 미리보기 값 그대로 표시 | `1,000 KRW (1 · 날짜)` | `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` | CI (vitest) |
| TC-418-14 | 확정 후에는 저장된 적용 환율 값으로 표시 | 저장값 기준 | `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` | CI (vitest) |
| TC-418-15 | 통화 선택이 금액 입력보다 먼저 배치 | DOM 순서 | `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` | CI (vitest) |
| TC-418-16 | 출고확정 이력 없으면 안내 표시 | 안내 | `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` | CI (vitest) |
| TC-418-17 | R-10 화면 확인(확정 전·후, 환율 없음) | 4개 항목 표시 | 수동(관리자 계정) | CI 미실행 (수동 R-10) |
| TC-418-18 | 환율 없음 시 대체 환율 숫자를 화면에 표시하지 않음(Aiden 조건 ①) | 대체값 미표시 | `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` | CI (vitest) |
| TC-418-19 | 확정 상태에서 저장된 환율 맵에 누락이 있어도 저장 합계를 그대로 표시 | 합계 가림 없음 | `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` | CI (vitest) |
| TC-418-20 | 출고확정일 최후 대체는 오늘(KST) | KST 날짜 | `tests/unit/orders/order-released-date-kst.test.ts` | CI (vitest) |
| TC-418-21 | 출고확정 이력이 있으면 그 날짜를 그대로 사용 | 기존 동작 유지 | `tests/unit/orders/order-released-date-kst.test.ts` | CI (vitest) |
| TC-418-22 | 이력 없고 등록일이 있으면 등록일을 그대로 사용 | 기존 동작 유지 | `tests/unit/orders/order-released-date-kst.test.ts` | CI (vitest) |

## 비고

- 갱신: `tests/unit/components/order-settlement/order-settlement-detail.test.tsx`(시스템 값 KRW 고정 3건 → 2건 교체 + 신규 7건), `tests/integration/task-b381-ups-settlement-actions.test.ts`(미리보기 환율 실패 1건 → 부분 성공/저장 차단 2건 분리), `tests/unit/ups/settlement-build.test.ts`(표시 헬퍼 2건 추가).
- 계산 결과 불변: TC-418-03·TC-418-08에서 `totalCostKrw`·`amounts`·`charges` 값이 기존 계산 경로와 동일함을 함께 단언한다.
- `check:lrtm` 통과(유령 경로 0건·신규 미등재 0건).
