# TASK-B-421 — 오더 품목 원산지(alpha-3) 추가 · SHXK `invoice[].country_origin` 연결

| 항목 | 내용 |
|:--|:--|
| **Issue** | #1677 (고객 추가 요청) |
| **브랜치** | `feature/teamb-task-b421-item-country-origin` (base `origin/TeamB_Dev`) |
| **담당** | Dave (2026-12-04 21:49 Mike에서 변경) |
| **검증** | Jaison |
| **설계 확정** | JSJung (R-17 절차 예외 — Issue 본문 기록) |
| **우선순위** | p1 · 완료 목표 2026-12-04 |
| **착수** | 2026-12-04 21:50 KST |
| **설계 의견 작성** | 2026-12-04 22:05 KST |

## 요구사항 (본문 확정 + 추가 코멘트)

| # | 내용 | 출처 |
|:-:|:--|:--|
| 1 | 오더 등록 품목에 **원산지** 추가, **ISO 3166-1 alpha-3**(`KOR`) | 본문 |
| 2 | 화면 언어별 기본 선택: `ko`→KOR, `ja`→JPN, `zh`→CHN, `en`→USA | 본문 |
| 3 | **어떤 경로로도 NULL·빈 문자열 불가** | 본문 |
| 4 | 기존 품목은 `KOR`로 일괄 채움 | 본문 |
| 5 | SHXK `createorder`의 `invoice[].country_origin`에 연결(품목이 없을 때의 **기본 품목 포함**) | 본문 |
| 6 | 오더 상세 화면·Commercial Invoice PDF에도 표시 | 본문 |
| 7 | **3자리 코드 선택 컨트롤**: 목록 선택만(타이핑 불가), **빈 선택지 없음**, `KOR - 국가명`처럼 **코드 우선** 표시, 수정 화면은 저장값 선택, 테스트로 값 단언 | 19:53 추가 |

---

## [설계 의견] (2026-12-04 22:05 KST) — JSJung 확정 요청

### 0. 현재 상태 확인 (코드·DB 실측, `cd4696534`)

- `zen_order_items` 현행 컬럼: `sku_code, item_name, quantity, unit_price, currency, weight, volume, package_id, hs_code, item_packing_unit` — **원산지 컬럼 없음**(DB 실측).
- 오더 저장은 두 경로 모두 `zen_order_items`에 **명시 컬럼 INSERT**:
  - RPC `create_order_atomic` **v8**(`20261130090100_task_b399_create_order_atomic_v8.sql`) — `jsonb_to_recordset(v_pkg.items) AS y(sku_code, item_name, quantity, unit_price, currency, hs_code, item_packing_unit)` 후 컬럼 지정 INSERT.
  - 서버 액션 `updateOrder`(`src/app/actions/operations/orders.ts` 505~518행) → `orderRepo.insertItems()`.
- 대량 등록은 `bulk-orders.ts`에서 `orderItemSchema.parse()`를 거쳐 같은 경로를 탑니다.

### 1. 컬럼·제약·마이그레이션 + 배포 순서 안전성

**제안**
```sql
ALTER TABLE public.zen_order_items
  ADD COLUMN IF NOT EXISTS country_origin text NOT NULL DEFAULT 'KOR';

ALTER TABLE public.zen_order_items
  ADD CONSTRAINT zen_order_items_country_origin_alpha3
  CHECK (country_origin ~ '^[A-Z]{3}$');
```
- 한 번에 `NOT NULL + DEFAULT 'KOR'`을 붙이면 기존 행 백필과 신규 INSERT가 같은 문장으로 해결됩니다(테이블 재작성 없음, 소량 테이블이라 잠금 부담 미미).
- 별도 `UPDATE ... SET country_origin='KOR'`을 돌리지 않아도 되지만, **백필 결과 건수를 기록**하기 위해 적용 후 `SELECT count(*) WHERE country_origin='KOR'`를 검증 로그로 남깁니다.

