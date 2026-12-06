# R-19 다중팀 거버넌스 (Multi-Team Governance) — 상세 규정

> **참조 원본**: [GOV_COMMON.md](../../GOV_COMMON.md) R-19 요약 → 상세 내용은 본 문서
> **적용 조건**: 2개 이상의 개발팀이 병행 운영되는 경우 적용. 단일팀 운영 시 R-17만 적용.
> **현재 팀 구성**: Team A (Aiden · D_Kai · B_Kai) / Team B (JSJung · Jaison · Baker)
> **설계 목표**: 5팀까지 확장 가능한 구조로 설계됨 (2팀 병행 운영 프로세스 검증 중)

---

## 팀 리더 권한 (Team Leader Authority)

각 팀의 리더(JSJung 등)는 **팀 내부 업무 범위에서 아래 권한**을 독립적으로 행사한다:

| 권한 | 내용 |
|:----|:----|
| **Task 발령** | 팀 내 Sub-task 자율 발령 (팀 리더 서명) |
| **에이전트 투입** | 팀 내 AI Agent 자율 배정 (Baker 등 팀 소속 에이전트) |
| **Task 상태 관리** | 본인 팀 소관 GitHub Issue 라벨·assignee 독립 관리 (타 팀 Issue 라벨 수정 금지) |
| **DoD 내부 검증** | 팀 내 완료 기준 자체 검증 후 PR 제출 |
| **PR 제출** | `feature/teamX-*` → `develop` PR 생성 및 Aiden 검토 요청 |

### 팀 리더 사전 검토 의무 (2026-07-16 신설 — IMP-138 재발 방지)

**팀 리더는 팀원(구현 Agent)의 PR을 오픈하기 전에, 본인이 직접 diff와 CI 결과를 확인한 뒤에만 PR을 제출·검토 요청해야 한다.** "PR 제출 = 이미 팀 리더 검토 완료"를 의미해야 하며, PR 오픈 후 Aiden이 문제를 지적한 다음에야 팀 리더의 실질 리뷰가 시작되는 순서는 이 규정 위반이다.

