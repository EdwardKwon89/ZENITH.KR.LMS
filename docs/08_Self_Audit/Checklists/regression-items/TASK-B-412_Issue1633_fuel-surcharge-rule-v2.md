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

**PR-B 추가 (3단계 대칭성 — Ds_07 §9, 210 가이드 §4.1)** — `tests/unit/ups/fuel-rule-v2-symmetry.test.ts`:

| ID | 검증 내용 | 기대 결과 |
| :-- | :-- | :-- |
| TC-412-S1 | 할인율 0% 기준선 | v1·v2 모두 platform·agency·shipper의 판매 합계가 일치 |
| TC-412-S2 | 단계별 유류(규칙 2) | 각 단계가 **자기 할인 후 기본 + 급증 순수**로 유류를 자체 계산 / 할인율 큰 단계의 유류가 작다 / 단계별 합계는 **서로 다르다**(수렴 없음) |
| TC-412-S3 | 급증 순수(규칙 3) | v2에서 3단계 전부 순수값, v1에서 전부 유류 내장(기존 의미) |
| TC-412-S4 | 합계 규칙(규칙 4) | 3단계 각각 합계 = 기본 + 유류 + 급증 + 기타 |
| TC-412-S5 | 원가 불변(규칙 6) | v1·v2의 platform 원가 계열 5개 동일 + **게이트 OFF면 3단계 전체가 v1과 완전히 같다** |
| TC-412-S6 | 게이트 공통성 | `isFuelRuleV2Applied`가 단계와 무관한 동일 판정 |
| TC-412-S7 | 대리점 직접 오더 | 등록자 role이 AGENCY면 `resolvedAgencyOrgId = profile.org_id`(링크 조회 생략) — `tests/unit/orders/agency-direct-order-snapshot.test.ts` |

**PR-D 추가 (shipper 단계 생략 — 설계 확정 #1595, Aiden 한 줄 안)** — `tests/unit/ups/shipper-stage-skip.test.ts`:

| ID | 검증 내용 | 기대 결과 |
| :-- | :-- | :-- |
| TC-412-D1 | 생략 판정(순수 함수 `shouldSkipShipperStage`) | `shipperOrgId === agencyOrgId` → 생략 / 별도 화주 → 유지 / 미전달 → 생략(기존) / agency 없이 shipper만 → 유지 |
| TC-412-D2 | 금액 단언 | 직접 오더는 **shipper 블록 null**(shipperTotal 미성립) / 일반 경로는 합계 = 기본+유류+급증+기타(규칙 4) + 할인된 기본(규칙 1) / 할인율 0이면 platform 합계와 동일(기존 대칭성) |

**가드 비활성 확인**:
- `shouldSkipShipperStage`의 `shipperOrgId === agencyOrgId` 조건을 제거하면 TC-412-D1(직접 오더)·TC-412-D2(블록 null) FAIL.
- `estimate-core`의 호출부(`shouldSkipShipperStage(input.agencyOrgId, input.shipperOrgId)`)를 `!input.shipperOrgId`만으로 되돌리면 동일하게 FAIL.
- `filterSnapshotMetaForRole`의 `isAgency`/`isShipper` 분기를 제거하면(전체 반환으로) TC-412-E1(탭 구성)·TC-412-E2(원가 비노출) FAIL.
- `UpsOrderBreakdownCard`의 탭 렌더링(`blocks.length > 1`) 조건을 제거하면 역할별 표시가 단일 블록으로 고정된다(카드 스모크 테스트로 커버).

**PR-E 추가 (역할별 표시 — JSJung 확정, DEF-B-173 해소)** — `tests/unit/ups/role-based-fare-display.test.ts`:

| ID | 검증 내용 | 기대 결과 |
| :-- | :-- | :-- |
| TC-412-E1 | 3역할 × 2오더 탭 구성 | 관리자 일반 3탭 / 관리자 직접 2탭 / 대리점 일반 2탭 / 대리점 직접 1탭 / 화주 1탭 / 블록 없는 기존 오더는 null(깨짐 없음) |
| TC-412-E2 | 원가 비노출 | 대리·화주 응답에 platform·원가 키(`Cost` 문자열 포함) 없음 / 관리자는 기존대로 전체 |
| TC-412-E3 | 금액 단언 | 화주 `finalFreight` = 기본+유류+급증+기타(규칙 4) / 대리점 `agencySellingPrice` = 할인된 기본 포함 합계(규칙 1) / 필터가블록을 걸러도 **값은 저장값 그대로** |

**PR-E 가드 비활성 확인**:
- `isFuelRuleV2Applied`의 게이트 조건을 제거하면 TC-412-A·TC-412-D FAIL(항상 v2로 고정됨).
- `applySurgeFee`의 `ruleV2` 분기를 제거하면 TC-412-B(급증 분리)·TC-412-D FAIL.
- `applyOtherCharges`의 `fuel_s` 가산을 항상 켜면 TC-412-B(기타 미부과) FAIL.
- v2 유류 기산에서 급증 순수값을 빼면 TC-412-B(유류 기산) FAIL.
- 원가 계열에 v2 분기를 걸면 TC-412-C(원가 불변) FAIL.

**회귀**: `npm run test:regression` 결과는 PR 본문에 원문으로 기재합니다.
