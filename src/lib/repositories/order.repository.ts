import { BaseRepository } from './base.repository';
import { OrderRegistrationInput } from '@/lib/validation/order';
import { OrderStatus } from '@/types/orders';
import { WithRelations } from '@/types/utils';

export type OrderWithRelations = WithRelations<
  { id: string },
  {
    shipper?: { name?: string } | null;
    origin_port?: { name?: string; code?: string } | null;
    dest_port?: { name?: string; code?: string } | null;
    packages?: Array<{
      id: string;
      [key: string]: unknown;
      items?: Array<{ [key: string]: unknown }>;
    }>;
  }
>;

export type MasterOrderWithHouses = WithRelations<
  { id: string },
  {
    origin_port?: { code?: string; name?: string } | null;
    dest_port?: { code?: string; name?: string } | null;
    carrier?: { name?: string; iata_code?: string } | null;
    houses?: Array<{ [key: string]: unknown }>;
    totalHouses?: number;
  }
>;

/**
 * OrderRepository: Orders 도메인 DB 접근 전담
 *
 * 담당 테이블: zen_orders, zen_order_packages, zen_order_items, zen_master_orders, order_status_history
 */
export class OrderRepository extends BaseRepository {

  // ─── zen_orders ───────────────────────────────────────────────

  async findById(orderId: string) {
    return this.db
      .from('zen_orders')
      .select('*')
      .eq('id', orderId)
      .single();
  }

  async findByIdWithRelations(orderId: string) {
    return this.db
      .from('zen_orders')
      .select(`
        *,
        shipper:zen_organizations!shipper_id(*),
        origin_port:zen_ports!origin_port_id(*),
        dest_port:zen_ports!dest_port_id(*)
      `)
      .eq('id', orderId)
      .single();
  }