**배포 순서 안전성 (핵심 — 2026-12-04 Jaison 정정 반영)**
| 단계 | 내용 | 결과 |
|:--|:--|:--|
| **A. DB 단계 (앱 배포 전)** | ① 컬럼 추가(`NOT NULL DEFAULT 'KOR'`) ② **RPC v9 배포** | 구버전 앱은 v8 시절 payload로 v9를 호출합니다(v9는 같은 이름으로 대체). `country_origin` 필드가 없는 호출은 NULL이 되므로 v9 INSERT에서 **`COALESCE(NULLIF(v_item.country_origin,''),'KOR')`** 로 처리 → `NOT NULL` 위반 없이 `KOR` 저장 |
| **B. 앱 배포** | 신버전 앱이 사용자가 고른 값을 전송 | v9가 값을 그대로 저장 |

- **정정 사유**: 종전 ①컬럼 → ②앱 → ③v9 순서에서는 ②와 ③ 사이의 신규 등록이 **v8에서 원산지 필드를 버려 `KOR`로 조용히 저장**됩니다. 컬럼과 v9를 **앱보다 먼저** 올려 그 구간을 없앱니다.
- 컬럼만 먼저 있고 v9가 아직 v8인 구간이 있어도, v8은 컬럼을 지정하지 않으므로 DB 기본값으로 성공합니다(단 이 구간은 앱 배포 전이므로 사용자가 값을 고를 수 없습니다).
- **DB 테스트로 두 경우를 단언**: (a) `country_origin` 없는 입력 → `KOR` 저장, (b) `country_origin='JPN'` 입력 → `JPN` 저장.

- **DB 기본값 `KOR` 유지 여부**: 배포 창구간에는 필수입니다. 배포 완료 후에도 **유지**를 제안합니다.
  - 장점: 경로 누락(대량·신규 RPC·수동 운영 입력) 시에도 빈 값이 생기지 않아 요구사항 3(NULL 금지)이 DB 레벨에서 보장됩니다.
  - 단점: 호출자가 값을 빠뜨려도 **조용히 KOR이 들어갑니다**. 이를 상쇄하기 위해 **앱·RPC는 항상 명시 전송**하고, 누락 감지용 테스트를 둡니다.
  - 대안(기본값 제거)은 모든 경로 배포가 끝난 뒤 별도 마이그레이션으로 가능하지만, 위 장점을 잃습니다. **JSJung 확정 필요.**

**기본값 제거 시점안(참고)**: ②③ 완료 + 1주 관찰 후 `ALTER COLUMN DROP DEFAULT`. 제거 전까지는 "명시 전송" 규칙을 코드 리뷰 체크 항목으로 둡니다.

### 2. alpha-3 목록·선택 UI·언어별 기본값 (요구사항 7 포함)

**목록 출처**
- `country-state-city`는 **alpha-2만 제공**합니다(코드 확인). 신규 의존성(`i18n-iso-countries` 등)은 Vendor Integrity·번들 비용이 발생하므로 **추가하지 않는 방향**을 제안합니다.
- 대신 **`src/lib/orders/country-origin.ts` 한 파일**에 ① `alpha3 ↔ alpha2` 정적 표 ② `COUNTRY_ORIGIN_CODES`(alpha-3 정렬 배열) ③ `defaultOriginForLocale(locale)` ④ `formatCountryOrigin(code, locale)` ⑤ `toAlpha2(code)`를 모읍니다. **alpha-3 목록·변환·표시를 한 곳에 두는 요구**(본문 범위 항목)를 이 파일이 담당합니다.
- 국가명은 `Intl.DisplayNames(locale, { type: 'region' })`에 **alpha-2**를 넣어 얻습니다(브라우저·Node 내장, 의존성 없음). 표시는 요구사항 7대로 **`KOR - 대한민국`**(코드 먼저).

