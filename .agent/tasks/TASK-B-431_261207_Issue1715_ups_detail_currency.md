# TASK-B-431 — UPS 오더 상세 운임 통화 표시 정합 (Issue #1715)

> **문서번호:** TASK-B-431 | **작성일:** 2026-12-07 | **담당:** Mike (Team B) | **발령:** JSJung · 검토: Jaison · R-01: Aiden(허용 키 변경 포함)
> **관련:** p2 · 표시 오류 · 데이터 변경 없음 · TASK-B-412 PR-E 후속

## 목표

UPS 오더 상세(`/orders/[orderId]/ups-detail`)의 「운임 및 화물 구성」이 **오더에 저장된 통화 그대로** 표시된다. KRW 오더는 모든 역할에서 `₩`+정수, USD 오더는 기존대로 `$`+소수 2자리, 통화 미상은 달러로 단정하지 않는다.

## 판정 기준 (Issue #1715)

1. KRW 오더가 **관리자·대리점·화주 세 역할 모두**에서 `₩`+정수, 합계 저장값 일치(필터 출력·카드 표시 모두 값 단언)
2. USD 오더는 `$`+소수 2자리(무회귀)
3. 통화 미상은 달러로 대체되지 않음(기호 없이 숫자만)
4. 역할별 표시 범위 변경 없음 — 통화 **값 하나**만 추가, 원가·플랫폼 키 미노출(키 단위 단언)
5. 일반 오더 상세(`OrderTisaDashboard`) 변경 없음

## 원인·수정 (코드 확인 후 재확인 완료)

| 지점 | 내용 |
|:--|:--|
| `UpsOrderBreakdownCard.tsx:92` | `activeData.currency \|\| platformMeta?.currency \|\| 'USD'` — **`'USD'` 대체 제거**(`''`). 미상 시 기호 없이 정수 |
| `snapshot-role-filter.ts` | `currency`가 `PLATFORM_DISPLAY_KEYS`에만 존재 → **`AGENCY_DISPLAY_KEYS`·`SHIPPER_DISPLAY_KEYS`에 `currency` 추가** + `fillCurrency()`가 **플랫폼 블록의 통화 값**을 채움 |

### 입력 방식 선택 (두 후보 비교)

| 후보 | 내용 | 장단 |
|:--|:--|:--|
| **① 각 허용 목록에 `currency` 추가 + 필터가 플랫폼 블록의 값을 채움 (채택)** | agency/shipper 블록에 `currency` 키가 생김 | 카드의 기존 `activeData.currency` 계약 유지(카드 변경 최소) · 키 단위 허용 방식 유지 · **플랫폼 블록 자체는 내리지 않음** |
| ② 필터 결과 최상위에 통화 필드 1개 | `out.currency` | 블록 오염 없지만 카드가 `filtered.currency`를읽도록 계약 변경 필요 |

- **저장 데이터 무관**: 기존 오더의 agency/shipper 블록에 `currency` 키가 없으므로 `pickDisplayKeys`로는 안 나온다 → `fillCurrency()`가 **`meta.platform.currency`(오더 전체 통화)**에서 값을 채운다(플랫폼 블록 미포함). platform도 없으면 키를 만들지 않는다(미상).
- **카드 미상 처리 근거**: 금액 단위를 모르면 소수 자릿수도 단정할 수 없다 → 기호 없이 정수만(KRW 서식과 동일, 가장 보수적).

## 변경 파일

| 파일 | 내용 |
|:--|:--|
| `src/lib/ups/snapshot-role-filter.ts` | 허용 목록 2곳에 `currency` + `fillCurrency()`(플랫폼 값 채움) |
| `src/components/ups/UpsOrderBreakdownCard.tsx` | `'USD'` 대체 제거 · 미상 시 기호 없음·정수 |
| `tests/unit/ups/role-based-fare-display.test.ts` | 허용 목록 갱신 + TC-B431-FILTER 4건 |
| `tests/unit/components/ups-order-breakdown-card.test.tsx` | TC-B431-CARD 3건(판정 1~3) |

## 영향도 (R-20)

- `filterSnapshotMetaForRole`: GitNexus impact **UNKNOWN**(인덱스 미해석) → **text로 호출처 확인**: `tisa.ts:102` 1곳 + 테스트 12곳. `UpsOrderBreakdownCard`: context found(39~213행) — `ups-detail` 페이지만 사용.
- **시그니처 변경 없음**(함수 시그니처·매개변수 미변경 — 내부 로직과 상수만) → Ds-11 "변경 없음 확인".

## 테스트 (값 단언)

| 파일 | 건수 | 내용 |
|:--|:--:|:--|
| `role-based-fare-display.test.ts` | +4 | KRW 통화 3역할 전달 · 미상 시 키 미생성 · **원가·플랫폼 키 미노출**(판정 4) · 허용 목록 정확 일치 |
| `ups-order-breakdown-card.test.tsx` | +3 | KRW ₩+정수(소수 없음) · USD 무회귀 · **미상 시 달러 대체 없음·기호 없이 정수** |

- **수정 전 FAIL**: 필터·카드 revert → **`Tests 6 failed | 28 passed (34)`** → 복원 후 **`34 passed`**

## 전수 조회 (보고만 · 수정 범위 밖)

