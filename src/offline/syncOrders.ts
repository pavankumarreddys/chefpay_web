// ============================================================
// Background Order Sync — push unsynced orders to backend
// Runs every 5 minutes, checks internet, bulk-posts orders
// ============================================================
import { apiPost } from '@/api/apis';
import db from './db';

const SYNC_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
let syncIntervalId: ReturnType<typeof setInterval> | null = null;

/**
 * Find all unsynced orders (isSync === 0), reconstruct payloads,
 * POST to /offline/create-bulk-orders, then delete synced data from IndexedDB.
 */
export async function pushUnsyncedOrders(): Promise<void> {
  // 1. Check internet
  if (!navigator.onLine) {
    console.log('📴 [OrderSync] Offline — skipping');
    return;
  }

  // 2. Check auth token
  const token = localStorage.getItem('accessToken');
  if (!token) {
    console.log('🔑 [OrderSync] No auth token — skipping');
    return;
  }

  // 3. Get unsynced orders
  const unsyncedOrders = await db.orders
    .where('isSync')
    .equals(0)
    .toArray();

  if (unsyncedOrders.length === 0) {
    console.log('✅ [OrderSync] No unsynced orders');
    return;
  }

  console.log(`🔄 [OrderSync] Found ${unsyncedOrders.length} unsynced order(s) — pushing to server...`);

  // 4. Build bulk payload — reconstruct each order with its items & payments
  const bulkOrders: Array<Record<string, unknown>> = [];

  for (const order of unsyncedOrders) {
    const orderId = order.id!;
    const orderUuid = order.orderUuid;

    // Get order items
    const orderItems = await db.order_items
      .where('orderId')
      .equals(orderId)
      .toArray();

    // Get payments for this order
    const payments = await db.payments
      .where('orderId')
      .equals(orderId)
      .toArray();

    // Reconstruct payment object from payment records
    const payment = reconstructPayment(payments);
//price decimal(10,2)

    bulkOrders.push({
      orderUuid,
      mobileNumber: order.mobileNumber || '0000000000',
      orderNo: order.orderNo,
      orderTimestamp: order.orderTimestamp,
      canteenId: order.canteenId,
      createdBy: order.createdBy,
      items: orderItems.map((oi: any) => ({
        price: Number(Number(oi.price).toFixed(2)),
        itemId: oi.itemId,
        quantity: oi.quantity,
      })),
      totalAmount: payment && typeof payment.amount === 'number' ? payment.amount.toFixed(2) : '0.00',
      payment,
    });
  }

  // 5. POST bulk orders to backend
  console.log("bulkOrderssync",bulkOrders)
  try {
    const response = await apiPost('/offline/create-bulk-orders', {
      orders: bulkOrders,
    });

    console.log('📤 [OrderSync] Server response:', response.data);

    if (response.data?.success) {
      // 6. Match server response back to local orders by uuid
      //    Response: { success, data: [{ orderUuid, ... }] }
      const serverOrders: Array<{ orderUuid: string }> = response.data.data || [];

      // Get local order UUIDs that were successfully created on server
      const syncedUuids: string[] = serverOrders
        .map((so) => so.orderUuid)
        .filter((uuid): uuid is string => !!uuid);

      if (syncedUuids.length === 0) {
        console.warn('⚠️ [OrderSync] Server returned success but no matching local orders found');
        return;
      }

      // 7. Delete synced orders, their items & payments from IndexedDB by uuid
      await db.transaction('rw', [db.orders, db.order_items, db.payments], async () => {
        for (const uuid of syncedUuids) {
          const order = await db.orders.where('orderUuid').equals(uuid).first();
          if (order && order.id) {
            await db.order_items.where('orderId').equals(order.id).delete();
            await db.payments.where('orderId').equals(order.id).delete();
            await db.orders.delete(order.id);
          }
        }
      });

      console.log(
        `✅ [OrderSync] ${syncedUuids.length} order(s) synced & deleted from local DB`,
        syncedUuids,
      );
    } else {
      console.warn('⚠️ [OrderSync] Server returned success: false', response.data?.message);
    }
  } catch (err) {
    console.error('❌ [OrderSync] Bulk push failed:', err);
    // Orders stay in IndexedDB with isSync=0 — will retry next cycle
  }
}

