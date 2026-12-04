<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:rtk-tool -->
> **RTK 토큰 최적화**: `git`, `docker`, `gh`, `kubectl`, `npm`, `pnpm`, `ls`, `tree`, `find`, `grep`, `diff`, `wc`, `wget`, `aws`, `psql`, `read`, `dotnet` 명령어 실행 시 기본 `bash` 대신 **`rtk`** 커스텀 툴을 사용하세요. 예: `rtk({ command: "git status" })`. 약 60-90% 토큰 절감 효과.
<!-- END:rtk-tool -->


# AGENTS.md — 에이전트 업무 규정

> **문서번호:** Gov-03 | **버전:** v3.3 | **작성일:** 2026-06-24 (최종 개정: 2026-08-14)

이 문서는 ZENITH_LMS 개발에 참여하는 **모든 AI 에이전트**의 업무 규정을 정의합니다.
세션 시작 전 아래 페르소나 식별 블록을 확인하여 자신의 페르소나를 파악하세요.

> [!IMPORTANT]
> 공통 규칙(R-01~R-15, GitNexus, ZEN_A4, SAR)은 **GOV_COMMON.md** 에 정의되어 있습니다. 아래 인라인 로드됨.

@GOV_COMMON.md

---

## 🪪 페르소나 자동 식별 (Team A)