- `|| 'USD'`·`?? 'USD'` 대체값: **58건 / 31개 파일**(`src/`+`tests/`, head 없음)
- **저장 시점 3곳**(`orders.ts:105`·`:1232`·`rate-snapshot-refresh.ts:195`): `estimate.platform.currency ?? 'USD'` — UPS 추정의 통화가 null일 때만 USD로 기록하는 **방어 코드**. UPS 추정은 통화를 명시하므로 **위험도 낮음 판단**(판단 근거: `estimate-core.ts`·`estimate-dto.ts`에서 `platform.currency`가 항상 결정됨). 이번 수정 범위 밖, R-18 아님.

## R-10 UI 확인 (2026-12-07, 로컬 3001, 증적 저장소 밖 3장)

- **세 역할**(admin/agency/shipper)으로 KRW 오더 `ZEN-2026-000312`(UUID 접근)의 `ups-detail` 확인:
  - admin: `₩150,600`·`₩296,694 KRW`·원가 `10,700 KRW`(관리자 전용)
  - agency: `₩150,600`·`₩296,694 KRW` (원가 없음)
  - shipper: `₩225,900`·`₩371,994 KRW` (원가·대리점 청구 없음)
  - 세 계정 모두 **`$` 금액 없음 · page error 0건**
- `품목 총금액 10.00 USD`는 품목 자체의 통화 필드(별도)로 운임 표시 범위 밖 — **미확인**(범위 밖 결함 발견 시 R-18)
- `/admin/error-logs`: **해당 없음(서버 액션·API 변경 없음 — 상수·순수 함수·카드 UI만)**

## DoD

- [x] 필터 통화 값 1개(두 후보 비교·근거) + 카드 대체 제거 + 전수 조회(58건/31파일·저장 시점 3곳 위험 판단)
- [x] 값 단언 테스트 7건(수정 전 FAIL `6 failed` 확인) · 판정 4 키 단위 단언
- [x] R-10 세 역할 확인(3장) · error-logs 해당 없음 · Ds-11 변경 없음
- [x] `npm run test:regression` `Tests 2814 passed`(실패 0건) · `check:lrtm` OK · `check:ds11` **시그니처 변경 없음** · `check:evidence`·`check:doc-links` OK · regression-items 등재
- [x] R-17 순서(코드 → task file → `status:review` → `check-R17-DoD` → 문서 → PR) → `gh pr checks` → Aiden R-01(JSJung 경유)

## [작업 결과] — 해소됨 / 미해소

### 해소됨

| 판정 | 상태 |
|:--|:--|
| 1 (KRW 세 역할 ₩+정수) | **해소** — 필터가 `currency`를 3역할 블록에 전달(값 단언) + 카드 `₩`+정수. R-10 실측: admin `₩150,600`·`₩296,694 KRW`, agency·shipper도 `₩`+정수 |
| 2 (USD 무회귀) | **해소** — `$`+소수 2자리(기존+새 단위 테스트) |
| 3 (미상 달러 대체 없음) | **해소** — 카드 `'USD'` 대체 제거 → 기호 없이 정수 · 필터는 키 미생성 |
| 4 (역할별 범위 변경 없음) | **해소** — 통화 값 1개만 추가, 원가·플랫폼 키 미노출을 **키 단위 단언**(PR-E 테스트 갱신·미파괴) |
| 5 (일반 오더 변경 없음) | **해소** — `OrderTisaDashboard` 미변경(변경 파일에 없음) |

### 미해소 · 대기

| 항목 | 상태 |
|:--|:--|
| Aiden R-01 검토 | **대기** — PR 생성 후 JSJung 경유로 요청(허용 키 변경 포함) |
| 저장 시점 `?? 'USD'` 3곳 | **범위 밖(판단: 위험도 낮음)** — UPS 추정의 통화가 null일 때만 작동하는 방어 코드. 별도 건의 필요 시 R-18 |
| `품목 총금액 USD` 표시 | **미확인(범위 밖)** — 품목 자체의 통화 필드로 운임 표시와 별개. 발견 시 R-18 |

### 기록 (건수·메타)

- 코드 커밋: `e130578b13f968191b74fe548b7ff389d51c8d4a`
- **변경**: 필터(허용 목록 2곳+`fillCurrency`) · 카드(대체 제거) · 테스트 2파일 +7건 · 문서
- **전수 조회**: `USD` 대체 **58건/31개 파일**(head 없음) · 저장 시점 3곳 위험도 낮음 판단
- **수정 전 FAIL**: 필터·카드 revert → `Tests 6 failed | 28 passed (34)` → 복원 후 전부 PASS
- **`npm run build` 성공** · **`npm run test:regression` = `Test Files 366 passed | 1 skipped (367)` / `Tests 2814 passed | 1 expected fail | 16 skipped (2831)` — 실패 0건**
- **점검**: `ds11`(시그니처 변경 없음) · `lrtm` · `evidence` · `doc-links` OK
- **R-10**: 세 역할 KRW 오더 확인(₩+정수·$ 없음·page error 0) — 스크린샷 3장 저장소 밖 · error-logs 해당 없음(액션 변경 없음)

## [R-21 점검 결과]

- **`branch`**: 커밋 후 실행해 PR 코멘트에 출력 그대로 기재
- **`text`**: PR 본문·완료 코멘트 게시 전 실행해 기재
