# 회귀 항목 — TASK-B-429 (Issue #1702) 해외 주소 영문 입력 경로

> 등록일: 2026-12-6 · 담당: Mike · 근거: R-09/LRTM

## 대상 모듈

- `src/components/common/AddressInput.tsx` (CRITICAL — 사용처 7곳: 가입·내 정보·법인·오더 2·대리점 화주 2)
- `src/app/[locale]/(dashboard)/mypage/profile/page.tsx` (법인 주소 카드 안내)
- `src/lib/validation/address.ts` (단일 출처 — 변경 없음)
- `messages/{ko,en,ja,zh}.json` (새 문구 2종 × 2 ns)

## 회귀 케이스

| ID | 구분 | 검증 내용 | 테스트 파일 | 실행 |
|:--|:--|:--|:--|:--|
| TC-B429-UI | 신규 | 해외 영문 동일 반영 · 비영문 차단 · 보완 1(기존 영문 유지) · 보완 2(전환 정리·rhf 불변) · 보완 3(상세주소) · KR 회귀 · 오더 rhf 불변 | `tests/unit/components/address-input-foreign.test.tsx` | CI (vitest) |
| TC-B429-DB | 신규 (실DB 값 단언) | 해외 개인 주소 저장값 · 영문 외 문자 서버 거부+값 불변 · 법인 주소 전용 경로 저장값 · 법인 경로 영문 외 거부 | `tests/integration/task-b429-foreign-address.test.ts` | CI (vitest) |
| TC-B429-CARD | 신규 | 법인 주소 카드 수정 안내 권한 분기(표시/미표시) | `tests/unit/member/profile-page.test.tsx` | CI (vitest) |
| 갱신 | 기존 계약 | 주소 검색(다음우편번호) 영문 주소 원본 유지 · 쉼표 치환 | `tests/unit/components/address-input-comma-strip.test.tsx` | CI (vitest) |
| 갱신 | 기존 계약 | 빈 국가코드 KR 간주 · 가입 주소 게이트 · 법인 주소 카드 | `tests/unit/components/address-input-empty-country.test.tsx` · `tests/unit/auth/register-address-gate.test.tsx` · `tests/unit/member/corporate-address.test.tsx` | CI (vitest) |

**수정 전 FAIL 근거**: `src/` revert → `Tests 5 failed | 2 passed (7)`(해외 경로 5건 전부 FAIL) → 복원 후 전부 PASS.
