# TASK-B-432 — 자기 블록이 없는 오더의 UPS 상세 운임 표시 (Issue #1721)

> **문서번호:** TASK-B-432 | **작성일:** 2026-12-07 | **담당:** Mike (Team B) | **발령:** JSJung · 검토: Jaison · R-01: Aiden(허용 키 포함)
> **관련:** p2 · 규칙 정정 · TASK-B-412 PR-E·TASK-B-431 후속

## 목표

자기 계층 블록이 저장돼 있지 않은 오더의 UPS 상세에서 대리점·화주 계정이 운임을 0이 아니라 **플랫폼 판매가의 판매 계열 값(저장값 그대로)**으로 본다. 자기 블록이 있는 오더와 관리자 표시는 변경 없음.

## 판정 기준 (Issue #1721)

1. 자기 블록 없는 오더에서 대리점·화주 각각 필터 출력·카드 표시가 플랫폼 판매 값과 일치(0 아님, 저장값)
2. 자기 블록 있는 오더는 변경 없음(전후 동일)
3. 관리자 표시 변경 없음
4. 역할별 노출 범위 — 원가·플랫폼 비판매 키(`breakdown`·원가·청구중량 등)는 어떤 경우에도 미내림, 내려가는 키는 판매 계열 6키+통화로 한정(키 단위 정확 일치)
5. 통화는 B-431 결과 유지(₩+정수, 달러 대체 없음)
6. 서버 액션 시그니처 변경 없음(Ds-11)

## 형태 선택 (두 후보 비교)

| 후보 | 내용 | 판단 |
|:--|:--|:--|
| **① 자기 탭 블록에 플랫폼 판매값을 넣는 방식 (채택)** | 대리점 계정이면 `agency` 블록에, 화주면 `shipper` 블록에 판매 6키를 복사 | **카드의 기존 블록 선택 계약 완전 유지**(`pickBlocks`·`activeData` 미변경) · 필터만 수정 · 키 단위 허용 유지 |
| ② 별도 표기(예: "플랫폼 판매가" 라벨) | 카드에 별도 UI 추가 | 카드 계약 변경 + 새 UI · 카드 수정폭 큼 |

- **저장값 무관·새 계산 없음**: `fallbackSalesBlock()`이 플랫폼 블록의 **판매 계열 6키만** 새 객체로 만든다(브록 통째 복사 금지). 합계는 카드가 `activeData.totalSellingPrice`(저장값)를 우선한다(재계산 fallback 전).
- **정산 빌더·일일 마감과 같은 기준**: `settlement.ts:79`의 `platform.totalSellingPrice` 사용과 동일(합계 기준).

## 변경 파일

| 파일 | 내용 |
|:--|:--|
| `src/lib/ups/snapshot-role-filter.ts` | `PLATFORM_SALES_KEYS`(6키) + `fallbackSalesBlock()` — 자기 블록 없으면 플랫폼 판매값 복사 · `fillCurrency`의 **문자열일 때만** 채움(Aiden 권고 2) |
| `src/components/ups/UpsOrderBreakdownCard.tsx` | 합계에 `totalSellingPrice`(저장값) 우선 · 통화 미상 시 **줄 끝 공백 제거**(Aiden 권고 3) |
| `tests/unit/ups/role-based-fare-display.test.ts` | +5건(판정 1·2·4·권고 2) + 기존 「블록 없으면 null」 테스트를 규칙 정정에 맞게 갱신 |
| `tests/unit/components/ups-order-breakdown-card.test.tsx` | +3건(권고 1: 대리점·화주 블록만 렌더 · 권고 3: 끝 공백) |

## 영향도 (R-20)

- `filterSnapshotMetaForRole`: impact **UNKNOWN** → text로 호출처 확인: `tisa.ts:102` 1곳 + 테스트. `UpsOrderBreakdownCard`: context found — `ups-detail`만.
- **시그니처 변경 없음**(매개변수·리턴형 미변경, 내부 fallback 추가만) → Ds-11 "변경 없음 확인".

## 테스트 (값 단언)

| 건수 | 내용 |
|:--:|:--|
| +5 (필터) | 자기 블록 없을 때 대리점/화주가 플랫폼 판매값과 일치(0 아님) · **키 정확 일치(6키)·원가/비판매 키 부재** · 자기 블록 있으면 기존 키 구성(전후 동일) · 통화 숫자일 때 미채움 |
| +3 (카드) | 대리점 블록만 렌더 → 합계 저장값 표시(권고 1) · 화주 블록만 렌더 · 미상 시 줄 끝 공백 없음(권고 3) |
| 갱신 1 | 기존 「블록 없으면 null」 → 「플랫폼 판매 값」(규칙 정정) |

- **수정 전 FAIL**: 필터·카드 `src/` revert → **`Tests 5 failed | 37 passed (42)`** → 복원 후 **`42 passed`**

## R-10 UI 확인 (2026-12-07, 로컬 3001, 증적 저장소 밖 3장)

- 대상: `UPS-SEED-AGENCY-001`(자기 블록 없음 — 스냅샷 platform에 `totalSellingPrice`·`currency`만, 구세대 `breakdown` 구명)
- **세 계정**(sntl_sub1 대리점 · test_shipper 화주 · admin) 모두:
  - **합계 `₩249,577 KRW` 표시(0 아님)** · page error 0건 · `$` 대체 없음
  - 관리자는 개별 항목도 정상 표시(`₩200,000` 등 — platform `breakdown` 경로)
  - 대리점·화주의 개별 항목 0은 **이 오더의 platform top-level에 판매 계열 키가 저장돼 있지 않아 표시할 저장값이 없어서**(합계·통화는 표시) — 판매 6키 중 저장된 값만 복사하는 설계 결과
