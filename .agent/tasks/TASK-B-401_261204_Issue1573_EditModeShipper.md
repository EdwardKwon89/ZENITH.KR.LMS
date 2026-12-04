# TASK-B-401 | UPS 오더 수정 모드 화주명 자동 모드 오인·'내 정보 사용' 전환 시 화주 정보 소실 방지 (IMP-220)

| 항목 | 내용 |
|:-----|:-----|
| **Issue** | [#1573](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1573) (type:fix, priority:p2 → Jaison p1 제안) · 연관 [IS #1570](https://github.com/EdwardKwon89/ZENITH.KR.LMS/issues/1570) (IMP-220) |
| **담당 / 검증** | Worker: Mike (Dave에서 재배정, 2026-12-04 19:05 KST) · Auditor: Jaison(방식 확인·범위·병합), Aiden(압축 R-01) |
| **착수** | 2026-12-04 19:13 KST (`date` 출력 그대로 — 착수 코멘트 동봉) |
| **브랜치** | `feature/teamb-task-b401-iss1573-edit-mode-shipper` (origin/TeamB_Dev `b7afc5a89` 기준, `git log origin/TeamB_Dev..HEAD` 빈 출력 확인) |
| **워크트리** | `ZENITH_LMS-worktrees/mike` (`agent-worktree-init.sh mike` 재사용, 이전 세션 변경은 stash `auto-stash-mike-20261204190958` 보존) |
| **번호 재확인** | `next-task-number.sh B` → **TASK-B-421** 반환 = 이슈 제목 스캔 오탐 → **Jaison 배정 TASK-B-401 사용** (지시: "번호는 예약된 TASK-B-401을 씁니다") |
| **게이트** | 본문의 "B-399 PR2 병합 대기" 게이트는 **효력 없음**(PR2 이미 통합, Jaison 19:05 코멘트) — 최신 `origin/TeamB_Dev`에서 착수 |
| **DB 변경** | 없음 (본문 명시) |

## 현황 확인 (2026-12-04 19:13 KST, `origin/TeamB_Dev` `b7afc5a89` 기준)

대상 파일: `src/components/orders/OrderRegistrationForm.tsx`, `src/lib/orders/edit-defaults.ts`
(B-399 PR2 반영 완료 — `shipper_company` 처리 `:311-312`, `:341-342`, `:517-520`, `:1180-1199` 존재)

| 이슈 | 현재 코드 위치 | 원인 (코드 대조) |
|:-----|:-----|:-----|
| ① 수정 모드 자동 모드 오인 | 모드 판정 effect `:514-530` | 수정 모드에서 `loadAffiliation`이 `if (orderId) return;`으로 **affiliation을 아예 로드하지 않음**(`:478`) → `autoShipperName`(`:302-304`)이 `shippers.find(shipper_id)?.name` 외 빈 값 → 저장값과 비교 시 항상 불일치 → `manual`로 열림 |
| ② '내 정보 사용' 전환 시 화주 정보 소실 | `restoreAutoShipperInfo` `:319-343`, `handleShipperAutoClick` `:353-357` | 수정 모드에서 affiliation이 null → else-branch가 빈 파생값으로 `shipper_name`·연락처·주소(`:327-337`) 및 `shipper_company`(`:342`)를 **빈 값으로 덮어씀** → 저장 시 오더 화주 정보 소실 |
| ③ 배지 `Checking...` 잔존 | 배지 `:1148-1150` | affiliation 미로드(①과 동일 원인) → `affiliation`이 영원히 null → `Checking...` 영구 표시 |

- TASK-B-287 가드(수정 모드 자동완성 저장값 덮어쓰기 금지, `:474-478`) 및 신규 등록 흐름은 **변경하지 않는다**.
- 기존 단위 테스트 `tests/unit/orders/defb058-edit-mode-autofill-overwrite.test.tsx` **TC-287-01**은 "수정 모드에서 `getCurrentUserAffiliation` **미호출**"을 단언 → 목표 1 방식(아래)에 따라 단언 범위 갱신 필요 여부가 **Jaison 확인 사항**.

## 방식 보고 (구현 전 — Jaison·Aiden 확인 대기)

### 목표 1 (모드 오인 방지) — 두 안

- **안 A (권장): 수정 모드에서도 `getCurrentUserAffiliation()`를 읽기 전용 로드**
  - `loadAffiliation`의 `if (orderId) return;`을 **자동완성 `setValue` 블록만 수정 모드에서 생략**하는 것으로 교체 (affiliation 상태·배지·autoShipperName 계산용으로만 사용 → TASK-B-287 값 보존 취지 유지).
  - 모드 판정(`:514-530`)은 **affiliation 로드 완료 전 판정 보류** → 로드 후 `autoShipperName`(조직명 기반)과 저장값이 같으면 auto, 다르면 manual(기존 의미 유지), 로드 실패 시 기존 fallback.
  - 단, TC-287-01의 "미호출" 단언은 **"자동완성 setValue 미호출 + 저장값 불변" 단언으로 갱신** 필요 (가드 취지=값 보존은 불변).
- **안 B: affiliation 호출 없이 저장된 조직 정보만 사용** — `shippers` 목록의 `shipper_id` 매칭명 + 저장값 기반 계산. 단, 목록 미매칭 시 여전히 빈 값 → **문제 ①이 부분 미해소**.

### 목표 2 (전환 시 값 보존) — 두 안

- **안 1 (권장): 필드 단위 병합 + 무(無)복원 시 전환 차단**
  - `restoreAutoShipperInfo`를 **파생값이 비어 있지 않은 필드만 덮어쓰는** 방식으로 변경 (빈 파생값 → 기존 입력 유지).
  - affiliation 미로드·파생값이 **하나도 없으면** 전환을 차단하고 토스트 안내(`복원할 내 정보가 없습니다. 기존 입력을 유지합니다.`) 후 mode를 auto로 바꾸지 않음 → 저장값 100% 보존 + auto 전환 시 회사명 클리어(`:342`) 구조적 위험 차단.
- **안 2: 전환은 허용하되 값만 유지** — mode는 auto로 바뀌고 입력값은 그대로 (shipper_name 비활성화·회사명 컨트롤 숨김은 진행). 값은 보존되나 auto 모드 저장 시 서버의 모드 추론(회사명 NULL)과의 관계를 별도 확인해야 함.

### 목표 3 (배지)

- affiliation 로드 완료 시 기존 표현 유지(`개인 화주` / `orgName`), **로드 실패·값 없음 시에는 `Checking...` 대신 저장값 기반 표시**(`saved shipper_company || shipper_name`, 둘 다 없으면 `화주 정보 없음`)로 잔존 해소. 안 A 채택 시 수정 모드에서도 affiliation 로드가 되어 ①과 함께 해소.

### 테스트 계획 (값 단언, `toContain`류 문자열 검사 금지)

| # | 케이스 | 단언 |
|:--|:-----|:-----|
| ① | 저장된 화주명 = 조직명(autoShipperName)인 오더의 수정 모드 초기 렌더 | `shipper_name` input **disabled**(auto 모드) — 현재 코드 FAIL |
| ② | 조직 정보 비어 있는 오더에서 값 입력 후 '내 정보 사용' 전환 | `shipper_name`·연락처·주소·회사명 **기존 값 유지** — 현재 코드 FAIL |
| ③ | affiliation 로드 완료 후 배지 | `Checking...` **미표시** + 조직명 표시 — 현재 코드 FAIL |

- RTL 실제 컴포넌트 렌더(그림자 테스트 금지), mock은 `@/app/actions/master` `getCurrentUserAffiliation` (기존 `defb058`·`iss1100` 패턴 따름).
- 수정 전 FAIL → 수정 후 PASS 출력을 PR 본문에 인용.

## DoD 체크리스트

- [x] 1. 방식 보고 → **JSJung 지시로 안 A + 안 1 채택 확인** (2026-12-04 19:24 KST 세션 지시 — 2026-12-04 21:48 Jaison 코멘트에 따라 확인 주체를 "Jaison"에서 "JSJung 지시"로 정정. 착수·진행 지시 자체는 JSJung이 잘못 전달한 건이며 위반 아님)
- [x] 2. 목표 1~3 구현 (TASK-B-287 가드·신규 등록 흐름 변경 0)
- [x] 3. 값 단언 테스트 ①②②b③ — **수정 전 FAIL 4건 → 수정 후 PASS 4건** 인용
- [x] 4. `npm run build` ✅ · `npm run test:regression` 실패 0건 ✅ · `npm run check:lrtm` OK ✅ · 회귀 항목 등재 ✅ · `gh pr checks`는 PR 생성 후 최종 head로 실행
- [x] 5. 코드 커밋 `79a4a90fb` → task file `[작업 결과]` → 문서 커밋 → PR(base `TeamB_Dev`, `Refs #1573` `Refs #1570`) → `status:review`
- [x] 6. R-21 점검 `check:evidence` OK(증적 신규·변경 0건) · `git diff --stat origin/TeamB_Dev...HEAD` 무관 파일 0건(5개 전부 범위 내) · `scratch/` 변경 0건

## [작업 결과]

- **구현 시각**: 2026-12-04 21:30 KST (`date` 출력)
- **안 확정**: **JSJung 지시**(2026-12-04 19:24 KST 세션 지시 · 확인 주체는 Jaison 아님 — 2026-12-04 21:48 Jaison 코멘트에 따라 정정) — 목표 1 **안 A**(수정 모드 affiliation 읽기 전용 로드 + 로드 완료 후 모드 판정), 목표 2 **안 1**(필드 단위 병합 + 무(無)복원 시 전환 차단·토스트 안내)
- **코드 커밋**: `79a4a90fb` (`[Mike] fix: TASK-B-401 ...`) — 최신 `origin/TeamB_Dev` `cd4696534`로 **rebase 완료**(Baker #1678 청구서카운터 격리본 포함)
- **변경 범위**: `src/components/orders/OrderRegistrationForm.tsx` 1개 + 테스트 4개 (`git diff --stat origin/TeamB_Dev...HEAD` = 5파일, `scratch/` 0건)

### 변경 요약 (현재 코드 줄 번호 기준)

| 목표 | 변경 |
|:--|:--|
| ① 모드 오인 방지 | `loadAffiliation`의 `if (orderId) return;` 제거 → **affiliation 읽기 전용 로드**(자동완성 `setValue`만 `if (orderId) return;`으로 신규 등록 한정, TASK-B-287 가드 유지). 모드 판정 effect에서 **`isLoadingAffiliation` 완료 전 판정 보류** + 저장 회사명은 확정값이므로 로드 없이 즉시 manual |
| ② 전환 시 정보 소실 | `restoreAutoShipperInfo`를 **`buildAutoShipperValues`(비어 있지 않은 파생값만 수집) + 필드 단위 병합**으로 교체(빈 파생값 → 기존 입력 유지). 영문주소·회사명 클리어는 PR2 확정(-auto 전환 시 서버 NULL 저장)에 따라 유지. `handleShipperAutoClick`에서 **수정 모드 + 복원할 값 0건이면 `toast.info` 후 전환 차단** |
| ③ 배지 `Checking...` | 로드 중일 때만 `Checking...`, affiliation 없으면 **저장값(`shipper_company` → `shipper_name` → `화주 정보 없음`) fallback** |

### 테스트 (값 단언 · 소스 문자열 검사 0건)

- **신규**: `tests/unit/orders/task-b401-edit-mode-shipper.test.tsx` 4건 (TC-B401-01/02/02b/03)
  - **수정 전 FAIL 증적(컴포넌트 임시 revert 후 실행)**: `Test Files 1 failed (1)` / **`Tests 4 failed (4)`**
  - **수정 후**: `Test Files 1 passed (1)` / **`Tests 4 passed (4)`**
- **기존 보강 3건** (의미 불변):
  - TC-287-01: "affiliation 미호출" 단언 → **"읽기 전용 로드 + 저장 연락처·이메일 유지"** 단언으로 갱신 (방식 보고된 사항)
  - TC-295-07 · TC-296-04: 수정 모드 자동판정이 로드 완료 후 수행되므로 `waitFor(disabled=false)`로 타이밍 보강 (값 보존 단언 동일)
  - 관련 6파일 **24건 PASS** (재실행 14건 PASS 포함)

### 검증

- **`npm run build`**: ✅ 성공
- **`npm run test:regression`** (2026-12-04 21:30 KST, 재베이스 `cd4696534` 위): `Test Files 341 passed | 1 skipped (342)` / `Tests 2619 passed | 1 expected fail | 16 skipped (2636)` — **실패 0건** (`EXIT=0`)
- **`npm run check:lrtm`**: `OK — 유령 0건, E2E 표기 누락 0건` (신규 파일 regression-items 등재 완료)
- **`npm run check:evidence`**: `저장소 내 증적 신규·변경 0건`
- **R-21**: diff에 절대경로·계정·값·식별자 원문 없음 (테스트 fixture는 기존 테스트와 동일한 가짜값)
- **라이브 브라우저 확인(R-10)**: 병합 후 JSJung 담당 (Jaison 19:05 코멘트 지시)

### 1차 코드 의견 반영 (Jaison 2026-12-04 21:47 · 21:48 정정으로 유효 — ① 완료 2026-12-04 22:22 KST)

**정정 1건**: 상단 DoD-1·안 확정 행의 확인 주체를 **"Jaison" → "JSJung 지시"**로 정정 (21:48 코멘트 지시 — 착수·진행 지시는 JSJung이 잘못 전달한 건이며 위반 아님).

**의견 1 — 새 문구 2개를 4개 언어 번역 키로 교체** (`ko/en/ja/zh` 전부 추가):

| 키 | 용처 |
|:--|:--|
| `Orders.shipper_auto_restore_none` | 무(無)복원 시 전환 차단 토스트 |
| `Orders.shipper_badge_no_info` | 배지 fallback (`shipper_company` → `shipper_name` → 이 키) |

- `npm run check:i18n`은 **기존과 동일한 실패**(missing 1067건, 변경 전·후 동일) — 이번 키 2종은 4개 파일 모두 존재하며 missing 목록에 없음.

**의견 2 — 관리자·대리점이 다른 화주 오더를 수정하며 '내 정보 사용'을 누르는 경우 (설명)**

- affiliation은 **로그인 사용자 소속**이다. 전환 시 **파생값이 비어 있지 않은 필드**(화주명·연락처 등)는 로그인 소속 값으로 바뀐다 — 버튼 의미("내 정보 사용")에 따른 **의도된 교체**이고 사용자의 명시 조작에 의한 것이다. TASK-B-287 가드가 막는 것은 **자동** 덮어쓰기이다.
- **파생값이 비어 있는 필드**(소속 주소·사업자번호 등)는 **저장값이 유지**되며, 어떤 화주 정보 값도 빈 값이 되지 않는다 → 본문 목표 2(빈 값으로 덮이지 않음) 충족.
- 초기 모드 판정은 저장 화주명 ≠ 로그인 소속명 → **manual로 먼저 열려 저장값이 보존**된다. 전환 후에도 모드 판정 effect가 다시 **manual로 되돌리므로**(저장값 ≠ 자동 계산값), 결과적으로는 값만 소속 정보로 채워지고 편집 가능한 manual 상태가 남는다.
- **설계 판단 요청(남은 위험)**: 이 동작은 "명시 조작에 의한 교체"라 본문 목표에는 맞지만, 관리자가 다른 화주 오더를 자기 소속 값으로 채워 저장할 수 있는 위험이 남아 있다. **타 화주 오더에서의 '내 정보 사용' 전환 허용 여부**(차단 또는 소속 불일치 안내)는 설계 확정이 필요하면 JSJung·Jaison 판단을 받는다.

**테스트**: `TC-B401-04` 추가 (`task-b401-edit-mode-shipper.test.tsx` 5건 PASS) — 초기 manual+저장값 유지 → 전환 후 소속 값으로 교체(의도된 교체) + 빈 파생값 필드(사업자번호) 저장값 유지 + 화주 정보 값 빈 값 0건 + 모드 manual 유지 단언.

### 추가 수정 (Jaison 2026-12-04 23:09·23:12 코멘트 — 착수 23:16 KST)

**1) 범위 밖 파일 제거 (커밋 `a429a45c9`)**
- `.agent/tasks/TASK-B-422_*` → `git rm --cached`로 **브랜치에서 제거, 로컬 파일은 untracked로 보관**(어떤 브랜치에도 push 안 함 · #1679 추가 코멘트 없음)
- `AGENTS.md`·`CLAUDE.md` → `git checkout origin/TeamB_Dev --` 로 자동 gitnexus 블록 제거
- 확인: `git diff --stat origin/TeamB_Dev...HEAD`에 세 파일 없음

**2) 「내 정보 사용」 전환 차단 (JSJung 결정 · 커밋 `eb6d4498f`)**
- **판정**: 수정 모드에서 로그인 사용자 소속과 오더 화주 조직의 **조직 식별자가 다르면 전환 차단** + 안내 토스트(`Orders.shipper_auto_org_mismatch`, ko/en/ja/zh 4개 언어). **어떤 화주 정보 값도 바뀌지 않음**(두 조직 정보 혼입 차단).
- **비교 기준**: 표시 이름이 아닌 **식별자**
  - 조직 소속: `affiliation.orgId` ↔ 오더 `shipper_id`
  - **개인 화주 판정 방법(보고)**: 로그인 계정이 개인(`affiliation.isIndividual`, `orgId` 없음)이면 `affiliation.dummyIndividualId`(개인 화주 시스템 식별자) ↔ 오더 `shipper_id`로 비교 — 개인 오더의 `shipper_id`가 이 시스템 식별자이므로 본인 개인 오더만 일치, 다른 개인/조직 오더는 불일치로 차단
  - affiliation 미로드·식별자 없음 → **불확실 시 차단**(안전측)
- **소속 같으면 현행 동작 유지**, **신규 등록(`orderId` 없음)은 판정 자체를 건너뛰어 흐름 불변**
- 안내 문구 4개 언어: ko `다른 화주의 오더입니다. 내 정보를 사용할 수 없습니다.` / en / ja / zh

**3) 테스트 갱신·추가 (`task-b401-edit-mode-shipper.test.tsx` 6건 PASS)**
- `TC-B401-04` → **전환 차단 · 전체 값 불변** 단언(화주명·담당자·이메일·사업자번호 4값 동일 + 소속 값 미유입 + 모드 유지)
  - **수정 전 FAIL 증적(신규 차단 코드 임시 revert)**: `Tests 2 failed | 4 passed (6)` (TC-B401-04 + 02b) → 복원 후 `6 passed (6)`
- `TC-B401-05` **신규**: 소속 같으면 전환 허용 → 소속 값 복원 + 차단 안내 없음
- `TC-B401-02`: 소속이 오더 화주와 같은 조직이 되도록 orgId 수정(전환 허용 조건에서 값 보존 경로 검증 유지)
- `TC-B401-02b`: affiliation 로드 실패 → 소속 판정 불가 → 차단 안내 단언으로 갱신
- 관련 기존 4파일 **18건 PASS** · `npm run build` 성공
