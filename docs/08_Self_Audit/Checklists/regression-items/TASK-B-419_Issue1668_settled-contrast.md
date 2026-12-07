# [TASK-B-419] 오더 상세 정산 확정 섹션 다크 모드 글자 대비 개선 (Issue #1668)

| 메타 항목 | 값 |
|:--|:--|
| **Task / Issue** | TASK-B-419 / [#1668](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1668) |
| **팀 / 작성일** | Team B (Mike) / 2026-12-04 |
| **대상 모듈 (231 연동)** | `src/components/finance/SettledConfirmationSection.tsx` (색 클래스 18곳만 — 금액·표시·권한 로직 변경 0) |
| **검증 차원 (231 D1~D9)** | D1, D4 |
| **범위 밖** | 금액·표시 로직, 서버 액션, 번호, 다른 컴포넌트 (`OrderSettlementDetail` 다크 모드는 확인만) |

**2026-12-04, Mike** — 정산 확정 섹션이 다크 모드에서 글자 대비가 부족했다(JSJung 지시). 금액 칸(`text-slate-900 dark:text-zinc-100`)·항목명/라벨(`text-slate-600 dark:text-zinc-300`)·부가운임 줄(`text-slate-600 dark:text-zinc-400`)·합계(`text-amber-700 dark:text-amber-300`)·원가 줄(`text-slate-600 dark:text-zinc-400`)로 교체했다. **표시 숫자·문구는 변경되지 않는다.**

| ID | 검증 내용 | 기대 결과 | 테스트 위치 |
| :-- | :-- | :-- | :-- |
| TC-419-1 | 렌더 단언(DoD 2) | 금액 칸·항목명·부가운임 줄·합계·청구중량 라벨·원가 줄에 **라이트·다크 글자색 클래스가 모두 존재** + 금액·문구 그대로(126,000 KRW 등) | `tests/unit/ups/settled-contrast.test.tsx` (6건) |
| TC-419-2 | 금액 불변(DoD 3) | 기존 settled 테스트 실행 결과 인용 — `settled-confirmation-section` + `settled-confirmation` **24건 통과** (숫자·문구·권한 동작 불변) | `tests/unit/ups/settled-confirmation-section.test.tsx`, `tests/unit/finance/settled-confirmation.test.ts` |
| TC-419-3 | 대비비(DoD 1) | 라이트·다크 **4.5:1 이상** — 계산 스크립트 출력(요약 수치)은 PR 본문에 기재 | WCAG 상대휘도 계산 (PR 본문) |
| TC-419-4 | R-10(DoD 4) | 정산 확정 오더 1건을 OS 라이트·다크 두 모드로 열어 섹션·확정중량·금액·원가 표시 확인(두 모드 모두 Y) | 로컬 Playwright (`colorScheme` 에뮬레이션), 증적 비공개 |

**가드 비활성 확인(되돌리기 실실행 — FAIL → 원복 PASS 출력)**:
1. 금액·항목명의 라이트/다크 클래스를 제거 → `Tests 5 failed | 1 passed`(FAIL) → 원복 → `Tests 6 passed`(PASS).

**회귀**: `npm run test:regression` 결과는 PR 본문에 원문으로 기재합니다.
