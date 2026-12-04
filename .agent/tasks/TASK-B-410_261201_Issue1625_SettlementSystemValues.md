# TASK-B-410 — 오더정산 상세 시스템 등록값(admin 원가·치수) 표시

| 항목 | 내용 |
|:--|:--|
| **Issue** | #1625 (12/2 시연 필수) |
| **브랜치** | `feature/teamb-task-b410-settlement-system-values` (base `TeamB_Dev`) |
| **담당** | Dave · 검증 Jaison · R-01 Aiden |
| **성격** | **표시 전용** — 정산 저장·금액 계산·서버 액션 계약 변경 0 |

## 변경
- `src/app/[locale]/(dashboard)/finance/order-settlement/[orderId]/page.tsx`
  - 스냅샷 `metadata.platform`의 원가 필드(`baseCostPrice`, `fuelSurchargeCostAmount`, `surgeFeeCostAmount`)와 `otherChargeItems`를 `SystemValues`로 전달.
  - 입력 통화(KRW·HKD·USD)별 **출고확정일 기준 환율**을 서버에서 조회(`zen_exchange_rates`, fallback 없음). 조회 실패는 `logger.error/warn` 후 해당 통화 키 제외 → 화면 `—`.
  - 오더 패키지 치수(`zen_order_packages`) 조회 → 줄 단위 표시용으로 전달(조회 실패는 로그만).
- `src/components/finance/order-settlement/types.ts`
  - `SystemValues` 확장(원가 3종·기타 항목·패키지 치수), `exchangeRates` 추가, `convertKrwToCurrency` 헬퍼(클라이언트 fallback 없음).
- `src/components/finance/order-settlement/OrderSettlementDetail.tsx`
  - 시스템 등록값 열: 기본운임·유류할증료·급증수수료를 **행 입력 통화로 환산**해 표시(소수 2자리), 기타 부가운임은 항목명+원가, 실측 치수는 `L×W×H` 줄 단위.

## 검증
- 단위: `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` — **12 passed**
  - KRW 그대로(7% 재계산 없음), HKD 환산, 환율 없음 `—`, 기타·치수 표시, 스냅샷 없음 `—`.
- 로컬 화면 확인(가상 데이터, 증적 비공개 보관): KRW·HKD·USD 3장.
- 회귀: `npm run test:regression` 결과는 PR 본문에 원문 기재.

## 미실행(사유)
- **R-20 `gitnexus_impact`/`gitnexus_detect_changes`**: 이 세션에 해당 도구가 없어 실행하지 못했습니다. 대신 `SystemValues`·`OrderSettlementDetailData` 참조처를 grep으로 전수 확인(페이지 1곳·컴포넌트 1곳·테스트 1곳).
- **스냅샷 없는 오더 화면 확인**: 단위 테스트로 대체(라이브 확인은 서버 응답 지연으로 미실행).

## R-21
- 추가 줄 점검 결과는 PR 본문에 기재. 화면 증적은 저장소 밖 비공개 보관.
