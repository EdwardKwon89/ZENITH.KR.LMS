# TASK-B-434 | 패키지별 입고 스캔 라벨 출력 — 오더번호+패키지 순번 코드 (설계 의견)

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1740](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1740) (`type:feat`, `priority:p2`, `team:b`, `status:draft`, 선행: EPIC #1689) |
| **담당 / 검증 (R-01)** | Worker: Gale · Auditor: Jaison (범위·검토), Aiden / Edward (설계 확정) |
| **착수** | `Wed Dec  9 09:25:53 KST 2026` (`date` 출력 그대로) |
| **브랜치** | `feature/teamb-task-b434-pkg-scan-label-design` (`origin/TeamB_Dev` `4af14c04b` 기준) |
| **워크트리** | `agent-worktree-init.sh gale` 전용 워크트리 |
| **초판 커밋** | `8a10b4741` (설계 의견 초판 작성) |
| **1차 보완 커밋** | `6a93fde2c` (보완 A~E 반영) |
| **2차 보완 커밋** | `3957df8f1` (보완 F 반영) |
| **상태** | 📝 설계 의견 제출 (`status:draft` — Aiden 검토 보완 G·H 반영 및 코멘트 재게시 완료, Aiden/Edward 설계 확정 전 구현 금지) |
| **단계 범위** | **설계 의견만.** Aiden 확정(`status:ready`) 전 구현 코드·마이그레이션 작성 금지 |

## 채번 메모

- `./scripts/next-task-number.sh B` 실행 결과는 `TASK-B-436`을 반환했습니다(Issue #1740·#1741 제목이 이미 생성되어 있어 최댓값+1 산출).
- `git ls-tree -r --name-only origin/TeamB_Dev .agent/tasks | grep TASK-B-434` 결과 기존 파일 없음(`확인함`)을 확인하고, Jaison 착수 지시서에 고정된 **`TASK-B-434`** 번호를 사용합니다.

## 목표 (Issue #1740 본문 기준)

창고 작업자가 입고 때 패키지에 붙은 라벨의 코드를 스캔하면 오더와 패키지가 함께 식별된다. 이를 위해 시스템이 패키지별 입고 라벨을 출력할 수 있다. 웹 입고와 앱 입고(EPIC #1689)가 같은 코드를 쓴다.

## 판정 기준 (목표 상태, 값 단언 — Issue #1740 본문 그대로)

- 다패키지 오더에서 패키지마다 서로 다른 스캔 코드가 출력된다(출력물과 코드의 일치).
- 스캔 코드 하나로 오더와 패키지가 함께 식별되고, 같은 오더의 다른 패키지와 구분된다.
- 기존 오더번호·Local Tracking No 스캔은 기존대로 오더를 찾는다(무회귀).
- 패키지를 추가·삭제해도 이미 출력된 다른 패키지의 코드는 바뀌지 않는다.
- 라벨 출력 대상 역할은 설계에서 목표 상태 표(허용/거부)로 확정하고 값 단언으로 검증한다.

## 전제조건 및 준수 규칙

- **설계 확정 전 구현 금지**: `status:draft` 상태에서 `src/`·`supabase/`·`scratch/` 변경 0건 유지.
- **R-21**: 목표 상태·판정 기준·코드 위치(파일:줄)만 기재. 현재 코드의 권한·가드 실측 상세 및 운영 데이터·로컬 사용자 경로 미기재.
- **R-20**: 현재 환경에 GitNexus MCP 도구가 없어 미사용 사유 명시 및 `git grep`·파일 직접 읽기로 호출부 전수 재검증.
- **R-11 · R-12**: API/서버 액션 및 DB 스키마 변경은 설계 승인 후 구현 PR에서 `Ds_11_03_Orders_Warehouse.md`와 동시 갱신.
- **R-14**: 운영 DB 접속 금지. 로컬 `db reset`·서버 재기동 없음(설계 의견 단계).

## DoD 체크리스트 (설계 의견 단계)

- [x] 1. Issue #1740 설계 의견 8개 항목 전체에 대해 선택안 + 대안 + 선택 근거 한 줄 작성
- [x] 2. 변경 파일·함수 목록, 마이그레이션 계획(파일 수·멱등·롤백 SQL), 값 단언 테스트 계획, Ds-11 갱신 범위 포함
- [x] 3. TASK-B-424 v0.5(#1689) 및 TASK-B-435(#1741)와의 범위 분담·구현 선행 순서 명시
- [x] 4. 판정 기준 5개 항목을 그대로 복사하고 각 기준별 값 단언 검증 테스트 1:1 매핑
- [x] 5. 라벨 출력 대상 역할을 목표 상태 표(허용/거부·확정 대기)로만 기재 (R-21 §2 준수)
- [x] 6. 게시 전 `r21_precheck.sh text` `A=0` 확인 및 Issue #1740 새 코멘트 게시 후 구 코멘트 삭제(R-21 §4 준수)
- [x] 7. Jaison 1차 보완(A~E) 및 2차 보완(F: 직접 삽입 경로 14개 파일 21곳 전수 조사·CI 통합 테스트 확인·`BEFORE INSERT` 트리거 제안) 반영 완료
- [x] 8. Aiden 검토 3차 보완(G: `tr_zen_orders_updated_at` 동작 및 `updated_at` 사용처 전수 확인 · H: 카운터 위치 3안 비교 및 `(B) 별도 소형 테이블 zen_order_package_seq` 전환 · B-435 `(order_id, package_seq)` 선행 의존 명시) 반영 완료
- [x] 9. `src/`·`supabase/`·`scratch/` 변경 0건 확인 후 본 task file만 단독 커밋

---

## [설계 의견]

재게시 시각: `Wed Dec  9 10:47:02 KST 2026` (`date` 출력)

설계 확정은 Aiden/Edward입니다. 설계 확정(`status:ready`) 전 구현 코드는 작성하지 않습니다.
- 사실 구분: 직접 실행·확인한 사항은 `확인함`, 설계 판단·유추는 `추정`, 아직 확정·검증되지 않은 항목은 `미확인`으로 표기했습니다.
- 용어 구분: 엑셀 일괄 등록 시트의 입력 열은 **「시트 `package_seq`」**, `zen_order_packages` 테이블에 신설하는 영속 순번 열은 **「DB `package_seq`」**로 구분해 기재합니다.
- R-20(영향도 분석): 현재 세션에 GitNexus MCP 도구가 없어 **GitNexus 미사용, `git grep`·파일 직접 읽기로 대체·재검증함**(`확인함`).
- R-21: 본 문서에는 **목표 상태·판정 기준·코드 경로(파일:줄)**만 기재했습니다. 현재 코드의 역할별 권한·가드 실측 상세는 **「실측 완료, 상세 비공개」**로 갈음합니다.

---

### 1. 코드 구성 (`오더번호-순번`, 부여 시점·불변성, DB `package_seq` 및 시트 `package_seq` 정합, `updated_at` 영향·카운터 위치 비교)

- **선택안**: 스캔 코드는 **`{order_no}-{package_seq}`** (예: `ZEN-2026-000123-1`, `ZEN-2026-000123-2`, 1부터 시작하는 양의 정수, 0 패딩 없음 — EPIC #1689 JSJung 확정 형식과 일치). `zen_order_packages` 테이블에 **DB `package_seq`** (`INT NOT NULL`) 열과 `UNIQUE (order_id, package_seq)` 제약을 두고, **오더 생성(`create_order_atomic` RPC, `supabase/migrations/20261205010000_task_b421_country_origin_alpha2.sql:300`) 시 `createOrder` payload의 패키지 배열 순서대로 `1..N`을 부여**합니다(`확인함`: 현재 `zen_order_packages`에는 DB `package_seq` 열이 없고, 미사용 nullable 열인 `ref_seq`만 `src/types/supabase.ts:2469`에 존재하며 저장 시 채워지지 않음).
  - **엑셀 일괄 등록 시트 `package_seq`와의 관계(`확인함`)**: `bulkCreateOrders`(`src/app/actions/operations/bulk-orders.ts:167`)에서 시트 `package_seq`(`bulk-orders.ts:152,205~206`)는 패키지 시트 행과 아이템 시트 행을 묶는 **파일 내부 조인용 입력 키**일 뿐이며, `mapExcelRowToPackageInput`(`bulk-orders.ts:68~94`) 반환 객체에는 포함되지 않아 `createOrder` payload로 전달되지 않고 버려집니다(`확인함`). 따라서 **DB `package_seq`는 `createOrder` payload의 패키지 배열 순서로 `1..N` 부여하며, 시트 `package_seq`(예: `1, 3, 5` 등 비연속·임의 값)는 아이템 연결용 입력 키일 뿐 DB `package_seq` 값과 무관합니다.** *(참고: `orderPackageSchema`에 수정 폼 순번 전달용 필드를 두더라도 `create_order_atomic` 신규 생성은 입력 필드와 무관하게 배열 순서 `WITH ORDINALITY` `1..N`만 사용합니다.)*
  - **오더 수정(`updateOrder`, `src/app/actions/operations/orders.ts:280`) 시 순번 승계 시점**:
    1. **삭제 이전 승계 맵 구성**: `updateOrder`가 `measuredById` 맵을 패키지 삭제(`deletePackagesByOrderId`, `orders.ts:461`) **이전**인 `orders.ts:439~452`에서 `existingPackages`로 미리 구성하는 것과 동일한 패턴(`확인함`)으로, **삭제 이전에 `seqById = Map<pkg.id, pkg.package_seq>` 승계 맵을 먼저 구성**합니다.
    2. **신규 패키지 번호 부여**: 수정 폼에서 기존 `pkg.id`가 승계 맵에 있는 패키지는 원래 DB `package_seq`를 그대로 부여하고, **`id`가 없는 신규 패키지는 오더별 순번 카운터에서 단조 증가한 다음 번호를 부여하며 삭제된 패키지의 번호는 재사용하지 않습니다.**
    3. **재삽입 후 코드 불변**: `deletePackagesByOrderId` 후 `insertPackage`(`orders.ts:482`)로 **패키지 행 UUID(`id`)가 새로 생성되어 재삽입되더라도, 승계된 DB `package_seq`가 그대로 저장되므로 `{order_no}-{package_seq}` 스캔 코드는 불변**입니다.
  - **보완 G — `zen_orders.updated_at` 트리거 동작 및 영향 분석 (`확인함`/`추정`)**:
    1. **트리거 본문 확인 (`확인함`)**: `supabase/migrations/20260522000100_fix_zen_orders_updated_at.sql:10~24`의 `tr_zen_orders_updated_at`은 `zen_orders` 테이블의 `BEFORE UPDATE FOR EACH ROW` 트리거이며, 실행 함수 `handle_zen_orders_updated_at()`는 조건 분기 없이 **`NEW.updated_at = now(); RETURN NEW;`** 만 수행합니다(다른 열은 건드리지 않으나, 어떤 열이든 `zen_orders` 행을 `UPDATE`하면 무조건 `zen_orders.updated_at`이 현재 시각으로 덮어써짐을 `확인함`).
    2. **`updated_at` 코드·테스트 사용처 전수 분류 (`git grep -n "updated_at" origin/TeamB_Dev -- src` 총 195건 및 `-- tests` 총 35건 전수 대조 — `확인함`)**:
       - `src/` 195건 중 자동 생성 타입 정의(`src/types/supabase.ts` 129건, 기타 도메인 타입 6건)가 135건, 비오더 테이블(요율·마스터·트래킹·주소록·파라미터·클레임·통관 등) 조회/갱신이 58건, `zen_order_packages.updated_at` 갱신이 1건(`orders.ts:1152`), `zen_orders.updated_at` 직접 갱신이 1건(`OrderRepository.updateHeader` `src/lib/repositories/order.repository.ts:136`)입니다(`확인함`).
       - **`zen_orders.updated_at`을 정렬·화면서식 표시·비교에 사용하는 곳은 `src/` 전체에서 0건**입니다(`확인함` — 오더 목록 `OrderRepository.findList` `:88~97,121`은 `updated_at`을 select하지 않고 `created_at` 내림차순만 사용함).
       - `tests/` 35건 중에서도 **`zen_orders.updated_at`을 값 단언하는 단위·통합 테스트는 0건**입니다(`확인함` — `tests/unit/ups/def123-tracking-no-sync.test.ts:167`은 `zen_tracking_configs`, `tests/unit/tracking/tracking-dashboard.test.tsx`는 트래킹 목록 mock, `tests/integration/task-b360-excel-export.test.ts:160` 및 `tests/unit/db/*`·`tests/unit/migrations/*`는 `auth.users` 픽스처임).
    3. **영향 결론 (`확인함`/`추정`)**: 현행 앱 화면·정렬·회귀 테스트만 놓고 보면 패키지 삽입이 `zen_orders.updated_at`을 갱신하더라도 당장 깨지는 기능이나 테스트는 없습니다(`확인함`). **그러나 의미론·운영 관점에서는 문제가 있습니다(`추정`)** — ① 마이그레이션 백필이나 픽스처·시드에서 과거 오더에 패키지를 삽입/동기화할 때 오더 헤더가 수정되지 않았음에도 `zen_orders.updated_at`(상태 변경 시각 추적 목적으로 도입된 열 — 마이그레이션 1행 주석 `확인함`)이 일괄 현재 시각으로 오염되고, ② 다패키지 삽입 시 패키지 행마다 부모 `zen_orders` 행에 불필요한 `UPDATE` + `tr_zen_orders_updated_at` 재실행(dead tuple)이 반복되기 때문입니다. 따라서 아래 **보완 H에서 카운터를 별도 소형 테이블로 분리하는 (B)안으로 전환해 오더 행을 불변으로 유지**합니다.
  - **보완 H — 순번 카운터 위치 3안 비교 (제안 — 확정은 Aiden·Edward)**:

    | 비교 항목 | (A) 지금 안 (`zen_orders.last_package_seq` 열 UPDATE) | **(B) 별도 소형 테이블 (`zen_order_package_seq`, 제안 선택안)** | (C) `MAX(package_seq) + 1` (카운터 없음) |
    |:--|:--|:--|:--|
    | **요지** | `zen_orders`에 `last_package_seq` 열을 두고 패키지 `BEFORE INSERT` 트리거가 부모 오더 행을 `UPDATE` | 오더당 1행 소형 테이블 `zen_order_package_seq(order_id UUID PK REFERENCES zen_orders(id) ON DELETE CASCADE, last_seq INT NOT NULL)`을 두고 트리거가 `INSERT ... ON CONFLICT (order_id) DO UPDATE` 수행 (선례: `zen_billing_statement_seq` `20261119090000_task_b359_billing_statement_db.sql:12,139` `확인함`) | 별도 열·테이블 없이 부모 `zen_orders` 행을 `FOR UPDATE`로 잠근 뒤 `COALESCE(MAX(package_seq), 0) + 1` 조회 |
    | **구현 비용** | 낮음 (컬럼 1개 + 트리거 1개) | **낮음** (4줄 소형 테이블 1개 + 동일 트리거 1개, 앱 코드 추가 0줄) | 낮음 (트리거 1개) |
    | **오더 `updated_at` 영향** | **영향 있음(`추정`)** — 패키지 삽입·백필 동기화마다 `tr_zen_orders_updated_at`이 발동해 `zen_orders.updated_at` 갱신 및 부모 행 MVCC 버전 증가 | **영향 없음 (오더 행 완전 불변)** — `zen_orders`를 전혀 `UPDATE`하지 않으므로 `updated_at` 보존 | 영향 없음 (`SELECT ... FOR UPDATE` 잠금만 사용 시 `BEFORE UPDATE` 미발동 `추정`) |
    | **삭제 번호 비재사용** | **만족** (전량 삭제 후 재추가 시에도 이전 `last_package_seq` 이후 번호 부여) | **만족** (패키지 행이 전량 삭제되어도 `zen_order_package_seq.last_seq`가 유지되어 삭제 번호 재사용 불가; 오더 자체 삭제 시에만 `ON DELETE CASCADE` 정리) | **불만족** — 마지막 패키지(또는 전량) 삭제 후 새 패키지 추가 시 삭제된 번호가 다시 부여되어 판정 기준 4 위반 |
    | **동시 삽입 직렬화** | 만족 (`zen_orders` 행 잠금 직렬화) | **만족** (`zen_order_package_seq`의 `order_id` PK `UPSERT` 행 잠금으로 오더별 원자적 직렬화, 오더 헤더 수정과 잠금 경합도 분리) | 만족 (`zen_orders` `FOR UPDATE` 행 잠금 필요) |
    | **마이그레이션 파일 수·롤백** | 파일 1개 / `DROP COLUMN` 롤백 | **여전히 파일 1개 유지** / `DROP TABLE IF EXISTS public.zen_order_package_seq`로 오더 테이블 `ALTER` 없이 더 깔끔하게 롤백 | 파일 1개 / 트리거만 `DROP` |
    | **목표 RLS·소유 팀** | 트리거 함수가 정의자 권한(`SECURITY DEFINER`, 고정 `search_path`)으로 카운터 열만 갱신 | **신규 테이블 RLS 활성 + 정책 미생성(직접 접근 전면 차단)**, 트리거 함수만 정의자 권한으로 카운터 갱신(`zen_billing_statement_seq` 선례와 동일 목표 상태, R-21 §2) · **소유: Team B (본 Task B-434)** | 추가 테이블·열 없음 |

    - **판정 한 줄**: **요구사항(삭제 번호 비재사용 · 동시 수정 충돌 방지 · 오더 `updated_at` 불변)을 모두 만족하는 안은 `(B) 별도 소형 테이블`뿐입니다.**
    - **선택안과 이유**: **`(B) 별도 소형 테이블(zen_order_package_seq)`을 선택안으로 제안**합니다. 마이그레이션 파일 1개·구현 비용은 (A)와 사실상 같으면서도 `zen_orders` 헤더 테이블 스키마와 `updated_at` 타임스탬프를 전혀 오염시키지 않고, 이미 검증된 저장소 선례(`zen_billing_statement_seq`: RLS 활성+정책 없음+정의자 권한 원자 `UPSERT`)를 그대로 재사용할 수 있기 때문입니다.
  - 오더 취소(`OrderStatus.CANCELED`, `src/types/orders.ts:18`) 및 상태 복원(`cancelInbound`, `src/app/actions/operations/warehouse.ts:421`)은 `zen_orders.status`만 바꾸므로 DB `package_seq`는 불변입니다(`확인함`).
- **대안**: 기존 `zen_order_packages.ref_seq` 열(`supabase/migrations/20260614000600_ups_007_existing_tables_extend.sql:29`)을 재활용하거나 DB 저장 없이 조회 시점 정렬 순서(`idx + 1`, `src/app/[locale]/(dashboard)/orders/[orderId]/page.tsx:266` 방식)로 동적 계산하는 안(및 카운터 위치 대안 `(A)`·`(C)`).
- **선택 근거**: 동적 `idx + 1` 및 `(C)`는 패키지 삭제 시 코드 불변성(판정 기준 4)을 위반하고, `(A)`는 부모 오더의 `updated_at`을 부수 갱신하는 반면, DB `package_seq` + `(B) 별도 소형 카운터 테이블`은 불변성·동시성·오더 행 무결성과 EPIC #1689/B-435의 `(order_id, package_seq)` 키 정합을 모두 충족하기 때문입니다.

---

### 2. 코드 형식·인쇄물 (1D vs QR, 라벨 규격·프린터·스캐너 판독성)

- **선택안**: **1D 바코드(`Code128`, 기존 의존성 `react-barcode` `^1.6.1` 재사용 — `package.json:51` `확인함`) + 사람이 읽는 텍스트(`{order_no}-{package_seq}`, `패키지 {순번}/{전체수}`, 수취인 국가·화주명 요약)** 구성으로 하고, 인쇄물은 **브라우저 기본 인쇄(`window.print()` + `@media print`) 기반 전용 인쇄 뷰**로 제공하되 **기본 레이아웃은 `100mm × 100mm`(4×4 인치 감열 라벨 겸 A4 일반 프린터 페이지당 1패키지 출력 호환, `BarcodeLabelView` `src/components/master-orders/MasterPrintTools.tsx:113` 규격과 동일)**로 구성합니다.
- **대안**: **QR 코드**(신규 QR 생성 라이브러리 추가 또는 `@react-pdf/renderer` `src/components/documents/ShippingLabelPDF.tsx:4` 기반 A4 PDF 다운로드 전용)로 출력하는 안.
- **선택 근거**: 웹 창고 입고(`InboundProcessForm.tsx:235`)에서 흔히 쓰이는 **1D 레이저/CCD USB 핸드 스캐너는 QR(2D)을 읽지 못하는 기종이 있는 반면, Code128은 웹 1D/2D USB 스캐너와 안드로이드 산업용 PDA 스캐너·카메라 모두 판독 가능**하고 `ZEN-2026-000123-1`(약 17자 ASCII) 길이에서 막대 밀도가 여유로우며 외부 의존성 추가(R-06·vendor 검증)도 없기 때문입니다(`추정`).
  - **기기 미정 항목 및 확정 시점(`미확인`)**: 실제 창고 라벨 프린터 용지 규격(예: `100×100mm`, `100×60mm`, A4 라벨지)과 앱 스캔 기기(전용 스캐너 탑재 PDA vs 스마트폰 카메라)는 EPIC #1689 본문 기준 고객 미정(`미확인`)이므로, CSS 인쇄 규격을 상수로 분리해 두고 **B-424 단계 C 현장 기기 시험 시점에 최종 크기를 확정**합니다.

---

### 3. 출력 시점·주체·경로 및 역할별 목표 상태 표

- **선택안**: **패키지(입력 1줄)당 라벨 1장**(`physical_box_count`·`packing_count`와 무관하게 1장 — EPIC #1689 확정 사항 2·6 반영)을 출력하며, 출력 경로는 다음 **3곳**에 둡니다:
  1. **오더 등록 직후**: `OrderRegistrationForm.tsx:1000,1024`에서 등록 성공 시(특히 배송방식 `PICKUP` 오더는 즉시 출력 확인 안내 표시, 그 외 오더도 즉시 출력 선택 가능)
  2. **오더 상세 화면(상시 재출력·다패키지 일괄/개별 출력)**: 일반 오더 상세(`src/app/[locale]/(dashboard)/orders/[orderId]/page.tsx`) 및 UPS 오더 상세(`src/app/[locale]/(dashboard)/orders/[orderId]/ups-detail/page.tsx`)에 「입고 스캔 라벨 출력(전체 패키지 일괄 / 패키지별 재출력)」 버튼 제공 (`@media print`의 `break-after: page`로 다패키지 1회 클릭 일괄 인쇄)
  3. **창고 입고 화면(현장 재출력)**: `InboundProcessForm.tsx:361`의 조회된 패키지 카드에서 라벨 훼손·미부착 화물 도착 시 창고 작업자가 즉시 패키지 라벨을 출력할 수 있는 보조 버튼 제공
- **대안**: 별도 출력 모달/전용 인쇄 라우트 없이 오더 상세 화면의 무역 서류 섹션(`orders/[orderId]/page.tsx:605`, `ups-detail/page.tsx:244`)에만 PDF 다운로드 버튼 1개를 두는 안.
- **선택 근거**: 화주가 등록 직후 바로 인쇄해 박스에 부착하는 동선(#1689 §2-1)과 창고 현장에서 라벨 누락 화물을 즉시 재출력하는 동선을 모두 끊김 없이 지원하고, 브라우저 인쇄 미리보기에서 일반 A4 프린터와 라벨 프린터 모두 즉시 출력·PDF 저장이 가능하기 때문입니다.

#### 라벨 출력 대상 역할 — 목표 상태 표 (제안 — 확정은 Aiden·Edward, `src/lib/auth/rbac.ts:8` `USER_ROLES` 기준, R-21 §2)

| 역할 (`USER_ROLES`) | 자기(소속) 오더 라벨 출력 | 타 조직·타인 오더 라벨 출력 | 비고 (목표 판정 기준) |
|:--|:--:|:--:|:--|
| `ZENITH_SUPER_ADMIN` · `ADMIN` · `MANAGER` | **허용** | **허용** | 플랫폼 관리자 3역할 — 전체 오더 라벨 출력·재출력 |
| `AGENCY` | **허용** (자기 등록 또는 소속 화주 오더 한정) | **거부** | `agency_org_id = 본인 org_id` 또는 `zen_agency_shippers` 활성 연결 화주 오더만 |
| `SHIPPER` · `CORPORATE` · `AGENCY_SHIPPER` | **허용** (자기 조직 오더 한정) | **거부** | `shipper_id = 본인 org_id` 오더만 |
| `INDIVIDUAL` | **허용** (본인 생성 오더 한정) | **거부** | `created_by = 본인 user.id` (또는 본인 `shipper_id`) 오더만 |
| `SUB_ADMIN` | **확정 대기 — Aiden·Edward 판단** | **확정 대기 — Aiden·Edward 판단** | 상위 대리점 관리 역할 해당 여부 판단 대상 |
| `OPERATOR` | **확정 대기 — Aiden·Edward 판단** | **확정 대기 — Aiden·Edward 판단** | 창고·운영 업무 해당 여부 판단 대상 |
| `CARRIER` | **확정 대기 — Aiden·Edward 판단** | **확정 대기 — Aiden·Edward 판단** | 운송사 역할 라벨 출력 필요 여부 판단 대상 |
| `CUSTOMS_BROKER` | **확정 대기 — Aiden·Edward 판단** | **확정 대기 — Aiden·Edward 판단** | 관세사 역할 라벨 출력 필요 여부 판단 대상 |
| `DELIVERY_AGENT` | **확정 대기 — Aiden·Edward 판단** | **확정 대기 — Aiden·Edward 판단** | 배송 대리점 역할 라벨 출력 필요 여부 판단 대상 |
| `USER` · 미인증 | **거부** | **거부** | 라벨 데이터 조회·출력 거부 |

- 현재 코드의 역할별 접근·가드 상태는 **「실측 완료, 상세 비공개」**로 갈음합니다(R-21 §2).

---

### 4. 스캔 조회 변경 (`오더+패키지` 확장, 오더번호 단독 스캔, `Local Tracking No` 중복 처리)

- **선택안**: `getOrderByBarcodeOrNo(barcodeOrNo)`(`src/app/actions/operations/orders.ts:992`)의 기존 반환 필드를 모두 유지한 채(무회귀), 스캔 매칭 메타 필드 **`scanMatch`**(예: `{ matchType: 'PACKAGE_CODE' | 'ORDER_NO' | 'UUID' | 'LOCAL_TRACKING', matchedPackageId: string | null, matchedPackageSeq: number | null, isAmbiguousPackages: boolean, candidatePackageIds: string[] }`)를 확장 반환합니다. 해석 순서는 다음과 같습니다:
  1. **UUID 형식** (`orders.ts:997` `확인함`): 오더 전체 매칭 (`matchType: 'UUID'`, `matchedPackageId: null`)
  2. **오더번호 완전 일치** (`zen_orders.order_no = 입력값`, `orders.ts:1007` `확인함`): 오더번호만 스캔한 경우 기존대로 오더를 조회하되 특정 패키지를 자동 확정하지 않고 전체 패키지 목록을 표시 (`matchType: 'ORDER_NO'`, `matchedPackageId: null`). *오더번호 완전 일치를 먼저 검사하므로 `E2E-SEED-001`이나 `ZEN-2026-000001`처럼 하이픈 뒤에 숫자가 오는 기존 `order_no`(`scripts/seed-local.ts:856,889` `확인함`)가 패키지 코드로 오인되지 않습니다.*
  3. **`{오더번호}-{순번}` 패키지 코드 해석**: 완전 일치가 없고 입력값이 `^(.+)-([1-9][0-9]*)$` 패턴이면 앞부분(`baseOrderNo`)으로 `zen_orders.order_no`를 조회한 뒤 해당 오더의 DB `package_seq = 순번` 패키지를 특정합니다 (`matchType: 'PACKAGE_CODE'`, `matchedPackageId: pkg.id`, `matchedPackageSeq: pkg.package_seq`). 오더는 존재하나 해당 DB `package_seq`가 없으면(삭제된 순번·범위 초과) 조용히 오더 전체로 폴백하지 않고 **명시적 미일치(또는 패키지 미존재 오류 코드)**를 반환해 오스캔을 방지합니다.
  4. **`Local Tracking No` (`zen_order_packages.domestic_ref_no`) 조회**: 현재 `.maybeSingle()`(`orders.ts:1018` `확인함`)은 동일 `domestic_ref_no`가 2건 이상일 때 PostgREST 다중 행 오류로 실패할 수 있으므로 **목록 조회**로 바꿉니다.
     - **1개 오더·1개 패키지 일치**: 해당 오더+패키지를 함께 식별 (`matchType: 'LOCAL_TRACKING'`, `matchedPackageId: pkg.id`, `matchedPackageSeq: pkg.package_seq`).
     - **같은 오더 내 여러 패키지가 동일 `domestic_ref_no` 공유**(화주가 합포장/동일 송장번호 입력): 해당 오더를 반환하되 `matchedPackageId: null`, `isAmbiguousPackages: true`, `candidatePackageIds`로 내려 작업자가 화면에서 대상 패키지를 직접 선택하게 합니다.
     - **서로 다른 오더 간 동일 `domestic_ref_no` 중복**: 자동 단건 선택을 금지하고 **중복 후보 오더 안내(선택 요구 또는 명시적 중복 오류 응답)**를 반환합니다.
- **대안**: 기존 `getOrderByBarcodeOrNo`는 그대로 두고 패키지 스캔 전용 신규 액션(`getPackageByScanCode`)을 별도로 분리하는 안.
- **선택 근거**: 웹 입고(`InboundProcessForm.tsx:78`)의 단일 스캔 입력창에서 작업자가 패키지 라벨(`오더번호-1`), 기존 오더번호, 화주 택배 송장(`Local Tracking No`) 중 무엇을 스캔하든 한 번의 호출로 분기 없이 처리하고 기존 호출부의 하위 호환성을 유지할 수 있기 때문입니다.

---

### 5. 기존 오더·구 규칙 오더 (소급 출력 가능 여부·저장값 불변)

- **선택안**: 마이그레이션 시 기존 `zen_order_packages` 행들에 대해 **`ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY created_at ASC, id ASC)`로 DB `package_seq`만 1회 백필**하고 오더별 최댓값을 `zen_order_package_seq` 카운터 테이블에 초기 적재합니다. 기존 오더(`zen_orders`)의 저장값(중량·치수·금액·상태·`order_no`·`domestic_ref_no`·`updated_at` 포함)은 **일절 변경하지 않으며**, 백필 이후 기존 오더도 상세 화면·입고 화면에서 즉시 `{order_no}-{package_seq}` 라벨 출력(소급 출력)이 가능합니다.
- **대안**: 기존 행의 DB `package_seq`를 `NULL`로 두고 신규 등록 오더부터만 라벨 출력을 허용(또는 조회 시점에만 임시 번호 부여)하는 안.
- **선택 근거**: 백필은 기존 화물·정산·오더 타임스탬프 데이터를 전혀 건드리지 않으면서 `NOT NULL` + `UNIQUE (order_id, package_seq)` 무결성을 즉시 확보하고, 진행 중인 기존 오더가 창고에 입고될 때도 동일하게 라벨 재출력·스캔 식별을 쓸 수 있기 때문입니다(B-424·B-435의 「입고 완료 판정·운임 재계산 소급 없음」 규칙과도 충돌하지 않음 — 순번 열 존재 자체는 계산·상태 전이 규칙을 바꾸지 않음).

---

### 6. 영향도 분석 (R-20 — GitNexus 미사용, `git grep` 전수 대체·재검증)

현재 환경에 GitNexus MCP 도구가 없고 로컬 `.gitnexus` 인덱스 디렉토리도 존재하지 않아(`확인함`), R-20 및 착수 지시에 따라 **`git grep` 전수 검색과 실제 파일 읽기로 호출 지점을 전수 확인·재검증**했습니다(구현 Task 발령 전 인덱싱 가능 환경에서 `npx gitnexus analyze` 재확인 권장).

| 구분 | 대상 심볼 / 컴포넌트 | 실존 위치 (`확인함`) | 전수 호출 지점 (`git grep` 확인 결과) | TASK-B-434 영향 판정 |
|:--|:--|:--|:--|:--|
| 입고 스캔 조회 | `getOrderByBarcodeOrNo` | `src/app/actions/operations/orders.ts:992` (re-export: `operations/index.ts:14`, `actions/orders.ts`) | `src/components/warehouse/InboundProcessForm.tsx:78` (1곳) | **변경 대상**: `{order_no}-{seq}` 파싱, DB `package_seq` 반환, `domestic_ref_no` 다중 행 안전 처리 및 `scanMatch` 추가. 기존 반환 구조 상위 호환 |
| 입고 확정·실측 | `confirmInbound` · `saveInboundMeasurements` · `applyPackageMeasurements` | `src/app/actions/operations/orders.ts:1319`, `:1344`, `:1093` | `InboundProcessForm.tsx:122` (`confirmInbound`), `:161` (`saveInboundMeasurements`) | **직접 변경 없음(경계 유지)**: 완료 판정·재계산은 TASK-B-435 / B-424 범위. 웹 입고 화면(`InboundProcessForm.tsx`)에서는 스캔된 `matchedPackageId` 하이라이트·포커스 및 패키지 라벨 출력 버튼만 연동 |
| 재고 바코드 스캐너 | `InventoryScanner` | `src/components/inventory/InventoryScanner.tsx:12` | `src/app/[locale]/(dashboard)/inventory/page.tsx:75` (1곳) | **범위 포함 여부 결정 요청**: `InventoryScanner`(`src/components/inventory/InventoryScanner.tsx:12`)는 입고 화면(`InboundProcessForm`)과 별도 스캔 진입점입니다. **본 Task 범위에 포함할지** Aiden·Edward 판단을 요청합니다(포함 시 변경 범위는 코드 해석부 `:28` 부근으로 한정, §10-3 기재) |
| 오더 생성·일괄 등록·수정 | `create_order_atomic` / `createOrder` / `bulkCreateOrders` / `updateOrder` / `OrderRepository` | `20261205010000_...sql:300` / `orders.ts:120,280` / `bulk-orders.ts:167` / `order.repository.ts:165~183` | `OrderRegistrationForm.tsx:979,1000,1024`, `bulk-orders.ts:215` | **변경 대상**: 생성 시 DB `package_seq` `1..N` 저장(`bulkCreateOrders`의 시트 `package_seq`는 `mapExcelRowToPackageInput` `:68~94`에서 버려지고 `createOrder` 배열 순서 `1..N`으로 저장됨을 `확인함`), 수정 시 삭제(`:461`) 이전에 승계 맵 구성 후 재삽입·신규 패키지는 `zen_order_package_seq` 카운터 트리거로 단조 증가 부여 |
| 오더 상세 조회·화면 | `getOrderDetails` / 상세 페이지 2곳 | `orders.ts:670`, `orders/[orderId]/page.tsx:43`, `orders/[orderId]/ups-detail/page.tsx:39`, `orders/[orderId]/edit/page.tsx:24` | 위 3개 페이지 + `edit-defaults.ts:120` | **변경 대상**: `order.repository.ts:168` 패키지 조회를 `ORDER BY package_seq ASC`로 정렬하고 DB `package_seq` 포함, 상세·등록 완료 화면에 라벨 출력 트리거 연결 |
| 기존 인쇄·라벨 컴포넌트 | `ShippingLabelPDF` / `BarcodeLabelView` / `ManifestPrintView` | `src/components/documents/ShippingLabelPDF.tsx:174` / `src/components/master-orders/MasterPrintTools.tsx:106`, `:16` | `ShippingLabelPDF`: `OutboundProcessForm.tsx:545` (출고 A4 선적라벨 1곳, 바코드는 `\|{order_no}\|` 텍스트 자리표시 `:189`). `BarcodeLabelView`·`ManifestPrintView`: **호출처 0건**(`확인함`) | **무회귀(기존 미변경)**: 출고용 `ShippingLabelPDF`와 마스터용 `MasterPrintTools`는 건드리지 않고, 입고 패키지 전용 라벨 컴포넌트(`PackageScanLabelPrintModal` 등)를 신규 분리해 `react-barcode`만 재사용 |

---

### 7. 변경 파일·함수, 마이그레이션 계획, 테스트 계획, Ds-11 갱신 범위

#### 7-1. 변경·신규 파일 및 함수 목록 (설계 확정 후 구현 대상)

1. **신규 순수 유틸**: `src/lib/orders/package-scan-code.ts` — `formatPackageScanCode(orderNo, packageSeq)`, `parsePackageScanCode(rawInput)` (공백 trim, 완전 오더번호 우선 규칙과 결합할 접미 `-양의정수` 분리기), 수정 시 순번 배정 순수 함수 `assignPackageSequences(existingSeqById, incomingPkgs)` (기존 ID는 승계 순번 반환, 신규는 `undefined`로 두어 DB 트리거가 원자 채번하거나 예약 시작값으로 배정)
2. **DB 리포지토리·타입·검증**:
   - `src/types/supabase.ts` (`zen_order_packages`에 DB `package_seq: number`, `Insert`에는 `package_seq?: number` 선택 필드 반영 및 내부 카운터 테이블 `zen_order_package_seq` 타입 반영 — `zen_orders` 스키마 변경은 0건)
   - `src/lib/validation/order.ts` (`orderPackageSchema:48` 확인 — 기존 `id: z.string().uuid().optional()` `:49`가 이미 존재하며, 승계의 진실 공급원은 클라이언트가 보낸 번호가 아니라 서버가 삭제 전 조회한 DB `seqById` 맵으로 강제)
   - `src/lib/orders/edit-defaults.ts` (`:120` 수정 폼 초기값 구성 확인 — 기존 `id: pkg.id` `:121`이 이미 유지되므로 서버 `seqById` 승계와 직결됨을 `확인함`)
   - `src/lib/repositories/order.repository.ts` (`getPackagesByOrderId:165`·`insertPackage:177` select 목록에 DB `package_seq` 추가 및 `order('package_seq', { ascending: true })`)
3. **서버 액션**:
   - `src/app/actions/operations/orders.ts`:
     - `updateOrder`(`:280`): ① `deletePackagesByOrderId`(`:461`) 호출 **이전**(`measuredById`가 구성되는 `:439~452` 위치)에 `existingPackages`에서 `seqById = Map<pkg.id, pkg.package_seq>`를 구성 ② `pkg.id`가 `seqById`에 존재하는 기존 패키지는 해당 DB `package_seq`를 명시 전달해 승계하고, `id`가 없는 신규 패키지는 `package_seq` 미지정으로 삽입해 §7-2 `BEFORE INSERT` 트리거가 `zen_order_package_seq`에서 `last_seq + 1`을 원자적으로 자동 채번 ③ `insertPackage`(`:482`)로 새 행 ID가 부여되어 재삽입되더라도 승계된 패키지의 `{order_no}-{package_seq}` 코드는 불변 유지
     - `getOrderByBarcodeOrNo`(`:992`): `order_packages` select(`:1037`)에 `package_seq, domestic_ref_no` 포함, 4단계 스캔 해석 및 `scanMatch` 반환
     - (필요 시) `getPackageLabelPrintData(orderId)`: 라벨 인쇄용 최소 데이터 조회 + 위 §3 목표 상태 표의 역할·소속 검증 단일 게이트 적용
4. **UI 컴포넌트**:
   - `src/components/orders/PackageScanLabelPrintModal.tsx` (신규 — `react-barcode` Code128 렌더링, 패키지별/전체 일괄 `@media print` 출력)
   - `src/components/orders/OrderRegistrationForm.tsx` (`:1000,1024` 등록 완료 시 라벨 출력 진입 제공)
   - `src/app/[locale]/(dashboard)/orders/[orderId]/page.tsx` 및 `ups-detail/page.tsx` (상세 화면 라벨 출력·재출력 버튼)
   - `src/components/warehouse/InboundProcessForm.tsx` (`:78,361` 패키지 코드 스캔 시 해당 패키지 카드 강조·스크롤 및 현장 라벨 재출력 버튼)
5. **시드·기존 테스트 파일 추가 수정 여부**:
   - 아래 §7-2의 **선택안 (가) `BEFORE INSERT` DB 트리거 + (B) `zen_order_package_seq` 카운터 테이블** 채택 시, `package_seq`를 생략하고 `zen_order_packages`에 직접 `INSERT`하는 기존 시드(`scripts/seed-local.ts`)·통합 테스트(`tests/integration/*`)·E2E 테스트(`tests/e2e/*`) 총 14개 파일은 **수정 0건**으로 무회귀 동작합니다(`추정` — 트리거가 `NEW.package_seq IS NULL`일 때 `NOT NULL` 검사 직전에 자동 채번하므로 기존 INSERT 문법과 100% 호환되며, 만약 대안 (나) 선택 시에는 아래 §7-2 표의 14개 파일 21개 삽입 지점을 모두 함께 수정해야 함).

#### 7-2. 마이그레이션 계획 (파일 1개 유지, 멱등, 별도 카운터 테이블 + 직접 삽입 경로 트리거 및 롤백 SQL 포함)

- **파일 수**: **1개 유지** (`supabase/migrations/<신규타임스탬프>_task_b434_package_seq.sql` — 소형 카운터 테이블 `zen_order_package_seq`·`zen_order_packages.package_seq` 컬럼·`BEFORE INSERT` 트리거·백필·제약·`create_order_atomic` v11을 단일 트랜잭션 `BEGIN ... COMMIT` 파일 1개에 함께 구성)
- **기존 `zen_order_packages` 직접 삽입 경로 전수 조사 결과 (`git grep` 직접 실행 — `확인함`)**:
  `create_order_atomic` RPC와 `OrderRepository.insertPackage` 외에, DB `package_seq` 열을 지정하지 않고 `zen_order_packages`에 직접 `INSERT`하는 경로가 저장소 내 **3개 구분·총 14개 파일(21개 삽입 지점)**에 실존합니다(`확인함`, `supabase/seed*.sql`에는 `zen_order_packages` 삽입 0건 `확인함`):

  | 구분 | 파일 및 직접 `INSERT` 줄 번호 (`확인함`) | 실행 환경 및 CI 포함 여부 (`확인함`) |
  |:--|:--|:--|
  | ① 로컬 시드 스크립트 (1개 파일, 3곳) | `scripts/seed-local.ts:301`, `:750`, `:1012~1013` (`supabase.from('zen_order_packages').insert`) | 로컬 수동 시드(`npm run db:seed` / `check-db-freshness.sh --fix`), CI 미실행 (`GOV_COMMON.md` R-08-2 `확인함`) |
  | ② 통합 테스트 (8개 파일, 12곳) | `tests/integration/defb052-cancel-ups-registration-unlock.test.ts:87` (원시 SQL), `tests/integration/iss1070-ups-warehoused-partial-edit.test.ts:74` (원시 SQL), `tests/integration/iss1075-order-items-rls-insert.test.ts:97` (원시 SQL), `tests/integration/iss1125-order-edit-log.test.ts:68` (원시 SQL), `tests/integration/p6-transport-policy.test.ts:145,218,289,362,438,526,598` (클라이언트 `insert` 7곳), `tests/integration/task-b360-excel-export.test.ts:134` (원시 SQL), `tests/integration/task-b370-snapshot-safe-view.test.ts:127` (원시 SQL), `tests/integration/ups-edit-before-registration.test.ts:120` (원시 SQL) | **CI에서 실제 자동 실행됨 (`확인함`)**: `vitest.config.ts:12~20`의 `exclude`는 `tests/e2e/**`만 제외하고 `tests/integration/**`를 포함하며, `.github/workflows/pr-checks.yml:168~184`(`Regression Tests` 잡)가 `supabase start` → `supabase db reset --yes` → `npm run test:regression`(`vitest run`)으로 매 PR마다 실제 로컬 DB 위에서 실행함 |
  | ③ E2E 픽스처 (5개 파일, 6곳) | `tests/e2e/e2e-22-daily-close.spec.ts:130`, `tests/e2e/e2e-26-invoice-pdf.spec.ts:167`, `tests/e2e/e2e-26-ups-label-flow.spec.ts:100~101`, `tests/e2e/e2e-28-ups-logistics-flow.spec.ts:100,117`, `tests/e2e/e2e-29-ups-freight-pipeline.spec.ts:124` (`supabase.from('zen_order_packages').insert`) | 로컬 Playwright 실행 (`vitest.config.ts:18`로 CI `vitest`에서는 제외 — `확인함`) |

- **직접 삽입 경로 처리 해법 — 선택안 및 대안 (확정은 Aiden·Edward)**:
  - **선택안 (가) `BEFORE INSERT` DB 트리거(`trg_zen_order_packages_assign_seq`) + (B) 소형 카운터 테이블(`zen_order_package_seq`) + `NOT NULL` 유지**:
    - 카운터 테이블(소유: Team B / TASK-B-434): `CREATE TABLE IF NOT EXISTS public.zen_order_package_seq (order_id UUID PRIMARY KEY REFERENCES public.zen_orders(id) ON DELETE CASCADE, last_seq INT NOT NULL DEFAULT 0 CHECK (last_seq >= 0));` 생성 후 **`ENABLE ROW LEVEL SECURITY` + 정책 미생성**(목표 상태: 클라이언트 직접 SELECT/INSERT/UPDATE/DELETE 전면 차단, 트리거 함수만 정의자 권한으로 카운터 갱신 — `zen_billing_statement_seq` `20261119090000_task_b359_billing_statement_db.sql:12~24` 선례와 동일 `확인함`).
    - 트리거 동작(`SECURITY DEFINER`, `SET search_path = public` — `20260705100000_imp145_ups_agency_pricing_policy.sql:74~112` 선례 동일 `확인함`):
      - `NEW.package_seq IS NULL`이면 `INSERT INTO public.zen_order_package_seq AS c (order_id, last_seq) VALUES (NEW.order_id, 1) ON CONFLICT (order_id) DO UPDATE SET last_seq = c.last_seq + 1 RETURNING last_seq INTO NEW.package_seq;`로 오더 행(`zen_orders`)을 전혀 건드리지 않고 다음 순번을 원자적으로 자동 채번합니다.
      - `NEW.package_seq IS NOT NULL`(예: `create_order_atomic` v11의 `1..N` 명시 삽입이나 `updateOrder`의 기존 순번 승계 삽입)이면 `INSERT INTO public.zen_order_package_seq AS c (order_id, last_seq) VALUES (NEW.order_id, NEW.package_seq) ON CONFLICT (order_id) DO UPDATE SET last_seq = GREATEST(c.last_seq, EXCLUDED.last_seq);`로 카운터 최댓값만 동기화합니다.
  - **대안**:
    - **(나) 트리거·기본값 없이 `NOT NULL`만 설정하고 위 14개 파일(21곳) 삽입 코드를 전수 수정**: 향후 새 통합 테스트·시드에서 `package_seq`를 생략할 때마다 CI 실패가 재발하고 타 팀 소유 테스트 파일 수정(R-19)이 섞입니다.
    - **(다) `package_seq`를 `NULL` 허용(nullable)으로 두고 앱 코드에서만 부여**: SQL `UNIQUE (order_id, package_seq)`는 다중 `NULL`을 막지 못해 순번 없는 패키지가 생길 수 있고 라벨 출력·입고/앱 스캔 키 `(order_id, package_seq)` 무결성이 깨집니다.
  - **선택 근거 (3가지 측면)**:
    1. **구현 비용**: 마이그레이션 파일 1개 안에 4줄 카운터 테이블과 20줄 내외 트리거 함수만 두면 시드·통합·E2E 14개 파일(21곳) 수정이 0건이며 팀 간 소유 경계(R-19) 충돌도 없습니다.
    2. **무결성**: `zen_order_packages.package_seq`의 `NOT NULL` + `CHECK (package_seq >= 1)` + `UNIQUE (order_id, package_seq)`를 타협 없이 강제하면서 동시에 **`zen_orders.updated_at`을 전혀 오염시키지 않습니다**.
    3. **테스트 영향**: CI `Regression Tests`에서 매번 실행되는 `tests/integration/*` 8개 파일의 원시 SQL / 클라이언트 `INSERT` 픽스처가 코드 수정 없이 그대로 통과합니다(`추정`).
- **마이그레이션 실행 순서 및 백필 경쟁(Race) 평가 (`확인함`/`추정`)**:
  1. 단일 `BEGIN ... COMMIT` 트랜잭션 안에서 ① `zen_order_package_seq` 테이블 생성 및 RLS 활성화 → ② `zen_order_packages.package_seq` 컬럼 추가 → ③ **`BEFORE INSERT` 트리거 먼저 생성** → ④ 기존 `package_seq IS NULL` 행을 `ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY created_at ASC, id ASC)`로 백필하고 오더별 `MAX(package_seq)`를 `zen_order_package_seq`에 `ON CONFLICT DO UPDATE SET last_seq = GREATEST(...)`로 동기화(`zen_orders` UPDATE 0건) → ⑤ `ALTER COLUMN package_seq SET NOT NULL` + `CHECK` + `UNIQUE` 제약 추가 → ⑥ `create_order_atomic` **v11** 재정의(`WITH ORDINALITY`로 DB `package_seq = ordinality` 삽입 — 카운터 동기화는 트리거가 자동 처리) 순서로 실행합니다.
  2. **백필 경쟁 평가**: 단일 트랜잭션 내 `ALTER TABLE`의 `ACCESS EXCLUSIVE` 잠금과 백필 전 트리거 선설치로 인해 백필과 `SET NOT NULL` 사이에 `NULL` 행이 끼어들 수 없으며, 백필 전 과정에서 `zen_orders`를 건드리지 않으므로 기존 오더들의 `updated_at`이 1건도 변하지 않습니다(`추정`).
- **롤백 SQL (주석 포함)**:
  1. `create_order_atomic`을 직전 **v10** 전문으로 `CREATE OR REPLACE` 복원
  2. `DROP TRIGGER IF EXISTS trg_zen_order_packages_assign_seq ON public.zen_order_packages;`
  3. `DROP FUNCTION IF EXISTS public.assign_zen_order_package_seq();`
  4. `ALTER TABLE public.zen_order_packages DROP CONSTRAINT IF EXISTS zen_order_packages_order_id_package_seq_key;`
  5. `ALTER TABLE public.zen_order_packages DROP CONSTRAINT IF EXISTS zen_order_packages_package_seq_positive;`
  6. `ALTER TABLE public.zen_order_packages DROP COLUMN IF EXISTS package_seq;`
  7. `DROP TABLE IF EXISTS public.zen_order_package_seq;`

#### 7-3. 테스트 계획 (실제 함수·컴포넌트 호출 기반 값 단언 — 문자열 `toContain` 검사·로직 재구현 금지)

아래 **§9 판정 기준별 1:1 매핑 표**와 함께 다음 단위·통합 테스트 파일을 신규 추가하고 `docs/08_Self_Audit/Checklists/regression-items/TASK-B-434.md`에 등재합니다(R-09):
- `tests/unit/orders/package-scan-code.test.ts`:
  - `formatPackageScanCode('ZEN-2026-000123', 2)` → `'ZEN-2026-000123-2'`
  - `parsePackageScanCode('ZEN-2026-000123-2')` → `{ baseOrderNo: 'ZEN-2026-000123', packageSeq: 2 }`
  - 경계값: `'ZEN-2026-000123-0'`, `'ZEN-2026-000123--2'`, `'ZEN-2026-000123-abc'` → 패키지 접미 미분리(`null`) 단언
  - **수정 시 삭제 후 새 행 ID 재삽입 승계 (`updateOrder` / `assignPackageSequences`)**: 기존 `[{id:'old-uuid-1', package_seq:1}, {id:'old-uuid-2', package_seq:2}, {id:'old-uuid-3', package_seq:3}]`에서 2번(`old-uuid-2`)을 삭제하고 신규 패키지(`id: undefined`) 1개를 추가해 삭제→재삽입을 실행한 뒤, 새 행 UUID(`new-uuid-1`, `new-uuid-3`, `new-uuid-4`)로 재삽입된 결과의 DB `package_seq`가 각각 **`[1, 3, 4]`** 임을 값 단언(남은 1·3번 패키지 스캔 코드 불변, 신규 패키지는 삭제된 `2` 미재사용)
- `tests/unit/actions/bulk-orders-package-seq.test.ts` (또는 기존 일괄 등록 테스트 확장):
  - **일괄 등록 시트 `package_seq` 비연속 입력 → DB `package_seq` 연속 부여 검증**: `bulkCreateOrders(sheets)`(`src/app/actions/operations/bulk-orders.ts:167`)를 실제 호출하되 입력 `sheets.packages`의 **시트 `package_seq`가 `[1, 3, 5]`**(각각 `sheets.items`와 `1, 3, 5`로 연결된 오더 1건)일 때 → 내부 `createOrder`로 전달되는 `payload.packages` 배열에 시트 `package_seq` 키가 없고 배열 길이가 `3`이며, 생성(`create_order_atomic` v11) 후 저장되는 **DB `package_seq` 기대값이 `[1, 2, 3]`** 임을 값 단언 *(기존 `bulk-orders` 테스트 픽스처 구성은 현재 `미확인`, 구현 착수 시 `git grep "bulkCreateOrders" tests`로 확인)*
- `tests/integration/task-b434-package-seq-trigger.test.ts` (신규 DB 통합 테스트 — CI `Regression Tests` 실행):
  - **`package_seq` 미지정 직접 삽입 트리거 · 삭제 비재사용 · `zen_orders.updated_at` 불변 검증**: 기존 통합 테스트들(`tests/integration/iss1070-*.test.ts` 등)과 동일한 로컬 DB 연결 헬퍼(구현 착수 시 `tests/integration/` 공통 헬퍼 확인, 헬퍼 상세는 현재 `미확인`)로 테스트 오더 1건(고정 과거 `updated_at` 설정)에 `package_seq` 열을 생략한 패키지 2건 연속 직접 `INSERT` → ① 저장된 두 행의 DB `package_seq`가 **`[1, 2]`** 이고 `zen_order_package_seq.last_seq === 2` ② **오더의 `zen_orders.updated_at`이 삽입 전과 동일하게 불변** ③ 이어서 1·2번을 전량 삭제 후 `package_seq` 미지정 1건 추가 직접 `INSERT` 시 새 행의 DB `package_seq`가 **`3`** (삭제된 `1, 2` 미재사용)임을 값 단언
- `tests/unit/actions/order-barcode-lookup.test.ts`:
  - `getOrderByBarcodeOrNo` 실제 호출: ① `'ZEN-2026-000123-2'` 입력 시 `order.order_no === 'ZEN-2026-000123'` 및 `scanMatch.matchedPackageId === 'pkg-2'`, `matchedPackageSeq === 2` (`'pkg-1'`과 구분) ② 하이픈+숫자로 끝나는 오더번호 `'E2E-SEED-001'` 단독 입력 시 오더번호 완전 일치 우선으로 `matchType === 'ORDER_NO'`, `matchedPackageId === null` ③ 기존 `domestic_ref_no` 단건 일치·다건 중복 시 각각의 `scanMatch` 값 단언 ④ 존재하지 않는 순번 `'ZEN-2026-000123-99'` 입력 시 `null`(또는 미존재 오류) 반환 단언
- `tests/unit/components/package-scan-label-print.test.tsx`:
  - 3패키지 오더(DB `package_seq: 1, 2, 3`)를 `PackageScanLabelPrintModal`에 렌더링하여 출력된 바코드/라벨 노드가 정확히 3개이고 각 코드 값이 `['ZEN-2026-000123-1', 'ZEN-2026-000123-2', 'ZEN-2026-000123-3']`과 일치함을 값 단언
- `tests/unit/actions/package-label-permissions.test.ts`:
  - §3 목표 상태 표의 **허용 역할**(`ZENITH_SUPER_ADMIN`·`ADMIN`·`MANAGER` 전체 오더, `AGENCY`·`SHIPPER`·`CORPORATE`·`AGENCY_SHIPPER` 자기 조직 오더, `INDIVIDUAL` 본인 생성 오더)과 **거부 케이스**(타 조직 대리점·타 조직 화주·타인 개인 화주·`USER`·미인증)에 대해 실제 조회 액션 호출 결과를 허용/거부로 값 단언하며, **확정 대기 5개 역할(`SUB_ADMIN`·`OPERATOR`·`CARRIER`·`CUSTOMS_BROKER`·`DELIVERY_AGENT`)은 Aiden·Edward 설계 확정 후 결정된 기대값(허용 또는 거부)으로 전부 값 단언**합니다.

#### 7-4. Ds-11 갱신 범위 (R-11 · R-12 — 설계 확정 전 구현 금지)

- 대상 문서: **`docs/02_Analysis/ds11/Ds_11_03_Orders_Warehouse.md`** (`확인함`: 현재 `createOrder`·`getOrders`·`getOrderDetails`·`updateOrder`·`updateOrderStatus`가 이 파일에 등재되어 있으며, `getOrderByBarcodeOrNo`는 `Ds11_Gap_Report_20261113.md:214`의 baseline 미등재 상태임)
- 갱신 항목 (설계 확정 후 구현 PR 안에서 동시 반영):
  1. `createOrder`: `create_order_atomic` **v11** (`zen_order_packages.package_seq` 배열 순서 `1..N` 자동 부여 — 엑셀 일괄 등록의 시트 `package_seq`와 무관 — 및 `zen_order_package_seq` 카운터 테이블·`BEFORE INSERT` 자동 채번 트리거) 명시
  2. `updateOrder`: 패키지 삭제 이전 `seqById` 맵 구성을 통한 기존 DB `package_seq` 유지(새 행 UUID 재삽입 시에도 불변) 및 신규 패키지 `zen_order_package_seq` 원자적 단조 증가 계약 명시
  3. `getOrderByBarcodeOrNo(barcodeOrNo)` 신규 등재(baseline 해소): 입력 형식(`UUID` / `order_no` / `{order_no}-{package_seq}` / `domestic_ref_no`), 해석 우선순위, 출력(`scanMatch` 포함), 권한·오류 명세
  4. 라벨 출력 조회 액션(`getPackageLabelPrintData` 신설 시): 함수명·경로·권한(§3 확정된 목표 상태 표)·입출력·오류 명세 및 `npm run check:ds11` 통과 확인

---

### 8. TASK-B-424 v0.5(#1689) · TASK-B-435(#1741)와의 범위 분담 및 선행 순서

- **구현 선행 의존 관계**: TASK-B-435(#1741)의 「유효한 처리 이력」이 본 Task가 신설하는 DB `(order_id, package_seq)`를 식별 키로 사용하게 되므로, **구현 순서는 본 Task(TASK-B-434)가 B-435보다 선행해야 합니다**(`추정`, 확정은 Aiden).

| 경계 항목 | **TASK-B-434 (#1740, 본 Task)** 소유 | **TASK-B-435 (#1741)** 소유 | **TASK-B-424 v0.5 (#1689)** 소유 |
|:--|:--|:--|:--|
| 패키지 식별·순번 | DB `zen_order_packages.package_seq` 스키마·백필·`zen_order_package_seq` 카운터+`BEFORE INSERT` 트리거·생성(`v11`)·수정 시 삭제 전 승계/불변 유지, `{order_no}-{package_seq}` 코드 규약 | **본 Task(B-434)의 `(order_id, package_seq)`를 식별 키로 사용(예정)** 하여 웹 입고 「유효한 처리 이력」 확인 기록·무효화 관리 | `(order_id, package_seq)` 키를 모바일 PWA 오프라인 대기열·앱 스캔 API의 표준 키로 사용 |
| 라벨 인쇄물 | 웹 패키지별 입고 스캔 라벨 컴포넌트(1D Code128), 등록 직후·상세·입고 화면 출력/재출력/일괄 출력 및 출력 권한 게이트 | 범위 밖 (인쇄물 없음) | 앱(PWA)에서의 인쇄 연동(프린터 연결 PC 인쇄 대기열 P2 / 기기 PDF 열기 P1) 및 사용자 매뉴얼 반영 |
| 스캔 조회·입고 처리 | `getOrderByBarcodeOrNo`에서 오더+특정 패키지(`scanMatch`) 식별 반환 및 웹 입고 화면 내 스캔 패키지 포커스·강조까지 | 웹 입고 시 **「모든 패키지 처리 완료」 상태 전이 게이트**(`updateOrderStatus`/`confirmInbound`) 및 **다패키지 UPS 청구중량 3곳 공통화·재계산** | 앱(PWA) 버전 고정 API 경로, 구/신 규칙 버전 분기 표식, 오프라인 저장·동기화 충돌 처리, 픽업·UPS접수·출고·출고확정 앱 업무 |

---

### 9. 판정 기준(#1740 본문 그대로) × 검증 테스트 1:1 매핑

1. **「다패키지 오더에서 패키지마다 서로 다른 스캔 코드가 출력된다(출력물과 코드의 일치).」**
   → **검증 테스트**: 3패키지 오더(`order_no: 'ZEN-2026-000123'`, DB `package_seq: 1, 2, 3`)로 라벨 출력 컴포넌트를 실제 렌더링하여 3장의 라벨이 생성되고 각 바코드 입력값·표시 텍스트가 정확히 `'ZEN-2026-000123-1'`, `'ZEN-2026-000123-2'`, `'ZEN-2026-000123-3'`으로 서로 다르고 일치함을 값 단언합니다.
2. **「스캔 코드 하나로 오더와 패키지가 함께 식별되고, 같은 오더의 다른 패키지와 구분된다.」**
   → **검증 테스트**: 2패키지 오더에서 `getOrderByBarcodeOrNo('ZEN-2026-000123-2')`를 실제 호출해 반환된 `id`가 해당 오더이고 `scanMatch.matchedPackageId === pkg2.id` 및 `scanMatch.matchedPackageSeq === 2`(`pkg1.id`가 아님)임을 값 단언합니다.
3. **「기존 오더번호·Local Tracking No 스캔은 기존대로 오더를 찾는다(무회귀).」**
   → **검증 테스트**: `getOrderByBarcodeOrNo('ZEN-2026-000123')`, 하이픈+숫자 끝 오더번호 `getOrderByBarcodeOrNo('E2E-SEED-001')`, 그리고 `domestic_ref_no` 값 `getOrderByBarcodeOrNo('KR-TRACK-999')`를 각각 호출해 기존과 동일하게 대상 오더(`order.id`, `packages`, `items`, `currentFreight`)가 반환됨을 값 단언합니다.
4. **「패키지를 추가·삭제해도 이미 출력된 다른 패키지의 코드는 바뀌지 않는다.」**
   → **검증 테스트**: 패키지 3개(기존 행 ID `old-1, old-2, old-3`, DB `package_seq: 1, 2, 3`) 중 2번(`old-2`)을 삭제하고 새 패키지 1개(`id` 없음)를 추가해 `updateOrder`(삭제 이전 승계 맵 구성 → 전체 삭제 → **새 행 UUID로 재삽입**)를 실행한 뒤, 새 행 ID로 재삽입된 기존 1·3번 패키지의 스캔 코드가 `'...-1'`, `'...-3'`으로 그대로 유지되고 신규 패키지는 `'...-4'`(삭제된 `2` 미재사용)를 부여받음을 값 단언합니다.
5. **「라벨 출력 대상 역할은 설계에서 목표 상태 표(허용/거부)로 확정하고 값 단언으로 검증한다.」**
   → **검증 테스트**: 확정된 §3 목표 상태 표의 모든 역할(`USER_ROLES` 전수)×소유 조합(자기 조직 화주·대리점·본인 개인 화주·관리자 3역할 = 허용 / 타 조직·타인 오더·`USER`·미인증 = 거부 / 확정 대기 5역할 = 확정값)으로 라벨 조회 함수를 실제 호출해 허용 시 패키지 라벨 데이터 반환, 거부 시 권한 오류 반환을 값 단언합니다.

---

### 10. 설계 확정 시 Aiden / Edward 결정 요청 사항 (요약)

1. **카운터 위치 `(B) 별도 소형 테이블(zen_order_package_seq)` 확정 요청 (§1 · §7-2)**: 오더 `updated_at` 불변·삭제 번호 비재사용·동시 삽입 직렬화를 모두 만족하도록 `zen_orders` 열 대신 별도 소형 카운터 테이블 `zen_order_package_seq`(RLS 활성+정책 미생성, 정의자 권한 `BEFORE INSERT` 트리거만 갱신)로 두는 안을 확정 요청드립니다.
2. **라벨 출력 역할 목표 상태 표의 확정 대기 5개 역할 판단 요청 (§3)**: 위 §3 목표 상태 표에서 「확정 대기 — Aiden·Edward 판단」으로 표시한 5개 역할(`SUB_ADMIN` · `OPERATOR` · `CARRIER` · `CUSTOMS_BROKER` · `DELIVERY_AGENT`)의 라벨 출력 허용/거부(및 소속 오더 한정 여부) 판단을 요청드립니다.
3. **`InventoryScanner` 범위 포함 여부 판단 요청 (§6)**: `InventoryScanner`(`src/components/inventory/InventoryScanner.tsx:12`)는 입고 화면(`InboundProcessForm`)과 별도 스캔 진입점입니다. **본 Task 범위에 포함할지** Aiden·Edward 판단을 요청합니다(포함 시 변경 범위는 코드 해석부 `:28` 부근으로 한정합니다).
4. **DB `package_seq` 직접 삽입 경로 처리 방식(가/나/다) 및 B-434 → B-435 구현 선행 순서 확정 요청 (§7-2 · §8)**: 시드·CI 통합 테스트·E2E 총 14개 파일(21곳)의 직접 `INSERT` 무회귀를 위한 **제안 (가) `BEFORE INSERT` DB 트리거 자동 채번**과, `(order_id, package_seq)` 키 의존에 따른 **B-434 선행 구현 순서**를 확정 요청드립니다.

---

## [설계 확정]

_(Aiden / Edward 전속 — 확정 전 비워 둠)_

## [작업 결과]

_(설계 확정 및 `status:ready` 전환 후 구현 단계에서 기재)_

## [발견 이슈]

없음

## [Aiden 검토]

_(Aiden 전속)_
