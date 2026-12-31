import { NextResponse } from 'next/server';
import { createAdminClient } from '@/utils/supabase/server';
import { logger } from '@/lib/logger';
import { pollTracking, storeTrackingEvents, isDelivered } from '@/lib/shxk/tracking';
import { OrderStatus } from '@/types/orders';
import { verifyCronAuth } from '@/lib/cron/verify-cron-auth';
import { logClientError } from '@/app/actions/misc/monitoring';

/**
 * UPS 트래킹 폴링 배치 — 3시간마다 실행
 * GET / POST /api/cron/ups-tracking-poll
 *
 * IN_TRANSIT 상태 UPS 오더의 트래킹 정보를 조회하고,
 * 배송완료(DL) 시 DELIVERED 상태로 자동 전환합니다.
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
    logger.warn('[ups-tracking-poll] Unauthorized access attempt');
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const supabase = await createAdminClient();
    const results = { polled: 0, delivered: 0, errors: [] as string[] };

    // 1. IN_TRANSIT 상태 UPS 오더 조회
    const { data: orders, error: queryError } = await supabase
      .from('zen_orders')
      .select('id')
      .eq('status', OrderStatus.IN_TRANSIT)
      .eq('transport_mode', 'UPS');

    if (queryError) {
      logger.error('[ups-tracking-poll] Query error:', queryError);
      return NextResponse.json({ error: queryError.message }, { status: 500 });
    }

    if (!orders || orders.length === 0) {
      logger.info('[ups-tracking-poll] No IN_TRANSIT UPS orders found');
      return NextResponse.json({ success: true, polled: 0, delivered: 0, errors: [] });
    }

    // 2. 각 오더의 활성 라벨에서 tracking_number 조회 후 폴링
    for (const order of orders) {
      try {
        const { data: label } = await supabase
          .from('zen_ups_labels')
          .select('id, tracking_number')
          .eq('order_id', order.id)
          .eq('is_voided', false)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!label?.tracking_number) continue;

        const trackData = await pollTracking(label.tracking_number);
        if (!trackData) continue;

        await storeTrackingEvents(
          label.tracking_number,
          order.id,
          label.id,
          trackData,
        );

        results.polled++;

        // 3. 배송완료 시 오더 상태 DELIVERED로 전환
        if (isDelivered(trackData.track_status)) {
          // 3-1. 오더 상태 업데이트
          const { error: updateError } = await supabase
            .from('zen_orders')
            .update({ status: OrderStatus.DELIVERED })
            .eq('id', order.id)
            .eq('status', OrderStatus.IN_TRANSIT);

          if (updateError) {
            results.errors.push(`DELIVERED update failed for ${order.id}: ${updateError.message}`);
            logger.error(`[ups-tracking-poll] DELIVERED update failed for ${order.id}:`, updateError);
            continue;
          }

          // 3-2. order_status_history 기록 (changed_by: 시스템 크론)
          const { error: historyError } = await supabase
            .from('order_status_history')
            .insert({
              order_id: order.id,
              prev_status: OrderStatus.IN_TRANSIT,
              next_status: OrderStatus.DELIVERED,
              reason: 'UPS tracking poll: DL status detected',
              changed_by: null,
            });

          if (historyError) {
            logger.error(`[ups-tracking-poll] History insert failed for ${order.id}:`, historyError);
          }

          // 3-3. 상태변경 알림 발송
          try {
            const { triggerStatusChangeNotification } = await import('@/app/actions/misc/notifications');
            await triggerStatusChangeNotification(order.id, OrderStatus.DELIVERED, supabase);
          } catch (notifError) {
            logger.error(`[ups-tracking-poll] Notification failed for ${order.id}:`, notifError);
          }

          results.delivered++;
          logger.info(`[ups-tracking-poll] Order ${order.id} marked as DELIVERED`);
        }
      } catch (err: any) {
        results.errors.push(`Poll failed for ${order.id}: ${err.message}`);
        logger.error(`[ups-tracking-poll] Poll failed for ${order.id}:`, err);
      }
    }

    logger.info(`[ups-tracking-poll] Batch complete:`, results);
    return NextResponse.json({ success: true, ...results });
  } catch (err: any) {
    logger.error('[ups-tracking-poll] Fatal error:', err);
    await logClientError({
      message: `[ups-tracking-poll] Fatal error: ${err?.message ?? String(err)}`,
      stack: err instanceof Error ? err.stack : undefined,
      url: '/api/cron/ups-tracking-poll',
      severity: 'CRITICAL',
      error_type: 'SERVER',
    });
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
