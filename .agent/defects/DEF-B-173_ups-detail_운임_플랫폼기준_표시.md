# DEF-B-173 — ups-detail 운임 카드가 화주별 할인값이 아닌 플랫폼 기준값을 표시

| 메타 항목 | 값 |
|:--|:--|
| **결함 번호** | DEF-B-173 (R-18) |
| **발견일** | 2026-12-02 |
| **발견 경로** | JSJung 지적 → Jaison 코드 확인 → Dave 화면 확인 |
| **대상 화면** | 오더 상세(UPS) `/orders/[orderId]/ups-detail` 운임 카드 |
| **관련 파일** | `src/components/ups/UpsOrderBreakdownCard.tsx` |
| **긴급도(제안)** | Medium — 표시 기준 불일치(저장·정산·청구 경로 영향은 **추정**, 재계산 지점 전수 확인 전) |
| **확정** | 긴급도·조치 우선순위는 Aiden 판정 |

## 1. 발견 경위
- 2026-12-02 JSJung이 "ups-detail 운임이 등록 화면·정산 기준과 다르게 표시된다"고 지적했습니다.
- Jaison이 코드를 확인해 원인 후보(운임 카드가 `metadata.platform`만 읽음)를 정리했고, Dave가 **로컬 화면에서 값 비교**만 수행했습니다(코드 수정 없음).

## 2. 현상 (로컬 화면 확인 — 그룹별)
지시된 확인 대상은 **총 4건**(Global 소속 2 · Shipper B 소속 1 · 대리점 직접 1)이며, 그중 **화주 할인 적용 오더는 3건**(Global 2 + Shipper B 1)입니다.

| 그룹 | 확인 건수 | platform 값 일치 | shipper 값 일치 | "추정 총 청구액" 라벨 |
|:--|:-:|:-:|:-:|:-:|
| Global Shipper Corp 소속 | 2 | **2/2 일치** | **2/2 불일치** | **2/2 있음** |
| Shipper B Co 소속 | 1 | **1/1 일치** | **1/1 불일치** | **1/1 있음** |
| 대리점 직접(수기입력) | 1 | **1/1 일치**(shipper 메타 없음) | 해당 없음 | **1/1 있음** |
| **합계** | **4** | **4/4 일치** | **할인 적용 3건 전부 불일치** | **4/4 있음** |

- 확인 방법: 오더 상세(UPS) 운임 카드 화면 표시값과 스냅샷 값(플랫폼/화주)을 항목별로 대조.
- 지시와 다르게 확인한 항목은 없습니다(4건 모두 확인).
- 대리점 직접 등록 오더는 `shipper` 메타가 없어 플랫폼 값이 그대로 표시됩니다.

## 3. 영향 범위 (문장별 확인/추정)
| 문장 | 구분 | 근거 |
|:--|:-:|:--|
| 운임 카드는 `platform`만 읽는다 | **확인** | `src/components/ups/UpsOrderBreakdownCard.tsx` (platform.breakdown·platform.totalSellingPrice) |
| 오더정산 상세는 `platform`+`agency`+`shipper`를 함께 읽는다 | **확인** | `src/app/[locale]/(dashboard)/finance/order-settlement/[orderId]/page.tsx` |
| 정산·청구서 생성 로직은 `platform`/`shipper`를 함께 읽는다 | **확인** | `src/lib/finance/settlement/settlement.ts` |
| 따라서 운임 카드는 **표시 전용**이고 저장·정산·청구 금액을 바꾸지 않는다 | **추정** | 위 3개 파일의 키 사용은 확인했으나, 재계산 지점(오더 수정·정산 확정·입고 재계산) 전수 확인은 **미실행**. Mike의 설계 의견에서 전수 확인 예정 |
| 고객·운영자가 보는 금액과 실제 청구 기준이 달라 혼선이 생길 수 있다 | **추정** | 화면·스냅샷 값 차이는 확인, 실제 사용자 영향은 미확인 |
| `shipper`/`agency` 메타가 없는 과거 오더는 표시값이 유일값이다 | **추정** | 해당 스냅샷 형태를 별도로 조회하지 않음 |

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
1. **표시 기준은 유류할증 계산 규칙 변경(설계 의견 진행 중)과 함께 확정합니다.** 2026-12-02 JSJung 확정에 따라 유류할증은 **할인 후 기본운임 기준**으로 바뀔 예정이므로, 지금 `shipper` 값을 그대로 표시하도록 맞추면 새 규칙과 다시 어긋납니다.
2. 이 결함은 그 **설계 의견의 입력**입니다 — 표시 기준(플랫폼/화주/대리점)과 라벨, 재계산 지점, 적용 시점을 설계에서 함께 결정합니다.
3. **이 결함만 따로 수정하는 안은 제안하지 않습니다.** `shipper`/`agency` 메타가 없는 스냅샷의 폴백·라벨 표기 방식도 같은 설계에서 정합니다.

## 7. 참고
- 값·계정·주소·오더번호는 기재하지 않았습니다(일치/불일치와 항목명만).
- 화면 증적은 저장소 밖 비공개 보관이며, 검토 후 R-10에 따라 파기합니다.