**선택 컨트롤**
- 기존 **`ZenSelect`(네이티브 `<select>`)** 재사용을 제안합니다. 이미 품목의 `Currency`·`Packing Unit`이 같은 방식이라 화면 일관성이 있고, **빈 `<option value="">`를 넣지 않으면** "선택 안 함" 상태가 만들어지지 않습니다.
- 직접 타이핑은 불가(select) → 요구사항 7 충족. 목록은 alpha-3 오름차순(찾기 쉽게 코드 우선).
- 라벨: `Country of Origin *`(이 화면의 기존 라벨이 영문 하드코딩이므로 동일 방식). 옵션 텍스트만 로케일별 국가명.

**언어별 기본값 적용 위치**
- `defaultOriginForLocale(locale)`: `ko→KOR, ja→JPN, zh→CHN, en→USA`. **그 외 로케일은 `en`과 동일하게 `USA`** 제안(화면 기본 언어가 영문인 경우가 많음). → **JSJung 확정 필요.**
- 적용 지점: ① 품목 **초기값**(`OrderRegistrationForm`의 `defaultValues` 3곳: 최초 행·행 추가·패키지 추가) ② **"아이템 추가"** 클릭 시 새 행.
- **수정 화면은 저장값 유지**: `edit-defaults.ts`에서 `item.country_origin`을 그대로 싣고, **기본값으로 덮지 않습니다**. 저장값이 없는 구 데이터만 `KOR` 폴백.
- 서버 액션은 클라이언트 값을 신뢰하지 않고 `orderItemSchema`에서 alpha-3 형식·존재 여부를 재검증합니다.

### 3. 대량 등록 빈 칸 처리

- 엑셀 템플릿 `BULK_ITEM_HEADERS`에 **`country_origin` 열 추가**, 샘플 값 `KOR`.
- 빈 칸 처리 **두 안** 중 선택 요청:
  - **(A) 빈 칸 → `KOR`로 채움** (서버 기본값과 동일, 업로드 실패 최소화) — **권장**
  - (B) 빈 칸 → **행 오류**로 거부(명시성 우선, 기존 `currency`의 "조용히 대체하지 않음" 원칙과 일치)
- 어느 쪽이든 **빈 문자열·NULL 저장은 없습니다**(요구사항 3). 값이 있으면 alpha-3 형식 검사, 위반 시 **행 번호와 함께 오류**(기존 대량 등록 오류 표기 방식 재사용).
- `bulk-orders.ts`의 `orderItemSchema.parse()`에 값을 실어 보내므로 검증은 한 곳에서 끝납니다.

### 4. 영향도 분석(GitNexus)과 기존 테스트

**GitNexus 상태(정직 기록)**
- 이 세션에는 **GitNexus MCP 도구가 연결되어 있지 않고**, 이 워크트리는 `gitnexus status` 기준 **"Repository not indexed"** 입니다(CLI 1.6.12 확인). 따라서 `gitnexus_impact` 결과를 제시할 수 없고, **인덱스 최신성도 확인 불가**입니다.
- 대체: `grep` + 파일 직접 확인으로 영향 지점을 아래와 같이 전수 열거했습니다(R-20의 "재검증" 요구에 준해 실제 파일 기준). **구현 착수 시** JSJung이 인덱스를 최신화해 주면 그 결과로 다시 대조하겠습니다.

**영향 지점(실측)**
| 구분 | 파일 |
|:--|:--|
| DB | 신규 마이그레이션(컬럼·CHECK), `create_order_atomic` **v9**(v8 본문 복제 + `country_origin` 추가) |
| 타입 | `src/types/supabase.ts`(Row/Insert/Update) |
| 검증 | `src/lib/validation/order.ts`(item 스키마), `src/lib/shxk/validate-payload.ts`(전송 전 형식·길이) |
| 저장 | `src/app/actions/operations/orders.ts`(수정 저장), `src/lib/repositories/order.repository.ts`(insert·select) |
| 대량 | `src/lib/excel/bulk-order-template.ts`, `src/app/actions/operations/bulk-orders.ts` |
| 화면 | `OrderRegistrationForm.tsx`(행 초기값·추가·입력), `edit-defaults.ts`, `ups/UpsPackageItemsModal.tsx`, `orders/[orderId]/page.tsx` |
| 문서·PDF | `finance/invoice.ts`(select 목록), `components/documents/CommercialInvoicePDF.tsx` |
| 전송 | `src/lib/ups/label-mapping.ts`(`buildInvoiceFromItems` + **기본 품목 폴백**) |
| 시드·테스트 | `scripts/seed-local.ts`, 회귀 항목, 신규 단위/통합 테스트 |

