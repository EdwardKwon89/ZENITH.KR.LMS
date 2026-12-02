# DEF-144: UPS 라벨 문서 다운로드/저장 실패(`TypeError: fetch failed`) — ZEN-2026-000041

- **등록일:** 2026-11-09 | **등록자:** Aiden | **팀:** A | **긴급도:** ~~Low~~ → **Medium** (2026-11-30 재발 확인으로 상향, Edward 승인)

## 발견 경위
2026-11-09 원격 `zen_error_logs` 읽기 전용 조회 중 발견. 담당 Task 범위 밖이라 R-18에 따라 등록한다.

## 현상
- 2026-10-28 14:50 KST, `[fetchAndIssueUpsLabel] document download/store failed for ZEN-2026-000041:` / `TypeError: fetch failed`
- `zen_error_logs`에 1건(ERROR, 미해결). 같은 유형의 다른 기록은 조회 범위에서 보지 못했다.
- 같은 오더에서 10/28 14:49에 알림메일 실패(Resend 도메인 미검증, #1189 기지 건)도 있었으나 별개 원인이다.

## 재발 기록 (2026-11-30)
- 2026-11-30 15:14 KST, 같은 지점에서 **동일 오류 1건 재발**: `[fetchAndIssueUpsLabel] document download/store failed for ZEN-2026-000052:` / `TypeError: fetch failed`. 스택은 오류 이름 한 줄뿐이라 원인(다운로드 대 Storage 업로드, 일시 순단 대 SHXK 측)은 이번에도 **미확인**이다.
- 이 기록으로 최초(2026-10-28)와 합쳐 **2건(약 1개월 간격)**이 확인되어 "재발 시 Medium" 기준에 따라 긴급도를 상향한다. 같은 시각 알림 메일 실패는 #1189 기지 건으로 별개다.
- 이 재발은 11/30 오전·저녁 배포 및 마이그레이션 적용과는 시각상 무관하다(해당 변경 이전).

## 원인 (코드 확인, 근본 원인은 미확인)
- 발생 위치: `src/app/actions/operations/ups-labels.ts:490` — `docType`이 지정된 분기에서 `downloadAndStoreLabelDoc()` 호출이 예외를 던졌고, catch에서 `logger.error()`로만 남기고 계속 진행한다.
- `TypeError: fetch failed`는 문서 다운로드(외부 SHXK 응답 URL) 또는 Storage 업로드 중의 네트워크 실패를 뜻한다. 어느 쪽인지, 일시적 네트워크 순단인지 SHXK 측 문제인지는 **미확인**이다(스택 상세는 조회하지 못함).

## 영향 범위
- 사용자에게는 `'발급된 문서 저장 실패'`가 반환된다(`ups-labels.ts:495`). 침묵 실패가 아니라 화면에 오류가 보이고 재시도 가능한 구조다.
- 이 분기에서는 저장 실패 시 `markAllPackagesIssued`가 호출되지 않는다. 해당 오더의 라벨 문서가 이후 정상 저장됐는지는 **확인하지 못했다**.
- 외부 SLA(고객 접점) 기준에는 해당하나, 침묵성·금전·반복 이력은 없어 핵심 지점 알림 기준(2개 이상)은 현재 미충족.

## 권장 조치
1. ZEN-2026-000041의 라벨 문서가 현재 정상 저장되어 있는지 확인(DB의 label/문서 테이블과 Storage 객체). 미저장이면 재발급 처리.
2. 같은 `fetch failed`가 `fetchAndSaveLabel`(`:336`)과 `fetchShxkTradeDocument`(`:885`)에서도 발생하는지 로그를 모니터링. 반복되면 재시도(backoff)를 `downloadAndStoreLabelDoc`에 추가하고 Medium으로 상향.
3. **(2026-11-30 갱신)** 재발이 확인되었으므로 `downloadAndStoreLabelDoc`에 재시도(backoff)와 다운로드·업로드 단계별 오류 구분 로깅을 추가하는 수정을 검토한다. **코드는 Team B 소유(`ups-labels.ts`)이므로 시연(12/2) 이후 Team B Task로 발령**한다(Aiden이 Issue로 요청).
4. ZEN-2026-000052의 SHXK 측 오더 접수 여부와 라벨 문서 저장 상태는 Team B(SHXK 담당)가 확인한다(외부 조회는 JSJung 승인 필요).

## 관련 파일
`src/app/actions/operations/ups-labels.ts`

## 상태
등록 완료, **재발 확인(Medium)**, 수정은 시연 이후 Team B Task로 발령 예정.
