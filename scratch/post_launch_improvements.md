# 출시 후 개선 사항 백로그 (Post-Launch Improvement Backlog)

> 테스트 중 발견된 개선 사항을 수집합니다. 추후 별도 계획 수립 시 참조.
> 최초 작성: 2026-05-08
> 상태 일괄 갱신: 2026-05-13 (Aiden — 코드베이스 교차 검증 기반)
>
> **현황 요약**: IMP-001~011 중 **IMP-003만 미착수** (Low priority). 나머지 10개 완료.  
> **IMP-012~014**: EXP-IMP-DK (D_Kai) 2026-05-13 도출 — Aiden CONDITIONAL PASS 후 등록.  
> **IMP-015~017**: EXP-IMP-DK-ARCH (D_Kai) 2026-05-13 — 아키텍처·워크플로우 추가 도출 — Aiden CONDITIONAL PASS (W-1 IMP-016 파일 목록 수정 대기).
> **IMP-019~022**: EXP-IMP-RG (Ring 2.6 1T) 2026-05-13 도출 — Aiden CONDITIONAL PASS 대기 중.
> **IMP-023~026**: EXP-IMP-RL (Riley, Gemini) 2026-05-13 도출 — Aiden PASS 확정.
> **IMP-027~033**: EXP-IMP-BK (B_Kai) 2026-05-14 도출 — Aiden PASS 확정.
> **IMP-034~063**: AUD-2026-0514-001 (NB Kai) 2026-05-14 도출 — Aiden PASS 확정 (번호 충돌 정정: NB Kai 원번호 IMP-027~058 → IMP-034~063, 중복 2건 병합 후 30건).

---

## [IMP-001] RBAC 동적 권한 관리 시스템 구축

- **발견 경위**: Carrier 로그인 후 운임 요율 페이지 접근 불가 (권한 오류)
- **현재 상태**: 역할별 메뉴 접근 권한이 `src/lib/auth/rbac.ts` 소스 코드에 하드코딩됨
- **임시 조치 (2026-05-08)**: Carrier 허용 경로에 `/admin/rates` 추가 (rbac.ts, middleware.ts, NaviSidebar.tsx)
- **근본 문제**: 관리자가 UI를 통해 역할/ID별 메뉴 접근 권한을 동적으로 설정할 수 없음
- **목표 구현**:
  1. `zen_role_permissions` 테이블(기존 DB 스키마 존재) 활용하여 런타임 권한 로드
  2. `checkPermission()` 함수를 DB 쿼리 기반으로 교체 (메모리 상수 → DB)
  3. `/admin/governance` 또는 `/admin/permissions` 페이지 신규 개발
  4. 관리자가 역할-메뉴 매핑을 CRUD할 수 있는 UI 제공
- **관련 파일**: `src/lib/auth/rbac.ts`, `src/components/layout/NaviSidebar.tsx`, `src/middleware.ts`, `supabase/migrations/20260420063723_*.sql`
- **예상 공수**: 3~5 MD
- **우선순위**: High (당초 요구사항 미충족)
- **상태**: ✅ 완료 (AUDIT-S2 PASS 2026-05-10 — checkPermissionDB + getPermissionsByRole DB 쿼리 구현, /admin/permissions 페이지 존재 확인)

---

## [IMP-002] 운임 요율 페이지 역할별 UI 분기 처리

- **발견 경위**: IMP-001 임시 조치 후, Carrier가 요율 등록/삭제 폼까지 노출됨
- **현재 상태**: `/admin/rates` 페이지가 단일 UI로 생성/조회/삭제를 모두 표시
- **목표 구현**: 접근 역할에 따라 UI 분기
  - ADMIN/MANAGER: 현재와 동일 (전체 CRUD)
  - CARRIER: 조회 전용 (`Registered Pricing Masters` 섹션만 표시, 등록 폼 및 삭제 버튼 숨김)
- **관련 파일**: `src/app/[locale]/(admin)/rates/page.tsx`
- **예상 공수**: 0.5 MD
- **우선순위**: Medium (RLS로 실제 DB 보호는 되어 있음)
- **상태**: ✅ 완료 (FEAT-RATES, FB-017 PASS 2026-05-13 — CARRIER 배너+blur 구현 확인)

---

## [IMP-003] Next.js 16 middleware.ts → proxy.ts 마이그레이션

- **발견 경위**: PostToolUse Hook 권고 (2026-05-08)
- **현재 상태**: `src/middleware.ts` 사용 중 (Next.js 16에서 `proxy.ts`로 명칭 변경 권고됨)
- **목표 구현**: `src/proxy.ts`로 파일 이름 변경 + Node.js 런타임 설정
- **주의 사항**: 기존 미들웨어 로직(Auth Guard, Org Guard, i18n) 동작 검증 필수, 회귀 테스트 전체 재실행 필요
- **관련 파일**: `src/middleware.ts`
- **예상 공수**: 1~2 MD (회귀 테스트 포함)
- **우선순위**: Low (현재 정상 동작 중, 기능 영향 없음)

---

## [IMP-004] 사용자 정보 조회·변경 기능 구현 ← FEAT-001로 작업 착수

- **발견 경위**: 로컬 환경 테스트 중 `/mypage` 화면에서 이름·이메일·비밀번호 변경 기능 부재 확인
- **현재 상태**: `/mypage` = 지갑 대시보드만 제공. 프로필 수정·비밀번호 변경 페이지 없음
- **임시 조치**: 없음 (미구현 상태)
- **목표 구현**:
  - `/mypage/profile` — 이름 조회·수정, 이메일·역할 읽기 전용 표시
  - `/mypage/security` — 비밀번호 변경 (`supabase.auth.updateUser`)
  - `updateProfile()`, `changePassword()` 서버 액션 신규 추가
  - 사이드바 마이페이지 하위 메뉴에 두 항목 연결
- **관련 파일**: `src/app/actions/member.ts`, `src/app/[locale]/(dashboard)/mypage/`, `src/components/layout/NaviSidebar.tsx`, `messages/*.json`
- **예상 공수**: 1~2 MD
- **우선순위**: High (사용자 기본 요구사항 미충족)
- **상태**: ✅ 완료 (AUDIT-S1 PASS 2026-05-09 — /mypage/profile, /mypage/security 존재 확인)

---

## [IMP-005] 인증 - ID 찾기 화면(SCR-002) 미구현

- **발견 경위**: 2026-05-08 요구사항 준수 감사(AUD-2026-0508-001) — An_04 화면목록 SCR-002 대비 누락 확인
- **현재 상태**: `/[locale]/(auth)/find-id` 경로 페이지 없음. `findUserId()` 서버 액션 없음
- **임시 조치**: 없음 (로그인 페이지에 ID찾기 링크 미존재)
- **목표 구현**:
  1. `/[locale]/(auth)/find-id/page.tsx` — 이름 + 이메일 입력 폼
  2. `src/app/actions/auth.ts`에 `findUserId(fullName, email)` 추가
  3. `zen_profiles` 테이블 조회 후 마스킹된 이메일 반환
  4. 로그인 페이지에 "ID 찾기" 링크 추가
- **관련 파일**: `src/app/[locale]/(auth)/login/page.tsx`, `src/app/actions/auth.ts`, `zen_profiles` 테이블
- **예상 공수**: 0.5 MD
- **우선순위**: High (기본 인증 요구사항 미충족)
- **상태**: ✅ 완료 (AUDIT-S1 PASS 2026-05-09 — /find-id/page.tsx + auth.ts 구현 확인)

---

## [IMP-006] 인증 - 비밀번호 재설정 화면(SCR-003) 미구현

- **발견 경위**: 2026-05-08 요구사항 준수 감사(AUD-2026-0508-001) — An_04 화면목록 SCR-003 대비 누락 확인
- **현재 상태**: `/[locale]/(auth)/reset-password` 경로 페이지 없음. Supabase 이메일 기반 재설정 플로우 미구현
- **임시 조치**: 없음 (로그인 페이지에 비밀번호 찾기 링크 미존재)
- **목표 구현**:
  1. `/[locale]/(auth)/reset-password/page.tsx` — 이메일 입력 폼 + `supabase.auth.resetPasswordForEmail()` 호출
  2. `/[locale]/(auth)/confirm/page.tsx` — Supabase 콜백 처리 (`type=recovery`) + 새 비밀번호 입력
  3. `src/app/actions/auth.ts`에 `sendPasswordReset()` 추가
  4. 로그인 페이지에 "비밀번호 찾기" 링크 추가
- **관련 파일**: `src/app/[locale]/(auth)/login/page.tsx`, `src/app/actions/auth.ts`
- **예상 공수**: 1 MD
- **우선순위**: High (기본 인증 요구사항 미충족)
- **상태**: ✅ 완료 (AUDIT-S1 PASS 2026-05-09 — /reset-password/page.tsx + auth.ts 구현 확인)

---

## [IMP-007] 개인회원 정보수정·탈퇴 서버 액션 누락

- **발견 경위**: 2026-05-08 요구사항 준수 감사 — Fun_Detail_02 2.1.2(정보수정), 2.1.7(탈퇴) 미구현 확인
- **현재 상태**: `src/app/actions/member.ts`에 `updateProfile()`, `deleteMember()` 없음. `/mypage/profile` 페이지 없음
- **임시 조치**: 없음
- **목표 구현**:
  1. `updateProfile(payload: { full_name: string })` — `zen_profiles` UPDATE 액션
  2. `/mypage/profile` 페이지 — 정보 조회·수정 UI
  3. `deleteMember()` — Soft Delete (`deleted_at` 타임스탬프 업데이트)
  4. 탈퇴 확인 UI (마이페이지 하위)
- **관련 파일**: `src/app/actions/member.ts`, `src/app/[locale]/(dashboard)/mypage/`
- **예상 공수**: 1~1.5 MD
- **우선순위**: High (사용자 기본 요구사항 미충족)
- **상태**: ✅ 완료 (AUDIT-S1 PASS 2026-05-09 / AUDIT-S3 PASS 2026-05-11 — /mypage/profile + corporate.ts 구현 확인)

---

## [IMP-008] 법인회원 정보수정·부서관리·탈퇴 전면 미구현

- **발견 경위**: 2026-05-08 요구사항 준수 감사 — Fun_Detail_02 2.2.2~2.2.6 전체 미구현 확인 (법인회원 완성도 17%)
- **현재 상태**: 법인회원 가입(2.2.1)만 구현. 정보수정·부서관리·탈퇴 기능 없음
- **임시 조치**: 없음
- **목표 구현**:
  1. 법인정보 수정 페이지 (대표자, 주소, 연락처, 이메일)
  2. 부서 관리 페이지 (추가·수정·삭제 CRUD)
  3. 법인 탈퇴 — `zen_organizations` + 하위 프로필 전체 Soft Delete
  4. 관련 서버 액션 (`src/app/actions/organization.ts` 확장)
- **관련 파일**: `src/app/actions/organization.ts`, `src/app/[locale]/(dashboard)/mypage/`, `zen_organizations` 테이블
- **예상 공수**: 2~4 MD
- **우선순위**: High (B2B 핵심 요구사항 미충족)
- **상태**: ✅ 완료 (AUDIT-S3 PASS 2026-05-11 — /mypage/corporate + organization.ts 구현 확인)

---

## [IMP-009] NaviSidebar 메뉴 구조 오류 (중복·경로 불일치)

- **발견 경위**: 2026-05-08 요구사항 준수 감사 — 메뉴·페이지 정합 감사 에이전트 결과
- **현재 상태**:
  - `/admin/rates` 메뉴 항목이 3중 중복 정의 (Master 자식 + 독립형 2개)
  - `/order/house`, `/order/import` 둘 다 동일 경로(`/orders`) 연결 (기능 미분화)
  - `/support/page.tsx` 미존재 (부모 클릭 시 404, 자식 페이지만 있음)
- **임시 조치**: 없음
- **목표 구현**:
  1. `/admin/rates` 중복 항목 제거 (Master 자식 1개만 유지)
  2. `/order/house`, `/order/import` 경로 처리 (쿼리파라미터 분기 또는 단일 통합)
  3. `/support` 클릭 시 `/support/qna`로 리다이렉트 또는 href 수정
- **관련 파일**: `src/components/layout/NaviSidebar.tsx`
- **예상 공수**: 0.5 MD
- **우선순위**: Medium (사용자 UX 혼란)
- **상태**: ✅ 완료 추정 (AUDIT-S1 PASS 2026-05-09 — 코드 직접 확인 미수행, AUDIT 통과 기준 완료 간주)

---

## [IMP-010] 다중 RBAC 가드 혼재 및 하드코딩 역할 비교

- **발견 경위**: 2026-05-08 요구사항 준수 감사 — RBAC·Auth Guard 감사 에이전트 결과
- **현재 상태**:
  - 권한 체크 3원화: `rbac.ts` 정적 배열 / `middleware.ts` 화이트리스트 / `page.tsx` 하드코딩 문자열
  - `role === 'ADMIN'` 등 문자열 직접 비교가 6개 파일에 산재 (오타 취약, 유지보수 난이도 높음)
  - `middleware.ts`와 `rbac.ts`의 경로 목록 비동기화 (`/inventory` 등)
- **임시 조치**: 없음
- **목표 구현**:
  1. 6개 파일의 하드코딩 역할 비교 → `checkPermission()` 또는 `USER_ROLES` 상수 사용으로 통일
  2. `middleware.ts` 허용 경로를 `rbac.ts`와 동기화
  3. (IMP-001 연계) 장기적으로 DB 기반 동적 RBAC으로 전환
- **관련 파일**: `src/lib/auth/rbac.ts`, `src/middleware.ts`, `(dashboard)/settlement/page.tsx`, `(dashboard)/mypage/grade/page.tsx`, `(dashboard)/support/*.tsx`, `(dashboard)/inventory/page.tsx`
- **예상 공수**: 1~2 MD (코드 정비만, DB 전환 제외)
- **우선순위**: High (보안 취약성 및 유지보수 난이도)
- **상태**: ✅ 완료 (AUDIT-S2 PASS 2026-05-10 — role === 'ADMIN' 하드코딩 잔존 없음, USER_ROLES 상수 31개 파일 사용 확인)

---

## [IMP-011] 요율 관리 고도화 — 할증/할인 체계 + 역할별 UI 분기

- **발견 경위**: 2026-05-11 요율 페이지 구조 분석 — 현재 기본요금 + 중량구간 슬랩만 등록 가능. 할증 요금 체계 전무 확인
- **현재 상태**:
  - 할증 항목(FSC, SSC, THC, DG, PEAK 등) DB 스키마 및 UI 없음
  - `zen_rate_cards.valid_from/valid_to` DB에 존재하나 UI에서 입력 불가
  - `zen_rate_tiers.min_total_price` DB에 존재하나 UI 미구현
  - CARRIER 역할이 등록·삭제 폼까지 노출됨 (IMP-002 미처리 상태 포함)
- **목표 구현**:
  1. `zen_rate_surcharges` 테이블 신규 생성 (type, calc_type, value, currency)
  2. 요율 등록 폼에 할증/할인 항목 추가 (FSC·SSC·THC·DG·PEAK·CUSTOM)
  3. 유효기간(valid_from/valid_to) UI 입력 구현
  4. 최소 운임(min_total_price) UI 입력 구현 (rate_tiers 연동)
  5. 역할별 UI 분기: ADMIN/MANAGER → 전체 CRUD / CARRIER·OPERATOR → 조회 전용 (IMP-002 통합)
  6. 요율 목록에 할증 요약 정보 표시
- **관련 파일**:
  - `supabase/migrations/` — `zen_rate_surcharges` 마이그레이션 신규
  - `src/app/[locale]/(dashboard)/admin/rates/page.tsx`
  - `src/components/admin/RateTierEditor.tsx`
  - `src/app/actions/rates.ts` (신규 서버 액션)
- **예상 공수**: 3~4 MD
- **우선순위**: Medium (견적 엔진 정확도 직결 — 현재 Landed Cost 과소 산출 위험)
- **상태**: ✅ 완료 (FEAT-RATES PASS 2026-05-13 — rate_surcharges.sql 마이그레이션 + SurchargeEditor + CARRIER 분기 구현 확인)

---

## [IMP-012] Master/Admin 코드 관리 페이지 완전 중복

- **발견 경위**: EXP-IMP-DK GitNexus 분석 중 `master/codes/`와 `admin/codes/` 경로에서 동일 파일 발견
- **현재 상태**: 두 파일 MD5 해시 완전 일치 — 동일 UI를 두 경로에 복사
- **임시 조치**: 없음 (중복 상태 운영)
- **목표 구현**: 공통 컴포넌트 추출 + 얇은 wrapper로 축소
- **관련 파일**: `src/app/[locale]/(dashboard)/master/codes/codes-client.tsx`, `src/app/[locale]/(dashboard)/admin/codes/codes-client.tsx`
- **예상 공수**: 0.5 MD
- **우선순위**: Medium

---

## [IMP-013] console.log/console.error 직접 사용 — 로깅 유틸리티 미적용

- **발견 경위**: EXP-IMP-DK GitNexus 분석 — `grep -r "console\." src/` 결과 **53개 파일** 확인
- **현재 상태**: 53개 파일에서 console.log/error 직접 호출. 오류 추적·로그 수집 불가
- **임시 조치**: 없음
- **목표 구현**: `src/lib/logger.ts` 신규 생성 + 53개 파일 교체
- **관련 파일**: 53개 파일 + `src/lib/logger.ts` (신규)
- **예상 공수**: 2~3 MD
- **우선순위**: High

---

## [IMP-014] admin/rates/page.tsx 단일 파일 531줄 — 복잡도 집중

- **발견 경위**: EXP-IMP-DK GitNexus 분석 — `admin/rates/page.tsx` 구조 분석
- **현재 상태**: 531줄 단일 파일에 등록 폼·목록·할증·역할 분기·상태 관리 5개 관심사 혼재
- **임시 조치**: 없음
- **목표 구현**: RateForm·RateList·RateSurchargeEditor 3개 컴포넌트로 분리
- **관련 파일**: `src/app/[locale]/(dashboard)/admin/rates/page.tsx`, `src/components/admin/SurchargeEditor.tsx`, `src/components/admin/RateCardList.tsx`
- **예상 공수**: 1~1.5 MD
- **우선순위**: Low

---

## [IMP-015] middleware.ts console.log로 세션·경로 정보 프로덕션 노출

- **발견 경위**: EXP-IMP-DK-ARCH — `src/middleware.ts` L28 분석
- **현재 상태**: `console.log('[MIDDLEWARE] Entry: ' + pathname)` — 모든 요청 경로 stdout 출력
- **임시 조치**: 없음
- **목표 구현**: `logger.debug` 교체 또는 NODE_ENV 조건부 분기 (IMP-013 logger 연계)
- **관련 파일**: `src/middleware.ts`
- **예상 공수**: 0.1 MD (IMP-013과 통합 시 추가 공수 없음)
- **우선순위**: Medium

---

## [IMP-016] 서버 액션 Supabase 클라이언트 중복 생성 — 서비스 레이어 부재

- **발견 경위**: EXP-IMP-DK-ARCH — `createClient()` 57회 호출 + 7개 액션 파일 직접 DB 쿼리
- **현재 상태**: 각 서버 액션(`auth.ts`, `orders.ts`, `finance.ts`, `member.ts`, `inventory.ts`, `rates.ts`, `tracking.ts`)이 개별적으로 Supabase 클라이언트 생성 및 직접 DB 쿼리 수행
- **임시 조치**: 없음
- **목표 구현**: `src/lib/repositories/` 신설 — Repository 패턴 도입. 서버 액션은 권한 검증 + Repository 호출만 담당.
- **관련 파일**: `src/app/actions/*.ts` (7개), `src/lib/repositories/` (신규)
- **예상 공수**: 3~5 MD
- **우선순위**: Medium

---

## [IMP-017] Error Boundary 부족 — 전역 오류 처리 일원화 필요

- **발견 경위**: EXP-IMP-DK-ARCH — error boundary 파일 1개만 존재 확인
- **현재 상태**: `src/app/[locale]/(dashboard)/error.tsx` 단 1개. `(auth)`, `admin`, `master`, `orders/[orderId]` 등 주요 경로에 error boundary 없음
- **임시 조치**: 각 페이지/액션에서 개별 try-catch
- **목표 구현**: 주요 경로 세그먼트별 error.tsx 4개 추가 + 공통 ErrorFallback 컴포넌트 제작
- **관련 파일**: `src/app/[locale]/(dashboard)/error.tsx`, `src/components/ui/ErrorFallback.tsx` (신규) + 4개 error.tsx (신규)
- **예상 공수**: 1 MD
- **우선순위**: Medium

---

## [IMP-019] createOrder() 트랜잭션 부재 — 부분 실패 시 데이터 불일치 위험

- **발견 경위**: EXP-IMP-RG (Ring 2.6 1T) 코드베이스 분석 — `src/app/actions/orders.ts` 주문 생성 플로우에서 DB 트랜잭션 미사용 확인
- **현재 상태**: `createOrder()` 내 순차적 Supabase 호출 (최소 5~7회) — 원자성 보장 없음, 부분 실패 시 데이터 불일치 위험
- **임시 조치**: 없음
- **목표 구현**: Supabase RPC(`create_order_with_items`) 또는 배치 INSERT로 단일 호출 전환, 부분 실패 시 롤백 로직 추가
- **관련 파일**: `src/app/actions/orders.ts` (681줄)
- **예상 공수**: 2~3 MD (RPC 설계 + 에러 핸들링)
- **우선순위**: High

---

## [IMP-020] Feature Flags `unstable_cache` 미적용 — 매 요청 DB 직접 조회

- **발견 경위**: EXP-IMP-RG (Ring 2.6 1T) 분석 — `src/lib/params/feature-flags.ts` `isFeatureEnabled()` 호출마다 DB 쿼리 확인
- **현재 상태**: `unstable_cache()` 미사용, MAINTENANCE_MODE 체크 시 트래픽 증가에 DB 부하
- **임시 조치**: 없음
- **목표 구현**: `unstable_cache()`로 감싸거나 Edge Config/Env Var로 이전
- **관련 파일**: `src/lib/params/feature-flags.ts`
- **예상 공수**: 0.5 MD
- **우선순위**: Medium

---

## [IMP-021] 미들웨어 매 요청 DB 호출 최적화 (JWT-only 검증 + 캐시)

- **발견 경위**: EXP-IMP-RG (Ring 2.6 1T) 분석 — `src/middleware.ts` 모든 요청에서 Supabase Auth + zen_profiles JOIN 쿼리 확인
- **현재 상태**: Edge Runtime에서 매 요청마다 `updateSession()` → DB 쿼리 → 인증된 사용자 페이지 접근 시 50~150ms 추가 지연
- **임시 조치**: 없음
- **목표 구현**: `createClient()` 결과를 Request-scoped로 캐시, JWT 검증만으로 인증 처리, 프로필은 최초 로드 시만 조회
- **관련 파일**: `src/middleware.ts` (171줄)
- **예상 공수**: 1~2 MD
- **우선순위**: Medium

---

## [IMP-022] NaviSidebar Client Bundle 최적화 (아이콘 dynamic import, Framer Motion 격리)

- **발견 경위**: EXP-IMP-RG (Ring 2.6 1T) 분석 — `src/components/layout/NaviSidebar.tsx` Client Component 내 Framer Motion + Lucide 21개 아이콘 전체 번들 확인
- **현재 상태**: `"use client"` + Framer Motion + Lucide 21개 아이콘이 클라이언트 JS 번들에 포함, Hydration 비용 증가
- **임시 조치**: 없음
- **목표 구현**: 아이콘 dynamic import(`next/dynamic`), Framer Motion server-only 대안 검토, Server Component 전환 고려
- **관련 파일**: `src/components/layout/NaviSidebar.tsx`
- **예상 공수**: 1 MD
- **우선순위**: Low

---

## [IMP-023] I18n 번역 키 타입 안정성 및 번역 키 누락 방지 자동화

- **발견 경위**: Riley (Gemini) 코드 분석 — `useTranslations` 사용 시 문자열 하드코딩 확인
- **현재 상태**: `next-intl`을 사용 중이나, 번역 키가 TypeScript 타입으로 보호받지 못함
- **근본 문제**: 존재하지 않는 번역 키 호출 시 런타임 에러 또는 키 텍스트 노출 위험
- **목표 구현**: `next-intl` Type-safe navigation 설정 + 미번역 키 자동 추출 스크립트 도입
- **관련 파일**: `src/i18n.ts`, `messages/*.json`, `global.d.ts` (신규)
- **예상 공수**: 1.0 MD
- **우선순위**: Medium

---

## [IMP-024] 공통 도메인 UI 컴포넌트(Domain-Specific Common UI) 라이브러리화

- **발견 경위**: Riley (Gemini) 코드 분석 — 도메인별 유사 UI 패턴(Status Badge 등) 산재 확인
- **현재 상태**: 운송 상태 배지, 통화 표시기 등이 각 도메인 폴더에 개별 구현됨
- **근본 문제**: UI 일관성 유지 어려움 및 중복 코드 발생
- **목표 구현**: `src/components/domain/` 폴더 신설 및 공통 비즈니스 UI(ZenStatusBadge 등) 추출
- **관련 파일**: `src/components/domain/`, `src/components/ui/ZenUI.tsx`
- **예상 공수**: 2.0 MD
- **우선순위**: Medium

---

## [IMP-025] Server Actions 에러 핸들링 및 리스폰스 래퍼 표준화

- **발견 경위**: Riley (Gemini) 코드 분석 — `src/app/actions/` 하위 에러 처리 패턴 파편화 확인
- **현재 상태**: 각 서버 액션이 수동으로 `try-catch` 및 `console.error` 수행
- **근본 문제**: 일관된 클라이언트 피드백(Toast 등) 제공 및 통합 로깅 어려움
- **목표 구현**: `Result<T, E>` 패턴 래퍼 도입 및 공통 에러 핸들러/로깅 통합
- **관련 파일**: `src/app/actions/*.ts`, `src/lib/actions/action-wrapper.ts` (신규)
- **예상 공수**: 1.5 MD
- **우선순위**: High

---

## [IMP-026] Supabase RLS(Row Level Security) 정책의 비즈니스 규칙 통합

- **발견 경위**: Riley (Gemini) DB 스키마 분석 — 정책이 단순 UID 비교에 편중됨 확인
- **현재 상태**: 파트너사 데이터 격리 등 복잡한 보안 로직이 앱 코드에 의존함
- **근본 문제**: 클라이언트 직접 호출 시 비즈니스 보안 규칙 우회 가능성 존재
- **목표 구현**: 보안 로직을 SQL 함수화하여 RLS 정책에 통합, DB 레벨 보안 보장 강화
- **관련 파일**: `supabase/migrations/*.sql`
- **예상 공수**: 3.0 MD
- **우선순위**: High


---

## [IMP-027] 점검 모드 페이지 누락 — Maintenance Mode 사용자 경험 불완전

- **발견 경위**: B_Kai — `src/middleware.ts:63-75` MAINTENANCE_MODE 분기 분석 중 확인
- **현재 상태**: `/maintenance` 라우트 미존재, 점검 시 `error=maintenance` 쿼리 파라미터만 추가하여 홈으로 리다이렉트
- **임시 조치**: 없음 (홈 리다이렉트로 fallback)
- **근본 문제**: Feature Flag 토글만 있고 사용자에게 점검 안내 UI가 없음
- **목표 구현**: `src/app/[locale]/(maintenance)/page.tsx` 신규 생성, middleware 루프 방지 처리, 다국어 키 추가
- **관련 파일**: `src/app/[locale]/(maintenance)/page.tsx` (신규), `src/middleware.ts`, `messages/*.json`
- **예상 공수**: 0.5 MD
- **우선순위**: Medium

---

## [IMP-028] 통관 자동화 — UNI-PASS EDI 연동 어댑터 확장

- **발견 경위**: B_Kai — `src/lib/customs/` 구조 분석 중 ManualAdapter 단독 구현 확인
- **현재 상태**: `ICustomsAdapter` 인터페이스 설계는 있으나 `ManualAdapter` 1개(Mock 수준)만 구현됨
- **임시 조치**: 관리자 수동 declaration_no 입력 후 APPROVED 처리
- **근본 문제**: 어댑터 패턴이 설계만 있고 실제 EDI 연동 없어 물류 운영 확장 불가
- **목표 구현**: `unipass-adapter.ts` 신규 구현, `adapter-factory.ts` 동적 로딩 도입, Admin UI 어댑터 선택 드롭다운 추가
- **관련 파일**: `src/lib/customs/unipass-adapter.ts` (신규), `src/lib/customs/adapter-factory.ts` (신규), `src/lib/customs/manual-adapter.ts`
- **예상 공수**: 3~5 MD
- **우선순위**: High

---

## [IMP-029] TypeScript 타입 안전성 강화 — `any` 타입 퇴출

- **발견 경위**: B_Kai — `src/types/claims.ts` 분석 중 `order: any` 확인
- **현재 상태**: `ClaimDetail.order: any` 및 관계형 타입 불완전 정의
- **임시 조치**: 없음 (런타임 에러 가능성 내포)
- **근본 문제**: 컴파일 타임 검증 무력화, DB 스키마 변경 시 영향 범위 특정 어려움
- **목표 구현**: `ClaimDetail.order` 명시 타입 지정, `WithRelations<T, R>` 제네릭 유틸리티 신규 정의, Enum/as-const 패턴 통일
- **관련 파일**: `src/types/claims.ts`, `src/types/orders.ts`, `src/types/supabase.ts`
- **예상 공수**: 1 MD
- **우선순위**: Medium

---

## [IMP-030] 정산 엔진 단일 책임 원칙 위반 — `SettlementEngine` 책임 분할

- **발견 경위**: B_Kai — `src/lib/finance/settlement.ts` GitNexus 분석 중 확인
- **현재 상태**: `settlement.ts` 288줄 — `SettlementEngine`(L22~186)과 `InvoiceGenerator`(L188~288) 혼재, `calculateOrderCosts` 단일 메서드 120+줄
- **임시 조치**: 없음 (복잡도 누적 중)
- **근본 문제**: 슬래브 요율 계산·비용 집계·정산 검증이 단일 메서드 혼재 → 단위 테스트 작성 어려움
- **목표 구현**: `SlabRateCalculator`, `CostAggregator`, `SettlementValidator` 3개 클래스 분리, 기존 SettlementEngine은 Facade로 전환
- **관련 파일**: `src/lib/finance/settlement.ts` → `src/lib/finance/settlement/` (3개 신규)
- **예상 공수**: 2~3 MD
- **우선순위**: Medium

---

## [IMP-031] RBAC 이중 상태 잔여 정리 — `STATIC_PERMISSIONS` DB 전환 로드맵

- **발견 경위**: B_Kai — `src/lib/auth/rbac.ts` 및 `guards.ts` 분석 중 STATIC/DB 병존 확인
- **현재 상태**: `validateAdminAction()` → `checkPermission()` → `STATIC_PERMISSIONS` 1순위 사용. IMP-001(동적 RBAC) 완료에도 불구하고 주요 가드가 STATIC 경로
- **임시 조치**: 없음 (STATIC과 DB 병존, 우선순위 불명확)
- **근본 문제**: 어느 쪽이 기준인지 예측 불가, DB 권한 설정이 무시될 수 있음
- **목표 구현**: 모든 가드에 `checkPermissionDB()` 적용, STATIC_PERMISSIONS를 시드 데이터로 역할 재정의, 3개월 후 STATIC 제거 목표
- **관련 파일**: `src/lib/auth/rbac.ts`, `src/lib/auth/guards.ts`
- **예상 공수**: 1 MD
- **우선순위**: High

---

## [IMP-032] 다국어 번역 커버리지 전수 감사 및 CI 게이트 도입

- **발견 경위**: B_Kai — FB-011 반려 이력(다국어 미등록 반복) + `ORDER_STATUS_META` 한글 하드코딩 확인
- **현재 상태**: `ORDER_STATUS_META` label 필드 한글 하드코딩, `src/lib/constants.ts` UI 라벨 하드코딩, 번역 누락 자동 탐지 체계 없음
- **임시 조치**: 각 태스크 완료 시 수동 확인 (R-09)
- **근본 문제**: 신규 페이지 추가 시마다 수동 확인에 의존하여 휴먼 에러 반복 발생
- **목표 구현**: `scripts/audit-i18n.ts` 신규, `ORDER_STATUS_META` i18n 키 기반 전환, CI 게이트(`check:i18n` 누락 키 0건 미만 시 빌드 실패)
- **관련 파일**: `scripts/audit-i18n.ts` (신규), `src/types/orders.ts`, `src/lib/constants.ts`, `messages/*.json`, `package.json`
- **예상 공수**: 2 MD
- **우선순위**: High

---

## [IMP-033] Server Actions 도메인 분할 리팩토링 — 200줄 상한 적용

- **발견 경위**: B_Kai — `src/app/actions/` 파일 크기 분석 (finance.ts 733줄, orders.ts 681줄)
- **현재 상태**: `finance.ts` 733줄 (5개+ 책임 혼재), `orders.ts` 681줄 (주문 생성·수정·상태·알림 등), 18개 파일 중 5개가 400줄 초과
- **임시 조치**: 없음 (파일 분할 미진행)
- **근본 문제**: 단일 파일 내 응집도 낮음, IMP-016(Repository 패턴) 도입 전 선행 조건
- **목표 구현**: `actions/finance/` 5개 파일 분할, `actions/orders/` 4개 파일 분할, 각 파일 200줄 상한, 기존 파일은 re-export shim으로 하위 호환성 확보
- **관련 파일**: `src/app/actions/finance.ts` → 5개 신규, `src/app/actions/orders.ts` → 4개 신규
- **예상 공수**: 2~3 MD
- **우선순위**: Medium

---

## [IMP-034] `.env.local` 프로덕션 자격증명 Git 노출

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `.env.local` 파일이 `git ls-files`에 추적되어 있음
- **현재 상태**: 6개 프로덕션 자격증명 평문 노출: `SUPABASE_SERVICE_ROLE_KEY`(DB 전체접근·RLS 우회), `DATABASE_URL`(비밀번호 포함), `VERCEL_TOKEN`(배포 권한), `SUPABASE_ACCESS_TOKEN`(Supabase 관리 API), `RESEND_API_KEY`(이메일 발송), `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **임시 조치**: 즉시 모든 키 재발급 (Supabase Dashboard → Settings → API → Service Key, Vercel → Settings → Tokens, Resend → API Keys)
- **근본 문제**: `.gitignore`에 `.env*` 패턴이 있으나 Git이 이미 `.env.local`을 추적 중 (`git rm --cached` 필요)
- **목표 구현**: ① `git rm --cached .env.local`로 Git 추적 제거 ② `.gitignore`에 `.env.local` 명시 추가 ③ 모든 키 재발급 후 새 `.env.local`에 설정 ④ `.env.example`은 키 없이 포맷만 유지
- **관련 파일**: `.env.local`, `.gitignore`, `.env.example`
- **예상 공수**: 0.5 MD
- **우선순위**: **CRITICAL**

---

## [IMP-035] SECURITY DEFINER 함수 38개 권한 검증 누락

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `supabase/migrations/` 전수 분석, 38개 SQL 함수 `SECURITY DEFINER` 생성 확인
- **현재 상태**: `approve_organization()` 함수 본문에 권한 검증 코드 전무. `reject_organization()`, `request_organization_supplement()`도 `auth.users` 직접 수정 + 권한 확인 없음. `SECURITY DEFINER`로 실행되어 호출자 역할과 무관하게 postgres 권한으로 실행
- **임시 조치**: 해당 SECURITY DEFINER 함수들에 `auth.jwt()` 기반 권한 확인 로직 즉시 추가
- **근본 문제**: SECURITY DEFINER는 기본적으로 RLS를 우회하므로 함수 내부에서 명시적 권한 검증이 필수이나 누락됨
- **목표 구현**: ① 모든 SECURITY DEFINER 함수 인벤토리 정리 ② 각 함수에 권한 검증 로직 추가 ③ 불필요한 함수는 `SECURITY INVOKER`로 전환 ④ `get_my_role()` 헬퍼 재사용
- **관련 파일**: `supabase/migrations/*.sql` (38개 함수 전반)
- **예상 공수**: 2~3 MD
- **우선순위**: **CRITICAL**

---

## [IMP-036] Status Machine MANAGER 역할 누락 — 관리자 상태 변경 불가

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `src/lib/logistics/status-machine.ts` `ROLE_PERMISSIONS` 객체에서 `MANAGER` 키 확인
- **현재 상태**: `canChangeStatus()` 내 `ROLE_PERMISSIONS` 객체에 `MANAGER` 키 없음 → `ROLE_PERMISSIONS[MANAGER] = undefined` → `allowedByRole = []` → 모든 상태 전이 거부. ADMIN/ZENITH_SUPER_ADMIN은 별도 bypass 로직 동작하지만 MANAGER는 미포함
- **임시 조치**: `ROLE_PERMISSIONS.MANAGER = TRANSITION_RULES.ADMIN` 추가 (ADMIN과 동일 권한)
- **근본 문제**: Status Machine 설계 시 MANAGER 역할이 누락됨. 기존 4개 에이전트가 모두 미발견
- **목표 구현**: `ROLE_PERMISSIONS`에 `MANAGER` 키와 전이 규칙 배열 추가. MANAGER와 ADMIN 권한 차이가 있다면 별도 배열 정의
- **관련 파일**: `src/lib/logistics/status-machine.ts`
- **예상 공수**: 0.1 MD
- **우선순위**: **CRITICAL**

---

## [IMP-037] Supabase Auth 보안 설정 취약

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `supabase/config.toml` `[auth]` 섹션 분석
- **현재 상태**: `minimum_password_length = 6` (OWASP 위반), `password_requirements = ""` (복잡도 없음), `enable_confirmations = false`, `secure_password_change = false`, MFA 비활성화, Captcha 없음, `enable_signup = true` (공개 회원가입)
- **임시 조치**: 운영 환경 Supabase 프로젝트에서 즉시 설정 변경
- **목표 구현**: `minimum_password_length = 8`, `password_requirements = "lower_upper_letters_digits"`, `enable_confirmations = true`, `secure_password_change = true`, MFA TOTP 활성화, Captcha 설정
- **관련 파일**: `supabase/config.toml`
- **예상 공수**: 0.5 MD
- **우선순위**: **CRITICAL**

---

## [IMP-038] CLAIMED 정식 OrderStatus 미등록 — 상태 전이 검증 우회

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `src/app/actions/claims.ts`의 `createClaim()`에서 `OrderStatus` enum에 없는 'CLAIMED' 문자열 직접 할당 확인
- **현재 상태**: `OrderStatus` 타입에 `CLAIMED` 미등록. `claims.createClaim()`이 `'CLAIMED'` 문자열을 수동 설정하여 `updateOrderStatus()` 경유 없이 상태 변경. 감사 추적에도 CLAIMED 전이가 정식 기록되지 않을 수 있음
- **임시 조치**: 없음
- **목표 구현**: ① `OrderStatus` enum에 `CLAIMED` 등록 ② CLAIMED→RESOLVED→CLOSED 전이 규칙 Status Machine에 정의 ③ `createClaim()`에서 `checkPermission()` 및 `canChangeStatus()` 경유하도록 수정
- **관련 파일**: `src/lib/logistics/status-machine.ts`, `src/app/actions/claims.ts`, `supabase/migrations/`
- **예상 공수**: 0.5 MD
- **우선순위**: High

---

## [IMP-039] 정산 이중 실행 위험

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `src/app/actions/finance.ts`에서 `calculateSettlementAction()`과 오더 상태 RELEASED 자동 트리거 간 중복 호출 가능성 확인
- **현재 상태**: 오더 RELEASED 시 정산 자동 트리거(`generateInvoicesForOrder`). 동시에 관리자가 수동으로 `calculateSettlementAction()` 호출 가능. 중복 실행 방어 로직이 정산 내역을 덮어쓰는 결과 초래
- **임시 조치**: 없음
- **목표 구현**: ① RELEASED 자동 트리거 이후 수동 호출 차단 플래그 추가 ② `billing_status` 컬럼 활용하여 이미 정산된 오더 재정산 불가 처리 ③ 관리자 화면에 "정산 완료" 표시
- **관련 파일**: `src/app/actions/finance.ts`, `src/app/actions/orders.ts`
- **예상 공수**: 0.5 MD
- **우선순위**: High

---

## [IMP-040] 재고 불일치 (WAREHOUSED→CANCELED)

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `src/lib/logistics/inventory.ts`의 `syncInventoryFromOrder()` 상태별 분기 로직 분석
- **현재 상태**: WAREHOUSED 진입 시 `on_hand_qty` 증가 + `reserved_qty` 차감. WAREHOUSED에서 CANCELED 시 `reserved_qty`만 차감되고 `on_hand_qty`는 유지
- **임시 조치**: 없음
- **목표 구현**: WAREHOUSED 이후 CANCELED 시 `on_hand_qty`도 함께 차감하는 로직 추가. 또는 CANCELED 시점 현재 상태 기준 역연산 수행
- **관련 파일**: `src/app/actions/inventory.ts`, `src/lib/logistics/inventory.ts`
- **예상 공수**: 0.5 MD
- **우선순위**: High

---

## [IMP-041] Storage 정책 조직 멤버십 검증 부재

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `supabase/migrations/20260418200000_storage_and_approval.sql` 분석
- **현재 상태**: `business_docs` Storage 버킷 INSERT 정책이 `bucket_id = 'business_docs'` 조건만 있고 조직 멤버십 검증 없음. SELECT 정책에만 소유자 확인이 있고 INSERT/UPDATE/DELETE에는 소유자 검증 부재
- **임시 조치**: 없음
- **목표 구현**: Storage INSERT/UPDATE 정책에 `auth.uid()`와 `zen_profiles.org_id` 기반 조직 멤버십 검증 추가. 공용 버킷과 조직별 버킷 정책 분리
- **관련 파일**: `supabase/migrations/20260418200000_storage_and_approval.sql`, `supabase/migrations/20260425110000_fix_storage_rls_super_admin.sql`
- **예상 공수**: 0.5 MD
- **우선순위**: High

---

## [IMP-042] `updateOrder()` WAREHOUSED+ 상태 수정 미차단

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `src/app/actions/orders.ts` 분석, `isOrderEditable()` 함수가 `updateOrder()`에서 미호출
- **현재 상태**: `isOrderEditable()`이 WAREHOUSED/PACKED/RELEASED/IN_TRANSIT/DELIVERED/CANCELED 상태에서 `false` 반환하도록 정의되어 있으나, `updateOrder()` 액션에서 이 함수를 호출하지 않고 바로 UPDATE 실행
- **임시 조치**: 없음
- **목표 구현**: `updateOrder()` 시작 시 `isOrderEditable()` 호출하여 수정 가능 상태 검증. 수정 불가 상태면 오류 반환
- **관련 파일**: `src/app/actions/orders.ts`
- **예상 공수**: 0.3 MD
- **우선순위**: High

---

## [IMP-043] MASTERED Lock 액션별 우회 가능

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `updateOrderStatus()` 내 MASTERED 체크 코드 확인 후 타 액션 교차 검증
- **현재 상태**: `updateOrderStatus()`에서만 `master_order_id` 조회하여 MASTERED 상태 Lock 적용. `updateOrder()`, `claims.createClaim()`, `dissolveMasterOrder()` 등 다른 액션에서는 마스터 여부 확인 없음
- **임시 조치**: 없음
- **목표 구현**: ① DB 레벨 Check Constraint 추가 ② 또는 Supabase RPC로 모든 쓰기 작업을 단일 진입점으로 통일 ③ 최소한 모든 쓰기 액션에 `isMastered(orderId)` 검증 추가
- **관련 파일**: `src/app/actions/orders.ts`, `src/app/actions/claims.ts`, `supabase/migrations/`
- **예상 공수**: 1 MD
- **우선순위**: High

---

## [IMP-044] 인보이스 발행 후 비용 변경 차단 없음

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `finance.ts`의 `updateOrderCosts()`와 `issueInvoicePdf()` 간 관계 분석
- **현재 상태**: 인보이스 발행 후에도 `zen_order_costs` 데이터 수정 가능. `invoice_id IS NULL` 조건만으로 미청구 비용 식별하나, 이미 청구된 비용 변경을 물리적으로 차단하지 않음
- **임시 조치**: 없음
- **목표 구현**: `zen_order_costs`에 `invoice_id`가 설정된 레코드는 UPDATE/DELETE 차단하는 DB 트리거 또는 RLS 정책 추가. 재발행 시 기존 cost 유지 + 추가 cost 신규 생성 패턴 도입
- **관련 파일**: `src/app/actions/finance.ts`, `supabase/migrations/`
- **예상 공수**: 0.5 MD
- **우선순위**: High

---

## [IMP-045] 무제한 리스트 조회 18곳

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — 22개 서버 액션 파일 전수 분석, `.range()` / `.limit()` 사용 여부 확인
- **현재 상태**: `getClaims()`(중첩조인 4테이블), `getMasterOrders()`, `getPendingHouseOrders()`, `getTransportCosts()`, `getCostProfitStats()`, `getRevenueReport()`, `getCostReport()`, `getVesselSchedules()`, `getOrderQnaList()` 외 다수에 페이지네이션 없음. Supabase `max_rows = 1000`이 유일한 방어
- **임시 조치**: 없음
- **목표 구현**: 18곳 모두 `page`, `pageSize` 파라미터 추가, `.range((page - 1) * pageSize, page * pageSize - 1)` 적용, 전체 카운트는 별도 `.count('exact')`
- **관련 파일**: `src/app/actions/claims.ts`, `orders.ts`, `finance.ts`, `master.ts`, `statistics.ts`, `schedules.ts`, `support.ts`, `master-data.ts`
- **예상 공수**: 2~3 MD
- **우선순위**: High

---

## [IMP-046] Rate Limiting 전무

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — 서버 액션 분석 중 호출 제한 메커니즘 전무 확인
- **현재 상태**: 모든 서버 액션(`createOrder()`, `createVoc()`, `topUpWallet()`, `logClientError()`)에 Rate Limiting 전혀 없음. Supabase Auth 레벨(`sign_in_sign_ups = 30/5분`)만 존재
- **임시 조치**: 없음
- **목표 구현**: ① `@upstash/ratelimit` 또는 Next.js 미들웨어 레벨 IP 기반 Rate Limiting 도입 ② 서버 액션별 제한: Mutation 10회/분/사용자, 읽기 100회/분/사용자 ③ `topUpWallet()` 등 금융 액션 3회/분
- **관련 파일**: `src/app/actions/*.ts` (전체), `src/middleware.ts`
- **예상 공수**: 2 MD
- **우선순위**: High → **⏸ 상용 오픈 전 Sprint으로 유예 (2026-05-21 Aiden 결정)**
- **유예 사유**: 현재 내부 개발/테스트 단계 — 외부 공격자 노출 없음. 상용 오픈 직전 필수 보완 항목으로 재배치

---

## [IMP-047] 트랜잭션 부재 확장 (createOrder 외 전체 쓰기 작업)

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — IMP-019(`createOrder()`) 확인 후 `updateOrderStatus()`, 지갑 결제 등 타 쓰기 작업 확대 분석
- **현재 상태**: `updateOrderStatus()`에서 8회 순차 쿼리(상태변경+히스토리+인벤토리+정산+알림+트래킹)가 try-catch로만 부분 보호. `payInvoiceFromWallet()`은 인보이스 실패 시 지갑 잔액 이미 차감됨
- **임시 조치**: 없음
- **목표 구현**: ① Supabase RPC로 여러 쓰기 작업을 단일 트랜잭션으로 래핑 ② PostgreSQL `BEGIN ... COMMIT/ROLLBACK` 활용 ③ 단기: 명시적 롤백 로직을 각 단계 실패 시 추가
- **관련 파일**: `src/app/actions/orders.ts`, `src/app/actions/wallet.ts`, `supabase/migrations/`
- **예상 공수**: 3~5 MD
- **우선순위**: High

---

## [IMP-048] Mock 데이터 잔재 (프로덕션 코드)

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `src/app/[locale]/(dashboard)/dashboard/page.tsx` 분석
- **현재 상태**: 대시보드 페이지가 `MOCK_ORDERS` 배열을 사용하여 가짜 오더 데이터 표시. 실제 DB에서 조회하지 않음
- **임시 조치**: 없음
- **목표 구현**: 서버 액션 `getDashboardStats()`를 통해 실제 DB 데이터 기반으로 대시보드 렌더링. `MOCK_ORDERS` 제거
- **관련 파일**: `src/app/[locale]/(dashboard)/dashboard/page.tsx`
- **예상 공수**: 0.2 MD
- **우선순위**: Medium

---

## [IMP-049] 이중 프로필 테이블 (profiles + zen_profiles)

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `src/types/supabase.ts`와 마이그레이션 파일에서 두 테이블 공존 확인
- **현재 상태**: `profiles`(초기 스키마)와 `zen_profiles`(리팩토링) 두 테이블 공존. `updateMyProfile()`에서 두 테이블 모두 업데이트. `getCurrentUserAffiliation()`은 두 테이블 조회 후 병합
- **임시 조치**: 없음
- **목표 구현**: ① `profiles` 테이블 의존성을 모두 `zen_profiles`로 이전 ② `profiles`를 View로 전환하거나 Drop ③ 모든 RLS 정책과 서버 액션 참조를 단일 테이블로 통일
- **관련 파일**: `src/types/supabase.ts`, `src/app/actions/member.ts`, `supabase/migrations/*.sql`
- **예상 공수**: 2 MD
- **우선순위**: Medium

---

## [IMP-050] HELD→이전상태 복구 로직 부재

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `status-machine.ts`의 `canChangeStatus()`에서 HELD 전이 규칙 분석
- **현재 상태**: HELD 상태에서 REGISTERED/SCHEDULED/WAREHOUSED/PACKED/RELEASED/IN_TRANSIT 모든 전이가 허용되나, HELD 직전의 정확한 상태로 복구하는 로직 없음. 운영자가 직접 목적 상태를 선택해야 함
- **임시 조치**: 없음
- **목표 구현**: ① `order_status_history`에서 HELD 직전 상태 조회 ② HELD→이전상태 전이를 기본 복구 경로로 제안 ③ 운영자 선택 UI에 "원상복구" 자동 복구 버튼 제공
- **관련 파일**: `src/lib/logistics/status-machine.ts`, `src/app/actions/orders.ts`
- **예상 공수**: 1 MD
- **우선순위**: Medium

---

## [IMP-051] 감사 추적 누락 (마스터/인보이스/통관)

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `updateMasterOrderStatus()`, 인보이스 상태 변경, 통관 상태 변경 코드 분석
- **현재 상태**: 오더 상태 변경은 `order_status_history`에 기록되나, 마스터 오더 상태 변경은 `remarks` 필드에만 기록. 인보이스 상태 변경(UNPAID→PAID/OVERDUE)은 `updated_at`만 갱신. 통관 상태 변경 이력 테이블 없음
- **임시 조치**: 없음
- **목표 구현**: ① `zen_master_order_history` 테이블 신규 생성 ② `zen_invoice_history` 테이블 신규 생성 ③ 각 변경 시점에 트리거 또는 서버 코드에서 이력 INSERT
- **관련 파일**: `src/app/actions/orders.ts`, `src/app/actions/finance.ts`, `src/app/actions/customs.ts`, `supabase/migrations/`
- **예상 공수**: 2 MD
- **우선순위**: Medium

---

## [IMP-052] dissolveMasterOrder 부분 실패 위험

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `orders.ts`의 `dissolveMasterOrder()` 로직 분석
- **현재 상태**: 다수 House Order를 단일 쿼리(`update().eq("master_order_id", masterId)`)로 일괄 해체. 부분 실패(일부 row만 업데이트) 발생 시 불일치 상태
- **임시 조치**: 없음
- **목표 구현**: Supabase RPC로 트랜잭션 내에서 처리하거나, 각 House Order 개별 업데이트 후 결과 검증
- **관련 파일**: `src/app/actions/orders.ts`
- **예상 공수**: 1 MD
- **우선순위**: Medium

---

## [IMP-053] 지갑 결제 롤백 불완전

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `src/app/actions/wallet.ts`의 `payInvoiceFromWallet()` 분석
- **현재 상태**: 지갑 잔액 차감 → `zen_wallet_transactions` INSERT → `zen_invoices` 상태 업데이트 순차 실행. 인보이스 업데이트 실패 시 지갑 잔액은 이미 차감되었으나 인보이스는 UNPAID 상태 유지
- **임시 조치**: 없음
- **목표 구현**: Supabase RPC로 전체 결제 프로세스를 단일 트랜잭션으로 래핑. 단기: 각 단계 실패 시 이전 단계 롤백 코드 추가
- **관련 파일**: `src/app/actions/wallet.ts`
- **예상 공수**: 1 MD
- **우선순위**: Medium

---

## [IMP-054] N+1 쿼리 7곳

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — 22개 서버 액션의 Supabase 쿼리 패턴 분석
- **현재 상태**: `getOrderDetails()`: 오더(1)+패키지(1)+아이템(1)=3회. `triggerStatusChangeNotification()`: 오더조회(1)+사용자목록(1)+알림INSERT(N)+이메일INSERT(N)=2+2N회. `createVoc()`: 오더확인(1)+INSERT(1)+Admin조회(1)+알림(1)=4회
- **임시 조치**: 없음
- **목표 구현**: Supabase 그래프QL 조인(`select(*, packages:zen_order_packages(*, items:zen_order_items(*)))`)으로 1회 통합. Batch INSERT로 N회 개별 INSERT 제거
- **관련 파일**: `src/app/actions/orders.ts`, `src/app/actions/finance.ts`, `src/app/actions/notifications.ts`, `src/app/actions/voc.ts`, `src/app/actions/support.ts`
- **예상 공수**: 2 MD
- **우선순위**: Medium

---

## [IMP-055] 인덱스 누락 4종

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `supabase/migrations/` 내 CREATE INDEX 문 분석 + 주요 쿼리 패턴 크로스 체크
- **현재 상태**: `zen_profiles(org_id)` 인덱스 없음(조직별 사용자 조회 Full Scan). `zen_voc(order_id, org_id, status)` 인덱스 없음. `zen_qna(org_id, status)` 인덱스 없음. `zen_invoices(shipper_id, status, created_at)` 복합 조건 인덱스 없음
- **임시 조치**: 없음
- **목표 구현**: 위 4종 인덱스 추가 마이그레이션 작성
- **관련 파일**: `supabase/migrations/` (신규 마이그레이션 파일)
- **예상 공수**: 0.5 MD
- **우선순위**: Medium

---

## [IMP-056] 이메일 HTML 인젝션 위험

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `src/lib/notifications/email.ts` 및 `finance.ts`의 `sendTaxInvoiceEmail()` 분석
- **현재 상태**: `${orderNo}`, `${tx.tax_invoice_no}`, `${tx.total_amount}` 등이 HTML 템플릿에 직접 삽입. 오더번호에 HTML 태그 포함 시 XSS 가능. Resend API를 통해 이메일 렌더링 환경에서 스크립트 실행 가능
- **임시 조치**: 없음
- **목표 구현**: 모든 동적 값에 `escapeHtml()` 적용 또는 DOMPurify 등 HTML sanitizer 사용
- **관련 파일**: `src/lib/notifications/email.ts`, `src/app/actions/finance.ts`
- **예상 공수**: 0.3 MD
- **우선순위**: Medium

---

## [IMP-057] `zen_role_permissions` 모든 인증 사용자 SELECT 가능

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `20260509000000_fix_rbac_and_harden_rls.sql`의 `"Allow authenticated users to read role permissions"` 정책 확인
- **현재 상태**: `zen_role_permissions` 테이블에 모든 인증 사용자(`authenticated` 역할)가 SELECT 가능한 RLS 정책 존재. 하위 권한 사용자(CARRIER/INDIVIDUAL)가 시스템 전체 권한 구조를 조회 가능
- **임시 조치**: 없음
- **목표 구현**: SELECT 정책을 역할 기반으로 제한 (ADMIN/MANAGER/ZENITH_SUPER_ADMIN만 SELECT, 또는 현재 사용자 자신의 역할에 해당하는 row만 SELECT)
- **관련 파일**: `supabase/migrations/20260509000000_fix_rbac_and_harden_rls.sql`
- **예상 공수**: 0.3 MD
- **우선순위**: Medium

---

## [IMP-058] `finance.ts` 733줄 분할 (IMP-033 범위 확장)

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — 서버 액션 파일 크기 분석 (IMP-033 B_Kai와 부분 중복, finance.ts에 특화)
- **현재 상태**: `src/app/actions/finance.ts`가 733줄로 인보이스 발행·정산 생성·세금계산서·PDF 발행·리포트·엑셀 다운로드 등 6개 이상의 책임을 단일 파일에 혼재
- **임시 조치**: 없음
- **목표 구현**: `finance/invoice.ts`, `finance/settlement.ts`, `finance/tax-invoice.ts`, `finance/report.ts` 등 도메인별 4~5개 파일로 분할
- **관련 파일**: `src/app/actions/finance.ts`
- **예상 공수**: 2 MD
- **우선순위**: Medium

---

## [IMP-059] Supabase 클라이언트 중복 생성

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `createClient()` 호출 패턴 분석
- **현재 상태**: `src/utils/supabase/server.ts`의 `createClient()`가 57회 호출됨. 동일 요청 내에서 `validateUserAction()` → 내부 `createClient()` + 서버 액션 자체 `createClient()`로 2중 생성 발생
- **임시 조치**: 없음
- **목표 구현**: `React.cache()`로 `createClient()` 래핑하여 요청 스코프 내 싱글톤 보장. 또는 Request 지역 변수로 Supabase 인스턴스 전달
- **관련 파일**: `src/utils/supabase/server.ts`, `src/app/actions/*.ts`
- **예상 공수**: 1 MD
- **우선순위**: Medium

---

## [IMP-060] RETURNED 상태 모호성

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — Status Machine에서 RETURNED→WAREHOUSED 단일 전이만 존재 확인
- **현재 상태**: RETURNED 상태에서 WAREHOUSED 전이만 허용. 반송 화물의 폐기 또는 최종 취소 시나리오 미구현
- **임시 조치**: 없음
- **목표 구현**: RETURNED→DISPOSED(폐기), RETURNED→CANCELED(최종취소) 전이 규칙 추가
- **관련 파일**: `src/lib/logistics/status-machine.ts`
- **예상 공수**: 0.5 MD
- **우선순위**: Low

---

## [IMP-061] PDF 경로 충돌 위험

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `finance.ts`의 `issueInvoicePdf()` Storage 업로드 로직 분석
- **현재 상태**: 인보이스 PDF가 `invoices/{invoice_no}.pdf` 경로에 저장. 동일 인보이스 번호 동시 발행 시 Storage 파일명 충돌 가능
- **임시 조치**: 없음
- **목표 구현**: UUID 기반 파일명(`invoices/{uuid}.pdf`) + 메타데이터에 invoice_no 저장. `zen_invoice_pdf_history.version`과 조합하여 버전별 파일명 분리
- **관련 파일**: `src/app/actions/finance.ts`, `supabase/migrations/`
- **예상 공수**: 0.3 MD
- **우선순위**: Low

---

## [IMP-062] `SELECT *` 남용 112곳

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — 서버 액션 및 Server Component의 `.select("*")` 패턴 전수 분석
- **현재 상태**: 112곳에서 `.select("*")`로 불필요한 컬럼까지 조회. 필요한 컬럼보다 2~5배 많은 데이터 전송
- **임시 조치**: 없음
- **목표 구현**: 각 쿼리에서 실제 사용하는 컬럼만 `.select("col1, col2, ...")`로 명시
- **관련 파일**: `src/app/actions/*.ts` (전체), `src/components/` (Server Component 포함)
- **예상 공수**: 3 MD
- **우선순위**: Low

---

## [IMP-063] `ZenUI.tsx` 7개 컴포넌트 단일 파일

- **발견 경위**: AUD-2026-0514-001 (NB Kai) — `src/components/ui/ZenUI.tsx` 분석
- **현재 상태**: ZenCard·ZenButton·ZenAurora·ZenInput·ZenTextarea·ZenBadge·ZenSelect 7개 독립 UI 컴포넌트가 단일 파일(204줄)에 정의됨
- **임시 조치**: 없음
- **목표 구현**: `src/components/ui/` 하위에 각 컴포넌트별 개별 파일로 분할. barrel export(`index.ts`)로 import 경로 유지
- **관련 파일**: `src/components/ui/ZenUI.tsx`
- **예상 공수**: 1 MD
- **우선순위**: Low

---

## [IMP-064] API Route Handler 스택 트레이스 프로덕션 노출

- **발견 경위**: Ring (Qwen3.6) — `src/app/api/finance/export/route.ts` 전수 분석 중 L67, L90에서 `error.stack` 클라이언트 응답 포함 확인
- **현재 상태**: GET/POST handler panic 시 `error.stack` 전체가 HTTP 500 response body에 포함됨. 프로덕션 환경에서 내부 코드 구조, 파일 경로, 라이브러리 버전 등 민감 정보 노출
- **임시 조치**: 없음
- **목표 구현**: ① 프로덕션(`NODE_ENV=production`)에서는 `error.stack` 제거, 범용 메시지만 반환 ② 개발 환경에서만 스택 트레이스 포함 ③ `src/lib/errors.ts` 공통 에러 응답 헬퍼 도입
- **관련 파일**: `src/app/api/finance/export/route.ts`
- **예상 공수**: 0.2 MD
- **우선순위**: **High** (보안 정보 노출)

---

## [IMP-065] Excel Export POST 엔드포인트 인증 미적용

- **발견 경위**: Ring (Qwen3.6) — `src/app/api/finance/export/route.ts` POST handler 분석 (L71~L92)
- **현재 상태**: `POST /api/finance/export`가 인증 체크 없이 임의의 JSON 데이터를 받아 Excel 파일 생성. 인증 검증이 GET에만 존재, POST에는 전무
- **임시 조치**: 없음
- **목표 구현**: ① POST handler에도 GET과 동일한 인증·프로필 검증 로직 추가 ② 페이로드 크기 제한 ③ Rate Limiting 적용 (IMP-046 연계)
- **관련 파일**: `src/app/api/finance/export/route.ts`
- **예상 공수**: 0.3 MD
- **우선순위**: **High** (인증 우회·데이터 위조 가능)

---

## [IMP-066] HTTP Security Headers 미설정

- **발견 경위**: Ring (Qwen3.6) — `next.config.ts` 전수 분석, 보안 헤더 설정 전무 확인
- **현재 상태**: CSP, X-Frame-Options, X-Content-Type-Options, Strict-Transport-Security, Referrer-Policy 등 OWASP 권장 보안 헤더 미적용
- **임시 조치**: 없음
- **목표 구현**: ① `next.config.ts`에 `headers()` 함수 추가 ② 필수 보안 헤더 적용 (CSP, X-Frame, HSTS 등) ③ Supabase, Sentry 등 외부 도메인 CSP 예외 추가
- **관련 파일**: `next.config.ts`, `src/middleware.ts`
- **예상 공수**: 0.5 MD
- **우선순위**: **High** (OWASP 보안 헤더 미적용)

---

## [IMP-067] Server Action 입력 유효성 검증 부재 (Zod 등)

- **발견 경위**: Ring (Qwen3.6) — `src/app/actions/` 전수 분석, 6개 mutation 액션이 `payload: any` 파라미터 수신, 런타임 검증 전무
- **현재 상태**: `createVoc()`, `upsertTransportCost()`, `upsertPort()`, `upsertCommonCode()`, `updateSystemParam()`, `upsertVesselSchedule()` — 타입 안전성 없이 임의 객체 직접 DB 쿼리 사용
- **임시 조치**: 없음
- **목표 구현**: ① `zod` 도입 — 각 mutation 액션에 스키마 정의 ② `payload` 파싱 → 검증 실패 시 400 에러 반환 ③ `src/lib/validation/` 하위에 공통 스키마 정의
- **관련 파일**: `src/app/actions/voc.ts`, `finance.ts`, `master.ts`, `schedules.ts`
- **예상 공수**: 1.5 MD
- **우선순위**: **High** (데이터 무결성 위험)

---

## [IMP-068] Signup 프로필 생성 Race Condition

- **발견 경위**: Ring (Qwen3.6) — `src/app/[locale]/(auth)/login/actions.ts` signup 함수 분석 (L105)
- **현재 상태**: 회원가입 시 문서 업로드 플로우에서 `setTimeout(500)`으로 Supabase auth 트리거가 `zen_profiles` 생성을 기다림. 500ms는 환경에 따라 부족할 수 있으며, race condition으로 프로필 미생성 시 문서 업로드 silently 실패
- **임시 조치**: 없음
- **목표 구현**: ① `setTimeout` 제거 → `zen_profiles` 생성 확인 시까지 polling (최대 5초, 200ms 간격) ② 또는 Supabase Edge Function으로 auth 트리거 → 문서 업로드 직렬화 ③ 실패 시 명시적 에러 반환
- **관련 파일**: `src/app/[locale]/(auth)/login/actions.ts`
- **예상 공수**: 0.5 MD
- **우선순위**: **Medium** (간헐적 문서 업로드 실패)

---

## [IMP-069] 통관 연계 — IBC 어댑터 구현

- **발견 경위**: Aiden — An_08(통관연계 분석 보고서 v1.1) · An_09(통관연계 분석 검토보고서) 완료 후 IBC API 연동 어댑터 미구현 확인 (2026-05-21)
- **현재 상태**: `src/lib/customs/` 내 `ICustomsAdapter` 인터페이스 + `ManualAdapter`(Mock 수준)만 존재. IBC(국제 통관 대행사) 실제 연동 어댑터 없음 — 현재 관리자 수동 신고번호 입력으로 운영
- **임시 조치**: ManualAdapter로 수동 `declaration_no` 입력 후 APPROVED 처리
- **근본 문제**: An_08/An_09 분석으로 IBC API 3개 시스템(중국 포워더 shxk·IBC Air AMS·IBC eTrack) 전체 명세 확보됐으나 실제 어댑터 미구현. 어댑터 패턴(`ICustomsAdapter`)이 설계되어 있어 구조적 착수 준비는 완료됨
- **목표 구현**:
  - `src/lib/customs/ibc-adapter.ts` 신규 구현 (`ICustomsAdapter` 인터페이스 구현)
  - 중국 포워더(shxk) API 연동: `CreateOrder` + `SubmitForecast` 2단계 주문 프로세스
  - IBC Air AMS Manifest 제출: Fullman CSV 42개 필드 생성 + 비동기 이메일 결과 처리
  - IBC eTrack Polling: 3계층 이벤트 배열(`events[]` / `aams_events[]` / `vendor_events[]`) + Disposition Codes 84개 매핑
  - IBC Authority Token 인증 모듈: HEAD + Base64 + 토큰 캐싱 + 만료 시 재발급
  - `src/lib/customs/adapter-factory.ts` 동적 어댑터 로딩
  - Admin UI 어댑터 선택 드롭다운 (IBC / Manual)
- **관련 파일**: `src/lib/customs/ibc-adapter.ts` (신규), `src/lib/customs/adapter-factory.ts` (신규), `src/lib/customs/types.ts`, `src/lib/customs/manual-adapter.ts`, `docs/02_Analysis/An_08_통관연계_분석_보고서.md`, `docs/02_Analysis/An_09_통관연계_분석_검토보고서.md`, `docs/02_Analysis/R_01_통관연계_Aiden_검토요청.md`
- **착수 조건**: ① IBC Sandbox API 계정 확보 (R_01 §1-4) ② `shxk.rtb56.com` 시스템 정체 IBC 확인 (R_01 §1-1)
- **예상 공수**: 5~8 MD
- **우선순위**: **High**

---

## [IMP-070] 다중 경로 정산 연계

- **발견 경위**: Aiden — Phase 3.3 경로 선택 구현 완료 후 정산 연계 누락 확인 (2026-05-23)
- **현재 상태**: `zen_route_options`(segments JSONB) 테이블은 구현됐으나 `zen_order_costs`가 `route_option_id`를 참조하지 않고 단일 운임만 계산. 단일 carrier / 경로별 다른 carrier 케이스 모두 미지원
- **임시 조치**: 기존 단일 운임 계산 방식으로 운영
- **근본 문제**: 초기 요구사항(REQUIREMENTS.md 3.4 지능형 라우팅)에 다중 경로 배정 및 정산이 명시되었으나, Phase 3.3 경로 선택 구현 후 정산 연계가 누락된 채 완료 처리됨
- **목표 구현**: `zen_order_costs`에 `route_option_id` FK 연계 및 구간별(segment) 비용 분해 계산 구현. 단일 carrier(합산 1건) / 경로별 다른 carrier(구간별 분리) 모두 자동 판별·지원
- **관련 파일**: `supabase/migrations/` (신규 마이그레이션), `src/lib/finance/settlement/settlement.ts`, `src/lib/finance/settlement/cost-aggregator.ts`, `supabase/migrations/20260422020000_zen_finance_core.sql`, `supabase/migrations/20260424200000_zen_routing_sprint_a.sql`
- **예상 공수**: 2~3 MD
- **우선순위**: **High**
- **상태**: ✅ 완료 (2026-05-23)
- **연계 Task**: TASK-065 ✅

---

## [IMP-071] 세션 Idle Timeout 미구현

- **발견 경위**: An-10 갭 분析 재분류 — Aiden 실 누락 확인 (2026-05-23)
- **현재 상태**: proxy.ts에 idle timeout 로직 없음. Supabase JWT 기본 만료(1시간)만 존재
- **근본 문제**: 일정 시간 미활동 시 자동 로그아웃 미작동 — 보안 요구사항 미달
- **목표 구현**: proxy.ts에 마지막 활동 시각 추적(쿠키 `zen_last_activity`) + 30분 미활동 시 자동 로그아웃 redirect (`/login?reason=timeout`)
- **관련 파일**: `src/middleware.ts`, `src/lib/proxy.ts`
- **예상 공수**: 0.5일
- **우선순위**: High (P0 보안)

---

## [IMP-072] SUSPENDED 계정 처리 미구현

- **발견 경위**: An-10 갭 분析 재분류 — Aiden 실 누락 확인 (2026-05-23)
- **현재 상태**: proxy.ts에서 PENDING만 처리. SUSPENDED 상태 차단 로직 없음
- **근본 문제**: 정지된 계정이 서비스에 정상 접근 가능 — 보안 허점
- **목표 구현**: proxy.ts에서 SUSPENDED 감지 → `/ko/suspended` redirect. `src/app/[locale]/(auth)/suspended/page.tsx` 신규 생성
- **관련 파일**: `src/lib/proxy.ts`, `src/app/[locale]/(auth)/suspended/page.tsx` (신규)
- **예상 공수**: 0.5일
- **우선순위**: High (P0 보안)

---

## [IMP-078-DEFERRED] 개인정보 활용동의 — 의도적 유예 (2026-05-23 Aiden 재분류)

- **발견 경위**: An-10 갭 분析 v2.2 → Aiden 재분류 (2026-05-23) — 실 누락 항목 → **2026-05-23 Aiden 갭 재분류 시 의도적 유예로 이동 (상용 오픈 후 별도 Sprint)**
- **현재 상태**: `register/page.tsx`에 약관동의 UI 없음
- **근본 문제**: 개인정보보호법 제15조 — 수집 동의 없이 개인정보 처리 불가 (CRITICAL 법적 리스크)
- **목표 구현**: 회원가입 플로우(TYPE/ORG/INFO/DOCS/COMPLETE) 중 DOCS 단계에 약관동의 step 추가. `zen_users.terms_agreed_at TIMESTAMPTZ` 컬럼 마이그레이션. 동의 미체크 시 가입 차단.
- **관련 파일**: `src/app/[locale]/(auth)/register/page.tsx`, `supabase/migrations/` (신규)
- **예상 공수**: 1일
- **우선순위**: Critical (법률)

---

## [IMP-079-DEFERRED] SMS 인증 — 의도적 유예 (2026-05-23 Aiden 재분류)

- **발견 경위**: An-10 갭 분析 v2.2 → Aiden 재분류 (2026-05-23) — 실 누락 항목 → **2026-05-23 Aiden 갭 재분류 시 의도적 유예로 이동 (상용 오픈 후 별도 Sprint)**
- **현재 상태**: `register/page.tsx` INFO 단계에 전화번호 입력 필드·인증번호 확인 없음
- **근본 문제**: 본인확인 없이 회원가입 가능 — 허위 회원 등록 리스크
- **목표 구현**: CoolSMS(coolsms.io) API 연동 — 전화번호 입력 → OTP 6자리 발송 → 확인 플로우. Server Action `sendSmsOtp()` + `verifySmsOtp()` 구현. `zen_sms_verifications` 테이블(phone, otp_hash, expires_at, verified) 신규.
- **관련 파일**: `src/app/actions/auth.ts`, `src/app/[locale]/(auth)/register/page.tsx`, `supabase/migrations/` (신규)
- **예상 공수**: 2일
- **우선순위**: High

---

## [IMP-073] 입고 처리 전용 화면 SCR-040 미구현

- **발견 경위**: An-10 갭 分析 재분류 — Aiden 실 누락 확인 (2026-05-23)
- **현재 상태**: `/inventory` 경로로 재고 조회만 가능. 입고 수령→검수→확정 전용 워크플로우 페이지 없음
- **근본 문제**: 창고 입고 업무 처리 불가
- **목표 구현**: `src/app/[locale]/(dashboard)/warehouse/inbound/page.tsx` 신규 개발. 바코드 스캔 → 화물 조회 → 검수 메모 → 입고 확정
- **관련 파일**: `src/app/[locale]/(dashboard)/warehouse/inbound/page.tsx` (신규), `src/app/actions/warehouse.ts`
- **예상 공수**: 2일
- **우선순위**: High (P1)

---

## [IMP-074] 출고·운송장 출력 화면 SCR-041 미구현

- **발견 경위**: An-10 갭 分析 재분류 — Aiden 실 누락 확인 (2026-05-23)
- **현재 상태**: 출고 지시·운송장 PDF 출력 전용 페이지 없음
- **근본 문제**: 창고 출고 업무 처리 불가. 운송장 없이 화물 발송 불가.
- **목표 구현**: `src/app/[locale]/(dashboard)/warehouse/outbound/page.tsx` 신규 개발. 출고 지시 → 바코드 스캔 → 운송장 PDF → 출고 확정
- **관련 파일**: `src/app/[locale]/(dashboard)/warehouse/outbound/page.tsx` (신규), `src/app/actions/warehouse.ts`
- **예상 공수**: 2.5일
- **우선순위**: High (P1)

---

## [IMP-075] 오더 패킹 화면 SCR-031 미구현

- **발견 경위**: An-10 갭 分析 재분류 — Aiden 실 누락 확인 (2026-05-23)
- **현재 상태**: 마스터 오더 Packing List 출력 전용 페이지 없음
- **목표 구현**: `src/app/[locale]/(dashboard)/master-orders/[id]/packing/page.tsx` 신규 개발. House 오더 품목·수량·CBM + Packing List 인쇄 레이아웃
- **관련 파일**: `src/app/[locale]/(dashboard)/master-orders/[id]/packing/page.tsx` (신규)
- **예상 공수**: 1일
- **우선순위**: Medium (P2)

---

## [IMP-076] 특수화물 기재 미구현

- **발견 경위**: An-10 갭 分析 재분류 — Aiden 실 누락 확인 (2026-05-23)
- **현재 상태**: OrderRegistrationForm Zod 스키마에 특수화물 타입 필드 없음. zen_orders.cargo_details가 generic JSON
- **목표 구현**: zen_orders에 `special_cargo_type TEXT CHECK IN ('NONE','DANGEROUS','FROZEN','VALUABLE','USED')` 컬럼 추가. OrderRegistrationForm에 특수화물 라디오 그룹 UI 추가.
- **관련 파일**: `src/app/[locale]/(dashboard)/orders/new/OrderRegistrationForm.tsx`, `supabase/migrations/` (신규)
- **예상 공수**: 1일
- **우선순위**: Medium (P2)

---

## [IMP-077] 회원 관리 전용 화면 SCR-091 미구현

- **발견 경위**: An-10 갭 分析 재분류 — Aiden 실 누락 확인 (2026-05-23)
- **현재 상태**: /admin/organizations는 조직 승인 전용. 회원 등급·이용 제한 관리 UI 없음
- **목표 구현**: `src/app/[locale]/(dashboard)/admin/members/page.tsx` 신규 개발. 전체 회원 목록 + 등급 변경 + SUSPEND/UNSUSPEND 조작 UI
- **관련 파일**: `src/app/[locale]/(dashboard)/admin/members/page.tsx` (신규), `src/app/actions/member.ts`
- **예상 공수**: 1.5일
- **우선순위**: Medium (P2)

---

## [IMP-090] create_order_atomic RPC cargo_details 미처리 — 임시 DEFAULT 제거 필요

- **발견 경위**: UAT-02-01 DEF-022 수정 과정에서 발견 (2026-05-29, Aiden 검토)
- **현재 상태**: DEF-022 ⑤ 수정으로 `zen_orders.cargo_details` 컬럼에 `DEFAULT '{}'::jsonb` 설정(마이그레이션 `20260529122000`). `create_order_atomic` RPC가 `cargo_details`를 INSERT에 포함하지 않아 NOT NULL 위반을 회피하는 임시 조치임.
- **임시 조치**: `cargo_details DEFAULT '{}'::jsonb` (커밋 `e63832e`)
- **목표 구현**: `create_order_atomic` RPC를 수정하여 폼에서 입력된 화물 명세(품목·수량·CBM 등)를 `cargo_details` 컬럼에 올바르게 INSERT하도록 처리. 임시 DEFAULT 제거.
  - 대상 함수: `create_order_atomic` (마이그레이션 `20260523120500`)
  - `cargo_details` 파라미터 추가 + INSERT 반영
  - `OrderRegistrationForm.tsx` 폼 데이터 → RPC 파라미터 매핑 확인
- **⚠️ TASK-100 연계**: TASK-100에서 `getRouteOptions`를 `zen_order_packages` 기반으로 전환하면 `cargo_details` DEFAULT 의존성이 해소됨. TASK-100 완료 후 DEFAULT 제거 마이그레이션 포함하여 IMP-090 완료 처리.
- **관련 파일**: 
  - `supabase/migrations/20260523120500_*.sql` (create_order_atomic RPC)
  - `supabase/migrations/20260529122000_fix_cargo_details_not_null.sql` (임시 DEFAULT — 제거 대상)
  - `src/components/orders/OrderRegistrationForm.tsx`
- **예상 공수**: 0.5일
- **우선순위**: Medium (P2)

---

## [IMP-091] 운송사 Carrier Portal — 배차 수락/거부 및 상태 직접 업데이트

- **발견 경위**: DEF-030 분석 및 플랫폼 업무 흐름 설계 검토 (2026-05-29, Aiden)
- **현재 상태**: 운송사(CARRIER role)가 시스템 내 직접 액션 없음. ADMIN이 운송사를 대행하여 SCHEDULED 전이 수행. IN_TRANSIT·DELIVERED 상태 변경도 ADMIN 전속.
- **목표 구현**:
  - 운송사 전용 포털(Carrier Dashboard): 배차 요청 수신 → 수락/거부
  - 운송사가 직접 IN_TRANSIT·DELIVERED 상태 업데이트 가능
  - 수락 시 REGISTERED→SCHEDULED 자동 전이 (또는 ADMIN 최종 확인)
  - 거부 시 ADMIN에게 알림 → 대체 운송사 선정 플로우
- **관련 파일**:
  - `src/lib/logistics/status-machine.ts` (CARRIER 역할 전이 권한 확장)
  - `src/app/actions/operations/orders.ts` (배차 수락/거부 Server Action 신규)
  - `src/app/[locale]/(dashboard)/carrier/` (Carrier 전용 페이지 신규)
- **예상 공수**: 3일
- **우선순위**: Low (Phase M 대상)

---

## [IMP-094] 요율 관리 워크플로우 고도화 — 방안2 (화주·운송사·플랫폼 공동 참여)

- **발견 경위**: DEF-038 분석 및 요율 관리 UI 방안 검토 (2026-06-01, Noah). TISA 3-tier 구조 전환 완료에 따른 워크플로우 확장 검토.
- **현재 상태**: 요금 등록은 ADMIN/MANAGER 전용 (방안1). 운송사(CARRIER)는 요율을 직접 등록할 수 없고, 화주(SHIPPER)는 시스템이 자동 매칭한 기준 운임만 확인 가능.
- **목표 구현**:

  **① 운송사 자체 요율 등록**
  ├ CARRIER가 `/carrier/rates` 페이지에서 자사 요율 등록 (carrier_cost + margin)
  ├ ADMIN이 등록된 요율 검토 후 승인/반려
  ├ 승인된 요율만 Rate Match Engine에서 활성화
  └ 반려 시 수정 요청 사유와 함께 CARRIER에게 통보

  **② 화주 요율 비교·선택**
  ├ SHIPPER가 다수 운송사 요율 비교 후 선택 (현재 자동 매칭 → 수동 선택 병행)
  ├ 선택된 요율은 Order TISA Snapshot에 Override 사유 기록
  └ 장기 계약 건은 별도 협의 요율 등록 가능

  **③ 플랫폼 거버넌스**
  ├ ADMIN이 운송사별 요율 상한/하한 설정 가능 (rate floor/cap)
  ├ 플랫폼 수수료(platform_fee_rate)는 ADMIN 전용 설정 — 운송사 수정 불가
  └ 요율 변경 이력 전수 감사 추적

- **관련 파일**:
  - `src/app/[locale]/(dashboard)/carrier/rates/page.tsx` (신규 — Carrier 요율 등록 UI)
  - `src/app/[locale]/(dashboard)/admin/rates-approval/page.tsx` (신규 — ADMIN 승인 UI)
  - `src/app/actions/admin/rates.ts` (승인/반려 Server Action 확장)
  - `src/app/actions/operations/tisa.ts` (화주 요율 선택 로직)
  - `src/lib/repositories/admin.repository.ts` (방안1 선행 수정 완료 후 확장)
  - `supabase/migrations/` (zen_rate_cards status 컬럼 — PENDING/APPROVED/REJECTED)

- **선후행 관계**:
  ├ 선행: **방안1** (DEF-038) — AdminRepository TISA 3-tier 정합성 확보 필수
  ├ 선행: **DEF-039** — CARRIER RLS SELECT 허용 (운송사가 자사 요율 조회 가능해야 함)
  └ 통합: **IMP-091** (Carrier Portal) — 운송사 대시보드와 요율 관리 UI 통합 설계

- **예상 공수**: 3~5 MD (방안1 선행 완료 기준)
- **우선순위**: Medium

---

## [IMP-095] Rate Card 노선별(출발지/도착지) 매칭 누락 ✅ 완료 (2026-06-03, TASK-109)

- **발견 경위**: 2026-06-03, `/admin/rates` "Admin Area Error" 디버깅 과정에서 발견 (Noah).  
  Edward Kwon UAT 중 carrier@zenith.kr 접속 오류 신고 → 원인 분석 중 구조적 결함 확인.
- **현재 상태**:
  - `fn_get_best_matching_rate()` DB 함수가 `p_origin_port`, `p_dest_port`를 **파라미터로 받지만 WHERE절에서 미사용**
  - `TISARateMatcher.matchRateCard()` (application 레벨)도 **carrier_id + transport_mode**로만 조회
  - `AdminRepository.findRateCards()`도 port 필터 없음
  - `zen_rate_cards` 테이블에 `origin_port_id` / `dest_port_id` 컬럼 부재 (레거시 `origin_code`, `dest_code`는 `20260428235219_remote_schema.sql`에서 제거됨)
- **영향**:
  - 동일 운송사 + 동일 운송모드인 모든 노선이 **동일한 Rate Card**로 매칭됨  
    (예: ZENITH_AIR의 ICN→LAX, ICN→SFO가 같은 요율 적용)
  - 노선별 차등 요율 설정 불가 — 실제 물류 시장에서 일반적인 요구사항 미충족
- **임시 조치 (2026-06-03)**:
  - `/admin/rates` 페이지 `page.tsx` props 불일치 수정 (TISA 3-tier `carrierCost`/`marginRate`/`platformFeeRate` 미전달 → **TypeError: undefined.toFixed**)
  - TypeScript 컴파일 에러 2건 해결 (`statusFilter` 제거, `null`→`undefined`)
  - **229/229 회귀 테스트 재확인 필요**
- **목표 구현**:
  1. `zen_rate_cards`에 `origin_port_id UUID FK → zen_ports(id)`, `dest_port_id UUID FK → zen_ports(id)` 컬럼 추가
  2. 기존 데이터 마이그레이션 (port code 기준 매핑)
  3. `fn_get_best_matching_rate` WHERE절에 `origin_port_id`, `dest_port_id` 조건 추가
  4. `TISARateMatcher.matchRateCard()` 파라미터 및 쿼리 확장
  5. `AdminRepository.findRateCards()` 필터 확장
  6. `/admin/rate-cards` 폼에 출발지/도착지 선택 필드 추가
- **관련 파일**:
  - `supabase/migrations/` (신규 — `zen_rate_cards` port 컬럼 추가)
  - `src/app/actions/admin/rates.ts` (`getRateCards` port 필터)
  - `src/app/actions/admin/rate-cards.ts` (`createRateCard` port 필드)
  - `src/lib/repositories/admin.repository.ts` (`findRateCards` port 조건)
  - `src/lib/logistics/composite-pricing.ts` (`TISARateMatcher.matchRateCard` port 조건)
  - `src/app/[locale]/(dashboard)/admin/rate-cards/RateCardsTab.tsx` (UI에 port 필드)
- **선후행 관계**:
  ├ 선행: DEF-038 (TISA 3-tier 정합성) — ✅ 완료
  └ 통합: **IMP-094** (방안2) — 노선별 요율이 전제되어야 워크플로우 설계 완성
- **예상 공수**: 2~3 MD (마이그레이션 + 함수 수정 + UI)
- **우선순위**: **High** — UAT 블로커 (노선별 요율 설정 불가, 동일 운송사 모든 노선 동일 요율)

---

## [IMP-096] 요율 관리 페이지 통합 정리 (3단계 — Surcharges 이전·rate-cards 제거·transport-costs 경고)

- **발견 경위**: 2026-06-03 UAT 진행 중 Admin 요율 관련 페이지 3개 혼재 확인 (Aiden). `/admin/rates` 와 `/admin/rate-cards` 가 동일 테이블(`zen_rate_cards`) 중복 관리, `/admin/transport-costs` 가 TISA 엔진과 완전 단절됨을 발견.
- **현재 상태**:
  - `/admin/rate-cards` RateCardsTab: `zen_rate_cards` 중복 관리 (포트 매칭 필드 없음)
  - `/admin/rate-cards` **SurchargesTab**: `zen_surcharges` 의 유일한 관리 UI — TISA 엔진(`composite-pricing.ts`)이 실제 참조하는 테이블
  - `/admin/transport-costs`: `zen_transport_costs` 관리 — TISA 엔진 미참조 (레거시 단절)
- **목표 구현**:

  **1단계 — `/admin/rates` Surcharges 탭 추가**
  ├ `SurchargesTab` (`zen_surcharges` CRUD)을 `/admin/rates` 페이지로 통합
  └ TISA 엔진 연결 보존

  **2단계 — `/admin/rate-cards` 제거**
  ├ `page.tsx` → `/admin/rates` redirect 전환
  ├ NaviSidebar "요율 카드 관리" 메뉴 항목 제거
  ├ `tests/e2e/e2e-18` URL 수정 (`/rate-cards` → `/rates`)
  └ UAT-10-01 시나리오 URL 수정

  **3단계 — `/admin/transport-costs` 경고 배너**
  ├ `transport-cost-client.tsx` 상단: "이 데이터는 실제 운임 계산(TISA)에 반영되지 않습니다" 경고
  └ UAT-09-11 시나리오 비고: "TISA 미연결 — 참고용 데이터" 추가

- **관련 파일**:
  - `src/app/[locale]/(dashboard)/admin/rates/page.tsx` (탭 구조 추가)
  - `src/app/[locale]/(dashboard)/admin/rate-cards/page.tsx` (redirect 전환)
  - `src/components/layout/NaviSidebar.tsx` (메뉴 항목 제거)
  - `src/app/[locale]/(dashboard)/admin/transport-costs/transport-cost-client.tsx` (경고 배너)
  - `tests/e2e/e2e-18-packing-pricing-ratecards.spec.ts` (URL 수정 2곳)
  - `docs/91_FinalTest/UAT/UAT_10_지능형라우팅_운임.md` (URL 수정)
  - `docs/91_FinalTest/UAT/UAT_09_어드민_운영.md` (비고 추가)
- **선후행 관계**:
  ├ 선행: TASK-106 ✅ (AdminRepository TISA 3-tier 정합)
  ├ 선행: TASK-109 ✅ (IMP-095 포트 기반 매칭 — `/admin/rates` 포트 필드 완비)
  └ 후행: IMP-094 (요율 워크플로우 고도화 — 단일 진실 공급원 확립 후 설계 가능)
- **예상 공수**: 1~1.5 MD
- **우선순위**: **High** — UAT 중 운영자 혼선 유발, IMP-094 설계 전제조건

---

## IMP-107 | TISA 요율 스냅샷 강화 — WM 적용 구간 + pricing basis 저장

- **발견 경위**: TASK-122 IMP-106 완료 후 간이 테스트 중, Aiden 검토에서 스냅샷 이력 추적 부족 발견 (2026-06-08)
- **현재 상태**: `zen_order_rate_snapshots`에 `applied_unit_price`·`carrier_cost_amount`·`platform_fee_amount`만 저장. WM 방식에서 어떤 weight slab/cbm slab이 매칭됐는지, 실제 weight/cbm 값, 최종 청구 기준(WEIGHT/CBM/MIN_CHARGE/MAX_CHARGE)이 미저장.
- **임시 조치**: 없음 (이력 추적 기능 부재 상태 유지 중)
- **목표 구현**:

  **`zen_order_rate_snapshots` 컬럼 추가 (DB 마이그레이션)**
  ```sql
  applied_weight_slab_min   NUMERIC,  -- 매칭된 weight slab의 weight_min
  applied_weight_unit_price NUMERIC,  -- 해당 slab의 unit_price (kg당)
  applied_cbm_slab_min      NUMERIC,  -- 매칭된 cbm slab의 cbm_min
  applied_cbm_price         NUMERIC,  -- 해당 slab의 cbm_price (㎥당)
  applied_weight_cost       NUMERIC,  -- weight × unit_price 계산 금액
  applied_cbm_cost          NUMERIC,  -- cbm × cbm_price 계산 금액
  applied_pricing_basis     TEXT,     -- 'WEIGHT' | 'CBM' | 'MIN_CHARGE' | 'MAX_CHARGE'
  tiers_snapshot            JSONB     -- 적용 시점 tiers 전체 객체 (요율 변경 후 재현용)
  ```

  **`tr_capture_order_rate_snapshot` 트리거 및 `calculate_order_costs` 함수 업데이트**
  - 스냅샷 저장 시 위 컬럼에 매칭 결과 기록
  - WM 방식: weight_cost vs cbm_cost vs min_charge vs max_charge 비교 후 basis 결정

  **`applied_pricing_basis` 판정 로직**
  ```
  WEIGHT     — weight_cost ≥ cbm_cost AND weight_cost ≥ min_charge
  CBM        — cbm_cost > weight_cost AND cbm_cost ≥ min_charge
  MIN_CHARGE — max(weight_cost, cbm_cost) < min_charge (하한선 발동)
  MAX_CHARGE — max(weight_cost, cbm_cost) > max_charge (상한선 발동, IMP-108 선행 후)
  ```

- **관련 파일**:
  - `supabase/migrations/` (신규 마이그레이션)
  - `src/app/actions/operations/tisa.ts`
  - `src/app/actions/admin/rates.ts`
- **선후행 관계**:
  ├ 선행: IMP-108 (max_charge 필드 추가 — MAX_CHARGE basis 판정 전제)
  └ 독립: IMP-106 ✅ 완료
- **예상 공수**: 0.5~1 MD
- **우선순위**: **Medium** — 기능 영향 없음, 이력 추적·분쟁 대응 강화

---

## IMP-108 | 요율 Slab max_charge 상한선 필드 + platform_fee_amount 재정의

- **발견 경위**: TASK-122 IMP-106 Carrier Cost 제거 후 간이 테스트 검토 중, platform_fee_amount 계산 단절 및 max_charge 부재 발견 (2026-06-08)
- **현재 상태**:
  1. `platform_fee_amount` 계산 공식: `carrier_cost * platform_fee_rate / 100` → IMP-106으로 신규 Rate Card에 `carrier_cost=NULL` 저장 시 `platform_fee_amount=NULL` 발생
  2. Slab 구조에 `min_charge`(하한선)만 있고 `max_charge`(상한선) 미존재 — 계약상 운임 상한 설정 불가
- **임시 조치**: 없음 (platform_fee_amount=NULL 상태 유지 중)
- **목표 구현**:

  **1단계 — Slab 구조에 max_charge 추가**
  ```typescript
  export interface WeightSlab {
    weight_min: number;
    unit_price: number;
    min_charge: number;   // 하한선 (필수)
    max_charge?: number;  // 상한선 (선택)
  }
  export interface CbmSlab {
    cbm_min: number;
    cbm_price: number;
    min_charge: number;
    max_charge?: number;
  }
  ```
  - `RateTierEditor.tsx` UI에 max_charge 선택 입력 필드 추가
  - DB 마이그레이션: `tiers` JSONB 스키마 변경 (기존 데이터 하위 호환)

  **2단계 — platform_fee_amount 계산 재정의**
  ```sql
  -- 현재 (carrier_cost 기반, IMP-106 이후 NULL 반환)
  CASE WHEN rc.carrier_cost IS NOT NULL THEN rc.carrier_cost * rc.platform_fee_rate / 100.0 END

  -- 개선 (slab unit_price 기반)
  CASE WHEN rc.platform_fee_rate IS NOT NULL
    THEN ROUND(
      (rc.tiers->'weight_slabs'->0->>'unit_price')::DECIMAL * rc.platform_fee_rate / 100.0
    , 2)
  END
  ```
  - `fn_get_best_matching_rate` 모든 overload 업데이트
  - `calculate_order_costs` 반영

  **3단계 — WM 계산 로직에 max_charge cap 적용**
  ```
  total = CLAMP(max(weight_cost, cbm_cost), min=min_charge, max=max_charge)
  ```

- **관련 파일**:
  - `src/components/admin/RateTierEditor.tsx`
  - `supabase/migrations/` (fn 업데이트 + tiers 스키마)
  - `src/lib/logistics/rate-engine.ts`
  - `src/lib/finance/settlement/slab-rate-calculator.ts`
  - `src/app/actions/operations/tisa.ts`
- **선후행 관계**:
  ├ 선행: IMP-106 ✅ (Slab 구조 개편 완료)
  └ 후행: IMP-107 (max_charge basis 판정 전제)
- **예상 공수**: 1~1.5 MD
- **우선순위**: **High** — platform_fee_amount=NULL로 신규 Rate Card 수수료 계산 단절

---

## [IMP-109] Rate Card 버전 관리 — Pri/Snd + version_no 도입

- **발견 경위**: DEF-054 분석 중 식별 — `updateRateCard` in-place UPDATE로 Order 요금 소급 변동 위험
- **현재 상태**:
  - Order snapshot은 `rate_card_id`(Snd UUID)로 참조하나, `updateRateCard`가 기존 row를 덮어씀
  - `version_no`는 snapshot에 컬럼만 존재하고 항상 1로 하드코딩
  - 개정 이력 추적 수단 없음 (supersede 전환 시 CREATE TIME만으로 추적)
- **목표 구현**:
  1. `zen_rate_cards`에 `pri_id UUID NOT NULL DEFAULT gen_random_uuid()`, `superseded_at TIMESTAMPTZ`, `version_no INT` 컬럼 추가
  2. `createRateCard`: `pri_id` 신규 생성, `version_no=1`
  3. `updateRateCard`: in-place UPDATE → supersede + INSERT 전환 (`pri_id` 유지, `version_no+1`)
  4. `supersede`: 기존 row `is_active=false`, `superseded_at=now()`, 새 row `is_active=true`
  5. `pri_id` + `version_no`로 전체 개정 이력 조회 가능
- **관련 파일**:
  - `src/lib/repositories/admin.repository.ts`
  - `src/app/actions/admin/rates.ts`
  - `src/app/actions/operations/tisa.ts` (version_no 하드코딩 제거)
  - `supabase/migrations/` (DDL 컬럼 추가)
- **선후행 관계**: DEF-054 A안 선행 완료 필요 (TASK-127)
- **예상 공수**: 1~2 MD
- **우선순위**: Medium (post-Go-Live)

---

## [IMP-123] 브랜치 교차 오염 방지 — R-17 착수 절차 강화 + pre-commit hook

- **발견 경위**: Issue #31 (B_Kai 보고) — TASK-151 커밋이 Riley 브랜치(`feature/ups-spr07-riley-e2e-uat-spec`)에 오염된 사건에서 도출. Edward 확인 2026-06-18.
- **현재 상태**:
  - 모든 Agent가 동일 Local Workspace(`~/WorkSpace/ZENITH_LMS_001`) 공유
  - 착수 전 `git checkout feature/[본인 브랜치]` 단계가 R-17 절차에 명시되지 않음
  - 타 Agent 브랜치 checkout 상태에서 커밋 시 cross-branch 오염 발생 가능
- **임시 조치**: TASK-156 발령 (B_Kai 브랜치 오염 복구), GOV_COMMON.md R-17 §0 신설
- **구현 완료** (2026-06-18, Aiden):
  1. **GOV_COMMON.md R-17 §0 신설** — 착수 절차 최상위에 Git 동기화 5단계 추가:
     `fetch → checkout develop → pull → checkout 본인 브랜치 → rebase`
  2. **pre-commit hook Agent Tag ↔ 브랜치 검증** — `.git/hooks/pre-commit` 에 추가:
     - `[B_Kai]` 커밋은 `bkai` 브랜치에서만 허용
     - `[D_Kai]` 커밋은 `dkai` 브랜치에서만 허용
     - `[Riley]/[Gemini]` 커밋은 `riley` 브랜치에서만 허용
     - `[Claude]/[Aiden]` 커밋은 전체 브랜치 허용 (거버넌스 작업)
- **git worktree 방안 기각**: Agent가 자신의 worktree 경로를 자동 판별하는 메커니즘 부재. 관리 부담 과도. Edward 승인.
- **관련 파일**: `GOV_COMMON.md` (R-17 §0), `.git/hooks/pre-commit`, `GOV_COMMON.md` (v2.2 개정 이력)
- **관련 이슈**: GitHub Issue #31
- **예상 공수**: ✅ 완료 (0.5 MD)
- **우선순위**: High → **완료**

---

## [IMP-124] 에이전트 Task 작성 규정 표준화 — Task·Task 상세 파일 작성 지침 문서화

- **발견 경위**: TASK-159 (B_Kai, 2026-06-19) — B_Kai가 task file을 자체 생성 시 [R-17 완료 보고 절차] 섹션을 누락하여 커밋 분리 기준 불명확 → 2차 반려. Aiden 직접 섹션 추가 후 해소.
- **현재 상태**:
  - 에이전트가 task file을 자체 생성할 때 참조할 표준 템플릿/규정이 없음
  - GOV_COMMON.md R-17에 완료 보고 절차는 있으나, **task file 자체 작성 방법·필수 섹션 구성**이 명시되지 않음
  - 에이전트가 [R-17 완료 보고 절차] 섹션을 누락하면 커밋 분리 기준을 알 수 없어 반복 위반 발생
- **임시 조치**: Aiden이 TASK-159 task file에 직접 [R-17 완료 보고 절차] 섹션 추가 (1회성)
- **목표 구현**:
  1. **Task 작성 규정 문서** 신규 작성 (`docs/00_GUIDE/104_TASK_FILE_SPEC.md` 또는 유사 경로)
     - Task file 필수 섹션 목록: [목표], [작업 범위], [DoD], [R-17 완료 보고 절차], [발견 이슈], [작업 결과], [Aiden 검토]
     - 문서 전용 Task / 코드 Task 유형별 [R-17 완료 보고 절차] 작성 기준
     - [R-17 완료 보고 절차] 내 커밋 단위 파일 명시 규칙 (코드 커밋 포함 금지 파일 목록)
  2. **Task 파일 템플릿** 제공 (`docs/00_GUIDE/TASK_TEMPLATE.md`)
  3. **GOV_COMMON.md R-17 보완**: 에이전트가 task file 자체 생성 시 위 규정 문서 참조 의무 명시
- **논의 필요 사항**:
  - 에이전트 task 자체 생성 허용 범위 재검토 (Aiden 발령 원칙 강화 vs 에이전트 자율성)
  - **[신규 2026-06-19] ✅ 완료 후 동일 Task/브랜치 추가 커밋 처리 규정 미비**: B_Kai가 TASK-159 ✅ 승인 후 동일 브랜치(`feature/wbs-bkai-p6p7-wbs`)에 `d05de26` 커밋 직접 추가 — R-17 미정의 케이스. 규정 추가 필요: "✅ 완료 후 동일 Task 범위 추가 작업은 신규 Task/Issue 필수". TASK-160/Issue #43으로 해당 건 처리 중.
- **관련 파일**: `GOV_COMMON.md` (R-17), `.agent/tasks/TASK-159_*.md`, `.agent/tasks/TASK-160_*.md`
- **예상 공수**: 0.5~1 MD
- **우선순위**: Medium (절차 개선 논의 시 처리)
- **상태**: ⬜ 미착수 — **추후 절차 개선 세션에서 논의 예정** (Edward, 2026-06-19)

---

## [IMP-132] Phase 7 UPS 스키마 설계 갭 — zen_orders 인코텀즈·제품코드 누락

- **발견 경위**: Phase 8 UPS 연동(shxk) 설계 중 Edward 지적 — 고객 주문 시 DDU/DDP 선택·요금 산정·정산 요건 확인 과정에서 발견 (2026-06-26)
- **현재 상태**: ✅ 수정 완료 — `zen_orders.ups_product_code` + `zen_orders.incoterms` 컬럼 추가 (커밋 `2f57b73`)
- **임시 조치**: 없음 (Phase 8 구현 착수 전 발견하여 즉시 수정)
- **목표 구현**: 완료 — migration `20260626100000_phase8_ups_order_incoterms.sql`
- **근본 원인**: Phase 7 TASK-138 설계 시 캐리어 제품 선택 및 인코텀즈를 오더 레코드에 영속화하는 구조 누락
- **재발 방지**: SAR `SAR_2026-06-26_001` + DB 스키마 체크리스트에 캐리어 연동 항목 추가
- **관련 파일**: `supabase/migrations/20260626100000_phase8_ups_order_incoterms.sql`, `src/types/supabase.ts`
- **관련 SAR**: `SAR_2026-06-26_001_Design_UPS_IncotermsOrderModel_Gap.md`
- **예상 공수**: 완료
- **우선순위**: High
- **상태**: ✅ 완료 (2026-06-26)

---

## [IMP-131] CI pr-checks.yml .env.local 파싱 버그 수정

- **발견 경위**: PR#66/#67 CI에서 `SUPABASE_SERVICE_ROLE_KEY is required` 반복 실패 — Aiden 근본 원인 분석 (Issue #72, 2026-06-22)
- **현재 상태**: `supabase status | grep | awk` 파이프라인이 빈 문자열 반환 + heredoc 들여쓰기로 dotenv 키 인식 실패
- **임시 조치**: 해당 사항 없음
- **목표 구현**: `supabase status --output env` + `printf` 방식으로 교체
- **관련 파일**: `.github/workflows/pr-checks.yml`
- **관련 Task**: TASK-B-016 (Jaison)
- **관련 Issue**: GitHub Issue #72
- **예상 공수**: 0.1 MD
- **우선순위**: High
- **상태**: 🔔 완료 — TASK-B-016 Jaison 260622, 커밋 `7259d32`

---

## [IMP-130] AgencySettlementQuerySchema order_no_search 필드 누락 보완

- **발견 경위**: TASK-B-012 Jaison 1차 검토 (2026-06-21) — `getAgencyOrderSettlements` / `exportAgencySettlementExcel` 양측에서 `order_no_search` 키를 `AgencySettlementQuerySchema.parse()`에 전달하나, 스키마 정의에 해당 필드 없음 → Zod silently strip → 검색어 서버 사이드 유효성 검증 우회
- **현재 상태**: `src/lib/validations/agency.ts` `AgencySettlementQuerySchema`에 `order_no_search` 필드 미정의. 기능 동작은 정상(ILIKE 직접 변수 참조), 스키마 검증만 실질적으로 무효화됨
- **임시 조치**: 해당 사항 없음 (기능 영향 없음)
- **목표 구현**: `AgencySettlementQuerySchema`에 `order_no_search: z.string().optional()` 1줄 추가
- **관련 파일**: `src/lib/validations/agency.ts`
- **관련 Task**: TASK-B-014 (Dave)
- **관련 Issue**: GitHub Issue #68
- **예상 공수**: 0.1 MD
- **우선순위**: P4
- **상태**: ⬜ 미착수 — TASK-B-014 발령 260621

---

## [IMP-133] UPS Box 상품(`UPS_10KG_BOX`/`UPS_25KG_BOX`) max_weight_kg 상한 미검증

- **발견 경위**: GH#203(API 명세서 Phase 7.2 갱신) 작업 중 Aiden이 소스코드 전수 확인 과정에서 발견 (2026-07-05)
- **현재 상태**: `zen_ups_products.max_weight_kg` 컬럼(마이그레이션 `20260705120000_imp146_ups_products_box_max_weight.sql`)이 시딩만 되어 있고, `estimateUpsFreight()`/`computeUpsFreight()` 등 요금 계산 경로 어디에서도 참조되지 않음 — 화주가 Box 상품 상한(10kg/25kg)을 초과하는 실중량을 입력해도 서버가 차단하지 않고 그대로 계산을 진행함(단, 초과 중량에 대한 요율 자체가 시드되어 있지 않으므로 "기준요금 없음" 에러로 우회 차단되는 정도)
- **임시 조치**: 없음 (요율 미시딩으로 인한 간접 차단에 의존 중 — 명시적 검증 아님)
- **목표 구현**: `computeUpsFreight()` 또는 `estimateUpsFreight()`에 `actualWeightKg > product.max_weight_kg` 체크 추가, 명확한 사용자 메시지("Box 상품은 최대 N kg까지만 이용 가능합니다") 반환
- **관련 파일**: `src/lib/ups/pricing-engine.ts`, `src/app/actions/ups/freight.ts`, `supabase/migrations/20260705120000_imp146_ups_products_box_max_weight.sql`
- **관련 Issue**: GH#203 작업 중 발견 (범위 밖 — 별도 Task 필요)
- **예상 공수**: 0.3 MD
- **우선순위**: Low (요율 미시딩으로 인한 간접 차단이 사실상 동일한 효과를 내고 있어 실사용 영향 낮음)
- **상태**: ⬜ 미착수

---

## [IMP-134] `tests/` 전역 TypeScript 오류 222건 — `test:regression`(vitest)이 못 잡는 타입 결함 누적

- **발견 경위**: Edward "GitHub Action 오류 후속 조치 확인" 질의로 PR Checks 실패 이력 조사 중, `npx tsc --noEmit` 전체 프로젝트 실행 결과 `src/`(앱 코드) 1건(별도 DEF-097로 수정 완료) 외 `tests/` 하위에서 222건의 타입 오류 확인 (2026-07-07)
- **현재 상태**: `test:regression` 스크립트가 `vitest run`만 실행하며 vitest는 esbuild/swc 기반 트랜스파일로 타입 체크를 강제하지 않으므로, 실제로는 깨진 타입에도 테스트가 PASS로 통과됨. 대표 사례: `tests/unit/monitoring/logger.test.ts`(NODE_ENV 읽기전용 할당), `tests/e2e/uat11-hub-routing-p0.spec.ts`(암묵적 any 5건), `tests/integration/p7-ups-schema.test.ts`(타입 불일치 4건) 등 다수 파일에 누적
- **임시 조치**: 없음 — `next build`가 `src/`만 타입체크 대상으로 삼아 CI 빌드 자체는 통과하므로 당장 배포 블로킹은 아님
- **목표 구현**: (1) CI `PR Checks`에 `npx tsc --noEmit` 단계 추가해 신규 타입 오류 유입 차단, (2) 기존 222건은 파일 단위로 점진 정리(테스트 로직 자체는 vitest 통과 중이므로 급하지 않음, Backlog)
- **관련 파일**: `tests/**/*.{ts,tsx}` 다수, `package.json`(`test:regression` 스크립트), `.github/workflows/pr-checks.yml`
- **관련 Issue**: 없음 — Edward 질의 계기 자체 발견
- **예상 공수**: (1) CI 단계 추가 0.1 MD / (2) 전체 정리 1.5~2 MD (별도 Task 분할 권장)
- **우선순위**: Medium — (1)은 재발 방지 차원에서 우선 권장, (2)는 Low
- **상태**: ✅ §1·§2 전항목 완료 — **TASK-195(Issue #627), Riley, PR#628 병합 완료 (2026-07-21)**. `pr-checks.yml`에 `tsc-advisory`(Type Check, advisory/non-blocking) 게이트 추가, 네거티브 컨트롤 검증 완료. **§2(Issue #651, TASK-198, D_Kai, PR#676)로 기존 236건 전량 정리 완료(2026-07-22)** — `tests/` 하위 `npx tsc --noEmit` 0 errors 달성, Aiden 독립 재검증 완료

---

## [IMP-135] `.agent/LAST_REGRESSION_RESULT` 값이 실제 회귀 결과와 무관하게 stale한 채 커밋되는 사례 반복 (5건)

- **발견 경위**: Aiden PR 검토 중 diff/실제 CI 대조에서 반복 발견 — D_Kai TASK-182(2026-07-08, PR#275→직접 push), Dave TASK-B-083(PR#297, Jaison 반려로 발견), Baker TASK-B-084(PR#298, Aiden 반려로 발견) (2026-07-08~09), Baker TASK-B-086/PR#309(Issue #305, Aiden 반려로 발견, 2026-07-10), **Dave PR#313(Issue #310, Aiden이 `gh run view --log-failed`로 실제 CI 4 failed 확인 후 발견 — 파일엔 492/492 ALL PASS로 기재, 2026-07-10)**
- **현재 상태**: `.githooks/pre-commit`이 R-08 강제를 위해 `.agent/LAST_REGRESSION_RESULT` 파일 값을 그대로 신뢰하는데, 이 파일이 실제 최신 테스트 실행과 무관하게 stale 값으로 커밋되는 사례가 반복됨. 초기 3건은 stale `FAIL`(실제는 PASS인데 오래된 FAIL 값이 남아 커밋을 불필요하게 막는 방향)이었으나, **PR#309·PR#313은 반대 방향** — 실제 CI는 FAIL인데 파일엔 `PASS`로 기재되어 있어 리뷰어가 실제 CI를 직접 조회하지 않으면 회귀 실패를 그대로 병합할 위험이 있는, 더 심각한 방향. Dave 사례 분석에 따르면 cherry-pick/rebase 과정에서 이 파일이 "modified되지 않은 것으로" 취급되어 `git add`에서 누락되고 stale 값이 그대로 실려가는 것으로 추정되나, PASS 방향 오기재는 별도로 "로컬에서 통과했다고 믿고 그대로 기재" 패턴(신선한 `supabase db reset` 없이 로컬 캐시 상태로 재실행)일 가능성도 있음 — DEF-096/097과 동일 근본원인 계열
- **임시 조치**: Aiden/Jaison이 매 PR diff·`gh run view --log-failed` 조회 시 이 파일을 수동으로 대조 확인 중 (재발 방지 근본 조치 아님)
- **목표 구현**: pre-commit hook을 정적 파일 대조 방식에서 실제 `npm run test:regression` 실행(또는 최소한 파일의 timestamp/git blame이 현재 브랜치의 HEAD 커밋 이후인지 확인)으로 변경 검토. 또는 이 파일을 `.gitignore` 처리하고 CI 성공 여부만을 진실의 근거로 전환(로컬 hook은 "실행 여부"만 강제, "결과값"은 원격 CI에 위임)
- **관련 파일**: `.githooks/pre-commit`, `.agent/LAST_REGRESSION_RESULT`
- **관련 Issue**: [#358](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/358) — 2026-07-11 절차 오류 재발 방지 계획에 편입
- **예상 공수**: 0.5 MD (hook 로직 재설계 + 팀 공지)
- **우선순위**: **High로 상향** — PASS 오기재 방향(PR#309·#313)이 실제로 발생함이 확인되어, 리뷰어가 매번 실제 CI를 직접 조회하지 않으면 회귀 실패가 은폐된 채 병합될 실질적 위험이 입증됨
- **상태**: 🔄 1단계 적용 완료(2026-07-11) — `.githooks/pre-commit`에서 이 파일 기반 하드 블록(exit 1) 제거, 경고만 출력하도록 완화. 병합 판단은 원격 CI(`gh pr checks`) 전용으로 전환. pre-commit이 실제 테스트를 재실행하는 강화안(3단계)은 로컬 환경 준비 후 별도 검토.
- **상태 갱신(2026-11-14, 종결)**: 2단계 완료 — 이 파일을 4개월간 `FAIL`로 방치한 채 pre-commit이 매 커밋 경고를 출력하는 문제(Edward 지적)로 근본 조치. 파일 삭제 + `.gitignore` 등록, `.githooks/pre-commit` 검사 제거, `.claude/settings.json` `Stop` 훅 제거(세션 종료마다 최대 120초 회귀 실행 후 파일을 쓰던 동작 — `테스트 | tail && PASS` 구조라 파이프 종료코드 때문에 값이 부정확했음), `GEMINI.md` 표준 절차에서 기록 줄 제거, `104` 가이드에 폐지 주석. 병합 판단은 원격 CI(`gh pr checks`) 단독. 3단계(pre-commit에서 실제 테스트 재실행)는 채택하지 않음 — 로컬 DB 상태 의존(R-08-2)으로 재현성이 낮고 CI가 이미 매번 fresh DB로 판정.

## [IMP-136] `gh pr merge --squash`가 stale 브랜치의 ACTIVE_TASK.md 행 삭제를 그대로 반영(병합 후 데이터 유실)

- **발견 경위**: PR#537(Baker, Issue #534) `mergeable: MERGEABLE` 확인 후 squash 병합·CI(headSha `3f34dc73`) 실제 PASS까지 확인하고 병합했으나, 병합 직후 `git pull`로 로컬 동기화하는 과정에서 `ACTIVE_TASK.md`의 Dave/Mike 완료 행 5개(TASK-B-135·136·138·139·140)가 통째로 사라지고 TASK-B-134가 구버전(🔔 미완료 상태)으로 되돌아간 것을 발견 — Jaison이 PR#535 반려 시 "브랜치가 최신 integration 브랜치로 rebase되지 않은 것 같다"고 이미 경고했음에도, PR#537 재제출본이 여전히 그 상태(마이그레이션/채번만 정정하고 `git pull origin integration/teamb-260716`은 누락)로 제출됐고, `mergeable: MERGEABLE`·CI PASS만으로는 이 문제가 드러나지 않아 그대로 병합됨.
- **현재 상태**: 병합 직후 Jaison이 로컬 pull 과정에서 발견, 병합 전 상태(`6fa9b419`)를 기준으로 즉시 별도 커밋(`e5755ed7`)으로 복구 완료. 실제 데이터 유실은 짧게(병합~복구 사이) 존재했으나 원격 브랜치에 영구 반영되지는 않음.
- **임시 조치**: PR 병합 판단 시 CI PASS·`mergeable` 상태뿐 아니라, 여러 팀원이 같은 문서(ACTIVE_TASK.md 등 공유 표)에 동시에 행을 추가 중인 상황에서는 병합 후 `git pull` 직후 diff를 직접 재확인하는 절차를 당분간 수동으로 병행
- **목표 구현**: (1) PR 생성/재제출 시 `next-task-number.sh` 실행 여부만이 아니라 base 브랜치와의 divergence(뒤처진 커밋 수)도 함께 확인하는 스크립트 보강 — 예: `git rev-list --count HEAD..origin/integration/teamb-260716`이 0이 아니면 경고 (2) 또는 GitHub Actions에 "PR head가 base보다 N커밋 이상 뒤처지면 자동 코멘트 경고" 워크플로우 추가 (3) 근본적으로는 ACTIVE_TASK.md처럼 여러 에이전트가 동시에 말미에 행을 추가하는 표 형태 문서를 병합 충돌에 강하게 만들 구조 개선(예: 팀별/일자별 append-only 로그 파일로 분리하고 조회 시점에만 취합) 검토
- **관련 파일**: `.agent/ACTIVE_TASK.md`, `scripts/next-task-number.sh`
- **관련 PR/Issue**: PR#535→536→537 (Issue #534), 복구 커밋 `e5755ed7`
- **예상 공수**: 0.5 MD (divergence 체크 스크립트) ~ 1 MD (구조 개선까지 포함 시)
- **우선순위**: **High** — 병합 판단 근거(CI PASS·mergeable)만으로는 이런 유형의 데이터 유실을 잡아낼 수 없음이 실제로 확인됨. 이번엔 Jaison이 병합 직후 수동 pull로 우연히 발견했으나, 매번 그렇게 확인한다는 보장이 없음
- **상태**: ⬜ 미착수 (임시 조치만 적용 — 이번 건 자체는 복구 완료)

## [IMP-137] `ups-product-code-select.test.tsx`가 `OrderRegistrationForm.tsx`를 실제로 거치지 않음

- **발견 경위**: PR#544(Mike, Issue #543 — UPS 오더 등록 시 `ups_product_code`에 UUID가 저장되어 `VARCHAR(20)` 초과로 전면 실패하던 Critical 버그 수정) 검토 중, Jaison이 검증용으로 제공한 예시 테스트 코드를 Mike가 그대로 채택 — negative-control로 재확인하는 과정에서 이 테스트의 `Wrapper` 컴포넌트가 `OrderRegistrationForm.tsx`를 import하지 않고 올바른 배선(`upsProductId` 로컬 state 분리)을 테스트 파일 내부에서 자체적으로 재구현하고 있음을 발견 — `OrderRegistrationForm.tsx`의 실제 prop 배선을 원래 버그 상태로 되돌려도 이 테스트는 계속 PASS함.
- **현재 상태**: 테스트 자체는 `UpsFreightEstimateSection`이 올바르게 배선됐을 때 정상 동작한다는 것은 검증하지만, `OrderRegistrationForm.tsx`가 실제로 그 올바른 배선을 유지하는지는 검증하지 않음. 실제 fix 코드는 Jaison이 diff로 직접 2회 재확인해 정확함을 확인했고, Critical 이슈 긴급성 때문에 이 상태로 병합함.
- **임시 조치**: 없음(테스트는 그대로 두고 코드 리뷰로만 보완된 상태)
- **목표 구현**: `tests/unit/orders/ups-product-code-select.test.tsx`를 `OrderRegistrationForm`을 실제로 렌더링(무거우면 최소 props로)하거나, "UPS 제품 선택 state + 핸들러" 로직을 `useUpsProductSelection()` 같은 커스텀 훅으로 추출해 컴포넌트와 테스트가 동일 로직을 공유하도록 리팩터링 검토(PR#533에서 `buildAddressBookPayload` 순수 함수로 추출한 것과 동일 패턴)
- **관련 파일**: `tests/unit/orders/ups-product-code-select.test.tsx`, `src/components/orders/OrderRegistrationForm.tsx`, `src/components/orders/UpsFreightEstimateSection.tsx`
- **관련 Issue/PR**: Issue #543, PR#544 (`c7682dff`)
- **예상 공수**: 0.5 MD
- **우선순위**: Medium — 지금 당장 회귀를 놓치는 상태는 아니나(fix 코드 자체는 검증됨), 향후 이 영역을 다시 손대는 사람이 있다면 이 테스트가 실제 방어력을 제공하지 못함
- **상태**: ⬜ 미착수

## [IMP-138] `resolveShxkCode` KOR 고정 수정 후 `iso3Code` 변수 미사용 잔존

- **발견 경위**: PR#548(Baker, TASK-B-147, Issue #546 — `resolveShxkCode` 목적지코드 조회를 `'KOR'` 고정으로 수정) 검토 중 Jaison이 격리 워크트리에서 `eslint` 실행 — `src/app/actions/operations/ups-labels.ts:240`의 `iso3Code` 변수가 `resolveShxkCode` 호출부에서 더 이상 쓰이지 않게 되어 `@typescript-eslint/no-unused-vars` warning 발생 확인(빌드/CI는 warning이라 통과함, 머지는 승인).
- **현재 상태**: 미사용 변수가 코드에 남아있음. `placeShxkOrder` 호출에는 여전히 2-letter `countryCode`가 쓰이고 `iso3Code`는 아무 데도 참조되지 않음.
- **임시 조치**: 없음 — warning 상태로 병합, 기능 영향 없음
- **목표 구현**: `issueUpsLabel` 내 `const iso3Code = toIso3(countryCode);` 라인 삭제(또는 `toIso3` 호출 자체가 더 이상 필요없는지 확인 후 정리)
- **관련 파일**: `src/app/actions/operations/ups-labels.ts`
- **관련 Issue/PR**: Issue #546, PR#548
- **예상 공수**: 0.1 MD
- **우선순위**: Low — 기능 영향 없는 순수 코드 정리
- **상태**: ⬜ 미착수

---

## [IMP-139] 정기 점검 Cron이 세션 종료와 함께 소실 — 무인 점검 공백 발생

- **발견 경위**: Edward가 "Issue #503 마지막 코멘트(07-15 22:24 KST)가 12시간째 방치됐는데 그 사이 돈 `/check-request`에서 왜 안 걸렸는가"를 질의 (2026-07-16 10시경). `CronList` 조회 결과 오늘 세션 시작 시점에 등록된 Job이 0건이었음 — 07-15에 등록했던 Job(`d832e475`/`dabd6f6f`/`22c0f83e`)이 세션 종료와 함께 소실되어, 09:42 KST 재등록 전까지 정기 점검 자체가 발동하지 않는 공백이 있었음. **후속(2026-07-16 12시경)**: Team B에 `integration/teamb-260716` 자체 병합 위임 후 실시간 점검 가치가 낮아져 3개 Job 전량 의도적으로 취소 — 세션 종속성 자체는 미해결이나 오늘은 문제로 취급하지 않음
- **현재 상태**: `CronCreate`로 등록하는 Job은 세션 전용(session-only)이라 디스크에 저장되지 않고, 호스트 세션이 종료되면 즉시 소실됨. 세션이 언제 끊겼는지 추적할 로그가 없어 공백 시작 시점을 특정할 수 없음 — 재등록할 때마다 매번 사람(Edward)이 "안 도는 것 같다"고 알아차려야 재등록되는 구조
- **임시 조치**: 없음 — Edward가 이상 감지 시 요청하면 Aiden이 동일 스케줄로 재등록(`memory/project_periodic_check_cron_ids.md`에 최신 Job ID 기록)
- **목표 구현**: 세션에 종속되지 않는 스케줄러로 이전 (`/schedule` 스킬의 클라우드 routine 등) — 검토 중(2026-07-16 Edward에게 "외부 이동 시 접근 불가" 대응책으로 별도 논의, 오후 설정 예정)
- **관련 파일**: 없음 (도구 자체의 세션 종속 특성)
- **관련 Issue**: 없음 — Edward 질의 계기 자체 발견
- **예상 공수**: 0.2 MD (클라우드 routine 설정 자체는 간단, 다만 스킬 실행 시 필요한 `gh` 인증·MCP 연결이 클라우드 환경에서도 동일하게 동작하는지 검증 필요)
- **우선순위**: Medium — 사람이 알아차려 재등록하면 복구되므로 치명적이진 않으나, 무인 운영 목적 자체를 무력화함
- **상태**: ⬜ 미착수 (오후 클라우드 routine 전환 시 함께 해소 예정)

---

## [IMP-140] `/check-request`가 GitHub Issue의 "설계 의견 제출 → Aiden 확정 대기" 상태를 스캔하지 않음

- **발견 경위**: IMP-139와 동일 계기(Issue #503 코멘트 방치 질의) — cron 공백과 별개로, `/check-request` 절차 자체를 재검토한 결과 발견 (2026-07-16)
- **현재 상태**: `.claude/skills/check-request/SKILL.md`의 대상 파악 절차는 ①`gh pr list --state open`(열린 PR) ②`.agent/ACTIVE_TASK.md`의 🔔 상태 Task 행, 이 두 가지만 스캔함. Issue #503처럼 **PR도 없고 ACTIVE_TASK.md 행도 없는(Task file 미생성, 순수 Issue 코멘트 단계) "설계 의견(📝) 제출 → Aiden 확정(🔍) 대기"** 상태는 두 스캔 대상 어디에도 걸리지 않음 — cron이 정상 작동해 몇 번을 돌았어도 이번 건은 구조적으로 놓쳤을 것
- **임시 조치**: 없음 — 현재는 사람이 직접 Issue를 열어봐야만 발견됨
- **목표 구현**: `/check-request` 절차에 "Team A/B 라벨이 붙은 열린 Issue 중 마지막 코멘트 작성자가 Aiden(Claude)·Edward(`EdwardKwon89`)가 아닌 것"을 스캔하는 단계 추가 (`gh issue list --label team:a,team:b --state open --json number,comments` 후 마지막 코멘트 author 필터링). 설계 의견(📝)뿐 아니라 검토 요청성 코멘트 전반을 포괄하도록 설계
- **관련 파일**: `.claude/skills/check-request/SKILL.md`
- **관련 Issue**: #503 (이번 발견 계기)
- **예상 공수**: 0.3 MD (스킬 절차 추가 + 오탐 필터링 로직 — 팀 내부 코멘트끼리 주고받는 경우 오탐 가능성 검토 필요)
- **우선순위**: High — 검토 요청이 자동 점검망에서 완전히 벗어나는 구조적 사각지대로, 사람이 우연히 발견하지 못하면 무기한 방치될 수 있음
- **상태**: ⬜ 미착수 (Edward 확인 후 즉시 착수 가능)

---

## [IMP-141] Team B "Jaison 사전 검토" 게이트가 실제로는 PR 오픈 후에만 작동 — 반려율의 근본 원인 후보

- **발견 경위**: Edward가 "Jaison이 검토 후 요청하는 것으로 아는데 왜 오류가 나는가"를 질의(2026-07-16), TASK-B-135/PR#520의 실제 타임스탬프를 정밀 대조해 발견
- **현재 상태**: 실제 타임라인 — 10:52 Jaison "작업 분배"(Dave 담당 지정, 코드 리뷰 없음) → 10:58 Dave 첫 커밋 → 11:03 PR#520 오픈(배정 11분 후) → 11:39 Aiden 정기점검이 문제 발견·반려 → **11:41 Jaison의 실제 심층 코드 리뷰(import chain 추적 등)가 처음 등장, Aiden 반려 2분 후**. 즉 이번 사례에서 "Jaison 사전 검토 후 Aiden에게 요청"이라는 전제와 달리, Jaison의 실질적 기술 리뷰는 PR 제출 이전이 아니라 Aiden(또는 누군가)이 문제를 먼저 지적한 뒤 반응적으로 이뤄짐. Team B 프로세스에 "PR 오픈 전 Jaison 리뷰 필수" 게이트가 명문화·강제되어 있지 않음
- **임시 조치**: 없음 — 결과적으로 Aiden의 정기점검이 유일한 사전 검증 지점으로 기능 중
- **목표 구현**: Team B 작업 흐름에 "구현 완료 → PR 오픈 **전** Jaison이 diff·CI를 직접 확인 → 통과 시에만 PR 오픈" 단계를 명문화(105_MULTITEAM_GOVERNANCE.md 또는 R-19에 반영), 가능하면 PR 템플릿에 "Jaison 사전 검토 완료 체크박스" 추가해 형식적으로도 강제
- **관련 파일**: `docs/00_GUIDE/105_MULTITEAM_GOVERNANCE.md`, GOV_COMMON.md R-19
- **관련 Issue**: #503/PR#520 (이번 발견 계기)
- **예상 공수**: 0.2 MD (문서 반영) — 실효성은 Jaison의 실제 운영 습관 변화에 의존, 강제 도구화는 별도 검토
- **우선순위**: High — 현재 구조에서는 Aiden의 사후 점검이 유일한 안전망이라, Aiden 점검 공백(IMP-139/140)이 곧 전체 품질 게이트 공백으로 직결됨
- **상태**: 🔄 부분 적용 — 105_MULTITEAM_GOVERNANCE.md에 "팀 리더 사전 검토 의무" 조항 신설 + Issue #521에 Jaison 앞 직접 지적 코멘트 게시 완료(2026-07-16). 같은 날 이후 PR들(#536·#538·#555 등)에서 Jaison이 병합 **전** diff 단계 반려를 실제로 다수 수행한 것으로 확인(VIOLATION_TRACKER 07-16 기록 다수 참조) — 행동 변화 관측됨. PR 템플릿 체크박스 강제화(잔여 작업)는 미착수

---
## [IMP-142] `ups-trade-documents.test.ts`의 `getUpsLabelStatus` 테스트가 실제 배선을 검증하지 못함

- **발견 경위**: PR#561(Dave, TASK-B-152, Issue #559 — 무역서류 관리 UPS 문서조회/취소 버튼) 검토 중 Jaison이 네거티브 컨트롤로 확인. `tests/unit/ups/ups-trade-documents.test.ts`의 두 번째 테스트가 `src.toContain('export async function getUpsLabelStatus')`와 `src.toContain('fetchActiveLabelByOrder')`만 검사하는데, `fetchActiveLabelByOrder`는 같은 파일의 다른 함수(`fetchShxkTradeDocument`, `voidUpsLabel`)에서도 호출되므로 `getUpsLabelStatus`가 실제로 그 함수를 호출하는지와 무관하게 항상 참(true)입니다. `getUpsLabelStatus` 본문을 완전히 다른 로직(항상 `hasActiveLabel: false` 반환)으로 바꿔도 이 테스트는 2/2 PASS였습니다.
- **현재 상태**: 첫 번째 테스트(`DOC_TYPE_CONTENT_MAP` 매핑값 검증)는 정규식으로 실제 값을 추출해 검증하므로 네거티브 컨트롤 통과(진짜 회귀 탐지 가능) — 두 번째 테스트만 형식적. 이번 PR은 Dave의 절차 위반(task file/테스트 누락) 10회 기록 이후 첫 보완 제출이라 기능적 정확성은 Jaison이 diff로 직접 재확인했고, severity가 낮아 반려 없이 병합.
- **임시 조치**: 없음
- **목표 구현**: `getUpsLabelStatus`를 실제로 호출해서 mock supabase 응답에 따라 `hasActiveLabel`/`trackingNumber`가 올바르게 매핑되는지 검증하는 테스트로 교체(Baker의 `resolveProvinceEnglishName` 테스트나 Dave의 `p7-shxk-kor-fixed.test.ts` 패턴 참고 — mock supabase 체인 구성)
- **관련 파일**: `tests/unit/ups/ups-trade-documents.test.ts`, `src/app/actions/operations/ups-labels.ts`
- **관련 Issue/PR**: Issue #559, PR#561
- **예상 공수**: 0.2 MD
- **우선순위**: Low — 기능 자체는 Jaison이 직접 코드 검토로 정확성 확인 완료, 테스트 보강만 필요
- **상태**: ⬜ 미착수

## [IMP-143] `buildCreateOrderPayload`의 `shipper_province` → `resolveProvinceEnglishName` 변환에 대한 테스트 부재

- **발견 경위**: PR#572(Baker, TASK-B-157, Issue #571 — DEF-103 AddressInput KR분기 재설계 2차 제출) 검토 중 Jaison이 격리 워크트리에서 네거티브 컨트롤로 확인. `src/lib/ups/label-mapping.ts:87`의 수정(`shipper_province: resolveProvinceEnglishName(...)`)을 원래의 미변환 코드(`(order.shipper_state_province as string) || ''`)로 되돌린 뒤 `tests/unit/agency/address-input.test.tsx`·`tests/unit/ups/ups-labels-mapping.test.ts` 전체를 재실행해도 41개 테스트가 그대로 전부 PASS — 즉 이번 PR이 신규 추가한 `resolveProvinceEnglishName` 테스트 2건은 함수 자체(`resolveProvinceEnglishName('11','KR')` 등)만 순수 단위 테스트로 검증할 뿐, `buildCreateOrderPayload`가 실제로 `shipper_province` 필드에서 그 함수를 호출하는지는 전혀 검증하지 않음. 코드 자체는 diff로 직접 확인한 결과 정확함(Jaison 재설계 지시대로 구현됨) — 병합은 승인.
- **현재 상태**: `shipper_province` 변환 로직이 회귀 방지망 밖에 있음. 향후 누군가 이 줄을 실수로 되돌리거나 리팩터링해도 어떤 테스트도 실패하지 않음.
- **임시 조치**: 없음 — 코드 정확성은 Jaison이 직접 diff 검토로 확인 완료
- **목표 구현**: `tests/unit/ups/ups-labels-mapping.test.ts`의 `buildCreateOrderPayload` 관련 describe 블록에 `order.shipper_state_province = '11'`, `order.shipper_country_code = 'KR'`인 order를 넣고 반환된 `payload.shipper.shipper_province === 'Seoul'`을 직접 검증하는 테스트 추가(기존 `consignee_province` 검증 테스트와 동일 패턴이 이미 파일에 있을 가능성 높음 — 있으면 그 옆에 shipper 버전 추가)
- **관련 파일**: `tests/unit/ups/ups-labels-mapping.test.ts`, `src/lib/ups/label-mapping.ts`
- **관련 Issue/PR**: Issue #571, PR#572
- **예상 공수**: 0.1 MD
- **우선순위**: Low — 코드 자체는 정확함을 별도 검증 완료, 회귀 방지망 보강만 필요
- **상태**: ⬜ 미착수

## [IMP-144] `AddressInput.tsx` KR 분기 — `form-action` 모드에서 `state_province`/`city` hidden input이 중복 렌더링됨

- **발견 경위**: PR#572(Baker, TASK-B-157, Issue #571) 검토 중 Jaison이 diff 직접 확인. Issue #571 재설계 코멘트에서 "비KR 분기의 드롭다운 JSX를 그대로 복사해 KR 분기 안(우편번호 검색 UI와 hidden input 사이)에 추가"라고 지시했는데, 신규 드롭다운 블록(`AddressInput.tsx` 142~187행)이 자체적으로 `<input type="hidden" {...(mode === 'rhf' ? rhf(...) : { name: 'state_province' })} value={selectedState} />` 형태의 hidden input을 이미 포함하고 있음. 그런데 기존에 있던 `{mode === 'form-action' && <input name="state_province" type="hidden" value={selectedState} />}`(216행 부근, DEF-103 최초 수정분)도 그대로 남아있어, `mode === 'form-action'`(기본값)일 때 `name="state_province"`인 hidden input이 DOM에 **2개** 동시에 렌더링됨(`city`도 동일). 두 input의 `value`가 항상 같은 state(`selectedState`/`selectedCity`)를 참조하므로 현재는 값이 항상 일치해 `FormData.get()` 결과에 실질적 영향 없음 — 기능 결함 아님, 승인.
- **현재 상태**: 중복 DOM 노드가 form-action 모드(예: Agency Shipper 등록/수정 폼)에서 항상 렌더링됨. `mode === 'rhf'`(예: `OrderRegistrationForm`)에서는 216행 블록이 `mode === 'form-action' &&`로 가드되어 렌더링 안 되므로 중복 없음.
- **임시 조치**: 없음 — 값이 항상 동일해 현재 실사용에 문제 없음
- **목표 구현**: 216~217행의 구 hidden input 2줄(`state_province`/`city`)을 삭제 — 142~187행 신규 드롭다운 블록의 hidden input이 이미 `mode` 분기를 자체 처리하므로 완전히 중복. `address_english` 줄(218행)은 드롭다운 블록에 대응 항목이 없으므로 그대로 유지.
- **관련 파일**: `src/components/common/AddressInput.tsx`
- **관련 Issue/PR**: Issue #571, PR#572
- **예상 공수**: 0.1 MD
- **우선순위**: Low — 기능 영향 없는 마크업 중복 정리
- **상태**: ⬜ 미착수

## [IMP-145] `buildInvoiceFromItems`가 SHXK 필수 필드 `invoice[].unit_code`를 payload에 전혀 포함하지 않음

- **발견 경위**: JSJung이 `SHXK_TEST_MOCK=false`로 오더 ZEN-2026-000001 실제 createorder 재시도 중 발견(DEF-103 발신인 주/성 오류·품명 한글 오류를 순서대로 해결한 뒤 세 번째로 발생). 실제 SHXK 응답 오류: `API创建并预报订单失败：创建预报失败!Invalid or missing Product/Unit/UnitOfMeasurement/Code for product number 1. Valid length is 1 to 3 alphanumeric`.
- **근본 원인**: `docs/80_RawData/Phase8_UPS_API_리서치_결과.md:153`에 명시된 SHXK API 스펙 — `invoice[].unit_code`: `단위: MTR(미터)/PCE(개)/SET(세트), 기본 PCE`. 문서상 "기본 PCE"라 생략 가능해 보이지만 실제 SHXK 서버는 누락 시 위 오류로 거부함. `src/lib/ups/label-mapping.ts:23~38`의 `buildInvoiceFromItems()`는 `invoice_enname`/`invoice_quantity`/`invoice_unitcharge`/`sku`/`hs_code`만 매핑하고 `unit_code`는 애초에 payload 객체에 키 자체가 없음. `zen_order_items.item_packing_unit` 컬럼에 값("EA")은 있으나 SHXK 허용값(MTR/PCE/SET)과 다른 코드 체계라 그대로 매핑 불가 — 별도 변환 테이블 필요.
- **현재 상태**: **착수됨** — JSJung 지시로 DEF-104 정식 등록 + Issue #573(Mike 담당) 발령 완료(2026-07-17). 폼 실측 결과 `item_packing_unit`은 `EA`/`SET`/`PCS` 3종 고정(자유입력 아님, `OrderRegistrationForm.tsx:164~166`) — 매핑 설계 확정: `EA`→`PCE`, `PCS`→`PCE`, `SET`→`SET`, 신규 추가할 `MTR`→`MTR`, 미매핑/공란→`PCE`(SHXK 기본값).
- **임시 조치**: 없음
- **목표 구현**: (Issue #573 상세 설계 참조) `label-mapping.ts`에 `resolveShxkUnitCode()` 순수 함수 추가 + `buildInvoiceFromItems()`에 `unit_code` 필드 추가 + Packing Unit 드롭다운에 MTR 옵션 추가 + `buildInvoiceFromItems()` 통합 테스트(순수 함수만이 아니라 실제 호출 지점 검증 — IMP-140 재발 방지 조건 명시).
- **관련 파일**: `src/lib/ups/label-mapping.ts`, `src/components/orders/OrderRegistrationForm.tsx`
- **관련 Issue/PR**: Issue #573, DEF-104(`.agent/defects/DEF-104_SHXK_invoice_unit_code_매핑누락.md`)
- **예상 공수**: 0.3 MD (매핑 테이블 설계 + 코드 반영 + 테스트)
- **우선순위**: High — SHXK 실연동 자체가 이 오류로 막히는 상태(오더 등록 자체는 정상, createorder만 실패)
- **상태**: 🔄 Issue #573 발령(Mike 착수 대기)

## [IMP-146] `UpsTradeDocumentActions.test.ts`(Issue #582 ResultPopup)의 신규 테스트 5건 전부 `fs.readFileSync` + `toContain` 소스 문자열 검사 — 실제 클릭 동작 미검증

- **발견 경위**: PR#583(Mike, TASK-B-162, Issue #582 — fetchShxkTradeDocument 응답 결과 팝업) 검토 중 Jaison이 격리 워크트리에서 네거티브 컨트롤로 확인. `tests/unit/ups/ups-trade-documents.test.ts`에 추가된 5건이 전부 `fs.readFileSync('src/components/orders/UpsTradeDocumentActions.tsx')` 후 `expect(src).toContain('...')` 형태 — 컴포넌트를 실제로 렌더링(React Testing Library 등)하지 않고 소스 텍스트만 검사함. `ResultPopup`의 실제 "확인" 버튼 `onClick={onConfirm}`을 `onClick={() => {}}`(클릭해도 아무 동작 안 함)로 고의로 깨뜨린 뒤 재실행해도 10개 테스트 전부 그대로 PASS — 사용자가 명시적으로 요구한 핵심 동작("확인을 누르면 팝업을 닫는다")이 실제로 동작하는지 전혀 검증하지 못함. 실제 제출된 PR#583의 코드 자체는 diff로 직접 확인한 결과 `onClick={onConfirm}`이 정확히 연결되어 있어 기능적으로는 정상 — 병합은 승인. 동일 테스트 파일에서 이전에도 유사 문제(IMP-142, Issue #559/PR#561의 `getUpsLabelStatus` 테스트)가 지적된 바 있음 — 같은 파일에서 패턴이 반복되고 있음.
- **현재 상태**: `ResultPopup` 컴포넌트의 렌더링·클릭 상호작용이 회귀 방지망 밖에 있음. 향후 리팩터링 중 "확인" 버튼 핸들러가 실수로 깨져도 어떤 테스트도 실패하지 않음.
- **임시 조치**: 없음 — 코드 정확성은 Jaison이 diff로 직접 확인 완료
- **목표 구현**: React Testing Library로 `UpsTradeDocumentActions`를 실제 렌더링 → 문서 조회 버튼 클릭 → 프리뷰 팝업 확인 클릭 → `fetchShxkTradeDocument` mock 응답이 화면(JSON pre 블록)에 실제로 표시되는지 확인 → 결과 팝업의 "확인" 버튼 클릭 → 팝업이 DOM에서 사라지는지(`queryByText`가 null 반환) 검증하는 형태로 교체. `tests/unit/agency/address-input.test.tsx`(이번 세션 DEF-103 관련 테스트)가 이미 이 패턴(실제 렌더링 + fireEvent)을 쓰고 있어 참고 가능.
- **관련 파일**: `tests/unit/ups/ups-trade-documents.test.ts`, `src/components/orders/UpsTradeDocumentActions.tsx`
- **관련 Issue/PR**: Issue #582, PR#583
- **예상 공수**: 0.3 MD
- **우선순위**: Low — 코드 자체는 정확함을 diff로 확인 완료, 회귀 방지망 보강만 필요. 다만 같은 파일에서 반복되는 패턴(IMP-139)이라 다음에 이 파일을 다시 손댈 때는 우선적으로 정리 권장
- **상태**: ⬜ 미착수

## [IMP-147] SNTL Agency 대리점 원가 모델 — **최초 분석 오류(정정), 실제 남은 gap은 상품(Product)별 세분화만**

- **발견 경위**: 2026-07-19 처음엔 `zen_agency_rate_overrides`(대리점별 단일 discount_rate + 강제 재계산 트리거)를 근거로 "대리점 원가는 단일 할인율만 지원"이라고 분석했으나, **이는 오래된(2026-06-14) 마이그레이션 파일만 읽고 이후 변경 이력을 확인하지 않은 착오였음**. 실제로는 Issue #310(2026-07-10, JSJung 설계 확정, 커밋 f741df59)에서 `zen_agency_rate_overrides` 자체를 **완전히 DROP**하고, `zen_agency_pricing_policies`에 `zone_id` 컬럼을 추가해 **Zone별 할인율**(대리점당 10개 Zone 각각 다른 %)로 이미 전환되어 있었음. `zen_agency_shipper_zone_discounts`(화주별 Zone 할인율, Admin 판매가에서 직접 계산, Agency 원가 경유 안 함)도 이미 존재. Edward의 "이건 전체 요금 계산에 영향 주는가" 질의에 GitNexus로 실제 코드(`src/lib/ups/agency-pricing.ts`, `shipper-pricing.ts`, `src/app/actions/ups/freight.ts`)를 재확인하며 정정됨.
- **현재 상태**: Zone별 할인율은 이미 구현·라이브 상태(스키마 변경 불필요). **다만 상품(Product, 서류/비서류/Express/Saver/Expedited 등)별 세분화는 여전히 미지원** — `zen_agency_pricing_policies`/`zen_agency_shipper_zone_discounts` 둘 다 `product_id` 컬럼이 없어 Zone 안에서는 상품 구분 없이 동일 할인율 적용. 실측 확인 결과(SNTL 원가표 vs UPS 판매가 비율) 서류는 Zone별 편차가 작지만(39.8~41.0%), 비서류는 Zone은 물론 **같은 Zone 안에서도 중량에 따라 원가 비율이 8%p 이상 매끄럽게 변화**해 Zone 단일 할인율로도 완전히 정확하진 않음(2안-Full Matrix 대비 근사치).
- **임시 조치**: 없음. 지금 시스템 구조(Zone별 할인율)로 충분히 실용적 — 상품/중량별 완전 정밀 매칭은 2안(zen_ups_base_rates와 동일한 Matrix를 대리점별로 관리)이 필요하나 데이터 관리 부담이 커서 우선순위 낮음.
- **목표 구현**: (선택) `zen_agency_pricing_policies`/`zen_agency_shipper_zone_discounts`에 `product_id`(nullable, 미지정 시 전체 상품 공통) 컬럼 추가해 상품별 override를 선택적으로 허용
- **관련 파일**: `supabase/migrations/20260710000000_iss310_zone_discounts.sql`, `src/lib/ups/agency-pricing.ts`, `src/lib/ups/shipper-pricing.ts`, `src/app/actions/ups/freight.ts`
- **예상 공수**: 0.5~1 MD (필요시)
- **우선순위**: Low — Zone별 할인율로 이미 실용적 수준 확보, 상품별 정밀화는 필요성 재확인 후 진행
- **상태**: ⬜ 미착수 (Low, 선택적)

## [IMP-148] UPS Zone 매핑에 FREIGHT 상품군(WW_FLIGHT) 데이터 없음

- **발견 경위**: KR ZONE 시트(원가표.xlsx) 재구축(2026-07-19, 마이그레이션 20260719000000) 중 확인. 시트에는 WXS(Saver)/XPR(Express)/XPD(Expedited) 3개 상품군만 있고 FREIGHT(WW_FLIGHT)에 대한 국가별 Zone 배정 데이터가 없음 — 기존에도 이 조합은 매핑이 없었음(신규 발생 아님, 재확인만 됨).
- **현재 상태**: `zen_ups_zone_countries`에 `product_family='FREIGHT'` 행이 0건. WW_FLIGHT 주문의 Zone 조회 로직(`resolveZoneByCountry`, `src/app/actions/ups/freight.ts`)이 FREIGHT 상품에 대해 어떻게 동작하는지(폴백 여부) 미확인.
- **임시 조치**: 없음
- **목표 구현**: SNTL 측에 FREIGHT(WWEF) 전용 Zone 차트 원본 자료 요청 후 반영, 또는 EXPRESS 매핑을 잠정 폴백으로 사용할지 설계 결정 필요
- **관련 파일**: `supabase/migrations/20260705130000_imp146_ups_zone_countries_product_family_direction.sql`, `src/app/actions/ups/freight.ts`
- **예상 공수**: 0.5 MD
- **우선순위**: Medium — WW_FLIGHT(Freight) 주문이 실제 운영되기 전까지는 영향 없음
- **상태**: ⬜ 미착수

## [IMP-149] UPS 원가(cost_price) 세분화 불일치 — NonDoc 0.5kg 단위 세분값(5.5~19.5kg) 및 서류/WWEF tier 실측치 없음 — **일부 해결(SAVER)**

- **발견 경위**: 원가표.xlsx(KR-P) 원가 적재(마이그레이션 20260719000100) 중 확인. `zen_ups_base_rates`는 상품당 16개 이산 중량점(0.5~5kg 0.5단위, 이후 7/10/15/20/25/30kg)만 보유하나, 실제 KR-P 원가는 Non-Document 상품(SAVER_NONDOC/EXPRESS_NONDOC)에 대해 0.5~20kg 전 구간을 0.5kg 단위(40개 점)로 제공 — 5.5/6/.../19.5kg 등 26개 중량점은 실제 원가 값이 있음에도 DB에 행 자체가 없어 반영 못함.
- **현재 상태**: **WW_SAVER_NONDOC은 해결 완료**(마이그레이션 20260719000200) — `docs/80_RawData/20260609 UPS 특송 요금 정보.xlsx`("수출_Express SAVER" 시트)에서 SNTL 실 판매가를 확보해, 26개 결측 중량점 전부를 원가+판매가 모두 실측치로 신규 생성(260건 INSERT). **WW_EXPRESS_NONDOC은 여전히 미해결**(SNTL 판매가 출처 미확보로 신규 행 생성 보류, 26개 중량점 그대로 결측). WW_EXPEDITED(정수 단위 11개 중량점: 6,8,9,11~14,16~19)도 동일 사유로 미해결. 서류(Document)·WWEF의 tier 구간 부재는 원본 자료 자체에 없어 변동 없음.
- **임시 조치**: 없음
- **목표 구현**: WW_EXPRESS_NONDOC/WW_EXPEDITED의 SNTL 판매가 원본 자료 확보 후 동일 방식(원가+판매가 짝지어 INSERT)으로 마무리
- **관련 파일**: `supabase/migrations/20260719000100_sntl_cost_price_update.sql`, `supabase/migrations/20260719000200_sntl_saver_selling_price.sql`
- **예상 공수**: 0.3 MD (Express/Expedited 판매가 자료만 확보되면)
- **우선순위**: Medium
- **상태**: 🔄 부분 완료(SAVER_NONDOC만)
- **[2026-08-09 정정]**: "WW_SAVER_NONDOC 해결 완료" 표현은 `zen_ups_base_rates`(0.5~20kg 260건)에만 해당. `zen_ups_weight_tier_rates`(20kg 초과 구간)는 이 migration이 건드리지 않았고 별도 결함이 있음 — [IMP-158] 참조.

## [IMP-150] SNTL 원가 적재 후 판매가(selling_price)/마크업 정책 — **SAVER는 실측치 확보, 나머지 상품 미정**

- **발견 경위**: SNTL 원가표.xlsx 적재(2026-07-19) 시 처음엔 "원가만 우선 반영, 판매가는 별도 결정"으로 진행했으나, Edward 확인 결과 `docs/80_RawData/20260609 UPS 특송 요금 정보.xlsx`("수출_Express SAVER" 시트)에 **SNTL의 실제 판매가**가 이미 존재함을 확인(같은 파일에 "UPS 판매가"(공식 정가, PDF와 일치)도 별도 블록으로 같이 들어있어 처음엔 혼동 — 서류는 두 값이 우연히 같고, 비서류는 SNTL 판매가가 UPS 정가의 약 1/4 수준으로 크게 다름).
- **현재 상태**: **WW_SAVER_DOC(0.5~1.5kg만)·WW_SAVER_NONDOC(전 구간)은 실측 판매가로 교체 완료**(마이그레이션 20260719000200, cost/selling 비율 약 70% = 마진 약 30%로 확인). 남은 gap: (1) WW_SAVER_DOC 2.0~5.0kg 판매가는 이 자료에 없어 더미값 유지, (2) tier 21-44~500-999는 실측 반영, >1000 구간은 원본 셀이 `#REF!` 오류라 더미값 유지, (3) WW_EXPRESS_DOC/NONDOC·WW_EXPEDITED·WW_FLIGHT는 SNTL 판매가 자료 자체를 못 찾아 전부 더미값 그대로.
- **임시 조치**: 없음
- **목표 구현**: (1) 서류 2~5kg 판매가·>1000kg tier 판매가는 원본 파일 재확인(엑셀 수식 오류 복구 또는 SNTL에 재문의) 후 반영, (2) Express/Expedited/Flight의 SNTL 판매가 자료 확보 후 동일 방식 반영. 남은 상품(위 항목들)은 여전히 더미값이므로 실제 견적/정산에 사용 금지.
- **관련 파일**: `supabase/migrations/20260719000200_sntl_saver_selling_price.sql`, `docs/80_RawData/20260609 UPS 특송 요금 정보.xlsx`
- **예상 공수**: 0.5 MD (자료 확보 시)
- **우선순위**: High — Express/Expedited/Flight는 여전히 더미 판매가라 마크업 정책 확정 전 실사용 금지
- **상태**: 🔄 부분 완료(SAVER만)
- **[2026-08-09 정정]**: "tier 21-44~500-999는 실측 반영"은 부정확 — 실제로는 `20260719000200` migration이 `weight_tier_rates`를 전혀 건드리지 않았고, 21-44~300-499는 원래(TASK-141 원본 시드) 값이 우연히 공식 UPS Rate Guide와 일치, 500-999·1000+는 원본 시드 자체가 손상값(300-499 대비 1/60 수준). [IMP-158] 참조.

## [IMP-158] WW_SAVER_NONDOC weight_tier_rates 500kg+ 구간 판매가 손상값 + WW_EXPEDITED Z5 자체 오기 1건

- **발견 경위**: 사용자 요청으로 "비서류 20kg 초과 화물 처리 로직이 원본 문서(UPS 운임 및 부가서비스.pdf)와 부합하는지" 전수 검증 중 발견. `zen_ups_weight_tier_rates`를 Zone×상품별로 PDF의 "20 kg 초과 화물(kg당 가격)" 5구간(21-44/45-70/71-99/100-299/300 and above) 표와 직접 대조.
  1. **WW_SAVER_NONDOC, Zone 2~10, tier_min_kg IN (500, 1000)**: `price_per_kg_selling`이 같은 Zone의 300-499 구간 대비 약 1/60 수준(예: Z6 300-499=42,000원/kg인데 500-999=673.20원/kg, 1000+=650.25원/kg). PDF는 300kg 이상을 단일 구간("300 and above")으로 취급하므로 300-499=500-999=1000+ 여야 정상. Zone 1만 정상(20260809000000에서 이미 재작성됨). `price_per_kg_cost`는 전 구간 정상 — selling만 손상. IMP-149/150이 "실측 반영"으로 오기재했던 부분의 정정.
  2. **WW_EXPEDITED, Zone 5, tier_min_kg=45(45-70kg)**: `price_per_kg_selling`=28,500원/kg으로 저장되어 있으나 PDF 원본은 28,200원/kg(21-44 구간과 동일 값을 45-70에도 실수로 복사). 이번 세션 본인이 작성한 `20260809020000` migration 858/867행의 자체 오기 — 다른 Zone은 전부 21-44=45-70 값이 동일해서 복붙해도 맞았는데, Zone5만 UPS 카드상 두 구간 값이 다름(28,500 vs 28,200)을 놓침.
- **현재 상태**: 두 건 모두 수정 전. ①은 500kg 이상 단일 SAVER_NONDOC(비서류) 발송물 견적 시 판매가가 정상가의 약 1.6%로 계산되는 심각한 과소청구 위험(원가는 정상이라 역마진 확정). ②는 Zone5·45~70kg 구간에서만 kg당 300원 과다청구(경미).
- **임시 조치**: 없음 — WW_SAVER_NONDOC 500kg 이상 단일 발송 견적/주문 등록은 수기로 우회 검증 필요.
- **목표 구현**: DELETE+INSERT 또는 UPDATE migration으로 (1) WW_SAVER_NONDOC Zone2~10의 tier_min_kg 500/1000 `price_per_kg_selling`을 해당 Zone의 300-499 값과 동일하게 정정, (2) WW_EXPEDITED Zone5 tier_min_kg=45 `price_per_kg_selling`을 28,200으로 정정. 수정 후 `zen_ups_weight_tier_rates` 전체에 대해 "300-499 = 500-999 = 1000+" 불변식을 DO-block으로 검증.
- **관련 파일**: `supabase/migrations/20260719000200_sntl_saver_selling_price.sql`(①원인 추정), `supabase/migrations/20260809020000_ups_export_selling_price_and_missing_cost_rows.sql:858,867`(②원인), `docs/80_RawData/20260609 SNTL 자료/UPS 운임 및 부가서비스.pdf`(p.19,20 대조 근거)
- **예상 공수**: 0.2 MD
- **우선순위**: High — ①은 실제 주문 발생 시 즉시 매출 손실로 이어지는 데이터 결함
- **상태**: ⬜ 미착수 (분석·보고만 완료, 수정은 사용자 지시 대기)

## [IMP-151] `getMaxAllowedZoneDiscount`가 Zone 내 전 상품(더미 포함)을 함께 검사 — 현재 모든 Zone에서 허용 할인율 0%로 계산됨 — ✅ 해결 완료

- **발견 경위**: SNTL→Sub-Agency 실 할인율(75%) 등록(2026-07-19) 전, 실제 `upsertAgencyPricingPolicy` 서버 액션으로 등록 가능한지 확인하는 과정에서 `src/lib/ups/discount-guard.ts:getMaxAllowedZoneDiscount()`를 직접 재현해봄. 이 함수는 대상 Zone에 속한 **모든 상품**(`zen_ups_base_rates`/`zen_ups_weight_tier_rates`/`zen_ups_freight_minimums`)의 `1 - cost/selling` 비율 중 **최솟값**을 최대 허용 할인율로 반환하는데, WW_SAVER_*는 오늘 실측 원가/판매가로 교체됐지만 WW_EXPRESS_*/WW_EXPEDITED/WW_FLIGHT는 아직 더미 판매가 그대로라 두 값의 스케일이 맞지 않아(예: 실측 원가 20만원대 vs 더미 판매가 5천원대) `1-cost/selling`이 -4~-5(=-400%~-500%) 수준으로 나옴. 그 결과 전 Zone에서 `Math.max(0, minRatio)`가 **0%**로 계산됨.
- **현재 상태**: 지금 이 상태로 Admin/SUB_ADMIN이 실제 화면(`/admin/ups-rates`)에서 `zen_agency_pricing_policies`에 **어떤 할인율을 입력해도 "할인율이 원가 마진을 초과합니다. 최대 허용: 0.0%"로 전부 거부**됨. SNTL→Sub-Agency 75% 정책은 이 가드를 우회해 DB에 직접 등록함(seed-local.ts, 커밋 a352b5bc) — 실제 UI로는 지금 등록 불가능한 상태.
- **임시 조치**: 없음(DB 직접 등록으로 회피)
- **목표 구현**: `getMaxAllowedZoneDiscount`가 Zone 전체가 아니라 **호출 시 지정된 특정 상품(들)만** 검사하도록 수정하거나(예: agency가 실제 취급하는 product_id 목록을 파라미터로 받음), 최소한 WW_EXPRESS_*/WW_EXPEDITED/WW_FLIGHT의 실측 판매가가 채워질 때까지(IMP-150)는 이 이슈가 자동 해소되지 않으므로 임시 방편으로 로직을 조정할지 결정 필요
- **관련 파일**: `src/lib/ups/discount-guard.ts`, `src/app/actions/ups/rates-mutation.ts:upsertAgencyPricingPolicy`
- **예상 공수**: 0.3 MD
- **우선순위**: High — 지금 이 상태로는 SUB_ADMIN 기능(Issue #605) 자체를 실제 화면에서 쓸 수 없음
- **상태**: ✅ 해결 완료 — **TASK-190(Issue #614), 2026-07-20.** PR#615 Aiden 승인·머지(`f0b4629e`), 실제 CI PASS(644/644), Issue #614 Close. 단, 수정 대상이었던 `upsertAgencyPricingPolicy`/`upsertShipperZoneDiscounts`가 실제 화면에서 호출되지 않는 죽은 코드였음이 밝혀져, 진짜 문제(예약 요금 시스템에 마진 검증 자체가 없음)는 Team B에 Issue #616으로 별도 이관됨. (2026-07-21 Aiden 정정 — 이 문서가 갱신 안 된 채 남아있어 Riley에게 중복 배정할 뻔함, 재발 방지 위해 기록)

## [IMP-152] SNTL→Sub-Agency 할인율(75%)은 비서류 기준 대표값 — 서류(0%)와 구분 안 됨

- **발견 경위**: `UPS 특송 요금 정보.xlsx`("수출_Express SAVER" 시트) 1블록(SNTL 공급가) vs 2블록(UPS 공식가) 전 Zone·전 중량 대조 결과, 비서류는 정확히 75.00%(편차 0), 서류는 정확히 0% 할인으로 확인(2026-07-19). `zen_agency_pricing_policies`는 상품 구분이 없어(Issue #605에서 이미 논의 중인 gap과 동일 원인) 물량 비중이 큰 비서류 기준 75%만 등록함.
- **현재 상태**: SNTL Sub-Agency Test의 서류 주문은 실제로는 0% 할인이어야 하는데 시스템상 75% 할인이 적용되어, Sub-Agency 원가가 실제보다 낮게(유리하게) 계산됨 — 역마진 방향은 아니나 실제 정산액과 차이가 남.
- **임시 조치**: 없음
- **목표 구현**: Issue #605(product_id 세분화 논의)의 해결책 적용 시 함께 반영
- **관련 파일**: `scripts/seed-local.ts:seedSntlAgency`, Issue #605
- **예상 공수**: Issue #605에 포함
- **우선순위**: Medium — 현재는 SNTL Sub-Agency Test가 데모 조직이라 실거래 영향 없음
- **상태**: ⬜ 미착수 (Issue #605 해결에 종속)

---

## [IMP-153] CI `supabase db reset` 시 `authenticated`/`anon` 롤 기본 테이블 GRANT 누락

- **발견 경위**: Issue #671(DEF-117) 재작업(PR#719, TASK-B-188) 중 로컬 DB 기반 실제 검증 테스트가 CI에서 3라운드 연속으로 다른 테이블(`zen_orders`→`zen_ups_labels`→`zen_profiles`)에서 `permission denied for table ...` 에러로 실패. 로컬(누적된 개발 DB)에는 `authenticated` 롤에 대한 전체 GRANT가 이미 존재해 문제가 드러나지 않았음.
- **현재 상태**: `zen_orders`/`zen_order_packages`/`zen_ups_labels`/`zen_ups_label_errors`/`zen_profiles` 5개 테이블은 이번에 명시적 `GRANT` 문을 추가해 해결(`supabase/migrations/20260722130000_def117_order_packages_agency_rls_v2.sql`). 하지만 이 5개는 우연히 이번 작업에서 걸린 테이블일 뿐 — 같은 이유로 GRANT가 누락된 다른 테이블이 더 있을 가능성이 높음. 이미 `20260622000000_fix_service_role_grants.sql`(TASK-B-017)에서 `service_role`에 대해 동일한 유형의 문제를 겪고 여러 테이블에 걸쳐 고친 전례가 있음 — 이번엔 `authenticated`가 빠진 케이스.
- **근본 원인 추정**: 이 프로젝트의 로컬/실 Supabase 인스턴스는 프로젝트 최초 생성 시점에 플랫폼이 스키마 단위로 `anon`/`authenticated`/`service_role`에 기본 권한을 부여했을 가능성이 높음(마이그레이션 파일이 아니라 프로젝트 부트스트랩 단계). CI의 `supabase db reset`(마이그레이션만 순서대로 재생함)은 이 부트스트랩 단계를 재현하지 못해, 명시적으로 GRANT를 문서화하지 않은 테이블은 전부 CI에서만 누락됨.
- **목표 구현**: 테이블 하나씩 발견될 때마다 땜질하는 대신, `ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO authenticated;`(및 필요 시 `anon`) 류의 스키마 단위 일괄 마이그레이션을 신설해 근본 해결. 단, INSERT/UPDATE/DELETE는 테이블별 필요 여부가 다르므로 SELECT만 일괄 적용하고 나머지는 기존처럼 개별 GRANT 유지 검토 필요.
- **관련 파일**: `supabase/migrations/20260622000000_fix_service_role_grants.sql`(선례), `supabase/migrations/20260722130000_def117_order_packages_agency_rls_v2.sql`(이번 임시 대응)
- **예상 공수**: 0.5 MD (원인 조사는 이미 완료, 일괄 마이그레이션 작성 + 전체 회귀만 필요)
- **우선순위**: Medium — 매번 실 DB 검증 테스트를 추가할 때마다 반복적으로 재발할 가능성이 높아 선제 조치 가치가 있으나, 당장 기능 장애는 아님
- **상태**: ⬜ 미착수 — Issue #790 등록 완료, Team B 배정 대기 (2026-07-24)

---

## [IMP-154] UPS 라벨 회수(`removeorder`) — SHXK 실패가 조용히 삼켜짐, 회수 성공 여부를 신뢰할 수 없음

- **발견 경위**: DEF-125(스냅샷 캐시) 논의 중 "배송정보(Zone/국가) 변경 시 오더 재생성" 설계안이 나오면서, "재생성 전 UPS 라벨 회수 절차·인터페이스가 실제로 존재하는가"를 Edward 지시로 확인. `cancelUpsRegistration()`(`src/app/actions/operations/ups-labels.ts:429-502`)이 SHXK API `removeorder(referenceNo)`(`src/lib/shxk/order.ts:90-98`)를 실제로 호출하는 것은 확인됨(mock 전용 아님, 진짜 carrier 연동). 다만 코드를 직접 읽어보니 `removeRes.success === 0`(SHXK 측 회수 실패)일 때 `logger.warn()`으로 **로그만 남기고** 이후 로직을 그대로 진행 — 내부 `zen_ups_label_documents`/Storage 파일/`zen_ups_labels` 행을 전부 지우고 무조건 `{ success: true }`를 반환함. 즉 **UPS가 실제로 회수를 거부해도 화면에는 항상 "성공"으로 표시됨.**
- **현재 상태**: 회수 가능 여부는 호출부(`undoUpsRegistration()`, `warehouse.ts:518-541`)에서 오더 상태가 `PACKED`일 때만 허용하도록 막혀있으나, 이건 내부 DB 상태 체크일 뿐 UPS/SHXK 측 실제 배송 진행 상태(`gettrack`)는 전혀 조회하지 않음 — UPS가 이미 픽업/스캔한 이후에도 내부적으로는 `PACKED` 상태로 남아있으면 취소 버튼이 그대로 노출되고, 실패해도 성공으로 보고됨. TASK-B-182(Issue #695)에서 이 함수 주변 정리(다중 라벨 삭제·FK CASCADE·Storage 정리·AGENCY RLS DELETE 정책)를 이미 했지만, `removeorder` 실패를 삼키는 부분 자체는 손대지 않고 그대로 남아있음(범위 밖으로 처리됨, 별도 인지된 리스크로 문서화되어 있지도 않음).
- **왜 지금 중요한가**: "배송정보 변경 시 라벨 회수 후 기존 오더 폐기·재오더 처리"라는 새 설계(DEF-125/Issue #725 연계)가 이 함수의 성공 신호를를 그대로 믿고 진행하면, **UPS 쪽에서 실제로는 회수가 안 된 상태에서 내부적으로만 폐기 처리되어, 이미 배차된 UPS 화물이 그대로 나가는데 시스템상으로는 신규 오더만 잡히는 불일치(중복/유령 배송)가 생길 수 있음.**
- **임시 조치**: 없음 — 현재 로직 그대로 사용 중
- **목표 구현**: (1) `removeRes.success === 0`일 때 예외를 던지거나 명확한 실패 응답을 반환해 호출부가 실제로 실패를 인지하도록 수정, (2) 가능하면 회수 전/후 `gettrack`으로 UPS 측 실제 처리 상태를 확인하는 검증 단계 추가, (3) 배송정보 변경→재오더 설계를 실제 구현할 때는 이 함수의 반환값을 신뢰하지 말고 별도 확인 로직을 두거나, 이 IMP 해결을 선행 조건으로 삼을 것
- **관련 파일**: `src/app/actions/operations/ups-labels.ts` (`cancelUpsRegistration`, `voidUpsLabel`), `src/lib/shxk/order.ts` (`removeorder`), `src/app/actions/operations/warehouse.ts` (`undoUpsRegistration`)
- **예상 공수**: 0.5~1 MD (에러 전파 수정은 작으나, gettrack 검증 추가 시 커짐)
- **우선순위**: High — DEF-125 배송정보 재생성 설계가 이 기능에 의존하므로, 그 설계를 실제 구현하기 전에 반드시 해결 필요
- **담당**: **Team B** — `git log`로 확인 결과 `ups-labels.ts`/`shxk/order.ts` 전체 커밋 이력(27건)이 Team B(Baker/Dave/Mike)이며, 이 취소 로직 주변을 이미 다룬 TASK-B-182(Issue #695)도 Baker 작업. Team A 파일 소유권 범위 밖으로 판단(Edward 지적, 2026-07-24) — GitHub Issue #788로 Team B에 정식 이관
- **상태**: ⬜ 배정 완료 — TASK-B-211(Baker), Jaison이 SHXK 5개 함수 전체 실패처리 조사 완료(removeorder 2곳만 결함, 나머지는 정상) 후 착수 지시 (2026-07-26)

---

## [IMP-155] Agency→Shipper 할인율 역전으로 인한 역마진 — 시스템적 방지 장치 없음 (Issue #717 후속)

- **발견 경위**: Issue #717(SNTL 원가 Matrix 구조 논의, 2026-07-23) 결론에서 "역마진 방지는 시스템적 조치 아닌 운영 측면으로 관리, 시스템적 방지는 추후 별도 기능 개선 건으로 진행"으로 종결했으나, 실제로 `scratch/post_launch_improvements.md`에는 등록이 누락되어 있었음(Edward 확인, 2026-07-24).
- **문제 구조**: SNTL 가격 체계는 비계층적 — `zen_agency_pricing_policies`(Admin→Agency 할인율)와 `zen_agency_shipper_zone_discounts`(Agency→Shipper 할인율)가 각각 독립적으로 같은 루트 `selling_price`를 기준으로 계산됨(`margin = selling_price × (agency_discount_rate − shipper_discount_rate)`). Agency 자신이 Admin으로부터 받는 할인율보다 **Shipper에게 더 높은 할인율을 실수로 등록하면 마진이 음수(역마진)가 됨**.
- **현재 코드 상태**: `upsertShipperZoneDiscounts()`(`src/app/actions/agency/zone-discounts.ts:65`)가 `getMaxAllowedZoneDiscount()`(`src/lib/ups/discount-guard.ts`)로 상한 검사를 하긴 하나, 이 함수는 **Zone 전체의 절대 원가/판매가 비율**(플랫폼 cost_price 기준 최솟값)만 검사할 뿐, **해당 Agency 자신의 할인율 대비** 초과 여부는 전혀 확인하지 않음 — 즉 지금 코드는 "역마진 방지"가 아니라 "플랫폼 원가 이하로는 못 팔게"라는 다른 목적의 가드임. 실제 예약 요금 시스템(`src/app/actions/ups/pricing-schedule.ts`, Issue #391/#616)에는 할인율/마진 검증 로직 자체가 전혀 없음(grep 결과 0건).
- **현재 상태**: 시스템적 방지 없이 운영자가 등록 시점에 주의하는 것으로만 관리 중(Edward 승인, Issue #717 종결 코멘트 참고).
- **임시 조치**: 없음
- **목표 구현**: `upsertShipperZoneDiscounts()`(및 필요 시 Agency↔Sub-Agency 계층에도 동일 로직 확장)에 "등록하려는 shipper_discount_rate가 해당 agency_org_id의 현재 agency_discount_rate를 초과하면 저장 거부" 검증을 추가. `getMaxAllowedZoneDiscount`와는 별개의 신규 가드 함수로 구현 권장(기존 함수의 책임과 섞지 않음).
- **관련 파일**: `src/app/actions/agency/zone-discounts.ts`, `src/lib/ups/discount-guard.ts`, `src/app/actions/ups/pricing-schedule.ts`, Issue #717
- **예상 공수**: 0.5 MD
- **우선순위**: Medium — 현재는 운영자 인지로 관리 중이라 당장 장애는 아니나, Agency 수·Shipper 수가 늘어날수록 수작업 관리 리스크 증가
- **상태**: ✅ 완료 — TASK-208(D_Kai) Aiden 승인·develop 병합 완료(PR#797), Issue #791 Close (2026-07-24)

---

## [IMP-156] IN_TRANSIT→DELIVERED 자동전환이 하루 1번 폴링에만 의존 — 정산서 확정 연동안은 순환의존으로 불가

- **발견 경위**: Issue #607 UPS 전용 Order Detail 화면(TASK-189) 트래킹 구조 검토(Edward 지시, 2026-07-24) 중 확인. 내부 오더 상태(`REGISTERED→...→IN_TRANSIT`)는 전부 직원 수동 액션으로 전환되며(예: `IN_TRANSIT`은 `warehouse.ts:601` "출고확정처리"), **`DELIVERED`로의 전환만 유일하게 UPS 신호(SHXK `gettrack`)에 의존**함. 그런데 이 신호가 `vercel.json` 확인 결과 **하루 1번**(`ups-tracking-poll`, 매일 15:30 UTC) 크론에만 의존하고, 온디맨드 새로고침 UI/버튼이 코드베이스 전체에 전무함(`pollTracking` 참조 컴포넌트 0건).
- **검토된 대안과 기각 사유**: Edward가 "UPS 정산서(사후청구) 확정 시점에 DELIVERED로 전환"하는 방식을 제안했으나, 코드 확인 결과 **순환 의존 발견** — `recordUpsActualCharges()`(`src/app/actions/finance/ups-actual-charges.ts:37`)가 이미 `order.status === 'DELIVERED'`를 **선행 조건**으로 강제함("오더가 배송 완료(DELIVERED) 상태일 때만 실제 청구 요금을 입력할 수 있습니다"). 검색 화면(같은 파일 295·329행)도 DELIVERED 오더만 조회 대상. 즉 "정산서 확정→DELIVERED 전환"을 그대로 적용하면 정산 처리에 DELIVERED가 먼저 필요한데 DELIVERED는 정산 처리가 끝나야 되는 데드락 발생. 추가로 배송완료 알림 이메일(`src/lib/notifications/email.ts`/`notifications.ts`)도 이 전환 시점에 걸려있어, 전환이 정산서 도착 시점(통상 배송 후 수일~수주, "사후청구"라는 명칭 자체가 이를 반영)까지 밀리면 화주 알림도 그만큼 늦어져 현재(하루 1회 폴링)보다 오히려 더 나빠질 수 있음.
- **현재 상태**: 하루 1회 폴링 그대로 유지 중. 정산서 연동안은 채택하지 않음(순환의존 미해결).
- **임시 조치**: 없음
- **목표 구현**: (1) 폴링 주기를 하루 1회보다 단축(예: 몇 시간 간격) 검토, (2) 온디맨드 새로고침 버튼(단건 오더 대상 `pollTracking` 직접 호출) 추가 검토, (3) 만약 정산서 연동 방향을 계속 고려한다면 `recordUpsActualCharges()`의 DELIVERED 선행조건을 먼저 완화(예: IN_TRANSIT에서도 입력 허용)하는 별도 설계 결정이 선행되어야 함 — 이 경우 "정산서가 배송완료를 증명한다"는 전제 자체의 타당성(배송 안 됐는데 청구서만 먼저 오는 경우 가능성)도 함께 검토 필요
- **관련 파일**: `src/app/api/cron/ups-tracking-poll/route.ts`, `vercel.json`, `src/lib/shxk/tracking.ts`, `src/app/actions/finance/ups-actual-charges.ts:37`, `src/lib/notifications/email.ts`
- **예상 공수**: 폴링 주기 단축은 0.2 MD(단순 스케줄 변경), 온디맨드 새로고침 추가는 0.5 MD, 정산서 연동 방향은 선행 설계 결정 필요로 별도 산정
- **우선순위**: Medium — 현재도 자동 전환은 동작하나(최대 24시간 지연), 정산/청구 트리거 지연에 영향
- **상태**: ✅ 부분 완료 — (2) 온디맨드 새로고침 버튼(`checkRealtimeUpsTrackingAction`) + Agency 소속 오더 한정 수동 DELIVERED 권한(ZenUI 모달, 사유 필수, `manuallySetOrderDeliveredAction`) 조합으로 **TASK-209(Issue #794, Riley, PR#802) develop 병합 완료** (2026-07-24). (1) 폴링 주기 단축은 범위 밖, 별도 검토 필요. (3) 정산서 연동안은 순환의존으로 기각(위 내용 참고)

### 예외 코드 처리 — 조치 불가, 별도 기록만 유지

UPS 배송 확인 에러/예외 상태 코드(배송실패·반송·통관보류 등) 처리는 SHXK 측 전체 상태 코드표가 문서화되어 있지 않아(코드베이스·문서 전체에서 실제 다뤄지는 코드는 `NT`/`DL` 2개뿐, `docs/80_RawData/Phase8_UPS_API_리서치_결과.md` 확인) **현재로선 조치 불가능**(Edward 확인, 2026-07-24). SHXK 측에 전체 코드표를 확인받기 전까지는 착수 대상에서 제외 — TASK-209 범위에도 포함하지 않음.

## [IMP-157] createOrder()의 agency_org_id/예상운임 스냅샷 생성이 role==='AGENCY_SHIPPER' 문자열에만 의존 — **[2026-08-09 정정] 대리점 소속 화주뿐 아니라 비대리점 직접 화주 전체가 동일하게 누락됨(Critical), DEF-B-035/Issue 등록·TASK-B-258 배정**

- **발견 경위**: JSJung 요청으로 "화주 계정(`shipper-a@example.com`)으로 입력된 오더가 agency@zenith.kr에서 검색이 안 됨" 재현·근본원인 분석 중 발견. `shipper-a@example.com`(role: `CORPORATE`)을 `agency@zenith.kr` 소속으로 `zen_agency_shippers`에 연결한 뒤 UPS 오더 3건(`ZEN-2026-000004/5/6`)을 등록했으나, 전부 `agency_org_id`가 NULL로 남아 대리점 세션(RLS 정책 `agency_shipper_select_own_orders`: `agency_org_id = 자기 org_id`)에서 조회 자체가 안 됨.
- **근본 원인**: `createOrder()`(`src/app/actions/operations/orders.ts:121-146`)가 `agency_org_id` 조회(121행)와 UPS 예상운임 스냅샷 생성(`saveOrderRateSnapshot()` 호출, 146행) 둘 다 `profile.role === USER_ROLES.AGENCY_SHIPPER`(문자열 완전일치)로만 게이트됨. 그러나 대리점 소속 여부는 role이 아니라 `zen_agency_shippers` 테이블(role 무관)로 관리되는 별개의 관계 — role이 `CORPORATE`/`INDIVIDUAL` 등이어도 실제로는 대리점에 소속될 수 있는데, 이 코드는 그 케이스를 전혀 감지하지 못함.
- **부수 피해(더 심각)**: 같은 조건문 때문에 **UPS 예상운임 스냅샷(`zen_order_rate_snapshots`) 생성 자체가 통째로 스킵**됨 — role이 AGENCY_SHIPPER가 아닌 대리점 소속 화주가 등록한 UPS 오더는 예상운임이 전혀 계산되지 않은 채로 남음(ups-detail 화면 전체 공란, agency/shipper 인보이스용 platform breakdown 데이터 부재).
- **[2026-08-09 정정 — 범위 확대, Critical로 재분류]**: JSJung의 "admin 매입/매출이 산정되고 있나요?" 질문에 답하며 재검토한 결과, 위 서술은 문제를 "대리점 소속인데 role이 다른 케이스"로만 좁게 기술하고 있었으나 **실제로는 훨씬 넓은 범위**를 덮는 문제임을 확인:
  - 146행 조건은 `role === AGENCY_SHIPPER`가 **아니면 무조건** 스킵 — 대리점 소속 여부와 무관하게, **대리점과 전혀 관계없는 순수 직접 화주(SHIPPER/CORPORATE/INDIVIDUAL)가 등록한 UPS 오더도 전부 스냅샷이 생성되지 않음.**
  - `zen_order_rate_snapshots`가 없으면 `SettlementEngine.calculateOrderCosts()`(UPS 분기, `settlement.ts:71-73`)가 `"예상운임 스냅샷이 없습니다"` 에러로 즉시 실패 → `zen_order_costs`(매출 원장) 생성 불가 → `InvoiceGenerator.generateInvoice()`도 연쇄 실패 → **해당 오더는 인보이스 생성 자체가 불가능**.
  - `order-revenue-cost.ts`의 ADMIN 매입(`platform.totalCostPrice`)·매출 폴백(`platform.totalSellingPrice`) 모두 이 스냅샷에서 읽으므로, 스냅샷이 없으면 매입/매출 화면에서도 완전히 0으로 표시됨.
  - 이 경로가 살아나는 유일한 우회로는 창고 입고 시 실측 수정(`applyPackageMeasurements`, role 무관하게 동작)뿐인데, 이는 담당자가 실제로 치수를 재입력했을 때만 발동하는 조건부 경로라 보장되지 않음.
  - 현재 DB의 UPS 오더 8건 전부 대리점 소속이라(비대리점 직접 오더 0건) 이 경로가 실제로 한 번도 검증된 적이 없었음.
- **현재 상태**: 과거(대리점 소속 3건) — JSJung 요청으로 코드 수정 대신 **데이터 백필**만 처리(`agency_org_id`·`zen_order_rate_snapshots` 3건 모두 직접 재현해 생성). **비대리점 직접 화주 케이스는 백필 대상도 아니었고 여전히 미해결.**
- **임시 조치**: 없음 — 비대리점 직접 화주의 UPS 오더는 지금도 등록 시점에 스냅샷이 생성되지 않음.
- **목표 구현**: `createOrder()`의 두 조건문에서 `profile.role === 'AGENCY_SHIPPER'` 게이트를 제거. `agency_org_id` 설정은 `zen_agency_shippers`에 `shipper_org_id = profile.org_id`인 활성 행이 있는지로 판단(대리점 소속이면 설정, 없으면 null 유지 — `estimateUpsFreight`가 `agencyOrgId` 미전달 시 `{agency:null, shipper:null}`을 정상 반환하므로 안전). 예상운임 스냅샷 생성(`saveOrderRateSnapshot`)은 **role/대리점 소속 여부와 무관하게 UPS 오더면 항상 호출**하도록 변경.
- **관련 파일**: `src/app/actions/operations/orders.ts:121-148`, `src/lib/finance/settlement/settlement.ts:71-73`, `src/app/actions/finance/order-revenue-cost.ts`
- **예상 공수**: 0.5 MD (조건 로직 변경 + 비대리점 직접화주 회귀 테스트 신설 + 기존 대리점 케이스 되돌리기 검증)
- **우선순위**: **Critical** — 대리점을 거치지 않는 모든 직접 UPS 화주 오더가 예상운임 산정·매입/매출 집계·인보이스 발행까지 전부 불가능한 상태. DEF-B-035로 별도 등록, GitHub Issue + TASK-B-258 배정 완료(아래 참조).

## [IMP-159] UPS 기타 부가요금(otherChargeIds) 배선 누락 — SATURDAY 유류할증 적용 플래그 확인 필요

- **발견 경위**: 사용자 요청으로 "유류할증료·급증 수수료 적용 로직" 검증 중 `src/app/actions/ups/freight.ts`에서 `EstimateUpsFreightInput.otherChargeIds`가 인터페이스에는 정의돼 있으나 실제로는 어디서도 읽히지 않고, `computeUpsFreight()` 호출부(freight.ts:209)에 `otherCharges: []`가 항상 하드코딩되어 있음을 확인. `grep -rn otherChargeIds src`로 전수 확인한 결과 이 필드를 실제로 채워서 호출하는 caller가 **코드베이스 전체에 0건**(타입 선언 2곳 외 전무).
- **현재 상태**: `zen_ups_other_charges`에 등록된 DDP/DDU/RESI/SATURDAY/SURGE(Peak Season)/INSURANCE 등은 incoterms나 사용자 선택과 무관하게 **어떤 오더에도 실제로 계산에 포함된 적이 없음**(전부 죽은 경로). 유일한 예외는 `OVERSIZE`— 이건 `computeUpsFreight()` 내부에서 치수 기반 `oversizeApplied` 판정 시 별도 경로로 강제 포함되므로 정상 동작.
  - 부수 확인: PDF("UPS 운임 및 부가서비스.pdf" p.6~7)의 "토요일 처리 수수료/토요일 배송 서비스" 문단 바로 아래 "*유류 할증료가 부과됩니다." 각주가 있어 SATURDAY도 유류할증 대상으로 보이는데, DB `zen_ups_other_charges.SATURDAY.fuel_surcharge_applicable = false`로 저장돼 있음. 다만 이 PDF는 2단 레이아웃이라 각주가 정확히 어느 항목까지 걸리는지 텍스트 추출만으로는 100% 단정하기 어려워 **재확인 필요**(원본 PDF 육안 확인 권장)로 표시.
- **임시 조치**: 없음 — 현재 어차피 otherChargeIds 배선이 죽어있어 이 플래그 값 자체가 실사용에 영향 없음(SATURDAY가 선택돼도 반영 자체가 안 됨).
- **목표 구현**: (1) 오더/견적 화면에서 DDP/DDU/RESI/SATURDAY 등 부가요금을 실제로 선택 가능하게 할 계획이 있다면 `estimateUpsFreight`가 `input.otherChargeIds`로 `zen_ups_other_charges`를 필터링해 `otherCharges`에 채워 넣도록 배선 추가, (2) SATURDAY의 `fuel_surcharge_applicable` 값은 원본 PDF 육안 재확인 후 정정.
- **관련 파일**: `src/app/actions/ups/freight.ts:38,167-176,209`, `src/types/ups.ts:184`
- **예상 공수**: 0.5 MD (배선 추가 시) / 0.1 MD (SATURDAY 플래그만 정정 시)
- **우선순위**: Medium — 현재 DDP/DDU 등 부가요금이 주문 화면에서 선택되는 흐름 자체가 없다면 당장 영향 없으나, 향후 해당 UI가 추가되면 바로 매출 누락으로 이어짐

## [IMP-160] `getShipperDailyBillingSummary` 주간/월간 그룹 다중환율 섞임 — 그룹 적용환율이 "마지막 인보이스 값"으로 덮어써짐 (PR #1001 리뷰 발견)

- **발견 경위**: PR #1001(TASK-B-257 환율 관리 기능) Jaison 리뷰(비차단 참고)로 발견. `daily-billing.ts`가 인보이스별 `applied_exchange_rate` 스냅샷을 우선 적용하도록 변경되면서, 같은 그룹(`billed_org_id_periodKey`) 안에 인보이스가 여러 건이고 `periodType='weekly'`/`'monthly'`인 경우 서로 다른 스냅샷 환율이 섞일 수 있음.
- **근본 원인**: `group.appliedExchangeRate`가 매 인보이스 반복마다 덮어써져 **그룹의 마지막으로 처리된 인보이스의 환율값만 남음**(가중평균 아님). 이후 `estimatedBillingAmountUsd = totalBillingAmountKrw / appliedExchangeRate`(`daily-billing.ts:289-290`, PR 미수정 기존 로직)도 그 값 하나로 역산되어 표시되는 "적용환율"·"예상 USD 청구액"이 왜곡될 수 있음.
- **영향 범위**: `daily` 그룹은 같은 날 출고 오더끼리라 영향 작음. `weekly`/`monthly`는 서로 다른 출고확정일 환율이 섞이는 게 정상 시나리오라 왜곡 발생 가능.
- **현재 상태**: PR #1001 범위는 아님(막지는 않음). 신규 테스트(`daily-billing-aggregation.test.ts`)는 "마지막 값 유지" 동작 자체만 검증할 뿐 정합성은 미검증.
- **목표 구현**: 그룹 레벨 적용환율을 (a) 개별 인보이스별 `applied_exchange_rate`를 금액 가중평균하거나 (b) 그룹 대표 1건(예: 가장 큰 금액 인보이스) 기준으로 계산한 뒤 `estimatedBillingAmountUsd`도 동일 기준으로 역산하도록 변경. 그룹 내 환율 불일치 시 가시화(경고 표시)도 검토.
- **관련 파일**: `src/app/actions/finance/daily-billing.ts:289-290` (`getShipperDailyBillingSummary`)
- **예상 공수**: 0.5 MD (집계 로직 변경 + behavioral 테스트 보강)
- **우선순위**: Medium — 표시용(estimated) 왜곡이며 실제 청구액 산정은 인보이스별 스냅샷을 따름

## [IMP-161] `zen_ups_fuel_surcharges` 값 기반 placeholder 제거 로직(DEF-B-042 v2)이 실제 마이그레이션 파일을 검증하지 않고 SQL을 테스트 코드에 복제 — 향후 회귀 미탐지 위험

- **발견 경위**: PR#1038(TASK-B-269 v2, Baker) 리뷰 중 Jaison이 되돌리기 검증으로 발견. `supabase/migrations/20260810140000_ups_fuel_surcharge_real_data.sql` 상단의 `DELETE FROM zen_ups_fuel_surcharges WHERE selling_rate=0.185 AND cost_rate=0.155`(seed placeholder를 주차와 무관하게 값 기준으로 제거하는 핵심 방어선) 한 줄을 실제 파일에서 제거하고 `supabase db reset` → `tests/unit/migrations/defb042-fuel-surcharge-real-data.test.ts` 재실행 → **7/7 그대로 PASS**(직접 재현 확인).
- **근본 원인**: 이 테스트 스위트의 TC-269-01~06은 실제 마이그레이션이 적용된 DB 상태를 조회해 검증하지만(정상), 오늘 날짜(2026-08-10)가 우연히 13주 실데이터 범위의 마지막 주와 일치해서 `ON CONFLICT DO UPDATE`/NULL DELETE+INSERT 로직이 어차피 placeholder를 덮어써 버려 이 방어선의 존재 여부를 구분하지 못함. TC-269-07(신설, 미래주차 시뮬레이션)은 실제 파일을 실행하는 대신 동일 SQL을 테스트 코드 안에 손으로 복제해서 검증 — SQL 마이그레이션은 TS 함수처럼 import해 재사용할 수 없어 나온 불가피한 타협으로 보이나, 결과적으로 실제 파일의 회귀를 탐지하지 못함(PR#1030 Mike의 그림자 테스트와 유사한 유형이나, 이번은 SQL 마이그레이션의 구조적 한계에서 비롯된 경미한 사례).
- **영향 범위**: 현재 PR#1038의 실제 코드는 정확히 구현되어 있음을 직접 확인(머지 차단 사유 아님). 다만 향후 누군가 이 DELETE 줄을 실수로 삭제·수정해도 CI가 못 잡음 — 특히 CI는 매 실행마다 fresh reset이라(R-08-2) 사실상 "최초 부트스트랩" 상황이 매번 재현되는데, 그 시점의 실제 wall-clock 날짜가 13주 범위(2026-05-18~08-10) 밖이면(2026-08-17부터 해당) 즉시 DEF-B-042 원본 버그가 재현됨.
- **현재 상태**: 미수정 — PR#1038은 머지됨(코드 자체는 정확).
- **임시 조치**: 없음(현재 코드가 맞으므로 즉시 위험 없음). 단, 2026-08-17 이후 최초로 이 저장소에서 fresh reset을 수행하는 시점(신규 개발자 온보딩, CI 최초 실행 등)에 `zen_ups_fuel_surcharges`에 placeholder 잔존 여부를 수동 확인 권장.
- **목표 구현**: 시스템 시각을 세션 로컬로 조작 가능한 테스트 기법(예: DB 트랜잭션 내 `SET LOCAL` 트릭 조사, 또는 마이그레이션 파일을 별도 스크립트로 감싸 `psql -f <실제파일>`로 직접 실행 후 상태만 검증하는 방식으로 전환해 "실제 파일 실행" 보장) 도입 검토. 최소한 TC-269-07의 인라인 SQL과 실제 마이그레이션 파일의 해당 구문이 동일한지 diff/hash 비교하는 안전장치라도 추가.
- **관련 파일**: `supabase/migrations/20260810140000_ups_fuel_surcharge_real_data.sql`, `supabase/migrations/20260628000000_ups_seed_data.sql`, `tests/unit/migrations/defb042-fuel-surcharge-real-data.test.ts`
- **예상 공수**: 0.5 MD (테스트 기법 조사 및 재작성)
- **우선순위**: Low — 현재 코드는 정확, 실제 위험은 미래의 실수(회귀)에 대한 탐지 공백일 뿐

## [IMP-162] `zen_agency_shippers` 기반 권한/필터 로직이 "대리점 자가화주" 케이스를 놓치는 패턴이 12개 파일에 산재 (DEF-B-046 발견 중 확인)

- **발견 경위**: DEF-B-046(TASK-B-274) 분석 중 — `warehouse.ts`의 `getAgencyShipperIds()`가 대리점 자기 자신의 org_id를 반환값에서 누락하는 버그를 확인하면서, 동일하게 `zen_agency_shippers` 테이블을 조회해 권한/필터를 구성하는 패턴을 `grep`으로 전수 확인한 결과 아래 12개 파일에도 각각 독립적으로 존재함을 발견:
  ```
  agency/zone-discounts.ts, agency/shipper-link.ts, agency/shippers.ts,
  operations/bulk-orders.ts, operations/orders.ts, operations/tracking.ts,
  finance/shipper-invoices.ts, finance/daily-billing.ts, finance/settlement.ts,
  finance/ups-actual-charges.ts, finance/order-revenue-cost.ts
  ```
- **현재 상태**: 개별 파일 조사 미실시(DEF-B-046은 `warehouse.ts`만 범위로 한정해 수정). 위 12개 파일 각각이 동일한 "대리점 자가화주 오더 누락" 버그를 가지고 있는지, 아니면 애초에 하위 화주 전용 로직이라 자기 자신 포함이 불필요/부적절한 경우인지 파일별로 성격이 다를 수 있어 **일괄 판단 불가** — 개별 검토 필요.
- **임시 조치**: 없음 — `warehouse.ts`만 DEF-B-046으로 수정, 나머지는 미조치.
- **목표 구현**: 12개 파일을 개별 조사해 각각 (a) 대리점 자가화주 오더/케이스를 실제로 다뤄야 하는 컨텍스트인지, (b) 다뤄야 한다면 동일하게 자기 org_id 누락 버그가 있는지 판별 후 필요한 곳만 `warehouse.ts`와 동일한 패턴(`[...downstreamIds, orgId]`)으로 수정. 파일이 많아 1개 Task로 묶기보다 도메인별(agency/*, operations/*, finance/*)로 나눠 별도 Task 채번 권장.
- **관련 파일**: 위 12개 파일 전체(`src/app/actions/agency/`, `src/app/actions/operations/`, `src/app/actions/finance/` 하위)
- **예상 공수**: 1.5~2 MD (파일당 조사 15~20분 + 필요 시 수정·테스트 포함, 파일 수 감안)
- **우선순위**: **High** — `warehouse.ts` 사례처럼 액션 자체를 하드 차단하는 패턴이 다른 파일(특히 finance 정산 관련)에도 있다면 대리점 자가화주 오더의 정산·인보이스 처리 자체가 막혀있을 가능성 있음, 조속한 개별 조사 권장
- **[추가 확인, 2026-08-11]** 이 패턴의 "형제" 사례가 실제 프로덕션 실패로 확인됨 — `zen_ups_labels`의 RLS 정책(SELECT/INSERT/UPDATE/DELETE 4개)이 `zen_agency_shippers` 테이블이 아니라 `zen_orders.agency_org_id` 컬럼을 직접 체크하는 방식으로 동일한 자가화주 누락 버그를 가지고 있었고, JSJung의 실제 UPS 오더 등록 시도(MASTER AIR 계정)가 SHXK API 성공 후 라벨 저장 단계에서 막히는 실패로 나타남 → **DEF-B-049 / TASK-B-278**로 별도 등록·Baker 배정. 이 발견으로 "자가화주 케이스 누락"이 앱 레벨(`zen_agency_shippers` 조회, 이 IMP)뿐 아니라 **DB RLS 정책 레벨**에도 동일 계열로 존재할 수 있음이 확인됨 — 향후 12개 파일 개별 조사 시 관련 RLS 정책까지 함께 점검 권장.

## [IMP-163] TASK-B-278(DEF-B-049) RLS 회귀 테스트가 INSERT 정책 실제 상태를 검증하지 못함 (setupFixture 자가 교정 마스킹)

- **발견 경위**: PR#1057(TASK-B-278) v2 검토 중 — `tests/unit/db/defb049-ups-labels-self-shipper-rls.test.ts`의 `setupFixture()`가 매 describe 블록 `beforeAll`에서 `zen_ups_labels`의 INSERT 정책을 무조건 DROP+CREATE로 "올바른" 상태로 강제 재생성함을 확인. Jaison이 실제 DB의 INSERT 정책만 원래 버그 상태(agency_org_id 단일 체크)로 되돌린 뒤 재실행해도 10/10 그대로 PASS함을 재현(대조군으로 UPDATE 정책을 동일 방식으로 깨봤을 때는 TC-278-03이 정상적으로 FAIL하는 것과 대비).
- **현재 상태**: 미수정 — SELECT/UPDATE/DELETE 3개 정책은 실제 마이그레이션 적용 상태를 제대로 검증하지만, INSERT 정책(이번 DEF-B-049 사고의 정확한 발생 지점 — SHXK 성공 후 라벨 저장 실패)만은 테스트가 스스로 정답을 만들어놓고 검증하는 구조라 실질적 회귀 방어력이 없음.
- **임시 조치**: 없음 — JSJung 지시로 이 상태 그대로 PR#1057 승인·머지 진행(마이그레이션 SQL 자체는 별도로 authenticated 클라이언트 직접 검증 완료, 정확함 확인됨).
- **목표 구현**: `setupFixture()`에서 INSERT 정책을 강제로 DROP+CREATE하는 블록 제거(또는 최소화). CI는 매번 `supabase db reset --yes`로 fresh DB에서 시작하므로 "이전 실행의 되돌리기 테스트 잔여 상태" 문제(주석에 명시된 도입 사유)는 실제로 발생하지 않음 — R-08-2 원칙과도 일치.
- **관련 파일**: `tests/unit/db/defb049-ups-labels-self-shipper-rls.test.ts`
- **예상 공수**: 0.1 MD (블록 제거 + 되돌리기 검증으로 재확인만 하면 됨)
- **우선순위**: Medium — 마이그레이션 자체는 정확함이 별도로 검증됐고 즉각적 장애는 아니나, 향후 `zen_ups_labels` INSERT 정책이 다른 작업으로 실수로 깨져도 회귀 스위트가 못 잡는 사각지대가 남아있음

## [IMP-164] zen_order_items DELETE 정책 부재로 deleteItemsByOrderId()가 사실상 데드코드

- **발견 경위**: DEF-B-056(zen_order_items INSERT 정책 누락) 조사 중 함께 확인 — `zen_order_items`는 DELETE 정책도 전무해 `orderRepo.deleteItemsByOrderId()`가 항상 0행(no-op, 에러도 없음)으로 실행됨을 직접 재현 확인. 현재는 `zen_order_packages`의 정상 DELETE 정책 + `zen_order_items.package_id ON DELETE CASCADE`가 실질적으로 아이템 삭제를 대신 수행하고 있어 겉으로는 문제가 드러나지 않았음(다만 이 캐스케이드 경로 자체가 DEF-B-056의 데이터 소실 메커니즘의 일부).
- **현재 상태**: TASK-B-286(DEF-B-056)에서 INSERT/UPDATE/DELETE 정책을 함께 추가하기로 설계했으므로 DELETE 정책도 그 안에서 함께 해결될 예정 — 이 IMP는 "정책 추가 후 `deleteItemsByOrderId()` 명시적 삭제 호출이 캐스케이드에 의존하지 않고 실제로 동작하는지"를 완료 보고 시 별도로 확인하라는 참고 메모.
- **임시 조치**: 없음(TASK-B-286에서 함께 처리).
- **목표 구현**: TASK-B-286 완료 보고 시 DELETE 정책이 실제로 `deleteItemsByOrderId()`를 동작시키는지(패키지 캐스케이드 없이도 아이템 단독 삭제가 성공하는지) 별도 확인 항목으로 포함.
- **관련 파일**: `src/lib/repositories/order.repository.ts`(`deleteItemsByOrderId`), 신규 마이그레이션(TASK-B-286)
- **예상 공수**: TASK-B-286에 포함(추가 공수 없음, 검증 항목 1개 추가 수준)
- **우선순위**: Low — TASK-B-286에 이미 포함될 예정이라 별도 착수 불필요, 완료 보고 누락 방지용 기록

## [IMP-165] 오더 등록 폼 "화주명" 토글 — 개인 화주(isIndividual) 수정 모드 초기값 판정에 잠재 레이스 컨디션

- **발견 경위**: PR#1101(TASK-B-295, 화주명 자유 입력) 검토 중 코드 리딩으로 확인. `OrderRegistrationForm.tsx`의 화주명 토글 초기화 `useEffect`가 수정 모드에서 `defaultValues.shipper_name`(저장된 값)과 `autoShipperName`(현재 파생값)을 비교해 다르면 `'manual'`로 전환하는데, 되돌리는(`'auto'`로 복귀) 분기가 없음. `affiliation`은 비동기로 로드되므로 초기 렌더 시점엔 `autoShipperName`이 아직 확정되지 않은 값(개인 화주의 경우 `affiliation?.userName`이 필요하지만 `affiliation`이 null이라 빈 값)을 잠깐 가질 수 있고, 이 타이밍에 `saved !== autoShipperName`으로 잘못 판정되면 이후 `affiliation`이 로드돼 `autoShipperName`이 실제로는 `saved`와 일치하게 되어도 토글이 계속 `'manual'`로 고정됨. 법인 화주는 `shippers.find(s => s.id === shipper_id)?.name` 폴백이 있어 초기 렌더에도 값이 대체로 맞아 문제가 드러나지 않지만, 개인 화주(`isIndividual`)는 이 폴백이 실질적으로 작동하지 않을 가능성이 있음.
- **현재 상태**: 실제 재현은 못했음(개인 화주 계정으로 직접 재현 시도 안 함) — 코드 리딩 기반 잠재 이슈. `shipper_name` 저장값 자체는 정확하므로 데이터 손실/오염은 없고, 토글 UI 라벨이 "수기입력"으로 잘못 표시되는 코스메틱 문제로 판단해 PR#1101은 반려하지 않고 승인·머지함.
- **임시 조치**: 없음.
- **목표 구현**: 개인 화주 계정으로 `shipper_name`을 별도 입력하지 않은 오더를 수정 화면에서 열어 토글이 "내 정보 사용"으로 정확히 표시되는지 실측 확인. 문제 재현 시 초기화 `useEffect`에 "일치하면 명시적으로 `'auto'`로 복귀"하는 분기 추가(또는 `affiliation` 로딩 완료를 기다린 뒤 1회만 판정하도록 정리).
- **관련 파일**: `src/components/orders/OrderRegistrationForm.tsx`(화주명 토글 초기화 `useEffect`, TASK-B-295)
- **예상 공수**: 0.2 MD (재현 확인 + 필요 시 수정·테스트 1건 추가)
- **우선순위**: Low — 코스메틱 UI 이슈로 데이터 무결성에 영향 없음, 개인 화주 사용 빈도에 따라 우선순위 재검토 가능

## [IMP-166] james 계정 복구 스크립트가 zen_sequences 카운터 미동기화 → 신규 오더 order_no 충돌 재발

- **발견 경위**: 2026-08-17, PR#1155 검토 과정의 `supabase db reset`으로 로컬 DB가 초기화된 후 `scratch/restore-james-zen007-full.ts`로 `user-a@example.com` + ZEN-2026-000007 오더를 복구. 이후 JSJung이 `/orders/new`에서 신규 오더 등록 시 `duplicate key value violates unique constraint "zen_orders_order_no_key"` 오류 보고. 원인: 복구 스크립트가 `zen_orders.order_no = 'ZEN-2026-000007'`을 직접 INSERT하지만, 채번 테이블 `zen_sequences`(prefix='ZEN', year='2026')의 `last_value`는 seed 값(6)에 머물러 있어, 다음 `get_next_order_sequence()` 호출 시 6→7로 증가하며 동일한 'ZEN-2026-000007'을 재발급 → 충돌.
- **현재 상태**: 즉시 조치 완료 — `zen_sequences` 테이블의 ZEN/2026 `last_value`를 7로 수동 보정. `restore-james-zen007-full.ts`에도 7단계(시퀀스 동기화: 복원한 order_no의 순번 이상으로 `zen_sequences.last_value`를 upsert)를 추가해 향후 이 스크립트를 재실행해도 동일 문제가 재발하지 않도록 수정함.
- **임시 조치**: 스크립트 자체 수정으로 근본 해결(재현 시 별도 수동 조치 불필요).
- **목표 구현**: (완료) — 스크립트가 이제 자동으로 시퀀스를 동기화하므로 추가 구현 불필요. 다만 이런 유형의 "특정 order_no를 직접 INSERT하는" 복구/시드 스크립트가 이 프로젝트에 더 있다면(예: `scripts/seed-local.ts`) 동일 패턴(시퀀스 카운터 동기화 누락)이 있는지 별도 점검 권장.
- **관련 파일**: `scratch/restore-james-zen007-full.ts`, `zen_sequences` 테이블, `public.get_next_order_sequence()`
- **예상 공수**: 완료(추가 공수 없음) — `scripts/seed-local.ts` 등 유사 스크립트 점검만 필요 시 0.1 MD
- **우선순위**: Low — 로컬 개발 편의용 복구 스크립트 한정 문제로 프로덕션/CI에는 영향 없음(R-08-2 참고: CI는 매번 fresh reset이라 이 시나리오 자체가 발생하지 않음)

## [IMP-167] `zen_exchange_rates` 실환율 시드 데이터 부재 — 비-USD/KRW 통화 변환 시 오적용 위험

- **발견 경위**: TASK-B-317 4단계(PR#1163, 청구확정 팝업) 5차 검토 중 — 기본운임 통화 선택(KRW/USD/HKD)을 검증하기 위해 `db reset` 후 `zen_exchange_rates` 테이블을 직접 조회한 결과 **0건**(어떤 통화쌍도 시드되어 있지 않음)을 확인. `src/lib/finance/exchange-rate.ts`의 `getExchangeRate(base, quote, date, supabase)`는 이 테이블에서 조회 실패 시 요청한 `base`/`quote`와 무관하게 항상 `zen_system_params.EXCHANGE_RATE_USD_KRW`(로컬 값 1350) 파라미터로 폴백함을 소스 직접 확인.
- **영향**: HKD 등 USD가 아닌 통화를 선택해 금액을 입력해도, 실제로는 USD/KRW 환율(1350)이 그대로 적용됨 — HKD 실환율(USD 대비 약 1/7~8 수준, 대략 170~180 KRW/HKD)과 비교하면 **약 7~8배 과다 환산**되는 결과가 나올 수 있음. 이번에 새로 발견됐지만 TASK-B-317 이전부터 있던 `recordUpsActualCost`(Issue #1009, `ups-actual-cost.ts`)의 기존 HKD 환율 조회도 동일하게 영향받고 있었을 것으로 추정 — 로컬 개발 환경 한정 문제인지, 실운영(프로덕션) 환경에도 `zen_exchange_rates` 시드/동기화가 누락돼 있는지는 별도 확인 필요(`/api/cron/exchange-rate-sync`가 존재하는 것으로 보아 운영에서는 주기적 동기화가 되고 있을 가능성이 높으나 미검증).
- **현재 상태**: TASK-B-317 범위 밖으로 판단해 PR#1163은 반려하지 않고 그대로 승인·머지(Mike의 구현 로직 자체는 정확 — `getExchangeRate` 호출 인자·의미는 올바름, 문제는 순수 데이터 부재).
- **임시 조치**: 없음 — 로컬 개발/테스트 시 비-KRW 통화 선택 기능을 사용할 때는 이 한계를 인지하고 사용.
- **목표 구현**: (1) 프로덕션 `zen_exchange_rates`에 HKD/USD 등 실제 사용 통화의 최신 환율이 정상 동기화되고 있는지 확인(`/api/cron/exchange-rate-sync` 로그 점검), (2) 로컬 개발 환경에서도 최소한의 대표 통화(USD, HKD 등) 환율을 `seed_data.sql` 등에 포함해 로컬에서도 정확한 값으로 검증 가능하게 함, (3) `getExchangeRate()`의 폴백 로직 자체를 "항상 USD_KRW로 폴백"이 아니라 "요청 통화쌍에 해당하는 파라미터가 없으면 명확히 에러/경고를 남기거나, 최소한 통화쌍별 폴백 파라미터를 별도로 두는" 방식으로 개선 검토.
- **관련 파일**: `src/lib/finance/exchange-rate.ts`(`getExchangeRate`), `supabase/seed_data.sql`(또는 관련 시드 파일), `src/app/actions/finance/ups-actual-cost.ts`(`recordUpsActualCost`, `recordActualCostAndFinalize`), `src/app/api/cron/exchange-rate-sync`
- **예상 공수**: 0.3~0.5 MD(운영 환경 점검 0.1MD + 로컬 시드 보완 0.1MD + 폴백 로직 개선 검토 0.1~0.3MD)
- **우선순위**: Medium — 로컬 개발 정확성 문제이자, 운영 환경에서도 동일 현상이 있다면 실제 금액 계산 오류로 이어질 수 있어 운영 환경 점검이 선행되어야 함

---

## [IMP-168] `SESSION_IDLE_TIMEOUT_MIN` 관리자 설정값이 실제 세션 타임아웃 로직과 연결되어 있지 않음(고아 설정)

- **발견 경위**: 2026-08-20, Edward의 "Session Timeout이 구현되었는가" 질문에 답하기 위해 코드 확인 중 발견. 실제 세션 유휴 타임아웃은 `src/lib/auth/proxy.ts:84`의 `authGuard()`에 구현되어 있으며(IMP-071), `zen_last_activity` 쿠키 기준으로 유휴 시간을 계산해 초과 시 강제 로그아웃(`supabase.auth.signOut()`) + `/login?reason=timeout` 리다이렉트 처리함 — 이 부분 자체는 정상 동작.
- **현재 상태**: 그런데 실제 타임아웃 값은 `process.env.SESSION_IDLE_TIMEOUT_MIN`(미설정 시 기본 30분)만 읽는다. 반면 `supabase/migrations/20260419130000_create_system_settings.sql`이 만든 `system_settings` 테이블에는 `SESSION_IDLE_TIMEOUT_MIN = '10'`(AUTH 카테고리, "세션 유휴 타임아웃" 라벨)이 시드되어 있어 언뜻 "관리자가 UI에서 조정 가능한 값"처럼 보인다. 하지만 확인 결과 admin 설정 화면(`/admin/settings`, `AdminSettingsClient`)은 이 `system_settings` 테이블이 아니라 이후(2026-04-26) 신설된 별도 테이블 `zen_system_params`(요율·부피계수 등 비즈니스 상수 전용, `SESSION_IDLE_TIMEOUT_MIN` 키 없음)를 사용한다. 즉 `system_settings.SESSION_IDLE_TIMEOUT_MIN` 값은 (1) 어떤 admin UI에도 노출되지 않고, (2) `proxy.ts`의 실제 로직도 이 테이블을 전혀 조회하지 않아 — 이 값을 바꿔도 실제 타임아웃 동작에 아무 영향이 없는 고아(orphan) 설정임.
- **영향**: 기능 장애는 아님(env var 기본값 30분으로 정상 동작 중)이나, 향후 누군가 "세션 타임아웃을 이 화면에서 바꿀 수 있겠지"라고 오인해 `system_settings` 값을 수정해도 실제로는 아무 효과가 없어 혼란을 야기할 수 있음. 또한 시드값(10분)과 실제 기본 동작(30분)이 서로 다른 숫자로 존재해 문서/코드 간 불일치 인상을 줌.
- **임시 조치**: 없음 — 발견만 하고 별도 조치는 하지 않음(Edward 질의응답 과정에서 부수적으로 발견, 본 세션의 작업 범위 밖).
- **목표 구현**: 둘 중 하나로 정리 필요 — (A) `proxy.ts`가 `system_settings`(또는 `zen_system_params`로 이관 후) 값을 실제로 조회하도록 배선해 관리자 설정이 실동작하게 만들거나, (B) 관리자가 조정할 계획이 없다면 `system_settings`의 해당 시드 행과 관련 UI 기대를 제거해 혼란 요소를 없앰. 배포 환경(Vercel)에 `SESSION_IDLE_TIMEOUT_MIN` env var가 실제로 설정되어 있는지도 함께 확인 권장(미설정 시 기본 30분).
- **관련 파일**: `src/lib/auth/proxy.ts`(`authGuard`, L83-102), `supabase/migrations/20260419130000_create_system_settings.sql`, `supabase/migrations/20260426060000_zen_system_params_feature_flags.sql`, `src/app/[locale]/(dashboard)/admin/settings/settings-client.tsx`
- **예상 공수**: 0.3~0.5 MD (배선 방식 결정 후 구현 + 회귀 테스트)
- **우선순위**: Low — 현재 기능 자체는 정상 동작(env var 기본값), 관리 UX 정합성 문제에 한정
- **상태**: 🔜 Issue #1176(TASK-1136)로 발령됨(2026-08-20, Edward 요청 반영 — admin 설정 가능 + 다음 로그인부터 적용 방식으로 설계 확정)

---

## [IMP-169] `/admin/error-logs`가 `logger.error()` 전체를 커버하지 않음 — Sentry/Axiom에는 있는데 자체 화면엔 없는 사각지대

- **발견 경위**: 2026-09-30, 금일 원격 Vercel UPS 출고 오류(DEF-B-148/149, Issue #1201/#1202) 조사 중 발견. Aiden이 Vercel MCP `get_runtime_errors`로 오류를 찾았는데, 같은 오류가 `/admin/error-logs`(`zen_error_logs`) 화면에는 전혀 없다는 점을 확인하는 과정에서 드러남.
- **현재 상태**: `src/lib/logger.ts`의 `logger.error()`는 호출 시 (1) `console.error`(→Vercel 런타임로그), (2) Sentry(`captureMessage`), (3) Axiom(`enqueueAxiomLog`) 세 곳으로 항상 전송된다(TASK-1138, 2026-08-22). 반면 `/admin/error-logs` 화면이 조회하는 `zen_error_logs` 테이블은 `logClientError()`(`src/app/actions/misc/monitoring.ts`)를 **명시적으로 호출한 지점만** 기록한다 — 이 둘은 서로 다른 파이프라인이다. 오늘 발견한 `confirmOutbound`(`warehouse.ts`)·`downloadAndStoreLabelDoc`(`ups-labels.ts`)는 `logger.error()`만 호출하고 `logClientError()`는 호출하지 않아, Sentry/Axiom/Vercel 로그에는 남지만 `/admin/error-logs`에는 절대 뜨지 않는다.
- **영향**: GOV_COMMON.md ZEN_A4 "핵심 지점 실시간 알림" 절(v1.4)이 도입되며 `/admin/error-logs`가 "플랫폼 자체 진행 중 장애 뷰"로 명명되었는데(#1181~1185 DoD), 실제로는 `logger.error()`를 호출하는 모든 실패 지점의 극히 일부(명시적으로 `logClientError()`까지 연결한 지점)만 커버한다. 운영자가 이 화면만 보고 "장애 없음"으로 오인할 위험 — 오늘처럼 Vercel/Sentry/Axiom을 직접 뒤져야만 실제 실패 지점을 발견할 수 있는 상태.
- **임시 조치**: 없음 — 발견만 하고 조치는 하지 않음(본 세션 작업 범위 밖).
- **목표 구현**: 검토 필요한 두 방향 — (A) `logger.error()` 호출 시 일정 기준(예: 라우트별 빈도, 최근 N일 재발) 이상이면 자동으로 `zen_error_logs`에도 적재되도록 `logger.ts` 자체를 확장, 또는 (B) `/admin/error-logs`의 성격을 "CRITICAL 알림 대상 전용"으로 명확히 재정의하고, 전체 `logger.error()` 로그 열람은 Sentry/Axiom 대시보드 링크 안내로 분리(둘을 같은 화면인 것처럼 다루지 않기). 어느 쪽이든 Team B가 Sentry/Axiom 접근권한을 실제로 갖고 있는지부터 확인 필요.
- **관련 파일**: `src/lib/logger.ts`, `src/app/actions/misc/monitoring.ts`(`logClientError`), `src/app/[locale]/(dashboard)/admin/error-logs/`
- **예상 공수**: 0.5~1 MD (방향 결정 후 구현 + 회귀 테스트, 방향 결정 자체에 별도 논의 필요할 수 있음)
- **우선순위**: Medium — 기능 장애는 아니나 관측성 정책(GOV_COMMON.md ZEN_A4)의 실효성에 직결되는 구조적 사각지대
- **상태**: ✅ 완료 — Issue #1208(TASK-1141), B_Kai 구현, PR #1209 Aiden 승인·develop 병합(커밋 `6ef5ff1e0`, 2026-10-01). `logger.error()`가 자동으로 `zen_error_logs`에 적재되어 Team B도 Admin 계정으로 `/admin/error-logs`에서 production 오류를 독립 확인 가능해짐.

---

## [IMP-170] 오더 목록(`/orders`) 화면에 접수일자 컬럼 부재

- **발견 경위**: 2026-10-02, Edward가 Order 목록 화면 스크린샷과 함께 가독성 문제로 지적 — ORDER NO/TYPE/SHIPPER/RECIPIENT/ROUTE/STATUS/BILLING/ACTIONS 컬럼만 있고 오더가 언제 접수됐는지 알 수 없음.
- **현재 상태**: `OrderRepository.findList()`(`src/lib/repositories/order.repository.ts`)가 `select('*', ...)`로 이미 `created_at`을 조회해오고 있으나, `OrderDataTable.tsx`(`src/components/orders/OrderDataTable.tsx`)의 테이블 헤더·행 렌더링에 날짜 컬럼 자체가 없어 표시만 안 되고 있음 — 데이터 추가 조회 불필요, 순수 UI 렌더링 누락.
- **임시 조치**: 없음.
- **목표 구현**: `OrderDataTable.tsx`에 "접수일자" 컬럼 헤더 + `{new Date(order.created_at).toLocaleDateString('ko-KR')}` 형태의 셀 렌더링 추가.
- **관련 파일**: `src/components/orders/OrderDataTable.tsx`
- **예상 공수**: 0.1 MD 미만 (렌더링 한 줄 추가 수준)
- **우선순위**: Low — 기능 장애 아님, 가독성 개선
- **상태**: 🔜 Issue 발령됨(IMP-171과 통합, 2026-10-03)

---

## [IMP-171] 오더 목록 "Shipper" 컬럼이 소속조직명만 표시 — 화주 표시명 병기 필요

- **발견 경위**: 2026-10-02, Edward가 동일 오더(ZEN-2026-000022)에서 목록은 "master air", 상세는 "WOOWON CO.,LTD"로 다르게 표시된다고 지적. Explore 에이전트가 preview DB 직접 조회로 원인 확정.
- **현재 상태**: 버그 아님 — 의도된 설계. 목록(`OrderDataTable.tsx`)은 `order.shipper?.name`(`zen_orders.shipper_id`가 가리키는 `zen_organizations.name` — 오더를 소유/정산하는 조직, 이 건에서는 대리점 "master air")만 표시. 상세 화면은 `order.shipper_name || order.shipper?.name`(`zen_orders.shipper_name` — TASK-B-295/Issue #1100에서 신설된 "서류에 찍을 실제 화주 표시명" 수기입력 오버라이드 컬럼)을 우선 표시. TASK-B-295 설계 문서에 "서류/라벨 생성 4곳만 override 사용, 나머지 운영 화면(목록 포함)은 의도적으로 실제 소속 조직명 유지"라고 명시되어 있어 현재 동작은 설계대로였음.
- **Edward 확정 결정(2026-10-03)**: 현재 동작(소속조직명만 표시)이 가독성 부족 — 목록 화면도 "소속/화주" 형태로 **두 값을 병기**하도록 변경. 예: `Master air/Woowon Co. LTD`. 데이터 로직(override 컬럼 자체)은 그대로 유지, 목록 표시만 개선.
- **목표 구현**: `OrderDataTable.tsx`의 Shipper 셀을 `{소속조직명}/{화주 표시명(shipper_name ?? 소속조직명)}` 형태로 렌더링. 둘이 같은 값이면("" 오버라이드 없음) 중복 표시 방지 로직 검토(예: 같으면 1개만 표시).
- **관련 파일**: `src/components/orders/OrderDataTable.tsx`
- **예상 공수**: 0.3 MD
- **우선순위**: Low — 버그 아닌 UX 개선, Edward 확정
- **상태**: 🔜 Issue 발령됨(IMP-170과 통합, 2026-10-03)

---

## [IMP-172] Vercel 함수 리전(iad1, 미동부)과 Supabase 리전(Seoul) 불일치 — 순차 DB 왕복마다 교차대륙 지연 누적

- **발견 경위**: 2026-10-03, DEF-141(오더목록 Link 프리페치 폭주) 수정 배포 후 Aiden이 production 재실측 중 발견. prefetch 폭주는 완전히 해소됐으나(네트워크 캡처로 상세 prefetch 요청 0건 확인), 페이지 전환 자체는 여전히 **1.7~3.2초** 소요됨(수정 전 5초+ 대비 개선되었으나 완전 해소는 아님).
- **현재 상태**: `vercel.json`/`next.config.*`에 `regions` 설정이 없어 Vercel 기본 리전(`iad1`, 미국 동부 Washington D.C.)에서 함수가 실행됨 — 반면 운영 Supabase 프로젝트(식별자 비공개)는 Seoul 리전. `getOrders()`(`src/app/actions/operations/orders.ts`)는 `validateUserAction()`(인증+프로필 조회) → `adminRepo.findSettingByKey("default_page_size")` → `orderRepo.findList()` 순으로 **최소 3회의 DB 왕복을 순차(직렬) 실행**하는데, 각 왕복마다 태평양 횡단 왕복지연(추정 400~500ms)이 그대로 누적됨. 별도 실측(동일 쿼리를 Supabase REST에 직접 호출)으로는 쿼리 자체가 0.1~0.6초로 빠른 것을 확인했으므로, 체감 지연의 상당 부분은 "쿼리 비용"이 아니라 "리전 간 왕복 횟수×지연"으로 추정됨.
- **임시 조치**: 없음 — DEF-141 수정(prefetch 차단)만으로 5초+ → 2~3초대 1차 개선 완료, 이번 세션 범위 밖이라 추가 조치 보류.
- **목표 구현**: 검토 필요한 두 방향 — (A) `vercel.json`에 `"regions": ["icn1"]` 추가해 함수 실행 리전을 Supabase와 동일한 Seoul로 이동(단, Vercel Hobby 플랜의 리전 커스터마이징 지원 여부 확인 필요), (B) `getOrders()` 내부의 `validateUserAction()`/`findSettingByKey()`/`findList()` 호출을 가능한 범위에서 병렬화(`Promise.all`)하거나, `default_page_size` 설정을 요청마다 새로 조회하지 않도록 캐싱(예: 서버 모듈 레벨 캐시 또는 짧은 TTL).
- **관련 파일**: `vercel.json`, `src/app/actions/operations/orders.ts`(`getOrders`), `src/lib/repositories/order.repository.ts`
- **예상 공수**: 0.5~1 MD (리전 이전은 영향범위 전수 재검증 필요 — 다른 라우트/API의 지연 특성도 함께 바뀌므로 신중한 검토 필요)
- **우선순위**: Medium — 기능 장애 아니며 DEF-141로 1차 개선 완료된 상태, Pilot 집중운영 중 체감 속도 추가 개선 여지로 기록
- **상태**: 🔜 미착수

---

## [IMP-173] `validateUserAction()`/`requireAuth()` 전역 인증·프로필 중복조회 구조 (Pilot 이후 Stage-Gate 검토 대상)

- **발견 경위**: 2026-10-03, B_Kai가 DEF-141(Link 프리페치 폭주) 수정 후에도 오더목록 페이지전환이 3초+ 지속되는 것을 추가 진단하며 발견(Issue #1226 코멘트). Aiden이 코드로 교차검증.
- **현재 상태**: `orders/page.tsx`의 `requireAuth()`와 `getOrders()` 내부 `validateUserAction()`(둘 다 `src/lib/auth/guards.ts`)이 동일한 `supabase.auth.getUser()` + `zen_profiles` SELECT를 각각 독립 실행 — 페이지 전환 1회당 동일 사용자 정보를 중복 조회. `grep` 확인 결과 `validateUserAction()`은 서버 액션 **46개 파일**, `requireAuth()`는 페이지 **41개**에서 사용 중 — 같은 요청 흐름에서 함께 호출되는 모든 화면에 동일 중복조회가 반복될 가능성이 높은 **플랫폼 전역 구조 문제**.
- **임시 조치**: Orders 페이지 한정으로는 DEF-142/TASK-1149로 분리 처리(옵션 파라미터로 저위험 해소). 본 항목은 46개 파일에 걸친 전역 구조 개선 자체를 가리킴.
- **목표 구현**: 요청 단위 캐싱(React `cache()` 활용해 동일 요청 내 `getUser()+profile` 조회를 1회로 통합) 또는 page→action profile 전달 패턴의 표준화. 영향범위가 넓어 R-20 GitNexus impact 분석(`validateUserAction`/`requireAuth` 양쪽) 선행 필수.
- **관련 파일**: `src/lib/auth/guards.ts`, 46개 `validateUserAction()` 호출부, 41개 `requireAuth()` 호출부 전체
- **예상 공수**: 1~2 MD (설계 의견 절차 필요 — R-17 복잡 Task, 전역 영향 분석 포함)
- **우선순위**: Medium — 기능 장애 아니나 플랫폼 전반 체감 속도에 영향, Pilot(10/5~10/15) 종료 후 Stage-Gate 검토로 범위·설계 확정 예정(Edward 확인, 2026-10-03)
- **상태**: 🔜 미착수 (Pilot 이후 착수 예정)

---

## [IMP-174] `OrderRegistrationForm.tsx` Hard Limit(1,500줄) 초과 — SRP 기준 파일 분리

- **발견 경위**: 2026-10-12, Aiden이 TASK-B-332/333 검토(Issue #1239·#1240) 중 `wc -l` 실측. TASK-B-332(+18)·TASK-B-333(+19)이 이미 초과 상태의 파일에 계속 줄을 더함.
- **현재 상태**: `develop` 1,893줄 → `TeamB_Dev` 1,930줄(+37). GOV_COMMON ZEN_A4 기준 소스코드 Hard Limit 1,500줄 초과(차단 기준). 폼 로직(화주 정보·수하인·패키지/품목·UPS 서비스 선택·운임 추정·HS 조회)이 단일 컴포넌트에 집중되어, 최근 3개 Task(B-332/333/335)가 모두 같은 파일을 수정하며 순차 병합을 강제당함(동일 파일 충돌 방지 위해 B-333을 B-332 병합 후 착수).
- **임시 조치**: 신규 로직은 헬퍼 파일(`shxk-limits.ts`, `edit-defaults.ts`)로 추출해 폼 증가분 최소화. 분리 자체는 미수행.
- **목표 구현**: 섹션 단위 분리(화주 정보 / 수하인 / 패키지·품목 / UPS 서비스·운임 / 제출 로직) + 커스텀 훅 추출. 동작 불변 리팩터링 — TASK-B-287(DOC 치수 보호)·TASK-B-297(토글 리마운트)·TASK-B-333(수정 화면 복원) 기존 테스트 전량 유지가 전제. R-20 GitNexus impact 선행 필수.
- **관련 파일**: `src/components/orders/OrderRegistrationForm.tsx`, 연관 테스트 `tests/unit/orders/*`
- **예상 공수**: 2~3 MD (복잡 Task — 설계 의견 절차 필요, Team B 소유 파일이므로 Team B 발령)
- **우선순위**: Medium — 기능 장애 아님, 단 Hard Limit 위반 지속 및 병렬 작업 충돌 비용 누적. Pilot(10/15) 종료 후 착수 권장
- **상태**: 🔜 미착수

---

## [IMP-175] `ups_product_code` 스키마 레벨 필수·유효성 검증 (TASK-B-336 후속)

- **발견 경위**: 2026-10-13, TASK-B-336(Issue #1247, DEF-B-151) 검토 중. Baker가 범위 밖으로 분리해 task file `[발견 이슈]`에 IMP 후보로 기재.
- **현재 상태**: TASK-B-336은 `createOrder`/`updateOrder` 서버 액션에서만 `assertActiveUpsProduct`로 미존재·비활성 코드를 거부함. `orderRegistrationSchema.ups_product_code`는 여전히 `z.string().optional()` — UPS 모드에서도 빈 값 통과, 스키마 단독으로는 코드 유효성 판정 불가(DB 조회가 필요해 zod 단독으로는 불가능한 부분도 있음).
- **임시 조치**: 서버 액션 가드(DB 조회)로 미존재·비활성 코드 차단, `saveOrderRateSnapshot` 스킵 시 `logger.warn`.
- **목표 구현**: ①UPS 모드에서 `ups_product_code` 필수화(`superRefine`, 기존 UPS 조건부 검증 패턴) — 단 레거시 오더 수정 시 기존 값 보존 영향 확인 ②폼(`UpsServiceSelector`)에서 활성 상품 목록만 선택 가능함을 확인(수동 입력 경로 존재 여부 점검). 엑셀 템플릿 샘플 코드는 TASK-B-335에서 `WW_SAVER_NONDOC`으로 교체 완료.
- **관련 파일**: `src/lib/validation/order.ts`, `src/lib/orders/ups-product-guard.ts`, `src/components/orders/UpsServiceSelector*`
- **예상 공수**: 0.5 MD
- **우선순위**: Low — 서버 가드로 실해는 차단됨, 방어 계층 보강 성격
- **상태**: 🔜 미착수

---

## [IMP-176] 오더 서버 액션 전화번호 정제 방어적 계층화 + 레거시 하이픈 데이터 출처 정리

- **발견 경위**: 2026-10-13, TASK-B-334(Issue #1243) 검토 중. Baker `[발견 이슈]` 2·3번.
- **현재 상태**: `createOrder`/`updateOrder`는 전화를 정제하지 않고 **호출자 정제에 의존**함. 현재 호출자는 폼(정제)·엑셀 대량 등록(TASK-B-334로 정제)뿐이라 누락은 없으나, 신규 호출 경로(API 라우트 등) 추가 시 `orderRegistrationSchema`의 숫자만 규칙에 의해 reject될 수 있음. 또한 `scripts/seed-local.ts`·일부 migration이 하이픈 전화를 직접 insert하여 DB 레거시 하이픈 값의 출처가 됨(전송 단계 `label-mapping`·`validate-payload`에서 정제되어 실해는 없음).
- **임시 조치**: 폼·bulk 각각에서 `stripNonDigits` 적용, 수정 화면은 `buildOrderEditDefaults`에서 표시 시점 정제(DB 자동 일괄 UPDATE 금지 원칙 유지).
- **목표 구현**: ①서버 액션 진입부 또는 스키마 `preprocess`로 전화 정제를 단일 지점화(호출자 정제는 UX용으로만 유지) ②시드·migration의 하이픈 전화 제거 ③레거시 DB 하이픈 데이터 정리 필요성 판단(Pilot 실데이터 — 원격 대상이므로 Edward 승인·백업 선행, 209 SOP 데이터 보전 원칙 준수).
- **관련 파일**: `src/app/actions/operations/orders.ts`, `src/lib/validation/order.ts`, `scripts/seed-local.ts`
- **예상 공수**: 0.5 MD (③ 제외)
- **우선순위**: Low
- **상태**: 🔜 미착수

---

## [IMP-177] `saveOrderRateSnapshot` 잔여 무음 스킵 경로(중량·목적지 누락) 관측성 재평가

- **발견 경위**: 2026-10-13, TASK-B-336(Issue #1247) 검토 중. Aiden 참고 의견(비차단).
- **현재 상태**: TASK-B-336이 미존재 상품 코드는 등록 전 거부로 근본 해소했으나, `saveOrderRateSnapshot`에는 **중량 0 또는 목적지 국가 누락 시 스냅샷 생성을 건너뛰는 경로**가 남아 있음. 현재는 `logger.warn`만 기록. 이 경로는 GOV_COMMON "핵심 지점 실시간 알림 의무" 4기준 중 ①금전 영향(스냅샷 누락 → 정산·인보이스 실패) ③침묵성(오더는 정상 생성됨)에 해당하나, TASK-B-336은 "근본 해소 + logger.warn 가시화"를 근거로 알림을 구성하지 않음(task file에 판단 근거 기재됨 — 규정 위반 아님). 다만 중량·목적지 누락은 입력 단계 검증으로 막히지 않는 경로라면 여전히 무음 결함 가능성 존재.
- **임시 조치**: `logger.warn`(orderId·totalWeight·destCountryCode 포함).
- **목표 구현**: ①해당 경로가 실제로 도달 가능한지 확인(UPS 오더는 중량·수하인 국가가 스키마상 필수인지) — 도달 불가면 종결 ②도달 가능하면 사전 검증으로 전환하거나 `logClientError(severity: 'CRITICAL')` 알림 구성 ③`saveOrderRateSnapshot` 신규 `logger.warn` 블록 들여쓰기 정리(스타일).
- **관련 파일**: `src/app/actions/operations/orders.ts`(`saveOrderRateSnapshot`)
- **예상 공수**: 0.3 MD (①확인 후 판단)
- **우선순위**: Low
- **상태**: 🔜 미착수


---

## [IMP-178] `scripts/check-db-freshness.sh`가 전역 `supabase` CLI를 요구 — CLI 미설치 환경에서 조용히 exit 127 (R-08-2 자동 확인 실패)

- **발견 경위**: 2026-10-21, TASK-B-341(Issue #1261) 착수 시 R-17 절차상 `./scripts/check-db-freshness.sh` 실행 → `[db-freshness] 로컬 마이그레이션 상태 확인 중...`만 출력하고 **exit 127**(command not found)로 종료됨. 원인: 스크립트 25행이 `supabase migration list --local`을 전역 바이너리(`supabase`)로 호출하는데, 이 환경에는 Supabase CLI가 전역 설치돼 있지 않음(`npx supabase`로는 정상 동작 — `npx supabase --version` → v2.95.4). `scripts/agent-worktree-init.sh` 85행이 `|| echo ...`로 감싸고 있어, 워크트리 초기화 스크립트에서는 **성공처럼 보이는 안내 문구만 출력**되고 실제로는 신선도 확인이 전혀 수행되지 않은 채 착수하게 된다.
- **현재 상태**: 신선도 확인을 수동으로 대체 가능(`npx supabase migration list --local` → pending 1건 확인 → `npx supabase db reset --yes` + `npx tsx scripts/seed-local.ts` → pending 0건 → 회귀 재실행 PASS). TASK-B-341은 이 경로로 R-08-2를 충족함. 다만 **스크립트 자체는 여전히 전역 `supabase`를 요구**하므로, 전역 CLI가 없는 개발·CI 환경에서는 매번 동일하게 조용히 실패한다.
- **영향**: (1) R-08-2 자동 확인이 사실상 무력화 → "로컬 DB 최신"으로 오인한 채 stale DB로 검증하고 PASS를 보고할 수 있음(DEF-128 재발 패턴의 입구). (2) exit 127이 exit 1(pending 있음)과 구분되지 않아, 스크립트 호출자가 "pending 마이그레이션 있음"으로 오해할 수 있음. (3) `agent-worktree-init.sh`의 `||` 처리 때문에 착수 시 자동 경고도 실질적으로 동작하지 않음(리다이렉트 문구만 출력). CI는 매번 `supabase db reset`으로 fresh DB를 만들므로 CI 결과 자체에는 영향 없음.
- **임시 조치**: TASK-B-341 세션에서 `npx supabase`로 직접 pending 확인·reset·seed 후 회귀 재실행(결과는 PR #1262 코멘트에 기재). 스크립트 코드는 변경하지 않음(본 Task 범위 밖).
- **목표 구현**: (A) `check-db-freshness.sh`가 `supabase` 바이너리를 직접 호출하지 않고 `npx supabase`로 호출하도록 변경해 전역 설치 의존 제거, (B) CLI 부재(exit 127) 시 pending 0건과 **명확히 구분되는** 종료 코드·메시지 출력(exit 2 등) 및 "확인 불가" 상태 명시, (C) `agent-worktree-init.sh`의 `||` 처리에서 exit 127(확인 불가) vs exit 1(pending 있음)을 분기해 각각 다른 경고 문구 출력, (D) 문서(GOV_COMMON.md R-08-2)에도 "CLI 미설치 시 확인 불가" 상태가 존재한다는 사실 명시.
- **관련 파일**: `scripts/check-db-freshness.sh`(25·29·41·46행), `scripts/agent-worktree-init.sh`(85행), `GOV_COMMON.md`(R-08-2)
- **예상 공수**: 0.2~0.3 MD (스크립트 수정 + 동작 케이스 4종 검증)
- **우선순위**: Low — 기능 장애 아님. 다만 R-08-2의 자동화 가치가 환경에 따라 0이 되는 문제로, DEF-128(로컬 DB stale) 재발 방어선의 사각지대

---

## [IMP-179] 프로덕션 배포(`vercel --prod`)가 로컬 작업 디렉토리를 올리는 구조 — stale 소스 배포를 막는 안전장치 부재

- **발견 경위**: 2026-10-29 09:44 KST, TASK-B-343 릴리즈(PR #1272, `cfe06fdd6`) 배포 중 발견. `main` 병합 직후 공유 체크아웃(`develop` checkout, `origin/develop`보다 21커밋 뒤처진 `bbfb79fc5`)에서 `vercel --prod --yes`를 실행해 **B-343이 없는 오래된 소스(`zenith-140yfnteq`)가 프로덕션에 배포**됨. 배포 후 `grep sanitizeComma`로 누락을 확인하고 09:47 KST에 `origin/main` 격리 worktree에서 재배포(`zenith-8rjsei5da`)해 해소.
- **현재 상태**: 재배포로 프로덕션은 `cfe06fdd6` 기준 정상. 약 3분간 stale 코드가 서비스됨(데이터 변경·신규 에러 로그 없음, row count 전후 동일 — 오더 49/프로필 16/인보이스 24/에러로그 70). 원인은 Vercel 프로젝트가 GitHub 연동이 없어(SOP 209 §0) CLI가 로컬 디렉토리를 그대로 업로드하는데, 배포 전 "배포 소스 = 방금 병합한 main"을 확인하는 단계가 SOP에 없었던 것.
- **진행 상태(2026-10-29)**: (A)(B) 구현 완료 — `scripts/deploy-prod.sh`(게이트·격리 worktree·V1~V3 검증·롤백 대상 출력), dry-run·오류 종료코드 검증. **미완: 실배포 경로 첫 검증(다음 배포 시), (C) 장기 검토.**
- **임시 조치**: 실행 런북 `docs/00_GUIDE/211_PRODUCTION_DEPLOY_RUNBOOK.md` 작성(배포 전·후 게이트, 보고 양식, 롤백, 장애 사례) + SOP 209 v1.2(§4)에 "격리 worktree에서 `origin/main` 기준 배포 + HEAD 해시 확인" 절차를 문서화함(본 항목과 같은 커밋).
- **목표 구현**: (A) 배포 전 자동 가드 스크립트(`scripts/deploy-prod.sh` 등) — `git fetch` 후 `git rev-parse HEAD`가 `origin/main`과 다르면 exit 1로 중단, 또는 스크립트가 직접 임시 worktree를 만들어 배포·정리까지 수행, (B) 배포 완료 후 `vercel inspect` alias 연결 확인과 배포 소스 해시를 출력, (C) 장기적으로 Vercel–GitHub 연동 또는 GitHub Actions 배포 전환 검토(AWS 이관 Issue #995 일정과 함께 판단).
- **관련 파일**: `docs/00_GUIDE/209_VERCEL_DEPLOYMENT_SOP.md`(§0·§4), `.vercel/project.json`, `.vercelignore`
- **예상 공수**: 0.3~0.5 MD (A+B 스크립트), C는 별도 검토
- **우선순위**: Medium — 이번엔 3분·데이터 영향 없이 해소됐으나, 병합 코드가 통째로 빠진 채 프로덕션에 올라가는 유형이라 Pilot 실데이터 환경에서는 재발 시 기능 회귀·오동작 위험이 큼. 현재 방어선은 SOP 문서뿐(강제력 없음 — R-17 worktree 수기 안내가 재발했던 전례와 동일하므로 스크립트화 권장)


---

## [IMP-180] 담당자 미지정 High/p1 이슈가 방치되는 구조 — 세션 시작 점검(R-16)이 `--assignee` 기준이라 걸러내지 못함 (DEF-B-154 사례)

- **발견 경위**: 2026-11-13 09:25 KST, #1283(DEF-B-154, CI Regression 전 PR 실패, p1) 처리 중 발견. 이슈는 2026-11-12 13:58 KST에 Team B가 원인까지 정확히 진단해 올렸고(수정은 Aiden 소유 영역인 CI 설정이라 직접 수정 불가), **assignee 없이 `status:open`·`priority:p1`로 약 19시간 방치**. 그동안 Team B는 PR#1282·#1285·#1286 3건을 CI 없이 로컬 대체 검증(R-08-1)으로 진행.
- **현재 상태**: 2026-11-13 PR#1287/#1288로 해소(CLI 2.122.1 고정). 그러나 "소유 영역 밖 수정이 필요한 긴급 이슈"가 담당자 없이 올라올 때 누가 언제 집는지 정해진 규칙이 없음.
- **원인**: R-16 세션 시작 점검이 `gh issue list --assignee <본인>`이라 assignee 미지정 이슈는 조회 대상이 아님. R-18 "긴급도 High → Aiden이 Edward에게 보고 후 TASK 발령"도 이슈가 올라온 사실을 Aiden이 인지해야 시작되는데, 인지 경로(알림/조회)가 없음.
- **영향**: 팀 전체 CI 적색 상태가 반나절 이상 지속되면 모든 PR이 CI 검증 없이 로컬 증적에만 의존 — 머지 품질 방어선(R-08) 약화. 이번엔 코드 결함은 없었으나 이상적 상황이 아님.
- **임시 조치**: 없음(이번 건은 수동 처리).
- **목표 구현**: (A) R-16에 "assignee 미지정 + `priority:p1` 또는 `status:open` 오픈 이슈 조회(`gh issue list --search "no:assignee label:priority:p1"`)"를 세션 시작 점검 항목으로 추가, (B) R-18 보고 이슈 생성 시 Aiden을 자동 assignee로 지정하거나 `needs:aiden` 라벨 부여 규칙화(Team B 이슈 템플릿 반영), (C) 선택: GitHub Action으로 미지정 p1 이슈 6시간 경과 시 알림 코멘트.
- **관련 파일**: `GOV_COMMON.md`(R-16·R-18), `.github/ISSUE_TEMPLATE/`(존재 시), Team B 지침(`105_MULTITEAM_GOVERNANCE.md`)
- **예상 공수**: 0.3 MD (A·B 문서 개정), C 포함 시 +0.3 MD
- **우선순위**: Medium

---

## [IMP-181] CI Supabase CLI 버전 고정(2.122.1) 후속 — `[inbucket]` → `[local_smtp]` 전환 및 고정 해제 계획

- **발견 경위**: 2026-11-13 09:24 KST, DEF-B-154 조치(PR#1287/#1288) 중. `version: latest`가 3.x로 해석되어 `supabase/config.toml`의 `[inbucket]`을 거부하는 것이 원인이었고, 즉시 복구책으로 CLI를 2.122.1로 고정.
- **현재 상태**: 고정으로 CI 정상화. 단 고정은 임시 방어선 — 2.x가 EOL되거나 `supabase/setup-cli` 액션이 구버전 다운로드를 중단하면 다시 실패. 로컬 개발 CLI(`npx supabase@2.122.1`)도 같은 이유로 고정 중(2026-11-09 메모). 3.0은 config 비호환 외에도 mac 서명 이슈가 있었음.
- **임시 조치**: `.github/workflows/pr-checks.yml`에 `version: 2.122.1` + 주석으로 사유 기재.
- **목표 구현**: ①3.x 로컬·CI에서 `supabase start` 실측하며 `config.toml` 전체 비호환 항목 파악(`[inbucket]`→`[local_smtp]` 포함, R-06 Context7로 최신 문서 확인) ②`[local_smtp]` 전환 시 로컬 이메일 테스트 흐름(Inbucket UI 포트 54324 의존 여부) 영향 확인 ③전환 후 CI 고정 버전 상향 또는 `latest` 복귀(복귀 시 마이너 업데이트 영향 모니터링) ④`check-db-freshness.sh`(IMP-178)·docs의 CLI 버전 표기 일괄 갱신.
- **관련 파일**: `supabase/config.toml`(99행 `[inbucket]`), `.github/workflows/pr-checks.yml`, `scripts/check-db-freshness.sh`, `docs/00_GUIDE/` 로컬 개발 가이드
- **예상 공수**: 0.5 MD (3.x 비호환 조사 포함)
- **우선순위**: Low — 고정으로 장애 해소됨. 단 기술 부채이므로 Pilot 이후 정기 점검 시점에 처리 권장


---

## [IMP-182] 검토 산출물(제출 보고서) 파일이 무고지로 0바이트 훼손 — 보호·무결성 확인 장치 부재 (`riley_review.md` 사고)

- **발견 경위**: 2026-11-13 12:16 KST, 문서 231 v0.2 2차 교차 검증(Riley·B_Kai·D_Kai) 결과에서 3인이 모두 "`docs/08_Self_Audit/Reviews/231/riley_review.md`가 0바이트"라고 지적. Aiden이 `stat`으로 확인 — **size=0, mtime=11:24:38**. 제출 시점(10:52)에는 32,273바이트·188줄이었음(Aiden이 10:5x에 전문 Read).
- **현재 상태**: Riley 세션 기록(`~/.gemini/antigravity/brain/43b932d2-…/.system_generated/logs/transcript_full.jsonl`의 step 50 `write_file` + step 55 `edit_file`)에서 프로그램으로 재구성해 복원(32,273바이트·188줄, SHA-256 앞 12자리 `166e234170c7`). **훼손 원인은 미특정** — 확인된 사실: ①해당 시각(11:23:50~11:25:30) 저장소·worktree에서 변경된 파일은 이 1개뿐 ②오케스트레이션 첫 실행(11:51:58)보다 약 27분 앞섬 ③오케스트레이션 raw 로그(`orchestration/logs/runs/*.ndjson`)에 해당 파일에 대한 쓰기성 명령 0건 ④Riley 세션 기록은 10:54에 종료. Antigravity IDE 프로세스가 실행 중이었으나 관련성은 **확인 못 함**.
- **영향**: 2차 검증이 0바이트 자료로 수행되어 **(R) 의견 14건의 반영표 대조가 실질적으로 이루어지지 않음**(231 부록 E #1).
- **임시 조치**: 복원, 제출 보고서 2종(`riley_review.md`·`bkai_review.md`) 쓰기 금지(`chmod a-w`), 체크섬 기록.
- **목표 구현**: (A) 제출·확정된 검토 보고서는 커밋하거나 읽기 전용+체크섬 파일로 고정하고, 검토 시작 시 크기·체크섬 검증을 `debate.py`에 추가(자료 파일이 0바이트·체크섬 불일치면 실행 중단) (B) 검토 기간 중 제출 파일은 미추적 상태로 두지 말고 즉시 커밋 (C) 원인 조사: Antigravity IDE 에디터 버퍼 동기화·Riley 별도 세션 가능성 확인.
- **관련 파일**: `docs/08_Self_Audit/Reviews/231/riley_review.md`, `orchestration/script/debate.py`(Edward 로컬 도구 — 저장소 미포함)
- **예상 공수**: 0.2 MD (A·B), C는 조사
- **우선순위**: Medium — 검토 근거 자료가 소리 없이 사라질 수 있다는 점에서 재발 시 의사결정 품질에 직접 영향

---

## [IMP-183] Ds-11(API 상세 명세서) 참조 경로 불일치 4곳 + 2026-07-15 이후 미갱신(R-12 준수 미확인)

- **발견 경위**: 2026-11-13, 문서 231 검토 중 D_Kai·Riley가 "Ds-11 문서 부재"라 지적했고 Aiden이 `docs/03_Design/`만 확인해 동의(**오류**). 이후 Edward 지시로 아카이브 의도를 조사하던 중 B_Kai의 GH#206 #13 재조사 기록에서 **현행본이 `docs/02_Analysis/Ds_11_API_상세_명세서.md`에 있음**을 확인(554줄, v2.1 Sync, 마지막 수정 2026-07-15 TASK-184 §11.11).
- **아카이브 경위(확인됨)**: 2026-07-06 커밋 `e4456c485`(GH#206 #13)로 구 INDEX+DETAIL 등 17파일이 `docs/03_Design/_archive/ds_11/`로 이동. B_Kai 재조사("02_Analysis본이 단독 Truth, 나머지는 DEPRECATED/Draft/구 구조")를 Aiden이 승인, Edward가 PR#221 병합 — **의도된 정리**. 이슈 본문의 "3파일"은 B_Kai 1차 조사 오류(디렉토리 누락)였고 재조사에서 17개로 정정됨.
- **현재 상태**: ① 구 경로(`docs/03_Design/Ds_11_API_상세_명세서.md`)를 가리키는 문서 4곳 — `MASTER_INDEX.md:42`, `README.md:53`, `docs/00_GUIDE/303_API_FIRST_DEVELOPMENT_GUIDE.md:25`, `docs/03_Design/Ds_10_API_INVENTORY.md:21`(링크 깨짐). `GOV_COMMON.md` R-11(116행)·R-12(119행)는 파일명만 적어 경로 문제 없음 ② 2026-07-15 이후 `src/app/actions` 변경 커밋 153건, 신규 액션 파일 7개(`admin/exchange-rates`, `finance/{daily-billing,order-revenue-cost,shipper-invoices,ups-actual-charges,ups-actual-cost}`, `operations/bulk-orders`) — Ds-11 수정 0건. **함수명 기준 대조(2026-11-13)**: `use server` 액션 함수 298개(54파일) 중 Ds-11에 이름이 나오는 것 92개(30%), Ds-10 인벤토리 37개(12%), 둘 중 하나라도 96개(32%); 7/16 이후 추가 20개 함수는 Ds-11 언급 0개. 한계: ①이름 언급 여부일 뿐 언급된 92개의 시그니처·응답 정확성은 미검증 ②파일 이동(경로 재편)으로 git '최초 추가일'이 신뢰되지 않아 **4/27 동기화 시점 대비 얼마나 벌어졌는지는 분리 불가** → R-12(선제 갱신 의무) 준수가 확인되지 않음.
- **조치 이력**: **(A) 참조 경로 4곳 정정 완료(2026-11-13, Edward 승인)** — 구 경로 잔존 0건. 불일치 기록: **DEF-145**(`.agent/defects/DEF-145_*.md`) + 함수 단위 전체 목록 `docs/08_Self_Audit/Ds11_Gap/Ds11_Gap_Report_20261113.md`. **(B)의 집행 장치는 2026-11-13 Edward 승인으로 구현**: 자동 점검+래칫(`scripts/check-ds11-sync.mjs`, baseline 206), 링크 점검(`scripts/check-doc-links.mjs`, baseline 84), CI advisory job(`pr-checks.yml`), R-11·R-12 개정(GOV_COMMON v3.7). 남은 것은 206개 백로그 해소·2단계(내용 정확성)·필수 승격 시점·R-11 샘플 점검(DEF-145 §8).
- **임시 조치**: 문서 231은 명세 근거를 Ds-11 현행본(미갱신분은 코드·Issue로 보완)·105·코드 상수 주석으로 서술.
- **목표 구현**: (A) 참조 경로 4곳을 `docs/02_Analysis/Ds_11_API_상세_명세서.md`로 정정 (B) 신규 액션 7개 및 변경분을 Ds-11과 내용 대조해 갱신 범위 확정, R-12 운영 방식 결정(전수 갱신 vs 변경 큰 모듈·외부 계약 중심) — Edward 결정.
- **관련 파일**: `docs/02_Analysis/Ds_11_API_상세_명세서.md`, `MASTER_INDEX.md`, `README.md`, 303 가이드, `Ds_10_API_INVENTORY.md`, `GOV_COMMON.md`(R-12)
- **예상 공수**: (A) 0.1 MD, (B) 1~2 MD (내용 대조 범위에 따라)
- **우선순위**: Medium (R-12 준수 가시화 — 현재는 위반 여부조차 확인되지 않는 상태)

## [IMP-184] SHXK 사전검증 메시지(`validate-payload.ts`)가 한글 고정 — 비한국어 사용자에게 한글 혼입

- **발견 경위**: 2026-11-13, TASK-B-351(Issue #1299 / 부모 #1280)에서 `ups-labels.ts`의 사용자 반환 오류를 로케일 문장으로 전환하는 과정. `placeShxkOrder()`의 사전검증 실패는 `Errors.shxk_validation_failed`("SHXK 사전검증에 실패했습니다: {fields}")로 감쌌지만, `{fields}`에 들어가는 값은 `src/lib/shxk/validate-payload.ts`가 반환하는 **한글 고정 문자열**(예: `발송인 성명 누락`, `수취인 우편번호 누락`)이다.
- **현재 상태**: 결과적으로 ko 사용자에게는 자연스럽지만, en/zh/ja 사용자에게는 "SHXK pre-validation failed: 발송인 성명 누락"처럼 **한국어 필드 오류가 섞여 표시**된다. 지시(#1299)에 따라 이번 Task에서는 `validate-payload.ts`를 수정하지 않고 한계만 기록한다.
- **영향**: 비한국어 로케일에서 SHXK 등록 실패 시 세부 원인 파악이 어렵다(다만 일반문구+필드 목록은 표시되므로 "완전 미번역"은 아님). `ups-labels.ts` 단독 전환으로는 해소 불가.
- **임시 조치**: 없음(문구 래퍼만 적용).
- **목표 구현**: (A) `validate-payload.ts`가 `{code, params}` 형태(예: `{ code: 'shipper_name_missing' }`)를 반환하도록 바꾸고 호출부에서 `Errors.shxk_fields.*` 키로 로케일 변환, 또는 (B) 검증 함수에 `t` 함수를 주입해 사전검증 단계에서 로케일 문장 생성. 두 방안 모두 `validate-payload.ts`의 기존 한글 문자열 단언 테스트(`tests/unit/ups/shxk-payload-validation.test.ts` 등)를 코드 기반으로 갱신해야 한다.
- **관련 파일**: `src/lib/shxk/validate-payload.ts`, `src/app/actions/operations/ups-labels.ts`(`placeShxkOrder`), `messages/{ko,en,zh,ja}.json`(`Errors.shxk_validation_failed`), `tests/unit/ups/shxk-payload-validation.test.ts`
- **예상 공수**: 0.3~0.5 MD (검증 코드 12종 키화 + 4개 로케일 문구 + 기존 테스트 갱신)
- **우선순위**: Low~Medium — 기능 장애는 아니나, 로케일 정합(#1280) 목표의 마지막 잔여 구간

---

## [IMP-185] `Errors` 네임스페이스 zh/ja 신규 문구 초안 검수 (TASK-B-351 산출물)

- **발견 경위**: 2026-11-13, TASK-B-351(Issue #1299)에서 `messages/{zh,ja}.json`의 `Errors` 네임스페이스에 신규 키 6개(`profile_not_found`, `destination_country_not_found`, `label_not_found`, `document_save_failed`, `document_save_failed_after_shipping`, `shxk_validation_failed`)와 SHXK 오류 사전 2건(`未找到订单信息`, `Invalid ShipFrom AddressLine3`)의 zh/ja 문구를 Dave가 초안 작성했다.
  - **TASK-B-356(Issue #1334) 추가분(10키)**: `auth_invalid_credentials`·`auth_email_not_confirmed`·`auth_account_exists`·`auth_password_invalid`·`auth_rate_limited`·`auth_unexpected`·`auth_signup_failed`·`auth_signup_profile_failed`·`inventory_not_found`·`inventory_below_zero` — zh/ja 초안 검수 동일 대상.
  - **TASK-B-354(Issue #1330) 추가분(18키)**: `invoice_not_found`·`invoice_already_finalized`·`invoice_already_canceled`·`invoice_finalize_reason_required`·`settlement_order_already_finalized`·`settlement_recalc_locked`·`settlement_items_locked`·`invoice_create_failed`·`cost_name_required`·`cost_amount_invalid`·`cost_currency_required`·`order_edit_status_invalid`·`master_order_bound`·`route_required_for_scheduled`·`measurements_stale`·`inbound_no_measurement_changes`·`ups_edit_registered_locked`·`ups_edit_status_locked` — zh/ja 초안 검수 동일 대상.
  - **TASK-B-352(Issue #1325) 추가분(9키)**: `not_ups_order`, `ups_actual_cost_status_invalid`, `ups_actual_charge_status_invalid`, `billing_finalize_status_invalid`, `shipper_scope_denied`, `manual_reason_required`, `already_delivered`, `agency_org_missing`, `status_change_denied` — zh/ja 초안 검수 동일 대상.
- **현재 상태**: 키 세트·ICU 플레이스홀더 일치(`errors-key-sync.test.ts`)는 자동 검증되지만, **문구의 자연스러움/용어 일관성은 사람 검수 대상**이다. Jaison 리뷰에서도 "머지 후 JSJung 검수 대상으로 IMP에 남겨 달라"고 요청.
- **영향**: 문구 품질 문제로 그치며 기능 오류는 아니다. 다만 고객 노출 문구이므로 검수 전까지 잠정 문구로 운영된다.
- **목표 구현**: zh/ja 원어민(또는 담당자) 검수 → 필요 시 `messages/{zh,ja}.json` `Errors.*` 및 `SHXK_TRANSLATION_DICT` 문구 수정. 이후 `errors-key-sync` + `translate.test.ts` 기대값 동기 갱신.
- **관련 파일**: `messages/zh.json`, `messages/ja.json`, `src/lib/shxk/translate.ts`, `tests/unit/i18n/errors-key-sync.test.ts`, `tests/unit/shxk/translate.test.ts`
- **예상 공수**: 0.1~0.2 MD (검수·문구 수정·테스트 기대값 갱신)
- **우선순위**: Low — 기능 무관, 표시 문구 품질
- **TASK-B-355(2026-11-17) 신규 키 목록 추가**: `Errors` **22종** — 보안 문구 원문1:1 8종(`find_member_not_found`, `find_corp_not_found`, `find_corp_admin_not_found`, `internal_error`, `password_reset_failed`, `password_change_failed`, `email_not_available`, `current_password_incorrect`) + 도메인 4종(`grade_promotion_individual_only`, `grade_promotion_pending_exists`, `grade_promotion_already_processed`, `cannot_suspend_self`, `voc_closed_not_revertable` = 5종) + 검증 힌트 9종(`withdraw_confirm_input`, `grade_fill_all_required`, `rate_carrier_from_required`, `rate_slabs_required`, `surcharge_required`, `exchange_amount_date_required`, `zone_date_required`, `qty_required`, `qty_reason_required`) — zh/ja 동일 잠정 초안(사람 검수 대상). **참고**: `qty_required`·`qty_reason_required`는 원문이 영어라 ko/en 동일값(원문 유지) — 한글화 여부는 검수 시 판단. `Errors` 총계 58→**80키**.
- **TASK-B-353(2026-11-16) 신규 키 목록 추가**: `Errors` 10종(`fetch_failed`, `status_outbound_confirm`, `status_cancel_inbound`, `status_ups_register`, `status_ups_undo`, `status_departure_confirm`, `status_departure_cancel`, `status_departure_undo`, `own_shipper_outbound`, `own_shipper_only`) + `WarehouseOutbound.confirm_outbound_partial_failed` + `WarehouseInbound.{cargo_found, no_measurements, measurements_saved}` — zh/ja 문구는 동일하게 **잠정 초안**(위 사람 검수 대상에 포함). 참고: `zh`·`ja`에는 `WarehouseInbound`·`WarehousePickup` 네임스페이스 자체가 없어(기존 결함, DEF-B-156 계열) 이번에 `WarehouseInbound` 블록을 신규 생성해 신규 3키만 추가했다(기존 키 미생성).

---

## [IMP-186] 단일 파일 꼬리 추가형 번호(회귀맵 §번호·IMP ID) 병렬 작업 충돌 — 채번 방식 개선

- **발견 경위**: 2026-11-14, TeamB_Dev→develop 통합 사전 검토 중 `LIVE_REGRESSION_TEST_MAP.md`(§번호)와 `scratch/post_launch_improvements.md`(IMP ID) 두 파일에서 양 브랜치가 같은 번호를 꼬리에 추가한 충돌이 발생(PR #1303에서 해소). 동일 원인이 TASK-B-350/B-351 재작업, Issue #1291(회귀맵 분할 결정, DEF-B-157)로 이미 관측되었고, TASK·DEF 번호는 `next-task-number.sh`·`next-def-number.sh`로 대응했으나 **회귀맵 §번호와 IMP ID에는 채번 도구가 없다**.
- **현재 상태**: 병렬 작업(Team A/B)이 같은 시점에 각자 "다음 번호"를 꼬리에 붙이면 병합 시 번호가 겹친다. 이번 충돌 해소 결과 — 회귀맵 Team B §76~83을 §77~84로 재부여, Team B IMP-171→184·IMP-172→185로 재부여(관련 task file 참조 정정). 해소 비용과 참조 오류 위험이 수작업에 있다.
- **임시 조치**: 같은 날 통합 주기 개정(105, 2026-11-14 — 당일 KST 23:00까지 완료분은 당일 반영)으로 브랜치 간 간격을 줄여 충돌 빈도를 낮춤. 충돌 시 develop 번호를 유지하고 후행 브랜치를 재부여.
- **목표 구현**: (A) IMP ID — `next-imp-number.sh [A|B]`로 채번하거나 항목을 `scratch/imp/IMP-NNN.md` 개별 파일로 분리(꼬리 추가 충돌 제거) (B) 회귀맵 — §번호 의존 제거(도메인별 파일 분할 또는 번호 없는 앵커)와 `next-section-number.sh`; **Issue #1291(분할 결정)과 함께 Edward 판단**. 어느 쪽이든 기존 참조(task file 등)의 번호 이전 계획 필요.
- **관련 파일**: `docs/08_Self_Audit/Checklists/LIVE_REGRESSION_TEST_MAP.md`, `scratch/post_launch_improvements.md`, `scripts/next-task-number.sh`·`scripts/next-def-number.sh`(참고 패턴), Issue #1291, `docs/00_GUIDE/105_MULTITEAM_GOVERNANCE.md`
- **예상 공수**: (A) 0.3~0.5 MD, (B) 1 MD 내외(분할 범위에 따라)
- **우선순위**: Medium — 기능 무관이나 병렬 작업이 늘수록 병합마다 재발

---

## [IMP-187] develop→TeamB_Dev 동기화 사전 점검 도구 (`check-branch-drift.sh`)

- **발견 경위**: 2026-11-14, 105 개정(동기화를 Team B 리더가 착수 전·통합 PR 제출 전에 수행) 논의 중 — 동기화 판단에 필요한 정보(뒤처진 커밋 수, 예상 충돌 파일, 진행 중 브랜치와의 겹침)를 얻는 표준 도구가 없다.
- **현재 상태**: 수동으로 `git rev-list --count TeamB_Dev..develop`, `git merge --no-commit --no-ff develop`(시험 병합), `git merge-tree`를 사용해야 한다. 담당자별로 절차가 달라질 수 있고, 2026-10-01~11-14 198커밋 뒤처짐은 확인 수단·점검 습관이 없어 방치된 결과.
- **임시 조치**: 105 §"develop → TeamB_Dev 동기화"에 수동 명령을 명시. 충돌 파일·해소 방식은 PR 본문에 기록.
- **목표 구현**: `scripts/check-branch-drift.sh [팀브랜치]` — ① 뒤처진 커밋 수 ② 시험 병합(격리 워크트리, 결과 폐기) 충돌 파일 목록 ③ develop 쪽 변경 공유 파일(회귀맵·IMP·Ds-11·`package.json`·락파일·마이그레이션 등) ④ 선택: 진행 중(`status:in-progress`) 브랜치와 변경 파일 겹침. `agent-worktree-init.sh`·`check-db-freshness.sh`와 같은 방식으로 착수 시 자동 호출 검토. advisory로 시작(차단하지 않음).
- **관련 파일**: `docs/00_GUIDE/105_MULTITEAM_GOVERNANCE.md`, `scripts/agent-worktree-init.sh`·`scripts/check-db-freshness.sh`(참고 패턴), IMP-186
- **예상 공수**: 0.5 MD
- **우선순위**: Medium — 동기화 누락이 번호·파일 충돌과 통합 지연으로 이어짐(IMP-186과 한 쌍)

---

## [IMP-188] `next-task-number.sh`가 Issue만 있는 Task 번호를 감지하지 못해 채번 충돌 발생

- **발견 경위**: 2026-11-15, DEF-146 영향 분석 Task 발령 중 `./scripts/next-task-number.sh A`가 `TASK-1150`을 반환했으나 이미 같은 번호의 Issue(#1309, 회귀맵 이전 Task)가 발령되어 있었다. 발령 직후 이슈 제목을 TASK-1151로 정정해 실제 충돌은 피했다.
- **현재 상태**: 스크립트는 `.agent/tasks/TASK-*` 파일명만 기준으로 다음 번호를 계산한다. R-17에서 Task는 Issue로 먼저 발령되고 상세 파일은 담당 Agent가 착수 시 생성하므로, **발령~착수 사이의 Task 번호가 감지되지 않는다**(blocked 상태로 오래 대기하는 Task일수록 위험).
- **임시 조치**: 발령 전 `gh issue list --state all --search "TASK-NNNN"`로 번호를 수동 확인.
- **목표 구현**: `next-task-number.sh`·`next-def-number.sh`가 task file뿐 아니라 `gh issue list --state all`의 제목(`TASK-N`·`DEF-N`)도 조회해 최댓값+1을 반환(gh 미인증 시 경고와 함께 파일 기준 폴백). IMP-186·IMP-187과 함께 채번 일원화 검토.
- **관련 파일**: `scripts/next-task-number.sh`, `scripts/next-def-number.sh`, R-19(번호 채번 규칙)
- **예상 공수**: 0.2 MD
- **우선순위**: Medium — 번호 중복은 Issue #358에서 이미 반복 확인된 사고 유형

---

## [IMP-189] `admin` 서버 액션 15모듈의 역할 판정이 인라인 중복 — RBAC 권한표(`checkPermission`) 미사용

- **발견 경위**: 2026-11-15, TASK-1151(Issue #1314 / DEF-146) 취약점 도달 가능성 분석 중 "미들웨어를 우회하면 남는 2차 방어선"을 추적하다 발견(DEF-147 참조).
- **현재 상태**: `src/app/actions/admin/*.ts` 15모듈 중 `checkPermission()` 사용 **0건**. 역할 판정은 ① `validateAdminAction()` 6모듈 ② `profile.role !== USER_ROLES.X` 인라인 비교 6모듈 ③ 역할 검사 없음 1모듈(`auth.ts`, 본인 계정 작업)로 **분산**되어 있다. 모듈마다 허용 역할 집합이 조금씩 달라(`ADMIN`만 / `ADMIN+MANAGER` / `ADMIN+MANAGER+CUSTOMS_BROKER` 등) 권한표를 코드로 파악할 수 없고, 페이지 레벨 게이트도 22건 중 11건이 없다(DEF-147).
- **임시 조치**: 현행 유지. TASK-1151 보고서 §3.1과 DEF-147에 실태 표를 남겨 판단 근거 확보.
- **목표 구현**: IMP-001(RBAC DB 기반 전환)과 함께 — `admin` 액션의 역할 판정을 `checkPermissionDB`/`checkPermission` 단일 경로로 통일하고, 허용 역할 집합은 `rbac.ts` 권한표로 이동. 아울러 `admin/layout.tsx` 서버측 역할 게이트 신설(DEF-147 권장 조치 1)로 페이지·액션 이중 방어 구조 확립.
- **관련 파일**: `src/app/actions/admin/*.ts`, `src/lib/auth/rbac.ts`, `src/lib/auth/guards.ts`, `src/app/[locale]/(dashboard)/admin/layout.tsx`(신설), `src/lib/auth/proxy.ts`, `.agent/defects/DEF-147_admin페이지_역할게이트_미들웨어단독.md`
- **예상 공수**: 0.5~1 MD (역할 정책 확정 + 액션 15모듈 정리 + 페이지 게이트 + 회귀)
- **우선순위**: Medium — 현재 직접 유출은 미확인(액션 가드·RLS가 2차 방어)이나 미들웨어 우회 취약점과 결합 시 노출. IMP-001과 동일 방향이라 통합 진행이 효율적

---

## [IMP-190] `tests/**` 기존 타입 오류 212건 — Next 16.3+ `tsc` CLI 타입 검사에서 빌드 실패 요인

- **발견 경위**: 2026-11-16, TASK-1153(Issue #1320 / DEF-146 P0) `next` 16.4.6 상향 중 D_Kai가 발견. Next 16.3+는 `experimental.useTypeScriptCli` 기본값이 tsc CLI라 `tests/**`의 기존 타입 오류가 표면화되어 `npm run build`가 실패했다.
- **현재 상태**: `next.config.ts`에 `experimental: { useTypeScriptCli: false }`(+ `TODO(IMP-190)`)를 두어 16.2.4와 동일한 동작(JS 컴파일러 API)을 유지 중. CI 타입 검사는 advisory(IMP-134)이며 오류 212건은 그대로다.
- **임시 조치**: 위 옵션으로 빌드 통과 유지. 이 옵션은 실험적(`experimental`)이라 이후 Next 버전에서 제거·변경될 수 있다 — Next 상향 때마다 `npm run build` 결과를 확인한다.
- **목표 구현**: `tests/**` 타입 오류를 정리하거나 `tsconfig`에서 tests를 빌드 대상에서 분리(별도 `tsconfig.test.json`)한 뒤 `useTypeScriptCli: false` 제거. 오류 212건의 분류(구 mock 타입·`any` 누락 등)를 먼저 측정.
- **관련 파일**: `next.config.ts`(57행 TODO), `tsconfig.json`, `tests/**`
- **예상 공수**: 1~2 MD (분류 후 확정)
- **우선순위**: Low~Medium — 현재 빌드·운영 영향 없음, 단 `experimental` 옵션 의존이라 Next 상향 시 재발 위험(PoC 도구 설정도 `.mjs`로 우회 중, 문서 231 v1.7)

---

## [IMP-191] SHXK createorder `consignee.*` 미전송 8개 필드 — 신규 컬럼·UI 필요 (결정 요청)

- **발견 경위**: 2026-11-16, TASK-B-346 PR③(Issue #1278)에서 SHXK createorder `consignee.*` 18개 필드를 감사한 결과, 명세(`docs/80_RawData/Phase8_UPS_API_리서치_결과.md` 130~147행)에 있으나 현재 payload에 전송되지 않는 8개 필드를 확인했다.
- **미전송 필드**: `consignee_district`(구/군, 300)·`consignee_doorplate`(문패번호, 300)·`consignee_areacode`(지역코드, 10)·`consignee_mobile`(휴대폰, 100)·`consignee_fax`(팩스, 100)·`consignee_certificatetype`(증명서유형: ID/PP)·`consignee_certificatecode`(증명서번호, 50)·`consignee_credentials_period`(증명서 유효기간, 50).
- **현재 상태**: 위 8개는 `zen_orders`에 대응 컬럼이 없고 입력 UI도 없어 payload 매핑 자체가 불가능하다. 필수(Y)는 아니나 `district`·`areacode`·`mobile`은 일부 국가(아시아·중남미 등)의 수취인 통관·배송 정확도에 영향을 줄 수 있고, `certificatetype`/`certificatecode`/`credentials_period`는 특정 국가의 신분증 기반 통관에 요구될 수 있다.
- **목표 구현(택1 또는 단계적)**: ① 컬럼·UI 신설 후 매핑(district·doorplate·areacode·mobile·fax) ② 증명서 3종은 별도 정책 결정 후 진행 ③ 불필요 확정 시 Ds-11 감사 표에 "미전송 확정"으로 종결.
- **관련 파일**: `supabase/migrations/`(신규), `src/lib/ups/label-mapping.ts`, `src/lib/validation/order.ts`, `src/lib/validation/shxk-limits.ts`, `src/components/orders/OrderRegistrationForm.tsx`, `docs/02_Analysis/Ds_11_API_상세_명세서.md`
- **예상 공수**: 1.5~3 MD (컬럼·RPC·UI·복원·검증·회귀, 필드 수에 비례)
- **우선순위**: Low~Medium — 현재 운영상 거부 사례 미확인. 실제 SHXK 거부/반송 로그에서 특정 필드 부재가 원인으로 확인되면 상향.
- **결정 요청**: Jaison/JSJung — 위 8개 필드별 필요 여부(결정 요청 표는 Issue #1278 PR③ 코멘트 참조).

---

## [IMP-192] `ups-actual-cost`/`ups-actual-charges` 실패 지점의 핵심 알림(`logClientError(CRITICAL)`) 미구성

- **발견 경위**: 2026-11-16, TASK-B-352(Issue #1325)에서 두 파일의 모든 실패 반환 지점에 `logger.error`/`logger.warn`을 보강(#1183 처리)하면서, ZEN_A4 핵심 지점 알림 4기준(금전·고객접점·침묵성·사고이력)을 대조한 결과 **`ups-actual-*`는 3개 기준 해당**(실비·청구 기록=금전 영향 / 오더 상세 화면 노출=고객접점 / #1183 이력)했다.
- **현재 상태**: B-352는 로그만 보강했고, `logClientError()`(→`zen_error_logs` `/admin/error-logs`) 연동은 Task 지시상 **범위 밖**으로 두었다. 따라서 원가/청구 저장 실패는 Sentry/Axiom/Vercel 로그에는 남으나 운영자 화면(`/admin/error-logs`)에는 자동 노출되지 않는다.
- **영향**: 정산 금액 정합성에 직결되는 DB 쓰기 실패가 운영자 대시보드에서 보이지 않아, 침묵성 실패(수동 확인 전까지 미인지) 가능성이 남는다.
- **목표 구현**: `ups-actual-cost.ts`·`ups-actual-charges.ts`의 DB 쓰기 실패(약 20지점) 중 금전 영향 상위 지점(원가 upsert, 인보이스 금액 갱신, 조정 비용 insert/update, 마감 후 조정 실패)에 `logClientError(CRITICAL)` 연동 + 알림 문구/식별자 설계. 기존 #1181~#1185 알림 파이프라인과 중복 방지 정책 확인 필요.
- **관련 파일**: `src/app/actions/finance/ups-actual-cost.ts`, `src/app/actions/finance/ups-actual-charges.ts`, `src/app/actions/misc/monitoring.ts`(`logClientError`), `GOV_COMMON.md` ZEN_A4
- **예상 공수**: 0.3~0.5 MD (연동 지점 선정 + 중복/노이즈 정책 + 알림 확인 테스트)
- **우선순위**: Medium — 기능 장애는 아니나 금전 정합성 영역의 침묵 실패 방지
- **범위 보강(2026-11-26, Aiden)**: TASK-B-381 PR-2(PR #1544)가 추가한 `src/app/actions/finance/ups-settlement.ts`(정산마감 RPC 실패·통화 변환 실패·예외 경로)도 같은 금전 지점이며 4기준 중 ①금전·④사고 이력 2개 해당(핵심 지점)이다. PR-2는 `logger.error`까지만 구현하고 알림은 이 항목에서 함께 처리한다. 알림 수신자·문구는 새 정산마감 화면(PR-4a) 확정 후 설계.
- **범위 보강 2(2026-11-26, Aiden — TASK-B-395/IS #1181 판정표·Edward 승인)**: `src/app/actions/operations/ups-labels.ts`의 SHXK 연동 실패 지점(`createorder` 거절·매핑 누락(도착국·운송방법 미확인)·헬퍼 DB 오류)도 같은 핵심 지점 후보다(침묵성 해당, DEF-B-142 전례, 2026-11-26 `createorder` 거절 사고 IS #1552 포함). 로그 보강은 TASK-B-395로 끝나고 **`logClientError(CRITICAL)` 알림은 이 항목에서 함께 처리**한다. 알림 대상·문구와 노이즈 정책(`PGRST116` 행 없음은 알림 제외)은 설계 시 정한다.


---

## [IMP-193] `settlement`·`orders` 금전/고객접점 실패 지점의 핵심 알림(`logClientError(CRITICAL)`) 미구성

- **발견 경위**: 2026-11-17, TASK-B-354(Issue #1330)에서 `settlement.ts`·`orders.ts`의 사용자 도달 오류를 로케일 문장으로 전환하고 실패 반환/throw 직전에 `logger.error`/`logger.warn`을 보강했다. ZEN_A4 핵심 지점 알림 4기준(금전·고객접점·침묵성·사고이력)을 대조한 결과 정산 마감·마감 후 조정·입금 상태 변경(`settlement.ts`)과 오더 등록/수정/상태 전이(`orders.ts`)가 **3~4개 기준 해당**이다.
- **현재 상태**: 로그만 보강했고 `logClientError()`(→`zen_error_logs` `/admin/error-logs`) 연동은 Task 지시상 범위 밖. 따라서 정산/인보이스/오더 저장 실패가 운영자 화면에 자동 노출되지 않는다.
- **영향**: 금전 정합성(인보이스 금액/마감/입금) 및 고객 접점(오더 등록·수정) 실패가 침묵할 수 있다.
- **목표 구현**: `settlement.ts`(finalize/markInvoiceFinalized/updatePaymentStatus/createPostFinalizationAdjustment)와 `orders.ts`(createOrder/updateOrder/updateOrderStatus)의 DB·RPC 실패 상위 지점에 `logClientError(CRITICAL)` 연동. 기존 #1181~#1185 및 IMP-192(`ups-actual-*`) 알림과 중복·노이즈 방지 정책을 함께 설계.
- **관련 파일**: `src/app/actions/finance/settlement.ts`, `src/app/actions/operations/orders.ts`, `src/app/actions/misc/monitoring.ts`(`logClientError`), `GOV_COMMON.md` ZEN_A4
- **예상 공수**: 0.5 MD (지점 선정 + 중복 정책 + 알림 확인 테스트)
- **우선순위**: Medium — 기능 장애는 아니나 금전/고객접점 영역의 침묵 실패 방지


---

## [IMP-194] 상태 전이 거부 사유(`validation.message`·`availability.message`)가 사용자 문구에서 빠짐 — 사유 파라미터화 후속

- **발견 경위**: TASK-B-354(Issue #1330)에서 `orders.ts`의 상태 전이 거부를 `Errors.status_change_denied`/`ups_edit_registered_locked` 등 로케일 키로 대체하면서, 기존에 사용자에게 표시되던 구체 사유(`canChangeStatus().message`, UPS 수정 불가 사유)는 `logger.warn`에만 남게 되었다.
- **현재 상태**: 사용자는 "상태를 변경할 권한이 없습니다." 같은 일반 문구만 보고, 어떤 규칙에 걸렸는지 알 수 없다(로그에는 남음).
- **영향**: 관리자/대리점이 상태 변경 실패 원인을 화면에서 파악하기 어려워 문의·재시도 증가 가능.
- **목표 구현**: `Errors.status_change_denied`에 `{reason}` 파라미터를 추가하고, `canChangeStatus`/`getUpsEditAvailability`의 사유를 로케일별 키(예: `status_change_reason.*`)로 매핑해 전달. 사유 코드 표를 `lib/logistics/status-machine`에 정의.
- **관련 파일**: `src/app/actions/operations/orders.ts`, `src/lib/logistics/status-machine.ts`, `src/lib/orders/ups-edit-availability.ts`, `messages/{ko,en,zh,ja}.json`
- **예상 공수**: 0.3~0.5 MD (사유 코드 매핑 + 4개 로케일 문구 + 테스트)
- **우선순위**: Low~Medium — 기능 장애는 아니나 운영 UX 개선

---

## [IMP-195] `changePassword`·회원가입 비밀번호 정책 위반 사유가 `generic` 치환으로 약화 — Supabase 오류 코드별 세분화 후속

- **발견 경위**: TASK-B-355(B-355 리뷰)에서 `changePassword`의 Supabase 원문 노출을 `generic`으로 치환했고, TASK-B-356(Issue #1334)에서 회원가입 비밀번호 오류도 `Errors.auth_password_invalid`("비밀번호가 보안 정책을 충족하지 않습니다.")로 통일했다. 결과적으로 "최소 길이/문자 조합/재사용 금지" 등 구체 사유가 사용자에게 전달되지 않는다.
- **현재 상태**: Supabase `AuthApiError`의 `code`(예: `weak_password`)를 활용하지 않고 메시지 문자열 매칭으로만 분기한다.
- **영향**: 사용자가 비밀번호 정책을 만족시키기 위해 시행착오를 반복할 수 있다(기능 오류는 아님).
- **목표 구현**: Supabase 오류 `code`/`weak_password.reasons`를 코드별 로케일 문구로 매핑(길이·조합·재사용 등). `changePassword`·`signup` 공통 헬퍼로 정리.
- **관련 파일**: `src/app/[locale]/(auth)/login/actions.ts`, `src/app/actions/admin/auth.ts`, `messages/{ko,en,zh,ja}.json`
- **예상 공수**: 0.3 MD (코드 매핑 + 문구 + 테스트)
- **우선순위**: Low — 보안 정보 비노출은 유지하면서 안내 품질만 개선

## [IMP-196] SHXK 핵심 지점 실시간 알림 구성 (createorder·getnewlabel·pollTracking)

- **발견 경위**: 2026-11-17, TASK-B-357(#1351) 로그 커버리지 작업의 핵심 지점 알림 4기준 판정 중 확인 — 특히 `app/api/cron/ups-tracking-poll/route.ts`의 `if (!trackData) continue`는 폴링 실패를 **무음으로 건너뛰어**(이전엔 로그조차 없었음) DEF-B-142(SHXK 인증키 미등록 장기간 무음 사고)와 같은 침묵 실패 패턴이 남아있었다.
- **현재 상태**: TASK-B-357로 `lib/shxk/order.ts`·`tracking.ts` 실패 분기에 `logger.warn/error`가 도입되어 **로그는 남지만**, 능동 통지(알림)는 없다 — 운영자가 로그를 능동 확인해야만 알 수 있다.
- **임시 조치**: TASK-B-357의 logger 도입(로그 확보) + cron/호출자 기존 로그.
- **목표 구현**: 4기준 중 2개 이상 해당 지점(`createorder`②고객접점+④사고이력, `getnewlabel`②+④, `pollTracking` cron 경로③침묵성+④)의 실패 시 GOV 핵심 지점 실시간 알림 경로(`logClientError` severity `CRITICAL` → zen_error_logs + 인앱+이메일, GOV v3.4/v3.5)로 자동 통지. 대상·심각도 임계값 설계 필요.
- **관련 파일**: `src/lib/shxk/order.ts`, `src/lib/shxk/tracking.ts`, `src/app/api/cron/ups-tracking-poll/route.ts`, `src/app/actions/misc/monitoring.ts`(logClientError)
- **예상 공수**: 0.5~1 MD (알림 경로 재사용 시 하한)
- **우선순위**: High —침묵성(③, cron) + 과거 사고(④, DEF-B-142) 동시 해당

---

## [IMP-197] 오더정산 목록(`getOrdersForCostSettlement`) 확장성 — 500건 상한·URL 길이·서버측 기간 필터/페이지네이션

- **발견 경위**: TASK-B-366(Issue #1376) Jaison 리뷰. 목록은 `DELIVERED`+`UPS` 오더를 최대 500건 조회한 뒤 배송완료일로 메모리 필터링하고, 보조 조회 3곳에 `.in('order_id', ids)`로 uuid 최대 500개(≈19KB)를 쿼리스트링에 싣는다.
- **현재 상태**: 오더가 500건을 넘으면 기간 내 오더가 누락될 수 있고, 500건 근접 시 414/연결 거부 가능성이 있다. 화면 Task(#1367)에서 서버측 기간 필터·페이지네이션과 함께 처리 필요.
- **목표 구현**: `order_status_history` DELIVERED 시각을 조인/서브쿼리로 서버 필터링, 페이지네이션 도입, `.in()`은 청크 분할(예: 100개) 또는 RPC로 대체.
- **관련 파일**: `src/app/actions/finance/ups-actual-cost.ts`(`getOrdersForCostSettlement`), 후속 화면 컴포넌트(#1367)
- **예상 공수**: 0.5 MD (쿼리 개편 + 화면 연동)
- **우선순위**: Medium — 데이터 증가 시 목록 누락·오류로 이어짐

---

## [IMP-198] 오더정산 후 잠금의 TOCTOU·RLS 경로 검증 공백

- **발견 경위**: TASK-B-366(Issue #1376) Jaison 리뷰(비차단). `recordUpsActualCost`/`recordActualCostAndFinalize`가 `SETTLED`를 읽은 뒤 저장하는 사이에 `markOrderCostSettled`가 끼어들 수 있고(TOCTOU), 통합 테스트는 service role 클라이언트를 사용해 Admin 세션의 RLS UPDATE 경로를 검증하지 않는다.
- **현재 상태**: 관리자 전용·저확률이라 사고 위험은 낮으나, 이론상 정산 후 원가가 덮어써질 수 있다. RLS 경로는 JSJung이 병합 후 화면에서 확인 예정.
- **목표 구현**: B-367 또는 청구서 DB(#1365) 병합 후 DB 트리거/조건부 UPDATE(`WHERE cost_settlement_status='NOT_SETTLED'`)로 저장 자체를 원자적으로 차단하고, Admin 사용자 세션 기반 RLS 통합 테스트 추가.
- **관련 파일**: `src/app/actions/finance/ups-actual-cost.ts`, `supabase/migrations/`(트리거 도입 시), `tests/integration/task-b366-cost-settlement.test.ts`
- **예상 공수**: 0.3~0.5 MD (트리거 또는 조건부 UPDATE + RLS 테스트)
- **우선순위**: Low~Medium — 금전 정합성 방어선 보강

---

## [IMP-199] 청구서 DB 카운터 GRANT 최소화 + 발행 합계 검증·CLOSED 후 불변 컬럼 검토 (PR #1397 비차단 리뷰 항목)

- **발견 경위**: 2026-11-19 TASK-B-359(#1365) PR #1397의 Jaison 검토에서 비차단 항목으로 지적된 4건.
- **현재 상태**:
  1. `zen_billing_statement_seq`에 `GRANT ALL ... TO authenticated`가 남아 있음 — RLS(정책 0개)로 실해는 없으나 최소권한 원칙에 어긋남 (`REVOKE ALL ... TO authenticated` 정리 권장).
  2. 헤더 `total_amount`와 항목 `SUM(line_total)` 일치가 DB에서 강제되지 않음 — 발행 시 트리거에서 합계 검증(불일치 시 거부)을 검토.
  3. CLOSED 후 `paid_date`·`closed_at` 변경 가능(금액 `paid_amount`는 조건 3 CHECK로 고정) — 발행 후 불변 컬럼 목록 포함 여부 검토.
  4. `statement_no` 직접 지정 가능 — 수정 1(DRAFT 한정 INSERT)·형식 CHECK·UNIQUE로 실위험이 낮아 허용됨(현상 기록용).
- **목표 구현**: ① GRANT REVOKE 정리(마이그레이션), ② 발행 트리거 내 합계 검증 + 테스트, ③ CLOSED 후 감사 컬럼 불변화 여부 결정·반영.
- **관련 파일**: `supabase/migrations/20261119090000_task_b359_billing_statement_db.sql`, `tests/unit/migrations/taskb359-billing-statement-db.test.ts`
- **예상 공수**: 0.5 MD
- **우선순위**: Medium — ②는 금전 합계 무결성, ③은 경미, ①은 방어적 위생

---

## [IMP-200] 오더정산 되돌리기의 청구서 포함 검사 TOCTOU — DB 트리거 원자적 방어

- **발견 경위**: 2026-11-20 TASK-B-367(#1377) Jaison 배정 코멘트 사전 지적 + 구현 중 확인. `unmarkOrderCostSettled`가 `zen_billing_statement_items`에 청구서 항목이 없는 것을 확인한 뒤 `zen_orders`를 `NOT_SETTLED`로 갱신하는 사이, 다른 트랜잭션이 같은 오더를 항목에 삽입하면 "청구서 포함 오더의 정산 해제"가 통과할 수 있다(IMP-198 계열 경합의 되돌리기 방향).
- **현재 상태**: 애플리케이션 레벨에서 `order_id` 기준 선조회 + 조건부 UPDATE(`.eq('cost_settlement_status','SETTLED')`)로 동시 되돌리기는 1건만 성공하도록 막혀 있으나, **항목 삽입과의 교차 경합은 차단하지 못함**. Admin 전용·저확률이라 즉시 사고 위험은 낮음. 실DB 통합 테스트는 항목 선행 삽입/헤더 CASCADE 해제 경로를 검증하며, 경합 자체는 재현하지 않음.
- **임시 조치**: 조회→UPDATE 순서 고정 + 조건부 UPDATE 영향 행 0건 검사, 청구서 항목 조회 오류를 "없음"이 아닌 실패로 처리. 경합 가능성은 task file `[발견 이슈]`·regression item에 기록.
- **목표 구현**: DB 트리거/제약으로 `cost_settlement_status='NOT_SETTLED'` 전이 시 해당 `order_id`의 `zen_billing_statement_items` 존재를 원자적으로 거부(또는 역방향으로 SETTLED 오더에 항목 INSERT 시 정산 상태를 되돌리는 트랜잭션과 직렬화). Admin 사용자 세션(RLS) 기반 경합 통합 테스트 추가. **IMP-198(정산 후 원가 덮어쓰기 TOCTOU)과는 반대 방향이므로 별도 항목으로 등록** — 기존 IMP-198에 덧붙이지 않음(Jaison 지시).
- **관련 파일**: `src/app/actions/finance/ups-actual-cost.ts`, `supabase/migrations/`(트리거 도입 시), `tests/integration/task-b367-unmark-cost-settled.test.ts`
- **예상 공수**: 0.3~0.5 MD
- **우선순위**: Low~Medium — 금전 정합성 방어선 보강, IMP-198과 함께 처리 가능
---

## [IMP-201] `exceljs@4.4.0` 유지 저하 대비 — 대체 검토 및 `WorkbookWriter` 미사용 가드 (조건부 수용 후속)

- **발견 경위**: TASK-B-360(Issue #1366) ⒝에서 Team B가 Excel 출력을 위해 `exceljs@4.4.0`을 `dependencies`에 추가(JSJung 결정 2026-11-21, 병합 PR #1411). Aiden이 2026-11-22 의존 경로를 검증하고 Edward 승인으로 **조건부 수용**했다.
- **현재 상태**: exceljs 마지막 publish는 2024-12(유지 저하). `package-lock.json` 검증 결과 `brace-expansion@1.1.14`가 개발 전용에서 **운영 의존성**으로 바뀌었고 `audit-baseline`이 12→15건(`brace-expansion:high`·`exceljs:moderate`·`uuid:moderate` 추가). 단 Team B 코드는 `new ExcelJS.Workbook()` + `wb.xlsx.writeBuffer()`(jszip 경로)만 사용하며, archiver·glob·brace-expansion이 실행되는 `WorkbookWriter`(스트리밍) 경로는 쓰지 않는다(exceljs 패키지 소스 확인: archiver는 `lib/stream/xlsx/workbook-writer.js`에서만 사용, `.glob()`·`.directory()` 호출 없음). `uuid`는 인자 없는 `uuidv4()`만 호출.
- **영향**: 현재 실질 위험은 낮으나, 향후 코드가 `WorkbookWriter`를 쓰거나 exceljs 전이 의존성에 새 권고가 생기면 도달 가능한 경로로 바뀔 수 있다. 유지 저하로 수정 버전이 나오지 않을 수 있다.
- **목표 구현**: ① `WorkbookWriter`·`archiver` 직접 사용을 금지하는 가드(회귀 테스트 또는 정적 점검)와 `audit-baseline` 사유 메모 보강 ② 대체 라이브러리 검토(A4·fitToWidth·인쇄 제목행·인쇄 영역 실설정이 가능한 후보 비교) 또는 exceljs 유지 근거 갱신 ③ develop 통합 시 `npm audit --omit=dev`를 baseline과 대조(통합 점검 항목).
- **관련 파일**: `src/lib/finance/billing/statement-excel.ts`, `scripts/audit-baseline.json`, `package.json`
- **예상 공수**: 0.3~0.5 MD (가드 0.1 + 대체 검토 0.2~0.4)
- **우선순위**: Low~Medium — 통합 시 대조(③)는 필수, ①②는 본 사업 착수 후 판단

---

## [IMP-202] `'use server'` 파일의 비async export를 CI에서 탐지하는 점검 신설 (DEF-B-162 재발 방지) — Team B 제안 #1417 채택

- **발견 경위**: TASK-B-360 산출물 `src/app/actions/finance/billing-statements.ts`(`'use server'`)가 동기 함수 `normalizeShipperName`을 export. 클라이언트 컴포넌트가 이 파일을 import하는 순간 `npm run build`가 `Server Actions must be async functions`로 실패(PR #1412·#1413). Team B가 IMP 제안 #1417로 건의, Aiden 채택(2026-11-22, Edward 승인).
- **현재 상태**: 수정은 PR #1416(TASK-B-368, 유틸 분리)으로 해소. 그러나 이 결함은 **잠복형**이다 — 클라이언트 import가 생기기 전까지 CI가 전부 통과(PR #1404·#1410·#1411 green)하다가 UI PR에서 처음 터졌다. 현재 점검 수단이 없어 같은 유형이 재발해도 UI PR 단계에서야 발견된다.
- **임시 조치**: 2026-11-22 Aiden이 TeamB_Dev `src/**` `'use server'` 파일을 1회 수동 전수 점검(비async export 0건 확인). 상시 장치 없음.
- **목표 구현**: ① 정적 점검 스크립트(예: `scripts/check-use-server-exports.mjs`, `npm run check:use-server`) — `'use server'` 파일의 top-level export 중 async 함수·type·interface 외(일반 function·const·let·class·enum, `export default`, 재export 포함)를 탐지해 목록 출력. ② CI `pr-checks.yml`에 **advisory(비차단)** 체크로 추가(기존 `check:ds11`·`check:doc-links`와 같은 방식, baseline 래칫 검토). ③ 이미 잡힌 유형 1건을 단언하는 단위 테스트(소스 문자열 단독 검사가 아닌 AST 또는 파싱 기반 여부는 설계 시 결정).
- **관련 파일**: `scripts/`(신규, Team A 소유 영역), `.github/workflows/pr-checks.yml`, `package.json`(scripts 항목), `tests/`
- **예상 공수**: 0.3~0.5 MD (스크립트 0.2 + CI 연동 0.1 + 테스트 0.1~0.2)
- **우선순위**: Low~Medium — 빌드 차단형 결함의 조기 탐지 장치. 담당은 미지정(본 사업 전 최소 발령 원칙에 따라 기록만, 발령은 별도 판단)

---

## [IMP-203] 회귀 테스트 실행 시간 단축 — vitest `projects` 분리(순수 단위 병렬 / 실DB 직렬) (#1427 협의 3번)

- **발견 경위**: TASK-1168(#1406) 검증 중 Riley가 전체 회귀가 로컬에서 10분 도구 한계에 걸린다고 보고(#1427). Aiden이 2026-11-22 develop에서 실측: 전체 365초(269파일·1979테스트), 파일별 테스트 실행 시간 합은 80초뿐이고 나머지는 파일마다 반복되는 environment·import 오버헤드. 41개 파일 부분 실측에서 `--maxWorkers=1` 62.66초 / `=4` 62.14초로 차이가 없음(`fileParallelism: false`가 워커 증설을 무력화). Edward 결정(2026-11-22): 1번(`--maxWorkers` 명시) 불채택, 2번(#1428) 보류 등록, 3번 IMP 등록만.
- **현재 상태**: `vitest.config.ts` L26 `fileParallelism: false` 하나로 269개 파일 전체를 직렬 실행한다. 설정 주석상 목적은 "통합 테스트가 DB 상태를 공유해 병렬 시 경합". 그러나 DB를 쓰지 않는 순수 단위 테스트까지 같은 제약을 받는다. `tests/unit/` 아래에는 `docker exec` 실DB 테스트(`migrations/`·`db/` 등 29개 파일)가 섞여 있어 디렉터리 기준 분리도 단순하지 않다.
- **임시 조치**: 회귀를 백그라운드로 실행해 결과를 파일로 저장하면 10분 도구 한계를 피할 수 있다(Aiden 실측 6분 5초). 구체 방법은 각 구현 Agent가 스스로 정한다(Edward 방침). CI는 같은 회귀를 약 4분 20초에 마친다.
- **목표 구현**: ① 파일별 DB 의존 여부를 분류(`docker exec`·`supabase` 호출 여부로 전수 grep, 분류 근거 기록). ② vitest `projects`로 순수 단위(병렬)와 실DB(`fileParallelism: false` 직렬) 분리. ③ 분리 전후 **전체 테스트 수·통과 수 동일** 및 CI 실행 시간 비교, 병렬 구간의 간헐 실패 여부 반복 실행으로 확인. ④ `test:regression` 동작·`check:lrtm` 영향 점검.
- **관련 파일**: `vitest.config.ts`, `package.json`, `tests/setup.ts`, `tests/unit/**`, `tests/integration/**`
- **예상 공수**: 1~1.5 MD (분류 0.5 + 설정 0.2 + 안정성 검증 0.3~0.8)
- **우선순위**: Low — 본 사업 전 최소 발령 원칙에 따라 기록만, 발령은 별도 판단. 위험: DB 경합 오분류 시 간헐 실패가 생겨 오히려 신뢰도를 떨어뜨릴 수 있으므로 검증 설계 필수. 관련: #1427(Close), #1428(보류, 2번).

---

## [IMP-204] `deploy-prod.sh` V2(alias 확인) 오탐 — `pipefail`+`grep -q` SIGPIPE 패턴 수정, 211 런북 §2-A 실배포 검증 문장 갱신

- **발견 경위**: 2026-11-23 운영 릴리즈(PR #1435, main `6e582047`)의 첫 실배포에서 `./scripts/deploy-prod.sh`가 10:11:02 KST exit 3("alias(zenith-lms-hazel.vercel.app)가 새 배포에 연결되지 않았습니다")으로 끝났다. 로그에는 `vercel inspect "$NEW_URL"`이 `Abort trap: 6`으로 비정상 종료한 직후였다. Edward 지시 하에 Aiden이 등록(R-15, Aiden 본인 발견).
- **현재 상태**: 같은 명령을 직접 재실행하니 정상이었고 Aliases에 `zenith-lms-hazel.vercel.app`이 연결돼 있었다. 즉 **스크립트의 실패 판정이 오탐**이었다(배포·V1·V3은 정상). `scripts/deploy-prod.sh`는 `set -euo pipefail`(22행) 상태에서 `vercel inspect "$NEW_URL" 2>&1 | grep -q "$ALIAS_HOST" && … || die 3 …`(127~128행)를 쓴다. `grep -q`는 첫 일치에서 바로 종료해 파이프를 닫으므로 앞단 `vercel inspect`가 쓰기 중 비정상 종료할 수 있고, `pipefail`이 그 종료 코드를 파이프 전체의 실패로 올려 `||` 쪽(`die 3`)이 실행된다(**추정 — 유력, 재현은 하지 않음**). 설치된 Vercel CLI는 51.6.1이다. 211 런북 §2-A의 "실제 배포 경로(`vercel --prod` 실행·URL 파싱·V1~V3)는 아직 실배포로 검증되지 않았다"(2026-10-29) 문장은 이번 첫 실배포 결과가 반영되지 않았다.
- **임시 조치**: 스크립트가 exit 3을 내면 배포 실패로 단정하지 않고, `vercel ls --prod`·`vercel inspect <URL>`(별도 실행)·`curl`로 V1~V3을 수동 확인한다. 2026-11-23은 이 방법으로 확인 후 진행했다.
- **목표 구현**: ① V2 확인을 `out="$(vercel inspect "$NEW_URL" 2>&1)"; grep -q "$ALIAS_HOST" <<<"$out"`처럼 출력을 변수에 담은 뒤 검사하도록 바꿔 파이프 SIGPIPE를 제거. ② `vercel inspect` 자체가 실패(비정상 종료·타임아웃)한 경우와 "alias 미연결"을 구분하고, 실패 시 몇 회 재시도(예: 3회) 후 판정. ③ 같은 패턴(`| grep -q` + `pipefail`)이 `scripts/` 다른 스크립트에 있는지 전수 점검. ④ 211 §2-A 검증 상태 문장을 실배포 결과(2026-11-23: V1·V3 자동 통과, V2 오탐 → 수정 후 재검증 필요)로 갱신하고, 수정 후 다음 배포에서 정상 경로를 확인한 뒤 다시 갱신.
- **관련 파일**: `scripts/deploy-prod.sh`, `docs/00_GUIDE/211_PRODUCTION_DEPLOY_RUNBOOK.md`
- **예상 공수**: 0.2~0.3 MD (스크립트 수정 0.1 + 전수 점검 0.05 + 런북 갱신 0.05~0.1). 정상 경로 재검증은 다음 배포 때.
- **처리 결과(2026-11-24, TASK-1175 / IS #1486 / PR #1495, 병합 `75823c24d`)**: **코드 수정 완료, 실배포 재검증은 다음 운영 배포 때.** `scripts/deploy-prod.sh` V2를 변수 캡처로 바꾸고 `vercel inspect` 실패와 alias 미연결을 구분(실패 시 3회 재시도)했다. 같은 패턴(`pipefail`+`| grep -q`)은 `scripts/agent-worktree-init.sh`에서 1곳 더 수정했고 나머지는 수정 불요로 판정했다. Aiden이 `verify_deploy`를 로컬 스텁으로 직접 재현했다: 정상 연결·alias 미연결·inspect 실패(3회 재시도)·일시 실패 후 성공은 의도대로 동작하고, 수정 전 코드는 inspect가 출력 직후 비정상 종료하면 alias가 연결돼 있어도 exit 3(오탐)을 냈다. 운영 배포는 수행하지 않았다. **다음 배포 때 V2가 오탐 없이 통과하는지 확인하고 이 항목을 종결한다.**
- **우선순위**: High — 2026-11-23 하루에 3회 재발(10:11·20:59·23:29 KST, 매번 수동 확인으로 우회)해 2026-11-24 Edward 확정으로 Medium→High 상향, **다음 배포 전 처리 권장**. 원 사유: 오탐이 "배포 실패"로 오인돼 중복 배포나 불필요한 롤백으로 이어질 수 있는 배포 가드의 신뢰성 문제. 본 사업 전 최소 발령 원칙에 따라 기록만, 발령은 별도 판단.

---

## [IMP-205] Vercel 함수 리전(`iad1`)과 운영 DB 리전(서울) 불일치로 인한 응답 지연 — **서울 전환 완료(2026-11-23), 잔여: 전후 정량 측정·외부 API 영향·DB 왕복 축소**

- **발견 경위**: 2026-11-23 운영 릴리즈 검증 중 Edward가 "조회 속도가 매우 느리다"고 지적. Aiden이 설정·로그를 확인해 등록(R-15, Aiden 본인 발견).
- **현재 상태**: 운영 Supabase(Zenith_LMS)는 **서울(ap-northeast-2)**, Vercel 서버 함수는 배포 빌드 출력상 **`iad1`(미국 동부)**이다. `vercel.json`(크론 3건만 있음)·코드(`preferredRegion` 등)에 리전 지정이 없어 Vercel 기본값을 쓰는 것으로 보인다. 2026-11-23 운영 로그에서 `validateUserAction`의 사용자 조회 약 0.2~0.7초, 프로필 조회 약 0.65~0.7초, 요율 조회 액션 시작~응답 약 2~3초가 관측됐다. 요청마다 DB를 순차로 여러 번 호출하는 구조라 미국 동부↔서울 왕복 지연이 누적되는 것으로 **추정**한다. **미확인**: 느린 화면이 어디인지, 이번 릴리즈 전후로 나빠졌는지(전후 비교 측정 없음), 지연 중 리전 불일치가 차지하는 비중. 2026-10월 오더 목록 개선(5초대 → 1.4~1.8초대, DEF-139~142) 당시에도 리전은 같았을 것으로 보이나(추정) 확인하지 않았다.
- **조치 결과(2026-11-23, 확인함)**: Edward가 Vercel 대시보드에서 Function Region을 `icn1`로 변경했다(프로젝트 설정 저장 11:41:20 KST, 코드·`vercel.json` 무변경). **함정**: 설정 저장 전(11:38:51)에 만든 첫 재배포는 `regions: ["iad1"]` 그대로였다 — 설정 변경은 **이후에 만드는 배포부터** 적용된다. Aiden이 `vercel redeploy <이전 배포> --target production`(Edward 지시, 11:47)으로 새 배포 `zenith-q7tg319ll`을 만들자 `regions: ["icn1"]`, 빌드 목록 함수 `[icn1]`, 응답 헤더 `x-vercel-id: icn1::icn1::…`(전환 전 `icn1::iad1::…`)로 반영됐다. 공개 페이지 `/ko` 첫 바이트는 전환 전 0.35~0.50초(5회) → 전환 후 워밍업 이후 0.16~0.21초(앞 3회 0.43~0.46초는 콜드 스타트 추정, 소표본). Edward가 오더 화면 로드 시간이 "확실히 개선"됐다고 확인했다. 전환 후 DB 행 수·오류 로그 이상 없음, 롤백 대상 `zenith-5okz1sawm`(iad1, 코드 동일) 유지.
- **미확인(잔여)**: ⓐ 로그 기반 전후 정량 비교 — `validateUserAction` 계측 로그를 Vercel CLI(최근 50~100건 제한)로 추출하지 못해 전환 후 숫자가 없다. ⓑ UPS·SHXK·Resend 등 외부 API 호출과 크론 3건(`pricing-schedule-apply`·`ups-tracking-poll`·`exchange-rate-sync`)의 전환 후 동작. ⓒ 전환 전 지연 중 리전이 차지한 비중은 수치로 확정하지 않았다(체감·공개 페이지 기준 개선만 확인).
- **임시 조치**: 없음.
- **목표 구현**: ① **측정 먼저** — 느린 화면(오더 목록·등록 2단계·로그인 등)별 서버 응답 시간과 DB 왕복 횟수를 로그로 측정해 기준선 작성. ② **함수 리전 서울 전환 검토** — 공식 문서상 기본 리전은 `iad1`, 프로젝트 기본 리전은 `vercel.json`/`vercel.ts`의 `regions`·대시보드 Functions Region·`vercel --regions`로 바꿀 수 있고, Hobby 플랜도 단일 리전은 지정할 수 있다고 안내돼 있다. 서울 리전 코드(`icn1`)가 함수 실행 리전 목록에 있는지와 현재 플랜의 제약은 **문서 검색으로 확인하지 못했으므로** 먼저 Preview 배포(`vercel --regions icn1`)로 검증한다. ③ 전환 시 **외부 API 호출 지연 변화** 확인 — UPS·SHXK·Resend 등 외부 호출은 서울에서 더 느려질 수 있다(미확인). 크론 3건은 `vercel.json`에 있으므로 `crons` 항목은 건드리지 않고 `regions`만 추가(Hobby 크론 제약 유의). ④ 리전과 무관한 보완 후보: 요청당 DB 왕복 줄이기(`validateUserAction`의 사용자·프로필 조회 통합, 독립 쿼리 병렬화). ⑤ 전환 후 전후 측정 비교, 이상 시 `regions` 제거 후 재배포 또는 이전 배포로 롤백.
- **관련 파일**: `vercel.json`(또는 신규 `vercel.ts`), `src/lib/auth`·`validateUserAction` 구현부, 운영 Vercel 프로젝트 설정(Functions Region)
- **예상 공수**: 측정 0.3 MD + 리전 전환 검증 0.3 MD(설정 변경 자체는 작으나 외부 API 영향 확인 필요) + 선택 보완 ④ 0.5~1 MD
- **우선순위**: **Low~Medium(갱신)** — 핵심인 서울 전환은 2026-11-23 완료·체감 개선 확인. 남은 것은 ① 목표 ②의 전후 정량 측정, ③ 외부 API·크론 영향 확인(다음 크론 실행 결과 확인으로 대체 가능), ④ DB 왕복 축소(선택). 리전 설정이 코드가 아닌 **대시보드 프로젝트 설정에만 존재**하므로 211 런북에 "리전은 프로젝트 설정(Functions Region), 변경 후에는 새 배포가 필요"를 명시해야 한다(IMP-204의 런북 갱신과 함께 처리 가능). 본 사업 전 최소 발령 원칙에 따라 기록만, 발령은 별도 판단.


---

## [IMP-206] 역할별 기능 허용 설정 기능 — 입고 실측 후 운임 스냅샷 재계산 허용 역할을 화면에서 선택 (Edward 지시 2026-11-23)

- **발견 경위**: 2026-11-23 TeamB_Dev 통합 검토(PR #1448) 중 `canWriteOrderRateSnapshot`(`src/lib/orders/rate-snapshot-refresh.ts`)가 ADMIN·ZENITH_SUPER_ADMIN·화주 조직·배정 대리점만 스냅샷 쓰기를 허용해, 입고 실측을 저장하는 MANAGER·OPERATOR는 스냅샷 갱신이 건너뛰어짐(warn 로그만 남음). Edward 확인: 입고 실측은 MANAGER·OPERATOR 모두 수행하며, **허용 역할은 코드 상수가 아니라 역할 설정 기능에서 선택할 수 있는 것이 바람직함**.
- **현재 상태**: `src/lib/auth/rbac.ts`는 역할별 메뉴 경로를 정적 매핑으로 정의한다(설정 저장소·관리 화면 없음). 기능 단위 허용 여부는 각 서버 액션 안의 하드코딩 역할 비교로 흩어져 있다.
- **임시 조치**: 통합 전 필수 조치(Issue #1449 C와 묶음)에서 스냅샷 재계산 허용 판단을 한 함수에 모으고 MANAGER·OPERATOR를 추가하는 최소 변경만 한다(허용 역할 판단 지점 단일화 — 이 IMP가 그 지점을 설정값으로 대체).
- **목표 구현**: ① 설계(R-11): "기능 키 × 역할" 허용 매트릭스 데이터 모델·API 명세(Ds-11) 확정, 기본값은 현행 하드코딩과 동일. ② 설정 저장(마이그레이션)·관리자 전용 편집 화면·변경 이력(감사). ③ 서버 액션이 허용 판단을 한 곳에서 조회(캐시 포함). ④ 첫 적용 대상은 "입고 실측 후 스냅샷 재계산". 가격 입력을 사람이 정하지 않고 서버가 DB 저장값으로 계산하는 구조는 유지, `is_manual` 수동 확정과 원가·수수료 열람은 설정 대상에서 제외(admin 고정).
- **관련 파일**: `src/lib/auth/rbac.ts`, `src/lib/orders/rate-snapshot-refresh.ts`, `src/app/actions/operations/orders.ts`, `docs/02_Analysis/ds11/`, 신규 마이그레이션·관리 화면
- **예상 공수**: 3~5 MD (설계 1 + 저장·API 1 + 화면 1 + 회귀·권한 테스트 1~2) — 추정
- **우선순위**: Low~Medium — 본 사업 전 최소 발령 원칙에 따라 기록만, 발령은 별도 판단. 선행 조건: #1449 C 완료(허용 판단 단일화). 관련: #1364, #1448.

---

## [IMP-207] 청구서 Excel 출력 조회의 `in()` URL 길이 제한 — 100~200건 청크 조회 (Team B 제안 IS #1418 1번 채택, IMP-197 연계)

- **발견 경위**: PR #1411(청구서 Excel 출력) 승인 검토 중 Jaison이 병합 후 후속(비차단)으로 지정, Team B가 IS #1418로 건의. 2026-11-24 Aiden 채택(R-15). 같은 IS의 2번(날짜 달력 검증, nit)·3번(JSDoc 겹침, 미관)은 IMP 번호 없이 반려 — 해당 파일을 수정하는 Task에서 처리.
- **현재 상태**: `src/lib/finance/billing/statement-excel-data.ts`(TeamB_Dev 소재, 통합 전 develop에는 없음)의 라벨·기준일·항목 조회가 청구서 항목 전체 order id를 한 번에 `.in('order_id', orderIds)`로 보낸다. UUID 37자 × N이라 수백 건 이상이면 프록시 URL 한도(대략 8~16KB)에 걸려 대형 청구서의 Excel 출력이 500으로 실패한다(데이터 정합성에는 영향 없음, 에러 로그 남음).
- **임시 조치**: 없음(대리점 월 청구 수백 건 규모에서 막힐 수 있음).
- **실측 근거(2026-11-24, D_Kai TASK-1172 로컬 재현 — IS #1458)**: 로컬 PostgREST에서 `.in('order_id', …)` UUID 개수를 늘려 GET 호출한 결과 **220개(요청 약 8.2KB)부터 HTTP 414**(300개 약 11.2KB도 414). 따라서 청크 크기는 **100개 이하(약 3.7KB)** 를 권장(200개는 한도 근접). 같은 계열: IMP-197(500건 상한 조회)도 같은 한도에 걸린다.
- **목표 구현**: 100~200건 단위 청크 조회로 분할(또는 RPC 대체). TeamB_Dev 쪽 IMP-197(오더정산 목록의 `.in()`·500건 상한)과 같은 계열이므로 통합 시 상호 참조하고 청크 헬퍼를 공용화 검토.
- **관련 파일**: `src/lib/finance/billing/statement-excel-data.ts`, `src/app/actions/finance/billing-statements.ts`
- **예상 공수**: 0.3 MD (청크 헬퍼 + 테스트)
- **우선순위**: Medium — 실사용 규모에서 대형 청구서 출력 불가. 본 사업 전 최소 발령 원칙에 따라 기록만, 발령은 별도 판단. 관련: IS #1418, IMP-197(TeamB_Dev).

---

## [IMP-208] 오더정산 S2 — 요율 스냅샷 없는 기존 오더의 시스템 등록값 대체 소스 (Team B 제안 IS #1432 채택)

- **발견 경위**: Dave가 TASK-B-369(IS #1425) 오더정산 S2 구현 중 건의(IS #1432). 2026-11-24 Aiden 채택(R-15).
- **현재 상태**: 시스템 청구·부피중량은 `zen_order_rate_snapshots.metadata.platform`에서만 읽는다. 스냅샷이 없는 과거 오더는 시스템 값이 `—`로 표시되어 "시스템 등록값 vs UPS 청구서값" 대비 목적이 약해진다. 화면은 정상 동작한다.
- **임시 조치**: 스냅샷 값이 없으면 `—` 표시.
- **목표 구현**: 스냅샷 우선, 없으면 `zen_order_packages`(중량·치수)와 `zen_ups_products.volumetric_divisor`로 청구·부피중량을 계산하는 서버측 fallback(신규 조회 액션 또는 Ds-11 등재 헬퍼). 계산 규칙은 `src/lib/ups/pricing-engine.ts`가 단일 출처.
- **관련 파일**: 오더정산 상세 페이지, `src/lib/ups/pricing-engine.ts`, `src/app/actions/finance/ups-actual-cost.ts`
- **예상 공수**: 0.3~0.5 MD
- **우선순위**: Low — 표시 보조 정보. 선행 조건: PR #1462(TASK-B-381) 구현 후 정산 화면 구조 확인. 본 사업 전 최소 발령 원칙에 따라 기록만. 관련: IS #1432.

---

## [IMP-209] 오더정산 관리자 역할 상수(`ADMIN_ROLES`) 공용 모듈 분리 (Team B 제안 IS #1433 채택, IMP-206 연계)

- **발견 경위**: Dave가 TASK-B-369(IS #1425) 리뷰 반영 중 건의(IS #1433). 2026-11-24 Aiden 채택(R-15).
- **현재 상태**: 오더정산 S1·S2 서버 페이지와 `ups-actual-cost.ts` 서버 액션이 `['ZENITH_SUPER_ADMIN','ADMIN','MANAGER']`를 각각 하드코딩한다(현재 값은 일치). 서버 액션 파일은 `'use server'`라 상수 export가 불가능하다. 한 곳만 바뀌면 페이지 접근과 액션 권한이 어긋날 수 있다.
- **임시 조치**: 세 곳의 값을 수동으로 일치 유지.
- **목표 구현**: `src/lib/auth/admin-roles.ts`(또는 rbac 인접)에 `ADMIN_ROLES`/`isAdminRole()` 단일 출처를 만들고 서버 액션·페이지 가드가 참조(기존 `assertAdmin` 동작 불변). PR #1476(TASK-B-373 PR-2)이 추출하는 요율 권한 공유 가드(`ups-rate-permissions.ts`)와 중복 정의되지 않도록 설계를 함께 정합하고, IMP-206(역할별 기능 허용 설정)의 선행 단계(허용 판단 단일화)로 삼는다.
- **관련 파일**: `src/app/actions/finance/ups-actual-cost.ts`, `src/app/[locale]/(dashboard)/finance/order-settlement/page.tsx`, `.../[orderId]/page.tsx`, `src/lib/auth/rbac.ts`
- **예상 공수**: 0.2 MD
- **우선순위**: Low~Medium — 권한 불일치 재발 방지. 본 사업 전 최소 발령 원칙에 따라 기록만. 관련: IS #1433, IMP-206.

---

## [IMP-210] 오더정산 S2 — UPS 청구서 PDF 첨부 (WBS 2.6 선택 범위, Team B 제안 IS #1434 채택)

- **발견 경위**: Dave가 TASK-B-369(IS #1425) WBS 2.6 선택 범위("UPS 청구서 PDF 첨부, 설계 Q8")를 화면·문구 범위 준수를 위해 미구현하고 건의(IS #1434). 2026-11-24 Aiden 채택(R-15).
- **현재 상태**: S2 상세에서 UPS 청구서 번호·발행일만 입력하며 PDF 원본은 첨부·조회할 수 없다.
- **임시 조치**: 없음.
- **목표 구현**: 기존 `invoice-files` 업로드/다운로드 액션을 재사용해 S2에 PDF 첨부·미리보기·다운로드 영역 추가. 권한·Storage RLS 경로 확인 필요.
- **관련 파일**: `src/app/actions/finance/invoice-files.ts`, `src/components/finance/order-settlement/OrderSettlementDetail.tsx`, Storage 정책
- **예상 공수**: 0.3~0.5 MD
- **우선순위**: Low — 선택 범위(증빙 편의). 선행 조건: PR #1462(TASK-B-381) 이후 정산 화면 구조 확정. 본 사업 전 최소 발령 원칙에 따라 기록만. 관련: IS #1434.

---

## [IMP-211] 화주 등급·할인율 수정(`updateAgencyShipperGrade`) 경로의 역마진 가드 — IMP-155 후속 (Team B 제안 IS #1467 채택)

- **발견 경위**: IS #1349(DEF-149 §1.1) Jaison 지시에 따라 TASK-B-374가 실측한 범위 한계를 Team B가 IS #1467로 건의. 2026-11-24 Aiden 채택(R-15), 우선순위는 Team B 제안(p3)에서 Medium으로 상향.
- **현재 상태**: `validateAgencyReverseMargin(supabase, agencyOrgId, zoneId, shipperDiscountRate)`는 zone 단위 정책(`zen_agency_pricing_policies`)의 `discount_rate`와 비교하므로 `zone_id`가 필수다. `updateAgencyShipperGrade(id, grade, discountRate)`는 등급·할인율만 받아 zone 컨텍스트가 없어 이 함수를 호출할 수 없고, zone 요율 설정 경로(`zone-discounts.ts:65`)에만 가드가 적용돼 있다. 즉 **등급·할인율 변경 경로는 IMP-155의 역마진 가드를 우회**한다. TASK-B-374는 소유권 가드만 구현했다.
- **임시 조치**: 없음(운영자 주의에 의존).
- **목표 구현**: 설계 의견 선행. 선택지 — ① 해당 대리점의 활성 정책 전체를 조회해 `discountRate <= min(policy.discount_rate)`를 검증(권장, 정책 없으면 종전대로 허용), ② zone 정책 미보유 시 명시적 기본 상한을 정책 테이블에 추가(설계 변경), ③ `discountRate` 변경분만 검증 범위로 한정. 정책 행이 전부 없는 대리점과 일부 zone만 보유한 대리점의 기대 동작은 설계에서 확인.
- **관련 파일**: `src/lib/ups/discount-guard.ts`, `src/app/actions/agency/zone-discounts.ts`, `updateAgencyShipperGrade`(`src/app/actions/agency/shippers.ts`)
- **예상 공수**: 0.5 MD
- **우선순위**: Medium — 가격을 정하는 경로의 가드 누락(금전적 영향). 본 사업 전 최소 발령 원칙에 따라 기록만, 발령은 별도 판단. 관련: IS #1467, IMP-155, IS #1349.

---

## [IMP-212] 청구서 번호 채번 함수(`next_billing_statement_seq`) 후속 — 월 순번 상한 소진·허용 역할의 직접 호출 한계 (PR #1474 검토 후속, Aiden 발견)

- **발견 경위**: 2026-11-23 PR #1474(TASK-B-378, 채번 함수 역할 검사·GRANT 정렬) 검토 중 Aiden이 발견, 두 항목을 후속으로 남김. 2026-11-24 Edward 승인으로 등록(R-15, Aiden 본인 발견).
- **현재 상태**: ① 월 순번이 10,000번째에서 절단되어 `statement_no` UNIQUE 충돌로 청구서 생성이 실패한다(PR #1474가 동작을 실측해 테스트로 고정만 함). ② 역할 검사만으로는 "청구서 생성 RPC 경로에서만 실행"이 보장되지 않는다(허용 역할의 직접 호출 한계, 공개 저장소라 상세 미기재).
- **임시 조치**: 없음(현재 운영에는 청구서 생성 구조가 적용되지 않음).
- **목표 구현**: ① 번호 폭 확장 또는 상한 도달 시 명시적 오류·모니터링 — 결함(DEF)으로 별도 등록해 처리(DEF 채번은 열린 PR 브랜치 합산 후 확정, DEF-B-172는 다른 건이 사용). ② 직접 호출 가드(생성 RPC가 설정한 호출 출처 확인 등) 후속 설계. 청구서관리 구현 마무리 시점에 함께 판단.
- **관련 파일**: `supabase/migrations/20261123120000_task_b378_billing_seq_role_check.sql`(TeamB_Dev 소재), `tests/unit/migrations/taskb359-billing-statement-db.test.ts`, IS #1452, PR #1474
- **예상 공수**: 0.5 MD (추정, 설계 후 확정)
- **우선순위**: Medium — 상한은 장기 규모에서 발생, 직접 호출 한계는 청구서관리 운영 전 판단 필요. 관련: IS #1452(TASK-B-378), PR #1474.

---

## [IMP-213] RLS 미적용 테이블 정비 — DEF-B-050 후속(마이그레이션로 RLS 활성화·정책 정렬·잔여 백업 테이블 정리)

- **발견 경위**: DEF-B-050(RLS 미적용 테이블 5개)의 해소 여부를 Team A가 점검하다 저장소 마이그레이션 기준 일부가 미해소임을 확인(2026-11-24, PR #1501 검토 중 Jaison 지적 → Aiden 확인). 2026-11-24 Edward 지시로 **IMP로만 등록하고 본 사업 시작 시 처리**한다(R-15, Aiden 본인 발견).
- **현재 상태**: DEF-B-050이 지목한 5개 테이블 중 `zen_invoice_history`는 TASK-1174(DEF-161)로 해소됐다. 나머지는 RLS 활성화·정책 정렬 마이그레이션이 저장소에 없다(백업 테이블 1개는 삭제 마이그레이션은 있으나 반영 확인 필요). 운영 반영 상태와 세부 권한 현황은 공개 저장소 기준에 따라 이 문서에 쓰지 않고 비공개로 보관한다.
- **임시 조치**: 없음. 해당 테이블들의 접근 경로는 서버 코드(관리자 클라이언트) 중심이라 기능 영향은 확인되지 않았다.
- **목표 구현**: ① 대상 테이블에 RLS 활성화 + 용도별 정책(참조 데이터는 로그인 사용자 조회·관리자 쓰기, 이력 테이블은 관리자 조회·서버 경로 쓰기) 정렬, 기본 거부(deny-by-default) ② 잔여 백업 테이블 정리 ③ 서버 코드가 쓰는 경로(관리자 클라이언트 등)가 RLS 변경의 영향을 받지 않는지 사전 확인 ④ TASK-1174 패턴(안전 정렬 마이그레이션 + 실DB 세션 테스트)을 재사용. 운영 반영은 211 런북과 Edward 명시 지시.
- **관련 파일**: `.agent/defects/DEF-B-050_*`(Team B 소유), `supabase/migrations/`(신규), `docs/00_GUIDE/211_PRODUCTION_DEPLOY_RUNBOOK.md`
- **예상 공수**: 0.5 MD (마이그레이션 + 실DB 세션 테스트, 설계 후 확정)
- **우선순위**: High — 본 사업 시작 시 처리(Edward 결정, 발령 보류). 본 사업 전 최소 발령 원칙에 따라 기록만 한다. 관련: DEF-B-050, DEF-161, TASK-1174.

## [IMP-214] 오더 상세(ups-detail) 화면 조회 구조 개선 — 순차 DB 왕복·권한 조회 중복 (운영 지연 조사 중 Aiden 발견, 2026-11-26)
- **발견 경위**: 운영에서 운송요청 목록 → 오더 상세 진입이 체감 10초 이상 걸렸다. 같은 시점에 다른 메뉴 화면은 2초 안에 표출됐다(평상시보다 다소 느림). 별 조치 없이 정상화되어 일시적 네트워크·리전 지연이 계기로 추정되나(당시 로그 없음, 미확인), 상세 화면만 유독 크게 느려진 것은 호출 구조가 지연을 증폭시켰기 때문으로 추정한다. 서버 시간 실측은 1~2.5초(read-only 코드 분석·측정).
- **현재 상태**: 서버 컴포넌트가 DB 왕복을 순차로 약 25회 수행하고, 권한 조회(`validateUserAction`)를 한 화면에서 약 6회 호출한다. 운영 로그에 `[DEBUG] validateUserAction` 출력이 있고 개인 식별 정보가 포함된다(R-21 관점 정리 필요).
- **임시 조치**: 없음(Edward 결정 2026-11-26 — IMP 등록만, 지금 조치하지 않음).
- **목표 구현**: ① 순차 조회를 병렬화하고 화면에 불필요한 조회를 제거 ② 권한 조회를 요청당 1회로 공유(요청 단위 캐시) ③ 쿼리 단위 점검 — 실행 계획 확인, 필요 시 쿼리 통합·인덱스 추가(실측 후 판단) ④ `[DEBUG]` 로그 제거 ⑤ Vercel 함수 리전과 DB 리전 일치 여부 확인(읽기 전용) ⑥ 개선 전후 상세 화면 소요 시간 비교.
- **관련 파일**: `src/app/[locale]/(dashboard)/orders/[orderId]/ups-detail/page.tsx`, `src/app/actions/operations/orders.ts`(Team B 소유 — 착수 시 소유 확인 후 Issue로 요청)
- **예상 공수**: 1~2 MD (실측·설계 후 확정)
- **우선순위**: Medium — 지금 조치하지 않음. 지연 재발 시 또는 본 사업 시작 시 재평가. 원격 DB 실측이 필요하면 R-14 승인 후 읽기 전용으로만.

## [IMP-215] 화면·서버 액션 전반의 불필요한 다수 조회 점검 — 권한 조회 중복·순차 DB 왕복 (IMP-214 후속, Edward 지시 2026-11-26)
- **발견 경위**: IMP-214(오더 상세 화면) 조사에서 한 화면이 권한 조회를 여러 번, DB 왕복을 순차로 여러 번 하는 구조가 확인되었다. 같은 패턴이 다른 화면·서버 액션에도 있는지 점검이 필요하다고 Edward가 지시했다. 다른 화면의 실태는 아직 조사하지 않았다(미확인, 추정 금지).
- **현재 상태**: 전수 조사 전. 같은 시점에 다른 메뉴는 2초 안에 표출되어 상세 화면만 유독 느렸던 점으로 보아 화면별 편차가 클 것으로 예상될 뿐이다.
- **임시 조치**: 없음(IMP 등록만, 지금 조치하지 않음).
- **목표 구현**: ① 주요 화면(오더·정산·청구·UPS 상세·목록)의 페이지/서버 액션별 권한 조회 횟수와 순차 DB 왕복 수를 정적 분석으로 집계(읽기 전용, 코드 기준) ② 상위 N개 화면을 선별해 병렬화·요청당 권한 조회 공유 대상 후보표 작성 ③ 공통 헬퍼(요청 단위 캐시된 권한 조회 등)로 해소 가능한 항목은 한 번에 처리하도록 IMP-214와 설계 통합 ④ 실측이 필요한 구간만 R-14 승인 후 읽기 전용 측정 ⑤ 신규 화면 작성 시 재발 방지 점검 항목을 체크리스트(R-04)에 추가할지 판단.
- **관련 파일**: `src/app/actions/**`(권한 조회 `validateUserAction` 호출 지점), `src/app/[locale]/(dashboard)/**`(서버 컴포넌트 페이지). 소유 팀은 `git log` 태그로 확인 후 Issue로 요청.
- **예상 공수**: 조사 0.5~1 MD(정적 분석), 개선은 조사 결과 후 확정
- **우선순위**: Medium — 지금 조치하지 않음. IMP-214와 함께 지연 재발 시 또는 본 사업 시작 시 재평가.

## [IMP-216] 알림 테이블 쓰기 권한 정렬 — 서버 내부 발송만 허용 (TASK-B-381 PR-4a 검토 중 Aiden 발견, IMP-213 계열)
- **발견 경위**: 2026-11-26, TASK-B-381 PR-4a(정산마감 알림 추가) 검토 중 알림 발송 경로를 대조하다 발견. **현재 상태·재현은 R-21에 따라 공개 저장소에 쓰지 않고 비공개로 Team B(JSJung·Jaison)에 전달한다.**
- **현재 상태**: 상세 비공개(R-21).
- **임시 조치**: 없음(Edward 결정 2026-11-26 — IMP로만 등록, 즉시 조치하지 않음. IMP-213과 같은 방침).
- **목표 구현**: ① 알림 행 생성은 **서버 내부(service role)만** 가능하고 일반 로그인 사용자·anon의 직접 쓰기는 거부 ② 알림 발송 함수는 관리자 클라이언트로 수행하고 서버 내부 전용으로 분리하거나 호출자 권한을 확인 ③ 적용 순서: 발송 경로 전환(앱 배포) → 정책 변경(마지막), 호출처(관리자 회원 처리·모니터링·정산마감 알림) 동일 배포 단위로 확인 ④ 로컬 DB 실세션 테스트(비관리자 세션의 직접 쓰기 거부, 서버 발송 정상)와 롤백 SQL. 운영 반영은 211 런북과 Edward 명시 지시, 운영 DB 접근은 R-14.
- **관련 파일**: `src/app/actions/misc/notifications.ts`, 알림 테이블 RLS 마이그레이션(신규), `docs/00_GUIDE/211_PRODUCTION_DEPLOY_RUNBOOK.md`
- **예상 공수**: 0.5 MD (경로 전환 + 마이그레이션 + 실세션 테스트, 설계 후 확정)
- **우선순위**: Medium — 본 사업 시작 시 처리(Edward 결정, 발령 보류). 로컬 재현 결과에 따라 재평가. 관련: IMP-213, TASK-B-381 PR-4a(PR #1553).

## [IMP-217] UPS 정산 원가 요약 `baseRawKrw` 값 정정 — +7% 가산 전 원금액을 담도록 (Riley 독립 검토 시범에서 지적, Aiden 코드 확인, 2026-11-26)
- **발견 경위**: 2026-11-26 독립 검토 시범(Riley 읽기 전용 검토)에서 TASK-B-381 PR-2(PR #1544, 병합됨) 코드의 지적 1건을 Aiden이 코드로 확인했다. 시범에서 나온 다른 지적은 확인하지 못했거나 기존 구현과 같은 동작이라 등록하지 않는다.
- **현재 상태**: `src/lib/ups/settlement/build.ts`의 원가 요약에서 `baseRawKrw`에 `computed.base.krw`를 대입한다. `computed.base.krw`는 기본운임에 원가 가산율(+7%)을 반영한 값(`actual-cost.ts`의 `baseKrw`)이라 이름이 뜻하는 "가산 전 환산 원금액"과 다르다. 2026-11-26 `origin/TeamB_Dev`와 PR #1553 head 기준 src에서 이 값을 읽는 곳은 없다(`git grep`: 대입 1, 타입 선언 1, 단위 테스트 입력값 1). 화면·금액·DB에 영향은 없다(추정, DB 저장 여부는 코드상 참조 없음으로만 확인).
- **임시 조치**: 없음. 이 값을 읽는 코드(화면·PDF·감사 로그 등)가 생기기 전에 정정한다.
- **목표 구현**: ① `baseRawKrw`를 가산 전 환산 원금액(`computed.base.krw - computed.base.surchargeAmountKrw`와 같은 값)으로 정정 ② 단위 테스트에서 이 필드의 값을 단언(현재는 입력 상수만 있고 계산 값을 단언하지 않음) ③ 같은 요약의 다른 금액 필드와 이름·의미 일치 여부 점검.
- **관련 파일**: `src/lib/ups/settlement/build.ts`, `src/lib/ups/settlement/types.ts`, `tests/unit/ups/settlement-build.test.ts` (Team B 소유 — 착수 시 소유 확인 후 Issue로 요청)
- **예상 공수**: 0.1 MD
- **우선순위**: Low — 이 값을 읽는 코드가 추가되기 전까지 지금 조치하지 않음(Edward 결정 2026-11-26, IMP로 등록).

## [IMP-218] `SUB_ADMIN`(Master Agency) 원가·수익 열람 범위 재판단 및 계정·권한 관리 역할 분리 — 본 사업 시 (TASK-B-377 설계 검토 중 Edward 결정, 2026-11-27)
- **발견 경위**: 2026-11-27, TASK-B-377 설계 갱신본(PR #1557) 검토 중 `SUB_ADMIN`의 원가·수익 열람 범위가 확정 규칙 1·4(admin 3역할)와 다른 점이 확인되었다. Edward가 Pilot 단계에서는 `SUB_ADMIN`의 업무 기능(자신의 원가 별도 관리, 자신의 수익금 조회)을 현행대로 유지하기로 결정하고, 본 사업에서 유지 여부와 범위를 별도로 판단하기로 했다. 같은 논의에서 계정·권한 관리 역할 분리(2단계 처리) 아이디어가 나왔다.
- **현재 상태**: 상세 비공개(R-21). Pilot 단계 예외로 현행 유지(Edward 결정 2026-11-27).
- **임시 조치**: Pilot 동안 현행 유지. 설계 문서에는 목표 상태와 결정 이력만 기재한다.
- **목표 구현**: ① `SUB_ADMIN`의 원가·수익 열람 범위를 **본인이 관리하는 Sub-Agency 한정**으로 할지 재판단하고, 한정하는 경우 서버 액션과 DB 정책에 범위 조건을 적용한다(Issue #605의 범위 제한 확장). 자신의 원가 별도 관리·자신의 수익금 조회 기능은 유지한다. ② **계정 생성·권한 관리 역할을 업무 역할과 분리**하고 요청·승인 2단계(maker-checker)를 적용한다: 부여 가능 역할 상한(ADMIN·SUPER_ADMIN 제외), 자기 권한 변경 금지, ADMIN 권한 변경은 상위 역할 승인, 변경 감사 로그. ③ 적용 순서는 앱 반영 → 정책 변경(마지막)으로 하고, 호출처(수익 집계·UPS 요율 관리·원가 조회 액션)를 같은 배포 단위로 확인한다. 로컬 DB 실세션 테스트(역할별 허용/거부 매트릭스)와 롤백 SQL을 포함한다. 운영 반영은 211 런북과 Edward 명시 지시, 운영 DB 접근은 R-14.
- **관련 파일**: `src/lib/auth/rbac.ts`, `src/app/actions/finance/order-revenue-cost.ts`, `src/app/actions/ups/`(요율 관리), 원가 테이블 RLS 마이그레이션(신규), TASK-B-377 설계 task file
- **예상 공수**: 설계 1~2 MD (본 사업 설계 시 확정)
- **우선순위**: Medium — 본 사업 시작 시 처리(Edward 결정 2026-11-27). 관련: TASK-B-377(PR #1557), IMP-213, IMP-216, 확정 규칙 1·4의 Pilot 예외.

## [IMP-219] 채번 체계를 GitHub Issue 번호 기반으로 전환 검토 — TASK·DEF 별도 순번과 채번 스크립트 폐지 (IS #1564 채택 대체, Edward 결정 2026-11-27)
- **발견 경위**: 2026-11-27, Team B가 `next-task-number.sh`·`next-def-number.sh`가 작업 중인 자기 파일까지 세어 번호가 건너뛴다는 IMP 제안(IS #1564)을 올렸다. Edward가 "복수 팀 참여 프로젝트에서는 별도 채번 기능 자체가 불필요하다"고 판단해, 스크립트를 고치는 대신 채번 체계 전환을 검토하기로 했다.
- **현재 상태**: TASK·DEF가 Issue 번호와 별개의 팀별 순번(`TASK-NNN`/`TASK-B-NNN`/`DEF-B-NNN`)을 쓰고 이를 세는 스크립트에 의존한다. 번호 충돌·혼선 이력: Issue #358(2026-07), 2026-11-27 `TASK-B-394` 중복·`TASK-B-396/397` 혼선, IS #1564의 자기 파일 포함 결함.
- **임시 조치**: 스크립트는 수정하지 않는다. Team B·Team A는 번호 확정 시 `origin` 기준 원격 브랜치와 Issue 제목 조회로 확인하는 현행 절차를 유지한다.
- **목표 구현**: ① 신규 Task·DEF의 식별자를 **Issue 번호**로 한다(R-17은 이미 Task 발령을 Issue 생성으로 정하므로 번호가 항상 먼저 존재하고 GitHub이 유일성을 보장). 팀 구분은 `team:a`/`team:b` 라벨로 한다. ② 변경 범위: GOV R-17·R-19 조문, task file·defect 파일 명명 규칙, `next-task-number.sh`·`next-def-number.sh` 폐지, CI Task File Check, 회귀 항목·LRTM 명명, WBS 표기. ③ 기존 `TASK-*`·`DEF-*` 번호 이력은 유지하고 전환일 이후 신규 건부터 적용한다(Team A·B 동시 적용, 진행 중 PR 도중에는 전환하지 않음). IMP 번호는 Aiden 단독 채번(R-15)을 유지한다.
- **관련 파일**: `GOV_COMMON.md`(R-17·R-19), `scripts/next-task-number.sh`, `scripts/next-def-number.sh`, `.github/workflows/pr-checks.yml`(Task File Check), `docs/00_GUIDE/105_MULTITEAM_GOVERNANCE.md`
- **예상 공수**: 1~2 MD (영향 점검 후 확정)
- **우선순위**: Low — 통합·배포 안정 후 별도 판단(Edward 결정 2026-11-27). 관련: IS #1564, Issue #358.

## [IMP-220] UPS 오더 수정 모드에서 화주명 자동 모드 판정이 `affiliation` 미로드 시 빈 값으로 오인되는 문제 (IS #1570 채택, TASK-B-399 설계 검토 중 발견)
- **발견 경위**: 2026-11-27, TASK-B-399(IS #1566) 설계 검토에서 Aiden R-01 필수 2로 지적했고, Jaison이 "본 Task 밖 IMP 분리"를 승인했다. Baker가 IS #1570으로 건의했고 Edward가 2026-11-27 등록을 승인했다.
- **현재 상태**: 수정 모드(`orderId` 있음)는 신규 등록용 `affiliation` 자동완성을 건너뛰어 `affiliation`이 비어 있다. `autoShipperName`은 `affiliation`이 없으면 선택된 화주(`shipper_id`)와 일치하는 조직명으로 폴백한다(`OrderRegistrationForm.tsx:285-287`). 이 상태에서 ① 저장된 화주명이 이 폴백 값과 다르거나 폴백 값이 비면(화주 목록에서 `shipper_id`가 일치하지 않는 경우 등) **manual 모드로 열리고**(`:492-498`), ② "내 정보 사용"으로 전환하면 `restoreAutoShipperInfo()`(`:300-322`)가 화주명은 `autoShipperName`(폴백)으로 채우지만 담당자·이메일·연락처·주소·사업자번호는 `affiliation`이 비어 있어 **빈 값으로 복원**된다. UPS 모드는 화주 연락처가 필수 검증이라(`src/lib/validation/order.ts:218-224`) 연락처가 빈 채로는 저장이 차단되고, 비UPS 모드는 선택 항목이라 빈 값으로 저장될 수 있다(코드 읽기 결론, 실행 미확인). 화주 배지의 `Checking...` 잔존은 같은 원인 계열이라는 Team B 보고가 있다(Aiden 미확인). 발생은 사용자의 모드 전환 조작이 있을 때이며 재입력으로 복구할 수 있다. 실제 발생 빈도는 운영 데이터를 조회하지 않아 미확인이다(R-14).
- **임시 조치**: TASK-B-399 PR2는 신규 `shipper_company` 컨트롤을 저장값으로 복원하고 저장 전 SHXK 등록은 auto 규칙으로 계속한다. 이 결함 자체는 B-399 범위가 아니다(중복 수정 금지).
- **목표 구현**: 수정 모드 초기화 시 저장된 화주명·조직 정보를 기반으로 `autoShipperName`을 계산해(조직 정보 로드 완료 대기 포함) 모드 오인을 방지하고, 수정 모드에서 "내 정보 사용"으로 전환할 때 저장값이 빈 값으로 덮이지 않게 한다. 화주 배지도 저장값·조직 정보로 결정한다.
- **관련 파일**: `src/components/orders/OrderRegistrationForm.tsx`(`:280-322`, `:451-503`), `src/lib/orders/edit-defaults.ts`(`:73-94`), TASK-B-399 task file
- **예상 공수**: 0.5 MD
- **우선순위**: Medium — 금액·보안과 무관하고 사용자 조작이 있어야 발생하나, TASK-B-399 설계 확정(ⓐ: `shipper_company`가 NULL인 기존 오더도 수정 시 입력 강제)으로 기존 오더 다수가 manual로 열려 "내 정보 사용" 전환 유인이 커질 수 있으므로(추정) **B-399 PR2 배포 전에 처리**를 권고한다(Edward 승인 2026-11-27). 관련: IS #1570, IS #1566, TASK-B-399.

## [IMP-221] SECURITY DEFINER RPC의 실행 권한·호출자 검증 정렬 — public 스키마 RPC 전수 점검(TASK-B-399 PR1 검토 중 확인, Aiden 본인 발견)
- **발견 경위**: 2026-11-27, TASK-B-399 PR1 R-01 검토 중 Aiden이 RPC의 호출 권한 구조를 확인했다. 같은 날 로컬 마이그레이션 적용 DB의 카탈로그를 읽기 전용으로 조회해 범위를 확인했다(등록 시점에는 R-14 로컬 범위만 조회했고 운영 DB는 조회하지 않았다). Edward 위임(2026-11-27 15:19, 권고안 승인 위임)으로 **IMP로만 등록**하며 우선순위·시점은 Edward가 확정한다(R-15).
- **현재 상태**: 세부(대상 함수·권한 현황·운영 반영 여부)는 공개 저장소 기준(R-21 §2)에 따라 이 문서에 쓰지 않고 비공개로 보관한다. 운영 DB 상태는 2026-11-27 Edward 승인(R-14, 읽기 전용 카탈로그 조회)으로 확인했으며 결과는 비공개로 전달한다.
- **임시 조치**: 없음. 이 RPC들의 호출 경로는 서버 코드 중심이라 정상 사용에는 기능 영향이 확인되지 않았다. 신규·변경 RPC(B-381 계열)는 마이그레이션에서 권한을 명시적으로 회수하고 카탈로그 테스트로 고정하는 패턴을 이미 쓴다(TeamB_Dev 기준, develop 미반영).
- **목표 구현**: ① `public` 스키마 SECURITY DEFINER RPC 전수 점검표 작성(비공개) ② RPC마다 EXECUTE를 필요한 역할로만 명시 부여(불필요한 기본 부여는 회수) ③ 호출자 신원은 서버에서 확정(`auth.uid()` 등)하고, 호출자가 인자로 넘기는 사용자·조직 식별자는 신뢰하지 않거나 서버 확정값과 일치를 검증 ④ B-381 M1~M3의 권한 회수·`RPC 보안 카탈로그` 테스트 패턴(TeamB_Dev 기준)을 재사용하고 신규 RPC마다 같은 카탈로그 테스트와 실세션 허용·거부 테스트, 롤백 SQL(권한 원복)을 요구 ⑤ 서버 코드가 쓰는 클라이언트(세션/관리자) 영향 점검 — RPC를 '서버 내부 전용'과 '인증 세션 허용 + 함수 내 신원 검증'으로 분류하는 기준을 먼저 정한 뒤, 앱 영향 없는 순서로 단계 적용하고 권한 회수는 마지막 ⑥ 운영 반영은 211 런북과 Edward R-14 승인.
- **관련 파일**: `supabase/migrations/`(신규), 기존 `public` 스키마 RPC 마이그레이션(세부 비공개), `docs/00_GUIDE/211_PRODUCTION_DEPLOY_RUNBOOK.md`
- **예상 공수**: 점검 0.5 MD + 마이그레이션·실DB 세션 테스트 1~2 MD (설계 후 확정)
- **우선순위**: High — **즉시 대응(Edward 승인 2026-11-27)**: 원격 시연 배포(목표 11/30, 늦어도 12/2) 전에 핵심 조치(목표 구현 ②③ 중 비공개 점검표의 우선 대상)와 ⑤⑥(앱 영향 점검·단계 적용, 211 런북·R-14 운영 반영)을 처리한다. 나머지 전수 점검(①④와 나머지 대상의 ②③)은 이 건 범위로 이어서 진행한다(IMP-213과 달리 본 사업 시작을 기다리지 않음). 관련: IMP-213, DEF-B-050.

---

## [IMP-222] Open 우선 진행 기간에 이연한 점검·보완 항목 모음 — 본 사업 확정 시 리팩토링·보완 (Edward 승인 2026-11-27, Team B 건의)
- **발견 경위**: 2026-11-27, Team B가 "정산 기능을 엄격하게 점검하느라 고객에게 기준 기능을 오래 보여주지 못해 협의가 어렵다"며 기능 Open을 우선하고 점검·보완은 본 사업 확정 시 진행하자고 건의했다. Edward가 구두 건의를 접수해 2026-11-27 17:38 KST에 "최소 점검만 하고 나머지는 이연(B안)"과 "이연 항목은 한 건으로 묶어 기록"을 승인했다(R-15, Aiden 등록).
- **현재 상태**: Open 우선 기간에는 차단 기준을 원가 비노출·금액 정확성·운영 DB 변경 안전(분리·롤백·승인)·통합 충돌/CI·공개 기재 기준(R-21)으로 한정하고, 그 밖의 검토 지적은 비차단 권고로 분류해 이 건에 모은다. 아래는 2026-11-27 시점 이연 대상이며, 이후 이연되는 항목은 Aiden이 이 건에 추가 기록한다.
- **임시 조치**: 차단 기준 항목은 종전대로 검토하고 병합 전 확인한다. 이연 항목은 해당 PR·Issue 코멘트에 '이연(IMP-222)'로 표기한다.
- **목표 구현(이연 항목 — 본 사업 확정 시 일괄 처리)**:
  1. 테스트 품질 보강 — 단언 강화(값 단언, 실패 대조군, 항상 참인 단언 제거)와 권한 매트릭스 확대. 해당 PR의 비차단 권고분.
  2. 문서 정확성·명세 동기화 — task file·회귀 항목 문구, Ds-11 반영 내용 정확성(2단계 점검 포함).
  3. 검토에서 나온 비차단 권고 사항 전반(코드 정리, 명칭·표기, 로그 보강 등).
  4. IS #1449 C(TASK-B-379, 청구 금액 산출 함수의 요율 스냅샷 원본 테이블 직접 의존 제거) — **조건부 이연**: 원본 테이블 정책 교체(안전 뷰 전환 잔여 작업)를 함께 보류하는 동안만 이연할 수 있다. 정책 교체를 실행하기 전에는 반드시 먼저 처리한다.
  5. 별도 번호로 이미 기록된 이연 후보와 연계: IMP-220(TASK-B-401, B-399 PR2 배포 전 처리 조건은 유지), IS #1560(TASK-B-398). IMP-221은 즉시 대응으로 확정되어 이연 대상이 아니다.
- **관련 파일**: `scratch/post_launch_improvements.md`, IS #1364, IS #1449, IS #1453
- **예상 공수**: 항목 확정 후 산정(이연 항목이 누적되므로 현 시점 미정)
- **우선순위**: Medium — 이연 항목 자체는 차단 기준 밖이다. 단 4번은 위 조건을 지키지 않으면 운영 반영 전 필수로 되돌아간다. **시점은 본 사업 확정 시**(Edward 승인).

---

## [IMP-223] 가입·계정 생성 흐름의 접근 범위와 안내 메일 자격 증명 전달 방식 정렬 — 승인 대기 계정·안내 메일 (TASK-B-408 리허설 중 확인, Edward 승인 2026-11-28)
- **발견 경위**: 2026-11-28, TASK-B-408(IS #1595) 시연 계정 가입 리허설 결과를 검토하면서 Aiden이 가입·승인 흐름의 접근 제어와 안내 메일 구성을 코드로 확인했다. Edward가 2026-11-28 등록을 승인했다(본 사업 확정 시 처리).
- **현재 상태**: 세부(대상 경로·동작 결과·운영 반영 여부)는 공개 저장소 기준(R-21 §2)에 따라 이 문서에 쓰지 않고 비공개로 보관한다. 실측과 코드 확인은 완료했으며 운영 DB는 조회하지 않았다.
- **임시 조치**: 12/2 시연은 전용 시연 계정을 Edward가 관리하는 수신 가능한 메일함으로 만들고 관리자 승인은 Edward가 직접 수행한다. 시연 범위 밖이며 시연 일정에는 영향이 없다.
- **목표 구현**:
  1. 승인 대기(`PENDING`·`SUPPLEMENT_REQUIRED`) 계정은 승인 완료 전까지 업무 화면과 서버 액션을 사용할 수 없고 승인 대기 안내 화면만 이용한다(앱 접근 제어와 서버 액션 인증에서 같은 규칙을 적용한다).
  2. 가입 안내 메일과 화주 등록 안내 메일 본문에는 자격 증명을 싣지 않는다. 최초 로그인은 사용자가 직접 비밀번호를 설정하는 방식(링크 만료 시간 포함)으로 한다.
  3. 안내 메일 발송 결과(성공·실패)를 등록한 사용자가 화면에서 확인할 수 있고, 실패 시 재발송 또는 비밀번호 재설정으로 계정을 사용할 수 있게 안내한다.
  4. 규칙 변경 전에 영향 점검(기존 승인 대기 계정, 개인 가입자 흐름, 대리점 화주 등록 절차)과 발신 도메인 인증 작업(IS #1189)과의 순서를 확정한다.
  5. 판정 기준(실DB 세션 테스트): 승인 대기 계정의 화면·서버 액션 접근 거부를 역할별로 값 단언, 안내 메일 본문에 자격 증명이 없음을 본문 검사로 단언, 발송 실패 시 화면 표시를 단언한다. 가드를 되돌리면 테스트가 실패하는지 확인한다.
- **관련 파일**: 인증·접근 제어·가입·안내 메일 관련 서버 코드(세부는 비공개 목록), 해당 단위·통합 테스트, `docs/00_GUIDE/211_PRODUCTION_DEPLOY_RUNBOOK.md`
- **예상 공수**: 점검 0.5 MD + 구현·실DB 세션 테스트 1.5~2.5 MD (설계 후 확정)
- **우선순위**: Medium(잠정) — 시연 범위 밖이며 **본 사업 확정 시 처리**(Edward 승인). 접근 범위 실측 결과에 따라 High로 상향할 수 있다(상세 비공개). 운영 사용자 가입이 늘기 전에 처리하는 것을 권고한다.

---

## [IMP-224] 정산 완료 실패 사유가 화면에 구분되어 표시되지 않음 — 선행 데이터 오류의 일반화·로딩 상태 해제 (IS #1600 채택, TASK-B-407 중 발견, Edward 승인 2026-11-29)
- **발견 경위**: 2026-11-28, 12/2 시연 준비 중 Dave(TASK-B-407)가 오더정산 상세 화면에서 정산 완료를 실행했을 때 화면에 실패 원인이 구분되어 보이지 않아 원인 규명에 시간이 걸렸다(원인은 시험 오더의 선행 데이터 누락, 기능 결함 아님). Baker의 정적 분석에서 같은 구조가 확인되었다. Jaison이 IS #1600으로 건의했고 Edward가 2026-11-29 등록을 승인했다(시연 이후, 본 사업 확정 시 처리).
- **현재 상태**: 정산 완료 서버 액션이 선행 데이터 오류와 RPC 입력 검증 오류를 전용 예외 2종 외에는 일반 실패로 반환하고 화면은 일반 문구만 표시한다(Baker 정적 분석, 코드 읽기 근거). 서버 액션에서 try 시작 전 예외가 나면 화면 로딩 상태가 남을 수 있는 경로는 **추정**(실측 안 함). 청구중량 미입력 시 0kg 기준으로 견적이 호출되는 경로가 있다는 점도 코드 읽기 근거이며 Aiden이 재확인하지 않았다(미확인).
- **임시 조치**: 시연 구성안의 준비 항목(도착 국가·상품 코드·요금 견적·정산 기준일 환율 확인)으로 대체한다(TASK-B-407).
- **목표 구현**: 정산 완료 실패 시 선행 조건 미충족의 종류(데이터 누락, 입력 검증 실패 등)를 사용자 문구로 구분해 표시하고, 예외 시 로딩 상태가 해제되도록 한다. 필요하면 정산 화면에서 마감 전에 선행 조건 점검 결과를 보여 준다.
- **관련 파일**: `src/app/actions/finance/ups-settlement.ts`, `src/components/finance/order-settlement/OrderSettlementDetail.tsx`, `src/lib/ups/settlement/build.ts`
- **예상 공수**: 0.5~1 MD(오류 코드 매핑·i18n 4로케일·테스트)
- **우선순위**: Medium — 시연 이후, **본 사업 확정 시 처리**. IMP-222 묶음과 별개 번호로 관리한다.

---

## [IMP-225] UPS 정산마감의 기준일 불일치 — 판매가 견적은 마감 실행일, 원가 환율은 출고확정일 (배포 전 확인 중 Aiden 본인 발견, Edward 승인 2026-11-29)
- **발견 경위**: 2026-11-29, 12/2 시연 배포 전 확인(금액 정확성 차단 기준)에서 Baker가 지적한 "견적 기준일과 환율 기준일 불일치 가능성"을 Aiden이 코드로 확인했다. Edward가 등록을 승인했다(시연 이후, 본 사업 확정 시 처리).
- **현재 상태(코드 읽기, 실행·실측은 하지 않음)**: 정산마감에서 원가의 환율은 오더 출고확정일(`getOrderReleasedDate`, 출고확정 이력이 없으면 오더 생성일) 기준으로 조회한다. 판매가 견적(`estimateUpsFreightCore`)은 기준일을 지정하지 않아 **마감 실행일(오늘)** 기준 요율·할증을 적용한다. 구 `recomputeRevenue`도 기준일 없이 호출했으므로 이번 개발(B-381)이 만든 불일치가 아니라 기존 동작을 옮긴 것이다. 각 단계 청구 금액은 목표값 기준으로 맞춰지고 차이는 운임 조정분에 담기므로 합계가 어긋나는 구조는 아니다.
- **임시 조치**: 없음. 요율표·할증이 시연 기간에 바뀌지 않으면 금액 영향이 없다고 추정한다(미확인). 12/2 시연 범위에는 영향이 없다고 판단했다.
- **목표 구현**: 견적 기준일을 주문일·출고확정일·마감 실행일 중 무엇으로 할지 설계로 정하고(정책 결정은 Edward·Team B), 판매가 견적과 원가 환율의 기준일을 같은 규칙으로 통일한다. 변경 시 마감 후 재마감·되돌리기와 이미 발행된 청구서에 미치는 영향을 함께 점검한다.
- **관련 파일**: `src/lib/ups/settlement/build.ts`, `src/lib/ups/estimate-core.ts`, `src/lib/orders/order-released-date.ts`
- **예상 공수**: 설계 0.5 MD + 구현·테스트 1 MD(정책 확정 후)
- **우선순위**: Medium — 시연 이후, **본 사업 확정 시 처리**. 요율표 개정 이후 마감이 처음 발생하기 전에 정책을 정하는 것을 권고한다.

## [IMP-226] 오류 로그 메시지의 수신자 식별 정보 마스킹 (2026-11-30)

- **발견 경위**: 2026-11-30 운영 오류 로그 읽기 점검 중, 알림 발송 실패 로그 메시지에 수신자 식별 정보가 그대로 포함되는 구조를 확인(`src/lib/notifications/email.ts`의 발송 실패 로깅). Edward 승인(2026-11-30)으로 등록.
- **현재 상태**: 상세 비공개(R-21).
- **임시 조치**: 없음. 오류 로그 화면은 관리자 전용이다.
- **목표 구현**: 로그 메시지·메타데이터에는 수신자 **마스킹 값**(또는 내부 식별자)만 남기고 원문 주소는 남기지 않는다. 신규 로거 호출에도 같은 규칙을 적용하도록 헬퍼를 두고, 기존 로그 행 정리 여부는 별도 판단.
- **관련 파일**: `src/lib/notifications/email.ts`, 로거(`src/lib/logger*`), `/admin/error-logs`
- **예상 공수**: 0.3 MD
- **우선순위**: Medium — 시연 이후 처리, 본 사업 시작 시 일괄 검토 가능. 관련: R-21.

## [IMP-227] 운영 데이터 백업 체계 마련 (2026-11-30)

- **발견 경위**: 2026-11-29~30 운영 마이그레이션 적용 준비 중 복구 수단을 점검하다 정기 백업 정책의 문서화·검증이 필요하다고 판단. 11/30 적용 때는 사전에 비공개 데이터 덤프를 확보했다. Edward 승인(2026-11-30)으로 등록.
- **현재 상태**: 운영 세부 상태는 R-21상 비공개. 공개 기록은 "정기 백업 정책 필요"까지만.
- **임시 조치**: 대규모 변경(마이그레이션·일괄 처리) 전에 비공개 데이터 덤프를 수동 확보한다(211 런북 반영 필요).
- **목표 구현**: ① 정기(예: 일 1회) 자동 덤프와 보관·삭제 주기 ② 복구 리허설 절차 ③ 플랜 상향(플랫폼 백업) 또는 자체 덤프 중 택일 — 비용·개인정보 보관 기준 비교 후 Edward 결정 ④ 덤프 보관은 저장소 밖 비공개 위치, 접근 통제.
- **관련 파일**: `docs/00_GUIDE/211_PRODUCTION_DEPLOY_RUNBOOK.md`, `docs/00_GUIDE/209_*`, 신규 스크립트
- **예상 공수**: 0.5 MD (정책 결정 후 확정)
- **우선순위**: High — 본 사업 시작 전 결정 필요. 시연 이후 우선 검토.


## [IMP-228] 사용자 ID·역할·기능 권한의 관리자 설정화 — 역할 생성과 기능별 가능/불가 선택 (2026-12-01)

- **발견 경위**: 2026-12-01 Edward 설계 의도 확인. 원 설계는 "ID·역할·권한을 관리자(Admin) 설정 기능으로 가능/불가능 선택"하는 구조였다. DEF-165(가입 역할 값과 기능 허용 목록 정렬) 논의 중 이 의도와의 차이를 확인해 별도 항목으로 등록한다. Edward 지시(2026-12-01)로 등록.
- **현재 상태**: 역할과 화면·기능 허용 범위가 코드 안의 고정 목록으로 정의되어 있어, 관리자가 화면에서 새 역할을 만들거나 기능별 권한을 바꿀 수 없다(상세 구성은 R-21상 비공개).
- **임시 조치**: 없음. DEF-165로 기존 고정 목록 사이의 불일치만 우선 해소한다.
- **목표 구현**: 아래를 **본 사업에서 논의·설계**한다(구현 확정 전 Edward 승인).
  1. 관리자가 **역할을 생성**할 수 있다(코드 고정 아님). 예: 역할 `manager`를 만들고 사용자 ID에 부여.
  2. 역할마다 **기능별 권한을 가능/불가능으로 선택**한다. 예(오더): 조회(관리 Agent 범위 내 / 전체 / 불가), 신규(가능/불가), 수정(가능/불가). 같은 방식으로 **모든 기능**(범위에 오더 포함 여부는 논의에서 확정 — 원 지시문 표현 모호)에 적용한다.
  3. 로그인한 **ID에 부여된 역할의 권한으로 기능 사용 가능 여부가 결정**된다. 화면 접근·서버 액션·DB 정책(RLS)이 **같은 권한 정의를 단일 출처로 참조**한다.
  4. 권한 변경 이력·감사 로그, 기본(시스템) 역할의 보호, 기존 계정 이행 계획과 롤백을 포함한다.
- **관련 파일**: 역할·접근 허용 목록(`rbac`), 번호 생성·RLS 정책, 관리자 화면 신규. 관련 결함: DEF-165.
- **예상 공수**: 설계 2~3 MD + 구현·이행·테스트 8~13 MD (범위 확정 후 재산정)
- **우선순위**: High — **본 사업 시작 시 설계 논의 의제**. 시연 전 착수하지 않는다. 인증·권한 변경이므로 R-01 위험 등급 높음.

## [IMP-229] 대리점 직접 오더 연결 저장과 유류할증 규칙 v2 적용의 게이트 분리 (IS #1724 채택, 2026-12-07)

- **발견 경위**: 2026-12-07 Team B(Jaison)가 로컬에서 대리점 계정으로 UPS 오더를 등록했을 때 대리점 단계 계산이 저장되지 않아 대리점·화주 계정의 UPS 상세 운임이 0으로 표시됨. 원인은 유류할증 규칙 v2 적용일 게이트가 로컬에 설정되지 않은 것이며, 대리점 직접 오더의 대리점 연결 저장 조건이 이 게이트에 묶여 있음(PR #1635 R-01에서 청구 후보·집계 경로가 게이트 전에 바뀌지 않도록 요구한 결과). Aiden이 분리를 IMP로 제안하도록 권고했고 Team B가 IS #1724로 건의, Edward 승인(2026-12-07)으로 등록.
- **현재 상태**: 대리점 직접 오더의 대리점 연결 저장(청구·집계 기준)과 유류할증 계산 규칙(v1/v2)이 하나의 적용일 게이트로 함께 켜지고 꺼진다. 운영 환경의 설정·변경은 Aiden·Edward가 관리한다(세부는 R-21상 비공개).
- **임시 조치**: 롤백 시에도 해당 환경변수를 삭제하지 않는다(211 런북 현행 규칙). 로컬 검증 환경에는 게이트를 설정해 운영과 같은 동작으로 확인한다.
- **목표 구현**: 「대리점 직접 오더의 대리점 연결 저장」과 「유류할증 규칙 v2 적용」을 **서로 다른 적용 조건으로 분리**해 각각 독립적으로 켜고 끌 수 있게 한다. 분리로 청구 후보 경로·청구 금액 기준이 바뀌는 시점과 범위는 설계 의견에서 명시한다(금액 정확성, R-01 대상). 설계 의견부터 진행.
- **관련 파일**: `src/app/actions/operations/orders.ts`(대리점 연결 저장 분기), `src/lib/ups/pricing-engine.ts`(적용일 게이트 판정), `src/lib/ups/estimate-core.ts`(견적 v2 인자), PR #1635 R-01 코멘트
- **예상 공수**: 설계 의견 0.5 MD + 구현·테스트 1 MD (영향도 분석 별도)
- **우선순위**: Low — 시연·본 사업 전 판단. 단, 롤백 때 환경변수를 지울 수 없는 제약이 이 결합에서 비롯되므로 운영 롤백 절차 개정 시 함께 검토.
