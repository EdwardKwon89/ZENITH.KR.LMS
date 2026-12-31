import { NextResponse } from 'next/server';

// 로드밸런서 컨테이너 헬스체크 전용 — 인증·요청 제한 없이 상태만 반환한다(TASK-B-438).
// 환경·버전·DB 정보는 포함하지 않으며, 미들웨어 matcher에서 해당 경로를 제외한다.
export async function GET() {
  return NextResponse.json(
    { status: 'ok' },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
