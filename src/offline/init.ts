// ============================================================
// Offline DB – Initialization with auto-sync on startup
// Call `initOfflineDB()` once at app startup (e.g. in main.tsx)
// ============================================================
import db from './db';
import { syncAllFromServer } from './syncService';
import { startOrderSyncInterval } from './syncOrders';

/**
 * Check if the browser currently has internet connectivity.
 */
function isOnline(): boolean {
  return navigator.onLine;
}

/**
 * Opens the database, then if internet is available, automatically
 * syncs all data from the server into IndexedDB.
 *
 * Flow:
 *  1. Open IndexedDB (Dexie creates tables from schema in db.ts)
 *  2. Check navigator.onLine
 *  3. If online → call syncAllFromServer() to fetch & store all data
 *  4. If offline → skip sync, use whatever data is already cached
 */
export async function initOfflineDB(): Promise<void> {
  try {
    // ⚠️ TEMPORARY: Delete entire DB so tables are recreated fresh (schema changed — removed menus, menu_items, user_otps)
    // TODO: Remove this block after first run
    // await db.delete();
    // return;
    // console.log('💣 [TEMP] Old database deleted — recreating with new schema');

    // 1. Open the database (Dexie recreates all tables from schema)
    if (!db.isOpen()) {
      await db.open();
    }
    console.log('✅ Offline database opened (IndexedDB — ChefPayOfflineDB)');

    // 2. If internet is available, sync from server
    if (isOnline()) {
      console.log('🌐 Internet available — syncing data from server...');
      const result = await syncAllFromServer();
      if (result.success) {
        console.log('✅ Initial sync complete:', result.counts);
      } else {
        console.warn('⚠️ Initial sync failed:', result.error);
      }
    } else {
      console.log('📴 No internet — using cached offline data');
    }

    // 3. Start background order sync (every 5 min → push unsynced orders to server)
    startOrderSyncInterval();

  } catch (err) {
    console.error('❌ Failed to initialize offline database:', err);
    throw err;
  }
}

/**
 * Wipe all tables (useful during logout or a hard reset).
 */
export async function clearOfflineDB(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.users,
      db.master_roles,
      db.user_pins,
      db.user_roles,
      db.canteens,
      db.canteen_users,
      db.categories,
      db.items,
      db.orders,
      db.order_items,
      db.payments,
      db.favourites,
    ],
    async () => {
      await Promise.all([
        db.order_items.clear(),
        db.payments.clear(),
        db.favourites.clear(),
        db.orders.clear(),
        db.items.clear(),
        db.categories.clear(),
        db.canteen_users.clear(),
        db.user_roles.clear(),
        db.user_pins.clear(),
        db.canteens.clear(),
        db.master_roles.clear(),
        db.users.clear(),
      ]);
    },
  );
  console.log('🗑️ Offline database cleared');
}

/**
 * Completely delete the database (drops all tables).
 */
export async function deleteOfflineDB(): Promise<void> {
  await db.delete();
  console.log('💣 Offline database deleted');
}
