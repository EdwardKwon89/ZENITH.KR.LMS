# TASK-B-407 후속 — seed 조직 구조화 주소 동기화

| 항목 | 내용 |
|:--|:--|
| **Issue** | #1592 (TASK-B-407 후속) |
| **브랜치** | `feature/teamb-task-b407-seed-address` |
| **PR** | #1607 |
| **성격** | seed 데이터 보완, 프로덕션 코드·마이그레이션 변경 0 |

## 1. 문제
- 주문 등록 화면의 화주 정보 자동완성에서 주소 텍스트는 채워지지만 **시/도·시/군/구가 빈 값**이었습니다.
- 원인: seed가 레거시 `organizations.address`에만 주소를 넣고, `zen_organizations`의 구조화 주소 컬럼은 비워 두었습니다.

## 2. 수정
- `scripts/seed-local.ts`에서 레거시 주소를 가진 조직 3곳에 대해 `zen_organizations`의 `address`·`state_province`·`city`·`country_code`도 함께 채우도록 변경했습니다.
- 레거시 주소가 없는 조직은 채울 원천 데이터가 없어 변경하지 않았습니다.

## 3. 검증
- `npm run db:seed` 재실행 성공, seed integrity 전 항목 PASS.
- 재실행 후 조직 3곳의 구조화 주소 유지 확인.
- 주문 등록 화면에서 화주 시/도·시/군/구 자동 반영 확인(1건).
- 우편번호는 원천 데이터가 없어 빈 값 유지.
