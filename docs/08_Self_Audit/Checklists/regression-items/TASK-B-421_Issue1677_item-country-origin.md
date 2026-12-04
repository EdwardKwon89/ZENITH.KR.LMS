# [TASK-B-421] 품목 원산지(alpha-3) 추가·SHXK country_origin 연결 (Issue #1677)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-421 / #1677 |
| **팀 / 작성일** | Team B / 2026-12-05 |
| **대상 모듈 (231 연동)** | `src/lib/orders/country-origin.ts`, `src/lib/validation/order.ts`, `src/lib/ups/label-mapping.ts`, `src/app/actions/operations/orders.ts`, `supabase/migrations/20261204235500_task_b421_item_country_origin.sql` |
| **검증 차원 (231 D1~D9)** | D1(입력 검증), D5(외부 연동 payload), D6(DB 제약) |

| ID | 테스트 항목 | 기대 결과 | 파일 경로 | 실행 구분 |
|:--|:--|:--|:--|:--:|
| TC-421-1 | alpha-3 목록 무결성(빈 값 없음·249건·정렬·중복 없음) | 목록에 빈 값이 없고 표준 코드 포함 | `tests/unit/orders/task-b421-country-origin.test.ts` | CI (vitest) |
| TC-421-2 | 화면 언어별 기본값(ko/ja/zh/en·지역 로케일·미지원 폴백) | KOR·JPN·CHN·USA, 그 외 USA | `tests/unit/orders/task-b421-country-origin.test.ts` | CI (vitest) |
| TC-421-3 | 정규화·alpha2 왕복·목록 밖 값 거부 | `kor`→KOR, `ZZZ`/`KR`→null | `tests/unit/orders/task-b421-country-origin.test.ts` | CI (vitest) |
| TC-421-4 | 표시 형식 코드 우선(`KOR - 국가명`) | 로케일별 국가명, 코드가 앞 | `tests/unit/orders/task-b421-country-origin.test.ts` | CI (vitest) |
| TC-421-5 | zod 스키마: 미전달·빈 값→KOR, 소문자 정규화, 형식 위반 거부 | 값 단언 | `tests/unit/orders/task-b421-country-origin.test.ts` | CI (vitest) |
| TC-421-6 | 수정 화면 원산지 저장값 유지·구 데이터 KOR 폴백 | `JPN` 유지, 값 없으면 KOR | `tests/unit/orders/task-b421-edit-defaults-country-origin.test.ts` | CI (vitest) |
| TC-421-7 | SHXK payload `country_origin`(정상·미전달·기본 품목·검증 차단) | alpha-3 그대로, 기본 품목도 KOR | `tests/unit/ups/task-b421-shxk-country-origin.test.ts` | CI (vitest) |
| TC-421-8 | 실제 폼 렌더: 빈 선택지 없음·언어별 초기값·수정 저장값·품목 추가 | 값 단언(select value) | `tests/unit/orders/task-b421-country-origin-form.test.tsx` | CI (vitest) |
| TC-421-DB-01 | 컬럼 NOT NULL·DEFAULT KOR·CHECK(alpha-3) | 실DB 메타 단언 | `tests/integration/task-b421-country-origin-db.test.ts` | CI (vitest, 로컬 Supabase) |
| TC-421-DB-02~05 | RPC v9: 미전달→KOR, JPN→JPN, ` jpn `→JPN, 빈 값→KOR | 실제 `zen_order_items` 저장값 | `tests/integration/task-b421-country-origin-db.test.ts` | CI (vitest, 로컬 Supabase) |
| TC-421-DB-06 | CHECK가 소문자·2자리 직접 UPDATE를 거부 | check_violation | `tests/integration/task-b421-country-origin-db.test.ts` | CI (vitest, 로컬 Supabase) |
| TC-421-DB-07 | RPC v9 시그니처·DEFINER·search_path 유지 | 값 단언 | `tests/integration/task-b421-country-origin-db.test.ts` | CI (vitest, 로컬 Supabase) |

> 화면 클릭 확인(선택 컨트롤 동작·오더 상세·PDF 표시)은 병합 후 JSJung이 수행합니다(Issue 본문 DoD 5).