- `/admin/error-logs`: **해당 없음(서버 액션·API 변경 없음)**

## 범위 밖 (하지 않음)

- 과거 오더 보정 · DB 수정 · 읽는 시점 신규 계산 · 직접 화주 할인(B-433) · 게이트 설정 변경

## DoD

- [x] 필터 fallback + 카드 저장값 우선 + Aiden 권고 3건 · 두 후보 비교·근거
- [x] 값 단언 8건(수정 전 FAIL `5 failed` 확인) · 키 단위 정확 일치
- [x] R-10 세 계정(3장) · error-logs 해당 없음 · Ds-11 변경 없음
- [x] `npm run test:regression` `Tests 2822 passed`(실패 0건) · `check:lrtm` OK · `check:ds11` **시그니처 변경 없음** · `check:evidence`·`check:doc-links` OK · regression-items 등재
- [x] R-17 순서(코드 → task file → `status:review` → `check-R17-DoD` → 문서 → PR) → `gh pr checks` → Aiden R-01(JSJung 경유)

### PR #1723 검토 반영 (Jaison, 2026-12-07)

| 구분 | 반영 |
|:--|:--|
| 수정 요청 1건 | **대리점 계정의 화주 탭에는 fallback 미적용** — `isAgency` 안쪽 shipper 대체 호출 제거(화주 블록 저장 시에만 표시). 적용 범위: 화주 계정의 화주 탭 + 대리점 계정의 대리점 탭만 fallback |
| 테스트 2건 | R2-1: 대리점 소유·비직접 오더에서 화주 블록 없을 때 → **agency 탭 하나만**(값 단언) · R2-2: `agency_org_id` 비어 있는 오더 → **화주 탭 하나** + fallback 키·값 단언 |
| 수정 전 FAIL | 필터 revert 시 **R2-1 FAIL 1건** → 복원 후 2건 PASS |
| 비차단 2 (R-10) | **실제 형태 오더 재확인 완료** — `ZEN-2026-000313`(블록 null + 판매 키 저장): 관리자·화주 owner 모두 `₩301,200`·`₩447,294 KRW` · 자기 블록 있는 `ZEN-2026-000312`는 agency·shipper 전후 동일 — 스크린샷 4장 저장소 밖 |

## [작업 결과] — 해소됨 / 미해소

### 해소됨

| 판정 | 상태 |
|:--|:--|
| 1 (자기 블록 없으면 플랫폼 판매값) | **해소** — `fallbackSalesBlock()`이 판매 6키를 복사(저장값·새 계산 없음) · 필터·카드 값 단언 · R-10 실측: 세 계정 합계 `₩249,577 KRW`(0 아님) |
| 2 (자기 블록 있는 오더 전후 동일) | **해소** — 기존 키 구성 단언 유지(갱신 테스트 포함) |
| 3 (관리자 변경 없음) | **해소** — 관리자 경로 미변경(R-10에서 개별 항목 정상 확인) |
| 4 (역할별 범위) | **해소** — 판매 6키+통화로 한정, 원가·비판매 키 부재를 **키 단위 정확 일치**로 단언 |
| 5 (통화 B-431 유지) | **해소** — ₩+정수·달러 대체 없음(기존 테스트 무회귀) |
| 6 (Ds-11) | **해소** — 시그니처 변경 없음(매개변수·리턴형 미변경, 내부 fallback만) |
| Aiden 권고 3건 | **해소** — ① 카드에 대리점·화주 블록만 렌더 단언 ② 통화 **문자열일 때만** 채움 ③ 미상 시 줄 끝 공백 제거 |

### 미해소 · 대기

| 항목 | 상태 |
|:--|:--|
| Aiden R-01 검토 | **대기** — PR 생성 후 JSJung 경유(허용 키 포함) |
| 구세대 스냅샷의 개별 항목 | **범위 밖(설계 결과 기재)** — `UPS-SEED-AGENCY-001`은 platform top-level에 판매 키가 없어 합계·통화만 표시(개별 0). 판매 6키 중 저장된 값만 복사하는 설계 |

### 기록 (건수·메타)

- 코드 커밋: `cce54885e6896a307cc6f786edacd5b18040df9c`
- **변경**: 필터(`PLATFORM_SALES_KEYS`·`fallbackSalesBlock`·문자열 체크) · 카드(합계 저장값·공백) · 테스트 +8건/갱신 1건 · 문서
- **수정 전 FAIL**: 필터·카드 revert → `Tests 5 failed | 37 passed (42)` → 복원 후 전부 PASS
- **`npm run build` 성공** · **`npm run test:regression` = `Test Files 366 passed | 1 skipped (367)` / `Tests 2822 passed | 1 expected fail | 16 skipped (2839)` — 실패 0건**
- **점검**: `ds11`(시그니처 변경 없음) · `lrtm` · `evidence` · `doc-links` OK
- **R-10**: 세 계정 합계 `₩249,577 KRW`(0 아님)·page error 0·`$` 없음 — 스크린샷 3장 저장소 밖 · error-logs 해당 없음(액션 변경 없음)

## [R-21 점검 결과]

- **`branch`**: 커밋 후 실행해 PR 코멘트에 출력 그대로 기재
- **`text`**: PR 본문·완료 코멘트 게시 전 실행해 기재