**영향 받는 기존 테스트(수정 필요 예상)**
- `tests/unit/orders/task-b416-item-currency.test.ts` — 동일 스키마를 쓰므로 alpha-3 필드 기본값 추가 시 통과 확인 필요
- `tests/unit/orders/edit-defaults.test.ts` — 수정 화면 프리필 필드 추가
- `tests/unit/orders/iss1091-hscode-english-filter.test.tsx`류 폼 렌더 테스트 — 품목 행 DOM 변경
- `tests/integration/**` 오더 생성 계열 — RPC v9 반영
- 그 외 전수는 구현 후 `npm run test:regression`으로 확인하고 **최종 head 수치**를 보고합니다.

### 5. SHXK `country_origin` 형식 리스크

- 명세에는 **형식이 없고 길이만 문자열 50**입니다(본문). **alpha-3 수용 여부는 미확인**입니다.
- **제안**: 저장·표시·전송 모두 **alpha-3 그대로** 전송하고, `validateShxkPayload`에는 **길이·비어있음 검사만** 추가합니다(형식 강제는 보류 — 상대가 alpha-2를 기대할 경우 전송이 막히지 않도록).
- 실호출(JSJung 승인 후 1회)에서 거절되면 **전송 직전 한 곳에서 alpha-2로 변환**합니다: `buildInvoiceFromItems()` 안에서 `toAlpha2(item.country_origin)`. 저장·화면은 alpha-3 유지(요구사항 1·4 유지).
- 변환 스위치는 `label-mapping.ts`의 단일 상수로 두되, **값을 바꾸려면 재배포가 필요**합니다(런타임 설정이 아님).
- 기본 품목 폴백(품목 0건)에도 `country_origin: 'KOR'`을 넣습니다(요구사항 5).

### 6. 롤백

배포와 **반대 순서**로 되돌립니다.
1. **앱 롤백**(B): 직전 배포로 되돌립니다. 컬럼·v9가 남아 있어도 구버전 앱은 v9를 호출하며, v9의 `COALESCE`가 `KOR`로 저장하므로 실패하지 않습니다.
2. **RPC 롤백**(A-②): v9 → v8 본문 재적용(`CREATE OR REPLACE`, 시그니처 동일). v9가 남긴 데이터는 그대로 유효합니다.
3. **DB 롤백**(A-①, 최후):
```sql
ALTER TABLE public.zen_order_items DROP CONSTRAINT IF EXISTS zen_order_items_country_origin_alpha3;
ALTER TABLE public.zen_order_items DROP COLUMN IF EXISTS country_origin;
```
- 주의: 이 경우 입력된 원산지 값이 **모두 사라집니다**(요구사항 4의 백필 값 포함). 실행 전 스냅샷 필요.
- 마이그레이션 파일은 삭제하지 않고 그대로 두며, 롤백은 별도 SQL로 수행합니다(이력 보존).

### 7. 테스트 계획 (DoD 2 대응, 값 단언)

1. `country-origin` 유틸: alpha-3 목록에 **빈 값 없음**, alpha-2 변환 왕복, 4개 로케일 기본값, 미지원 로케일 폴백.
2. 스키마: `country_origin` 누락/빈 문자열/소문자/2자리/4자리 → **거부**, 정상 3자리 → 통과.
3. 화면(실제 컴포넌트 렌더): 선택지에 **빈 옵션 없음**, 로케일별 초기 선택값, 수정 화면은 **저장값 선택**.
4. DB: `zen_order_items` INSERT 시 빈 값 → **CHECK 위반**으로 실패, NULL → NOT NULL 위반.
4-1. **RPC v9 두 경우**: `country_origin` **없는** 입력(구버전 앱 payload) → `KOR` 저장, **있는** 입력(`JPN`) → `JPN` 저장 (COALESCE 경로 단언).
5. 저장 경로: 신규 등록·수정·대량 등록 각각 `country_origin` 저장 확인.
6. SHXK payload: `invoice[].country_origin` 값 단언 + **기본 품목 폴백**에도 포함.
7. 표시: 오더 상세·품목 모달·Commercial Invoice PDF에 코드 표시.
8. 회귀: `npm run test:regression`, `npm run build`, `check:lrtm`, `check:ds11`.

