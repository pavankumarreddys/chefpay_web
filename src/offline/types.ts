// ============================================================
// Offline Database Types - Mirrors MySQL backend schema
// ============================================================

/** users table */
export interface User {
  id?: number;
  mobile: string;
  role: 'Admin' | 'CanteenManager' | 'User' | 'CanteenStaff';
  firstName: string;
  lastName: string | null;
  fullName: string; // computed: TRIM(firstName + ' ' + lastName)
  status: 0 | 1; // 1 = Active, 0 = Inactive
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
  isDeleted: 0 | 1;
}

/** master_roles table */
export interface MasterRole {
  id?: number;
  role_name: string;
  is_deleted: 0 | 1;
  created_at: string;
}

/** user_pins table */
export interface UserPin {
  id?: number;
  userId: number;
  pin: string;
  isActive: boolean | 0 | 1;
  createdAt: string;
  updatedAt: string;
  updatedBy: number | null;
}

/** user_roles table */
export interface UserRole {
  id?: number;
  user_id: number;
  role_id: number;
  assigned_by: string | null;
  assigned_date: string;
  status: 'Active' | 'Inactive';
}

/** canteens table */
export interface Canteen {
  id?: number;
  name: string;
  userId: number;
  status: boolean | 0 | 1; // backend sends tinyint 0/1
  createdAt: string;
  updatedAt: string;
}

/** canteen_users table */
export interface CanteenUser {
  id?: number;
  canteenId: number;
  userId: number;
  createdAt: string;
  isDeleted: 0 | 1;
}

/** categories table */
export interface Category {
  id?: number;
  canteenId: number;
  name: string;
  description: string | null;
  status: boolean | 0 | 1; // backend sends tinyint 0/1
  createdAt: string;
  updatedAt: string;
}

/** items table */
export interface Item {
  id?: number;
  name: string;
  description: string | null;
  price: number;
  staffPrice: number;
  categoryId: number;
  foodType: 'veg' | 'non-veg';
  image: string | null;
  canteenId: number;
  status: boolean | 0 | 1; // backend sends tinyint 0/1
  createdAt: string;
  updatedAt: string;
}

/** orders table */
export interface Order {
  id?: number;
  orderUuid: string; // UUID v4, unique per order
  userId: number;
  mobileNumber: string;
  canteenId: number;
  totalAmount: number;
  orderNo: string;
  orderTimestamp: number; // epoch ms, UTC
  orderStatus: 'pending' | 'success' | 'failed' | 'completed' | 'cancelByAdmin';
  isSync: 0 | 1; // 0 = not synced, 1 = synced to server
  createdAt: string;
  updatedAt: string;
  createdBy: number | null;
}

/** order_items table */
export interface OrderItem {
  id?: number;
  orderId: number;
  itemId: number;
  quantity: number;
  price: number;
}

/** payments table */
export interface Payment {
  id?: number;
  orderId: number;
  cashfree_order_id: string | null;
  payment_status: 'pending' | 'success' | 'failed' | 'completed' | 'cancelByAdmin';
  payment_method: 'cash' | 'upi' | 'coupon_cash_upi' | 'coupon_upi' | 'coupon_cash' | 'coupon_only';
  amount: number;
  coupon_type: 'coupon_60' | 'coupon_100' | null;
  coupon_amount: number;
  created_at: string;
  updated_at: string;
}

/** favourites table */
export interface Favourite {
  id?: number;
  userId: number;
  canteenId: number;
  itemId: number;
  isActive: 0 | 1;
  created_at: string;
  updated_at: string;
}
