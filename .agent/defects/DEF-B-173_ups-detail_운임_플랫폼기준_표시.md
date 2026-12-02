# DEF-B-173 — ups-detail 운임 카드가 화주별 할인값이 아닌 플랫폼 기준값을 표시

| 메타 항목 | 값 |
|:--|:--|
| **결함 번호** | DEF-B-173 (R-18) |
| **발견일** | 2026-12-02 |
| **발견 경로** | JSJung 지적 → Jaison 코드 확인 → Dave 화면 확인 |
| **대상 화면** | 오더 상세(UPS) `/orders/[orderId]/ups-detail` 운임 카드 |
| **관련 파일** | `src/components/ups/UpsOrderBreakdownCard.tsx` |
| **긴급도(제안)** | Medium — 표시 전용(저장·정산·청구 금액 계산은 별도 경로), 다만 고객에게 보이는 운임이 실제 청구 기준과 다르게 보임 |
| **확정** | 긴급도·조치 우선순위는 Aiden 판정 |

## 1. 발견 경위
- 2026-12-02 JSJung이 "ups-detail 운임이 등록 화면·정산 기준과 다르게 표시된다"고 지적했습니다.
- Jaison이 코드를 확인해 원인 후보(운임 카드가 `metadata.platform`만 읽음)를 정리했고, Dave가 **로컬 화면에서 값 비교**만 수행했습니다(코드 수정 없음).

## 2. 현상 (로컬 화면 확인)
- 운임 카드의 **기본운임·유류할증료·급증 긴급 수수료·합계**가 **스냅샷 `platform` 기준값**과 일치했습니다(4/4 오더).
- 화주 할인이 적용된 `metadata.shipper` 값과는 **불일치**했습니다(할인 적용 화주 2건 모두).
- 화면에 **"추정 총 청구액 (Total Estimate)"** 라벨이 표시됩니다(4/4).
- 대리점 직접 등록 오더는 `shipper` 메타가 없어 플랫폼 값 표시가 그대로 노출됩니다.

## 3. 영향 범위 (추정)
- **표시 전용**: 정산 저장·정산마감·청구서 금액 계산은 다른 경로의 값을 씁니다(확인: 정산 상세는 `platform`+`agency`/`shipper` 혼합, 정산·청구 생성 로직은 `shipper`/`platform` 사용).
- 고객·운영자가 오더 상세에서 보는 금액과 실제 청구 기준 금액이 달라 **혼선** 가능.
- 과거 스냅샷(`shipper`/`agency` 없음) 오더는 표시값이 유일한 값이므로 영향 없음.

## 4. 원인 (코드 확인)
- `UpsOrderBreakdownCard`가 `snapshot.metadata.platform`의 `breakdown.baseSellingPrice`·`fuelSurchargeSellingAmount`·`surgeFeeSellingAmount`·`totalSellingPrice`만 읽습니다.
- `metadata.shipper`(화주 할인 반영)·`metadata.agency`(대리점 원가) 값은 읽지 않습니다.

## 5. 화면별 스냅샷 키 조회 목록 (읽는 키만, 수정 없음)
| 화면/모듈 | 읽는 스냅샷 키 |
|:--|:--|
| 오더 상세(UPS) 운임 카드 | `platform.breakdown.baseSellingPrice`, `platform.fuelSurchargeSellingAmount`, `platform.surgeFeeSellingAmount`, `platform.totalSellingPrice`, `platform.billingWeightKg`, `platform.breakdown`(zone/product) |
| 오더정산 상세 | `platform.actualWeightKg`·`volumetricWeightKg`·`chargeableWeightKg`·`billingWeightKg`·`totalSellingPrice`·`baseCostPrice`·`fuelSurchargeCostAmount`·`surgeFeeCostAmount`·`otherChargeItems`, `agency.agencyCostPrice`, `shipper.finalFreight` |
| 정산·청구서 생성 로직 | `platform.baseSellingPrice`·`fuelSurchargeSellingAmount`·`surgeFeeSellingAmount`·`otherChargesSellingTotal`·`totalSellingPrice`, `shipper.baseSellingPrice`·`fuelSurchargeSellingAmount`·`surgeFeeSellingAmount`·`otherChargesSellingTotal` |

## 6. 권장 조치 (제안)
1. 운임 카드가 **화면 목적에 맞는 기준**을 쓰도록 정리 — 예: 화주에게는 `shipper`, 운영·관리자에게는 `platform`(또는 둘 다 라벨 구분).
2. `shipper` 메타가 없는 스냅샷은 기존처럼 `platform` 폴백 + 라벨로 기준을 명시.
3. 계산 규칙 변경은 별도 협의 대상이므로 이 결함에서는 **표시 기준 정리**만 다룹니다.

## 7. 참고
- 값·계정·주소·오더번호는 기재하지 않았습니다(일치/불일치와 항목명만).
- 화면 증적은 저장소 밖 비공개 보관이며, 검토 후 R-10에 따라 파기합니다.
