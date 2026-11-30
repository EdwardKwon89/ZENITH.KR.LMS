# [TASK-B-399 PR2] shipper_company 모드·UI·payload·환경변수 제거 (Issue #1566)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-399 PR2 / [#1566](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1566) |
| **팀 / 작성일** | Team B / 2026-11-30 |
| **대상 모듈** | `src/lib/validation/order.ts`, `src/lib/validation/shxk-limits.ts`, `src/app/actions/operations/orders.ts`, `src/components/orders/OrderRegistrationForm.tsx`, `src/lib/ups/label-mapping.ts`, `src/lib/shxk/{config,validate-payload}.ts`, `src/app/actions/operations/ups-labels.ts`, `src/lib/orders/{edit-log-fields,edit-defaults}.ts`, `messages/{ko,en,zh,ja}.json`, `docs/02_Analysis/ds11/Ds_11_03_Orders_Warehouse.md` |
| **검증 차원 (231 D1~D9)** | D1, D2, D5, D8 |

**2026-11-30, Baker** — [설계 확정]에 따라 발송인 회사명을 `auto`(내 정보 사용)와 `manual`(수기 입력)으로 나눴습니다. UI 컨트롤은 수기 모드에서만 렌더하고, UPS + 수기 빈 값은 공용 Zod와 서버 액션에서 차단합니다. 전송 값은 auto=화주명 결정값, manual=저장 원문이며 전송 직전에만 쉼표를 제거합니다. 발송인 회사명 환경변수 주입 경로는 제거했습니다. 실제 SHXK 호출은 PR3 범위며, 수정 요청에 모드 키가 없으면 저장값을 그대로 보존합니다.

## 테스트-first 실패 증적 (구현 전)

- 구현 전 신규 5개 테스트 파일 실행: **4 files failed / 27 tests failed, 23 passed (총 50)**. 로그는 저장소 밖 세션 임시 파일에 보관(R-21).

## 단위 검증 (값 단언 — `toContain`으로 페이로드 값을 우회하지 않음)

| ID | 검증 내용 | 기대 결과 | 테스트 위치 |
| :-- | :-- | :-- | :-- |
| TC-PR2-01~02 | UPS + 수기 모드 빈 값·공백만 → `shipper_company` 경로 오류 | 오류 1건, 경로 일치 | `tests/unit/orders/task-b399-shipper-company-modes.test.ts` |
| TC-PR2-03~05 | 수기 입력값 통과·200자 초과 차단·auto는 company 값 무시 | 값 그대로 유지 / 오류 / 값 유지 | 동일 |
| TC-PR2-06 | 모드 미전달 → 기본 `auto`, 비UPS 수기 빈 값 통과 | 검증 성공 | 동일 |
| TC-PR2-07~08 | CORE_FIELDS·라벨·화주 그룹 포함, 스냅샷 값 보존 | 각 필드·값 일치 | 동일 |
| TC-PR2-09-ko/en/zh/ja | 4로케일 신규 키·값 일치 | 각 문자열 일치 | 동일 |
| TC-PR2-10~13 | auto(company 없음)·수기 저장 원문·공백 DB값의 화주명 폴백 | 각 값 일치 | `tests/unit/ups/task-b399-shipper-company-payload.test.ts` |
| TC-PR2-14~16 | 전송 시 쉼표 제거, 저장 원문은 유지, 담당자명 미전송 | 각 값 일치 | 동일 |
| TC-PR2-17~18 | `sanitizeComma` 적용 경로·사전검증 구조 방어 호출 | 경로·오류 키 일치 | 동일 |
| TC-PR2-19 | config·label-mapping·ups-labels 소스의 환경변수 심볼 참조 | 0건 | 동일 |
| TC-PR2-20~23 | DB 문자열과 trim 비교(공백만/NBSP/전각 공백/원문 보존) | 값 단언 일치 | `tests/unit/validation/task-b399-shipper-company-trim.test.ts` |
| TC-PR2-24~27 | updateOrder: auto=NULL, manual=trim 원문, UPS+manual 빈 값 차단, 미전달=헤더 키 제외 | 저장값·호출 횟수 일치 | `tests/unit/logistics/order-update-b339.test.ts` |
| TC-PR2-28~29 | createOrder: 미전달/auto=NULL, manual=trim 원문 RPC 전달 | 값 단언 일치 | 동일 |
| TC-PR2-30~33 | 수기 전환 컨트롤 노출·값 초기화, auto 클리어, 필수 표기·포커스, 수정 모드 복원 | DOM·값 일치 | `tests/unit/orders/task-b399-shipper-company-form.test.tsx` |

## 계약 갱신 (구 환경변수 기대값 → PR2 모드 규칙)

| 파일 | 갱신 내용 |
| :-- | :-- |
| `tests/unit/ups/defb054-shipper-company.test.ts` | 서버 액션 경로 기대값을 조직명 결정값으로 변경 |
| `tests/unit/ups/task-b324-shxk-shipper-name-override.test.ts` | 서버 액션 3건을 화주명·조직명 결정값으로 변경 |
| `tests/unit/ups/task-b341-shxk-shipper-name-unify.test.ts` | 서버 액션 3건을 화주명·조직명 결정값으로 변경 |
| `tests/unit/ups/task-b342-shxk-shipper-company-default.test.ts` | 서버 액션 3건을 화주명·조직명 결정값으로 변경 |
| `tests/unit/ups/ups-trade-documents.test.ts` | label-mapping 소스 단언을 `sanitizeComma` 조립식으로 변경 |
| `tests/unit/migrations/taskb399-shipper-company.test.ts` | TC-B399-06 Ds-11 단언을 PR2 서술로 변경 |
| B-397 환경변수 전용 테스트 | `tests/unit/shxk/` 아래 환경변수 전용 파일 제거(`git rm`), 심볼 참조는 신규 payload 테스트의 소스 검사 1건만 유지 |

## 회귀·정적 검사

- 구현 후 신규 5개 파일: **5 files / 50 tests passed**.
- `npm run test:regression`: 실DB 자격 증명이 없는 작업트리에서는 실DB 의존 통합 테스트만 실패하고 단위 계약 테스트는 전부 통과. 실DB 검증은 PR1 값 단언 증적과 CI 환경 결과를 근거로 한다.
- `check:ds11`·`check:lrtm`·`check:doc-links`·`check:evidence` 통과(신규 테스트 4건 본 문서에 등재).
- 실제 오더 식별자·계정·요청/응답 본문·절대경로는 R-21에 따라 기재하지 않는다. 운영 DB·실제 SHXK 호출은 범위 밖(R-14, PR3).
