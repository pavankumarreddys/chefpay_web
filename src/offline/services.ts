// ============================================================
// Offline Services – Order creation + getUser (mirrors backend)
// Only orders, order_items, payments are created from frontend
// All other tables are populated via syncAllFromServer()
// ============================================================
import { apiGet } from '@/api/apis';
import db from './db';
import { getOrderTimestamp } from '@/utils/utils';
import { generateUUID } from '@/utils/uuid';
import type {
  User,
  Order,
  OrderItem,
  Payment,
} from './types';

// ─────────────────────────────────────────────────────────────
// GET USER  –  online: API call, offline: IndexedDB lookup
// Mirrors backend getUser() exactly:
//   SELECT u.*, c.id AS canteenId FROM users u
//   LEFT JOIN canteens c ON c.userId = u.id
//   WHERE u.id = ? AND u.isDeleted = 0
// ─────────────────────────────────────────────────────────────

/**
 * Decode the payload from a JWT token (no verification — that's backend's job).
 * We just need the userId from it for offline lookups.
 */
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = parts[1];
    const decoded = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

/**
 * Get current user data.
 *  - Online  → calls GET /user/getUser via API (with token)
 *  - Offline → decodes JWT to get userId, queries IndexedDB
 */
export async function getUser(): Promise<(User & { canteenId: number | null }) | null> {
  // ── Try online first ─────────────────────────────────
  if (navigator.onLine) {
    try {
      const response = await apiGet('/user/getUser');
      if (response.data) {
        return response.data as User & { canteenId: number | null };
      }
    } catch (err) {
      console.warn('⚠️ Online getUser failed, falling back to offline:', err);
      // Fall through to offline
    }
  }

  // ── Offline fallback ─────────────────────────────────
  console.log('📴 Using offline getUser');
  const token = localStorage.getItem('accessToken');
  if (!token) return null;

  const decoded = decodeJwtPayload(token);
  if (!decoded || !decoded.userId) return null;

  const userId = decoded.userId as number;

  // SELECT u.* FROM users WHERE id = ? AND isDeleted = 0
  const user = await db.users.get(userId);
  if (!user || user.isDeleted === 1) return null;

  // LEFT JOIN canteens c ON c.userId = u.id
  const canteen = await db.canteens.where('userId').equals(userId).first();
  // Also check canteen_users table (for staff/managers assigned to a canteen)
  let canteenId = canteen?.id ?? null;
  if (!canteenId) {
    const canteenUser = await db.canteen_users
      .where('userId')
      .equals(userId)
      .filter((cu) => cu.isDeleted === 0)
      .first();
    canteenId = canteenUser?.canteenId ?? null;
  }

  return { ...user, canteenId };
}

// ─────────────────────────────────────────────────────────────
// OFFLINE PIN LOGIN  –  authenticate using IndexedDB when offline
// Flow: find user by mobile → verify PIN → build offline token
// ─────────────────────────────────────────────────────────────

export interface OfflineLoginResult {
  success: boolean;
  message: string;
  user?: User & { canteenId: number | null };
  token?: string;
}

/**
 * Build a minimal Base64-encoded JWT-like token for offline use.
 * This is NOT cryptographically signed — it's just so the rest of the app
 * (getUser, ProtectedRoute, etc.) can decode { userId } from it.
 */
function buildOfflineToken(userId: number): string {
  const header = btoa(JSON.stringify({ alg: 'none', typ: 'JWT' }));
  const payload = btoa(JSON.stringify({
    userId,
    offline: true,
    iat: Math.floor(Date.now() / 1000),
  }));
  const signature = btoa('offline');
  return `${header}.${payload}.${signature}`;
}

/**
 * Authenticate with mobile + PIN using IndexedDB data.
 *  - Looks up user by mobile number
 *  - Verifies PIN against user_pins table
 *  - Returns user data + offline token (same shape as backend response)
 */