### 8. JSJung 확정 요청 (구현 착수 전)

1. **DB 기본값 `KOR` 유지** 여부(§1) — 유지 권장.
2. **미지원 로케일 기본값**: `USA`(권장) / `KOR`.
3. **대량 등록 빈 칸**: 채움(A, 권장) / 행 오류(B).
4. **국가명 언어**: 화면 언어 따름(권장) / 영문 고정.
5. alpha-3 **목록 범위**: ISO 전체 / 프로젝트 주요 국가만.
6. SHXK 실호출 승인 시점(§5) — 승인 전 미실행.

### 9. 미확인

- SHXK가 `country_origin` alpha-3를 수용하는지(명세에 형식 없음).
- GitNexus 영향도(도구 미연결·미인덱싱).
- 운영 DB의 기존 데이터 분포(로컬 기준으로만 확인).

## [발견 이슈]

_없음_

---

## [설계 확정] (JSJung, 2026-12-04 22:32 KST)

설계 의견 §8의 6개 질문에 대해 JSJung 확정을 받았습니다(R-17 절차 예외 — 이 Task는 JSJung이 설계 확정).

| # | 질문 | 확정 | 구현 반영 |
|:-:|:--|:--|:--|
| 1 | DB 기본값 `KOR` 유지 | **유지** | 컬럼 `DEFAULT 'KOR'` 영구 유지. 앱·RPC v9는 **항상 명시 전송**하고, 기본값은 안전망으로만 사용 |
| 2 | 미지원 로케일 기본값 | **권장안 승인 = `USA`** | `defaultOriginForLocale`: ko→KOR, ja→JPN, zh→CHN, en→USA, **그 외→USA** |
| 3 | 대량 등록 빈 칸 | **A** | 빈 칸 → `KOR`로 채움. 값이 있으면 alpha-3 형식 검사, 위반 시 행 번호와 함께 오류 |
| 4 | 국가명 언어 | **권고안 수용 = 화면 언어 따름** | 옵션 표시 `KOR - 대한민국`(코드 우선). 국가명은 `Intl.DisplayNames(locale)` |
| 5 | alpha-3 목록 범위 | **권고안 수용 = ISO 3166-1 전체** | alpha3↔alpha2 정적 표(전체 국가). 주요 국가로 축소하지 않음 |
| 6 | SHXK 실호출 시점 | **권고안 수용 = 승인 후** | 승인 전 미실행. 승인 후 `createorder` → 확인 → `removeorder` 삭제까지 1세트 수행·보고. 전송은 alpha-3, 거절 시 alpha-2 변환 스위치 사용 |

**해석 확인 요청(코멘트에 함께 기재)**: 5번은 "ISO 전체(249)"로 해석했습니다. 6번은 "실호출은 JSJung 승인 후 1세트"로 해석했습니다.

### 정정 반영 (Jaison 2026-12-04 22:59)

| # | 정정 | 반영 위치 |
|:-:|:--|:--|
| 1 | 배포 순서: **컬럼 + RPC v9를 앱보다 먼저**. v9는 값 없는 호출도 성공해야 하므로 `COALESCE(NULLIF(값,''),'KOR')` 처리, "원산지 없는 입력 → KOR / 있는 입력 → 그 값" 두 경우 DB 테스트 단언 | §1 배포 순서 표(전면 교체), §6 롤백 순서(앱 → v8 → 컬럼), §7 테스트 계획(DB 2경우) |
| 2 | "상수 하나로 재배포 없이 되돌릴 수 있게"는 코드 상수에 성립하지 않음 → **재배포 필요**로 서술 정정 | §5 |

