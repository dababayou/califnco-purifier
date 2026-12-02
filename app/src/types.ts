export type Role = 'customer' | 'dealer' | 'admin';
export type DealerStatus = 'none' | 'pending' | 'approved' | 'rejected';
export type OrderStatus = 'placed' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
export type ServiceStatus = 'open' | 'scheduled' | 'completed' | 'cancelled';
export type ServiceType = 'Installation' | 'Repair' | 'Filter change' | 'Annual maintenance';

export const CATEGORIES = ['Water Purifiers', 'Dispensers', 'Pumps', 'Filters', 'Spares'] as const;
export const SERVICE_TYPES: ServiceType[] = ['Installation', 'Repair', 'Filter change', 'Annual maintenance'];

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  dealerStatus: DealerStatus;
  businessName?: string;
  gstin?: string;
  fcmToken?: string;
  referralCode: string;
  referredBy?: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  description: string;
  mrp: number;
  image: string;
  stock: number;
  sortIndex: number;
}

/** A product as the current user sees it: price is retail for customers, wholesale for approved dealers. */
export interface CatalogItem extends Product {
  price: number;
  wholesale: boolean;
}

export interface CartLine {
  productId: string;
  name: string;
  image: string;
  qty: number;
  unitPrice: number;
}

interface TimestampLike {
  toDate(): Date;
}

export interface OrderDoc {
  id: string;
  userId: string;
  userName: string;
  role: Role;
  bulk: boolean;
  items: CartLine[];
  subtotal: number;
  total: number;
  status: OrderStatus;
  payment: { method: 'razorpay' | 'cod'; status: 'paid' | 'pending'; razorpayPaymentId?: string };
  address: { line: string; lat: number; lon: number };
  createdAt?: TimestampLike | null;
}

export interface ServiceDoc {
  id: string;
  userId: string;
  type: ServiceType;
  productName: string;
  preferredDate: string;
  address: string;
  notes: string;
  status: ServiceStatus;
  adminNote?: string;
  createdAt?: TimestampLike | null;
}
