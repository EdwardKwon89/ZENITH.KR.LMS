# TASK-B-426 | 대리점 정산 조회 화주별 요약 표의 화주명 중복 표시 수정

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1693](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1693) (type:fix, priority:p3) |
| **담당 / 검증** | Worker: Mike · 발령: Jaison(JSJung 지시, 2026-12-06) · Auditor: Jaison |
| **착수** | 2026-12-06 01:46:31 KST (`date` 출력 — 착수 코멘트) · 예상 완료 2026-12-06 04:30 KST |
| **브랜치** | `feature/teamb-task-b426-agency-settlement-duplicate-name` (origin/TeamB_Dev `3dcf2ef31` 기준, 선행 커밋 0건) |
| **결함 보고서** | `.agent/defects/DEF-B-176_대리점_정산_요약_화주명_중복_표시.md` (R-18, 긴급도 제안 Low) |
| **상태** | `status:review` |

## 현상·원인 (발령 본문 — Jaison 코드 확인)

- **현상**: `/agency/settlements` 「화주별 정산 요약」 표에서 화주명이 각 행 위에 한 번 더 보인다. 데이터 행은 화주당 1개, 건수·합계는 영향 없음.
- **원인**: `ShipperSettlementTable.tsx`의 `<tbody>` 안 행 묶음에 `<optgroup label={row.shipperName}>` 사용 — `optgroup`은 `select` 전용 요소라 브라우저가 `label`을 별도 글자로 그린다. 6/17(TASK-153)부터의 코드로 `main`·`develop`·`TeamB_Dev` 동일.

## 판정 기준 (발령 본문)

1. 화주당 화주명이 **한 번만** 보인다.
2. 행 펼치기·접기, 하위 오더 표, 빈 결과 표시는 그대로다.
3. `tbody` 안에 `optgroup`이 없고 React key가 유지된다(`<Fragment key={row.shipperId}>`).
4. **실제 컴포넌트를 렌더**하는 테스트로 화주명 노출 횟수·`optgroup` 0개·펼치기 동작을 값 단언하고, **수정 전 FAIL**을 확인한다.

**범위 밖**: 다른 화면·문구·스타일, 서버 액션, DB. `UpsBaseRateMatrix.tsx`의 `optgroup`은 대상 아님.

## 변경 파일

| 파일 | 변경 |
|:--|:--|
| `src/app/[locale]/(dashboard)/agency/settlements/ShipperSettlementTable.tsx` | 행 묶음 `<optgroup label style>` → `<Fragment key={row.shipperId}>` (닫는 태그 포함) |
| `tests/unit/agency/shipper-settlement-table.test.tsx` | 신규 렌더 테스트 4건 (판정 기준 1~4) |
| `.agent/defects/DEF-B-176_*.md` | 결함 보고서 (R-18) |
| `docs/08_Self_Audit/Checklists/regression-items/TASK-B-426_*.md` | 회귀 항목 |

## DoD

- [x] 결함 보고서 `.agent/defects/DEF-B-176_대리점_정산_요약_화주명_중복_표시.md` (R-18, 긴급도 제안 Low)
- [x] 코드 커밋(`3f066e8fa`) → task file `[작업 결과]`·`[발견 이슈]` → `check-R17-DoD` → 문서 커밋(본 file · DEF-B-176 · 회귀 항목)
- [x] `npm run build` 성공 · `npm run test:regression` **실패 0건**(`355 passed | 1 skipped (356)`, `Tests 2744 passed …`) · `npm run check:lrtm` OK · 회귀 항목 `regression-items/TASK-B-426_*.md` 등재
- [x] 로컬 화면 확인(R-10, 증적은 저장소 밖) — **확인 완료**(수정 전 `optgroup` 2개 → 수정 후 0개, 실제 브라우저)
- [x] R-21 점검(`r21_precheck.sh branch`·`text`) → PR [#1694](https://github.com/EdwardKwon89/ZENITH.KR.LMS/pull/1694) (base `TeamB_Dev`, `Refs #1693`) → `gh pr checks` 최종 head 8/8 → `status:review` (병합하지 않음)

## [작업 결과]

- **커밋**: 코드 `3f066e8fa`(`ShipperSettlementTable.tsx` + 렌더 테스트 4건) / 문서(본 file · DEF-B-176 · 회귀 항목)는 아래 문서 커밋
- **수정**: 행 묶음 `<optgroup key label style>` → `<Fragment key={row.shipperId}>` (닫는 태그 포함) — 판정 기준 3 충족. 다른 화면·문구·스타일·서버·DB는 건드리지 않음(`UpsBaseRateMatrix.tsx` 제외)
- **렌더 테스트**: `tests/unit/agency/shipper-settlement-table.test.tsx` 4건 — ① 화주당 화주명 1회 + `optgroup` 0개 + `tbody > tr` 구조 ② 행 값 유지 + 펼치기(하위 오더 표시)↔접기(제거) ③ 빈 결과 표시 ④ 행 간 화주명 혼입 0건
- **수정 전 FAIL**: 컴포넌트 임시 revert → **`Tests 3 failed | 1 passed (4)`** (판정 기준 1·2·3 계열 FAIL, 빈 결과 표시 1건은 불변 단언으로 통과) → 복원 후 **`4 passed (4)`**
- **검증**:
  - `npm run build` 성공
  - `npm run test:regression`: **`Test Files 355 passed | 1 skipped (356)` / `Tests 2744 passed | 1 expected fail | 16 skipped (2761)` — 실패 0건**
  - `npm run check:lrtm` OK (Vitest 356 · 맵 등재 261 · 유령 0 · 미등재 0)
- **R-10 로컬 화면 확인(실제 브라우저, 증적은 저장소 밖)**: 사전 통보 후 제 워크트리 dev 서버를 **3001 포트**로 기동(3000 포트 서버·`db reset`·재기동 미이용)해 대리점 계정으로 `/ko/agency/settlements` 확인 —
  - **수정 전 확인**: `tbody` 안 `optgroup` **2개**(실제 브라우저 DOM)
  - **수정 후**: `optgroup` **0개**, 표 내 화주명 텍스트 **각 1회**, 데이터 행 2건, 펼치기 구조 유지
  - 스크린샷 증적은 저장소 밖 보관, dev 서버는 확인 후 종료
- **R-21 점검(`branch`·`text`)**: 아래 [R-21 점검 결과]에 기재(마지막 커밋 뒤 실행)

## [R-21 점검 결과] — `r21_tools/r21_precheck.sh` 출력 그대로

**`branch` (기준 `origin/TeamB_Dev`, 마지막 보완 커밋 `19e0b40e4` 뒤)**

```
기준: origin/TeamB_Dev...HEAD (추가 줄만, 바이너리 제외)
  커밋 메시지: A=0 B=0
합계: A=0 (0이어야 함)  B=0 (건수 보고 후 문맥 확인)
```

- 이전 커밋(`947f24d49`) 시점에는 본 file에 `B=1`이었고, 문맥 확인(BUG 표시 요약으로 보안 정책 서술 아님) 후 해당 표현을 정정해 `B=0`이 되었다.

**`text` (PR #1694 본문)**

```
게시 전 글 점검: A=0 (0이어야 함)  B=0 (건수 보고 후 문맥 확인)
```
