# [TASK-B-412] 유류할증 계산 기준 변경 — 규칙 v2(할인 후 기산·급증 분리·기타 미부과) 적용일 게이트 (Issue #1633)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-412 / [#1633](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1633) |
| **팀 / 작성일** | Team B (Mike) / 2026-12-02 |
| **대상 모듈 (231 연동)** | `src/lib/ups/pricing-engine.ts` (`computeUpsFreight`, `applySurgeFee`, `applyOtherCharges`, `isFuelRuleV2Applied`), `src/types/ups.ts` (`UpsBreakdown`, `UpsFreightInput`) |
| **설계 근거** | `docs/03_Design/Ds_07_유류할증_계산기준_변경_설계의견.md` §2 확정 규칙·§6 안 3 적용일 게이트 (PR #1632) |
| **검증 차원 (231 D1~D9)** | D1, D3, D8 |
| **범위** | PR-A(엔진 단독). 대리점·화주 단계 대칭성 테스트는 PR-B에서 추가(Ds_07 §9). 스냅샷 규칙 버전 기록은 PR-C. |

**2026-12-02, Mike** — 엔진에 유류할증 규칙 v2를 도입했다. v2는 ① 급증수수료를 **순수값**(kg당 단가 × 청구중량)으로 분리하고 ② 기타 부가운임의 유류 가산을 **제거**(DEF-168 흡수)하며 ③ 유류할증료를 **(기본 + 급증 순수) × 유류율**로 계산한다. **적용일 게이트**(`FUEL_RULE_V2_EFFICIENT_FROM`) 미설정이면 항상 v1(현행) — 단독 배포돼도 금액이 변하지 않는다. UPS 원가 계열은 v1·v2 동일(규칙 6).

| ID | 검증 내용 | 기대 결과 | 테스트 위치 |
| :-- | :-- | :-- | :-- |
| TC-412-A | 적용일 게이트 | 게이트 미설정이면 판정일이 v2 이후여도 v1 / 판정일 미지정 v1 / 적용일 이전 v1·이후 v2 | `tests/unit/ups/fuel-rule-v2.test.ts` |
| TC-412-B | 규칙 3 급증 분리 | v2에서 `surgeFeeSellingAmount` = 순수값(`surgeFeePureSellingAmount`와 동일), `fuelRuleVersion = 2` | 동일 |
| TC-412-B | 규칙 2 유류 기산 | v2 유류 = `(기본 + 급증 순수) × 유류율`, v1 유류와 다른 값 | 동일 |
| TC-412-B | 규칙 2 기타 미부과 | v2 기타 = 판매 원값만, `otherChargeItems`의 `fuelSurchargeSelling = 0` | 동일 |
| TC-412-B | 규칙 4 합계 | `totalSellingPrice = 기본 + 유류 + 급증 + 기타` | 동일 |
| TC-412-C | **원가 불변(규칙 6)** | v1·v2의 `baseCostPrice`·`fuelSurchargeCostAmount`·`otherChargesCostTotal`·`surgeFeeCostAmount`·`totalCostPrice` 전부 동일 | 동일 |
| TC-412-D | 게이트 미설정 = 현행 | 게이트 OFF 결과가 게이트 ON→OFF 결과와 완전히 같고, ON은 실제로 값이 바뀐다(테스트 유효성) | 동일 |
| TC-412-D | v1 의미 불변 | v1에서 급증은 유류 내장(순수값보다 큼), 순수값 키는 별도 유지 | 동일 |

**가드 비활성 확인**:
- `isFuelRuleV2Applied`의 게이트 조건을 제거하면 TC-412-A·TC-412-D FAIL(항상 v2로 고정됨).
- `applySurgeFee`의 `ruleV2` 분기를 제거하면 TC-412-B(급증 분리)·TC-412-D FAIL.
- `applyOtherCharges`의 `fuel_s` 가산을 항상 켜면 TC-412-B(기타 미부과) FAIL.
- v2 유류 기산에서 급증 순수값을 빼면 TC-412-B(유류 기산) FAIL.
- 원가 계열에 v2 분기를 걸면 TC-412-C(원가 불변) FAIL.

**회귀**: `npm run test:regression` 결과는 PR 본문에 원문으로 기재합니다.
