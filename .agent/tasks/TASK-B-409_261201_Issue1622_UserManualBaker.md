# TASK-B-409 — 이번 기능 추가·수정 사용자 매뉴얼(대리점·화주·계정 편)

> **담당 변경: Baker → Dave** (Jaison 지시, #1622 코멘트 7309433846). 이후 기록은 Dave가 이어서 작성합니다.


| 항목 | 내용 |
|:--|:--|
| **Issue** | #1622 (EPIC #1364) |
| **브랜치** | `feature/teamb-task-b409-user-manual` (base `TeamB_Dev`) |
| **담당** | Baker (대리점·화주·계정 편) · Dave(관리자 편) · Jaison(공통 편) · 검증 Jaison · R-01 Aiden |
| **착수** | 2026-12-01 |
| **성격** | 문서·화면 캡처만, 코드·마이그레이션 변경 0 |
| **기한** | 2026-12-02 18:00 |

## 채번 메모
- `./scripts/next-task-number.sh B`는 `TASK-B-410`을 반환했습니다. 이 Issue 제목의 `TASK-B-409`까지 스캔한 결과로 판단했습니다.
- Jaison 배정 코멘트(7301740392)에 따라 **TASK-B-409**를 사용했습니다. 중단 보고(7302151454) 후 사용자 지시로 재개했습니다.

## 산출물

| 파일 | 줄 수 | 캡처 |
|:--|:-:|:-:|
| `docs/99_Manual/MANUAL_BILLING_AGENCY.md` | 214 | 4장 |
| `docs/99_Manual/MANUAL_BILLING_SHIPPER.md` | 243 | 4장 |
| `docs/99_Manual/MANUAL_BILLING_ACCOUNT.md` | 254 | 7장 |

- `docs/99_Manual/assets/billing_2612/` 에 **AGY 4 · SHP 4 · ACC 7 = 16장** 신규 추가(ADM 15장은 Dave 산출물).
- 각 문서는 목적 → 사전 조건 → 번호 단계(화면명·버튼·입력칸 실제 표기) → 결과 화면 → 오류·주의 순서이며, **1,000줄 이하**입니다.
- 화면 표기 대조: 대리점 24건 · 화주 23건 · 계정 25건 = **72건**(로컬 화면·코드·i18n 기준).

## 확인 방식
- 로컬 Supabase 가상 데이터만 사용. **운영·Pilot 접속 0회**, `supabase db reset` **미실행**.
- 개발 서버는 webpack 모드(`--webpack`)로 실행했습니다. Turbopack은 워크트리 심볼릭 링크 때문에 Next.js 패키지 해석에 실패했습니다.
- Playwright로 **실제 계정 로그인 → `page.goto()` 네비게이션**까지 확인했습니다(단위 테스트·서버 액션 직접 호출에 의존하지 않음).
  - 대리점: `/ko/agency/statements`, `/ko/agency/statements/new`, 상세 UUID 경로, `/ko/agency/settlements`
  - 화주: `/ko/orders/new`, `/ko/shipper/statements`(AGENCY_SHIPPER), 상세 UUID 경로
  - 계정: `/ko/login`, `/ko/register` 4단계, `/ko/register/pending`, `/ko/reset-password`
- `CORPORATE` 계정은 `/ko/finance/statements`(관리자 경로)에서 `/ko/dashboard`로 리다이렉트되는 것을 확인했습니다. 화주 청구서 경로는 `/ko/shipper/statements`입니다.
- 승인 대기 화면은 로컬 가상 PENDING 계정을 임시 생성 → 캡처 → 프로필·인증 계정 삭제했습니다. 잔여 0건 확인.
- 캡처의 주소창·북마크는 포함되지 않았고, 실제 요율로 보이는 금액·이메일·입력값은 가림 또는 삭제했습니다.
- **캡처 점검 완료 장수: 16장**(파일 존재·용량·주석 수 대조). 이 모델에서는 이미지 직접 열람이 불가능해 **육안 확인 장수는 0장**입니다.

## 발견 이슈·미확인(증상만)

| 구분 | 내용 | 상태 |
|:--|:--|:--|
| UPS 목적지 | 수하인 국가 KR이면 예상운임 계산 실패, 서비스 티어 값은 유지 | 로컬 확인 |
| UPS 주소 순서 | 우편번호를 먼저 넣으면 값이 지워지고 제출 시 필수 안내 | 로컬 확인 1/1 |
| UPS 수기입력 | 전환 시 화주 정보 전체 초기화, 재입력 필요 | 로컬 확인 |
| 대리점 소속 화주 자동 경로 | 화주 연락처가 제출 검증에서 멈춘 사례 보고 | 원인 **미확인**, 결함 번호 미기재 |
| 계정 가입 직후 | 로그인 화면 복귀·안내 없음, 인증 메일 재발송 버튼·안내 없음 | 증상만 기재 |
| 비밀번호 재설정 | 메일 미도착 및 `otp_expired`, 링크가 개발 호스트로 열림, `Connecting...` 유지 | 증상만 기재 |
| 원가 표시 정책 | 로컬 정산 화면에 매입·마진 표시 — 정책과 화면 일치 여부 | **미확인** |
| 운영 화면 문구 | 운영 배포본과 로컬 문구 차이 | **미확인** |

## R-21·게시 전 점검
- `r21_precheck.sh text`: 3개 문서 모두 **A=0 / B=0**.
- `r21_precheck.sh branch origin/TeamB_Dev`: 커밋 후 확인(결과는 PR 본문·코멘트에 보고).
- 이슈 번호·결함 번호·실제 계정·실제 금액·주소 원문·비밀번호는 문서와 task file에 쓰지 않았습니다.

## 협업
- Dave의 관리자 편(선행 커밋)과 화면명·버튼 표기를 맞췄습니다. Jaison 공통 편 용어와 충돌 시 Jaison 판단을 따릅니다.
- PR은 **문서 전용**, 대상은 `TeamB_Dev`. 병합은 Aiden R-01 승인 후입니다.