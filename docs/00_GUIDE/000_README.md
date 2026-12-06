---
tags: ["governance"]
---

# 📚 000_GUIDE 문서 인덱스

> **폴더명**: 000_GUIDE (개발 방법론 & 절차 & 규칙)  
> **목적**: 프로젝트 전체의 개발 방법론, 절차, 규칙을 정의하고 안내  
> **관리자**: Team Lead  
> **최종 업데이트**: 2026-04-08  

---

## 📋 폴더 개요

이 폴더에는 프로젝트 개발의 모든 단계에서 필요한 **방법론, 절차, 규칙, 가이드**가 포함됩니다.

### 폴더 구조 및 번호 체계

```
001-099: 문서 작성 및 관리 규칙 (Documentation Rules)
100-199: 개발 방법론 (Methodologies)
200-299: 절차 & 규칙 (Procedures & Rules)
300-399: 운영 & 관리 (Operations & Management)
```

---

## 📄 문서 목록

### **📖 문서 작성 & 관리 규칙** (001-099)

| # | 문서명 | Link | 개요 |
|---|--------|------|------|
| **001** | **프로젝트 문서 작성 가이드** | [001_Document_Writing_Guide.md](./001_Document_Writing_Guide.md) | 이 프로젝트의 모든 문서 작성 규칙 및 표준 (번호 체계, 메타데이터, 네비게이션, 포맷) |

---

### **🎯 개발 방법론** (100-199)

| # | 문서명 | Link | 개요 |
|---|--------|------|------|
| **101** | **개발 방법론 개요** | (추가 예정) | GSD + ZEN_A4 하이브리드 방법론 개요 |
| **101** | **ZEN_A4 자동 리뷰 시스템** | [101_ZEN_A4_METHODOLOGY.md](./101_ZEN_A4_METHODOLOGY.md) | 3가지 Hook을 통한 자동 코드 리뷰 및 품질 관리 |
| **102** | **통합 개발 방법론** | [102_INTEGRATED_DEVELOPMENT_METHODOLOGY.md](./102_INTEGRATED_DEVELOPMENT_METHODOLOGY.md) | Phase 1-4 상세 운영 절차 및 체크리스트 |
| **103** | **에이전트 역할 명세** | [103_AGENT_ROLES_SPEC.md](./103_AGENT_ROLES_SPEC.md) | 에이전트 역할(R&R) 및 모델 할당 기준 |
| **104** | **멀티 에이전트 R&R 가이드** | [104_MULTIAGENT_RNR_GUIDE.md](./104_MULTIAGENT_RNR_GUIDE.md) | 전체 멀티 에이전트 역할, 협업 절차, 5계층 컴플라이언스 강제 구조 |
| **105** | **물류 도메인 지식 베이스** | [105_DOMAIN_KNOWLEDGE.md](./105_DOMAIN_KNOWLEDGE.md) | 물류 용어·계산 규칙·상태 전이·RBAC·엣지케이스 카탈로그 (CPO 관리) |
| **120** | **MCP & Skill 가이드** | [120_MCP_SKILL_GUIDE.md](./120_MCP_SKILL_GUIDE.md) | MCP 도구 및 Skill 활용 표준 |

---

### **📋 절차 & 규칙** (200-299)

