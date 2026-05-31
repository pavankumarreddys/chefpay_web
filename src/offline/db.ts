// ============================================================
// Offline Database – Dexie (IndexedDB) Schema
// Mirrors the MySQL backend tables for offline-first support
// ============================================================
import Dexie, { type Table } from 'dexie';
import type {
  User,
  MasterRole,
  UserPin,
  UserRole,
  Canteen,
  CanteenUser,
  Category,
  Item,
  Order,
  OrderItem,
  Payment,
  Favourite,
} from './types';

export class ChefPayDB extends Dexie {
  // --------------- Table declarations ---------------
  users!: Table<User, number>;
  master_roles!: Table<MasterRole, number>;
  user_pins!: Table<UserPin, number>;
  user_roles!: Table<UserRole, number>;
  canteens!: Table<Canteen, number>;
  canteen_users!: Table<CanteenUser, number>;
  categories!: Table<Category, number>;
  items!: Table<Item, number>;
  orders!: Table<Order, number>;
  order_items!: Table<OrderItem, number>;
  payments!: Table<Payment, number>;
  favourites!: Table<Favourite, number>;

  constructor() {
    super('ChefPayOfflineDB');

    // --------------------------------------------------
    // Version 1 – initial schema
    // Dexie index syntax:
    //   ++id        = auto-increment primary key
    //   &field      = unique index
    //   field       = non-unique index
    //   [a+b]       = compound index
    // --------------------------------------------------
    this.version(1).stores({
      // ═══════════════════════════════════════════════════
      // SYNCED TABLES — id comes from server, NO auto-increment
      // Data is fetched via /offline/sync/all and stored as-is
      // ═══════════════════════════════════════════════════
      users: 'id, &mobile, fullName, role, status',
      master_roles: 'id, &role_name, is_deleted',
      user_pins: 'id, userId, updatedBy',
      user_roles: 'id, user_id, role_id, status',
      canteens: 'id, &name, userId, status',
      canteen_users: 'id, canteenId, userId, [canteenId+userId], isDeleted',
      categories: 'id, canteenId, name, status',
      items: 'id, name, categoryId, canteenId, foodType, status, [name+canteenId+categoryId]',
      favourites: 'id, userId, canteenId, itemId, isActive',

      // ═══════════════════════════════════════════════════
      // OFFLINE-CREATED TABLES — auto-increment, created on device
      // ═══════════════════════════════════════════════════
  orders: '++id, orderUuid, userId, canteenId, orderNo, orderStatus, createdBy',
      order_items: '++id, orderId, itemId, quantity, price',
      payments: '++id, orderId, cashfree_order_id, payment_status, payment_method',
    });

    // --------------------------------------------------
    // Version 2 – add isSync + mobileNumber to orders for background sync
    // --------------------------------------------------
    this.version(2).stores({
  orders: '++id, orderUuid, userId, mobileNumber, canteenId, orderNo, orderStatus, isSync, createdBy',
    });

    // --------------------------------------------------
    // Version 3 – add orderTimestamp to orders
    // --------------------------------------------------
    this.version(3).stores({
  orders: '++id, orderUuid, userId, mobileNumber, canteenId, orderNo, orderTimestamp, orderStatus, isSync, createdBy',
    });
  }
}

// ─── Singleton instance ─────────────────────────────────────
const db = new ChefPayDB();

// Handle "UpgradeError: Not yet support for changing primary key"
// by deleting the DB and reopening it fresh.
db.open().catch(async (err) => {
  if (err.name === 'UpgradeError' || err.name === 'DatabaseClosedError') {
    console.warn('⚠️ IndexedDB schema conflict detected. Deleting and recreating database…');
    await db.delete();
    await db.open();
  }
});

export default db;