  async findList({
    page = 1,
    pageSize = 20,
    status,
    order_type,
    transport_mode,
    search,
    shipperId,
    createdBy,
  }: {
    page?: number;
    pageSize?: number;
    status?: string;
    order_type?: string;
    transport_mode?: string;
    search?: string;
    shipperId?: string;
    createdBy?: string;
  } = {}) {
    let query = this.db
      .from('zen_orders')
      // TASK-1149 (Issue #1229, DEF-142): 기존 select('*')는 61컬럼 전량을
      // 매 페이지 전환마다 전송. OrderDataTable 렌더링 실사용 컬럼만 지정한다.
      // 소비처 전수 확인: OrderDataTable(order_no/type/created_at/shipper/
      // shipper_name/recipient/status/billing/transport/route 코드) +
      // StatusChangeModal(id/status) — 누락 시 렌더 깨짐이므로 추가·삭제 시
      // tests/unit/orders/order-list-dedup.test.ts TC-DEDUP-03과 함께 갱신할 것.
      .select(`
        id, order_no, order_type, created_at,
        shipper_id, shipper_name, recipient_name,
        origin_port_id, dest_port_id,
        status, billing_status, transport_mode,
        pickup_country_code, recipient_country_code,
        shipper:zen_organizations!shipper_id(name),
        origin_port:zen_ports!origin_port_id(name, code),
        dest_port:zen_ports!dest_port_id(name, code)
      `, { count: 'exact' });

    if (shipperId) query = query.eq('shipper_id', shipperId);
    if (createdBy) query = query.eq('created_by', createdBy);
    if (status) query = query.eq('status', status);
    if (order_type) query = query.eq('order_type', order_type);
    if (transport_mode) query = query.eq('transport_mode', transport_mode);
    if (search) {
      let searchFilter = `order_no.ilike.%${search}%,recipient_name.ilike.%${search}%,shipper_contact_name.ilike.%${search}%`;
      const { data: matchedOrgs } = await this.db
        .from('zen_organizations')
        .select('id')
        .ilike('name', `%${search}%`);
      if (matchedOrgs?.length) {
        const ids = matchedOrgs.map(o => o.id).join(',');
        searchFilter += `,shipper_id.in.(${ids})`;
      }
      query = query.or(searchFilter);
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    return query
      .order('created_at', { ascending: false })
      .range(from, to);
  }

  async createOrderViaRpc(payload: OrderRegistrationInput, userId: string, orgId: string) {
    return this.db.rpc('create_order_atomic', {
      p_payload: payload,
      p_user_id: userId,
      p_org_id: orgId,
    });
  }

  async updateHeader(orderId: string, data: Record<string, unknown>) {
    return this.db
      .from('zen_orders')
      .update({ ...data, updated_at: new Date().toISOString() } as any)
      .eq('id', orderId);
  }

  async updateStatus(orderId: string, nextStatus: OrderStatus) {
    return this.db
      .from('zen_orders')
      .update({ status: nextStatus })
      .eq('id', orderId);
  }

  async getStatus(orderId: string) {
    return this.db
      .from('zen_orders')
      .select('status, transport_mode')
      .eq('id', orderId)
      .single();
  }

  async getMasterOrderId(orderId: string) {
    return this.db
      .from('zen_orders')
      .select('master_order_id')
      .eq('id', orderId)
      .maybeSingle();
  }

  // ─── zen_order_packages ───────────────────────────────────────

  async getPackagesByOrderId(orderId: string) {
    return this.db
      .from('zen_order_packages')
      .select('id, order_id, packing_unit, packing_count, length, width, height, gross_weight, volume, domestic_ref_no, intl_ref_no, remarks, measured_at, created_at')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true });
  }

  async deletePackagesByOrderId(orderId: string) {
    return this.db.from('zen_order_packages').delete().eq('order_id', orderId);
  }

  async insertPackage(data: Record<string, unknown>) {
    return this.db
      .from('zen_order_packages')
      .insert(data as any)
      .select('id, order_id, packing_unit, packing_count, length, width, height, gross_weight, volume, domestic_ref_no, intl_ref_no')
      .single();
  }

  // ─── zen_order_items ──────────────────────────────────────────

  async getItemsByOrderId(orderId: string) {
    return this.db
      .from('zen_order_items')
      .select('sku_code, quantity')
      .eq('order_id', orderId);
  }

  async getItemsFullByOrderId(orderId: string) {
    return this.db
      .from('zen_order_items')
      .select('id, order_id, package_id, sku_code, item_name, quantity, unit_price, currency, hs_code, item_packing_unit, country_origin, volume, weight')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true });
  }

  async deleteItemsByOrderId(orderId: string) {
    return this.db.from('zen_order_items').delete().eq('order_id', orderId);
  }

  async insertItems(items: Array<Record<string, unknown>>) {
    return this.db.from('zen_order_items').insert(items as any);
  }

  // ─── order_status_history ─────────────────────────────────────

  async insertStatusHistory(data: Record<string, unknown>) {
    return this.db.from('order_status_history').insert(data as any);
  }

  // ─── zen_master_orders ────────────────────────────────────────

  async insertMasterOrder(data: Record<string, unknown>) {
    return this.db
      .from('zen_master_orders')
      .insert(data as any)
      .select('id, master_no, status, total_house_count, total_gross_weight, total_volume, carrier_id, vessel_flight_no, origin_port_id, dest_port_id, remarks, created_by')
      .single();
  }

  async bindHouseOrders(masterId: string, houseOrderIds: string[], status: OrderStatus) {
    return this.db
      .from('zen_orders')
      .update({ master_order_id: masterId, status })
      .in('id', houseOrderIds);
  }

  async unbindHouseOrders(masterId: string, restoreStatus: OrderStatus) {
    return this.db
      .from('zen_orders')
      .update({ master_order_id: null, status: restoreStatus })
      .eq('master_order_id', masterId);
  }

  async deleteMasterOrder(masterId: string) {
    return this.db.from('zen_master_orders').delete().eq('id', masterId);
  }

  async findMasterById(masterId: string) {
    return this.db
      .from('zen_master_orders')
      .select(`
        *,
        origin_port:zen_ports!origin_port_id(code, name),
        dest_port:zen_ports!dest_port_id(code, name),
        carrier:zen_organizations!carrier_id(name, iata_code)
      `)
      .eq('id', masterId)
      .single();
  }

  async findMastersList(page = 1, pageSize = 50) {
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    return this.db
      .from('zen_master_orders')
      .select(`
        *,
        origin_port:zen_ports!origin_port_id(code, name),
        dest_port:zen_ports!dest_port_id(code, name),
        carrier:zen_organizations!carrier_id(name, iata_code)
      `, { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(from, to);
  }

  async findHousesByMasterId(masterId: string, page = 1, pageSize = 50) {
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    return this.db
      .from('zen_orders')
      .select(`
        *,
        shipper:zen_organizations!shipper_id(name),
        origin_port:zen_ports!origin_port_id(code, name),
        dest_port:zen_ports!dest_port_id(code, name)
      `, { count: 'exact' })
      .eq('master_order_id', masterId)
      .range(from, to);
  }

  async findPendingHouseOrders(page = 1, pageSize = 50) {
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    return this.db
      .from('zen_orders')
      .select(`
        *,
        shipper:zen_organizations!shipper_id(name),
        origin_port:zen_ports!origin_port_id(code, name),
        dest_port:zen_ports!dest_port_id(code, name)
      `, { count: 'exact' })
      .eq('status', OrderStatus.PACKED)
      .is('master_order_id', null)
      .order('created_at', { ascending: true })
      .range(from, to);
  }

  async updateMasterStatus(masterId: string, nextStatus: string, reason?: string) {
    return this.db
      .from('zen_master_orders')
      .update({
        status: nextStatus,
        remarks: reason ? `[Status Change: ${nextStatus}] ${reason}` : undefined,
      })
      .eq('id', masterId);
  }

  // ─── RPC helpers ──────────────────────────────────────────────

  async getOrdersAggregation(orderIds: string[]) {
    return this.db.rpc('get_orders_aggregation', { order_ids: orderIds });
  }

  async dissolveMasterOrderAtomic(masterId: string, userId: string) {
    return this.db.rpc('dissolve_master_order_atomic', {
      p_master_order_id: masterId,
      p_user_id: userId,
    });
  }

  async getHeldPreviousStatus(orderId: string) {
    return this.db
      .from('order_status_history')
      .select('prev_status')
      .eq('order_id', orderId)
      .eq('next_status', 'HELD')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
  }
}
