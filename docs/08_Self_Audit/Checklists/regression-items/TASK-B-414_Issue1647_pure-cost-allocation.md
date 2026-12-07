# [TASK-B-414] 오더정산 시스템 등록값 원가를 순수 급증·(기본+급증) 유류 방식으로 변경 (Issue #1647)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-414 / [#1647](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1647) |
| **팀 / 작성일** | Team B (Mike) / 2026-12-03 |
| **대상 모듈 (231 연동)** | `src/lib/ups/pricing-engine.ts` (`applySurgeFee`, `computeUpsFreight`의 `fuelCostAmt`) |
| **설계 근거** | JSJung 결정(2026-12-03) — 규칙 6 재해석 "원가 **총액** 불변" · `Ds_11_11A_UPS_Rates.md` 계산식 정정 |
| **검증 차원 (231 D1~D9)** | D1, D3, D8 |
| **범위** | 원가 계열의 v2 배분만 변경 — 판매 규칙·청구서·확정/발행 금액·운영 DB 범위 밖 |

**2026-12-03, Mike** — v2에서 ① 원가 급증을 **순수값**(원가 kg당 단가 × 청구중량, 유류 미포함)으로, ② 원가 유류를 **(원가 기본 + 순수 원가 급증) × 원가 유류율**로 계산한다. 급증 원가에서 빠진 유류분이 유류 항목으로 이동하므로 **총액 `totalCostPrice`는 v1과 같다**(배분만 변경). 게이트(`FUEL_RULE_V2_EFFICIENT_FROM`)는 판매와 **같은 게이트**를 쓰며 미설정·적용일 이전 오더는 v1 그대로다.

| ID | 검증 내용 | 기대 결과 | 테스트 위치 |
| :-- | :-- | :-- | :-- |
| TC-414-1 | 원가 총액 불변 | v1·v2의 `totalCostPrice` 동일 + `baseCostPrice`·`otherChargesCostTotal` 동일 | `tests/unit/ups/fuel-rule-v2.test.ts` (TC-412-C 정정) |
| TC-414-2 | v2 항목 배분 변경 | `surgeFeeCostAmount`는 v1보다 작고(순수값), `fuelSurchargeCostAmount`는 v1보다 크다 — **공식 일치 단언** (순수 원가 급증 = cost_rate_per_kg × billingKg / 원가 유류 = (기본+급증순수) × cost_rate) | 동일 |
| TC-414-3 | 게이트 OFF 불변 | 게이트 미설정 시 원가 계열 4개가 v1과 **완전히 같다**(현행 무변경) | 동일 |
| TC-414-4 | 3단계 연결에서도 총액 불변 | `compute3Tier`의 platform `totalCostPrice` v1 = v2 + 배분 변경 단언 | `tests/unit/ups/fuel-rule-v2-symmetry.test.ts` (TC-412-S5 정정) |

**가드 비활성 확인**:
- `applySurgeFee`의 `ruleV2 ? baseCost : ...` 분기를 v1식으로 되돌리면 TC-414-2(급증 순수) FAIL.
- `fuelCostAmt`의 `ruleV2 ? (baseCostPrice + surge.pureCostAmount) * fuelCostRate : ...` 분기를 제거하면 TC-414-2(유류 기산)·TC-414-1(총액 불변 — 배분이 맞지 않음) FAIL.
- 게이트 조건을 제거해 항상 v2로 만들면 TC-414-3(게이트 OFF 불변) FAIL.

**회귀**: `npm run test:regression` 결과는 PR 본문에 원문으로 기재합니다.