| # | 문서명 | Link | 개요 |
|---|--------|------|------|
| **201** | **SAR 작성 규칙** | [201_SAR_RULE.md](./201_SAR_RULE.md) | Self_Audit_Report 작성 방법 (파일명, 분류, 심각도, 필수 섹션) |
| **202** | **Check List 관리 절차** | [202_CHECK_LIST_PROCEDURE.md](./202_CHECK_LIST_PROCEDURE.md) | SAR으로부터 Check List 생성 및 관리 절차 (4단계) |
| **203** | **실 프로젝트 적용 체크리스트** | [203_PROJECT_APPLICATION_CHECKLIST.md](./203_PROJECT_APPLICATION_CHECKLIST.md) | SAR & Check List 절차를 기존 프로젝트에 적용하는 실행 가이드 |
| **204** | **시스템 설정 거버넌스** | [204_SYSTEM_SETTING_GOVERNANCE.md](./204_SYSTEM_SETTING_GOVERNANCE.md) | 시스템 설정 관리 규칙 |
| **205** | **RBAC 메뉴 거버넌스** | [205_RBAC_MENU_GOVERNANCE.md](./205_RBAC_MENU_GOVERNANCE.md) | 역할 기반 메뉴 접근 제어 규칙 |
| **206** | **문서 구조 및 스크립트 관리 거버넌스** | [206_DOCS_AND_SCRIPT_GOVERNANCE.md](./206_DOCS_AND_SCRIPT_GOVERNANCE.md) | docs/ 문서 유형 분류 체계, 번호 충돌 해소, SQL/py 관리 규칙, Obsidian Vault 적용 방안 |
| **207** | **공통 코드 거버넌스** | [207_COMMON_CODE_GOVERNANCE.md](./207_COMMON_CODE_GOVERNANCE.md) | 공통 코드 정의 및 관리 규칙 |
| **208** | **Supabase 원격 SOP** | [208_SUPABASE_REMOTE_SOP.md](./208_SUPABASE_REMOTE_SOP.md) | Supabase 원격 접속 및 운영 절차 |
| **209** | **Vercel 원격 배포 SOP** | [209_VERCEL_DEPLOYMENT_SOP.md](./209_VERCEL_DEPLOYMENT_SOP.md) | 고객 시연용 develop→Vercel/Supabase 원격 배포 절차 (Edward 지시 시에만 실행) |
| **210** | **AI 에이전트 개발 재작업 방지 가이드** | [210_AI_AGENT_REWORK_PREVENTION_GUIDE.md](./210_AI_AGENT_REWORK_PREVENTION_GUIDE.md) | VIOLATION_TRACKER·DEF·SAR·IMP 전수(309건) 분석 기반 반복 실패 패턴 정량화 + 타 프로젝트 이식 가능한 재작업 방지 체크리스트 |
| **211** | **프로덕션 배포 실행 런북** | [211_PRODUCTION_DEPLOY_RUNBOOK.md](./211_PRODUCTION_DEPLOY_RUNBOOK.md) | 209 SOP의 실행 체크리스트 — 배포 전·후 게이트, row count 증적, 롤백, 2026-10-29 실제 장애 사례 (IMP-179) |
| **212** | **Aiden R-01 검토 절차** | [212_AIDEN_R01_REVIEW_PROCEDURE.md](./212_AIDEN_R01_REVIEW_PROCEDURE.md) | 위험 등급(H1~H6·R-21 축), 독립 대조 선행 순서, 이중 검증 축소 단계·자동 복귀 규칙, 적용 시점 |
| **213** | **Headless CLI 호출 가이드** | [213_HEADLESS_CLI_GUIDE.md](./213_HEADLESS_CLI_GUIDE.md) | 운영자가 `agy`·`opencode`·`codex`를 비대화형으로 호출하는 방법, 허용 목록 기본·자동 승인 예외 원칙, 디스패치·감시·검증 절차 |
| **231** | **테스트 커버리지 전략 가이드** | [231_TEST_COVERAGE_STRATEGY_GUIDE.md](./231_TEST_COVERAGE_STRATEGY_GUIDE.md) | SAR·회귀 체계 보완 — 9개 테스트 차원(분기·입력·권한·외부계약·전이·정합·동시성·관측성·UI), 결정표·권한 매트릭스·커버 맵, 검출력 측정, PoC 로드맵 (**v1.1 — 방법론 확정(2026-11-13), §7-2 원칙 A 반영, §10 미결 항목은 별도 결정**) |

---

### **⚙️ 운영 & 관리** (300-399)

