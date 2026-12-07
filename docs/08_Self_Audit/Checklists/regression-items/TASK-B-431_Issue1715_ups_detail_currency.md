# 회귀 항목 — TASK-B-431 (Issue #1715) UPS 오더 상세 운임 통화 표시 정합

> 등록일: 2026-12-7 · 담당: Mike · 근거: R-09/LRTM · p2

## 대상 모듈

- `src/lib/ups/snapshot-role-filter.ts` — `AGENCY_DISPLAY_KEYS`·`SHIPPER_DISPLAY_KEYS`에 `currency` + `fillCurrency()`(플랫폼 블록 값 채움)
- `src/components/ups/UpsOrderBreakdownCard.tsx` — `'USD'` 대체 제거 · 미상 시 기호 없이 정수

## 회귀 케이스

| ID | 구분 | 검증 내용 | 테스트 파일 | 실행 |
|:--|:--|:--|:--|:--|
| TC-B431-FILTER-1 | 신규 | KRW — 대리점·화주 블록에 `currency=KRW` 전달(필터 출력 값 단언) | `tests/unit/ups/role-based-fare-display.test.ts` | CI (vitest) |
| TC-B431-FILTER-2 | 신규 | 통화 미상 — `currency` 키 미생성(달러 단정 없음) | 동상 | CI |
| TC-B431-FILTER-3 | 신규 | **판정 4** — 대리점·화주에 원가·플랫폼 키 미노출(키 단위) · `platform` 블록 미포함 | 동상 | CI |
| TC-B431-FILTER-4 | 신규 | 허용 목록과 출력 키 정확 일치(PR-E 계약) | 동상 | CI |
| TC-B431-CARD-1 | 신규 | KRW — `₩`+정수(소수 없음) | `tests/unit/components/ups-order-breakdown-card.test.tsx` | CI |
| TC-B431-CARD-2 | 신규 | USD 무회귀 — `$`+소수 2자리 | 동상 | CI |
| TC-B431-CARD-3 | 신규 | 통화 미상 — 달러 대체 없음 · 기호 없이 정수 | 동상 | CI |
| 갱신 | 기존 계약 | 역할별 탭 구성·소유 검증·원가 미노출(PR-E) | `role-based-fare-display.test.ts`(허용 목록 갱신) | CI |

**수정 전 FAIL 근거**: 필터·카드 `src/` revert → `Tests 6 failed | 28 passed (34)` → 복원 후 전부 PASS.
