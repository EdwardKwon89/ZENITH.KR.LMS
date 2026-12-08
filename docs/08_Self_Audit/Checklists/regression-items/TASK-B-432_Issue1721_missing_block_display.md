# 회귀 항목 — TASK-B-432 (Issue #1721) 자기 블록 없는 오더의 UPS 상세 운임 표시

> 등록일: 2026-12-7 · 담당: Mike · 근거: R-09/LRTM · p2

## 대상 모듈

- `src/lib/ups/snapshot-role-filter.ts` — `PLATFORM_SALES_KEYS`·`fallbackSalesBlock()`(자기 블록 없으면 플랫폼 판매값) · `fillCurrency` 문자열일 때만
- `src/components/ups/UpsOrderBreakdownCard.tsx` — 합계 `totalSellingPrice` 우선 · 미상 시 줄 끝 공백 제거

## 회귀 케이스

| ID | 구분 | 검증 내용 | 테스트 파일 | 실행 |
|:--|:--|:--|:--|:--|
| TC-B432-FILTER-1 | 신규 | 자기 블록 없을 때 대리점·화주가 플랫폼 판매값과 일치(0 아님) | `tests/unit/ups/role-based-fare-display.test.ts` | CI (vitest) |
| TC-B432-FILTER-2 | 신규 | **키 정확 일치(판매 6키)** · 원가·비판매 키(`breakdown`·원가·중량) 부재 | 동상 | CI |
| TC-B432-FILTER-3 | 신규 | 자기 블록 있으면 기존 키 구성(전후 동일) | 동상 | CI |
| TC-B432-FILTER-4 | 신규 | 통화 값이 문자열 아닐 때 미채움(Aiden 권고 2) | 동상 | CI |
| TC-B432-CARD-1 | 신규 | 대리점·화주 블록만 있는 `snapshotMeta` 렌더 → 합계 저장값(Aiden 권고 1) | `tests/unit/components/ups-order-breakdown-card.test.tsx` | CI |
| TC-B432-CARD-2 | 신규 | 미상 시 합계 줄 끝 공백 없음(권고 3) | 동상 | CI |
| 갱신 | 규칙 정정 | 기존 「블록 없으면 null」 → 「플랫폼 판매 값」 | `role-based-fare-display.test.ts` | CI |
| 무회귀 | 기존 계약 | B-431 통화(₩+정수·달러 대체 없음) · PR-E 키 허용 | 두 파일 기존 케이스 | CI |

**수정 전 FAIL 근거**: 필터·카드 `src/` revert → `Tests 5 failed | 37 passed (42)` → 복원 후 전부 PASS.