| # | 문서명 | Link | 개요 |
|---|--------|------|------|
| **304** | **RBAC·커스텀필드·워크플로우 엔진 아키텍처 검토** | [304_RBAC_CUSTOMFIELD_WORKFLOW_ENGINE_REVIEW.md](./304_RBAC_CUSTOMFIELD_WORKFLOW_ENGINE_REVIEW.md) | 사용자·권한·Role·메뉴·커스텀필드 관리 + 워크플로우 엔진을 Redmine 실구현과 비교분석 — 검토 문서(2026-07-29 미반영 지시, 향후 참조용) |
| **305** | **신규 프로젝트 BaseLine 가이드** | [305_NEW_PROJECT_BASELINE_GUIDE.md](./305_NEW_PROJECT_BASELINE_GUIDE.md) | 거버넌스/방법론(R-00~R-20 이식표)·RBAC 스캐폴드·디자인 시스템(Zen UI) 재사용 가이드 — 신규 저장소 착수 시 참조용, 실제 이식 작업은 미수행 |
| **306** | **신규 프로젝트 재활용 검토 의견 (QA)** | [306_NEW_PROJECT_REUSE_REVIEW.md](./306_NEW_PROJECT_REUSE_REVIEW.md) | 305 보완·추가 검토 — 이식 후 운영·검증 방식과 신규 도메인 테스트 자산 시작점(A 테스트/검증, B 관리 자동화, C 규모 조정, D 오픈 이슈). B·D는 305 §7과 정합됨 |
| **307** | **신규 프로젝트 재활용 검토 의견 (CPO)** | [307_NEW_PROJECT_CPO_REVIEW.md](./307_NEW_PROJECT_CPO_REVIEW.md) | 305·306 보완 CPO 검토 의견 — Task 체계 절충안, 4대 실전 자산(Server Action 표준응답, i18n 에러코드 분리, 상태머신 엔진, 아티팩트 워크플로우) 등록 |
| (예정) | (예정) | - | 팀 운영, 회의, 리포팅 등 |

---

## 🔍 문서 분류 체계

### 번호 범위
```
001-099: 📖 문서 작성 & 관리 규칙
          ├─ 001-010: 문서 작성 가이드
          └─ 011-099: 기타 관리 규칙

100-199: 🎯 개발 방법론
          ├─ 101-110: 방법론 개요 & 이론
          ├─ 111-120: 설계 방법론
          ├─ 121-130: 구현 방법론
          └─ 131-199: 기타 방법론

200-299: 📋 절차 & 규칙
          ├─ 201-210: SAR 관련
          ├─ 211-220: Check List 관련
          ├─ 221-230: 코드 리뷰 규칙
          ├─ 231-240: 테스트 규칙
          ├─ 241-250: 커밋 & PR 규칙
          └─ 251-299: 기타 절차

300-399: ⚙️ 운영 & 관리
          ├─ 301-310: 팀 운영
          ├─ 311-320: 회의 및 리포팅
          ├─ 321-330: 의사결정 프로세스
          └─ 331-399: 기타 운영
```

### 문서 이모지
```
📖 문서 작성 & 관리
🎯 개발 방법론
📋 절차 & 규칙
⚙️ 운영 & 관리
```

---

## 📝 파일명 규칙

### 형식
```
[세자리번호]_[파일명].md

예:
✅ 001_Document_Writing_Guide.md
✅ 102_ZEN_A4_METHODOLOGY.md
✅ 201_SAR_RULE.md
```

### 규칙
- **번호**: 000-999 (세자리 숫자)
- **파일명**: 영문 PascalCase 또는 Snake_Case
  - ✅ `001_Document_Writing_Guide.md`
  - ✅ `002_Check_List_Procedure.md`
  - ❌ `001_documentWritingGuide.md` (camelCase 사용 금지)
  - ❌ `001_document-writing-guide.md` (kebab-case 사용 금지)

---

## 📌 메타데이터 표준

모든 문서는 다음 메타데이터를 포함해야 합니다:

```markdown
# [번호] 문서명

> **문서 ID**: 0XX  
> **분류**: [분류명]  
> **목적**: [문서의 목적]  
> **대상**: [대상 독자]  
> **작성일**: YYYY-MM-DD  
> **최종 수정**: YYYY-MM-DD  
> **작성자**: [작성자]  
> **버전**: v1.0  

---
```

---

## 🔗 문서 간 네비게이션

### 상단 네비게이션
```markdown
[← 목록으로 돌아가기](./000_README.md) | [이전 문서](./001_*.md) | [다음 문서](./002_*.md)

---
```

### 하단 네비게이션
```markdown
---

[← 목록으로 돌아가기](./000_README.md)
```

---

## 📊 사용 가이드

### 언제 어떤 문서를 읽을까?

