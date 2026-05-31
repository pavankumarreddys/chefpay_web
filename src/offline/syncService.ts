// ============================================================
// Offline Sync Service
// Calls GET /api/offline/sync/all → stores response in IndexedDB
// ============================================================
import { apiGet } from '@/api/apis';
import db from './db';
import type {
  User,
  MasterRole,
  UserPin,
  UserRole,
  Canteen,
  CanteenUser,
  Category,
  Item,
  Favourite,
} from './types';

// ─── Shape of the API response from /offline/sync/all ────────
export interface SyncAllResponse {
  users: User[];
  masterRoles: MasterRole[];
  userPins: UserPin[];
  userRoles: UserRole[];
  canteenUsers: CanteenUser[];
  canteens: Canteen[];
  categories: Category[];
  items: Item[];
  favourites: Favourite[];
}

// ─── Sync result summary ────────────────────────────────────
export interface SyncResult {
  success: boolean;
  syncedAt: string;
  counts: {
    users: number;
    masterRoles: number;
    userPins: number;
    userRoles: number;
    canteenUsers: number;
    canteens: number;
    categories: number;
    items: number;
    favourites: number;
  };
  error?: string;
}

// Key used to persist the last sync timestamp in localStorage
const LAST_SYNC_KEY = 'chefpay_last_sync_at';

/**
 * Fetch all data from the backend and store it into IndexedDB.
 *
 * @param canteenId – optional; passed from currentUserData.canteenId
 *
 * Flow:
 *  1. GET /offline/sync/all?canteenId=... (with auth token)
 *  2. Open a single read-write transaction across all affected tables
 *  3. Clear existing rows  →  bulkPut new rows
 *  4. Save sync timestamp
 */
export async function syncAllFromServer(
  canteenId?: number,
): Promise<SyncResult> {
  const syncedAt = new Date().toISOString();

  try {
    // ── 1. Fetch from backend ─────────────────────────────
    const params: Record<string, string> = {};
    if (canteenId) params.canteenId = String(canteenId);

    const queryString = new URLSearchParams(params).toString();
    const url = `/offline/sync/all${queryString ? `?${queryString}` : ''}`;

    const response = await apiGet<{ data: SyncAllResponse }>(url);
    const data: SyncAllResponse = response.data?.data ?? (response.data as unknown as SyncAllResponse);

    console.log("offlinesync",data)
    // ── 2. Write everything in a single transaction ──────
    await db.transaction(
      'rw',
      [
        db.users,
        db.master_roles,
        db.user_pins,
        db.user_roles,
        db.canteen_users,
        db.canteens,
        db.categories,
        db.items,
        db.favourites,
      ],
      async () => {
        // Clear all tables first
        await Promise.all([
          db.users.clear(),
          db.master_roles.clear(),
          db.user_pins.clear(),
          db.user_roles.clear(),
          db.canteen_users.clear(),
          db.canteens.clear(),
          db.categories.clear(),
          db.items.clear(),
          db.favourites.clear(),
        ]);

        // Bulk insert new data
        await Promise.all([
          (data.users ?? []).length > 0 && db.users.bulkPut(data.users),
          (data.masterRoles ?? []).length > 0 && db.master_roles.bulkPut(data.masterRoles),
          (data.userPins ?? []).length > 0 && db.user_pins.bulkPut(data.userPins),
          (data.userRoles ?? []).length > 0 && db.user_roles.bulkPut(data.userRoles),
          (data.canteenUsers ?? []).length > 0 && db.canteen_users.bulkPut(data.canteenUsers),
          (data.canteens ?? []).length > 0 && db.canteens.bulkPut(data.canteens),
          (data.categories ?? []).length > 0 && db.categories.bulkPut(data.categories),
          (data.items ?? []).length > 0 && db.items.bulkPut(data.items),
          (data.favourites ?? []).length > 0 && db.favourites.bulkPut(data.favourites),
        ]);
      },
    );

    // ── 4. Persist sync timestamp ────────────────────────
    localStorage.setItem(LAST_SYNC_KEY, syncedAt);

    const result: SyncResult = {
      success: true,
      syncedAt,
      counts: {
        users: (data.users ?? []).length,
        masterRoles: (data.masterRoles ?? []).length,
        userPins: (data.userPins ?? []).length,
        userRoles: (data.userRoles ?? []).length,
        canteenUsers: (data.canteenUsers ?? []).length,
        canteens: (data.canteens ?? []).length,
        categories: (data.categories ?? []).length,
        items: (data.items ?? []).length,
        favourites: (data.favourites ?? []).length,
      },
    };

    console.log('✅ Offline sync complete:', result.counts);
    return result;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('❌ Offline sync failed:', message);
    return {
      success: false,
      syncedAt,
      counts: {
        users: 0,
        masterRoles: 0,
        userPins: 0,
        userRoles: 0,
        canteenUsers: 0,
        canteens: 0,
        categories: 0,
        items: 0,
        favourites: 0,
      },
      error: message,
    };
  }
}

/**
 * Get the ISO timestamp of the last successful sync, or null.
 */
export function getLastSyncTime(): string | null {
  return localStorage.getItem(LAST_SYNC_KEY);
}

/**
 * Check if any data exists in the offline DB (quick health-check).
 */
export async function isOfflineDataAvailable(): Promise<boolean> {
  const usersCount = await db.users.count();
  return usersCount > 0;
}