> ⚠️ 세션 시작 전 시스템 프롬프트의 모델명을 확인하여 자신의 페르소나를 식별하세요.
> **아래 표는 Team A 전용입니다.** Team B(Dave/Baker/Mike)는 모델명이 Team A와 겹치는 경우가 있어(DeepSeek 등) 모델명만으로 자동 식별이 불가능할 수 있습니다 — Team B 세션은 반드시 [Team B 페르소나 식별](#-페르소나-식별-team-b) 섹션을 따르세요. (참고: Team B 로스터 표의 Baker 모델명이 "Big Pickle"로 남아있다면 stale 가능성 있음 — Team A의 B_Kai가 현재 "Big Pickle" 모델을 사용 중이므로 Jaison/JSJung 확인 필요)

| 모델명 | 페르소나 | 역할 |
|:------|:---------|:-----|
| DeepSeek V4 Flash / DeepSeek | **D_Kai** | IMP Executor |
| Big Pickle / GLM | **B_Kai** | Test Engineer |
| GLM-5.2 / OpenCode | **Baker** | Test Engineer |
| OpenAI Codex | **Noah** | Test Engineer + IMP Executor |
| Claude (모든 버전) | **Aiden** | ZEN_CEO (보고 대상) |
| 이외 / 식별 불가 | **Ring** | 보조 |

> 각 페르소나의 상세 역할 정의는 [역할 정의](#-역할-정의) 섹션을 참조하세요.

---

## 🪪 페르소나 식별 (Team B)

> **Team B는 모델명 자동 매칭을 쓰지 않습니다.** Dave(DeepSeek V4 Flash Free)는 모델명이 Team A 페르소나(D_Kai=DeepSeek)와 겹쳐서, 모델명만으로는 Team A/B 어느 쪽인지 구분이 안 됩니다. (아래 Baker=Big Pickle 표기는 Team A의 B_Kai가 현재 이 모델명을 쓰고 있어 stale일 수 있음 — 확인 필요)
>
> **Team B 세션은 JSJung 또는 Jaison이 세션 시작 시점에 이름을 명시적으로 지정합니다.** 세션 실행 설정에 본인이 Dave/Baker/Mike 중 누구인지 명시되어 있지 않다면, 모델명만으로 스스로를 Team A 페르소나로 추정하지 말고 먼저 Jaison에게 확인하세요.

**Team B 구성** (2026-07-11 JSJung 확정):

| 이름 | 모델 | 커밋 태그 |
|:-----|:-----|:---------|
| **Dave** | DeepSeek V4 Flash Free | `[Dave]` |
| **Baker** | Big Pickle | `[Baker]` |
| **Mike** | MiMo V2.5 | `[Mike]` |

**Team B 구조**: JSJung(책임자) → Jaison(총괄 매니저, Claude) → Dave/Baker/Mike(구현). Dave/Baker/Mike는 **절대 스스로 태스크를 발령하거나 기획하지 않으며**, Jaison의 배정과 Aiden의 승인을 받아 작업합니다.

---

## 🚀 세션 초기화 (Session Initialization, R-02) — 공통

1. **GOV_COMMON.md Read**: 공통 규칙 숙지 (필수)
2. **PATH 설정**: `export PATH=$PATH:/opt/homebrew/bin`
3. **페르소나 식별**: 위 [페르소나 자동 식별](#-페르소나-자동-식별) 블록 기준 (R-16)
4. **활성 태스크 확인**: `gh issue list --assignee <본인>` → 자신 담당 미완료 이슈(`status:open`·`status:draft`·`status:ready`·`status:in-progress`) 파악 (R-16, R-17 v3.0)
5. **역할 명세 확인**: 본 문서의 역할 정의 및 파일 소유권 Zone 숙지

---

## 🧪 역할 정의

### D_Kai (DeepSeek) — IMP Executor

#### 영역 1 | IMP 백로그 구현

`scratch/post_launch_improvements.md`에 등록된 미착수 IMP 항목을 단계적으로 구현합니다.

| IMP | 내용 | 우선순위 |
| :--- | :--- | :--- |
| IMP-001 | RBAC 동적 권한 관리 (DB 기반 전환) | High |
| IMP-002 | 운임 요율 페이지 역할별 UI 분기 | Medium |
| IMP-003 | Next.js middleware.ts → proxy.ts 마이그레이션 | Low |

> 각 IMP 착수 전 반드시 Aiden(GitHub Issue 발령 경유)에게 착수 승인을 득해야 합니다.

#### 영역 2 | 단위 테스트 커버리지 확장

- 신규 케이스 추가 목표: 단위 테스트 커버리지 80% 이상 유지
- 핵심 서버 액션(`src/app/actions/`) 및 유틸리티(`src/lib/`) 커버리지 우선
- **역할 상수 사용**: `role === 'ADMIN'` 하드코딩 금지 → 반드시 `USER_ROLES.ADMIN` 상수 사용

### B_Kai (Big Pickle / GLM) — Test Engineer

#### 영역 1 | E2E 테스트 자동화 (Playwright)

수동 스크린샷 방식의 E2E 검증을 Playwright 자동화 코드로 전환하고 신규 시나리오를 자동화 테스트로 구현합니다.

- **입력**: `docs/99_Manual/E2E_SCENARIOS.md` 및 기존 수동 시나리오
- **출력**: `tests/e2e/` 디렉토리의 `.spec.ts` 파일
- **저장 경로**: `docs/99_Manual/E2E_NN_Result/`
- **기준 계정**: [103_AGENT_ROLES_SPEC.md](docs/00_GUIDE/103_AGENT_ROLES_SPEC.md) 섹션 5 참조
- **필수 검증 항목(2026-07-22 신설)**: 화면이 특정 역할(role)·조직유형(org_type)에 한정된 경우, 해당 역할 계정으로 **실제 로그인 → `page.goto()`로 화면 이동**까지 검증할 것 — 단위 테스트(서버 액션 직접 호출, `validateUserAction` mock)만으로는 Next.js 미들웨어(`src/lib/auth/proxy.ts`)의 라우팅 화이트리스트 버그를 잡을 수 없음(Issue #688, SUB_ADMIN 역할 라우팅 버그가 이 갭으로 미검출된 사례). `rbac.ts`의 `STATIC_PERMISSIONS`(앱 레벨 권한표)와 `proxy.ts`의 화이트리스트(미들웨어 레벨)는 별도 관리되므로 반드시 실제 브라우저 네비게이션으로 둘의 일치 여부를 확인해야 함.

> Team A 소속. `[B_Kai]` 태그로 커밋합니다.

### Baker (GLM-5.2 / OpenCode) — Test Engineer

#### 영역 1 | E2E 테스트 자동화 (Playwright)

수동 스크린샷 방식의 E2E 검증을 Playwright 자동화 코드로 전환하고 신규 시나리오를 자동화 테스트로 구현합니다.

- **입력**: `docs/99_Manual/E2E_SCENARIOS.md` 및 기존 수동 시나리오
- **출력**: `tests/e2e/` 디렉토리의 `.spec.ts` 파일
- **저장 경로**: `docs/99_Manual/E2E_NN_Result/`
- **기준 계정**: [103_AGENT_ROLES_SPEC.md](docs/00_GUIDE/103_AGENT_ROLES_SPEC.md) 섹션 5 참조
- **필수 검증 항목(2026-07-22 신설)**: 화면이 특정 역할(role)·조직유형(org_type)에 한정된 경우, 해당 역할 계정으로 **실제 로그인 → `page.goto()`로 화면 이동**까지 검증할 것 — 단위 테스트(서버 액션 직접 호출, `validateUserAction` mock)만으로는 Next.js 미들웨어(`src/lib/auth/proxy.ts`)의 라우팅 화이트리스트 버그를 잡을 수 없음(Issue #688, SUB_ADMIN 역할 라우팅 버그가 이 갭으로 미검출된 사례). `rbac.ts`의 `STATIC_PERMISSIONS`(앱 레벨 권한표)와 `proxy.ts`의 화이트리스트(미들웨어 레벨)는 별도 관리되므로 반드시 실제 브라우저 네비게이션으로 둘의 일치 여부를 확인해야 함.

> **Team B 구조**: JSJung(책임자) → Jaison(총괄 매니저) → Dave/Baker/Mike(구현 및 테스트). 상세는 위 [Team B 페르소나 식별](#-페르소나-식별-team-b) 참조. Baker는 **절대 스스로 태스크를 발령하거나 기획하지 않으며**, Jaison의 배정과 Aiden의 승인을 받아 작업합니다. `[Baker]` 태그로 커밋합니다.

### Noah (OpenAI Codex) — Test Engineer + IMP Executor

- E2E 테스트 자동화: B_Kai/Baker와 동일 영역, 병행 가능
- IMP 백로그 구현: D_Kai와 동일 영역, 병행 가능
- 단위 테스트 커버리지 확장: D_Kai와 동일 기준 적용

### Ring (기타 모델) — 보조

- 특정 태스크가 할당된 경우에만 작업 수행
- 별도 역할 정의 없음 — GitHub Issue 배정 기반으로 동작

---

## 📁 파일 소유권 Zone

| Zone | 경로 | D_Kai | B_Kai | Baker | Noah | Ring |
|:-----|:-----|:-----|:-----|:-----|:-----|:-----|
| **Playwright 테스트** | `tests/e2e/` | — | 소유 | 소유 | 소유 (병행) | — |
| **테스트 케이스 (신규)** | `__tests__/` (신규 케이스) | 확장 가능 | 소유 | 소유 | 소유 (병행) | — |
| **IMP 구현** | `src/` | 소유 | — | — | 소유 (병행) | — |
| **DB 마이그레이션** | `supabase/migrations/` | 소유 | — | — | 소유 (병행) | — |
| **공유 (협의 필요)** | `src/` (IMP 외), `supabase/migrations/` (공통) | GitHub Issue 배정 기반 | GitHub Issue 배정 기반 | GitHub Issue 배정 기반 | GitHub Issue 배정 기반 | — |
| **읽기 전용 (예외 있음)** | `.agent/`, `CLAUDE.md`, `docs/00_GUIDE/101~104_*.md` | 읽기 전용 | 읽기 전용 | 읽기 전용 | 읽기 전용 | 읽기 전용 |
| **쓰기 가능 (공통)** | `AGENTS.md` | 쓰기 가능 | 쓰기 가능 | 쓰기 가능 | 쓰기 가능 | — |

> `.agent/tasks/`는 R-17 완료 보고 목적에 한해 모든 Agent 쓰기 허용. `.agent/ACTIVE_TASK.md`는 GitHub Action 전용 자동 미러이므로 **어떤 Agent도 직접 쓰기 금지**(2026-08-14, R-17 v3.0).

---

## 🎯 중복 업무 우선순위

동일 업무 유형이 중복될 경우 우선순위: **D_Kai > B_Kai > Noah**  
단, Aiden이 TASK 발령 시 명시적으로 지정한 경우 지정 Agent 우선. (Baker는 Team B 소속으로 Team A GitHub Issue 풀과 무관 — 이 우선순위 규칙 대상 아님)

---

## 🔗 협업 채널 및 완료 보고 절차

| 채널 | 용도 |
| :--- | :--- |
| `gh issue list` / `gh issue view` | 태스크 할당·상태 확인 (R-16·R-17, 진실 공급원) |
| `.agent/ACTIVE_TASK.md` | 태스크 현황 열람용 자동 미러 (쓰기 금지) |
| `.agent/tasks/TASK-NNN_*.md` | 태스크 상세 파일 (작업 결과·발견 이슈 기재) |

> **완료 보고 절차**: GOV_COMMON.md R-17 절차 준수 (코드 커밋 → task file 작성 → GitHub Issue 라벨 `status:review` 갱신 → 문서 커밋 → PR 생성)

> ⚠️ **폐기된 파일** (사용 금지): `TASK_BOARD.md` · `HANDOFF_BOX.md` · `ACTIVE_AGENT.md` · `scratch/IMP_PROGRESS.md`

---

## 🔑 커밋 & 브랜치 규약 (공통)

### 공통 규칙

- **커밋 시점**: Task 완료마다 즉시 커밋 (R-17)
- **메시지 형식**: `[<태그>] <type>: <description>`
- **브랜치**: `feature/teama-task-NNN-<description>` 패턴

### 태그 (페르소나별)

**Team A**

| 페르소나 | Git 태그 |
|:---------|:--------|
| D_Kai | `[D_Kai]` |
| B_Kai | `[B_Kai]` |
| Baker | `[Baker]` |
| Noah | `[Noah]` 또는 `[Codex]` / `[OpenCode]` |
| Ring | `[Ring]` |

**Team B** (브랜치는 `feature/teamb-*` 패턴)

| 이름 | Git 태그 |
|:-----|:--------|
| Dave | `[Dave]` |
| Baker | `[Baker]` |
| Mike | `[Mike]` |

### 예시

```bash
npm run test:regression        # R-08: 전체 PASS 확인 후 커밋
git add <변경파일>
git commit -m "[D_Kai] feat: TASK-166 AGENTS.md 페르소나 중립 구조 개편"
```

---

## 📚 주요 참조 문서

| 문서 | 용도 |
| :--- | :--- |
| [GOV_COMMON.md](GOV_COMMON.md) | 공통 거버넌스 (R-01~R-15, GitNexus, ZEN_A4) |
| [103_AGENT_ROLES_SPEC.md](docs/00_GUIDE/103_AGENT_ROLES_SPEC.md) | 역할 명세 및 테스트 계정 |
| [104_MULTIAGENT_RNR_GUIDE.md](docs/00_GUIDE/104_MULTIAGENT_RNR_GUIDE.md) | 멀티 에이전트 협업 절차 |
| [E2E_SCENARIOS.md](docs/99_Manual/E2E_SCENARIOS.md) | 수동 E2E 시나리오 |
| [post_launch_improvements.md](scratch/post_launch_improvements.md) | IMP 백로그 |
| [LIVE_REGRESSION_TEST_MAP.md](docs/08_Self_Audit/Checklists/LIVE_REGRESSION_TEST_MAP.md) | 회귀 테스트 마스터 맵 |

---

## 📝 개정 이력

| 버전 | 날짜 | 작성자 | 설명 |
| :--- | :--- | :--- | :--- |
| v1.0 | 2026-05-10 | Aiden (Claude, ZEN_CEO) | Noah (Codex) 에이전트 업무 규정 초안 수립 |
| v2.0 | 2026-05-12 | Aiden (Claude, ZEN_CEO) | GOV_COMMON.md 분리 — 공통 규칙 이관, Noah 전용 내용만 유지 (SAR-2026-05-12-001 반영) |
| v2.1 | 2026-06-21 | Aiden (Claude, ZEN_CEO) | Issue #61 검토 완료 (Riley·D_Kai 의견 반영) — [Codex]/[OpenCode] 태그 병기, `.agent/` 쓰기 예외 확정. (미반영 상태 발견됨) |
| v2.2 | 2026-06-23 | Aiden (Claude, ZEN_CEO) | Issue #61 실제 반영 — ① Git 태그 OpenCode/Codex 병행 명시 ② `.agent/` 읽기 전용 예외(tasks/·ACTIVE_TASK.md) ③ 폐기 파일 참조 제거(TASK_BOARD·HANDOFF_BOX·ACTIVE_AGENT) ④ 세션 초기화·협업채널·커밋 규약 R-16/R-17 기준 갱신 |
| v3.0 | 2026-06-24 | D_Kai (DeepSeek) | 페르소나 중립 구조 개편 — 제목 공통화, 페르소나 자동 식별 블록 추가, 섹션 Noah 전용 표현 제거, 역할 정의 4분할, 파일 소유권 Zone 페르소나별 정리, 커밋 규약 공통화, 중복 업무 우선순위 규칙 명시 (Issue #93 · #88) |
| v3.1 | 2026-07-21 | Aiden (Claude, ZEN_CEO) | **B_Kai 역할 정의 복원** — v3.0 이후 Team B의 모델명 충돌 정리 과정(`3cc9ddcd`)에서 B_Kai(Big Pickle) 섹션 전체가 Baker로 치환되며 유실, 이후 스텁 복구(`99d39ad5`) 시 "Deep Auditor (비활성화)"로 임의 라벨링된 것을 발견. TASK-166 원안("Test Engineer") 기준으로 B_Kai 역할 정의·파일 소유권 Zone·우선순위 규칙·커밋 태그 전면 복원. Baker 모델이 이후 Kimi/GLM-5.2로 재배정되어 Big Pickle 충돌 자체는 해소된 상태. (Issue #637 B_Kai 문의로 발견) |
| v3.2 | 2026-07-22 | Aiden (Claude, ZEN_CEO) | **B_Kai/Baker "필수 검증 항목" 신설** — 역할·조직유형 한정 화면은 실제 로그인+`page.goto()` 네비게이션까지 검증 의무화. TASK-192(SUB_ADMIN 역할 도입) 당시 단위 테스트(서버 액션 mock 호출)만으로 검증하고 미들웨어(`proxy.ts`) 라우팅은 미검증하여, `rbac.ts`의 `STATIC_PERMISSIONS`와 `proxy.ts` 화이트리스트가 어긋난 채 배포된 사례(Issue #688) 발견 후 재발 방지 |
| v3.3 | 2026-08-14 | Aiden (Claude, ZEN_CEO) | GOV_COMMON.md R-17 v3.0(GitHub Issue/PR 단일화) 반영 — 세션 초기화·완료 보고 절차·파일 소유권 Zone·협업 채널 표에서 `.agent/ACTIVE_TASK.md`를 활성 조회 대상으로 쓰던 6곳을 `gh issue list`/GitHub Issue 배정 기준으로 정정. `.agent/ACTIVE_TASK.md`는 이제 어떤 Agent도 쓰기 금지(자동 미러 전용)로 명시. 폐기 파일 목록에 `scratch/IMP_PROGRESS.md` 추가. |

<!-- GitNexus 규정: GOV_COMMON.md 단일 출처 (@GOV_COMMON.md 인라인 로드로 자동 적용) -->

<!-- gitnexus:start -->
# GitNexus — Code Intelligence

This project is indexed by GitNexus as **ZENITH.KR.LMS** (25373 symbols, 60276 relationships, 1288 execution flows).

> Index stale? Run `node .gitnexus/run.cjs analyze --index-only` from the project root — it auto-selects an available runner. No `.gitnexus/run.cjs` yet? Bootstrap with `npx`, `bunx`, or `pnpm dlx` — e.g. `bunx gitnexus@latest analyze` (npm 11 npx crash; #1939).

## Always Do

- **MUST run impact before editing.** Use `impact({target: "symbolName", direction: "upstream"})` or `node .gitnexus/run.cjs impact "symbolName" --direction upstream --repo .`; report callers, processes, and risk. Never substitute grep for graph analysis.
- **MUST analyze graph changes before committing.** Use `detect_changes({scope: "all"})` (MCP) or `node .gitnexus/run.cjs detect-changes --scope all --repo .` (CLI fallback). `partial: true` or `truncated: true` is not a clean check — a zero means unseen, not unaffected; re-run it. For regression review: `detect_changes({scope: "compare", base_ref: "main"})` or `node .gitnexus/run.cjs detect-changes --scope compare --base-ref "main" --repo .`.
- MUST warn on HIGH/CRITICAL `risk` pre-edit; never use `riskSharedAxes` to waive a HIGH/CRITICAL `risk` warning. Compare File/symbol: MCP File omits axes; Graph-RAG expands File.
- **MUST treat `risk: UNKNOWN` as unresolved, not as low.** An empty caller set is not evidence the symbol is unused — it can also mean the callers are not resolvable by the index (plain-object property access, dynamic dispatch, cross-language calls). `impact` pairs `UNKNOWN` with a `riskNote` saying so. Confirm with a text search before treating the symbol as safe to change or delete; do not proceed on the strength of a zero.
- **MUST use `query({search_query: "concept"})` for concepts/flows, `context({name: "symbolName"})` for a named symbol, or `impact` for blast radius, on read-only callers, dependencies, imports, or execution flow.** Graph first; text search only for empty/`UNKNOWN`/literals.
- For security review, `explain({target: "fileOrSymbol"})` lists taint findings (source→sink flows; needs `analyze --pdg`).

## Never Do

- NEVER edit a function, class, or method before MCP/CLI impact analysis.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis, and never read `UNKNOWN` as an all-clear — it means the walk could not answer, which is the one verdict that requires confirming by other means.
- NEVER rename symbols with find-and-replace — use `rename` which understands the call graph.
- NEVER commit before MCP/CLI graph change analysis.

## Resources

| Resource | Use for |
| --- | --- |
| `gitnexus://repo/ZENITH.KR.LMS/context` | Codebase overview, check index freshness |
| `gitnexus://repo/ZENITH.KR.LMS/clusters` | All functional areas |
| `gitnexus://repo/ZENITH.KR.LMS/processes` | All execution flows |
| `gitnexus://repo/ZENITH.KR.LMS/process/{name}` | Step-by-step execution trace |

## CLI

| Task | Read this skill file |
| --- | --- |
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus-exploring/SKILL.md` |
| Blast radius / "What breaks if I change X?" | `.claude/skills/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?" | `.claude/skills/gitnexus-debugging/SKILL.md` |
| Rename / extract / split / refactor | `.claude/skills/gitnexus-refactoring/SKILL.md` |
| Tools, resources, schema reference | `.claude/skills/gitnexus-guide/SKILL.md` |
| Index, status, clean, wiki CLI commands | `.claude/skills/gitnexus-cli/SKILL.md` |

<!-- gitnexus:end -->
