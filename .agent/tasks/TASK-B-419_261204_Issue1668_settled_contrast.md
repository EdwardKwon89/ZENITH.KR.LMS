# TASK-B-419 | 오더 상세 정산 확정 섹션 다크 모드 글자 대비 개선

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1668](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1668) (type:feat, priority:p1, 시연 전) |
| **담당 / 검증** | Worker: Mike · Auditor: Jaison(범위·병합), Aiden(압축 R-01) |
| **착수** | 2026-12-03 23:31 KST (`date` 출력 그대로 — 착수 코멘트 7381596286) |
| **브랜치** | `feature/teamb-task-b419-settled-section-contrast` (origin/TeamB_Dev `a891937ce` 기준) |
| **번호 재확인** | `next-task-number.sh B` → 420 반환 — **이슈 제목 스캔 오탐**(파일·브랜치 중복 없음, TASK-B-417 동일 사례) → **Jaison 배정 TASK-B-419 사용** |
| **선행 순서** | #1657(TASK-B-417) Aiden R-01 정정 2건+권고 3건을 **먼저 완료**(정정 코드 `a66dc0896` → 문서 `ae6552bc9`, CI 8/8 pass) 후 착수 |

## 원인 (Jaison 코드 대조, 확인함)

`SettledConfirmationSection.tsx`의 금액 값 칸(`dd`)에 글자색 클래스가 없어 `body` 색을 따름 — 다크 카드 배경 위 대비 부족. 항목명·부가운임 줄·합계도 라이트 모드에서 기준 미달.

## 변경 (색 클래스 18곳 — 금액·표시·권한 로직 변경 0)

| 대상 | 변경 |
|:-----|:-----|
| 금액 값 칸 (6곳) | `text-slate-900 dark:text-zinc-100` 추가 |
| 항목명·청구중량 라벨 (8곳) | `text-slate-500` → `text-slate-600 dark:text-zinc-300` |
| 부가운임 줄 | `text-slate-400` → `text-slate-600 dark:text-zinc-400` |
| 합계 (dt·dd) | `text-amber-600 dark:text-amber-400` → `text-amber-700 dark:text-amber-300` |
| 원가 줄 | `text-slate-500` → `text-slate-600 dark:text-zinc-400` |

## DoD 체크리스트

- [x] 1. **대비비 표** — WCAG 상대휘도 계산 스크립트 출력(요약 수치만)을 PR 본문에 기재. 제안 색 전부 **4.5:1 이상**(라이트 5.02~7.58 / 다크 5.82~16.12)
- [x] 2. **렌더 단언 테스트** `tests/unit/ups/settled-contrast.test.tsx` 7건 — 금액 칸·항목명·부가운임 줄·합계·청구중량 라벨·원가 줄의 라이트·다크 클래스 존재 + 금액·문구 그대로. **되돌리기 실실행**(정정 후 최종): 클래스 제거 `Tests 5 failed | 1 passed`(FAIL) → 원복 `7 passed`(PASS) · **정정 2건 별도 되돌리기**: 원가 줄 잘못된 클래스 `1 failed`(FAIL)→원복 `7 passed`, 청구중량 값 색 제거 `1 failed`(FAIL)→원복 `7 passed`
- [x] 3. **금액 불변** — 기존 `settled-confirmation-section.test.tsx` + `settled-confirmation.test.ts` **24건 통과** 출력 인용 (숫자·문구·권한 동작 불변)
- [x] 4. **R-10** — 정산 확정 오더 1건을 OS **라이트·다크 두 모드**(`colorScheme` 에뮬레이션)로 열어 확인: 두 모드 모두 섹션·확정 청구중량·금액·원가(관리자) **표시 Y**, 라이트/다크 클래스 **Y** (증적 저장소 밖 비공개, 존재 여부·요약만)
- [x] 5. `npm run check:lrtm` **OK** · `npm run test:regression` 결과는 PR 본문에 원문 기재(파일 실패 시 기준 브랜치 동일 여부 포함)
- [x] 6. R-21 게시·PR 전 점검 `A=0 / B=0`

## [구현 메모]