export async function loginWithPin(mobile: string, pin: string): Promise<OfflineLoginResult> {
  try {
    // 1. Find user by mobile
    const user = await db.users.where('mobile').equals(mobile).first();
    if (!user) {
      return { success: false, message: 'User not found. Please sync data while online first.' };
    }
    if (user.isDeleted === 1) {
      return { success: false, message: 'This account has been deactivated.' };
    }
    if (user.status === 0) {
      return { success: false, message: 'This account is inactive.' };
    }

    const userId = user.id!;

    // 2. Find PIN for this user
    // Backend stores isActive as 0/1 (tinyint) — check both number & boolean forms.
    // First try active PIN, then fall back to any PIN for this user.
    const allPins = await db.user_pins
      .where('userId')
      .equals(userId)
      .toArray();

    // Prefer active PIN; isActive could be true/1/"1"
    let userPin = allPins.find(
      (p) => p.isActive === true || (p.isActive as unknown) === 1 || (p.isActive as unknown) === '1',
    );
    // If no active PIN found, use the most recent one
    if (!userPin && allPins.length > 0) {
      userPin = allPins.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      )[0];
    }

    if (!userPin) {
      return { success: false, message: 'No PIN set for this user. Please login online first.' };
    }

    // 3. Verify PIN (stored as plain text in sync — backend hashes, but sync sends as-is)
    if (userPin.pin !== pin) {
      return { success: false, message: 'Invalid PIN. Please try again.' };
    }

    // 4. Get canteenId (same logic as getUser)
    const canteen = await db.canteens.where('userId').equals(userId).first();
    let canteenId = canteen?.id ?? null;
    if (!canteenId) {
      const canteenUser = await db.canteen_users
        .where('userId')
        .equals(userId)
        .filter((cu) => cu.isDeleted === 0)
        .first();
      canteenId = canteenUser?.canteenId ?? null;
    }

    // 5. Build offline token
    const token = buildOfflineToken(userId);

    console.log('✅ Offline PIN login successful for user:', userId, user.fullName);

    return {
      success: true,
      message: 'Login successful (offline)',
      user: { ...user, canteenId },
      token,
    };
  } catch (err) {
    console.error('❌ Offline PIN login error:', err);
    return {
      success: false,
      message: err instanceof Error ? err.message : 'Offline login failed. Please try again.',
    };
  }
}

// ─────────────────────────────────────────────────────────────
// ORDER NUMBER  –  format: {userId}-{YYMMDD}-{dailySequence}
// e.g. "44-260316-1"  →  userId=44, 2026-03-16, 1st order of the day
// Sequence resets to 1 when the date changes.
//
// Bootstrap logic:
//   1. If localStorage has sequence + matching date → use it (no API call)
//   2. If localStorage is empty OR date changed → call API to get latest
//      GET /api/offline/latest-order/{userId}
//      → parse sequence from server's orderNo
//      → if server date matches today → continue from server sequence + 1
//      → if server date is different (or null) → start from 1
//   3. Store sequence + date in localStorage for subsequent orders
// ─────────────────────────────────────────────────────────────
const ORDER_SEQ_KEY = 'chefpay_order_sequence';
const ORDER_SEQ_DATE_KEY = 'chefpay_order_sequence_date';
const ORDER_SEQ_SYNCED_KEY = 'chefpay_order_sequence_synced'; // flag: "1" once bootstrapped for today

/**
 * Get today's date string as YYMMDD (e.g. "260316" for 2026-03-16)
 */
function getTodayDateStr(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);           // "26"
  const mm = String(now.getMonth() + 1).padStart(2, '0');   // "03"
  const dd = String(now.getDate()).padStart(2, '0');         // "16"
  return `${yy}${mm}${dd}`;
}

/**
 * Parse the sequence number and date part from an orderNo string.
 * orderNo format: "{userId}-{YYMMDD}-{sequence}"
 * Returns { dateStr, sequence } or null if unparseable.
 */
