# [TASK-B-410] 오더정산 상세 시스템 등록값 — admin 원가·치수 표시 (Issue #1625)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-410 / [#1625](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1625) |
| **팀 / 작성일** | Team B / 2026-12-01 |
| **대상 모듈 (231 연동)** | `src/app/[locale]/(dashboard)/finance/order-settlement/[orderId]/page.tsx`, `src/components/finance/order-settlement/types.ts`, `src/components/finance/order-settlement/OrderSettlementDetail.tsx` |
| **검증 차원 (231 D1~D9)** | D1, D3 |

**2026-12-01, Dave** — 오더정산 상세의 「시스템 등록값」 열에 오더 등록 시 저장된 admin 원가(기본운임·유류할증료·급증수수료)·기타 항목 원가·패키지 치수를 표시합니다. **표시 전용**이며 정산 저장·금액 계산·서버 액션 계약은 바꾸지 않았습니다.

| ID | 검증 내용 | 기대 결과 | 테스트 위치 |
| :-- | :-- | :-- | :-- |
| TC-B410-01 | KRW 표시 | 스냅샷 원가가 KRW 그대로 표시되고 7% 재계산이 없다 | `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` |
| TC-B410-02 | 통화 환산 | 통화를 HKD로 바꾸면 출고확정일 환율로 환산되어 표시된다 | 동일 |
| TC-B410-03 | 환율 없음 | 환율이 없는 통화는 시스템 등록값이 `—`로 표시된다 | 동일 |
| TC-B410-04 | 기타·치수 | 기타 부가운임 항목(항목명+원가)과 패키지 치수가 그대로 표시된다 | 동일 |
| TC-B410-05 | 스냅샷 없음 | 스냅샷이 없는 오더는 모든 시스템 등록값이 `—`이고 화면이 깨지지 않는다 | 동일 |

**가드 비활성 확인**: 환산 헬퍼(`convertKrwToCurrency`)를 KRW 고정으로 바꾸면 TC-B410-02 FAIL, 환율 없음 분기를 제거하면 TC-B410-03 FAIL.

**회귀**: `npm run test:regression` 결과는 PR 본문에 원문으로 기재합니다.
