# [TASK-B-421 후속] 품목 원산지 alpha-2 통일 (Issue #1677)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-421 후속 / #1677 |
| **팀 / 작성일** | Team B / 2026-12-05 |
| **대상 모듈 (231 연동)** | `src/lib/orders/country-origin.ts`, `src/lib/validation/order.ts`, `src/lib/ups/label-mapping.ts`, `src/app/actions/operations/orders.ts`, `supabase/migrations/20261205010000_task_b421_country_origin_alpha2.sql` |
| **검증 차원 (231 D1~D9)** | D1(입력 검증), D5(외부 연동 payload), D6(DB 제약·마이그레이션) |

| ID | 테스트 항목 | 기대 결과 | 파일 경로 | 실행 구분 |
|:--|:--|:--|:--|:--:|
| TC-421-1 | alpha-2 목록 무결성(빈 값 없음·249건·정렬·alpha-3 미포함) | `KR`·`JP`·`CN`·`US` 포함, 3자리 불가 | `tests/unit/orders/task-b421-country-origin.test.ts` | CI (vitest) |
| TC-421-2 | 화면 언어별 기본값(ko→KR·ja→JP·zh→CN·en/그 외→US) | 값 단언 | `tests/unit/orders/task-b421-country-origin.test.ts` | CI (vitest) |
| TC-421-3 | 정규화·목록 밖 값 거부(3자리 포함) | `jp`→JP, `KOR`→null | `tests/unit/orders/task-b421-country-origin.test.ts` | CI (vitest) |
| TC-421-4 | 표시 형식 코드 우선(`KR - 국가명`)·목록 밖 코드는 코드만 | 값 단언 | `tests/unit/orders/task-b421-country-origin.test.ts` | CI (vitest) |
| TC-421-5 | zod: 미전달·빈 값→KR, 소문자 정규화, 3자리·형식 위반 거부 | 값 단언 | `tests/unit/orders/task-b421-country-origin.test.ts` | CI (vitest) |
| TC-421-6 | 수정 화면 저장값 유지·구 데이터 KR 폴백 | `JP` 유지 | `tests/unit/orders/task-b421-edit-defaults-country-origin.test.ts` | CI (vitest) |
| TC-421-7 | SHXK payload `country_origin`(저장값 그대로·기본 품목·2자리 검증) | `JP`/`KR`, 3자리 차단 | `tests/unit/ups/task-b421-shxk-country-origin.test.ts` | CI (vitest) |
| TC-421-8 | 실제 폼 렌더: 빈 선택지 없음·언어별 초기값·수정 저장값·품목 추가 | select value 단언 | `tests/unit/orders/task-b421-country-origin-form.test.tsx` | CI (vitest) |
| TC-421-DB-01 | 기존 alpha-3 값이 **목록 전체 대응표**로 alpha-2 변환(3자리 0건) | `JP,KR,US` | `tests/integration/task-b421-country-origin-db.test.ts` | CI (vitest, 로컬 Supabase — 트랜잭션 롤백) |
| TC-421-DB-02 | 기본값 `KR`·CHECK 2자리 제약 존재 | 메타 단언 | `tests/integration/task-b421-country-origin-db.test.ts` | CI (vitest) |
| TC-421-DB-03/04 | RPC v10: 3자리→alpha-2, 2자리 유지, 미전달→KR | 저장값 단언 | `tests/integration/task-b421-country-origin-db.test.ts` | CI (vitest) |
| TC-421-DB-05 | 직접 INSERT 3자리는 CHECK 거부 | check_violation | `tests/integration/task-b421-country-origin-db.test.ts` | CI (vitest) |
| TC-421-DB-06 | RPC v10 시그니처·DEFINER·search_path 유지 | 값 단언 | `tests/integration/task-b421-country-origin-db.test.ts` | CI (vitest) |

> DB 테스트는 `BEGIN → 마이그레이션 → 단언 → ROLLBACK`으로 동작해 **로컬 공용 DB에 영구 적용하지 않습니다**(Jaison 2026-12-05 지시).
> 화면 클릭 확인(선택 컨트롤·상세·PDF)은 병합 후 JSJung이 수행합니다.