function parseOrderNo(orderNo: string): { dateStr: string; sequence: number } | null {
  const parts = orderNo.split('-');
  if (parts.length < 3) return null;
  const dateStr = parts[1];                           // "260316"
  const sequence = parseInt(parts[parts.length - 1], 10);  // last part is always sequence
  if (!dateStr || isNaN(sequence)) return null;
  return { dateStr, sequence };
}

/**
 * Fetch the latest order sequence from the server for bootstrap.
 * GET /api/offline/latest-order/{userId}
 * Response: { success: true, data: { orderNo: "44-260316-4" } }
 *       or: { success: true, data: null }
 */
async function fetchLatestSequenceFromServer(userId: number): Promise<number> {
  try {
    if (!navigator.onLine) return 0; // can't reach server

    const response = await apiGet(`/offline/latest-order/${userId}`);
    const data = response?.data?.data;

    if (!data || !data.orderNo) {
      // No orders exist on server → start from 0 (will become 1)
      return 0;
    }

    const parsed = parseOrderNo(data.orderNo);
    if (!parsed) return 0;

    const today = getTodayDateStr();
    if (parsed.dateStr === today) {
      // Same day → continue from server's sequence
      return parsed.sequence;
    }

    // Different day → start fresh
    return 0;
  } catch (err) {
    console.warn('⚠️ Failed to fetch latest order sequence from server:', err);
    return 0;
  }
}

/**
 * Get the next daily sequence number.
 *
 * Priority:
 *   1. If localStorage has today's date + sequence + synced flag → use local (fast, no API)
 *   2. Otherwise → call API to bootstrap, then store locally
 */
async function getNextDailySequence(userId: number): Promise<number> {
  const today = getTodayDateStr();
  const storedDate = localStorage.getItem(ORDER_SEQ_DATE_KEY) || '';
  const isSynced = localStorage.getItem(ORDER_SEQ_SYNCED_KEY) === '1';

  let current: number;

  if (storedDate === today && isSynced) {
    // ── Fast path: localStorage is up-to-date for today ──
    current = parseInt(localStorage.getItem(ORDER_SEQ_KEY) || '0', 10);
  } else {
    // ── Bootstrap: date changed OR localStorage cleared ──
    // Fetch from server to avoid duplicate sequence numbers
    console.log('🔄 Bootstrapping order sequence from server...');
    current = await fetchLatestSequenceFromServer(userId);

    // Store today's date and mark as synced
    localStorage.setItem(ORDER_SEQ_DATE_KEY, today);
    localStorage.setItem(ORDER_SEQ_SYNCED_KEY, '1');
  }

  const next = current + 1;
  localStorage.setItem(ORDER_SEQ_KEY, String(next));
  return next;
}

/**
 * Generate orderNo: {userId}-{YYMMDD}-{dailySequence}
 * e.g. "44-260316-1"
 *
 * @param userId - The current logged-in user's id
 */
async function generateOrderNo(userId: number): Promise<string> {
  const dateStr = getTodayDateStr();
  const sequence = await getNextDailySequence(userId);
  return `${userId}-${dateStr}-${sequence}`;
}

// ─────────────────────────────────────────────────────────────
// CREATE ORDER  –  mirrors backend createOrder() exactly
// ─────────────────────────────────────────────────────────────

export interface CreateOrderPayload {
  userId: number;
  mobileNumber: string;
  createdBy?: number | null;
  canteenId: number;
  items: Array<{ itemId: number; quantity: number ;price:number}>;
  totalAmount: number;
  payment: {
    cashfree_order_id?: string | null;
    payment_status?: 'pending' | 'success' | 'failed';
    payment_method: 'cash' | 'upi' | 'cash_upi' | 'coupon_upi' | 'coupon_cash' | 'coupon_only' | 'coupon_cash_upi';
    amount: number;
    cash?: number;
    upi?: number;
    coupon_amount?: number;
    coupon60Count?: number;
    coupon60Amount?: number;
    coupon100Count?: number;
    coupon100Amount?: number;
    coupon_type?: 'coupon_60' | 'coupon_100' | null;
  };
}