- **발견 경위**: TASK-B-135(Issue #503, PR#520) — Dave가 작업 배정 11분 만에 PR을 오픈했고, Jaison의 실제 기술 리뷰(import chain 추적 등)는 Aiden 반려 코멘트 이후 2분 뒤에야 등장함이 타임스탬프로 확인됨(2026-07-16, Edward 지시로 명문화)
- **위반 시**: 팀 리더 사전 검토 없이 제출된 PR에서 Aiden이 결함(증적 오류·CI FAIL·테스트 누락 등)을 발견하면, R-17 위반 페널티와 별개로 팀 리더 본인의 "사전 검토 누락"으로 별도 기록한다

### 라이브 브라우저/DB 검증 역할 분담 (2026-07-15 JSJung 지시, Issue #473)

**Team B 구현 Agent(Dave/Baker/Mike/Gale)에게는 라이브 브라우저·DB 직접 검증을 요구하지 않는다.** 코드 diff가 설계대로 정확하고 회귀 테스트가 PASS하면 그 상태로 제출 가능하며, **실제 웹서버에서의 라이브 검증은 병합 후 JSJung이 직접 수행**한다.

- **발견 경위**: Team B 구현 Agent 3인 모두 이 검증을 실제로 제대로 수행한 전례가 없었음(엉뚱한 필드를 검증하고 PASS 보고, 요청받은 브라우저 검증 대신 SQL INSERT/SELECT/DELETE로 대체 제출 등) — 개별 실수가 아니라 이 페르소나들에게 실질적인 브라우저 기반 검증 수단이 구조적으로 취약하다는 판단(JSJung, 2026-07-15)
- **역할 분담**: 코드 논리 정확성 diff 리뷰(Jaison) · 회귀 테스트 PASS 확인(CI) → 변경 없음. 라이브 검증만 Dave/Baker/Mike/Gale → JSJung(병합 후)으로 이동
- **주의**: 이 방침은 "라이브 검증 생략"이 아니라 "검증 주체 이동"이다 — 코드 자체의 논리 결함(예외 처리 미비 등)은 diff 리뷰에서 여전히 반려 대상

## Aiden (ZEN_CEO) 전속 권한 — 불변

| 권한 | 내용 |
|:----|:----|
| **팀 간 Task 조율** | 팀 간 의존성·우선순위 결정 |
| **타 팀 Task file 수정** | 팀 A 파일 ← 팀 A만, 팀 B 파일 ← 팀 B만 (Aiden은 전체 가능) |
| **✅ 최종 전환** | PR 머지 = ✅ 승인 (오케스트레이션 책임자 Edward/Aiden — Agent 자체 선언 불가) |
| **develop → main 머지·운영 배포** | 오케스트레이션 책임자(Edward/Aiden) 권한. 병합은 Sprint 완료 기준, 운영 배포는 [211 런북](211_PRODUCTION_DEPLOY_RUNBOOK.md)에 따라 Edward 명시 지시로 실행 |
| **신규 팀 투입 결정** | Edward 승인 후 Aiden 집행 |

### 🚫 Aiden 금지 사항 — 구현 Agent 대행 실행 (2026-08-19 신설, Issue #895/TASK-1135 절차위반 재발방지)

**Aiden은 자신의 하위 도구(Agent/subagent tool)를 이용해 D_Kai·Riley·B_Kai(Team A) 또는 Dave·Baker·Mike·Gale(Team B)를 "대행"하여 코드를 작성해서는 안 된다.**

- **왜 금지인가**: D_Kai·B_Kai·Baker 등은 Aiden(Claude)이 내부적으로 호출 가능한 하위 기능이 아니라, **서로 다른 모델·플랫폼으로 별도 세션에서 실행되는 완전히 독립된 존재**다(예: D_Kai = DeepSeek/OpenCode, Baker = GLM/OpenCode — 위 페르소나 표 참조). 이들은 오직 담당자(Edward는 Team A, JSJung은 Team B)가 각자의 세션에서 직접 호출해야 하며, Aiden이 자신의 Agent 도구로 흉내내어 대신 실행할 수 있는 대상이 아니다.
- **정상 절차**: Aiden은 GitHub Issue 생성(Task 발령)까지만 수행하고 멈춘다 → 담당자가 별도 세션에서 실제 구현 Agent를 호출 → 구현 Agent가 PR 제출 → Aiden이 그 PR을 리뷰·승인·병합.
- **발견 경위**: TASK-1135(Issue #895, DEF-130)에서 Aiden이 "D_Kai에게 위임"을 자체 Agent 도구로 임시 대행 세션을 띄우는 것으로 오해해, Edward의 개입 단계를 건너뛰고 진행함. 코드 자체는 Aiden이 직접 diff·테스트를 재검증해 안전성을 확인했으나(202파일/1426테스트 PASS, 실제 RLS 시뮬레이션, 되돌리기 검증 포함), 절차상 실제 구현 Agent가 작성한 것이 아니었음. Edward 지적으로 발견, 코드는 안전성 확인 후 그대로 유지, 절차만 본 항목으로 명문화.
- **Aiden이 실제로 코드를 작성해도 되는 예외**: `feedback_defect_fix_delegation` 메모리 기준과 동일 — 1줄 오타·문서 전용 수정, 또는 Edward가 "이번 건은 직접 처리해줘"라고 명시적으로 예외를 지시한 경우만.

## 브랜치 전략 (Multi-Team)

```
Team A: feature/teama-*  ────────────────────────────→ develop (오케스트레이션 책임자 겸 Team A 리더 리뷰·머지, TeamA_Dev 없음) → main (Sprint 완료 시)
Team B: feature/teamb-*  → TeamB_Dev (Jaison 자체 병합) ─┘
Team C: feature/teamc-*  ────────────────────────────→ develop
```

**통합 책임 요약 (2026-11-20 Edward 확정)**

| 구간 | 주체 |
|:--|:--|
| 각 팀 작업 브랜치 → `팀_Dev` (예: `TeamB_Dev`) | 각 팀 리더 |
| `팀_Dev` → `develop` | 오케스트레이션 책임자(Edward/Aiden) |
| Team A | Team A 리더가 오케스트레이션 책임자를 겸직한다. `TeamA_Dev` 없이 `feature/teama-*`가 `develop`으로 직접 통합된다. |
| `develop` → `main` 병합 및 운영 배포 | 오케스트레이션 책임자(Edward/Aiden). 배포는 211 런북·Edward 명시 지시 |

### Team B 고정 통합 브랜치 — `TeamB_Dev` (2026-07-18 Edward 지시)

Team B는 개별 `feature/teamb-*` 브랜치를 **develop에 직접 PR 제출하지 않고**, 먼저 고정 브랜치 `TeamB_Dev`로 자체 병합해 최신 상태를 유지한다.

- **개별 → TeamB_Dev**: Jaison 사전검토(diff + **로컬 검증**: `npm run build` + `npm run test:regression`) 후 팀 자체 판단으로 병합 (Aiden 승인 불요). **GitHub Actions CI 완료 대기는 불요**(2026-07-20 개정 — Aiden이 develop에 직접 반영할 때 쓰는 방식과 동일하게, TeamB_Dev는 내부 통합 브랜치라 최종 게이트가 아니므로 로컬 검증으로 충분. CI 큐 혼잡으로 인한 Team B 대기 시간 문제 완화 목적)
- **TeamB_Dev → develop**: 오케스트레이션 책임자(Edward/Aiden)가 **마일스톤 기준**으로 병합한다(2026-11-20 개정 — 종전 "당일(KST 23:00) 완료분 당일 반영" 원칙 폐지). 마일스톤은 EPIC·설계 문서가 정한 완결 단위(예: 청구서관리 ① 오더정산·② 청구서 DB·③ 서버 액션)이며, Team B 리더가 마일스톤 완료를 Issue에 보고하면 오케스트레이션 책임자가 통합 시점을 정한다. 종료 시점이 불확실한 외부 선행(결제·메일 도메인 등)이나 컷오버일에 묶인 항목은 마일스톤에서 분리해 별도 통합한다. Team B 리더는 통합 PR 제출 전 아래 동기화를 마친 뒤 `develop`을 포함해 `CLEAN` 상태로 제출한다. Edward/Aiden 지시가 있으면 마일스톤 도중에도 추가 통합할 수 있다 — develop 병합은 오케스트레이션 책임자 권한(R-17 §0/R-19 불변). **이 단계는 기존 원칙(R-17 v2.2) 그대로 유지** — 실제 GitHub Actions CI 통과 확인이 원칙이며, CI가 15분 내 트리거되지 않을 때만 R-08-1 로컬 대체 검증 허용. 즉 CI 생략이 허용되는 건 개별→TeamB_Dev 단계뿐이고, develop에 실제로 반영되는 이 단계의 검증 기준은 낮아지지 않는다.
- 이전에는 `integration/teamb-YYMMDD` 형태로 매일 새 브랜치를 만들었으나(2026-07-16~18), 브랜치명이 바뀔 때마다 CI 트리거 목록을 갱신해야 하는 문제가 반복돼 **고정 브랜치로 전환**(과거 `integration/teamb-*` 브랜치는 이력 보존용으로 남겨두고 신규 작업 대상에서 제외)
#### develop → TeamB_Dev 동기화와 충돌 처리 (2026-11-14 개정, Edward 승인)

> **근거**: 2026-11-14 점검 — 통합 간격 1~25일로 불규칙, 마지막 develop→TeamB_Dev 동기화(2026-10-01) 이후 198커밋 뒤처져 회귀맵 §번호·IMP 번호 충돌 발생. 반대로 Aiden이 develop 병합 시마다 TeamB_Dev에 밀어 넣으면 **Team B 작업 중 Base가 바뀌어** 이미 끝낸 로컬 검증이 무효가 되고 병합 시점에 충돌이 몰린다. 따라서 동기화는 **당기는 방식(Team B가 시점을 통제)** 으로 한다. 충돌은 시간순으로 해소 — [107_MULTIAGENT_SCALING_PROPOSAL.md](107_MULTIAGENT_SCALING_PROPOSAL.md) 참조.

**1. 동기화 주체·시점**
- **주체**: Team B 리더(Jaison). Aiden은 TeamB_Dev에 develop을 밀어 넣지 않는다.
- **시점**: ① **새 Task 착수 전**, ② **TeamB_Dev→develop 통합 PR 제출 전**. 확인은 `git rev-list --count TeamB_Dev..develop` — 0이 아니면 동기화한 뒤 착수·제출한다(작업 사이의 빈틈에 수행).
- **진행 중인 개별 브랜치**: 강제 rebase하지 않는다. 현재 Task 검증을 마친 뒤 TeamB_Dev를 자기 브랜치에 **병합(merge)** 해 최신화한다(공유 브랜치 이력 보존). 병합 시 충돌은 그 브랜치 작성자가 해소하고 영향 테스트를 로컬에서 재실행한다.
- **Aiden의 역할**: develop 병합 시 변경한 공유 파일 목록을 PR 본문·Issue에 남기고(선택: Team B에 알림), 통합 PR은 **develop을 포함해 충돌 없이(`CLEAN`)** 올라왔을 때만 병합한다. 아니면 병합을 중단하고 Team B에 동기화를 요청한다.

**2. 병합 방향별 주체**

| 방향 | 병합 주체 | 충돌 해소 주체 |
|:--|:--|:--|
| `feature/teamb-*` → TeamB_Dev | Team B(Jaison) | Team B 작성자 |
| develop → TeamB_Dev (착수 전 동기화) | Team B 리더 | Team B 리더 |
| TeamB_Dev → develop (통합) | **오케스트레이션 책임자(Edward/Aiden)** | **기본: Team B**(Aiden이 중단·요청 후 TeamB_Dev 쪽에서 동기화). **예외: Aiden/Edward** — ① Edward 지시로 대기 불가 ② Team A 담당 파일(Ds-11·GOV 문서) 충돌 ③ 번호 재부여 등 기계적 충돌 |

**3. 충돌 발생 시 조치**
1. 격리 워크트리(R-17 §0)에서 해소한다.
2. 이미 develop에 병합된 내용을 기준으로 한다. 번호 충돌은 Team B 쪽을 재부여하고 참조(task file 등)를 grep으로 전수 정정한다.
3. 양 팀 로직이 의미상 충돌하거나 Team A 담당 파일이면 한쪽을 임의로 고르지 않고 Aiden에게 보고 후 정한다(R-19, 핵심 가드레일).
4. 해소 후 `build`와 `test:regression`을 새 DB(`supabase db reset`)에서 재실행한다. 의미 충돌은 통합 PR의 실제 CI로 확인한다(R-17).
5. PR 본문에 충돌 파일·해소 방식을 기록한다. 같은 유형이 반복되면 R-15에 따라 구조 개선 IMP로 올린다(예: IMP-186 채번, IMP-187 사전 점검 도구).
6. 반나절 안에 해소되지 않으면 Aiden이 지원한다 — 판단 기준·범위를 정해 주며, 도메인 판단이 필요한 부분은 Team B 확인을 받는다.

**4. 회피**: 분기 기간 단축(Task 사이 동기화), Team A는 Team B 영역 파일 미수정(R-19), 락파일·`package.json`·마이그레이션 등 공유 자원 변경은 별도 PR로 분리하고 사전 고지, 새 마이그레이션·RPC 버전 생성 전 develop·TeamB_Dev 양쪽의 최신 번호 확인(타임스탬프가 늦은 쪽이 양보).

- 각 팀은 `develop`을 베이스로 브랜치 생성
- PR 대상: `develop` (Team B는 팀 리더가 TeamB_Dev 통합 PR을 생성하고 오케스트레이션 책임자에게 검토 요청, Team A는 구현 Agent PR을 오케스트레이션 책임자 겸 Team A 리더가 검토)
- `develop → main` 병합 및 운영 배포: 오케스트레이션 책임자(Edward/Aiden) 권한 (Phase/Sprint 완료 기준, 배포는 211 런북·Edward 명시 지시)

## 파일 소유권 원칙

| 파일 유형 | 소유권 | 규칙 |
|:---------|:-----:|:----|
| `.agent/tasks/TASK-XXX_*_[TeamA에이전트].md` | Team A | Team B 수정 금지 |
| `.agent/tasks/TASK-XXX_*_[TeamB에이전트].md` | Team B | Team A 수정 금지 |
| GitHub Issue (`team:a` 라벨) | Team A | Team B 라벨/assignee 수정 금지 |
| GitHub Issue (`team:b` 라벨) | Team B | Team A 라벨/assignee 수정 금지 |
| 공유 코드 (`rbac.ts` 등) | 공유 | PR 선착순, 후발 팀 리베이스 |
| 회귀 테스트 맵 (`docs/08_Self_Audit/Checklists/regression-items/TASK-*.md`) | 병렬 무충돌 | **신규 케이스는 Task별 파일로만 추가(R-09 v3.10, TASK-1150)**, `LIVE_REGRESSION_TEST_MAP.md` 인덱스 직접 수정 금지. PR Checks `LRTM Sync Check`가 유령 경로·미등재·E2E 수동 표기를 점검 |
| API 상세 명세서 Ds-11 (인덱스 `docs/02_Analysis/Ds_11_API_상세_명세서.md` + 본문 분할 `docs/02_Analysis/ds11/Ds_11_*.md` — 신규 함수는 해당 도메인 분할 파일에 기재, TASK-1163) | 공유 | **구현 PR 안에서 갱신(R-12, GOV_COMMON v3.7)**, PR 선착순·후발 팀 리베이스. 신규 Server Action이 baseline(`scripts/ds11-sync-baseline.json`) 밖에서 Ds-11에 없으면 PR Checks `Docs Sync Check`가 경고(비차단) |
| Migration 파일 | 작성 팀 | 타 팀 읽기 전용 |

## TASK 번호 채번 규칙 (v2.0 — 팀 접두사 체계)

각 팀은 독립 접두사를 사용하여 구조적으로 충돌을 방지한다.

| 팀 | 채번 형식 | 예시 | 비고 |
|:---|:--------:|:-----|:-----|
| Team A (Aiden 관할) | `TASK-NNN` | TASK-151 | 기존 TASK-001~150 연속 |
| Team B (JSJung 관할) | `TASK-B-NNN` | TASK-B-001 | 001부터 독립 순번 |
| Team C+ (향후) | `TASK-C-NNN` 등 | TASK-C-001 | 팀 투입 시 Aiden이 접두사 지정 |

**채번 절차**:
- 채번 전 `./scripts/next-task-number.sh [A|B|C]` 실행(본인 팀 최대값 + 1을 `.agent/tasks/` 파일명 기준으로 자동 산출 — 타 팀 확인 불요, 충돌 구조적 불가)
- 채번 즉시 `.agent/tasks/TASK-XXX_*.md` 상세 파일 생성으로 번호 선점
- 기존 TASK-NNN으로 발령된 타팀 Task(TASK-139/140/142 등)는 그대로 유지 (소급 변경 없음)

> **(Issue #86 Phase 4, 2026-07-07)** Task 발령 자체는 GitHub Issue 생성으로 전환됨(GOV_COMMON.md R-17 참조). 위 채번 절차는 담당 Agent가 Issue를 인지하고 **착수(🔄)하는 시점**에 수행한다 — 발령(Issue 생성) 시점에 미리 번호를 선점하지 않는다.

## DEF 번호 채번 규칙 (v1.0 — 팀 접두사 체계, 2026-07-24 Edward 지시)

TASK 번호와 달리 DEF(결함) 번호는 팀 간 공유 채번 체계 없이 전역으로 운영되어 왔고, 같은 날 Team A와 Team B가 각자 "다음 번호"를 독립적으로 계산하면서 **하루에 세 차례 연속 충돌**이 발생했다(DEF-121: Team A vs TASK-B-192/Issue #728, DEF-121: Team A vs TASK-B-193/Issue #741, DEF-124: Team A vs TASK-B-197/Issue #778 — 상세 경위는 Issue #773 코멘트 이력 참조). TASK 번호와 동일한 팀 접두사 체계를 DEF 번호에도 적용해 구조적으로 충돌을 방지한다(Edward 지시, 2026-07-24).

| 팀 | 채번 형식 | 예시 | 비고 |
|:---|:--------:|:-----|:-----|
| Team A (Aiden 관할) | `DEF-NNN` | DEF-126 | 기존 DEF-001~125 연속(팀 구분 없이 전역 채번되던 이력 그대로 유지) |
| Team B (JSJung 관할) | `DEF-B-NNN` | DEF-B-001 | 001부터 독립 순번, 신규 등록분부터 적용 |
| Team C+ (향후) | `DEF-C-NNN` 등 | DEF-C-001 | 팀 투입 시 Aiden이 접두사 지정 |

**채번 절차**:
- 채번 전 `./scripts/next-def-number.sh [B]` 실행(TASK 번호와 동일 스크립트 패턴) — `.agent/defects/` 파일명뿐 아니라 `.agent/ACTIVE_TASK.md`·`.agent/VIOLATION_TRACKER.md`·`supabase/migrations/*.sql` 파일명까지 함께 스캔(정식 defect 리포트 파일 없이 마이그레이션 파일명에만 번호를 쓴 경우도 있었음 — DEF-124/TASK-B-197 사례 참고)
- 채번 즉시 `.agent/defects/DEF-(B-)NNN_*.md` 파일 생성 또는 참조 문서에 등재해 번호 선점
- **기존 DEF-001~125(팀 구분 없이 전역 채번되던 시절 번호)는 그대로 유지 (소급 변경 없음)** — TASK-139/140/142 선례와 동일 원칙
- Team B는 이번 결정 시점 이후 신규 등록하는 결함부터 `DEF-B-NNN`을 사용한다. 기존에 이미 `DEF-121`~`DEF-124`로 통용 중인 Team B 결함(Issue #741/TASK-B-193, #771/TASK-B-195, #778/TASK-B-197 등)은 소급 변경하지 않는다.

## 팀별 작업 조회 (2026-08-14, R-17 v3.0 — ACTIVE_TASK.md 팀별 상세 표 폐지)

Task 상태는 더 이상 `.agent/ACTIVE_TASK.md`의 팀 섹션이 아니라 GitHub Issue 라벨로 구분한다.

```bash
gh issue list --label team:a    # Team A (Aiden 관할)
gh issue list --label team:b    # Team B (JSJung 관할)
gh issue list --label team:c    # Team C+ (향후 팀 리더 관할)
```

## 위반 처리

- R-17 위반 페널티는 팀 내부에서도 동일 적용
- 팀 리더 권한 남용(타 팀 파일 수정·타 팀 Task 발령) → 팀 리더 경고 + Aiden 중재
- 이번 TASK-139/140 관련 Jaison의 위반: **규정 미비에 의한 소급 면제** (R-19 최초 적용 기준)