- GitNexus 미실행은 그대로 기록하며, **PR 본문에도 `impact 미실행`과 대체 확인 방법(grep·파일 실측 14개 지점)** 을 적습니다.

### 구현 착수 조건
- **PR #1680(B-401) 병합 후** 최신 `origin/TeamB_Dev`로 rebase한 뒤 착수합니다(최종 head `8e5f8125e` CI 통과, Jaison 검토 대기 — 2026-12-04 22:59).
- 착수 시 `status:in-progress`로 전환하고, `db reset`이 필요하면 **실행 전에 먼저 고지**합니다.

---

## [작업 결과] (2026-12-05)

PR #1680 병합 확인(2026-12-04 23:48 KST) 후 `origin/TeamB_Dev`(`b52de7c9b`)로 rebase해 구현했습니다.

### 요구사항 대조
| # | 요구사항 | 구현 | 검증 |
|:-:|:--|:--|:--|
| 1 | 품목 원산지 alpha-3 | `zen_order_items.country_origin text NOT NULL DEFAULT 'KOR'` + `CHECK (^[A-Z]{3}$)` — `20261204235500_task_b421_item_country_origin.sql` | 실DB 메타 단언(TC-421-DB-01) |
| 2 | 언어별 기본 선택(ko→KOR·ja→JPN·zh→CHN·en→USA) | `defaultOriginForLocale()` + 폼 초기값·품목 추가·패키지 추가에 적용 | 단위(TC-421-2)·폼 렌더(TC-421-8) |
| 3 | NULL·빈 문자열 불가 | DB NOT NULL + zod `preprocess`(미전달·빈 값→KOR) + RPC `COALESCE(NULLIF(...),'KOR')` | DB 4경우(TC-421-DB-02~05), DB CHECK(TC-421-DB-06) |
| 4 | 기존 품목 KOR 백필 | 컬럼 `DEFAULT 'KOR'` 한 문장으로 백필(로컬 14행 전부 KOR 확인) | DB 조회 |
| 5 | SHXK `invoice[].country_origin` 연결(기본 품목 포함) | `buildInvoiceFromItems()`가 alpha-3 전송, 품목 0건 기본 품목에도 KOR | 단위(TC-421-7) |
| 6 | 오더 상세·Commercial Invoice PDF 표시 | 오더 상세 품목 표 `Origin` 열, 품목 모달 `원산지` 열, PDF `(Origin: KOR)` | 실제 컴포넌트 렌더 경로·타입 반영(화면 클릭 확인은 병합 후 JSJung) |
| 7 | 선택 컨트롤(타이핑 불가·빈 선택지 없음·코드 우선·수정 저장값 유지) | `ZenSelect` 방식 `<select>` 재사용, 빈 option 없음, `KOR - 대한민국`, 수정은 `edit-defaults`가 저장값 유지 | 폼 렌더(TC-421-8)·수정 유지(TC-421-6) |

### 변경 파일
- DB: `supabase/migrations/20261204235500_task_b421_item_country_origin.sql`(컬럼·제약 + **RPC v9**)
- 신규: `src/lib/orders/country-origin.ts`(alpha3↔alpha2 249건·기본값·표시·변환)
- 검증·저장: `validation/order.ts`, `orders.ts`, `order.repository.ts`, `finance/invoice.ts`, `bulk-orders.ts`, `bulk-order-template.ts`
- 전송: `ups/label-mapping.ts`(전송 형식 스위치), `shxk/validate-payload.ts`(값 있을 때만 형식 검사)
- 화면: `OrderRegistrationForm.tsx`, `edit-defaults.ts`, `orders/[orderId]/page.tsx`, `ups/UpsPackageItemsModal.tsx`, `documents/CommercialInvoicePDF.tsx`
- 문서·시드: Ds-11(`Ds_11_03`), `scripts/seed-local.ts`, `src/types/supabase.ts`

