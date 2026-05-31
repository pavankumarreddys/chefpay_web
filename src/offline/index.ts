// ============================================================
// Offline module – public API
// ============================================================

// Database instance
export { default as db } from './db';
export { ChefPayDB } from './db';

// All TypeScript interfaces (table row types)
export type {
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

// Init / teardown helpers
export { initOfflineDB, clearOfflineDB, deleteOfflineDB } from './init';

// Order creation + getUser + loginWithPin + read helpers
export {
  getUser,
  loginWithPin,
  createOrder,
  ordersService,
  orderItemsService,
  paymentsService,
} from './services';
export type { CreateOrderPayload, CreateOrderResult, OfflineLoginResult } from './services';

// Sync service (API → IndexedDB)
export {
  syncAllFromServer,
  getLastSyncTime,
  isOfflineDataAvailable,
} from './syncService';
export type { SyncAllResponse, SyncResult } from './syncService';

// Order sync (IndexedDB → API, background push every 5 min)
export {
  pushUnsyncedOrders,
  startOrderSyncInterval,
  stopOrderSyncInterval,
} from './syncOrders';
