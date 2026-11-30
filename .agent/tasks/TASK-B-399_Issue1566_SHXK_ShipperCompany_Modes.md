# TASK-B-399 (Issue #1566) — UPS 오더 발송인 입력 방식별 `shipper_company` 처리 [설계 의견]

| 항목 | 내용 |
|:--|:--|
| **Issue / Task** | [#1566](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1566) / `TASK-B-399` |
| **Worker / 검증** | Baker(조사·설계 의견) / Jaison(검증) / Aiden(`[설계 확정]` 승인) |
| **우선순위 / 단계** | p1 / **PR1 구현·검증 완료 — 재검토 반영**(PR2·PR3 후속) |
| **상태** | ✅ **[설계 확정] 완료** — 2026-11-27 13:46 KST Aiden(Edward 지시). IS #1566 `status:in-progress` → PR1 구현 완료 후 `status:review` 전환(아래 `[작업 결과 — PR1]`) |
| **PR1 범위·브랜치** | DB·RPC·타입·Ds-11만 / `feature/teamb-task-b399-pr1-shipper-company-db-rpc` (base `origin/TeamB_Dev` `b9e0254f1`) |
| **채번 근거** | `git fetch origin` 후 원격 브랜치 `git ls-remote --heads origin \| grep -i task-b399` = 0건, Issue 제목 조회 = #1566 본건 1건. `./scripts/next-task-number.sh B`는 자기 Issue 제목까지 세어 `TASK-B-400`을 반환(#1564 스크립트 결함) → **B-399 확정**. 착수 워크트리는 전용(`git rev-parse --show-toplevel` 확인). |
| **설계 단계 브랜치(구, 참고)** | `feature/teamb-task-b399-iss1566-shipper-company-modes` (base `origin/TeamB_Dev`) — PR1 구현은 위 PR1 브랜치에서 수행 |
| **검토 반영** | Jaison 보완 1~6 + 정정, Aiden R-01 필수 1~3·권고 4~9, Jaison 13:22·13:39, JSJung ⓐ, Aiden 재검토 보완 1·2 반영(head `474d697ae` → `ebf1acbfc`). 지목된 코드 줄은 모두 직접 열어 대조함. |
| **설계 확정** | [Aiden 2026-11-27 13:46 KST 코멘트](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1567#issuecomment-7210084256) — 아래 `[설계 확정]` 표에 원문 그대로 기재 |

## [결정·전제]

- JSJung 결정(2026-11-27): ① **내 정보 사용** = `shipper_company`에 `shipper_name` 값, ② **수기 입력** = 전용 필수 입력 컨트롤 값을 그대로 사용. "빈 입력은 공백 문자 전송" 규칙은 **철회** — NULL·공백 문자 모두 금지.
- 선행 병합: TASK-B-397(PR #1561, merge `0a1c31857`) — `shipper_company`는 현재 **환경변수**에서만 나온다. 본 Task는 그 출처를 결정에 맞게 바꾸는 설계안을 제안한다(임의 제거 없음, 승인 후 시행).
- R-21: 설계 의견에는 실제 값·계정·오더 식별자·요청/응답 원문·절대경로를 기재하지 않는다. R-14: 운영 DB·운영 호출은 범위 밖. 실검증은 로컬 Supabase에서만 수행한다.

## [설계 의견]

### 1. 현행 실측 (파일·줄 근거)

**폼/토글**
- `shipperNameMode: 'auto' | 'manual'` 기본 `auto`, `shipperToggled` 추적 — `src/components/orders/OrderRegistrationForm.tsx:280-283`.
- "내 정보 사용" 클릭 → affiliation 파생 13개 화주 필드 복원, "수기입력" 클릭 → 동일 13개 필드 `''` 초기화 — `OrderRegistrationForm.tsx:289-336`.
- 토글 UI는 `OrderRegistrationForm.tsx:1118-1137`, 화주명 입력 `:1139-1144`, 연락처 `:1149-1174`, 주소 `AddressInput` `:1175-1203`, 사업자번호 `:1205-1211`. **현재 `shipper_company` 입력 컨트롤은 없음**. 토글 라벨·placeholder는 컴포넌트에 하드코딩(로케일 키 없음).
- 수정 모드: `orderId`가 있으면 affiliation 자동완성을 건너뛰고(`OrderRegistrationForm.tsx:453-457`), 저장된 `shipper_name`이 `autoShipperName`과 다르면 `manual`로 시작(초기화 없음) — `:493-505`. 저장값 복원은 `src/lib/orders/edit-defaults.ts:73-94`, 주소는 `:172-209`.
- 모드는 **클라이언트 상태만** 존재하고 서버로 전송되지 않는다(`src/lib/validation/order.ts:45-125`).

**payload 생성 경로 (전수)**
- `buildCreateOrderPayload()` 정의 `src/lib/ups/label-mapping.ts:168-206`; `shipper` 블록 `:116-139`. `src/` 내 호출처는 **2곳뿐** — `src/app/actions/operations/ups-labels.ts:289-293`(실호출 `placeShxkOrder`)과 `:878-882`(미리보기 `previewShxkPayload`).
- 실호출 진입점 4경로: `registerUpsOrder`(`ups-labels.ts:429,455`), `confirmUpsRegistration`(`src/app/actions/operations/warehouse.ts:515` → `registerUpsOrder` 재사용), `triggerCreateOrderTest`(`ups-labels.ts:941` → `placeShxkOrder` 직접 호출), `issueUpsLabel`(`ups-labels.ts:721` → `registerUpsOrder`; 호출 UI `OutboundProcessForm.tsx:167,209`). 모두 `lookupOrderPackages`(`ups-labels.ts:216-223`)가 읽은 **DB 저장 오더 값**으로 payload를 만든다(폼 값 직접 사용 아님).
- `shipper_name` 결정값 = `order.shipper_name` → `shipper_org.name` → `shipperDefaults.name`(기본값) — `label-mapping.ts:119-122`. 즉 오더·조직 이름이 모두 없으면 기본값이 company로 유입되는 경로가 남는다.
- `shipper_company` = `shipperDefaults.company?.trim() || shipperDefaults.name.trim()` — `label-mapping.ts:126-131`; 두 호출처가 `SHXK_SHIPPER_COMPANY`를 주입 — `ups-labels.ts:292,881`. 값 정의·폴백·warn은 `src/lib/shxk/config.ts:19-28`.
- **대량 등록**: `bulkCreateOrders`(`src/app/actions/operations/bulk-orders.ts:192-213`)는 UPS 오더만 받아 `createOrder(payload)`를 호출한다. 이 경로는 모드를 전달하지 않는다 → 설계상 `shipper_company_mode`는 optional·기본 `auto`로 처리하고 엑셀 컬럼은 추가하지 않는다.
- 타 SHXK 서비스·비UPS 코드에서 `shipper_company` 사용 없음(`git grep` 기준). 목업 경로(`src/lib/shxk/client.ts:11-36,149-157`)는 payload를 새로 만들지 않고 전달받은 params만 로깅한다.

**DB/스키마**
- `zen_orders` 화주 컬럼: `shipper_id`(`0001_initial_schema.sql:71`), `shipper_contact_name/phone`(`20260421062506_*.sql:3-4`), `shipper_contact_email`(`20260529121000_*.sql:4`), 주소·국가·도시·우편·biz_no(`20260715000001_*.sql:10-16`), 영문 주소 2종(`20260812010000_*.sql:5-6`), `shipper_name`(`20260813020000_*.sql:7`). **`shipper_company` 컬럼 없음**.
- 생성 RPC 최신 v7 `20261113090100_task_b346_create_order_atomic_v7.sql` — 시그니처는 `p_payload jsonb, p_user_id uuid, p_org_id uuid`로 **jsonb 입력이라 컬럼 추가 시 시그니처 변경 없음**. 화주 필드를 저장하지만 company는 없음(`:81-109`). 기존 오더에 값이 저장될 경로가 없다.
- `src/types/supabase.ts:2819-2940`에 화주 컬럼은 있으나 영문 주소 2종은 누락(기존 스테일). 새 컬럼 반영 필요.
- 과거 결정: `docs/02_Analysis/An_17_청구서관리_오더정산_청구서_설계.md:379` Q11이 "별도 `shipper_company` 컬럼은 추가하지 않음"으로 확정 → 이번 결정으로 **번복**(JSJung 2026-11-27 결정 + B-397 병합 근거 명시).

**검증**
- `orderRegistrationSchema`는 화주명·연락처·주소를 모두 optional(`src/lib/validation/order.ts:52-73`), UPS일 때만 연락처 필수(`:191-224`). `shipper_company` 검사 없음.
- SHXK 사전검증 `src/lib/shxk/validate-payload.ts:91-104`는 payload가 만들어진 **이후** 성명·국가·주소(길이 포함)·연락처를 검사; company 누락·길이 검사 없음. 200자 상한은 **수취인 회사명에만** 있음(`:107-110`).
- 사전검증 실패 시 `ups-labels.ts:296-301`에서 `trError('shxk_validation_failed', { fields })` 반환 + SHXK 호출 스킵.

### 2. 저장 방식 대안 (Baker 제안 — 확정 필요)

| 대안 | 내용 | 장점 | 단점·영향 |
|:--|:--|:--|:--|
| **A (권장)** | `zen_orders.shipper_company TEXT NULL` **1개 컬럼 신설**. 값이 비어 있으면 `auto`, 값이 있으면 `manual`로 모드 추론. `manual` 값은 입력 원문 저장. | DB에 값이 남아 실호출·미리보기·warehouse 재등록이 모두 같은 규칙을 읽음. 모드 컬럼 추가 불필요. 기존 오더(NULL)는 자동 `auto` → `shipper_name` 사용. | 마이그레이션 + `create_order_atomic` v8(또는 신규 RPC) + `src/types/supabase.ts` + `orders.ts` 저장 경로 + Ds-11 동시 변경. **작성은 Team B 구현 PR**(B-381 M1~M3 선례), `[설계 확정]`은 Aiden, **운영 적용은 Edward R-14 승인·211 런북**. |
| **B** | `shipper_company` + `shipper_company_mode`(`'auto'\|'manual'`) **2개 컬럼**. | 모드가 값과 분리돼 "수기 모드이나 아직 값 없음"을 표현 가능. 감사·통계에 명시적. | 스키마·타입·RPC·API 표면 2배. 기존 오더에 mode 기본값 정의 필요. 값 누락 시 auto로 폴백할지 예외할지 추가 결정 필요. |
| **C (기존 유지)** | 환경변수 `SHXK_SHIPPER_COMPANY`만 사용. | 변경 없음. | "내 정보 사용=화주명 / 수기 입력=입력값" 결정과 정면 충돌. **채택 불가** — 근거로만 기록. |

**A안 채택 시 마이그레이션 영향(승인 요청 사항)**: `zen_orders` 컬럼 추가(nullable, 기본값 없음 → 기존 행 자동 `auto`), RLS는 테이블 정책 상속으로 신규 정책 불필요(확인 필요), `create_order_atomic`에 `p_payload->>'shipper_company'` 저장 추가, `updateOrder`(`src/app/actions/operations/orders.ts:303-350`)의 `headerData`에 신규 필드 포함, 생성 타입 갱신. **저장 값은 NULL 한 가지로 단일화** — trim 후 빈 값은 NULL로 저장한다(빈 문자열 저장 없음). 타입 지목 정정: `createOrder`의 실제 입력 타입은 `OrderRegistrationInput`(`orders.ts:117`); `CreateOrderRequest`(`src/types/orders.ts:53`)는 정의만 있고 import처가 없어 갱신 대상이 아니다. 백필은 하지 않는 것이 기본(기존 오더 = `auto`). 백필 필요 여부는 Aiden·Edward 결정 사항.

**적용 순서·하위 호환·롤백(PR1 설계)**: nullable 컬럼 추가이므로 **DB 먼저 → 앱 배포**(B-377의 정책 제거가 앱 먼저인 것과 방향 반대). `create_order_atomic`은 입력이 `p_payload jsonb`라 v8로 `CREATE OR REPLACE`해도 **기존 앱 호출과 시그니처 하위 호환**이다. 롤백은 v8 → v7 복구로 하고, 컬럼은 잔존 허용(데이터 보존)으로 두는 안을 기본으로 한다(최종 Aiden·Edward 확인).

**환경변수 처리(임의 제거 금지 → Aiden `[설계 확정]` 13:46으로 제거 확정)**: A안 확정 시 `SHXK_SHIPPER_COMPANY`는 payload 경로에서 **사용 중단**을 권장한다. 이유: 두 모드 모두 값 출처가 오더(화주명 또는 입력값)이고, `shipper_name`은 `buildShipperPayload()`가 먼저 결정한 뒤 사전검증이 payload를 검사하는 순서이므로 env 폴백·모듈 로드 `warn`(`config.ts:23-28`)이 불필요해진다. 운영 환경변수는 설정 지시가 없는 상태([Aiden 12:35, #1552](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1552#issuecomment-7209111131))라 제거해도 운영 영향이 없다. PR2에서 사용·`warn`·정의·관련 테스트·Ds-11 서술을 **함께 제거**하는 안으로 정리한다(임의 제거 금지 원칙은 유지).

**trim 대체·쉼표 처리 제안**: `label-mapping.ts:126-131`의 `company?.trim() || name.trim()`은 수기 입력에서 `name`으로 조용히 대체되어 **필수 규칙을 우회**한다. A안에서는 ① auto: `company = shipperDisplayName`(동일 문자열, 값 단언), ② manual: 저장된 입력 원문(필수 검사는 서버 액션에서 trim 후 빈 값이면 차단), ③ manual 값 누락: `name` 대체 없이 서버 액션에서 차단 — 경로별로 분리한다. 저장은 원문, **전송 시 `sanitizeComma` 적용**(`label-mapping.ts:67-70`; 수취인 회사명 `:189`·발송인 주소 `:133-135` 선례와 일관)하는 안을 제 의견으로 둔다. 미적용 시 SHXK 명세 출처 근거가 필요하며, 실호출 manual 시나리오에 쉼표 포함 더미 값을 넣어 미확인을 해소한다.

**길이 근거 정정**: 코드에서 확인되는 200자 상한은 **수취인 회사명뿐**(`validate-payload.ts:107-110`). 발송인 회사명 200자는 "**추정(수취인 기준 유추)**"로 표기하며, 원문 명세 출처를 확인하기 전까지는 확정 근거로 쓰지 않는다.

### 3. UI 설계 (A안 기준)

- **위치**: 기존 화주명 입력(`OrderRegistrationForm.tsx:1139-1144`) 바로 아래, 동일 카드 안에 `shipper_company` 입력 컨트롤을 추가. **수기 입력 모드에서만 렌더링**하고, auto 모드에서는 컨트롤 자체를 숨긴다(비활성화만 하는 기존 화주명 필드와 구분).
- **라벨/로케일**: 신규 키 `Orders.shipper_company`를 4개 로케일에 추가 — ko `발송인 회사명`, en `Shipper company`, zh `发件人公司名称`, ja `発送者会社名`. (현재 `shipper_label`은 ko/en만 있고 zh/ja는 키 누락 — `messages/{ko,en,zh,ja}.json`. 이번 Task에서 신규 키만 4개 모두 채우고, 기존 키 누락은 별도 IMP 제안 대상.)
- **필수 표기**: Jaison·Aiden 승인 완료 — 결정 2("필수 입력 항목")에 따라 컨트롤에 `*` 필수 표시. Issue 본문의 옛 "필수 아님 표기" 문구는 무시한다.
- **모드 전환 시 값 처리**: "수기입력" 클릭 → 컨트롤 표시 + `shipper_company`를 `''`로 초기화(기존 13개 필드 초기화 로직에 포함). "내 정보 사용" 클릭 → 컨트롤 숨김 + `shipper_company` 클리어(**DB에는 NULL 저장**)해 모드 추론이 `auto`로 유지되게 한다. 서버도 auto이면 전달값을 무시하고 NULL로 저장해 **모드·값 일관성을 강제**한다(클라이언트 클리어에만 의존하지 않음).
- **수정 모드 복원 — 영향 범위**: `OrderRegistrationForm.tsx:493-499`는 `saved && saved !== autoShipperName`이면 manual로 시작하므로, affiliation 미로드·개인 화주·`shippers` 미매칭으로 `autoShipperName`이 빈 값인 오더를 포함해 **저장된 화주명이 있는데 계산값이 빈 오더는 모두 manual로 열리고 company가 NULL**이라 필수 컨트롤이 비어 있다. ① 이 집합은 저장이 막힌다 — **JSJung 결정 ⓐ(2026-11-27, 기존 NULL 오더도 수정 저장 시 회사명 입력 강제)가 근거**이며 ⓑ(기존 NULL 오더 수정 저장 허용)는 **채택하지 않음**. ② 저장 전까지 SHXK 등록은 `auto` 규칙(`company = shipper_name`)으로 계속 동작한다. ③ 단, auto 복원 자체가 빈 값이 되는 기존 문제(`restoreAutoShipperInfo`, `:300-322,453-457`)는 **본 Task 밖 IMP 제안**([IMP 제안 #1570](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1570))으로 분리하며, 위 ①의 "저장 막힘"과 혼동하지 않는다.
- **수정 경로 전수 (ⓐ 영향 확인 — 코드 대조)**: `updateOrder`(`orders.ts:254`)가 `orderRegistrationSchema.parse()`를 **무조건 호출**(`:290`)하고 화주 필드 화이트리스트(`:304-350`)로 `zen_orders`를 갱신(`:395`)하는 **유일한 화주 수정 경로**다. 전수 확인 명령: `git grep -n 'updateOrder(' -- src`(정의 + 폼 호출 1건), `git grep -n 'orderRegistrationSchema' -- src`(create/update 양쪽 parse), `git grep -l 'updateOrder(' -- tests | wc -l`(직접 호출 테스트 12개 파일). 프로덕션 호출처는 `OrderRegistrationForm.tsx:839` 하나뿐이며, 화주 필드를 폼으로 다시 보내지 않는 경로는 모두 스키마 parse를 거치지 않아 **ⓐ의 필수 검사에 영향받지 않는다**: `updateOrderStatus`(`:672-756`), 창고 부분 수정 `confirmInbound`·`saveInboundMeasurements`(`:1275-1294`, `:1300-1314` → `applyPackageMeasurements` `:1051-1128`; 패키지·무게만 기록), 라우팅/트래킹/클레임/정산/UPS 라벨 갱신(상태·메타 전용). 관리자 오더 수정 페이지는 없다. **폼 경로의 안전성 근거(Aiden 보완 2)**: `getOrderEditScope`(`src/lib/logistics/status-machine.ts:131-176`)에 따라 WAREHOUSED+UPS도 TASK-B-339로 전체 수정(`lockShipperId: false`)이라 화주 필드가 잠기지 않고, 편집 가능한 모든 범위에서 회사명 입력이 가능하다. `shipper_company_mode`가 없는 호출(대량 등록 `bulkCreateOrders` 포함)은 필수 검사를 하지 않고(키 처리 표 참조) ⓐ는 UI가 `manual`로 열린 오더에 적용되므로, 위 비-폼 경로의 무관한 수정(예: 포장 무게)까지 막히지 않는다. 직접 호출 테스트 12개 파일은 PR2에서 조건부 규칙에 맞게 갱신한다. 저장소 밖 임의 SQL 경로는 **미확인**.
- **사용자 안내 (ⓐ 후속)**: 저장이 막힐 때 오류가 `shipper_company` 컨트롤을 가리키고 **포커스를 이동**시키며, "발송인 회사명은 필수 입력 항목입니다" 안내를 4로케일로 제공한다 — ko `발송인 회사명은 필수 입력 항목입니다.` / en `Shipper company is required.` / zh `发件人公司名称为必填项。` / ja `発送者会社名は必須入力です。`(신규 키 `Orders.shipper_company_required`).
- **길이·문자**: `shxk-limits.ts`에 company 상수(200자, 출처는 위 "추정" 표기)를 정의해 UI `maxLength` + Zod `.max()` + 사전검증의 구조 방어에 적용. 허용 문자 제한은 **미확인**이므로 두지 않고, 쉼표는 전송 시 `sanitizeComma` 적용 안을 결정 요청에 둔다.
- **모드 전달·서버 검증**: 폼 전송 페이로드에 일시적 `shipper_company_mode: 'auto' | 'manual'`을 포함한다(Zod enum 검증, **DB에는 저장하지 않음**, Ds-11 입력 표에 기재 — R-12). "수기 모드인데 값 비었음"은 ① 클라이언트 Zod와 ② 서버 액션이 차단한다. 대량 등록 경로는 optional·기본 `auto`, 엑셀 컬럼 추가 없음.
- **`headerData` 키 처리 (Aiden 보완 1 — 값 손실 방지)**: `updateOrder`는 `headerData`를 `orderRepo.updateHeader()`에 그대로 전달하고(`:395`), `updateHeader`는 `{ ...data, updated_at }`을 그대로 UPDATE한다(`order.repository.ts:133-138`). 따라서 **`shipper_company: null`이 키로 존재하면 저장된 manual 값이 지워지고, 키가 없으면 값이 보존**된다. `createOrder`는 기본 `auto`(NULL 저장), `updateOrder`는 mode 미전달 시 **키를 제외해 기존 값 보존**으로 정의한다.

| 호출 | 전달 mode | `headerData`의 `shipper_company` | DB 결과 |
|:--|:--|:--|:--|
| `createOrder` | 미전달 | 키 포함, 값 `null`(기본 `auto`) | 신규 오더 = NULL(자동 모드) |
| `createOrder` | `manual` | 키 포함, trim한 입력값 | 입력 원문 저장 |
| `updateOrder` | 미전달 | **키 제외** | 기존 저장값 **보존**(테스트·향후 호출처의 값 손실 방지) |
| `updateOrder` | `auto` | 키 포함, 값 `null` | NULL로 저장(모드 추론 `auto`) |
| `updateOrder` | `manual` | 키 포함, trim한 입력값 | 입력 원문 저장(빈 값은 서버에서 차단) |

### 4. payload 규칙표 (모드 × 경로)

| 모드 | `placeShxkOrder` (등록·`triggerCreateOrderTest`) | `previewShxkPayload` (미리보기) | `registerUpsOrder` (`confirmUpsRegistration`·`issueUpsLabel`) | 값 출처 |
|:--|:--|:--|:--|:--|
| 내 정보 사용 (auto) | `shipper_company` = `shipper_name` 결정값 | 동일 | 동일 | `order.shipper_name` → `shipper_org.name` → `shipperDefaults.name` 기본값(`label-mapping.ts:119-122`). **이름이 모두 없으면 기본값 허용** — "auto = 화주명, 이름 없으면 기본값 허용"으로 정의한다. |
| 수기 입력 (manual) | `shipper_company` = 저장된 입력 원문(전송 시 `sanitizeComma` 적용 안) | 동일 | 동일 | `zen_orders.shipper_company`(신규). trim 후 빈 값은 NULL로 저장되며 **서버 액션에서 등록 차단** → SHXK 호출 없음. |
| 기존 오더(값 없음) | auto 규칙 적용 | auto 규칙 적용 | auto 규칙 적용 | 백필 없음. `shipper_name` 결정값을 company로 사용. |

- **검증 층 (Jaison 정정·Aiden 필수 1 반영)**:
  - ① **클라이언트 Zod** — UPS + manual이면 `shipper_company` 필수(trim 후 빈 값 금지), max 200, 오류 `path: ['shipper_company']`.
  - ② **서버 액션** — `createOrder`/`updateOrder`가 동일 스키마 `parse`(`orders.ts:121,290`) + auto이면 company를 무시하고 NULL 저장(모드·값 일관성 강제). 단, **`updateOrder`는 mode 미전달 시 `shipper_company` 키를 `headerData`에서 제외해 기존 값을 보존**한다(§3 키 처리 표). **필수 검사는 모드를 아는 ①②에만 둔다.**
  - ③ **SHXK 사전검증** — `validateShxkPayload()`는 **payload 구조 방어선**(company 공백·길이 등)만 담당한다. `placeShxkOrder`·`previewShxkPayload`는 DB 오더를 읽는 시점에 모드가 없어 "manual인데 비었음"과 auto를 구분할 수 없으므로, ③이 수기 누락을 차단하지 않는다. 오류 문구는 필드 키 중심으로 둔다.
- **#1562(TASK-B-398) 정합 (Jaison 판단)**: 사전검증의 `shipper_company` **구조 방어(길이·공백)만 본 Task PR2가 이관**해 구현하고, #1562는 나머지 필수 필드와 거절 문구 매핑을 맡는다. 오류 키 이름은 본 Task 설계 확정 후 #1562가 따른다(③은 모드를 알지 못한다). #1562는 해당 항목에 착수하지 않는다.

### 5. 위험·미확인 (반드시 명시)

- **실호출 미확인**: #1552 보류분은 본 Task로 흡수했으나 **지금은 실행하지 않는다**. FXUPS가 ① auto의 `shipper_name` 결정값, ② manual의 사용자 입력값을 받아들이는지는 **미확인**(실측 전까지 확정 불가).
- **SHXK 제약 미확인**: company 길이·허용 문자·쉼표 처리 규칙은 원문 명세에 확인되는 상한(수취인 기준 200자) 외 상세가 없다. 200자는 "추정(수취인 기준 유추)"로 표기하고, 문자 제한은 두지 않는다. 쉼표는 결정 요청(선례에 따른 `sanitizeComma` 적용안)으로 올린다.
- **수정 모드 영향(위 §3 참조)**: `autoShipperName`이 빈 값인 오더 전체가 manual로 열려 company NULL 필수 컨트롤이 비어 있다. **저장 막힘은 JSJung 결정 ⓐ(기존 NULL 오더도 회사명 입력 강제)에 따른 확정 동작**이고 ⓑ(수정 저장 허용)는 채택하지 않았다. 저장 전 SHXK 등록은 auto 규칙으로 지속된다. 비-폼 수정 경로는 스키마 parse를 거치지 않아 무관한 수정이 막히지 않음(전수는 §3). 별개의 **기존 결함**(`restoreAutoShipperInfo` 빈 복원, `Checking...` 배지)은 본 Task 밖 IMP 제안 대상([IMP 제안 #1570](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1570))으로 분리한다.
- **문구 충돌(해결)**: Jaison·Aiden 승인으로 `*` 필수 표기를 확정, 옛 "필수 아님 표기"는 무시한다.
- **타입 스테일**: `src/types/supabase.ts`에 영문 주소 컬럼이 누락된 기존 문제가 있어 신규 컬럼 재생성 시 함께 해소될 수 있음 — 생성 범위는 Aiden 확인 사항. `CreateOrderRequest`는 미사용 타입이라 갱신 대상에서 제외(위 §2).

### 6. R-11/R-12·회귀·증적 계획

- **R-11/R-12**: `docs/02_Analysis/ds11/Ds_11_03_Orders_Warehouse.md:27-36`의 company 출처를 "환경변수" → "모드별(화주명/입력값)"으로 갱신하고, 신규 `shipper_company` 입력·`shipper_company_mode` 전달(optional·기본 `auto`, DB 미저장)을 오더 등록 API 입력 표에 추가한다. `create_order_atomic` v8은 같은 PR에서 명세 기재, env 제거 서술도 함께 반영한다. 외부 SHXK 명세 자체는 변경 없음.
- **회귀 테스트 계획**: `tests/unit/shxk/`·`tests/unit/ups/`에 **값 단언**으로 모드×경로 매트릭스(2모드 × 4경로 + 대량 등록 + 기존 오더)를 추가. 문자열 포함(`toContain`) 검사는 쓰지 않는다. 폼 테스트는 토글 전환 시 값 초기화·필수 오류·수정 모드 복원을 값으로 단언한다. **ⓐ 확정 건으로 "회사명이 NULL인 기존 오더의 수정: ① 입력 전 저장 차단 ② 입력 후 저장 성공 ③ 이후 payload에 입력값 사용"을 값 단언으로 추가**하고, 비-폼 경로(창고 부분 수정·상태 변경)가 차단되지 않는지도 값으로 단언한다. 서버 액션을 직접 호출하는 기존 테스트 12개 파일(`tests/integration/iss1070-*`, `ups-edit-before-registration.test.ts`, `tests/unit/logistics/order-update*.test.ts` 등; `git grep -l 'updateOrder(' -- tests | wc -l`로 확인)은 조건부 규칙에 맞춰 갱신하며, 특히 **"mode 없는 `updateOrder`가 저장된 manual 값을 보존"**을 값 단언으로 추가한다(키 제외 규칙의 회귀 방지). **구현 전 코드에서 신규 테스트가 실패함을 확인**해 보고한다. 회귀 항목 파일은 `docs/08_Self_Audit/Checklists/regression-items/TASK-B-399_*.md` 1개 추가, `check:lrtm`/`check:ds11` OK 확인.
- **R-10 증적**: 구현 후 로컬/개발 UI에서 ① auto 모드(컨트롤 숨김), ② manual 모드(필수 컨트롤 표시·빈 값 제출 차단·오류 포커스 이동), ③ 수정 모드 복원, ④ **회사명 NULL 기존 오더의 수정(입력 전 차단 → 입력 후 성공 → payload 반영)**을 실제 조작해 캡처한다. **증적 파일은 저장소 밖**에 두고 보고에는 보유 여부만 적는다(R-21). 운영 `/admin/error-logs` 열람은 R-14 범위 밖이므로 미실행 사유를 보고한다.
- **실호출 1회 제안 (Jaison 조건부 승인·Aiden 동의)**: 구현 후 **로컬 Supabase(R-14)**에서 **manual 시나리오**를 먼저 검증한다 — 더미 화주·수하인으로 "모두 더미" 체크 기록 → 필수 컨트롤에 **쉼표 포함 더미 값** 입력 → `createorder` 1회 → 즉시 `removeorder` → 4줄 보고. auto 시나리오의 실호출은 별도 승인. 거절 시 같은 호출을 반복하지 않고 오류 종류만 보고하며 우회 구현을 하지 않는다.

### 7. 예상 PR 분할·공수

| PR | 범위 | 선행 조건 | 공수(추정) |
|:--|:--|:--|:--|
| PR1 | `zen_orders.shipper_company` 컬럼 + `create_order_atomic` v8 + 타입/저장 경로 + Ds-11 + DB 먼저 적용·롤백 절차 | Aiden `[설계 확정]` 완료(13:46) + 담당자 지정·`status:ready` 후 Team B 구현 PR에서 마이그레이션 작성(번호는 최신 `TeamB_Dev` 기준 후순위) / 운영 적용은 별도 Edward R-14 승인·211 런북 | 2~3h |
| PR2 | 폼 컨트롤·4로케일·오류 안내/포커스·Zod/서버 강제·사전검증 구조 방어(#1562 이관분 포함)·payload 규칙·env 의존 정리·수정 이력 화이트리스트에 `shipper_company` 포함(Jaison 제 의견, Aiden 확인) + 단위 테스트 | PR1 병합 | 4~6h |
| PR3 | 회귀 항목·R-10 증적·로컬 1회 실검증 보고 | PR2 병합 + Jaison 실호출 승인 | 1~2h(+CI) |

- 설계 의견 작성 공수: 1~2h; 검토 반영 +1h. **설계 확정 완료(13:46) — 코드·마이그레이션은 이 설계 PR이 아닌 별도 구현 PR(PR1~PR3)에서만 작성한다.**

## [결정 요청 — Aiden `[설계 확정]` / Jaison]

| # | 항목 | Jaison / Aiden 의견 | 최종 |
|:--|:--|:--|:--|
| 1 | 저장 방식 A안(단일 `shipper_company` 컬럼 + 값 유무 모드 추론, auto면 서버가 NULL 강제) | 지지 / 방향 동의 | **확정됨** (13:46 `[설계 확정]`) |
| 2 | `SHXK_SHIPPER_COMPANY` payload 경로 완전 제거(PR2에서 사용·warn·정의·테스트·Ds-11 함께) | 지지(운영 설정 지시 없음) / 동의 | **확정됨** (13:46 `[설계 확정]`) |
| 3 | `*` 필수 표기(옛 "필수 아님" 문구 무시) | 승인 / 동의 | **승인됨** |
| 4 | 일시적 `shipper_company_mode`(Zod enum·Ds-11 입력표·DB 미저장·대량 등록 optional 기본 auto·서버 NULL 강제) | 조건부 승인 / 동의(1·권고 5 함께 반영) | **확정됨** (13:46 `[설계 확정]`) |
| 5 | 실호출 1회 — 로컬 Supabase·더미 값(쉼표 포함)·manual 우선, 1회·즉시 `removeorder`·4줄 보고 | 조건부 승인 / 동의 | 구현 후 실행 |
| 6 | 기존 수정 모드 결함 IMP 분리(`type:imp`, 번호 Aiden 부여) + §3의 "저장 막힘"과 구분 | 승인 / 동의 | **승인됨** ([#1570](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1570), 번호는 Aiden 부여 예정) |
| 7 | **쉼표 처리**: 전송 시 `sanitizeComma` 적용·저장은 원문(안 ①) / 미적용 근거 제시(안 ②). 실호출 더미 값에 쉼표 포함 | 안 ① 지지 / Aiden "결정 요청에 추가" 지시 | **확정됨(안 ①)** (13:46 `[설계 확정]`) |
| 8 | 수정 모드 "저장 막힘"의 의도 — ⓐ 기존 NULL 오더도 회사명 입력 강제 / ⓑ 기존 NULL 오더 수정 저장 허용 | Jaison이 JSJung에 확인 | **JSJung 확정: ⓐ** (ⓑ 채택하지 않음) |
| 9 | `ORDER_EDIT_LOG_CORE_FIELDS`에 `shipper_company` 포함 여부 | Jaison 제 의견: 포함(PR2) / Aiden 동의(필드·라벨·그룹 3곳, `recipient_company` 선례) | **확정됨(3곳 포함)** (13:46 `[설계 확정]`) |

> 8번은 JSJung 확정(ⓐ), 3·6번은 승인됨, 1·2·4·7·9번은 Aiden `[설계 확정]`(2026-11-27 13:46 KST)으로 모두 닫힘. 5번은 구현 후 로컬 실호출 시 실행.

## [설계 확정] (Aiden 전속 — R-17)

> 출처: [Aiden 2026-11-27 13:46 KST 코멘트](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1567#issuecomment-7210084256) 원문 그대로 기재. Baker가 표를 이 섹션으로 옮겨 커밋(Jaison 확인). 병합은 Jaison 소관.

| 항목 | 내용 |
|:--|:--|
| **확정 대상** | 설계 의견(TASK-B-399) — PR #1567 head `ebf1acbf`(문서 1개 변경). CI: `gh pr checks 1567` 기준 **Regression Tests는 확정 시점 pending**(advisory 7종 pass) — 병합은 통과 확인 뒤 |
| **확정 일시·근거** | 2026-11-27 13:46 KST — Edward 지시. 근거: [Aiden R-01](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1567#issuecomment-7209455468)·[재검토](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1567#issuecomment-7209949148), [Jaison 수용 13:22](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1567#issuecomment-7209749108)·[JSJung ⓐ 13:25](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1567#issuecomment-7209786876)·[보완 지시 13:39](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1567#issuecomment-7209982528). Aiden 보완 1·2의 반영은 `5a318a09..ebf1acbf` diff로 직접 확인 |
| **확정 범위 ① 저장·키 처리** | A안 — `zen_orders.shipper_company TEXT NULL` 1개 컬럼, 값 유무로 모드 추론(모드 컬럼 없음). 저장은 **NULL 단일화**(trim 후 빈 값 → NULL). 서버는 auto이면 전달값을 무시하고 NULL 저장. `createOrder` 미전달=기본 `auto`(NULL), `updateOrder` **mode 미전달 시 `headerData`에서 키 제외(기존 값 보존)** — §3 키 처리 표 3경우를 그대로 확정 |
| **확정 범위 ② 모드 전달** | 일시적 `shipper_company_mode: 'auto'\|'manual'`(Zod enum, **DB 미저장**, Ds-11 입력 표 기재 R-12). 대량 등록은 optional·기본 `auto`, 엑셀 컬럼 추가 없음 |
| **확정 범위 ③ 검증 층** | 필수 검사(수기 모드 빈 값 차단)는 모드를 아는 **① 클라이언트 Zod·② 서버 액션**에만 둔다. **③ `validateShxkPayload`는 payload 구조 방어(공백·길이)만** 담당하며 수기 누락을 차단한다고 서술하지 않는다. #1562(TASK-B-398)와는 구조 방어 항목만 본 Task PR2가 이관해 구현, #1562는 해당 항목에 착수하지 않고 오류 키 이름은 본 설계 뒤에 따른다 |
| **확정 범위 ④ payload** | auto = `shipper_name` 결정값(`order.shipper_name` → 조직명 → 기본값; 이름이 모두 없으면 기본값 허용), manual = 저장된 입력 원문. **전송 시 `sanitizeComma` 적용, 저장은 원문**(수취인 회사명·발송인 주소 선례와 일관 — 결정 요청 7 안 ①). 길이 200자는 **"추정(수취인 기준 유추)"** 표기로 시작하고 구현 중 명세 출처가 확인되면 갱신 |
| **확정 범위 ⑤ 환경변수** | `SHXK_SHIPPER_COMPANY`의 payload 경로 사용·모듈 로드 warn·정의·관련 테스트·Ds-11 서술을 PR2에서 **함께 제거**. 운영 환경변수는 설정 지시가 없는 상태라 운영 조치 없음 |
| **확정 범위 ⑥ UI** | 수기 입력 모드에서만 `shipper_company` 컨트롤 렌더, `*` 필수 표기(결정 요청 3), 4로케일 신규 키(`Orders.shipper_company`·`Orders.shipper_company_required`), 저장 차단 시 오류가 컨트롤을 가리키고 포커스 이동, 모드 전환 시 값 초기화(수기=`''`, 내 정보 사용=클리어) |
| **확정 범위 ⑦ 수정 모드** | **JSJung 결정 ⓐ** — `shipper_company`가 NULL인 기존 오더도 수정 저장 시 회사명 입력 강제(ⓑ 채택하지 않음). 저장 전 SHXK 등록은 auto 규칙으로 지속. 비폼 경로는 영향 없음(전수 확인 명령은 §3). 모드 오인 자체의 근본 개선은 IMP 제안 #1570으로 분리 |
| **확정 범위 ⑧ 수정 이력** | `ORDER_EDIT_LOG_CORE_FIELDS`·라벨·그룹 **3곳**에 `shipper_company` 포함(결정 요청 9, `recipient_company` 선례) |
| **확정 범위 ⑨ 마이그레이션** | **작성은 Team B 구현 PR(PR1)**, **DB 먼저 → 앱 배포**. `create_order_atomic`은 시그니처 불변(`p_payload jsonb`) v8 `CREATE OR REPLACE`, 롤백은 v8 → v7 복구와 컬럼 잔존 허용. **운영 적용은 Edward R-14 승인과 211 런북**. 타입 재생성 범위(영문 주소 스테일 포함 여부)는 PR1 diff에서 Jaison이 확인 |
| **확정 범위 ⑩ 실호출** | 구현 후 **로컬 Supabase(R-14)**에서 manual 시나리오 우선 — 더미 화주·수하인 "모두 더미" 체크 기록, **쉼표 포함 더미 값**, `createorder` 1회·즉시 `removeorder`·4줄 보고, Jaison 승인. auto 시나리오 실호출은 별도 승인. 거절 시 반복·우회 없이 오류 종류만 보고 |
| **조건(비차단, 구현 PR에서 반영)** | (1) 회귀 테스트에 "mode 없는 `updateOrder`가 저장된 manual 값을 보존"을 **값 단언**으로 포함(설계 §6에 이미 기재) (2) 200자 상한 출처를 PR2에서 명세로 확인하고, 미확인이면 "추정" 유지 (3) 구현 전 코드에서 신규 테스트가 실패함을 확인해 보고 (4) 병합 전 새 head의 `gh pr checks` 출력을 그대로 인용 (5) 마이그레이션 번호는 착수 시점 최신 `TeamB_Dev` 기준 후순위로 채번 |
| **유지되는 전제** | 구현은 PR1 → PR2 → PR3 순서의 별도 PR. 이 확정은 설계 승인이며 코드·마이그레이션을 포함하지 않는다. 실호출 결과에 따라 쉼표·길이 규칙이 달라지면 이 표를 정정한다 |
| **상태 라벨** | IS #1566 `status:draft` 제거 → `status:open`(2026-11-27 13:46 KST, Aiden). **task file에 이 표가 반영되고 담당자(assignee)가 지정되면 Aiden이 `status:ready` 부여**, 착수 시 담당 Agent가 `status:in-progress` 전환 |

- 이 코멘트는 계정·운영 값·절대경로·현재 정책의 역할별 결과를 포함하지 않습니다(R-21, R-14).
- 결정 요청 8번은 JSJung 확정(ⓐ), 3·6번은 승인됨이고 1·2·4·7·9번은 이 확정으로 닫힙니다. IMP 제안 #1570의 번호 부여는 별도입니다.

## [1단계 DoD]

- [x] 현행 실측(토글·DB·payload 4경로·대량 등록·타 서비스) 파일·줄 근거 기재
- [x] 저장 대안 3개(A 권장/B/C 기각) + 마이그레이션 경로·적용 순서·하위 호환·롤백 기재
- [x] UI 설계(위치·4로케일·필수 표기·모드 전환·서버 강제·수정 모드 영향 범위·길이/쉼표) 기재
- [x] 모드×경로 규칙표 + 검증 층 정정(필수 ①②, 구조 방어 ③) + #1562 이관 범위 기재
- [x] 위험·미확인(실호출/200자 추정/쉼표/수정 모드 범위) 명시
- [x] R-11/R-12·회귀·R-10·로컬 실호출 1회 계획, PR 분할·공수 기재
- [x] Jaison 보완 1~6 + 정정, Aiden R-01 필수 1~3·권고 4~9 반영(지목 코드 줄 직접 대조, 미확인 없음)
- [x] Jaison 13:22 보완 3건(구판본 줄 번호·모드 인자 잔존·코멘트 삭제), 결정 요청 8·9번, JSJung ⓐ 확정 후속 5건 반영(수정 경로 전수·4로케일 안내·테스트/R-10 증적)
- [x] Aiden 13:36 보완 1·2 반영 — mode 미전달 시 `updateOrder` 키 제외(값 보존) 3경우 표 + 회귀 단언, `getOrderEditScope` 안전성 근거와 전수 확인 명령 기재
- [x] R-21 스캔(값·계정·식별자·원문·절대경로 0건)
- [x] Aiden `[설계 확정]`(13:46, Edward 지시) 원문 표를 `[설계 확정]` 섹션으로 이관, 결정 요청 1·2·4·7·9번 확정 반영
- [x] 담당자 지정 → Aiden `status:ready` 부여 → 2단계 PR1 착수(2026-11-27, IS #1566 assignee `jungjs`, `status:in-progress`)

> 본 문서의 위 섹션은 **설계 의견·[설계 확정]**이며, 구현 결과는 아래 `[작업 결과 — PR1]`에 기재한다. 승인 전 질문·결정 요청은 Issue #1566 코멘트로 올린다.

## [작업 결과 — PR1] (2026-11-27, Baker)

- 코드 커밋: `cd30feae64ed2119436483a7754ef16a5d75d980`
- **구현 범위**: `zen_orders.shipper_company` nullable 컬럼(`20261130090000_task_b399_shipper_company.sql`, DEFAULT·백필 없음, COMMENT 포함) + `create_order_atomic` v8(`20261130090100_task_b399_create_order_atomic_v8.sql`, v7 전문 재정의·시그니처 `jsonb,uuid,uuid` 불변·`NULLIF(BTRIM(p_payload->>'shipper_company'), '')`·롤백 주석에 v7 경로와 컬럼 잔존 명시) + `src/types/supabase.ts` Row·Insert·Update 3건 + Ds-11 발송인 표·신규 DB 컬럼·v8 경로 + 회귀 항목 파일 1개. **UI·Zod·서버 액션·payload·env 제거·실호출은 포함하지 않음**(PR2·PR3). (번호는 2026-11-30 재채번 반영값 — 하단 `[2차 배포 반영]` 참조)
- **채번 근거**: 당시 `TeamB_Dev` 최신 `20261126120000_task_b381_pr4a_cost_amount_comments.sql` 이후 `20261127090000`/`20261127090100`로 채번했으나, 2026-11-30 Jaison 지시로 운영 적용 최신 `20261128090000` 이후 `20261130090000`/`20261130090100`으로 재채번(Aiden 조건 5).
- **R-09 test-first**: 구현 전 동일 6건 실행 → `Test Files 1 failed (1) / Tests 6 failed (6)`, `Start at 14:24:43`(증적은 저장소 밖 세션 임시 파일). 구현 후 → `Test Files 1 passed (1) / Tests 6 passed (6)`, `Start at 14:26:49`. 당시 6건은 파일 포함 검사(`includes(...).toBe(true)`)였고 DB 동작을 증명하지 못했다는 지적을 Jaison·Aiden에게 받아, 아래 `[작업 결과 — 재검토 반영]`에서 값 기반 실DB 테스트로 보완했다.
- **전체 회귀**: `date` = `Fri Nov 27 14:26:55 KST 2026`; `npm run test:regression` → `Test Files 313 passed | 1 skipped (314)`, `Tests 2370 passed | 16 skipped (2386)`, `Duration 791.68s`. skip 16건은 기존 B-373 세션 테스트.
- **정적 검사**: `npm run check:ds11` OK(허용 목록 밖 신규 미반영 0), `npm run check:lrtm` OK(유령 경로 0·신규 미등재 0·E2E 미표기 0), `npm run check:doc-links` OK(신규 깨진 링크 0), `npm run check:evidence` OK(저장소 내 증적 신규·변경 0).
- **타입 회귀**: `npx tsc --noEmit` 220건 오류는 변경 전 HEAD와 출력이 **완전히 동일**(기존 실패분), 신규 오류 0건·변경 파일 오류 0건. 타입 재생성 범위(영문 주소 스테일)는 확장하지 않고 신규 컬럼만 반영.
- **R-21·R-14**: 실제 값·계정·오더 식별자·요청/응답 본문·절대경로를 보고에 기재하지 않았다. 운영 DB·운영 호출은 실행하지 않았고, **RPC 실DB 회귀**는 PR1 실DB 테스트로 수행했다. **SHXK 외부 실호출**은 PR3 로컬 Supabase 1회만(Jaison 승인 후) 수행한다.
- **Aiden 조건 (3) 반영**: 위 test-first 실패 증적 기재. 조건 (4) 새 head `gh pr checks` 원문 인용은 PR 생성 후 PR 코멘트에 게시한다. 조건 (1)의 mode 미전달 `updateOrder` 값 보존 단언은 PR2(서버 액션 구현 시)에 포함한다. 조건 (2) 200자 출처 확인은 PR2에서 수행한다.
- **후속**: PR1 병합 후 PR2(UI/Zod/payload/env/#1562 이관) → PR3(회귀/R-10/로컬 실호출) 순서를 유지한다.

### [PR1 DoD] (check-R17-DoD 수동 동치 점검 — 커맨드 템플릿은 셸 실행 불가)

- [x] 코드 커밋 완료(위 해시 자동 삽입), 코드·회귀파일·Ds-11 포함
- [x] `[작업 결과]` 섹션에 커밋 해시·검증값·미실행 사유 기재 — 미기재·빈 값 0건
- [x] Issue #1566 라벨 `status:review` 전환(문서 커밋 전 실행)
- [x] R-09 test-first 실패→성공 증적, 전체 회귀·정적 검사·타입 baseline 기재
- [x] 문서 커밋(task file만) 후 PR 생성 — base `TeamB_Dev`, 본문 `Refs #1566`, `Closes` 없음(Aiden 지정)
- [x] 병합은 **Jaison 소관**(Aiden은 R-01 검토 의견만) — Baker는 PR 생성·재검토 반영까지만 수행

## [작업 결과 — 재검토 반영] (2026-11-27, Baker)

- 코드 커밋: `b47cb83f6ffb954edcb8be157bc88d05bc9b1bd7`
- **계기**: Jaison [15:05 검토](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1575#issuecomment-7211210534) 필수 1·2 + 비차단 3, Aiden [R-01 15:07 검토](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1575#issuecomment-7211242323) 필수 1·2 + 권고 3~6.
- **Jaison 필수 1 — 자기완결 실DB 테스트**: `tests/integration/task-b399-shipper-company-db.test.ts` 신규(5 cases / 8회 RPC 호출). 런타임 난수 UUID·이메일 픽스처, 단일 psql 세션 `BEGIN…ROLLBACK`, `afterAll` 방어적 정리, `skipIf` 없음. 값 단언 ① 앞뒤 공백이 제거된 원문 ② 공백만(ASCII·TAB·LF·NBSP·전각 공백) NULL ③ 키 없음·JSON null NULL ④ 기존 `shipper_name`·`recipient_company`·`shipper_contact_email` 값 보존 + 패키지·아이템·트래킹·상태이력 각 1행 ⑤ `pg_proc` 시그니처·`SECURITY DEFINER`·본문 반영 ⑥ 컬럼 nullable. 정적 6건은 보조로만 두고 DB 검증 건수에 계산하지 않음.
  - **R-09 test-first**: 마이그레이션 적용 전 동일 테스트(2026-11-27 15:10:40 KST) → 정적 파일 `6 tests | 1 failed`(TC-B399-06), 실DB 파일 `5 tests | 5 skipped`(`ERROR: column o.shipper_company does not exist`), 합계 `Test Files 2 failed (2)` / `Tests 1 failed | 5 passed | 5 skipped (11)`. `supabase db reset --yes` + seed 적용 후 → `Test Files 2 passed (2)` / `Tests 11 passed (11)`(2026-11-27 15:13:07 KST). 증적은 저장소 밖 세션 임시 파일에 보관.
- **Jaison 필수 2 — 롤백 실행 검증**: 로컬 DB 임시 SQL(`BEGIN…ROLLBACK`, 저장소 파일 미변경, 2026-11-27 15:13:26 KST). v7 전문 재적용 후 RPC 호출 성공·`shipper_company` 미저장·컬럼 잔존(`column_after_v7=1`, `v7_with_column|<NULL>|true|true`), 이어 `DROP COLUMN` 후 호출 성공(`column_after_drop=0`, `v7_after_drop|<NULL>|n/a|true`). 역순(v8 잔존 상태에서 DROP 먼저)은 `ERROR: column "shipper_company" of relation "zen_orders" does not exist`로 실패. 트랜잭션 ROLLBACK 후 현재 상태 `1|true`(컬럼 1건·v8 본문 유지). 로컬 DB는 reset+seed로 원복 완료.
- **Aiden 필수 1 — 정적 허점·경계값·표기 정정**: `stripComments()`로 헤더 주석을 제거한 DDL 본문에서 시그니처·`RETURNS`·`SECURITY DEFINER`·`SET search_path` 검사(①). 컬럼 정의 전체 exact match로 `NOT NULL`·`DEFAULT` 부재 고정, `splitTopLevel()`로 INSERT 컬럼/VALUES의 개수·인덱스 위치 일치와 직접 참조 인덱스를 검증, `Row`(필수)와 `Insert`·`Update`(선택 `?`)를 구분해 단언(②). 실DB 공백 5종·기존 컬럼 3개 값 단언(③). "문자열 포함 단독 단언을 쓰지 않았다"는 기존 표기는 포함 검사(`includes(...).toBe(true)`) 사실에 맞게 정정하고, "실DB는 PR3"은 **RPC 실DB 회귀(PR1)** 와 **SHXK 외부 실호출(PR3)** 를 구분해 수정(④).
- **Aiden 필수 2 — Ds-11 정합**: `PR1 현행`(TASK-B-397 환경변수 경로 유지) / `PR2 적용 시`(모드별 출처·전송 직전 쉼표 제거)을 구분 표기하고 환경변수 서술 제거를 PR2 범위로 복원. `validateShxkPayload`는 **구조 방어(공백·길이) 이관**만 담당(수기 누락 차단 아님)으로 정정. TC-B399-06이 양쪽 서술과 환경변수 경로 유지를 값으로 고정.
- **권고 반영**: `BTRIM` 제거 문자를 `E' \t\n\r\u00A0\u3000'`로 확장해 JS `trim()`의 **주요 6종 기준**(ASCII 공백·탭·LF·CR·NBSP·전각 공백)과 모드 추론을 일치(UTF8 로컬 서버에서 동작 확인). 세로 탭·폼 피드·BOM(U+FEFF)·U+2028/2029·U+2000 계열은 SQL BTRIM에서 제거되지 않는 한계를 마이그레이션 주석에 명시. 롤백 주석을 `앱 롤백 → create_order_atomic v8→v7 복구 → DROP COLUMN` 순서로 보강하고 위 실행 검증에 포함. Ds-11 셀 이스케이프 `\|` 확인, `src/types/supabase.ts`의 `shipper_company`를 알파벳 순(`shipper_city` 다음)으로 이동, task file 상단 메타·병합 권한 서술 정정.
- **Jaison 비차단 3 — 채번 근거(당시 기록)**: `supabase db reset` 적용 로그상 직전 최신은 `20261126120000_task_b381_pr4a_cost_amount_comments.sql`, `git ls-remote --heads origin | grep -i task-b399` = 0건(열린 PR 브랜치 충돌 없음), B-383 PR #1510(`20261124…`)과 시각 겹침 없음 확인 후 `20261127090000`/`20261127090100` 채번. **2026-11-30 재채번은 하단 `[2차 배포 반영]` 섹션 참조**(이 줄은 당시 판본의 기록으로 보존).
- **전체 회귀**: `date` = `2026-11-27 15:13:53 KST`; `npm run test:regression` → `Test Files 314 passed | 1 skipped (315)`, `Tests 2375 passed | 16 skipped (2391)`, `Duration 709.23s`. 재검토 전(head `12ebeebb8`) 대비 **passed +1 파일·+5 테스트, skipped 16건 불변** — 신규 실DB 테스트 5건이 skip 아님으로 실행됨. skip 16건은 기존 B-373 세션 테스트.
- **정적 검사·타입 회귀**: `date` = `2026-11-27 15:16:21 KST`; `npm run check:ds11` OK(허용 목록 밖 신규 미반영 0), `npm run check:lrtm` OK(유령 경로 0·신규 미등재 0·E2E 미표기 0), `npm run check:doc-links` OK(신규 깨진 링크 0), `npm run check:evidence` OK(저장소 내 증적 신규·변경 0). `npx tsc --noEmit` 220건 — 변경 전 HEAD baseline과 건수 동일, 변경 파일 언급 0건(신규 오류 0).
- **R-21·R-14·병합 권한**: 실제 값·계정·오더 식별자·요청/응답 본문·절대경로는 기재하지 않았다. 운영 DB·운영 호출 없음. 병합은 **Jaison 소관**이며 Aiden은 R-01 확인 의견만 낸다. 마이그레이션 운영 적용은 Edward R-14 승인·211 런북과 별개다.
- **후속**: 새 head `gh pr checks 1575` 원문 인용 → Jaison 재검토 → Aiden R-01 확인 → 병합. 병합 후 PR2(UI/Zod/payload/env/#1562 이관) → PR3(회귀 실측·SHXK 로컬 실호출) 순서 유지.

## [작업 결과 — 보완 2차 반영] (2026-11-27, Baker)

- 코드 커밋: `4e16e52656247f7373028e046c8f51939a013d3e`
- **계기**: Aiden [R-01 재검토](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1575#issuecomment-7211790534)(15:43 KST, head `9421ea75`) 필수 3 + 권고 5, Jaison [15:44 지시](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1575#issuecomment-7211807830) — 15:31 "수용" 철회, 동일 항목 전부 반영 결정. Aiden은 격리 worktree에서 마이그레이션을 직접 적용해 SQL 논리 변경 불필요를 확인(실DB 5/5·정적 6/6, 변형 시험, 기존 통합 33파일 165건 동일, 롤백 실행·원복).
- **Aiden 필수 1**: 회귀 항목 `TC-B399-06` 기대 결과를 실제 단언과 같은 방향으로 정정 — 기존 `값 일치 /旧 환경변수 문구 0건`(한자 오타 포함)은 이전 판본 잔재이며, 현 테스트는 `**PR1 현행**: 환경변수 \`SHXK_SHIPPER_COMPANY\` 주입` 문구 **존재**를 단언한다 → `각 문구 존재 단언과 일치`로 수정.
- **Aiden 필수 2**: 정적 `TC-B399-04`의 거짓 양성 제거. `indexOf('v7 복구') < indexOf('DROP COLUMN…')`는 문구가 지워져 `-1`이 나와도 통과했다 → 세 단계 마커(`1) 앱을 이전 버전으로 되돌린다`, `2) create_order_atomic v8 → v7 복구`, `3) ALTER TABLE … DROP COLUMN IF EXISTS shipper_company;`)의 인덱스가 각각 `> -1`임을 먼저 단언하고 `1단계 < 2단계 < 3단계` 전체를 검증.
- **Aiden 필수 3**: Ds-11 PR1 현행 폴백 서술을 `src/lib/shxk/config.ts`와 일치시킴 — "`SHXK_SHIPPER_COMPANY` 미설정 시 화주명 대체" → "**미설정·빈 값이면 `SHXK_SHIPPER_NAME` 값으로 대체하고 warn**". PR2 규칙인 `auto = 화주명 결정값`과 구분 유지.
- **권고 4 (실DB 검출력)**: `E'\r'`(CR) 케이스 추가, `chr(160)`·`chr(12288)` 입력 추가(함수 본문의 `E'\uXXXX'` 이스케이프와 독립 해석 검증), 가운데 공백 보존 케이스 추가. `pg_proc` 조회에 `pronamespace='public'` 필터와 `proconfig`(`{"search_path=public, auth"}`)·`prorettype`(`jsonb`) 단언 추가. `bodyHasColumn`은 따옴표 정규화 후 `NULLIF(BTRIM(p_payload->>shipper_company…` 식까지 확인해 헤더 주석의 단어 언급으로 참이 되는 문제 해소.
- **권고 5·6 (정적·파싱)**: `stripComments()`를 줄 주석뿐 아니라 인라인 `--`와 블록 `/* */`까지 처리하는 상태 머신으로 교체하고 `TC-B399-01`에도 적용. 실DB 결과 출력을 `|`·개행 구분에서 `jsonb_agg` 한 줄 JSON으로 교체해 저장값에 개행이 들어가도 무관한 테스트가 깨지지 않도록 함.
- **권고 7 (표기)**: 마이그레이션의 **주석·COMMENT 문구만** "수기 입력 원문" → "앞뒤 공백을 제거한 입력 원문"으로 정정(SQL 논리 변경 없음). v8 주석·task file의 `trim()` 일치 서술을 **주요 6종 기준**으로 한정하고 세로 탭·폼 피드·BOM(U+FEFF)·U+2028/2029·U+2000 계열 미제거 한계 명시. R-09 실패 로그를 파일별로 분리 기재하고 상단 메타의 PR1 브랜치 행과 구 설계 브랜치 행을 구분.
- **포커스 검증**: `date` = `2026-11-27 15:48:27 KST`; 정적 6건 + 실DB 5건 → `Test Files 2 passed (2)` / `Tests 11 passed (11)`. `check:ds11`·`check:lrtm`·`check:doc-links`·`check:evidence` OK(신규 위반 0), `npx tsc --noEmit` 220건 baseline 동일·변경 파일 언급 0건.
- **전체 회귀**: `date` = `2026-11-27 15:49:38 KST`; `npm run test:regression` → `Test Files 314 passed | 1 skipped (315)`, `Tests 2375 passed | 16 skipped (2391)`, `Duration 616.68s`. 직전 head(`9421ea75`)과 건수 동일(신규 `it` 추가 없이 기존 5건 내부에 경계 케이스만 보강), skipped 16건 불변.
- **R-21·R-14·병합 권한**: 실제 값·계정·오더 식별자·요청/응답 본문·절대경로 미기재. 운영 DB·호출 없음. 병합은 Jaison 소관, Aiden은 증분 diff 확인 후 승인 권고. 마이그레이션 운영 적용은 Edward R-14 승인·211 런북 별개.
- **후속**: 새 head `gh pr checks 1575` 원문 인용 → Aiden 증분 확인 → Jaison 병합. PR2·PR3은 병합 후 진행.

## [2차 배포 반영 — 충돌 해소·재채번] (2026-11-30, Baker)

- **근거**: Jaison [#1566](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1566#issuecomment-7265231946) 지시, Aiden [#1364](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1364#issuecomment-7264084151) — Edward 승인 B안(11/30 1차 배포 유지, 본 건은 12/1 중 2차 배포·DB 먼저 → 앱).
- **병합 커밋**: `28560b275010b7c1fb5b841e4a9fd4b7ae8cf5ac` — `origin/TeamB_Dev` `4caaf0a66`을 PR1 브랜치에 병합(force-push 없음, 새 커밋), PR #1575 head 갱신. PR 상태 `MERGEABLE`.
- **재채번**: `20261127090000` → `20261130090000`, `20261127090100` → `20261130090100`. 근거: 운영 적용 최신 `20261128090000` 이후, `origin/main`·`origin/develop`·`origin/TeamB_Dev` 및 원격 브랜치에 `20261130…` 선점 0건. 단위 테스트 상수·Ds-11·회귀 체크리스트·본 문서 참조를 동일 번호로 동기화.
- **충돌 해소**: `docs/02_Analysis/ds11/Ds_11_03_Orders_Warehouse.md` 1건 — PR1의 v8 저장 경로와 TeamB_Dev의 B-403 실행 권한 정렬 서술을 한 줄에 함께 보존(내용 손실 0).
- **검증(로컬)**: 정적 6/6 pass(`09:38:56 KST`), 실DB 값 단언 5/5 pass(`09:39:34 KST` — 로컬 컨테이너에 마이그레이션 2건만 임시 적용 후 실행, 종료 시 v7 재적용 + 컬럼 DROP으로 원복; 컬럼 0건·이력 322행·함수 본문 v7 확인, `db reset` 없음). `check:ds11`·`check:lrtm`·`check:doc-links`·`check:evidence` 모두 exit 0.
- **CI**: 첫 실행은 `Regression Tests` fail(원인: Docker registry `Data limit exceeded` + `54324` 포트 충돌 — 코드 아님); `gh run rerun 46330318779 --failed` 후 **8/8 pass**(`09:57:04 KST`, Regression Tests 10m45s). 원문은 이슈 완료 보고에 인용.
- **R-21·범위**: branch 추가 줄 `A=0 / B=14`(모두 마이그레이션 번호·파일명), 커밋 메시지 `A=0 / B=0`; 게시 전 text `A=0 / B=0`. `git diff --name-only origin/TeamB_Dev...HEAD` = **8건**(마이그레이션 2 · 타입 1 · 테스트 2 · 문서 3).
- **적용 계획서 갱신안**: `scratch/b399_pr1_2nd_deploy_application_plan_20261130.md`(비공개, 2차 배포 DB→앱·BK-B399-0/1/2·V-01~V-05·롤백 v8→v7·컬럼 잔존·검증 항목). 운영 값 미기재, 전달은 Jaison 지시 경로 대기.
- **제약**: 운영 DB 접속·적용 0, `db reset` 0, TeamB_Dev 직접 병합 0. PR2 코드는 `status:ready` 확인 전까지 미착수. PR2 담당 지정은 Jaison/JSJung 소관(Aiden 요청 사항).

## [작업 결과 — PR2 구현·검증] (2026-11-30, Baker)

- **지시**: Jaison [#1566 코멘트](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1566#issuecomment-7266732101) PR2 착수, Aiden `status:ready` 승인, Baker [시작 보고](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1566#issuecomment-7266749360), 12/1 오전 병합 목표. 착수 시 라벨 `status:in-progress` → `status:review` 전환(문서 커밋 전 완료).
- 코드 커밋: `805ac8f4e270cb0e9d65fb11bdef639fe9d15589` — 브랜치 `feature/teamb-task-b399-pr2-shipper-company-ui`, base `origin/TeamB_Dev` `3fa54f467`.
- **구현 범위([설계 확정] 전체)**: 수기 모드에서만 `shipper_company` 컨트롤 렌더(`*` 필수), 4로케일 신규 키, UPS + 수기 빈 값 차단(공용 Zod·서버 액션), auto=화주명 결정값 / manual=저장 원문 + 전송 시 `sanitizeComma`, `SHXK_SHIPPER_COMPANY` 환경변수 경로·warn·정의·전용 테스트 제거, 사전검증 구조 방어 이관(#1562), edit-log 3곳·수정 모드 값 복원, `updateOrder` 모드 미전달 시 키 제외로 기존값 보존. 상한 200자는 **추정값**으로 Ds-11에 명기. 실호출은 PR3.
- **R-09 test-first**: 구현 전 동일 5개 파일 → **4 files failed / 27 tests failed, 23 passed (총 50)**. 구현 후 → **5 files / 50 tests passed**. 증적은 저장소 밖 세션 임시 파일에 보관.
- **전체 회귀**: `npm run test:regression` → `Test Files 31 failed | 293 passed | 1 skipped (325)`, `Tests 49 failed | 2264 passed | 131 skipped (2444)`. 실패 49건은 모두 실DB 자격 증명이 없는 작업트리의 통합 테스트(`NEXT_PUBLIC_SUPABASE_ANON_KEY`·`SUPABASE_SERVICE_ROLE_KEY` 부재)이며 PR2 계약 단위 실패 0건. 실DB 값 단언은 PR1 증적(5/5)을 근거로 유지.
- **정적 검사**: `check:ds11`·`check:lrtm`·`check:doc-links`·`check:evidence` 4종 OK. `check:lrtm` 신규 미등재 0(신규 테스트 4건 회귀 항목 등재), 신규 유령 경로 0(B-397 문서의 제거된 테스트 경로 표기를 정리).
- **타입 회귀**: `npx tsc --noEmit` 223건 — PR1 worktree 기준 223건과 동일, 변경 파일 언급 0건(신규 오류 0).
- **R-21·R-14**: branch 추가 줄 `A=0 / B=2`(마이그레이션 파일명·번호 인용), 커밋 메시지 `A=0 / B=0`. 게시 전 text 점검은 완료 보고 초안 작성 후 수행. 운영 DB·`db reset`·실제 SHXK 호출·TeamB_Dev 직접 병합 모두 0.
- **후속**: PR 생성 → `gh pr checks` 원문 인용 → Aiden R-01 검토 → Jaison 병합(12/1 오전 예정). 2차 배포 계획서는 비공개 경로로 전달(적용 후 카탈로그 재확인 항목 포함). PR3은 승인 후 로컬 `createorder` 1회만 수행.

### [PR2 PR·CI·보고] (2026-11-30 12:1x KST)

- **PR**: [#1611](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1611), base `TeamB_Dev`, head `88edc60e2`, `Refs #1566`(`Closes` 없음), 변경 파일 **47건**. 커밋 2건: 코드·테스트 `805ac8f4e`, 결과 문서 `88edc60e2`.
- **CI**: `gh pr checks 1611` 최종 head **8/8 pass**(Regression Tests 11m7s, Type Check 1m53s, 나머지 advisory pass). 원문은 이슈 완료 보고에 인용.
- **보고**: 이슈 완료 [7267645615](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1566#issuecomment-7267645615) — 게시 전 R-21 text `A=0 / B=0`. 라벨은 `status:review` 유지(Jaison 병합 소관).
- **일정 공유**: Baker 가용 시간(11:00 KST) 이후 CI 대기로 12:1x KST에 완료 보고를 게시했고, 완료 보고에 리스크를 명시했다. 12/1 오전 병합 목표는 PR·CI 준비 완료 상태로 유지(추정).
- **비공개 전달**: 2차 배포 적용 계획서 갱신안(로컬 `scratch/`)에 Aiden R-01 권고 반영 — V-06 적용 후 카탈로그 재확인(`pg_proc`·`proacl`/`information_schema.routines`·스키마 캐시) 추가. Issue·PR·저장소에 게시하지 않음(R-21).

### [병합 전 정정 — R-01 권고 반영] (2026-11-30, Baker)

- **지시**: Jaison [#1611 코멘트](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1611#issuecomment-7268302618), 근거 Aiden [R-01](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1611#issuecomment-7267697433) 비차단 권고 1·2·3. 병합 전 **새 커밋 1건**, force-push 없음.
- **권고 3 (픽스처 이메일)**: `git diff origin/TeamB_Dev...HEAD`의 추가 줄 전수 확인 결과 이메일 형태 토큰 **2건** — 1건은 이미 가상 도메인, 나머지 1건을 `.invalid` 도메인으로 교체. 단언·로직 변경 0건. 명령 형태만 보고하며 값은 인용하지 않는다.
- **권고 1 (PR3 이관)**: 수기 값 수용, 200자 상한(**추정값**), 한글·특수문자 포함 화주명 결정값 수용을 Jaison 승인 후 PR3 로컬 실호출 1회로 확인한다. 본 PR에서는 외부 호출을 하지 않는다.
- **권고 2 (배포 계획 반영)**: 외부 호출 없이 `previewShxkPayload`로 auto 1건·manual 1건의 `shipper_company` 비공백을 확인하는 **V-07**을 2차 적용 계획서에 추가(비공개). 실제 값·본문은 기록하지 않는다.
- **검증**: 변경된 테스트 파일과 PR CI를 재확인하고 `gh pr checks 1611` 원문을 PR 한 줄 보고에 인용. R-21은 신규 head 기준으로 재점검한다.

## [작업 결과 — PR3 mock·단위 회귀 / 거절 분류] (2026-11-30 17:1x KST, Baker)

- **지시**: Jaison `#1566` [7271398255](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1566#issuecomment-7271398255) — ① 거절 사유 분류를 비공개 파일로 작성 후 이슈에는 "작성 완료"만, ② 잔존 여부 한 줄(외부 조회 금지), ③ 발송회사명 외 항목이면 채움 의견을 같은 파일에, ④ 추가 실호출 금지·재호출은 JSJung 새 승인 후, ⑤ PR3는 mock·단위 검증과 R-10 증적 준비.
- **실호출 상태(기존)**: 승인된 manual `createorder` 1회 실행(HTTP 200, `success=0` 업무 거절), `removeorder` 0회(등록 실패로 정리 대상 없음), auto 0회. 재호출 0건.
- **거절 분류**: 비공개 파일 `scratch/b399_pr3_manual_rejection_classification_20261130.md`(b399-pr2 워크트리)에 기재. 결론 **기타(외부 거절, 원인 미확정)** — `validateShxkPayload` 0건, 전송 길이 198(<추정 상한 200), 쉼표 제거 적용, 메시지 길이 61이 기존 실측 서명 49/51/92/132와 불일치. 발송회사명 귀속도 배제 불가하나 긍정 근거 없음. 더미 `reference_no` 29자·가상 이메일 등 발송회사명 외 후보의 채움 의견도 동일 파일에 포함. 이슈에는 원문·값·식별자 없이 [7271472240](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1566#issuecomment-7271472240)로 "작성 완료" + 잔존 한 줄만 게시(사전 점검 `A=0 / B=0`).
- **PR3 코드**: 브랜치 `feature/teamb-task-b399-pr3-shipper-company-regression`, base `origin/TeamB_Dev` `0b4e1ab38`. 신규 테스트 `tests/unit/ups/task-b399-pr3-preview-payload-regression.test.ts` 10건(TC-PR3-01~10: 쉼표·trim·한글/특수문자·200 경계·201 초과·auto 폴백·외부 호출 0·미리보기↔등록 일치) + 회귀 항목 문서 1건. 구현 코드 변경 0건.
- **검증**: 신규 파일 **1 file / 10 tests passed**(2.67s). 전체 회귀 `Test Files 31 failed | 294 passed | 1 skipped (326)`, `Tests 49 failed | 2274 passed | 131 skipped (2454)`, `Duration 1162.14s` — PR2 baseline 대비 passed +1 파일·+10 테스트, 실패 49건 동일(실DB 의존 통합 테스트), 신규 실패 0. `npx tsc --noEmit` 223건(baseline 동일, 신규 파일 언급 0). `check:ds11`·`check:lrtm`·`check:doc-links`·`check:evidence` 4종 OK.
- **R-10**: 저장소 밖 비공개 증적에 서버 액션 경로 값 단언 10건·회귀 수치 보관. UI 변경 없어 화면 캡처 항목 없음(PR2 단위 증적 유지). 운영 DB·운영 SHXK 호출·`db reset`·TeamB_Dev 직접 병합 0.
- **후속**: PR 생성 → CI → Jaison/Aiden 검토. 재실호출은 JSJung 새 승인 전까지 하지 않음.