export interface CreateOrderResult {
  success: boolean;
  message: string;
  orderId?: number;
  orderNo?: string;
}

export async function createOrder(payload: CreateOrderPayload): Promise<CreateOrderResult> {
  try {
    const userId = payload.userId;

    // ── 1. Duplicate check (same user, same amount, success, within 10s)
    const tenSecondsAgo = new Date(Date.now() - 10_000).toISOString();
    const recentDuplicate = await db.orders
      .where('userId')
      .equals(userId)
      .filter(
        (o) =>
          o.totalAmount === payload.totalAmount &&
          o.orderStatus === 'success' &&
          o.createdAt > tenSecondsAgo,
      )
      .first();

    if (recentDuplicate) {
      return {
        success: true,
        message: 'Order already created recently, reusing existing order',
        orderId: recentDuplicate.id,
        orderNo: recentDuplicate.orderNo,
      };
    }

    // ── 2. Generate orderNo: {userId}-{YYMMDD}-{dailySequence}
    const orderNo = await generateOrderNo(userId);
    const now = new Date().toISOString();
    const createdBy = payload.createdBy ?? null;

    // ── 3. Transaction: insert order + order_items + payments
    let orderId: number = 0;

    await db.transaction('rw', [db.orders, db.order_items, db.payments, db.items], async () => {
      // 3a. Create order
      orderId = await db.orders.add({
        userId,
        mobileNumber: payload.mobileNumber,
        canteenId: payload.canteenId,
        createdBy,
        totalAmount: payload.totalAmount,
        orderStatus: 'success',
        isSync: 0,
        orderNo,
        orderUuid: generateUUID(),
        orderTimestamp: getOrderTimestamp(),
      createdAt: now,
      updatedAt: now,
      });

      // 3b. Create order items
      console.log("payload.items",payload)
      for (const item of payload.items) {
        // Validate item exists and is active
        const dbItem = await db.items.get(item.itemId);
        // Backend stores status as tinyint (0/1), so check all truthy forms
        if (!dbItem || !dbItem.status) {
          throw new Error(`Item ${item.itemId} not found or inactive`);
        }

        await db.order_items.add({
          orderId,
          price: item.price,
          itemId: item.itemId,
          quantity: item.quantity,
        } as OrderItem);
      }

      // 3c. Create payment record(s) — mirrors backend logic exactly
      const paymentMethod = payload.payment.payment_method;
      const totalPaymentAmount = payload.payment.amount || 0;
      const couponAmountRaw = payload.payment.coupon_amount || 0;
      const couponTypeRaw = payload.payment.coupon_type || null;

      let cashAmount: number,
        upiAmount: number,
        coupon60Count: number,
        coupon60Amount: number,
        coupon100Count: number,
        coupon100Amount: number;

      // Detailed format (cash/upi/coupon60Amount etc.)
      if (
        payload.payment.cash !== undefined ||
        payload.payment.upi !== undefined ||
        payload.payment.coupon60Amount !== undefined ||
        payload.payment.coupon100Amount !== undefined
      ) {
        cashAmount = payload.payment.cash || 0;
        upiAmount = payload.payment.upi || 0;
        coupon60Count = payload.payment.coupon60Count || 0;
        coupon60Amount = payload.payment.coupon60Amount || 0;
        coupon100Count = payload.payment.coupon100Count || 0;
        coupon100Amount = payload.payment.coupon100Amount || 0;
      } else {
        // Simple format: derive from payment_method + amount + coupon_amount + coupon_type
        const nonCouponAmount = totalPaymentAmount - couponAmountRaw;

        cashAmount =
          paymentMethod === 'cash' ? totalPaymentAmount
          : paymentMethod === 'coupon_cash' ? nonCouponAmount
          : 0;
        upiAmount =
          paymentMethod === 'upi' ? totalPaymentAmount
          : paymentMethod === 'coupon_upi' ? nonCouponAmount
          : 0;

        coupon60Count = couponTypeRaw === 'coupon_60' && couponAmountRaw > 0 ? Math.round(couponAmountRaw / 60) : 0;
        coupon60Amount = couponTypeRaw === 'coupon_60' ? couponAmountRaw : 0;
        coupon100Count = couponTypeRaw === 'coupon_100' && couponAmountRaw > 0 ? Math.round(couponAmountRaw / 100) : 0;
        coupon100Amount = couponTypeRaw === 'coupon_100' ? couponAmountRaw : 0;

        // coupon_only: no cash/upi
        if (paymentMethod === 'coupon_only') {
          cashAmount = 0;
          upiAmount = 0;
        }
      }

      // --- Cash record ---
      if (cashAmount > 0) {
        await db.payments.add({
          orderId,
          cashfree_order_id: null,
          payment_status: 'success',
          amount: cashAmount,
          coupon_amount: 0,
          coupon_type: null,
          payment_method: 'cash',
          created_at: now,
          updated_at: now,
        });
      }

      // --- UPI record ---
      if (upiAmount > 0) {
        await db.payments.add({
          orderId,
          cashfree_order_id: payload.payment.cashfree_order_id || null,
          payment_status: 'success',
          amount: upiAmount,
          coupon_amount: 0,
          coupon_type: null,
          payment_method: 'upi',
          created_at: now,
          updated_at: now,
        });
      }

      // --- Coupon 60 record ---
      if (coupon60Amount > 0 && coupon60Count > 0) {
        await db.payments.add({
          orderId,
          cashfree_order_id: null,
          payment_status: 'success',
          amount: coupon60Amount,
          coupon_amount: coupon60Amount,
          coupon_type: 'coupon_60',
          payment_method: paymentMethod as Payment['payment_method'],
          created_at: now,
          updated_at: now,
        });
      }

      // --- Coupon 100 record ---
      if (coupon100Amount > 0 && coupon100Count > 0) {
        await db.payments.add({
          orderId,
          cashfree_order_id: null,
          payment_status: 'success',
          amount: coupon100Amount,
          coupon_amount: coupon100Amount,
          coupon_type: 'coupon_100',
          payment_method: paymentMethod as Payment['payment_method'],
          created_at: now,
          updated_at: now,
        });
      }
    });

    console.log('✅ Offline order created:', { orderId, orderNo });

    return {
      success: true,
      message: 'Order created successfully with payment record',
      orderId,
      orderNo,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('❌ Offline create order error:', message);
    return {
      success: false,
      message: message || 'Failed to create order',
    };
  }
}

// ─────────────────────────────────────────────────────────────
// READ helpers (for displaying orders locally)
// ─────────────────────────────────────────────────────────────
export const ordersService = {
  async getAll(): Promise<Order[]> {
    return db.orders.toArray();
  },

  async getById(id: number): Promise<Order | undefined> {
    return db.orders.get(id);
  },

  async getByOrderNo(orderNo: string): Promise<Order | undefined> {
    return db.orders.where('orderNo').equals(orderNo).first();
  },

  async getByCanteenId(canteenId: number): Promise<Order[]> {
    return db.orders.where('canteenId').equals(canteenId).toArray();
  },

  async getByUserId(userId: number): Promise<Order[]> {
    return db.orders.where('userId').equals(userId).toArray();
  },

  async getByStatus(status: Order['orderStatus']): Promise<Order[]> {
    return db.orders.where('orderStatus').equals(status).toArray();
  },
};

export const orderItemsService = {
  async getByOrderId(orderId: number): Promise<OrderItem[]> {
    return db.order_items.where('orderId').equals(orderId).toArray();
  },
};

export const paymentsService = {
  async getByOrderId(orderId: number): Promise<Payment[]> {
    return db.payments.where('orderId').equals(orderId).toArray();
  },
};