| 상황 | 추천 문서 |
|------|---------|
| **새 프로젝트 시작** | 103 (통합 방법론) → 201-203 (절차) → 001 (작성 규칙) |
| **기능 개발** | 103 (Phase 1-4) → 201-203 (SAR & Check List) |
| **코드 리뷰** | (예정된 규칙 문서) |
| **버그 수정** | 201 (SAR 규칙) → 202 (Check List) |
| **문서 작성** | 001 (문서 작성 가이드) |
| **팀 회의** | (예정된 운영 문서) |

---

## 🚀 빠른 시작

### **1단계: 방법론 이해** (1시간)

1. [101_ZEN_A4_METHODOLOGY.md](./101_ZEN_A4_METHODOLOGY.md) 읽기 (자동 리뷰)
2. [102_INTEGRATED_DEVELOPMENT_METHODOLOGY.md](./102_INTEGRATED_DEVELOPMENT_METHODOLOGY.md) 읽기 (4단계 절차)

### **2단계: 절차 이해** (2시간)

1. [201_SAR_RULE.md](./201_SAR_RULE.md) 읽기 (오류 기록)
2. [202_CHECK_LIST_PROCEDURE.md](./202_CHECK_LIST_PROCEDURE.md) 읽기 (오류 방지)
3. [203_PROJECT_APPLICATION_CHECKLIST.md](./203_PROJECT_APPLICATION_CHECKLIST.md) 읽기 (실행)

### **3단계: 기능 개발 시작** (지속)
- Phase 1-4 절차 따르기
- SAR 작성 & Check List 관리

---

## 📈 문서 생성 로드맵

### ✅ 완료 (2026-04-08)
- ✅ 001_Document_Writing_Guide.md
- ✅ 102_ZEN_A4_METHODOLOGY.md
- ✅ 103_INTEGRATED_DEVELOPMENT_METHODOLOGY.md
- ✅ 201_SAR_RULE.md
- ✅ 202_CHECK_LIST_PROCEDURE.md
- ✅ 203_PROJECT_APPLICATION_CHECKLIST.md

### ✅ 완료 (2026-04-20)
- ✅ 120_MCP_SKILL_GUIDE.md

### ✅ 완료 (2026-07-28)
- ✅ 210_AI_AGENT_REWORK_PREVENTION_GUIDE.md

### ✅ 완료 (2026-07-29)
- ✅ 304_RBAC_CUSTOMFIELD_WORKFLOW_ENGINE_REVIEW.md (검토 문서, 미반영)

### ✅ 완료 (2026-07-31)
- ✅ 305_NEW_PROJECT_BASELINE_GUIDE.md (신규 저장소 이식 가이드)

### ✅ 완료 (2026-08-04)
- ✅ 306_NEW_PROJECT_REUSE_REVIEW.md (305 보완·추가 검토 의견 - QA)
- ✅ 307_NEW_PROJECT_CPO_REVIEW.md (305·306 보완 검토 의견 - CPO)

### 🔜 계획 중 (추가 예정)
- 101_Development_Methodology_Overview.md
- 220_Test_Writing_Rule.md
- 230_Commit_and_PR_Rule.md
- 301_Team_Operation_Guide.md
- 310_Meeting_and_Reporting.md

---

## 💡 문서 추가 방법

새로운 문서를 추가할 때:

1. **번호 결정**: 위의 번호 범위에서 적절한 번호 선택
2. **파일 생성**: `[번호]_[파일명].md` 형식으로 생성
3. **메타데이터 추가**: 상단에 필수 정보 포함
4. **이 README 업데이트**: 위의 문서 목록에 추가
5. **네비게이션 추가**: 상단/하단 링크 추가

---

## 📞 문서 관리 담당

**폴더 관리자**: Team Lead  
**최종 검토**: 2026-04-08  
**버전**: 1.0

---

## 🔗 관련 링크

- [프로젝트 가이드](../../CLAUDE.md) - CLAUDE.md
- [기술 의사결정 기록](../../.planning/DECISIONS.md)
- [프로젝트 컨텍스트](../../.planning/CONTEXT.md)
- [참조 문서](../10_Reference/000_README.md) - 완전한 문서 작성 규칙

---

**마지막 업데이트**: 2026-04-08  
**작성자**: Claude Code (AI)
