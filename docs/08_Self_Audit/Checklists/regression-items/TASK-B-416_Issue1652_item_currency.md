# [TASK-B-416] SHXK 품목 단가 화폐(`invoice_currencycode`) — USD·RMB·EUR (Issue #1652)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-416 / #1652 |
| **팀 / 작성일** | Team B / 2026-12-03 |
| **대상 모듈 (231 연동)** | `src/lib/orders/item-currency.ts`, `src/lib/ups/label-mapping.ts`, `src/lib/shxk/validate-payload.ts`, `src/lib/validation/order.ts`, `src/components/orders/OrderRegistrationForm.tsx`, `src/components/orders/ItemsTotalSummary.tsx`, `src/lib/orders/item-totals.ts` |
| **검증 차원 (231 D1~D9)** | D1(기능 정확성), D5(경계·예외), D7(데이터 정합성) |

| ID | 테스트 항목 | 기대 결과 | 파일 경로 | 실행 구분 |
|:--|:--|:--|:--|:--:|
| TC-416-01 | 허용 화폐 정본 = USD·RMB·EUR, 기본 USD, `CNY`→`RMB` 정규화 | 3종 목록·기본값·정규화 일치 | `tests/unit/orders/task-b416-item-currency.test.ts` | CI (vitest) |
| TC-416-02 | `buildInvoiceFromItems`가 3종 화폐를 `invoice_currencycode`로 전송 | 품목별 코드 그대로 | `tests/unit/orders/task-b416-item-currency.test.ts` | CI (vitest) |
| TC-416-03 | 화폐 빈 값 → `USD`, 레거시 `CNY` → `RMB` | 변환값 일치 | `tests/unit/orders/task-b416-item-currency.test.ts` | CI (vitest) |
| TC-416-04 | 허용 밖 값(KRW·JPY)은 매핑에서 조용히 대체되지 않음 | 원문 유지(전송 직전 검증이 차단) | `tests/unit/orders/task-b416-item-currency.test.ts` | CI (vitest) |
| TC-416-05 | 품목 없음 폴백 payload도 `invoice_currencycode=USD` 포함 | 폴백 코드 = USD | `tests/unit/orders/task-b416-item-currency.test.ts` | CI (vitest) |
| TC-416-06 | `validateShxkPayload` — 3종 허용은 화폐 오류 0건 | 오류 배열에 화폐 항목 없음 | `tests/unit/orders/task-b416-item-currency.test.ts` | CI (vitest) |
| TC-416-07 | `validateShxkPayload` — `CNY` 통과, `KRW`·`JPY`는 `품목 N: 화폐 코드 … 허용되지 않습니다` | 명확한 오류 1건/품목 | `tests/unit/orders/task-b416-item-currency.test.ts` | CI (vitest) |
| TC-416-08 | `orderItemSchema`(화면·서버·엑셀 공통) — 3종 통과, 기본 USD | 파싱 결과 코드 일치 | `tests/unit/orders/task-b416-item-currency.test.ts` | CI (vitest) |
| TC-416-09 | `orderItemSchema` — 레거시 `CNY`는 `RMB`로 정규화 저장 | 파싱 결과 `RMB` | `tests/unit/orders/task-b416-item-currency.test.ts` | CI (vitest) |
| TC-416-10 | 허용 밖 값(KRW·JPY·GBP)은 자동 변환 없이 거부(대량 등록 행 오류와 동일 경로) | `safeParse` 실패 + 화폐 오류 문구 | `tests/unit/orders/task-b416-item-currency.test.ts` | CI (vitest) |
| TC-416-11 | `formatCurrencyAmount` — `RMB`는 `CNY` 서식, 라벨은 `RMB` 유지 | `1,234.50 RMB` | `tests/unit/orders/task-b416-item-currency.test.ts` | CI (vitest) |
| TC-416-12 | 합계 집계에서 레거시 `CNY`와 `RMB`를 같은 화폐로 묶음 | `{ RMB: 합계 }` | `tests/unit/orders/task-b416-item-currency.test.ts` | CI (vitest) |
| TC-416-13 | 등록·수정 화면 통화 선택지 = USD·RMB·EUR, 새 품목 기본 USD | 옵션 3종·선택값 USD | `tests/unit/orders/task-b416-item-currency-form.test.tsx` | CI (vitest) |
| TC-416-14 | 기존 허용 밖 값(KRW)은 보존 표시 + 선택 불가(전송 차단) | 옵션 존재·disabled·선택값 유지 | `tests/unit/orders/task-b416-item-currency-form.test.tsx` | CI (vitest) |
| TC-416-15 | 레거시 CNY는 "RMB로 전송" 안내로 표시 | 안내 문구 포함 | `tests/unit/orders/task-b416-item-currency-form.test.tsx` | CI (vitest) |

## 비고

- `tests/unit/ups/ups-labels-mapping.test.ts`의 폴백 기대값 3곳을 `invoice_currencycode: 'USD'` 포함으로 갱신했다(사양 변경에 따른 회귀 기준 갱신).
- 실테스트(SHXK 실제 호출 3건)는 병합 후 JSJung 진행 확인을 받은 뒤 수행한다(이슈 본문 실테스트 절).