/**
 * Reconstruct a single payment object from the array of payment records
 * stored in IndexedDB (cash, upi, coupon_60, coupon_100 are separate rows).
 */
function reconstructPayment(payments: Array<{
  payment_method: string;
  amount: number;
  coupon_amount: number;
  coupon_type: string | null;
  payment_status: string;
}>): Record<string, unknown> {
  let cashAmount = 0;
  let upiAmount = 0;
  let coupon60Amount = 0;
  let coupon60Count = 0;
  let coupon100Amount = 0;
  let coupon100Count = 0;
  let totalAmount = 0;

  for (const p of payments) {
    totalAmount += p.amount;

    if (p.payment_method === 'cash') {
      cashAmount += p.amount;
    } else if (p.payment_method === 'upi') {
      upiAmount += p.amount;
    } else if (p.coupon_type === 'coupon_60') {
      coupon60Amount += p.coupon_amount;
      coupon60Count += Math.round(p.coupon_amount / 60);
    } else if (p.coupon_type === 'coupon_100') {
      coupon100Amount += p.coupon_amount;
      coupon100Count += Math.round(p.coupon_amount / 100);
    }
  }

  // Determine the combined payment_method
  const hasCash = cashAmount > 0;
  const hasUpi = upiAmount > 0;
  const hasCoupon = coupon60Amount > 0 || coupon100Amount > 0;
  const couponTotal = coupon60Amount + coupon100Amount;

  let paymentMethod = 'cash';
  if (hasCoupon && !hasCash && !hasUpi) paymentMethod = 'coupon_only';
  else if (hasCoupon && hasCash && !hasUpi) paymentMethod = 'coupon_cash';
  else if (hasCoupon && !hasCash && hasUpi) paymentMethod = 'coupon_upi';
  else if (hasCoupon && hasCash && hasUpi) paymentMethod = 'coupon_cash_upi';
  else if (!hasCoupon && hasCash && !hasUpi) paymentMethod = 'cash';
  else if (!hasCoupon && !hasCash && hasUpi) paymentMethod = 'upi';
  else if (!hasCoupon && hasCash && hasUpi) paymentMethod = 'cash_upi';

  const result: Record<string, unknown> = {
    payment_status: 'success',
    amount: totalAmount,
    payment_method: paymentMethod,
  };

  if (cashAmount > 0) result.cash = cashAmount;
  if (upiAmount > 0) result.upi = upiAmount;
  if (couponTotal > 0) {
    result.coupon_amount = couponTotal;
    result.coupon60Count = coupon60Count;
    result.coupon60Amount = coupon60Amount;
    result.coupon100Count = coupon100Count;
    result.coupon100Amount = coupon100Amount;
  }

  return result;
}

// ─────────────────────────────────────────────────────────────
// Interval management — start/stop the 5-minute background sync
// ─────────────────────────────────────────────────────────────

/**
 * Start the background sync interval (every 5 minutes).
 * Also runs one sync immediately.
 */
export function startOrderSyncInterval(): void {
  if (syncIntervalId) {
    console.log('⏰ [OrderSync] Interval already running');
    return;
  }

  console.log('⏰ [OrderSync] Starting background sync (every 5 min)');

  // Run once immediately
  pushUnsyncedOrders().catch((err) =>
    console.error('❌ [OrderSync] Initial push failed:', err),
  );

  // Then every 5 minutes
  syncIntervalId = setInterval(() => {
    pushUnsyncedOrders().catch((err) =>
      console.error('❌ [OrderSync] Scheduled push failed:', err),
    );
  }, SYNC_INTERVAL_MS);
}

/**
 * Stop the background sync interval.
 */
export function stopOrderSyncInterval(): void {
  if (syncIntervalId) {
    clearInterval(syncIntervalId);
    syncIntervalId = null;
    console.log('⏹️ [OrderSync] Background sync stopped');
  }
}