### 검증 결과
| 항목 | 결과 |
|:--|:--|
| `npm run build` | **성공** |
| 전체 회귀 `npm run test:regression` | **`npx vitest run --hookTimeout=60000` → **346/346 파일 PASS · 2659 테스트 PASS**(1 expected fail · 16 skipped, 1,263초). 기본 훅 제한 실행은 아래 특이사항 1건만 초과** |
| 신규 테스트 | 단위 4파일 · 실DB 1파일 — 위 TC 목록 |
| `npm run check:lrtm` | 유령 경로 0건 · E2E 표기 누락 0건 · 허용 목록 밖 신규 미등재 0건 |
| `npm run check:ds11` | 허용 목록 밖 신규 미반영 0건 |
| 로컬 DB | `db reset` **미실행** — `supabase migration up --local`로 신규 마이그레이션만 적용 |

### 기존 테스트 보정(원인·범위)
- `validateShxkPayload`가 `country_origin`을 **필수**로 요구하도록 넣었던 것을 **값이 있을 때만** 검사하도록 완화했습니다. SHXK 명세에 필수·형식 규정이 없고, 전송 payload는 `buildInvoiceFromItems()`가 항상 값을 채우기 때문입니다(수정 전 회귀에서 라벨·전송 테스트 다수가 실패).
- 폼을 렌더하는 기존 테스트 11개 파일의 `next-intl` 목에 `useLocale`을 추가했습니다(폼이 화면 언어를 읽게 됨).
- `ups-labels-mapping.test.ts`의 기본 품목 기대값 3곳에 `country_origin: 'KOR'`을 반영했습니다.
- 위 3건 외 기존 테스트의 단언·검증 범위는 변경하지 않았습니다.

### 특이사항
- `tests/integration/task-b360-billing-statements.test.ts`는 로컬 누적 데이터 때문에 `beforeAll`이 기본 10초 훅 제한을 넘깁니다(FK 잔여물 정리 SQL 오류 동반). **`--hookTimeout=60000`에서는 28/28 통과**했으며, 코드 변경과 무관한 로컬 환경 문제입니다. CI는 매 실행 `supabase db reset` 후 실행됩니다.
- GitNexus는 이 세션에 MCP 미연결·워크트리 미인덱싱으로 **impact 미실행**이며, grep·파일 실측으로 영향 지점을 확인했습니다(PR 본문 기재).

**커밋**: `c93828f29` (코드·마이그레이션·테스트·Ds-11·회귀항목) · `1d36ed38e` (실호출 결과 반영: 전송 alpha-2) — task file은 후속 커밋.

### SHXK 실호출 결과 (JSJung 승인, 2026-12-05)
| 회차 | 전송값 | 결과 |
|:--:|:--|:--|
| 1 | alpha-3 `KOR` | **거절** — "Invalid or missing product origin country code for product number 1" (HTTP 200, success 0) |
| 2 | alpha-2 `KR` | **성공** — createorder success 1 → **removeorder success 1**(삭제 완료) |

- 결론: SHXK는 `invoice[].country_origin`에 **alpha-2**를 요구합니다. **저장·화면·PDF는 alpha-3 유지**, 전송만 alpha-2로 변환하도록 `SHXK_COUNTRY_ORIGIN_FORMAT='alpha2'`로 확정했습니다(코드 상수 — 변경 시 재배포).
- 요청·응답 원문, 계정, 오더 식별자는 저장소에 기록하지 않았습니다(콘솔 출력도 마스킹). 실호출용 스크립트는 `scratch/`(gitignore)에만 두었고 커밋하지 않았습니다.
- 2회차 오더는 **removeorder로 삭제 완료**했습니다.

---

## [설계 확정] 후속 — 원산지 alpha-2 통일 (JSJung, 2026-12-05 02:40 KST)

