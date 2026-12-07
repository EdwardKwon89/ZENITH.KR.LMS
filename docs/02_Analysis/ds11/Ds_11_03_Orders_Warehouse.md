## 3. 오더 관리 (Order Management)
물류 오더(House Order) 및 집행 오더(Master Order)의 생명주기를 관리합니다.
- **Path**: `src/app/actions/orders.ts`

### createOrder(payload)
- **설명**: 신규 하우스 오더 등록 (Header + Packages + Items 동시 처리)
- **Input**: `OrderRegistrationInput` (Zod Schema 검증)
- **Output**: `Promise<Order>`
- **저장 경로**: `create_order_atomic` **v10** (`20261205010000_task_b421_country_origin_alpha2.sql`, TASK-B-421 후속; v9 전문 재정의·시그니처 불변) — v9는 `20261204235500_task_b421_item_country_origin.sql`, v8은 `20261130090100_task_b399_create_order_atomic_v8.sql`(TASK-B-399 PR1). 실행 권한은 TASK-B-403(#1579)에서 `authenticated`·`service_role`로 정렬
- **주요 Input 필드 — 수하인(Consignee)**: `buildCreateOrderPayload()`가 SHXK createorder `consignee.*`로 매핑하는 필드. 제약은 SHXK 명세(`docs/80_RawData/Phase8_UPS_API_리서치_결과.md` 130~147행) 기준이며, 앱이 명세보다 엄격한 필드는 별도 표기한다.

  | 필드 | 타입 | 필수 | 제약 | SHXK 매핑 | 비고 |
  | :--- | :--- | :-- | :--- | :--- | :--- |
  | `recipient_name` | string | Y | 1~200자 | `consignee.consignee_name` | 수취인 성명. 기본값(폴백) 없음 — 빈 값은 `validateShxkPayload()`가 차단 (TASK-B-346 PR①). 200자 초과는 폼(zod)·사전검증이 차단 (PR③) |
  | `recipient_company` | string | N | 최대 200자 | `consignee.consignee_company` | 수취인 회사명. 빈 값·공백만이면 payload에서 미전송 (TASK-B-346 PR②·PR③) |
  | `recipient_phone` | string | Y | 숫자 15자리 이하 | `consignee.consignee_telephone` | 앱 한도(15)가 SHXK 명세(100)보다 엄격 — UPS E.164 기준 |
  | `recipient_email` | string | N | 이메일 형식, 최대 100자 | `consignee.consignee_email` | 100자 초과는 폼(zod)·사전검증이 차단 (PR③) |
  | `recipient_pccc` | string | N | 최대 50자 | `consignee.consignee_tariff` | 50자 초과는 폼(zod)·사전검증이 차단 (PR③) |
  | `recipient_country_code` | string | N | 최대 2자 (ISO 3166-1 alpha-2) | `consignee.consignee_countrycode` | 2자 초과는 사전검증이 차단 (PR③) |
  | `recipient_state_province` | string | N | 최대 300자 | `consignee.consignee_province` | 300자 초과는 폼(zod)·사전검증이 차단 (PR③) |
  | `recipient_city` | string | N | 최대 300자 | `consignee.consignee_city` | 300자 초과는 폼(zod)·사전검증이 차단 (PR③) |
  | `recipient_address` / `recipient_address_local` | string | N | 전송 street 기준 최대 105자 | `consignee.consignee_street` | 도로명 추출 + 상세주소 결합. 앱 한도(105)가 SHXK 명세(300)보다 엄격 — UPS AddressLine 기준 |
  | `recipient_zipcode` | string | N | 최대 100자 | `consignee.consignee_postcode` | 100자 초과는 폼(zod)·사전검증이 차단 (PR③) |

- **SHXK 명세상 미전송 수하인 필드 (TASK-B-346 PR③ 감사)**: `consignee_district`(300)·`consignee_doorplate`(300)·`consignee_areacode`(10)·`consignee_mobile`(100)·`consignee_fax`(100)·`consignee_certificatetype`·`consignee_certificatecode`(50)·`consignee_credentials_period`(50) 8개는 현재 입력 UI·payload 매핑이 없다. 신규 DB 컬럼·UI가 필요할 수 있는 항목으로, 구현 전 결정 요청 대상 — `scratch/post_launch_improvements.md` IMP-191 참조.

- **주요 Input 필드 — 발송인(Shipper)**: `buildCreateOrderPayload()`가 SHXK createorder `shipper.*`로 매핑하는 필드. `shipper_company`는 TASK-B-345에서 한 번 제거됐으나, 실제 SHXK 서버가 `FXUPS` 경로에서 필수 검증한다는 실측(DEF-B-054)에 따라 TASK-B-397(#1552)로 전 경로 재전송했다. TASK-B-399(#1566) [설계 확정]에 따라 PR2에서 입력 방식(모드)별 출처를 아래 표로 정의하고 발송인 회사명 환경변수 주입 경로를 제거했다. 200자 상한은 수취인 기준 유추 **추정값**이다.

  | 필드 | 타입 | 필수 | SHXK 매핑 | 값 출처·비고 |
  | :--- | :--- | :-- | :--- | :--- |
  | `shipper_name` | string | Y | `shipper.shipper_name` | 화면 화주명(`zen_orders.shipper_name`) → `shipper_org.name` → 기본값 폴백 (TASK-B-341) |
  | `shipper_company` | string | Y(실서버) | `shipper.shipper_company` | `auto`(내 정보 사용) = 화주명 결정값(`shipper_name` → `shipper_org.name` → 기본값), `manual`(수기 입력) = 앞뒤 공백을 제거한 입력 원문. 저장은 `zen_orders.shipper_company`(공백만이면 NULL), 전송 직전에만 쉼표 제거(`sanitizeComma`). 발송인 회사명 환경변수 주입 경로는 PR2에서 제거했다(TASK-B-397 경로 폐기). 실제 값은 R-21에 따라 문서에 기재하지 않는다 |
  | `shipper_company_mode` | `'auto' \| 'manual'` | N(기본 `auto`) | — | 일시적 Zod 필드로만 존재하며 DB에 저장하지 않는다. 대량 등록은 생략 시 `auto`. 수정 저장 시 모드 미전달이면 `shipper_company` 키를 `headerData`에서 제외해 기존 값을 보존한다(UI·Zod는 PR2에서 구현) |
  | `shipper_country_code` / `shipper_state_province` / `shipper_city` / `shipper_zipcode` / `shipper_contact_phone` | string | N | `shipper.shipper_countrycode` / `shipper_province` / `shipper_city` / `shipper_postcode` / `shipper_telephone` | 오더 값 우선, 없으면 발송인 기본값. 전화번호는 숫자만 추출 |

  - 적용 경로: `placeShxkOrder()`(실제 `createorder`)·`previewShxkPayload()`(CREATEORDER 미리보기) 모두 동일 계약(`src/app/actions/operations/ups-labels.ts`).
  - 200자 출처(수취인 기준 유추 **추정**)는 실호출 근거가 확인되면 갱신한다. 발송인 회사명 환경변수 제거(사용·warn·정의·테스트·본 명세 서술 포함)는 **PR2에서 완료**했다. 사전검증(`validateShxkPayload`)은 **구조 방어(공백·길이)만** 담당하며, **구조 방어(공백·길이) 이관**도 PR2에서 처리했다(수기 누락 차단은 모드를 아는 ① 클라이언트 Zod·② 서버 액션 담당). 실제 회사명은 코드·문서·로그에 기재하지 않는다(R-21).

- **주요 Input 필드 — 품목(Invoice)**: `buildInvoiceFromItems()`(`src/lib/ups/label-mapping.ts`)가 SHXK createorder `invoice[]`로 매핑한다. TASK-B-416(#1652)에서 **품목 단가 화폐 `invoice_currencycode`** 를 추가했다(JSJung 2026-12-03 최종 결정: 허용 USD·EUR·JPY, 기본 USD).

  | 필드 | 타입 | 필수 | SHXK 매핑 | 비고 |
  | :--- | :--- | :-- | :--- | :--- |
  | `item_name` | string | Y | `invoice[].invoice_enname` | 영문 품명. 폼(zod)에서 영문·기호만 허용 |
  | `quantity` | number | Y | `invoice[].invoice_quantity` | 문자열로 변환해 전송 |
  | `unit_price` | number | Y | `invoice[].invoice_unitcharge` | 소수 2자리 |
  | `currency` | `'USD' \| 'EUR' \| 'JPY'` | N (기본 `USD`) | `invoice[].invoice_currencycode` | 허용 목록 정본은 `src/lib/orders/item-currency.ts`. 빈 값은 `USD`. 허용 밖 값(RMB·CNY·KRW 등)은 등록·수정 화면 선택지에 없고, zod(`orderItemSchema`)·대량 등록(엑셀 행 오류)·전송 직전(`validateShxkPayload`)이 **명확한 오류로 차단**한다(조용히 USD 대체 금지) |
  | `hs_code` | string | Y (UPS) | `invoice[].hs_code` | 최대 30자 |
  | `item_packing_unit` | string | N | `invoice[].unit_code` | 선언단위 그대로 전송, 목록 밖·빈 값은 `PCE` (TASK-B-337) |
  | `country_origin` | string (alpha-2) | N (기본 `KR`) | `invoice[].country_origin` | **TASK-B-421 후속(#1677, 2026-12-05)**: ISO 3166-1 **alpha-2**. 허용 목록 정본은 `src/lib/orders/country-origin.ts`. 화면·저장·SHXK 전송이 모두 2자리로 통일되어 **변환 코드가 없다**. 서버 zod·DB CHECK(`^[A-Z]{2}$`)가 형식을 강제하고, 화면은 빈 선택지가 없는 선택 컨트롤이다. 품목이 없을 때의 기본 품목에도 `KR`을 넣는다 |

  - 저장 컬럼: `zen_order_items.currency`(기본 `USD`). 저장값과 전송 코드는 1:1로 맞춘다.
  - 금액 표시: 상세·품목 모달·합계는 통화별 합계를 유지한다(`ItemsTotalSummary.formatCurrencyAmount`). `JPY`는 표준 소수 0자리 서식으로 표시되고, SHXK `invoice_unitcharge` 전송 형식(소수 2자리)은 변경하지 않는다.
  - 마이그레이션: `20261204235500_task_b421_item_country_origin.sql`(alpha-3 도입) → **`20261205010000_task_b421_country_origin_alpha2.sql`**(alpha-2 통일: 기존 CHECK 제거 → **목록 전체 alpha-3→alpha-2 변환** → `DEFAULT 'KR'`·CHECK(`^[A-Z]{2}$`) → RPC v10). RPC는 3자리 입력(병합 시점 앱)을 대응표로 변환해 저장하지만, `updateOrder`의 **직접 INSERT 경로는 보호되지 않으므로 DB와 앱을 같은 배포에 묶는다**. 그 외 값 제약(화폐)은 애플리케이션 계층에서 강제.

- **DB 컬럼**: `zen_orders.recipient_company` (text, nullable) — 마이그레이션 `20261113090000_task_b346_recipient_company.sql`로 추가. `create_order_atomic` v7이 `p_payload->>'recipient_company'`를 저장.
- **신규 DB 컬럼**: `zen_orders.shipper_company` (text, nullable) — 마이그레이션 `20261130090000_task_b399_shipper_company.sql`로 추가(백필·DEFAULT 없음, 값 유무로 모드 추론). `create_order_atomic` v8이 `NULLIF(BTRIM(p_payload->>'shipper_company', E' \t\n\r\u00A0\u3000'), '')`를 저장한다 — 앞뒤 ASCII 공백·탭·개행·NBSP·전각 공백을 제거하고 비면 NULL.
- **레거시 참고**: `zen_orders.recipient_contact` 컬럼은 조회 전용 레거시로, 본 명세의 수하인 입력/전송 경로에서는 사용하지 않는다.

### getOrders(filters)
- **설명**: 필터 조건에 따른 오더 리스트 조회 (Pagination 지원)
- **Input**: `{ status?, query?, page?, pageSize? }`

### getOrderDetails(orderId)
- **설명**: 특정 오더의 상세 정보 및 패킹/아이템 리스트 조회

### updateOrder(orderId, payload)
- **Path**: `src/app/actions/operations/orders.ts:241` (`src/app/actions/orders.ts`는 re-export 한 줄)
- **설명**: 기존 오더를 수정하고 인벤토리를 재조정합니다. **TASK-B-367(#1377)부터 오더정산 완료(`cost_settlement_status='SETTLED'`) 오더는 중량·치수(패키지별 `length`·`width`·`height`·`gross_weight`, 패키지 수) 수정이 `cost_settled_locked`로 차단됩니다.** 비중량 필드(화주·수하인·배송정보 등)만 수정하면 통과합니다.
- **가드 위치·근거**: `getOrderEditScope`가 상태를 제한하지만 DELIVERED에서 도달 가능한 `RETURNED`/`CLAIMED`/`HELD`/`REGISTERED`/`SCHEDULED`/`WAREHOUSED(UPS)`는 `editable=true`이므로 상태 가드만으로는 SETTLED 오더의 화물 수정이 가능합니다. `src/lib/orders/settled-cargo-guard.ts`의 `assertSettledCargoEditAllowed`를 오더 조회 직후·모든 쓰기 전에 호출(1~3줄)해 차단합니다(상태 전이표 전수 결과는 TASK-B-367 task file §1-2 참조).
- **권한**: `validateUserAction()` (로그인 세션). 기존 서버 가드(`getOrderEditScope`, UPS 활성 라벨, 실측 낙관적 동시성)는 그대로 유지됩니다.
- **오류**: 상태 부적합(`order_edit_status_invalid`), **정산 완료 오더의 화물 수정(`cost_settled_locked`, `src/lib/orders/settled-cargo-guard.ts:29`)**, UPS 활성 라벨 존재, 실측값 stale(`measurements_stale`) 등 기존 오류 유지.

### updateOrderStatus(orderId, newStatus)
- **설명**: 상태 머신(Status Machine) 규칙에 따른 오더 상태 변경
- **Validation**: `canChangeStatus` 로직 통과 필수

### createMasterOrder(payload) / dissolveMasterOrder(masterId)
- **설명**: 여러 하우스 오더를 하나의 마스터 오더로 묶거나(Binding) 해제(Dissolve)

### getMasterOrders() / getMasterOrderWithHouses(masterId)
- **설명**: 마스터 오더 목록 및 포함된 하우스 오더 상세 조회

---

