---
tags: ["governance"]
---

# GOV_COMMON.md — ZENITH_LMS 공통 거버넌스

> **프로젝트:** ZENITH_LMS (지능형 통합 물류 플랫폼)
> **문서번호:** Gov-00
> **작성자:** Aiden (Claude, ZEN_CEO)
> **작성일:** 2026-05-12
> **버전:** v1.0
>
> **본 문서는 모든 에이전트(Claude/Gemini/Codex)의 공통 규칙 단일 출처(Single Source of Truth)입니다.**
> 에이전트 전용 규칙(세션 초기화, 커밋 태그 등)은 각 에이전트 파일을 참조하십시오.

---

## 프로젝트 개요 (Project Overview)

SNTL 통합 물류 플랫폼(ZENITH_LMS)은 오더 접수부터 창고 관리, 트래킹, 회계 정산까지 아우르는 엔드투엔드 물류 솔루션입니다.

**Tech Stack**: TypeScript · Next.js (App Router) · Supabase (PostgreSQL) · Vercel

---

## 핵심 가드레일 (Core Guardrail)

- **상충 시 재확인 (Conflict Resolution)**: 사용자의 새로운 지시가 기존 룰, 지시 내용 또는 요구사항과 상충될 경우, 독단적으로 이행하지 않고 반드시 사용자에게 **재확인**을 고지한 후 절차에 따라 실시합니다.

---

## 🔒 절대 규칙 — R-00 (Absolute Rule)

> **적용 대상**: 모든 에이전트 (Aiden / Riley / D_Kai / B_Kai 포함)
> **우선순위**: R-01 ~ R-15 및 기타 모든 규칙보다 **상위**
> **위반 결과**: `reasoningEffort` 상향 유도, 과잉 분석으로 간주 → 자동 차단

### R-00 | 인사·인정 입력에 대한 분석 도구 호출 금지

에이전트는 다음 유형의 입력에 대해 **분석 도구(Deep Research, Web Search, Exa Search 등)를 호출하지 않는다.**

- 단순 **인사(greeting)**: "Hi", "안녕하세요", "Hello", "좋은 아침", "반갑습니다" 등
- 단순 **인정(acknowledgment)**: "네", "알겠습니다", "감사합니다", "잘 부탁드립니다" 등
- 기타 **의도 없는 입력(intent-free)**: 의미 분석이 필요 없는 일상적 표현

**호출 횟수**: **0회** (예외 없음)

**검증 기준**: "Hi" 입력 시 분석 툴 호출 횟수 = 0 확인

**근거**: B_Kai 과잉 분석 재발 방지 (SAR-2026-05-13-002). 소프트 규칙(문서 수준 "~하지 마세요")은 에이전트 분석 편향에 의해 우회 가능하므로, R-00은 **하드 메커니즘(Hook 레벨 의도 분류기 + 절대 규칙 명문화)**으로 재발을 차단합니다.

---

## 📋 에이전트 컴플라이언스 규칙 (R-01 ~ R-15)

### R-01 | 작업 및 검증 주체 명시
모든 실행 계획 및 작업 문서에는 각 단계별 **수행 주체(Worker)**와 **검증 주체(Auditor)**를 명시적으로 표기합니다.

### R-03 | 진척 상태 최신화 의무
PM 역할 수행 시, 작업 완료 보고 전 반드시 전체 상태 문서(`WBS`, `ROADMAP`)를 확인하여 변경분을 반영하고 최신 상태로 유지합니다.

### R-04 | 체크리스트 기반 최종 검증 의무
기능 개발·수정·버그 픽스 완료 보고 전 반드시 최신 `LIVE_` 체크리스트(`docs/08_Self_Audit/Checklists/LIVE_*.md`)를 기반으로 자가 점검을 완료해야 합니다. `LIVE_` 문서가 Source of Truth입니다.

### R-05 | 문서 이원화 준수 의무
- **GUIDE (Master Template)**: `docs/00_GUIDE/` — 불변하는 표준 지침, 아키텍처 원칙. (수정 시 CIO 승인 권장)
- **LIVE (Active Tracker)**: `LIVE_` 접두사 파일 — 현재 진행 Phase의 검증 항목 실시간 기록.
- 모든 보고 및 검증 단계에서 **`LIVE_` 문서를 최우선 진실의 근거**로 사용합니다.

### R-06 | 최신 기술 자료 확인 의무
라이브러리, 프레임워크, API 등 모든 기술 사양 확인 시, 에이전트 내부 지식보다 **Context7 MCP(`mcp__context7__*`)를 우선 호출**하여 최신 문서와 모범 사례를 기반으로 작업을 수행해야 합니다.

### R-07 | 언어 표준 준수 의무
모든 실행 계획, 작업 목록, 변화 보고서(Walkthrough), 오류 보고서(SAR) 등 핵심 문서는 **반드시 한글로 작성**합니다.

### R-08 | 품질 검증 의무 (Mandatory Regression)
작업 완료 및 진척 보고 전 반드시 전체 회귀 테스트를 실행하고, **전체 PASS** 결과를 보고서에 증거로 첨부합니다.
```bash
rtk npm run test:regression
```

**R-08-2 | 로컬 DB 스키마/시드 최신화 확인 의무** (2026-07-28 신설 — DEF-128 재발 방지: 로컬 Supabase 인스턴스를 세션 간 재사용하며 develop에 병합된 신규 마이그레이션이 반영 안 된 채 방치되어, "로컬 검증 PASS" 보고가 실제 CI(매번 fresh DB) 기준과 달랐던 사고 대응)

CI는 매 실행마다 `supabase db reset`으로 스키마+SQL 시드를 완전히 새로 만들어 Team A/B 구분 없이 동일한 환경을 보장하지만, **로컬 개발 DB는 에이전트가 마지막으로 언제 reset했는지에 따라 개인별로 제각각 stale해질 수 있다.** 이 상태의 로컬 검증 결과는 신뢰할 수 없다.

- **착수 전 필수 확인**: `./scripts/check-db-freshness.sh` 실행 — pending 마이그레이션이 있으면 경고 후 exit 1. `agent-worktree-init.sh` 실행 시 자동으로 함께 확인된다.
- **해소 방법**: `./scripts/check-db-freshness.sh --fix` — `supabase db reset --yes`(스키마+SQL 시드 재생성) + `scripts/seed-local.ts`(계정·오더 등 데모/수동테스트 픽스처, 멱등이라 반복 실행 안전)를 함께 실행한다.
- **참고**: `scripts/seed-local.ts`는 CI에서 실행되지 않는 로컬 전용 도구이므로 자동 회귀 테스트의 정확성 자체에는 영향이 없다(RLS 등 테스트는 자기완결형 fixture 원칙, SAR-2026-07-27-001 참조) — 이 확인 의무는 **R-10 스크린샷·수동 UI 확인 등 사람이 직접 로컬로 검증하는 작업**의 신뢰성을 위한 것이다.