- 렌더 단언의 안정성: 금액은 중복 매칭, 부가운임 색은 부모 div에 있어 `container.innerHTML` + `dd/dt/span` 조상 확장으로 조회하는 방식을 썼다(RTL `getByText` 정확 매칭은 "126,000 KRW" 형태와 `· ` 접두사로 실패).
- 범위 밖 확인: `OrderSettlementDetail.tsx`(신규 정산 화면)의 다크 모드는 **수정하지 않았다** — 확인 결과 별도 문제 발견 시 R-18/IMP 제안으로 분리(현재 별도 발견 없음).
- IMP 번호 직접 부여 안 함(R-15) — 개선 제안 발생 시 IMP 제안 Issue.

## [작업 결과]

- **정정 코드 커밋**: `98c2bfb67` (Jaison 정정 2건 — 원가 줄·청구중량 값 색 + 테스트 7건 보강)
- **코드 커밋**: `d93209c1a` (색 18곳 + 테스트 + regression-items — 문서 커밋과 분리)
- **완료 시각**: `2026-12-04 01:05 KST`
- **대비비(WCAG, 실제 클래스 기준 통합 수치 — 2026-12-04 01:01 재계산)**: 금액 값 라이트 **17.85**·다크 **16.12** / 항목명 라이트 **7.58**·다크 **11.99** / 부가운임 줄 라이트 **7.58**·다크 **6.91** / 합계 라이트 **5.02**·다크 **12.29** / 청구중량 라벨·값 라이트 **7.24**·다크 **10.09** / 원가 줄 라이트 **7.24**·다크 **5.82** / 확정 청구중량 값 라이트 **7.34**·다크 **9.78** — **전부 4.5:1 이상** (배경: 흰 카드·zinc-900·emerald 섹션 배경)
- **되돌리기 실실행(전체)**: 금액·항목명 라이트/다크 클래스 제거 → `Tests 5 failed | 1 passed`(FAIL) → 원복 → `7 passed`(PASS)
- **Jaison 정정 2건 반영(2026-12-04 01:05, `98c2bfb67`)**: ① 원가 줄 `text-slate-400` → `text-slate-600 dark:text-zinc-400` (원본이 slate-400이라 기존 치환이 미발견이었던 곳) ② 등록 시점 청구중량 **값** span에 `text-slate-600 dark:text-zinc-300` 추가 — 테스트를 **요소 단위 단언 7건**으로 보강, **별도 되돌리기 2건 실실행**: 원가 줄 잘못된 클래스 `1 failed`(FAIL) → 원복 `7 passed`(PASS) · 값 색 제거 `1 failed`(FAIL) → 원복 `7 passed`(PASS)
- **R-10 재확인(정정 후)**: OS 라이트·다크 두 모드 모두 원가 줄·등록 시점 청구중량 라벨·값 **판독 Y** + 판독 클래스 DOM 존재 Y (증적 비공개)
- **금액 불변**: `settled-confirmation-section.test.tsx` + `settled-confirmation.test.ts` **24건 통과** (숫자·문구·권한 동작 불변)
- **R-10(라이트/다크 두 모드)**: 정산 확정 오더 1건을 `colorScheme` 에뮬레이션으로 두 모드 열람 — **두 모드 모두** 섹션 Y·확정 청구중량 Y·금액 Y·원가(관리자) Y·라이트/다크 클래스 Y · 증적은 저장소 밖 비공개
- **회귀(로컬, 정정 후 재실행 2026-12-04 01:28 KST — 최종 통합값)**: `Test Files 2 failed | 333 passed | 1 skipped (336)` / `Tests 2533 passed | 1 expected fail | 63 skipped (2597)` — **Tests 실패 0건** (정정 테스트 1건 증가 반영). 파일 2건(`task-b360-billing-statements`·`task-b360-excel-export`)은 **기존 환경 hook timeout**으로, 동일 2건이 기준 브랜치(`a891937ce`) 이후 여러 실행(TASK-B-417 시점 포함)에서도 반복 관측된 건과 같은 유형이다(기준 브랜치 동일 여부 = 동일 환경 건으로 판정, PR CI에서 재확인)
- **`check:lrtm`**: OK (유령 0건·미등재 0건)
- **R-21**: `branch` A=0 / B=0 · `text` 게시 직전 실행
- **범위 외 변경 0건**: `git diff --stat`에 위 범위(컴포넌트·테스트·regression-items) 외 파일 없음