Jaison 코멘트(17:28Z)로 **원 요구사항의 「3자리 코드」를 alpha-2로 대체**합니다. (#1683 병합 `0c2c2dc57` 후속)

| 대상 | 값 |
|:--|:--|
| 화면 선택·표시(등록·수정·상세·모달·PDF) | alpha-2, `KR - 국가명`, 빈 선택지 없음 |
| 언어별 기본값 | ko→`KR` · ja→`JP` · zh→`CN` · en 및 그 외→`US` |
| DB | `NOT NULL DEFAULT 'KR'`, CHECK 2자리, 기존 값 전 목록 변환 |
| 대량 등록 | 템플릿 `KR`, 빈 칸 `KR` |
| SHXK 전송 | 저장값 그대로(alpha-2) |

**구현 조건 준수**
- 새 마이그레이션 `20261205010000_task_b421_country_origin_alpha2.sql`(B-422 `20261205000100` 뒤), 병합된 파일은 수정하지 않음.
- 순서: 기존 CHECK 제거 → **목록 전체(249건) alpha-3→alpha-2 변환** → DEFAULT·CHECK 교체 → RPC v10. 멱등·롤백 SQL 포함.
- RPC는 **병합 시점 앱(3자리 전송)의 호출도 성공**하도록 3자리를 변환(직접 INSERT 경로는 보호 대상 아님 → DB·앱 동일 배포).
- 새 테이블·백업 테이블 없음(권한 차단 대상 없음).
- 쓰지 않는 변환 코드·상수(`SHXK_COUNTRY_ORIGIN_FORMAT`, `toShxkCountryOrigin`, alpha3↔alpha2 표) 정리, 전송 검증은 2자리만.
- **로컬 DB에 영구 적용 금지**(Jaison 2026-12-05): `BEGIN → 마이그레이션 → 확인 → ROLLBACK`으로만 검증.

## [작업 결과] 후속 — alpha-2 통일 (2026-12-05 03:10 KST)

| 구분 | 내용 |
|:--|:--|
| DB | 신규 마이그레이션(532줄): CHECK 제거 → 249건 대응표 변환 → `DEFAULT 'KR'`·`CHECK (^[A-Z]{2}$)` → **RPC v10**(3자리 입력 변환, 없으면 KR). 롤백 SQL 주석 포함 |
| 앱 | `country-origin.ts` alpha-2 재작성(249코드·기본값·표시), zod 기본 `KR`·2자리 검증, 폼·수정·대량·시드·표시(`KR`) 반영 |
| 정리 | `SHXK_COUNTRY_ORIGIN_FORMAT`·`toShxkCountryOrigin`·alpha3↔alpha2 변환표 제거. SHXK 전송은 저장값 그대로, `validateShxkPayload`는 2자리만 허용 |
| 문서 | Ds-11(v10·alpha-2·배포 결합 주의), 회귀 항목(alpha-2 TC 13건) 갱신 |

### 검증
| 항목 | 결과 |
|:--|:--|
| 마이그레이션 변환(트랜잭션) | 로컬 14행 `KOR` → `KR`, **3자리 잔존 0건**, 기본값 `KR`, 3자리 직접 UPDATE/INSERT는 CHECK 거부 |
| RPC v10(트랜잭션) | `JPN`→`JP`, `KR`→`KR`, 미전달→`KR` |
| DB 테스트 | `tests/integration/task-b421-country-origin-db.test.ts` **5/5 PASS**(BEGIN→마이그레이션→단언→ROLLBACK, 영구 적용 없음) |
| 단위 테스트 | **292파일 · 2305테스트 PASS**(`npx vitest run tests/unit`) |
| `npm run build` | **성공** |
| 로컬 전체 회귀 | **실행하지 않음** — 로컬 DB가 alpha-3(공용)이라 alpha-2를 저장하는 실DB 통합 테스트가 CHECK에 걸립니다(설계상 의도, 영구 적용 금지 지시). **CI(fresh DB) 결과로 확인** |
| CI | PR 생성 후 최종 head 결과로 보고 |

**커밋**: `653c92edd` (마이그레이션·앱·정리·테스트·문서) — task file은 후속 커밋.