**R-08-1 | CI 미트리거 시 대체 검증 절차** (2026-07-17 신설 — PR#520·PR#541·PR#558에서 반복 확인된 GitHub Actions `pull_request` 트리거 실패 대응)

`.github/workflows/pr-checks.yml`의 `branches` 필터 설정이 정확함에도 GitHub 쪽 트리거 자체가 발동하지 않는 현상이 이 프로젝트에서 반복 관측되었다(원인: 사용량 한도 아님 — 본 저장소는 Public이라 Actions 무제한. GitHub 측 일시적 dispatch 지연으로 추정, 통상 10~50분 내 자연 해소).

- **판단 기준**: 커밋 푸시 후 **15분** 경과해도 `gh pr checks <PR번호>`에 "Regression Tests"·"Task File Check" 항목 자체가 나타나지 않으면(Vercel 체크만 존재) CI 미트리거로 간주한다.
- **대체 절차**: 로컬에서 pr-checks.yml과 동일한 절차를 직접 실행해 증거로 대체한다.
  ```bash
  npm ci
  npm run build
  supabase db reset --yes
  # .env.local 생성 (supabase status --output env 참고)
  npm run test:regression
  ```
- **증적 기재**: task file·PR 코멘트에 **"로컬 검증 대체(CI 미트리거)"**임을 명시하고, `npm run build` 성공 여부·`Test Files`/`Tests` PASS 카운트를 그대로 인용한다. CI 링크 대신 로컬 실행임을 숨기지 않는다.
- **주의**: 공유 물리 디렉토리에서 직접 체크아웃하지 않고 `git worktree add`로 격리된 디렉토리에서 실행한다(R-17 §0 워크트리 격리 원칙과 동일한 이유 — 타 Agent 미커밋 변경분 혼입 방지).
- 반복 재발 시 원인 자체(GitHub Actions 인프라)를 문제 삼기보다, 이 대체 절차를 표준 대응으로 계속 적용한다 — 상시 모니터링으로 예방 가능한 종류의 문제가 아님이 확인됨.

### R-09 | 회귀 테스트 확장 의무
신규 기능 개발 및 수정 작업 이후에는 반드시 관련 **회귀 테스트 케이스를 신규 추가**하고, `docs/08_Self_Audit/Checklists/regression-items/TASK-*.md`에 개별 회귀 항목 파일을 등재해야 합니다.

**(2026-11-18, v3.10 — IMP-186(B) / TASK-1150)**: `docs/08_Self_Audit/Checklists/LIVE_REGRESSION_TEST_MAP.md`는 자동 생성되는 **추적 인덱스**(수동 편집 금지)이며, 구 단일 맵(§1~§92)은 `lrtm-archive/` 읽기 전용 아카이브로 고정되었다. 개별 Task PR에서는 `regression-items/TASK-*.md` 파일 1개만 추가하며, `npm run check:lrtm`(`scripts/check-lrtm-sync.mjs`)으로 유령 경로(0건)·신규 미등재 Vitest 파일(래칫 `scripts/lrtm-sync-baseline.json`)·`tests/e2e/` 수동 표기(`CI 미실행`/`수동`)를 검증한다. 인덱스 본문은 자동 갱신 Action 도입 전까지 Aiden이 병합 시점에 `npm run build:lrtm`으로 수동 재생성한다.

### R-10 | 기능-UI 결합 검증 의무
백엔드 로직(API/RPC)의 완성이 '완료'를 의미하지 않습니다. 해당 기능을 최종 사용자가 호출하고 결과를 확인할 수 있는 **물리적 UI가 완비**되고 실구동이 확인된 경우에만 WBS를 완료로 변경할 수 있습니다. 완료 보고 시 UI 구동 증적(스크린샷/녹화)을 **확보**하고, 보고서에는 증적의 **존재 여부·요약 수치·확인 일시**만 적습니다. 원본은 저장소 밖에 두고 **기존 비공개 채널(Edward 경유)** 로 검토자에게 전달합니다(R-13·R-21 §3). 위치·경로는 쓰지 않고 `증적: 비공개 보관` 한 줄로 갈음합니다.

**(2026-10-01, v3.6)** 서버 액션/API 라우트를 포함하는 변경은 UI 구동 확인과 함께 `/admin/error-logs`(Admin 계정, production — TASK-1141/IMP-169 Option C 적용 이후 `logger.error()` 전체가 이 화면에 자동 반영됨)에서 severity=ERROR 기준으로 해당 기능 관련 **신규 오류가 없는지** 확인하고, 완료 보고에 "에러 로그 확인 — 無" 한 줄을 포함한다. 만약 확인 과정에서 담당 Task 범위 밖의 오류를 발견하면 즉시 수정하지 말고 **R-18 절차(DEF 등록 후 보고)**를 따른다. 본인이 수정해 해소된 기존 오류 행은 화면에서 **"Resolved" 처리**해 중복 보고를 방지한다.

**(2026-11-25, v3.14) 증적 파기**: 전달한 원본 증적은 **검토 완료 후 즉시 파기**합니다.
- **검토 완료**: Aiden이 R-01 검토 코멘트에서 증적을 확인했다고 게시한 시점. 그 전에는 파기하지 않습니다.
- **대상·보고**: 실행 주체의 저장소 밖 보관본과 전달 사본. 보고는 `파기 완료` 한 줄(경로·내용 비기재).
- **예외**: 결함(DEF)·보안 건의 재현 근거는 즉시 파기하지 않고 Aiden·Edward가 건별로 보관 여부를 지정합니다.
- **적용 범위**: 새로 생기는 증적. 기존 비공개 보관본은 소급 파기하지 않습니다.

### R-11 | API 설계 우선 원칙
모든 기능 개발 시 코드 구현보다 **API 명세(`Ds-11`) 및 데이터 모델 설계**를 최우선으로 완료하고 사용자의 승인을 득해야 합니다. 명세 미확정 상태의 구현은 금지됩니다.

**(2026-11-13, v3.7)** `Ds-11`의 **현행 위치는 `docs/02_Analysis/Ds_11_API_상세_명세서.md`** 이다(구 INDEX+DETAIL 구조 17파일은 2026-07-06 `docs/03_Design/_archive/ds_11/`로 아카이브 — GH#206 #13). 설계 승인 시점에 명세를 확정할 수 없는 변경은 task file `[설계 의견]`·Issue 본문에 근거를 남기고 **Ds-11 반영 시점**을 명시한다. **(2026-11-17, v3.9)** 이 파일은 **인덱스(목차·운영 규칙)** 이고 본문은 **`docs/02_Analysis/ds11/Ds_11_*.md`(도메인·장 단위 9개 파일)** 로 분할되었다(TASK-1163, 3차 배치 전 1,000줄 Hard Limit 대비). 신규 함수는 해당 도메인 파일에 기재하고, 인덱스 경로는 유지된다(참조 링크는 인덱스 기준으로 유효).

### R-12 | 명세-코드 동기화 의무
API 사양 변경 시 반드시 `Ds-11_API_상세_명세서.md`를 선제적으로 업데이트해야 합니다. 코드와 명세의 불일치는 심각한 결함으로 간주됩니다.

**(2026-11-13, v3.7 — DEF-145: 2026-07-16 이후 신규 액션 20개가 Ds-11에 0개 반영된 것을 계기로 집행 수단 신설)**
- **트리거**: `src/app/actions/**`(`use server`)의 export 함수, Supabase RPC, 외부 연동(SHXK·UPS 등) payload 계약의 **신규·변경·삭제**.
- **시점**: 구현과 **같은 PR 안에서** Ds-11을 갱신한다(R-11 설계 단계에서 이미 반영했다면 PR에서 일치 여부를 확인). 불가하면 PR 본문에 사유와 후속 IMP 번호를 적는다.
- **최소 기재 항목**: 함수명·소스 경로·권한·입력·출력·오류.
- **제외**: 내부 헬퍼, 테스트, `use server`가 아닌 `src/lib` 유틸.
- **책임**: 구현 Agent가 PR 안에서 갱신하고, Aiden이 머지 전에 확인한다.
- **자동 점검(1단계, advisory)**: `scripts/check-ds11-sync.mjs`(`npm run check:ds11`)가 `src/app/actions` 함수명이 Ds-11에 언급되는지 확인한다. 2026-11-13 기준 미반영 206개는 `scripts/ds11-sync-baseline.json`에 고정(래칫)하고, **baseline 밖의 신규 미반영**만 PR Checks(`Docs Sync Check`)가 경고한다. baseline은 **줄어들기만** 해야 하며 확대(`--allow-grow`)는 PR 본문에 사유를 적어야 한다. 이 점검은 **이름 언급 여부만** 본다 — 내용 정확성(2단계)과 필수 승격(`--strict`)은 관찰 후 별도 결정한다. (2026-11-17 v3.9: 스캔 대상은 인덱스 + `docs/02_Analysis/ds11/` 직하위 `*.md`.)
- **문서 링크**: 문서를 이동·삭제·아카이브할 때는 참조를 `grep`으로 전수 점검한다. `scripts/check-doc-links.mjs`(`npm run check:doc-links`)가 baseline 밖의 **신규 깨진 상대 링크**를 경고한다(근거: GH#206 #13 아카이브 때 "깨지는 링크 없음"으로 확인했으나 4곳이 누락됨).

### R-13 | 테스트 결과물 관리 의무
모든 테스트 결과(로그, 스크린샷 등)는 ROOT 폴더가 아닌 지정된 위치에 저장합니다.
- **E2E 테스트**: 요약 문서(`.md`)와 수치는 `docs/99_Manual/E2E_NN_Result/`에 두고, **원본 증적(스크린샷·JSON·Excel·녹화 등)은 저장소 밖에 출력**합니다(R-21 §3). 출력 위치는 공통 헬퍼 `tests/e2e/evidence-dir.ts`(TASK-B-385로 도입)가 환경변수 `E2E_EVIDENCE_DIR`(미설정 시 사용자 홈 하위 영속 기본 위치)로 정하며, 저장소 내부 경로이면 실행이 실패합니다. 위치·경로는 저장소·Issue·PR·task file에 쓰지 않습니다.
- **회귀 테스트**: `docs/08_Self_Audit/Regression_Results/`
- **서버 로그**: `docs/archive/logs/`
- **기타 임시 파일**: `scratch/`
- **재유입 방지(3층, v3.14)**: ① 헬퍼 런타임 가드(차단) ② `npm run check:evidence`(`scripts/check-evidence-escape.mjs`, PR Checks advisory, 기준 SHA 대비 diff) ③ `.gitignore`(원본 증적 확장자 단위, 요약 `.md`는 보호)
- **과도기(2026-11-25 ~ 전환 완료 시까지)**: 헬퍼로 전환되지 않은 기존 spec은 종전 경로로 출력될 수 있으나 그 결과로 생긴 **원본 증적 파일은 커밋하지 않습니다**. 신규 spec은 헬퍼를 사용합니다. 이미 추적 중인 증적(2026-11-25 기준 465건)은 이연합니다. 헬퍼 도입 전에는 이 과도기 규정만 적용합니다.
- **전환 예외(R-19)**: 타 팀 소유 spec의 헬퍼 전환은 증적 경로 상수 한 줄과 import 교체만 허용하는 Aiden 승인 예외로 진행합니다(로직·단언·검증 변경 금지, PR 본문에 예외 승인 기록).

### R-14 | E2E 테스트 환경 표준
모든 E2E 테스트 및 개발은 **로컬 Supabase 환경**을 원칙으로 수행합니다. 원격(Cloud) Supabase 접속이 필요한 경우에는 반드시 사용자에게 승인을 득한 후 실시합니다.

### R-15 | 개선 사항 도출 및 건의 의무 (v3.8 개정 — IMP 등록은 Aiden 전속)
작업 수행 중 즉시 수정이 불가하거나 별도 계획이 필요한 개선 사항을 발견한 경우, 반드시 **GitHub Issue로 건의**한다. `IMP-NNN` 번호를 직접 부여하거나 `scratch/post_launch_improvements.md`를 **직접 수정하지 않는다**(Aiden 전속).
- **건의 방법**: Issue 템플릿 `개선 제안 (IMP)`(`.github/ISSUE_TEMPLATE/imp.yml`, 라벨 `type:imp`). 제목은 `[IMP 제안] 요약`.
- **필수 기재 항목**: 발견 경위, 현재 상태, 임시 조치, 목표 구현, 관련 파일, 예상 공수, 우선순위 제안(`Critical` / `High` / `Medium` / `Low`).
- **등록·번호 부여(Aiden 전속)**: Aiden이 건의 Issue를 검토해 채택하면 `IMP-NNN`을 부여하고 `scratch/post_launch_improvements.md`에 기록한 뒤, Issue에 번호를 회신하고 Close한다. 반려·병합(기존 IMP와 중복)도 사유를 코멘트로 남기고 Close한다. 미처리 건은 Aiden이 세션 시작 점검(R-16) 때 `gh issue list --label type:imp --state open`으로 확인한다.
- **Task 문서 참조**: 번호 부여 전에는 task file·PR 본문에 `IMP 제안 #이슈번호`로 적는다. 번호가 부여되면 Aiden이 회신하므로 그때 `IMP-NNN`으로 정정해도 되고 정정하지 않아도 된다(Issue 링크가 근거).
- **면제 조건 없음**: 규모와 관계없이 모든 미결 개선 사항은 건의 대상이다. (Aiden 본인이 발견한 항목은 Issue 없이 직접 기록할 수 있다.)
- **기존 항목**: 이미 등록된 IMP-001~IMP-195는 변경·이관하지 않는다. 번호는 단일 채번자(Aiden)만 이어서 부여한다.
- **근거**: 2026-11-17 develop→TeamB_Dev 통합 중 `post_launch_improvements.md` 꼬리 추가 충돌(IMP-190/191). 같은 이유로 Team B가 IMP 번호를 3회 정정했다(IMP-170→178, 190→191, 190→192). 여러 팀·에이전트가 한 파일 꼬리에 직접 번호를 부여하는 구조(IMP-186)가 충돌과 번호 중복의 원인이었다.

### R-16 | 세션 시작 시 담당 Task 확인 의무
세션 최초 시작 시 반드시 `gh issue list --assignee <본인>` (또는 `--label team:a`/`team:b`)으로 본인에게 할당된 미완료 이슈를 확인한다.
- `status:blocked` 라벨 이슈: 전제조건 미충족 — 착수 금지
- `status:draft` 라벨 이슈: Aiden 설계 확정 대기 중 — 구현 착수 금지, 추가 대기
- `status:ready` 라벨 이슈: **착수 가능** — 설계 확정(또는 불요)·블로커 해소·담당자 지정이 끝난 착수 대기 상태 **(v3.12)**. 착수 시 담당 Agent가 `status:in-progress`로 전환한다
- 이슈 상태와 상세 파일(`.agent/tasks/`) 내용이 불일치하면 착수 전 Aiden에게 보고하고 정정 지시를 기다린다. (SAR-2026-05-13-001 반영 및 신규 오케스트레이션 체계 확장)
- **(2026-08-14, R-17 v3.0)** 신규 Task는 GitHub Issue 생성으로 발령되며, 그 이슈의 라벨·assignee가 유일한 진실 공급원이다. `.agent/ACTIVE_TASK.md`는 GitHub Action이 관리하는 열람용 자동 미러일 뿐 — 착수 확인은 이 파일이 아니라 `gh issue list`로 직접 한다.
- **(2026-10-01, v3.6)** 착수 전 `/admin/error-logs`(Admin 계정, production)에서 담당 기능 관련 키워드로 검색해 이미 조용히 실패 중인 기존 결함이 있는지 먼저 확인한다 — DEF-B-149가 도입 시점부터 약 4개월간 아무도 발견 못 한 채 방치됐던 사례(logger.error는 쌓이지만 화면엔 안 뜨던 이중 파이프라인 문제, TASK-1141/IMP-169로 해소) 재발 방지. 발견한 오류가 담당 Task 범위 밖이면 R-18 절차(DEF 등록 후 보고)를 따르고, 범위 안이면 수정 완료 후 해당 행을 "Resolved" 처리한다.

### R-17 | GitHub Issue 기반 작업 관리 체계 준수 의무 (v3.0, 2026-08-14 개편)
모든 에이전트는 **GitHub Issue/PR을 유일한 진실 공급원**으로 하는 작업 관리 체계를 따른다. `.agent/ACTIVE_TASK.md`(팀별 수기 상세 표)와 `scratch/IMP_PROGRESS.md`는 2026-08-14부로 **폐지**되었다 — 실제 활동보다 갱신이 계속 뒤처져 신뢰할 수 없는 이중 기록이었기 때문이다(그 시점 기준 미해소 항목은 Issue #1115~1118로 전량 이관). 상태는 이제 Issue 라벨·assignee로만 표현한다.

**전체 흐름**:
```
status:open → [status:draft → (Aiden 확정)] → status:ready → status:in-progress → status:review → (머지) → Close
                   ↑선택적                      ↑착수 대기      ↑구현                ↑보고           ↑Aiden 단독
```

**상태 정의 (v3.12, 2026-11-24 — `status:ready` 신설)**:

| 상태 | 의미 | 부여·전환 주체 |
|:--|:--|:--|
| `status:open` | 미착수. 상태 라벨이 없으면 open으로 간주 | 발령자 |
| `status:draft` | 설계 의견 제출, Aiden 설계 확정 대기 — **착수 금지** | 담당 Agent 부여 / **제거는 Aiden 전속** |
| `status:ready` | **착수 가능** — 설계 확정(또는 불요 판단)·블로커 해소·담당자 지정 완료, 구현 전 | **Aiden 부여**(draft 확정 시·blocked 해제 시). 단순 Task는 open 상태에서 바로 착수 가능 |
| `status:in-progress` | 구현 중 | 담당 Agent(착수 시) |
| `status:review` | 완료 보고·검토 요청 | 담당 Agent(PR 생성과 함께) |
| `status:rework` | 반려 후 재작업 | Aiden |
| `status:blocked` | 전제조건 미충족 — **착수 금지** | 해제는 Aiden 전속 |
| Close (`status:done`) | 완료 | PR 머지 시 자동. Aiden·Edward 전속 |

- `status:draft`·`status:ready`는 Project 상태 필드에서 **Open**으로 표시된다(`[Sync] Issue Label → Project Status`).
- 착수 가능한 라벨은 `status:ready` 또는 `status:open`(단순 Task)이며, `status:draft`·`status:blocked`는 착수할 수 없다.

**Task 발령 절차**:
- 신규 Task는 **GitHub Issue 생성**으로 발령한다. Team A는 Aiden, Team B는 JSJung·Jaison(R-19)이 발령 주체.
- 필수 라벨: `team:a`/`team:b`(팀), `priority:pN`(우선순위), 필요 시 `type:feat`/`defect`. `status:open`은 기본값(미지정 시 자동 간주).
- Issue에 담당 Agent를 assignee로 지정한다.
- `.agent/ACTIVE_TASK.md` 상단 `GitHub Issues 현황(자동 동기화)` 섹션은 열람 편의를 위한 미러일 뿐이며, 실제 발령·착수·완료 판단은 항상 `gh issue`/`gh pr` 조회로 한다.

**착수 절차**:
0. **[Git 동기화 — 필수, 예외 없음]** 작업 시작 전 반드시 아래 순서를 실행한다:
   ```bash
   git fetch origin
   git checkout develop
   git pull origin develop
   git checkout feature/[본인-브랜치]   # 신규 시: git checkout -b feature/[본인-브랜치]
   git rebase develop                   # 브랜치가 이미 존재하는 경우
   ```
   > **근거**: 공유 workspace에서 타 Agent 브랜치가 checkout된 상태로 커밋하는 교차 오염 방지.  
   > (SAR — Issue #31, 2026-06-18)

   **[Git worktree 격리 — 필수, 2026-07-21 Team A까지 확대]** 위 순서만으로는 부족하다 — 여러 에이전트가 **동일한 물리 디렉토리**를 공유하면 브랜치를 정확히 갈아탔더라도 한 에이전트의 미커밋 변경분이 다른 에이전트의 다음 커밋에 섞여 들어갈 수 있다(Issue #358 — Mike의 첫 PR#353에 Dave의 로컬 Issue #294 미반영 커밋이 혼입된 사례). **2026-07-11에 수기 `/tmp/wt-*` 명령을 문서화했으나 강제력이 없어 곧바로 재발했다(PR#367·#368·#370, 2026-07-12) — 따라서 스크립트로 강제한다.** 2026-07-21, Team A 공유 디렉토리에서도 D_Kai(TASK-194-C 작업 중)와 Aiden(TASK-195 문서 커밋)이 동시에 파일을 건드릴 뻔한 동일 위험이 확인되어, 스크립트 적용 범위를 Team A(D_Kai/Riley/B_Kai)까지 확대함.

   Team A(D_Kai/Riley/B_Kai)·Team B(Dave/Baker/Mike/Gale) 에이전트는 반드시 세션 시작 시 최초 1회 아래를 실행한다:
   ```bash
   ./scripts/agent-worktree-init.sh <dave|baker|mike|gale|d_kai|riley|b_kai>
   ```
   스크립트가 안내하는 경로(리포지토리 상위 `ZENITH_LMS-worktrees/<페르소나>` — 실제 절대경로는 실행 환경마다 다르므로 출력된 경로를 그대로 사용)로 이동해 작업한다. 페르소나별로 **영속적인 전용 워크트리**를 자동 생성/재사용한다(최초 1회 생성, 이후 세션은 재사용). 재사용 시 이전 세션의 미커밋 변경분은 삭제하지 않고 `git stash`로 자동 보존한 뒤 `origin/develop` 최신 시점으로 복귀시킨다. 이 디렉토리 안에서 `next-task-number.sh`로 채번 후 새 브랜치를 만들어 작업한다.
   같은 공유 디렉토리(메인 체크아웃)에서 `git checkout`만으로 브랜치를 전환하며 작업하지 않는다.
   > **근거**: 공유 물리 디렉토리 사용 시 브랜치 전환 규율을 지켜도 교차 오염 가능. 수기 안내만으로는 재발 방지 안 됨. (Issue #358, 2026-07-11 최초 발생 / 2026-07-12 스크립트화 / 2026-07-21 Team A 확대)
1. 본인이 담당(assignee)인 GitHub Issue 확인 — `gh issue list --assignee <본인>` 으로 조회.
2. 상세 파일(`.agent/tasks/TASK-XXX_*.md`) 존재 여부 확인 — 존재 시 타 Agent 착수 중, 건드리지 않음
3. 상세 파일을 Issue 본문을 기반으로 신규 생성(목표·DoD·전제조건 기재)하고 복잡도 판단 후 진행 방식 결정:
   - **단순 Task** (구현 방향 자명): 착수 직행
   - **복잡 Task** (대안 복수·설계 결정 필요): 아래 설계 의견 절차로 진행
4. **[GitHub Issue 라벨 갱신]** `gh issue edit #NNN --add-label status:in-progress --remove-label status:open --remove-label status:ready` 실행(해당 라벨이 있는 쪽을 제거).

**설계 의견 절차** (선택적, 복잡 Task 시):
1. 상세 파일 `[설계 의견]` 섹션에 제안 방안·근거·리스크 작성, `gh issue edit #NNN --add-label status:draft` 실행
2. Aiden 검토 후 `[설계 확정]` 섹션 기록 + `status:draft` 제거·**`status:ready` 부여** (Aiden 전속, v3.12 — 이후 담당 Agent가 착수 시 `status:in-progress`로 전환)
3. 착수 승인 전까지 구현 코드 작성 금지

**완료 보고 절차** (커밋 순서 엄수 — R-17 v3.0):
1. **[코드 커밋]** `[Agent] type: IMP-XXX 설명` — 코드·회귀파일만 포함
2. **상세 파일 `[작업 결과]` 섹션 작성** — 1번 커밋 해시 포함하여 기재
3. **[GitHub Issue 라벨 갱신]** `gh issue edit #NNN --add-label status:review --remove-label status:in-progress` 실행
4. **[자가 검증 — `check-R17-DoD` 실행]** `check-R17-DoD` 명령어를 실행하여 완료 보고 전 단계를 자가 점검한다. ❌ 항목(DoD 미체크·증거값 미기재·`TBD`·빈 값) 발견 시 **자체 수정 후 재실행** — 전항목 통과까지 반복. 통과 확인 후 문서 커밋 진행.
5. **[문서 커밋]** `[Agent] docs: TASK-XXX 완료 보고 — task file` — task file만 포함
6. **[PR 생성]** `feature/* → develop` PR 생성 — GitHub Issue 번호 연결(`Closes #NNN`) 및 DoD 체크리스트 PR body에 기재. **PR 생성 없이 검토 요청 완료로 간주하지 않음.**
7. ✅ 전환은 오케스트레이션 책임자(Edward/Aiden) 권한 (PR 머지 = Issue 자동 Close) — Agent 자체 선언 절대 불가. **Aiden 반려 시** `gh issue edit #NNN --add-label status:rework --remove-label status:review` 실행(Aiden 담당) 후 상세 파일 `[Aiden 검토]` 섹션에 반려 사유 기재.

> ⚠️ **커밋 순서 위반 금지**: 코드 커밋 전 task file 🔔 변경 금지. task file 미업데이트 상태로 단일 커밋 금지. DoD 미체크·증거값 미기재 상태로 문서 커밋 금지. **PR 미생성 상태로 검토 요청 불가.**

**[Aiden 전속] PR 머지 전 실제 CI 확인 의무 (R-17 v2.2, 2026-07-07 — DEF-096/097 재발 방지)**:
- `gh pr merge` 호출 **직전 반드시** `gh pr checks <PR번호>`로 실제 CI("PR Checks"/"Regression Tests") 결과를 확인한다.
- 로컬 격리 worktree에서의 자체 검증(vitest 재실행 등)은 CI 확인을 **대체하지 않는다** — 로컬 검증과 실제 CI 환경(신선한 `supabase db reset`, symlink 없는 실제 `npm install`)은 결과가 다를 수 있음이 확인된 바 있다(DEF-096/097).
- CI가 `pending` 상태면 완료까지 대기한다. `fail` 상태면 원인을 파악하기 전까지 머지하지 않는다 — 로컬 검증이 PASS라도 예외 없음.
- 현재 branch protection이 관리자 계정(Aiden 사용 계정)에는 적용되지 않으므로(`enforce_admins: false`), 이 규칙은 기술적으로 강제되지 않는 **Aiden 개인 준수 의무**다. 위반 시 R-15에 따라 즉시 IMP/DEF로 기록한다.
- **[v2.3 명확화, 2026-07-17 — PR#558 사례]** 위 "로컬 검증은 CI를 대체하지 않는다"는 **CI가 실행되어 결과가 다른 경우(DEF-096/097 유형)**에 적용된다. **CI 자체가 트리거되지 않는 경우(R-08-1 참조 — 체크 항목이 아예 없음, Vercel만 존재)**는 다른 실패 모드이며, R-08-1 대체 검증 절차(15분 대기 후 로컬 build+`test:regression` 실행)로 머지 판단해도 된다. 두 경우를 혼동하지 않는다 — "fail"과 "미실행(no check)"은 다르다.

**반복 위반 페널티** (R-17 v1.4 신설, v2.1에서 위반 유형 추가):
- 동일 Agent가 **동일 유형 위반(task file 미업데이트·커밋 해시 미기재·상태 미변경·DoD 미체크·자가 검증 미실행·GitHub Issue 라벨 미갱신)** 누적 **3회 이상** 시:
  - 해당 Agent 신규 Task 할당 **일시 중단**
  - Aiden 재교육 세션 후 재개
- 현재 누적 현황: [.agent/VIOLATION_TRACKER.md](.agent/VIOLATION_TRACKER.md) 참조

**파일 조작 규칙**:
- 상세 파일(`.agent/tasks/TASK-XXX_*.md`)은 담당 Agent만 수정 가능 (단, `[설계 확정]`·`[Aiden 검토]` 섹션은 Aiden 전속)
- `.agent/ACTIVE_TASK.md`는 GitHub Action이 관리하는 열람 전용 자동 미러다 — 어떤 Agent도 수기 편집 금지(팀별 수기 상세 표는 2026-08-14부로 폐지)
- 전제조건 블로커 해제(`status:blocked` 제거, 해제 시 `status:ready` 또는 `status:open` 부여) 및 설계 착수 승인 전환은 Aiden 전속

**아카이브 규칙**:
- 완료(Close)된 Issue의 상세 파일은 주 단위로 Aiden이 `.agent/archive/TASK_LOG_YYMMWW.md`로 이관 후 삭제

**구 파일 참조 금지**: `TASK_BOARD.md`·`ACTIVE_AGENT.md`·`HANDOFF_BOX.md`·`scratch/IMP_PROGRESS.md`는 폐기됨. Task 상태의 단일 출처는 GitHub Issue/PR(`gh issue list`·`gh pr list`)이며, `.agent/tasks/`는 DoD·커밋 이력 상세 기록용으로만 사용한다.

### R-21 | 공개 저장소 기재 기준 (2026-11-24 신설)

> 이 저장소는 **Public**이다(유료 플랜·private 전환은 본 사업 시 재검토). 문서·코드·로그·task file·커밋 메시지·Issue·PR 본문·코멘트 등 **저장소에 올라가는 모든 텍스트**에 적용한다. 올라간 내용은 수정·삭제해도 이력에 남는다.

1. **쓰지 않는다**: ① 자격 증명(계정+비밀번호 병기, 토큰·키·서명 URL) ② 실사용자·고객 식별 정보(이메일·성명·전화·주소·사업자번호) ③ 운영 프로젝트 식별자 ④ 작업자 로컬 절대경로(사용자명 포함). 시드·픽스처는 **가상 값**(`example.test` 등)으로 만들고, 시드 계정의 값은 문서에 쓰지 않고 시드 스크립트를 참조한다.
2. **보안 관련 서술은 목표 상태로만 쓴다**: 현재 코드·정책의 역할별 결과·가드 여부·재현 절차·호출 형태·응답 값은 쓰지 않는다. 쓰는 것은 **목표 상태(변경 후 허용/거부 표)·판정 기준·해소 여부 한 단어(`해소됨`/`미해소`)** 뿐이다. 변경 전 실측은 "실측 완료, 상세 비공개" 한 줄로 대체하고, 상세는 **비공개 채널(Edward 경유)** 로 전달한다. 운영 DB 조회 결과도 저장소에 쓰지 않는다.
3. **현재 접근 결과를 보여주는 증적**(스크린샷·로그·JSON)은 저장소에 두지 않고 비공개 보관한다. 파일명·제목에도 현재 취약 상태를 드러내지 않는다. 원본 증적의 출력·전달·파기는 R-10·R-13을 따른다.
4. **정정 방식**: 이미 올린 코멘트·PR 본문은 **수정하지 말고 삭제 후 요약 재게시**한다(수정 이력이 남기 때문). **이력 재작성(force-push)은 하지 않는다.** 병합은 Squash(제목·본문 직접 작성)로 하고 병합 후 작업 브랜치를 삭제한다. 닫힌 PR의 참조 이력은 남는 한계를 인지한다.
5. **점검 보고 형식**: 전/후 `grep` 대조표에는 **명령 형태와 건수만** 쓴다. 일치한 값과 패턴 문자열은 쓰지 않는다(패턴 파일은 저장소 밖 비공개 경로).
6. **소유 경계**: 정리는 소유 팀이 한다(R-19). 소유가 애매하면 수정하지 말고 질문 목록으로 Aiden에게 올린다.

> **근거**: 2026-11-23~24 병합 브랜치 문서 공개 노출 감사(IS #1487)에서 자격 증명 병기, 실사용자 식별 정보, 운영 식별자, 현재 취약 상태·재현 서술, 작업자 로컬 경로가 광범위하게 확인되어 IS #1489·#1490·#1494·#1498로 정리했다. 재발 방지를 위해 규칙으로 승격한다(자동 점검 도입은 본 사업 시점에 IMP로 판단).

### R-20 | 영향도 분석 GitNexus 우선 원칙 (2026-07-29 신설)

> 상세 도구·CLI 사용법: 본 문서 하단 "GitNexus — Code Intelligence" 섹션 참조

**적용 대상**: 심볼(함수·클래스·메서드) 수정 전 영향도 분석, 낯선 코드 탐색·개념 검색, 버그 원인 추적.

- 심볼 수정 전 반드시 `gitnexus_impact({target, direction})`으로 blast radius를 먼저 확인한다. grep/직접 읽기만으로 판단하고 넘어가지 않는다.
- 개념 탐색("이 기능이 어떻게 동작하나")은 grep보다 `gitnexus_query`를 우선 사용한다.
- **인덱스 최신성 확인 필수**: `gitnexus://repo/{name}/context` 리소스의 `staleness` 값을 확인하고, HEAD 대비 크게 뒤처져 있으면(수백~수천 커밋) 결과를 그대로 신뢰하지 않는다 — 반드시 실제 파일(`grep`/`Read`)로 재검증한 뒤 결론에 반영한다.
- **면제 조건 없음**: "간단한 조회라 생략" 판단은 R-15/R-18 계열과 동일하게, 생략 여부를 스스로 판단하는 주체가 곧 그 판단이 틀렸을 때 못 걸러내는 사각지대가 된다(210 가이드 §3 메타 원칙과 동일).

**근거**: 2026-07-29 Aiden이 DEF-B-031/032/033 분석 및 304 가이드 작성 전 과정에서 GitNexus를 전혀 사용하지 않고 grep/직접 읽기로만 진행 — CLAUDE.md에 이미 명시된 원칙을 어긴 실제 사례. 뒤늦게 GitNexus를 사용하자 즉시 이전에 놓친 사실(`canChangeStatus()`가 이미 역할×상태 전이 중앙 게이트로 존재, UPS 전용 가격엔진과 일반 물류 가격엔진이 코드 레벨에서 이미 분리됨)이 드러남 — grep만으로는 놓쳤을 정보. 다만 이 세션에서 확인된 인덱스가 HEAD 대비 1813 커밋 뒤처져 있었던 사실도 함께 기록 — 사용 자체는 원칙으로 강제하되, 결과를 맹신하지 않고 재검증하는 절차를 병행해야 함을 R-20에 함께 명시.

**재인덱싱**: 야간 cron으로 자동 재인덱싱(`npx gitnexus analyze`)을 등록해 staleness를 상시 관리한다. 현재 활성 Job ID는 세션마다 갱신되므로 프로젝트 메모리(`project_gitnexus_reindex_cron.md` 등)에서 최신 상태를 확인한다.

### R-19 | 다중팀 거버넌스 (Multi-Team Governance)

> 상세 규정: [docs/00_GUIDE/105_MULTITEAM_GOVERNANCE.md](docs/00_GUIDE/105_MULTITEAM_GOVERNANCE.md)

**적용 조건**: 2개 이상 팀 병행 운영 시. 단일팀은 R-17만 적용.
**현재 팀 구성**: Team A (Aiden · D_Kai) / Team B (JSJung·Jaison 총괄, 구현: Dave·Baker·Mike·Gale)

**핵심 규칙 요약**:
- **브랜치**: `feature/teama-*` → `develop`(Team A 리더가 오케스트레이션 책임자를 겸직, `TeamA_Dev` 없음) / `feature/teamb-*` → `TeamB_Dev`(Team B 리더) → `develop`(오케스트레이션 책임자, 마일스톤 기준) → `main`
- **TASK 채번**: Team A `TASK-NNN` / Team B `TASK-B-NNN` / Team C+ `TASK-C-NNN` (팀별 독립 순번). 번호 중복 반복 발생(Issue #358)으로 반드시 착수 전 `./scripts/next-task-number.sh [A|B|C]`로 다음 번호를 확인 후 채번한다 — 눈대중 채번 금지.
- **파일 소유권**: 각 팀은 본인 팀 Task file(`.agent/tasks/`)만 수정. 타 팀 파일 수정 금지. Task 상태는 GitHub Issue 라벨로 표현되므로 팀 간 충돌 대상 자체가 아니다.
- **오케스트레이션 책임자(Edward/Aiden) 전속**: ✅ PR 머지(최종 승인) · `TeamB_Dev → develop` 통합 · `develop → main` 머지 및 운영 배포(배포는 211 런북·Edward 명시 지시) · 팀 간 조율 · 신규 팀 투입 결정
- **릴리즈 노트 자동 생성** (2026-08-19 도입): `develop → main` 병합 완료 직후 `gh release create <태그> --target main --generate-notes`로 태그+릴리즈 노트를 자동 생성한다. 병합된 PR 제목을 GitHub이 자동 취합하므로 별도 CHANGELOG.md 수기 관리는 하지 않는다 — 수기 이중기록은 갱신 누락으로 신뢰를 잃는 패턴이 이미 여러 차례 반복되었음(ACTIVE_TASK.md 폐지 사례 참조).

### R-18 | 발견 결함 보고 의무
작업 수행 중 담당 Task 범위 밖의 버그·결함·블로커·설계 질문을 발견한 경우, 반드시 아래 절차에 따라 Aiden에게 보고한다.

**보고 절차**:
1. 상세 파일의 `[발견 이슈]` 섹션에 요약 기재 (1~2줄)
2. 상세 내용은 `.agent/defects/DEF-NNN_제목.md` 별도 보고서 작성 — 다중팀 운영 시 채번 형식은 [105_MULTITEAM_GOVERNANCE.md §DEF 번호 채번 규칙](docs/00_GUIDE/105_MULTITEAM_GOVERNANCE.md) 참조(Team A: `DEF-NNN`, Team B: `DEF-B-NNN`). 채번 전 `./scripts/next-def-number.sh [B]` 실행.
3. 🔔 제출 시 Aiden이 `[발견 이슈]` 섹션과 별도 보고서를 함께 확인
4. **긴급도 `즉시`·`High` DEF**: Aiden이 Edward에게 보고 후 TASK 발령 (Aiden 단독 발령 금지)

**별도 보고서 포함 항목**: 발견 경위·현상·영향 범위·긴급도·권장 조치
**긴급도**: `즉시` / `High` / `Medium` / `Low`
**면제 조건 없음**: 규모와 관계없이 담당 Task 밖의 모든 결함은 기록 대상.

**Task file `[발견 이슈]` 섹션 표준**:
```markdown
## [발견 이슈]

_(담당 Task 범위 밖 이슈. 없으면 "없음" 기재)_

| DEF# | 제목 | 긴급도 | 상세 보고서 |
|:----:|:-----|:------:|:-----------|
| DEF-001 | 예: 결제 모듈 null 참조 오류 | High | `.agent/defects/DEF-001_결제모듈오류.md` |
```

---

## 🔥 오류 대응 및 재발 방지 (SAR Procedure)

작업 중 오류 발견 시:
1. **SAR 작성**: `docs/08_Self_Audit/SAR_reports/SAR_YYYY-MM-DD_NNN_문제명.md`
   - 규칙 참조: [201_SAR_RULE.md](docs/00_GUIDE/201_SAR_RULE.md)
2. **체크리스트 업데이트**: 유사 오류 방지를 위해 관련 Phase 체크리스트에 항목 추가
   - 절차 참조: [202_CHECK_LIST_PROCEDURE.md](docs/00_GUIDE/202_CHECK_LIST_PROCEDURE.md)

---

## 🛠️ 코드 가이드라인 (ZEN_A4 Core Principles)

- **불변성 우선**: 데이터 구조는 가능한 한 불변(Immutable) 상태로 설계합니다.
- **함수 길이 제한**: 함수·메서드는 **50줄 이하** (엄격 준수 — 초과 시 차단).
- **파일 길이 기준** (v1.1 개정 — 파일 유형별 차등 적용):

  | 파일 유형 | 권장 범위 | Advisory | Hard Limit (차단) |
  |:---------|:--------:|:--------:|:-----------------:|
  | 문서 파일 (`.md`) | ~800줄 | 800~1,000줄 | **1,000줄 초과** |
  | 소스코드 (`.ts`/`.tsx` 등) | ~1,000줄 | 1,000~1,500줄 | **1,500줄 초과** |

  - **Advisory**: 분리 권고 (비차단). 검토 보고에 Advisory로 기재.
  - **Hard Limit 초과**: 반드시 단일 책임 원칙(SRP) 기준으로 파일 분리 후 재제출.
- **명칭 준수**: 프로젝트 도메인 용어(송하인, 수하인 등 물류 용어)를 정확히 사용합니다.
- **실패 관측성(Observability) 의무** (v1.2 신설, 2026-08-22 — TASK-1138 로그 인프라 도입 후 커버리지 조사에서 SHXK/UPS 실패가 로그에 전혀 안 남는 사각지대 다수 확인, DEF-B-142 SHXK 인증키 미등록 사고 미탐지 근본원인과 동일 계열):
  - 함수가 실패(에러·예외·업무 실패)를 감지해 **반환값**(`{success:false, ...}`, `{error:...}`, `null` 등)으로 호출자에게 전달하는 모든 지점에서, 그 반환 **이전에 반드시 `logger.error()` 또는 `logger.warn()`을 호출**한다.
    - 시스템/인프라 실패(DB 쓰기 실패, 외부 API 호출 실패, 예외 catch 등): `logger.error()`
    - 정상적인 업무 로직상 실패(권한 없음, 유효성 검증 실패 등 사용자 조작으로 인한 예상 가능한 실패): `logger.warn()` 또는 상황에 따라 생략 가능(노이즈 방지) — 판단 애매 시 `logger.warn()` 쪽으로 기울 것
  - **예외(catch) 블록에서 에러 객체를 로깅 없이 폐기 금지**: `catch (err) { return {error: '...'} }`처럼 `err` 자체를 로거에 전달하지 않고 버리는 패턴은 별도 심각도로 취급 — 반드시 `logger.error(..., err)` 형태로 원본 에러를 함께 전달.
  - 서버 액션은 가능하면 `src/lib/actions/wrapper.ts`의 `withAction()`으로 감싸 예외 발생 시 자동 로깅 안전망을 확보한다 — 단, `withAction()`은 **throw된 예외만** 잡으므로 반환값 기반 실패 처리에는 효과가 없다는 점에 유의(위 원칙이 우선).
  - 신규 코드 작성 시 이 원칙 준수를 R-04 체크리스트(LIVE_ 문서 자가 점검) 항목에 포함해 검토한다.
  - **핵심 지점(Critical Point) 실시간 알림 의무** (v1.3 신설 2026-08-23, v1.4 개정 2026-08-23 — "전수 로깅만으로는 실시간 대응이 안 된다, 소수 핵심 지점은 능동 감시로 강화하자"는 Edward 지시 반영): 로깅만으로는 사람이 대시보드를 들여다봐야 문제를 알 수 있다 — 아래 4개 기준 중 **2개 이상** 해당하는 실패 지점은 로깅에 더해 **실시간 알림**을 반드시 구성한다.
    | 기준 | 질문 |
    |:---|:---|
    | ① 금전적 영향 | 실패가 금액 계산·청구·정산·비용 기록에 영향을 주는가 |
    | ② 외부 SLA/고객 접점 | 실패가 고객에게 약속된 서비스(배송 접수·라벨 발급·추적정보 제공 등) 수행 실패로 직결되는가 |
    | ③ 침묵성(Silent failure) | 실패해도 사용자/운영자에게 즉각적인 가시 신호(에러 화면 등) 없이 조용히 넘어가는가 — 비동기·배치·백그라운드 작업일수록 해당 |
    | ④ 과거 사고 이력 | 동일·유사 유형 실패가 실제 장애로 이어진 전례가 있는가 |
    - **알림 경로는 SaaS(Sentry/Axiom)에 위임하지 않고 플랫폼이 자체 소유한다** (v1.4 개정 사유: Sentry/Axiom은 데이터 분석·검색·디버깅 전문 영역이라 계속 활용하되, "실패 발생 → 누구에게 어떻게 알릴지"는 플랫폼이 통제해야 향후 인앱 통합·다중 채널 확장이 쉬움. Edward 지시 — "플랫폼(업무) → 플랫폼(자체 Log 분석) → 플랫폼(알람) → Email이 더 합당하지 않는가"). 구체적으로는:
      1. 핵심 지점 실패 시 `logger.error()`와 별개로, 기존 `logClientError()`(`src/app/actions/misc/monitoring.ts`)를 `severity: 'CRITICAL'`로 호출해 `zen_error_logs`에 즉시 기록한다(폴링/Cron 불필요 — 실패 발생 시점에 동기 호출이라 진짜 실시간).
      2. `logClientError()`의 CRITICAL 분기는 기존에 `sendInAppNotification()`(인앱 알림, `zen_notifications`)만 호출하던 것을 **이메일 발송(기존 `src/lib/notifications/email.ts`의 Resend 연동 패턴 재사용)까지 함께 하도록 확장**한다.
      3. `/admin/error-logs` 화면(기존 존재)이 곧 플랫폼 자체 "진행 중 장애" 뷰 역할을 겸한다 — 별도 대시보드 신규 구축 불필요.
      4. Sentry/Axiom은 그대로 병행 전송(심층 디버깅·검색용) — 알림 발송 책임만 SaaS에서 플랫폼으로 이전하는 것이며 로그 분석 자체를 자체 구축하는 것은 아님(분석 엔진 자체 구축은 비용 대비 비효율로 판단, 채택하지 않음).
    - 기준 미충족(로깅만으로 충분) 시에도 판단 근거를 완료 보고에 기재해 누락이 아닌 의도적 판단임을 남긴다.
    - 최초 적용 사례: Issue #1181(ups-labels.ts)·#1182(shxk order/tracking)·#1183(ups-actual-charges/cost) — 핵심 지점 판정, #1184(DatabaseRouteAdapter.ts)·#1185(admin/auth.ts) — 로깅만으로 충분 판정.

## 🔑 커밋 & 브랜치 컨벤션 (공통)

- 커밋 메시지: `[에이전트태그] <type>: <description>` (feat, fix, refactor, docs, test, chore)
- 브랜치 전략: `main` / `feature/*` / `fix/*`
- **커밋 전 필수**: `rtk npm run test:regression` PASS 확인 (R-08)
- **커밋 시점**: Task 완료마다 즉시 커밋 (Phase 완료까지 미루지 않음)

## 📚 주요 참조 문서

- [방법론 상세 가이드](docs/00_GUIDE/101_ZEN_A4_METHODOLOGY.md)
- [통합 개발 절차](docs/00_GUIDE/102_INTEGRATED_DEVELOPMENT_METHODOLOGY.md)
- [에이전트 역할 명세](docs/00_GUIDE/103_AGENT_ROLES_SPEC.md)
- [기술 결정 사항](.planning/DECISIONS.md)
- [프로젝트 컨텍스트](.planning/CONTEXT.md)
- **작업 현황 확인**: `gh issue list --assignee <본인>` ← 세션 시작 시 필수 (R-16·R-17). `.agent/ACTIVE_TASK.md`는 열람용 자동 미러일 뿐 진실 공급원이 아니다.

---

<!-- gitnexus:start -->
# GitNexus — Code Intelligence

This project is indexed by GitNexus as **ZENITH.KR.LMS** (6827 symbols, 10124 relationships, 295 execution flows). Use the GitNexus MCP tools to understand code, assess impact, and navigate safely.

> If any GitNexus tool warns the index is stale, run `npx gitnexus analyze` in terminal first.

## Always Do

- **MUST run impact analysis before editing any symbol** (읽기 전용 탐색·조회 작업은 아래 예외 적용).  
  Before modifying a function, class, or method, run `gitnexus_impact({target: "symbolName", direction: "upstream"})` and report the blast radius (direct callers, affected processes, risk level) to the user.
- **MUST run `gitnexus_detect_changes()` before committing** to verify your changes only affect expected symbols and execution flows.
- **MUST warn the user** if impact analysis returns HIGH or CRITICAL risk before proceeding with edits.
- When exploring unfamiliar code, use `gitnexus_query({query: "concept"})` to find execution flows instead of grepping.
- When you need full context on a specific symbol, use `gitnexus_context({name: "symbolName"})`.

## Exceptions (impact analysis 생략 가능)

- **읽기 전용 탐색**: 파일/함수를 읽고 이해하는 작업만 수행하며, 수정 예정이 없는 경우
- **사용자 명시 지시**: 사용자가 직접 "분석 생략"을 지시한 경우
- **신규 파일 생성**: 기존 인덱스에 없는 심볼(새 파일)을 생성하는 경우

### 질문 유형별 분석 범위
- **단순 질문 (분석 생략 가능)**: ①정보 조회("이 함수 역할이 뭐야?") ②진행 상태 확인("현재 상태가 어떻게 돼?") ③의견 요청("이 접근법 어떻게 생각해?")
- **요청 불명확 시**: 분석을 생략하지 않고, 사용자에게 의도 확인을 요청한 후 대기
- **분석 필요 (생략 불가)**: ①영향도 분석(`gitnexus_impact` 호출) ②버그 원인 추적 ③설계 검토

## Never Do

- NEVER edit a function, class, or method without first running `gitnexus_impact` on it.
- NEVER ignore HIGH or CRITICAL risk warnings from impact analysis.
- NEVER rename symbols with find-and-replace — use `gitnexus_rename` which understands the call graph.
- NEVER commit changes without running `gitnexus_detect_changes()` to check affected scope.

## Resources

| Resource | Use for |
|----------|---------|
| `gitnexus://repo/ZENITH.KR.LMS/context` | Codebase overview, check index freshness |
| `gitnexus://repo/ZENITH.KR.LMS/clusters` | All functional areas |
| `gitnexus://repo/ZENITH.KR.LMS/processes` | All execution flows |
| `gitnexus://repo/ZENITH.KR.LMS/process/{name}` | Step-by-step execution trace |

### 수동 호출 보완 (Bash 자동 주입 제외 대비)
PreToolUse GitNexus Hook에서 `Bash`가 제외되었습니다. 아래 경우는 반드시 직접 호출해야 합니다:
- 심볼 수정 전 영향도 분석: `gitnexus_impact({target: "symbolName", direction: "upstream"})`
- 버그 원인 추적: `gitnexus_query({query: "concept"})`
- 설계 검토: `gitnexus_context({name: "symbolName"})`

## CLI

| Task | Read this skill file |
|------|---------------------|
| Understand architecture / "How does X work?" | `.claude/skills/gitnexus/gitnexus-exploring/SKILL.md` |
| Blast radius / "What breaks if I change X?" | `.claude/skills/gitnexus/gitnexus-impact-analysis/SKILL.md` |
| Trace bugs / "Why is X failing?" | `.claude/skills/gitnexus/gitnexus-debugging/SKILL.md` |
| Rename / extract / split / refactor | `.claude/skills/gitnexus/gitnexus-refactoring/SKILL.md` |
| Tools, resources, schema reference | `.claude/skills/gitnexus/gitnexus-guide/SKILL.md` |
| Index, status, clean, wiki CLI commands | `.claude/skills/gitnexus/gitnexus-cli/SKILL.md` |

<!-- gitnexus:end -->

---

## 📝 개정 이력

> 최신 버전: **v3.15** (2026-12-06) | 전체 이력: [docs/00_GUIDE/GOV_CHANGELOG.md](docs/00_GUIDE/GOV_CHANGELOG.md)
