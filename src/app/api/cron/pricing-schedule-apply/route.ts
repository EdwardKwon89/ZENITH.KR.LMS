import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/server';
import { logger } from '@/lib/logger';
import { getKstToday } from '@/lib/utils/date-kst';
import { applySchedule, expireSchedule } from '@/lib/ups/pricing-schedule-apply';
import { verifyCronAuth } from '@/lib/cron/verify-cron-auth';
import { logClientError } from '@/app/actions/misc/monitoring';

/**
 * UPS 요금 스케줄링 배치 — 매일 자정 실행
 * GET / POST /api/cron/pricing-schedule-apply
 *
 * 인증 (Issue #1765): Vercel 예약 실행(GET)·수동 실행(POST) 모두
 * `Authorization: Bearer <CRON_SECRET>` 검증 — verifyCronAuth() 통일.
 */
export async function GET(req: Request) {
  return handle(req);
}

export async function POST(req: Request) {
  return handle(req);
}

async function handle(req: Request) {
  if (!verifyCronAuth(req)) {
    logger.warn('[pricing-schedule-cron] Unauthorized access attempt');
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = await createAdminClient();
    const today = getKstToday();
    const results = { applied: 0, expired: 0, errors: [] as string[] };

    // ─── 1. 적용 (valid_from <= 오늘 AND status='SCHEDULED') ───
    const { data: toApply, error: applyQueryError } = await supabase
      .from('zen_ups_pricing_schedule')
      .select('*')
      .eq('status', 'SCHEDULED')
      .lte('valid_from', today);

    if (applyQueryError) {
      logger.error('[pricing-schedule-cron] Apply query error:', applyQueryError);
      return NextResponse.json({ error: applyQueryError.message }, { status: 500 });
    }

    for (const schedule of toApply || []) {
      try {
        await applySchedule(supabase, schedule);
        results.applied++;
      } catch (err: any) {
        results.errors.push(`Apply ${schedule.id}: ${err.message}`);
        logger.error(`[pricing-schedule-cron] Apply failed for ${schedule.id}:`, err);
      }
    }

    // ─── 2. 만료 (valid_until < 오늘 AND 후속 예약 없음) ───
    const { data: toExpire, error: expireQueryError } = await supabase
      .from('zen_ups_pricing_schedule')
      .select('*')
      .eq('status', 'APPLIED')
      .not('valid_until', 'is', null)
      .lt('valid_until', today);

    if (expireQueryError) {
      logger.error('[pricing-schedule-cron] Expire query error:', expireQueryError);
    }

    for (const schedule of toExpire || []) {
      try {
        await expireSchedule(supabase, schedule);
        results.expired++;
      } catch (err: any) {
        results.errors.push(`Expire ${schedule.id}: ${err.message}`);
        logger.error(`[pricing-schedule-cron] Expire failed for ${schedule.id}:`, err);
      }
    }

    logger.info(`[pricing-schedule-cron] Batch complete:`, results);
    return NextResponse.json({ success: true, ...results });
  } catch (err: any) {
    logger.error('[pricing-schedule-cron] Fatal error:', err);
    await logClientError({
      message: `[pricing-schedule-cron] Fatal error: ${err?.message ?? String(err)}`,
      stack: err instanceof Error ? err.stack : undefined,
      url: '/api/cron/pricing-schedule-apply',
      severity: 'CRITICAL',
      error_type: 'SERVER',
    });
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
