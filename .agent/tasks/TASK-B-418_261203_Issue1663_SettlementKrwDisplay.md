# TASK-B-418 | 오더정산 화면 — 시스템 등록값 원화 고정 + UPS 청구서 값 화폐별 입력·원화 환산 표시 — 설계 의견

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1663](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1663) (type:feat, priority:p1, EPIC #1364) |
| **담당 / 검증** | Worker: Dave · Auditor: Jaison(범위·검토), Aiden(설계 확정 R-01) |
| **착수** | 2026-12-03 20:49:19 KST (`date` 출력 그대로) |
| **브랜치** | `feature/teamb-task-b418-settlement-krw-display` (origin/TeamB_Dev `a891937ce` 기준) |
| **워크트리** | 전용 워크트리(공유 디렉토리 checkout 금지) |
| **상태** | 🔔 검토 요청 (구현 완료 — Aiden 압축 R-01 대기) |
| **코드 커밋** | `807e013bf` (초기) · `6e6342acd` (보완 — Aiden 조건 ①③) · `63579c16b` (정정 — 최후 대체 KST) |
| **충돌 해소** | `f97e8f5ed` (origin/TeamB_Dev 병합, task file add/add 해소) — 이후 task file 갱신 문서 커밋 1건 추가 |
| **단계 범위** | **설계 의견만.** Aiden 확정(`status:ready`) 전 구현 코드 작성 금지 |

## 채번 메모

- `./scripts/next-task-number.sh B` → `419` 반환. 이 스크립트는 Issue 제목까지 스캔해 최댓값+1을 내므로 **이 Issue 제목의 `TASK-B-418`이 반영된 결과**다.
- `ls .agent/tasks | grep -i B-418` → 파일 없음. 충돌 없음을 확인하고 **배정 번호 `TASK-B-418`** 사용.

## 목표 상태 (Issue 본문 그대로)

| # | 항목 | 목표 |
|:-:|:--|:--|
| 1 | 시스템 등록값 | 기본운임·유류·급증·기타·치수 등 **모든 행을 KRW 고정 표시**(입력 통화와 무관, 환산 없음, 단위 KRW) |
| 2 | UPS 청구서 값 입력 | 항목(기본·유류·급증·기타 각 줄)마다 **화폐 먼저 선택 → 금액 입력** |
| 3 | 원화 환산 표시 | 입력한 **화폐·금액·출고확정일 기준 환율**로 계산한 **원화 금액을 행마다** 표시 + 적용 환율·환율 기준일 표시 |
| 4 | 환산 규칙 | 정산마감 산출과 **같은 규칙**(출고확정일 이전 최근 환율 1건). **서버 산출값만 표시**(클라이언트 재계산 금지) |
| 5 | 환율 없음 | 해당 화폐 행은 원화 `—` + 안내. **fallback 환율 금지**, 저장·정산 확정은 기존처럼 차단 |
| 6 | 금액 영향 | 저장·정산마감 **계산 결과 불변**(표시만 변경) |
| 7 | 권한·범위 | 화면 이용 권한·다른 화면 불변. 정산 확정 후 오더 상세 섹션(TASK-B-415) 대상 아님 |

## 전제조건·규칙

- R-21 §2: 현행 역할별 접근 결과·계정·절차 서술은 저장소에 쓰지 않는다. **목표 상태 표만** 기재.
- R-20: `gitnexus` CLI·MCP가 이 환경에 **없어** `gitnexus_impact`/`detect_changes` 실행 불가 → 아래 `git grep` 전수 대체 결과로 갈음한다.
- R-11/R-12: 서버 액션 시그니처(`previewUpsSettlement`)는 **입력 변경 없음**, 반환 타입만 확장. Ds-11(4·11B) 반영.
- R-14: 로컬 Supabase만. 운영 접속 없음.
- R-17: PR base `TeamB_Dev`, 직접 커밋 금지. 병합은 Jaison(Aiden 확정 후).

## DoD 체크리스트

- [ ] 1. 설계 의견 → Aiden 확정
- [ ] 2. 목표 1·3 화면 확인(R-10, 관리자 계정, 정산 확정 전·후 두 상태) — 결과 요약만 보고
- [ ] 3. 회귀(R-09): 실제 함수 호출로 환산 결과·환율 없음 처리·시스템 등록값 KRW 고정 단언 + 되돌리기 검증
- [ ] 4. 기존 정산 계산 결과 불변(같은 입력 전후 비교)
- [ ] 5. Ds-11·번역 키 갱신(R-12), 에러 로그 확인 無(R-10)
- [ ] 6. R-20 시도/대체 기재, R-21 `text`·`branch` A=0, task file 해시 실제값, `check-R17-DoD` ❌ 0건

## [설계 의견]

> 이 문서는 **목표 상태**만 기술합니다. 현행 접근 결과·계정·절차 서술은 저장소에 기재하지 않습니다(R-21 §2).

### 0. 요약 권장안

| # | 결정 | 근거 요약 |
|:-:|:--|:--|
| A | 시스템 등록값 열은 **KRW 고정**. `convertKrwToCurrency`(TASK-B-410 환산 헬퍼)와 그 호출 3곳·테스트 3건을 **삭제/갱신** | 목표 1. 환산은 이제 청구서 값 쪽에서만 서버가 수행 |
| B | 청구서 행별 원화는 **미리보기 응답에 행 단위 환산 라인을 추가**해 그대로 표시 | 목표 3·4. 현행 응답에는 항목 합계 원화만 있고 **행별 통화·적용환율·원화가 없음**(실측, §2) |
| C | 환율 없음: **미리보기 모드만** 부분 결과를 반환하고, 환율 없는 행의 원화 칸과 **합계·계층 금액도 `-(환율없음)`** 으로 통일 표기. **임시저장·정산확정은 현행처럼 `SettlementCurrencyError`로 실패** | 목표 5 + JSJung 확정(2026-12-03). 미리보기가 통째로 실패하면 행별 표기를 그릴 수 없음 |
| D | 출고확정일 헬퍼: **대체 순서 유지**(출고확정 이력 → 오더 등록일 → 오늘). 단 **최후 대체 날짜를 KST**로 정정하고, 이력 없음은 화면에 안내로 표시 | §5 판정 참조. 등록일 단계를 삭제하면 **UPS 47건 중 41건(확정 10건)**의 기준일이 바뀌어 목표 6과 충돌 |

### 1. 변경 파일 목록

| 구분 | 파일 | 변경 |
|:--|:--|:--|
| 서버(순수) | `src/lib/ups/actual-cost.ts` | 행별 환산 결과가 **null일 수 있는** 표시용 함수 추가(기존 `computeUpsActualCostKrw`는 그대로 — 저장·확정 경로 불변) |
| 서버(빌드) | `src/lib/ups/settlement/build.ts` | `resolveRate`가 `{rate, rateDate}` 반환(선택 컬럼 1개 추가, 쿼리 수 동일). 미리보기용 표시 라인·누락 통화 목록 생성 |
| 서버(타입) | `src/lib/ups/settlement/types.ts` | 미리보기 표시 타입 추가(`cost.lines`, `missingRates`, `rateBasisDate`). 저장·확정용 타입은 불변 |
| 서버(액션) | `src/app/actions/finance/ups-settlement.ts` | `mode==='preview'`만 표시 경로 사용, 누락 환율이면 `success:true` + `missingRates` 반환. draft/finalize는 현행 유지 |
| 서버(페이지) | `src/app/[locale]/(dashboard)/finance/order-settlement/[orderId]/page.tsx` | 확정 후 상태의 행별 원화를 **저장된 `applied_exchange_rates`로** 구성(신규 쿼리 없음, `getUpsActualCost`가 `*` 조회 중) |
| 클라이언트 | `src/components/finance/order-settlement/OrderSettlementDetail.tsx` | 시스템 등록값 KRW 고정, 통화→금액 입력 순서, 행별 원화·적용환율 열 추가, 안내 문구 |
| 클라이언트(타입) | `src/components/finance/order-settlement/types.ts` | `convertKrwToCurrency` **삭제**, 표시 타입 추가 |
| 번역 | `messages/ko.json`·`messages/en.json` | 키 4~5개 추가, `labelExchangeRate` 문구 일반화 |
| 문서 | `docs/02_Analysis/ds11/Ds_11_04_Finance_Settlement.md`·`Ds_11_11B_...` | 미리보기 표시 계약(행별 원화·누락 통화) 반영 |
| 회귀 | `docs/08_Self_Audit/Checklists/regression-items/TASK-B-418_*.md` | TC 등재 |

### 2. 행별 원화를 서버 산출값으로 가져오는 방법 — **현행 응답 실측**

실측(`src/lib/ups/settlement/build.ts`, `src/lib/ups/actual-cost.ts`):

| 필요한 값 | 현행 미리보기 응답 포함 여부 |
|:--|:--|
| 기본·유류·급증 **항목별 KRW 합계** | **있음** — `preview.cost.baseCostKrw`·`fuelCostKrw`·`surgeCostKrw` |
| 기타 부가운임 **항목별 KRW** | **부분** — `preview.charges[]`에 줄별 KRW 금액이 있으나 **계층별 중복**이고 통화·적용환율이 없음 |
| **행별 적용 환율** | **없음** — `preview.cost.exchangeRates`는 통화→환율 맵(행 매핑 없음) |
| **환율 기준일** | **있음** — `preview.releasedDate` |
| **환율 없음(부분 실패)** | **없음** — `resolveRate`가 throw → 미리보기 전체가 `currency_conversion_failed` |

→ **추가 필요**: `computeUpsActualCostKrw`가 이미 계산하는 `base/fuel/surge/otherCharges` 각 라인의 `exchangeRate`·`krw`를 미리보기 응답에 **`cost.lines`로 통과**시킨다. 새 계산식을 만들지 않고 **같은 함수 결과를 재사용**하므로 정산마감 산출과 규칙이 일치한다(목표 4). 항목별 `Math.round` 후 합산(현행 규칙 B)도 그대로다.

표시용 라인 형태(제안):

```ts
interface SettlementCostLine {
  key: 'base' | 'fuel' | 'surge' | 'other';
  lineNo?: number;              // other 전용
  name?: string;                // other 전용
  amount: number;               // 입력 원금액
  currency: string;             // 입력 통화
  rate: number | null;          // 서버 적용 환율(없으면 null)
  rateDate: string | null;      // 매칭된 환율 행 날짜(없으면 null)
  krw: number | null;           // 원화 환산(없으면 null → '—')
}
```

- `rateDate`는 `zen_exchange_rates`에서 **매칭된 행의 `rate_date`**다. 기준일(`releasedDate`)과 다를 수 있어(그 이전 최근 1건) 둘을 함께 보여 준다.
- KRW 입력 행은 `rate=1`, `rateDate=releasedDate`, `krw=amount`.

### 3. 환율 없음 처리 (목표 5)

- **미리보기**: 통화별 `resolveRateOrNull`로 계산해 `lines[].krw=null`, `missingRates=[통화…]`를 반환한다. 금액 합계(`totalCostKrw`)·계층 금액(`amounts`)은 **환산이 불가능하므로 null**로 두고 화면은 `—`와 안내를 표시한다.
- **임시저장·정산확정**: 현행 `computeSettlementCost`(throw) 경로 그대로 → `currency_conversion_failed`로 차단. fallback 환율 없음.

**표기 확정(JSJung 2026-12-03)**: 환율이 없는 행의 원화 칸은 `-(환율없음)`이다. 환율이 없어 계산할 수 없는 **합계·계층 금액도 같은 표기**로 통일한다. 번역 키 문구:

| 키 | ko | en | ja |
|:--|:--|:--|:--|
| `rateMissingValue` | `-(환율없음)` | `-(no rate)` | `-(為替レートなし)` |
| `rateMissingNotice` | `환율이 없어 원화로 표시할 수 없습니다. 환율 등록 후 다시 확인하세요. 저장·정산 확정은 차단됩니다.` | `No exchange rate is available, so KRW values cannot be shown. Register a rate and retry. Save and settlement are blocked.` | `為替レートがないため円換算(ウォン)表示ができません。レート登録後に再確認してください。保存・精算確定はブロックされます。` |
| `rateBasisFallbackNotice` | `출고확정 이력이 없어 등록일을 환율 기준일로 사용합니다.` | `No release-confirmation history; the order date is used as the rate basis date.` | `出庫確定履歴がないため、登録日をレート基準日として使用します。` |

- 로케일 정합: `ja.json`·`zh.json`도 존재하므로 **ko/en/ja/zh 4개 로케일에 동일 키를 추가**한다. `errors-key-sync` 테스트는 **`Errors` 네임스페이스 한정**이므로 본 화면 키는 대상이 아니며, 전역 `check:i18n`은 기존 ja 누락(DEF-B-156)으로 상시 FAIL이라 키 추가 후에도 판정 기준으로 쓰지 않는다(실측).
- 영향 테스트: `tests/integration/task-b381-ups-settlement-actions.test.ts`의 "환율 실패 — 알 수 없는 통화는 `currency_conversion_failed`" TC가 **미리보기**를 호출하고 있어, 미리보기는 성공+`missingRates`·**저장/확정은 실패**로 단언을 분리 갱신해야 한다(계산·차단 정책 자체는 불변).

### 4. 시스템 등록값 KRW 고정 범위 (목표 1)

`OrderSettlementDetail.tsx` 246~248행의 `convertKrwToCurrency` 3회 호출을 제거하고 `detail.system.*Krw`를 `formatKrw(...) + ' KRW'`로 표시한다.

| 대상 | 처리 |
|:--|:--|
| 기본·유류·급증 시스템 값 | KRW 고정(환산 없음). `convertKrwToCurrency` **삭제** |
| 기타 부가운임 시스템 값 | 이미 KRW 표시 → 유지 |
| 청구중량·치수 | 단위(kg/cm) 유지, KRW 무관 |
| 헤더 적용 환율 | **행별 표시로 이동**. `labelExchangeRate`(HKD→KRW 고정 문구)는 "적용 환율"로 일반화 + 기준일 키 추가 |
| 페이지 레벨 `resolveCurrencyRate`/`getExchangeRate` | **유지**(확정 후·미리보기 전 헤더의 기준일/환율 표시용, 서버 계산). 단, 시스템 값 환산에는 더 이상 쓰지 않음 |

- `git grep convertKrwToCurrency`: **src 2파일 4줄**(정의 1 + 호출 3). 테스트 직접 참조 0건(컴포넌트 TC 3건이 간접 검증).
- TASK-B-410 task file·회귀 문서는 **역사 기록이므로 수정하지 않는다**(대체 사실만 본 문서에 기재).

### 5. 출고확정일 기준일 판정 (C — 중요)

실측(로컬 DB, 2026-12-03):

| 측정 | 값 |
|:--|:--|
| UPS 오더 | **47건** |
| `RELEASED` 이력 있음 | **6건** |
| `RELEASED` 이력 없음 | **41건** (그중 **정산 확정 10건**, 미확정 31건) |
| 이력 없음 + `created_at` UTC 15시 이후(등록일 날짜가 KST와 하루 어긋나는 건) | **1건**(미확정) |
| `created_at` 자체가 없는 오더 | **0건** |

현행 헬퍼(`src/lib/orders/order-released-date.ts`): `RELEASED` 이력 → 없으면 `created_at` 날짜(UTC 슬라이스) → 없으면 오늘(UTC). 사용처 2곳(페이지·정산마감 `build.ts`), 테스트 mock 1곳.

**판정: 대체 순서(등록일 단계)를 유지하고, 최후 대체만 KST로 정정한다.** — **JSJung 수용(2026-12-03)** 으로 확정됨. Aiden 결정 요청 사항이 아니며, 설계 확정(R-01)만 요청한다.

- 등록일 단계를 삭제하고 "없으면 오늘(KST)"로 바꾸면, 이력 없는 **41건(확정 10건)**의 환산 기준일이 오늘로 이동한다. 미확정 31건은 앞으로의 정산 금액이, 확정 10건은 **되돌리기 후 재확정 시** 금액이 달라질 수 있어 **목표 6(계산 결과 불변)**과 충돌한다. 표시와 저장이 같은 헬퍼를 쓰므로 표시만 따로 두는 안(화면만 오늘)은 "표시=저장 기준 일치"를 깨뜨려 채택하지 않는다.
- 최후 대체(오늘)만 UTC→KST로 정정: `created_at`이 없는 오더가 **0건**이므로 **현재 산출값 변화 0건**. 결정 문구("없으면 오늘(KST)")를 문자 그대로 만족한다.
- 이력이 없어 등록일로 대체된 오더는 화면에 **"출고확정 이력 없음 — 등록일 기준" 안내**를 표시해 기준일의 성격을 명시한다(금액 불변).
- DEF-B-175(상태 순서 무관 변경)로 `RELEASED` 이력이 없는 오더도 같은 안내 대상이다. 별도 계산 분기를 만들지 않는다.
- 만약 JSJung이 "등록일 단계 삭제"를 원하면 **별도 결정**이 필요하다: 41건(확정 10건) 영향, 확정 10건은 되돌리기·재확정 없이는 값이 바뀌지 않지만 표시 기준일이 저장 당시와 달라지므로 **표시·저장 일치가 깨진다**. 시연 전에는 권장하지 않는다.

### 6. 영향받는 기존 테스트·번역 키 전수

| 파일 | 영향 |
|:--|:--|
| `tests/unit/components/order-settlement/order-settlement-detail.test.tsx` | 시스템 값 KRW 고정(3건 갱신) + 행별 원화/환율 없음/통화 우선 입력 TC 추가 |
| `tests/unit/ups/settlement-build.test.ts` | 미리보기 `cost.lines`·`rateDate`·`missingRates` 단언 추가 |
| `tests/integration/task-b381-ups-settlement-actions.test.ts` | 미리보기 환율 없음 성공(부분)·저장/확정 실패 분리 |
| `tests/unit/ups/actual-cost-compute.test.ts` | 기존 함수 불변 → 영향 없음(신규 표시 함수 TC 추가) |
| `tests/unit/ups/settlement-engine.test.ts`·`p7-agency-settlement.test.ts`·`task-b367-unmark-cost-settled.test.ts` | 계산·가드 불변 → 영향 없음(실행 확인만) |
| `tests/unit/i18n/errors-key-sync.test.ts` | 신규 키 추가 시 ko/en 동기 확인 |

번역 키(확정 반영): `colKrwValue`(원화 환산), `labelRateBasisDate`(환율 기준일), `rateMissingValue`·`rateMissingNotice`(환율 없음), `rateBasisFallbackNotice`(출고확정 이력 없음 — 등록일 기준). 기존 `labelExchangeRate` 문구 일반화. **ko/en/ja/zh 4개 로케일 동일 키** 추가(문구 표는 §3).
- `errors-key-sync`는 `Errors` 네임스페이스 한정이라 본 키는 대상 아님(실측). 전역 `check:i18n`은 기존 ja 누락(DEF-B-156)으로 상시 FAIL — 판정 기준으로 쓰지 않음.

### 7. 역할별 허용/거부 결과표 (변경 후 — 목표 상태)

| 역할 | 화면 진입 | 미리보기 | 임시저장 | 정산 확정 |
|:--|:--|:--|:--|:--|
| ZENITH_SUPER_ADMIN | 허용 | 허용 | 허용 | 허용 |
| ADMIN | 허용 | 허용 | 허용 | 허용 |
| MANAGER | 허용 | 허용 | 허용 | 허용 |
| SUB_ADMIN | 거부(대시보드) | 거부 | 거부 | 거부 |
| AGENCY / SHIPPER 계열 / CORPORATE / OPERATOR / CARRIER 등 | 거부 | 거부 | 거부 | 거부 |

- 권한 동작: **변경 없음, 상세 비공개**(R-21 §2).

### 8. 검증 계획 (R-09/R-10)

1. **단위**: `computeUpsActualCostKrw` 표시 라인(3통화·누락 null), `buildSettlementPreview` 라인 매핑, 컴포넌트 렌더(시스템 값 KRW 고정, 통화 선택 후 금액, 행별 `—`/환율 표시) — 실제 함수·렌더 호출로 단언.
2. **금액 불변**: 같은 입력으로 변경 전후 `preview.cost.totalCostKrw`·`amounts`·`charges`가 같음을 통합 테스트에서 단언(표시 라인은 추가 필드이므로 기존 필드 불변).
3. **되돌리기 검증**: ① `cost.lines`를 응답에서 빼면 행별 원화 TC가 실패, ② 시스템 값 KRW 고정을 환산으로 되돌리면 해당 TC 실패.
4. **R-10**: 관리자 계정으로 정산 **미확정**·**확정** 두 상태 확인(확정 전: 입력→행별 원화·환율·기준일 표시, 환율 없는 통화 `—`+안내. 확정 후: 저장값 기준 행별 원화·기준일 표시). 결과 요약만 보고, 원본 비공개.
5. **에러 로그**: 시작·종료 수치 동일(신규 0건) 확인.

### 9. 테스트 데이터 계획

- **환율**: 로컬 `zen_exchange_rates`에 HKD·USD 각 **2건 이상(서로 다른 `rate_date`)**이 필요하다. 현행 로컬은 각 1건(`2026-12-01`)뿐 → **로컬 전용 시드**(`scripts/seed-local.ts`, CI 미실행)로 **가상 값** 2건씩 추가하는 안을 제안한다(운영·실데이터 아님).
- **오더**: ① 확정 전 R-10용 — 로컬에서 UPS 오더를 등록·입고·출고확정까지 진행해 **`RELEASED` 이력을 DB에 등록**한 뒤 정산 전 상태로 둔다(JSJung 지시: 출고확정일은 있어야 하고 테스트 데이터는 DB에 등록). ② 확정 후 R-10용 — 기존 확정 오더(출고확정 이력 보유 6건 중) 재사용.
- **CI**: 통합 테스트는 자기완결 fixture(오더·이력·환율 행 생성/정리)로 검증하며 시드에 의존하지 않는다.

### 10. R-20 (GitNexus) — 시도와 대체

- `gitnexus` 바이너리·MCP 리소스 **부재**로 `gitnexus_impact`·`gitnexus_detect_changes()` 실행 불가(사유: 도구 미설치).
- 대체 전수 조사:
  - `git grep -n convertKrwToCurrency` → **7줄**(src 4, 문서·task file 3)
  - `git grep -n getOrderReleasedDate` → **31줄**(src 3, 테스트 1, 문서·이력 27)
  - `git grep -n "cost.totalCostKrw\|cost.exchangeRates\|cost.baseCostKrw\|cost.fuelCostKrw\|cost.surgeCostKrw"` → **5줄**
  - `git grep -n CURRENCY_OPTIONS` → **3줄**(단일 상수, 3통화 유지)

### 11. 위험·롤백

| 위험 | 완화 |
|:--|:--|
| 미리보기 성공 조건 변경으로 기존 소비자 오해 | 미리보기 응답에 `missingRates` 명시, 저장·확정은 불변. 통합 테스트로 분리 단언 |
| 확정 후 표시가 저장 당시와 달라짐 | 확정 후에는 **저장된 `applied_exchange_rates`**로 표시(신규 환율 조회 없음) |
| 기준일 변경으로 금액 변동 | 대체 순서 유지 + 최후 대체만 KST(영향 0건). 변경 시 41건 영향 문서화 |
| 표시 코드가 계산에 유입 | 표시 경로는 `mode==='preview'`로 한정, 저장·확정 함수 시그니처 불변 |

### 12. 일정

- 설계 의견 제출: **2026-12-03 21:2x KST**
- 구현·테스트: Aiden 확정 후 **3~4시간**(같은 PR에 코드·회귀·Ds-11·번역)

## [작업 결과]

### 산출물

| 항목 | 값 |
|:--|:--|
| 설계 문서(이 파일) | 커밋 `bb333317b` |
| 코드 변경 | **없음**(설계 단계) |
| R-21 | `r21 text` A=0 / B=0 |
| R-20 | `gitnexus` 미설치로 실행 불가 → `git grep` 전수 대체(§10) |

### 실측 요약 (상세는 본문 §2·§5)

- 미리보기 응답에 **항목 합계 원화는 있으나 행별 통화·적용환율·원화는 없음** → `cost.lines` 추가 필요.
- 환율 없음은 현행 미리보기 전체 실패(`currency_conversion_failed`) → 미리보기만 부분 결과(행별 `—`)로 바꾸고 저장·확정은 불변.
- 출고확정일 이력 없는 UPS 오더 **41/47건(확정 10건)** → 등록일 대체 유지가 목표 6과 정합. 최후 대체만 KST(영향 0건).

## [발견 이슈]

1. **R-20 도구 부재** — `gitnexus` CLI/MCP 미설치로 impact/detect_changes 실행 불가. `git grep` 전수로 대체했으며 필요 시 Aiden 환경에서 재확인 요청.
2. **미리보기 실패 정책 분기 필요** — 환율 누락 시 미리보기가 통째로 실패하는 현행 계약을 "미리보기=부분 성공, 저장·확정=실패"로 나눠야 목표 5(행별 `—`+안내)를 만족. 기존 통합 TC 1건 갱신 필요(§3·§6).
3. **C 결정과 목표 6의 충돌 가능성** — "등록일 단계 삭제"를 택하면 41건(확정 10건)의 기준일이 바뀐다. 등록일 단계 유지 + 최후 대체 KST로 제안(§5). JSJung 결정 확인 필요.

## [구현]

### 브랜치·순서 메모

- 설계 PR #1665(문서)와 **분리된 브랜치** `feature/teamb-task-b418-settlement-krw-display-impl`(origin/TeamB_Dev `a891937ce` 기준).
- 설계 PR이 아직 병합되지 않은 상태여서, 이 브랜치에 **설계 문서와 동일한 task file을 그대로 포함**하고 `[구현]` 섹션을 이어 쓴다. 설계 PR이 먼저 병합되면 본 파일의 설계 부분은 동일 내용이라 충돌하지 않는다(설계 커밋 `f6cbe9ee8` 기준 복사).
- 구현 착수: 2026-12-03 21:24 KST(설계 수정 완료 코멘트 직후).

### 구현 항목 (Issue/Jaison 지시)

| # | 파일 | 변경 |
|:-:|:--|:--|
| 1 | `src/lib/ups/actual-cost.ts` | `computeUpsActualCostDisplay` 추가(표시 전용, 환율 없으면 `krw=null`·`missingRates`). 기존 `computeUpsActualCostKrw`(계산·확정) **불변** |
| 2 | `src/lib/ups/settlement/build.ts` | `resolveRateRowOrNull`(rate·rate_date), `buildSettlementDisplay`(행별 라인·기준일·누락 통화). `computeSettlementCost`·`buildSettlementPreview` **불변** |
| 3 | `src/lib/ups/settlement/display.ts` (신규) | `buildSavedSettlementDisplay` — 확정 후 저장값(원금액·통화·`applied_exchange_rates`·가산율)으로만 표시 라인 구성 |
| 4 | `src/lib/ups/settlement/types.ts` | `SettlementCostDisplay(Line)`, `SettlementPreviewFull`, 미리보기 `display`·`missingRates`(환율 누락 시 `cost/amounts/charges` 생략) |
| 5 | `src/app/actions/finance/ups-settlement.ts` | 미리보기만 표시 경로 사용(누락 시 부분 성공+`logger.warn`), **임시저장·확정은 기존 strict 경로**(`currency_conversion_failed`) |
| 6 | `src/app/[locale]/(dashboard)/finance/order-settlement/[orderId]/page.tsx` | 출고확정 이력 유무(`releasedBasisFallback`), 확정 후 `savedDisplay` 구성(신규 쿼리 없음) |
| 7 | `src/components/finance/order-settlement/OrderSettlementDetail.tsx` | 시스템 등록값 **KRW 고정**, 통화→금액 순서, 4번째 열(원화 환산)·행별 적용환율/환율일, `-(환율없음)`(행·합계·계층), 이력 없음/환율 없음 안내, 확정 후 저장값 표시 |
| 8 | `src/components/finance/order-settlement/types.ts` | `convertKrwToCurrency` **삭제**(TASK-B-410 환산), 상세 데이터에 `releasedBasisFallback`·`savedDisplay` 추가 |
| 9 | `messages/{ko,en,ja,zh}.json` | `colKrwValue`·`labelRateBasisDate`·`rateMissingValue`·`rateMissingNotice`·`rateBasisFallbackNotice` 추가, `labelExchangeRate` 문구 일반화(4개 로케일 동일 키) |
| 10 | `scripts/seed-local.ts` | 로컬 R-10용 HKD·USD 환율 **서로 다른 기준일 2건씩**(가상 값) 추가 함수 — **추가만**, 기존 행 미변경 |
| 11 | `docs/02_Analysis/ds11/Ds_11_04_Finance_Settlement.md`·`Ds_11_11B_UPS_Agency_Actuals.md` | 미리보기 표시 계약(행별 환율·원화·누락)·확정 후 표시 헬퍼 반영(R-12) |
| 12 | `docs/08_Self_Audit/Checklists/regression-items/TASK-B-418_Issue1663_settlement-krw-display.md` (신규) | TC-418-01~17 등재(R-09) |
| 13 | 테스트 3파일 갱신 + 1파일 신규 | `task-b418-settlement-display.test.ts`(신규) · `settlement-build.test.ts`(표시 2건 추가) · `order-settlement-detail.test.tsx`(시스템 KRW 고정·행별 원화·순서·이력 없음) · `task-b381-ups-settlement-actions.test.ts`(미리보기 부분 성공/저장 차단 분리) |

### 설계 대비 변경(확정 반영)

- 환율 없음 표기 `-(환율없음)`을 **행·합계·계층 금액**에 동일 적용.
- 번역 키는 ko/en/ja/zh 4개 로케일에 동일 추가(문구표는 설계 §3).
- 출고확정일 헬퍼는 **최후 대체만 KST**로 정정(등록일 단계 유지, 영향 0건) — **코드 반영 완료**(`order-released-date.ts`).
- 확정 후 표시는 신규 환율 조회 없이 저장된 적용 환율로 구성.

### 검증 (R-09/R-10)

| 항목 | 결과 |
|:--|:--|
| 전체 회귀(`npm run test:regression`) | `2 failed | 334 passed | 1 skipped`(337 files) / **2544 passed**, 테스트 실패 0건. 파일 실패 2건은 기준 브랜치에서도 같은 현상인 `task-b360-*` beforeAll 타임아웃(로컬 지연). **CI(head `3cf2c58f0`) 8/8 pass가 최종 기준** |
| 신규 단위 테스트 | `task-b418-settlement-display.test.ts` 5/5 · `settlement-build.test.ts` 표시 2건 포함 10/10 |
| 컴포넌트 | `order-settlement-detail.test.tsx` 21/21(시스템 KRW 고정·행별 원화·순서·환율없음·이력 없음) |
| 통합(실DB) | `task-b381-ups-settlement-actions.test.ts` 14/14(미리보기 부분 성공·저장 차단 분리) |
| 금액 불변 | TC-418-03(strict vs 표시 동일)·TC-418-08(미리보기 `missingRates` 시 `amounts` 생략, 정상 시 값 동일) |
| 되돌리기 2종 | ① 시스템 KRW 고정을 환산으로 되돌림 → TC-418-10 **FAIL**, 원복 후 **PASS** ② 행별 원화를 `—`로 되돌림 → TC-418-13 **FAIL**, 원복 후 **PASS** |
| `tsc`(src) | 오류 0건 |
| R-10 | 관리자 계정, 확정 전·후 두 상태 — 시스템 값 KRW 4/4, 기준일 표시, 행별 `14,445 KRW (1,350 · 2026-12-01)`, 통화 우선 배치, 환율 없음 `-(환율없음)`+안내, 확정 후 저장값 행별 원화+이력 없음 안내, **에러 알림 0건** |
| `/admin/error-logs` | R-10 구간 신규 **0건**(전체 181→187은 오더 준비 단계의 `[NOTIF]` 6건) |
| `check:ds11` | OK(허용 목록 밖 신규 미반영 없음) |
| `check:lrtm` | ⚠ 신규 미등재 1건 — `tests/unit/finance/settled-confirmation.test.ts`(TASK-B-415 병합분, **이번 변경과 무관**). 본 Task 신규 파일은 등재 완료 |

### 테스트 데이터 (로컬 전용)

- 환율: HKD/USD 각각 `2026-11-01`·`2026-11-15` 가상 값 2건 추가(기존 `2026-12-01` 행 미변경). `scripts/seed-local.ts`에 동일 행을 넣고, DB에는 **추가만** 적용(리셋·`--fix` 없음).
- R-10 오더: ① 출고확정 이력 있음·미확정 — 로컬 오더를 출고확정→운송중→배송완료로 진행. ② 환율 없음 — 기준일 `2026-10-01`이 되도록 `RELEASED` 이력을 DB에 등록한 테스트 오더(가상). ③ 확정 후 — 기존 확정 오더(이력 없음 → 등록일 기준 안내 확인).

### 관측성

- 미리보기 환율 누락 시 `logger.warn`(orderId·누락 통화) 1곳 추가. 실패 반환 지점은 기존 `logger.error` 유지.

### 발견 이슈 (구현)

1. **R-20 도구 부재** — `gitnexus` 미설치(설계와 동일). `git grep` 전수로 대체.
2. **`check:lrtm` 기존 미등재 1건** — `tests/unit/finance/settled-confirmation.test.ts`는 TASK-B-415 병합분으로, 이번 PR에서 손대지 않았다(다른 Task 문서 오염 방지). 후속으로 해당 Task 문서에 등재 필요.
3. **미리보기 계약 변경** — 환율 누락 시 미리보기가 부분 성공으로 바뀌어 기존 통합 TC 1건을 2건으로 분리 갱신했다(저장·확정 차단 정책 불변).

## [구현 작업 결과]

| 항목 | 값 |
|:--|:--|
| 코드 커밋 | **`807e013bf`** — 20파일(코드 8·테스트 4·번역 4·Ds-11 2·시드 1·회귀 문서 1) |
| 구현 완료 시각 | 2026-12-03 22:1x KST |
| 전체 회귀 | `2 failed | 334 passed | 1 skipped`(337 files) / **2544 passed**, 테스트 실패 0건. 파일 실패 2건은 기준 브랜치에서도 같은 현상인 `task-b360-*` beforeAll 타임아웃(로컬 지연). **CI(head `3cf2c58f0`) 8/8 pass가 최종 기준** |
| `tsc`(src) | 오류 0건 |
| `check:ds11` | OK |
| `check:lrtm` | ⚠ 기존 미등재 1건(TASK-B-415 병합분, 변경 무관). 본 Task 파일 등재 완료 |
| R-10 | 4개 항목 모두 확인(아래 표), 신규 에러 알림 0건 |
| R-21 | branch **A=0 / B=0** |

### R-10 결과 요약 (관리자 계정, 3002 서버 = 구현 브랜치 빌드)

| 확인 | 결과 |
|:--|:--|
| 시스템 등록값 KRW 고정(확정 전) | **표시 확인** |
| 행별 원화·적용 환율·환율 기준일 | **표시 확인**(`14,445 KRW (1,350 · 2026-12-01)`) |
| 통화 선택 → 금액 입력 순서 | **확인** |
| 환율 없음 `-(환율없음)`+안내 | **확인**(기준일 `2026-10-01` 테스트 오더) |
| 확정 후 저장된 적용 환율 표시 | **확인** |
| 출고확정 이력 없음 안내 | **확인**(확정 후 오더) |

### 산출물 정리

- `scripts/seed-local.ts`에 HKD·USD 각 2건(서로 다른 기준일) 추가 함수를 넣었고, 로컬 DB에는 **동일 행을 추가만** 했다(기존 행·리셋 없음).
- R-10용 테스트 오더 2건(출고확정 이력 있음/환율 없음)은 로컬 DB에 등록했고, 종료 후에도 유지한다(삭제 금지 규칙).

## [보완] Jaison 검토 3건 반영 (2026-12-03 22:5x KST)

| # | 요청 | 처리 |
|:-:|:--|:--|
| 1 | 헤더 환율 분리(죽은 호출 제거) + 대체값 미표시 단언 + 되돌리기 | **완료** — `page.tsx`에서 `getExchangeRate`·`resolveCurrencyRate` 호출과 `exchangeRate(s)` 전달 제거(호출 0건), 타입에서도 제거. 신규 TC `환율이 없으면 대체 환율 숫자를 표시하지 않는다` 추가. **되돌리기**: 헤더에 `1,350` 대체값을 표시하도록 되돌리면 해당 TC **FAIL**(출력 인용), 원복 후 **PASS** |
| 2 | 통합 단언 보강(확정 차단·금액 불변) | **완료** — ① 환율 없음 시 `finalizeUpsSettlement`도 `currency_conversion_failed`·run/cost 0건 단언 추가 ② 환율 있는 같은 입력에서 `cost.totalCostKrw=1250`, `base=1070`·`fuel=100`·`surge=50`·`other=30`, `amounts[2]`·`charges[2]` 값 단언 유지(변경 전 기대값과 일치) |
| 3 | 확정 건 합계 가림 방지 | **완료** — 합계 가림 판정을 `preview.missingRates`로 한정. 확정 상태(미리보기 없음)는 저장된 `totalCostKrw`를 그대로 표시. 신규 TC `확정 상태에서는 저장된 합계를 그대로 표시한다`(저장 환율 맵 누락 상태). **되돌리기**: 판정을 `display.missingRates`로 되돌리면 해당 TC **FAIL**, 원복 **PASS** |

### 보완 검증

| 항목 | 결과 |
|:--|:--|
| 컴포넌트 | 23/23 통과(신규 2건 포함) |
| 통합(실DB) | 15/15 통과(확정 차단 1건 포함) |
| 전체 회귀 | (최종 수치는 아래 [정정]과 동일 — 2544 passed·0 failed tests, CI 8/8 pass) |
| `tsc`(src) | 0건 |
| R-21 | branch **A=0 / B=0** |

### 되돌리기 출력 인용 (요지)

- (1) 대체값 표시로 되돌림 → `FAIL ... 환율이 없으면 대체 환율 숫자를 표시하지 않는다` / 원복 → `23 passed`.
- (3) 합계 판정을 표시 누락 기준으로 되돌림 → `FAIL ... 확정 상태에서는 저장된 합계를 그대로 표시한다` / 원복 → `23 passed`.

### 설계 PR 병합 후 충돌 확인

- 설계 PR #1665 병합 후 `task file` 중복 여부는 병합 시점에 이 Issue로 확인해 알리겠다(현재 이 브랜치는 설계 문서와 같은 내용을 포함하고 `[구현]`·`[보완]` 섹션만 추가해 충돌 가능성 낮음).

## [정정] Aiden R-01 정정 1건 + 확인 요청 답변 (2026-12-03 23:2x KST)

### ① 반영(권장안 선택) — 출고확정일 최후 대체 KST

- `src/lib/orders/order-released-date.ts`: **최후 대체(이력·등록일 모두 없음) 1곳만** `toKstDateString(new Date())`로 변경. **이력 분기·등록일 분기는 그대로** 두어 저장된 정산마감 기준일과의 일치를 유지(IMP-222).
- 테스트 `tests/unit/orders/order-released-date-kst.test.ts` 3건: 최후 대체 KST / 이력 날짜 유지 / 등록일 유지.
- **되돌리기 검증**: 최후 대체를 UTC로 되돌림 → `FAIL … expected '2026-12-03' to be '2026-12-04'`(TC-418-20), 원복 → **3/3 PASS**.
- **금액 불변 재확인**: 정산 통합 테스트 15/15 PASS(같은 입력에서 `totalCostKrw=1250`·`amounts[2]`·`charges[2]` 값 단언 포함). 헬퍼 분기 변경은 최후 대체 1곳뿐이라 기존 오더 산출값에 영향 없음.

### 확인 요청 — 구 버전 확정 행 표시 (읽기 전용 조회)

- 로컬 DB 조회 결과: **확정 행 14건 중 저장된 환율 맵에 없는 비KRW 통화를 가진 행 0건**(헤더 통화 0건·부가항목 통화 0건). → 후속(IMP 제안)으로 두는 것으로 판단합니다.

### 비차단 권고 처리

| # | 항목 | 처리 |
|:-:|:--|:--|
| 1 | `buildSettlementDisplay` 50줄 한도 | **처리** — 표시 라인 생성부를 `buildDisplayLines` 헬퍼로 분리 |
| 2 | 회귀 문서 TC 번호와 테스트 이름 불일치 | **처리** — 테스트 이름을 `TC-418-06`·`TC-418-07`로 정합, 신규 TC-418-20~22 문서 등재 |
| 3 | 미리보기 통화별 환율 이중 조회 | **이번 PR 미처리** — IMP 제안 Issue 대상으로 남깁니다(계산 경로 영향 없음) |

### 수치 통일

- 전체 회귀(이 PR 최종): `2 failed | 334 passed | 1 skipped`(337 files) / **2544 passed**, 테스트 실패 0건. 파일 실패 2건은 기준 브랜치에서도 같은 현상인 `task-b360-*` beforeAll 타임아웃(로컬 지연). **CI(head `3cf2c58f0`) 8/8 pass가 최종 기준**.
