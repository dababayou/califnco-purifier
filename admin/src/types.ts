import type { DocumentData } from 'firebase/firestore';

export type OrderStatus = 'placed' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';
export const ORDER_STATUSES: OrderStatus[] = ['placed', 'confirmed', 'shipped', 'delivered', 'cancelled'];

export type DealerStatus = 'none' | 'pending' | 'approved' | 'rejected';

export type ServiceStatus = 'open' | 'scheduled' | 'completed' | 'cancelled';
export const SERVICE_STATUSES: ServiceStatus[] = ['open', 'scheduled', 'completed', 'cancelled'];

export interface OrderItem {
  productId: string;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  role: 'customer' | 'dealer';
  bulk: boolean;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  payment: { method: string; status: string; razorpayPaymentId: string };
  address: { line: string; lat: number | null; lon: number | null };
  createdAt: Date | null;
}

export interface Dealer {
  uid: string;
  name: string;
  email: string;
  phone: string;
  businessName: string;
  gstin: string;
  dealerStatus: DealerStatus;
  createdAt: Date | null;
}

export interface ServiceRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  type: string;
  productName: string;
  preferredDate: string;
  address: string;
  notes: string;
  status: ServiceStatus;
  adminNote: string;
  createdAt: Date | null;
}

// ---------- defensive converters (documents are written by the Android app) ----------

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

function toDate(v: unknown): Date | null {
  if (v && typeof v === 'object' && 'toDate' in v && typeof (v as { toDate: unknown }).toDate === 'function') {
    return (v as { toDate: () => Date }).toDate();
  }
  return null;
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback;
}

export function toOrder(id: string, d: DocumentData): Order {
  const items: unknown[] = Array.isArray(d.items) ? d.items : [];
  const payment = (d.payment ?? {}) as DocumentData;
  const address = (d.address ?? {}) as DocumentData;
  return {
    id,
    userId: str(d.userId),
    userName: str(d.userName) || 'Unknown customer',
    userEmail: str(d.userEmail),
    userPhone: str(d.userPhone),
    role: d.role === 'dealer' ? 'dealer' : 'customer',
    bulk: d.bulk === true,
    items: items.map((raw) => {
      const it = (raw ?? {}) as DocumentData;
      return { productId: str(it.productId), name: str(it.name) || 'Item', qty: num(it.qty), unitPrice: num(it.unitPrice) };
    }),
    total: num(d.total),
    status: oneOf(d.status, ORDER_STATUSES, 'placed'),
    payment: {
      method: str(payment.method),
      status: str(payment.status),
      razorpayPaymentId: str(payment.razorpayPaymentId),
    },
    address: { line: str(address.line), lat: numOrNull(address.lat), lon: numOrNull(address.lon) },
    createdAt: toDate(d.createdAt),
  };
}

export function toDealer(id: string, d: DocumentData): Dealer {
  return {
    uid: id,
    name: str(d.name) || 'Unnamed',
    email: str(d.email),
    phone: str(d.phone),
    businessName: str(d.businessName),
    gstin: str(d.gstin),
    dealerStatus: oneOf(d.dealerStatus, ['none', 'pending', 'approved', 'rejected'] as const, 'none'),
    createdAt: toDate(d.createdAt),
  };
}

export function toService(id: string, d: DocumentData): ServiceRequest {
  return {
    id,
    userId: str(d.userId),
    userName: str(d.userName) || 'Unknown customer',
    userEmail: str(d.userEmail),
    userPhone: str(d.userPhone),
    type: str(d.type) || 'Service',
    productName: str(d.productName),
    preferredDate: str(d.preferredDate),
    address: str(d.address),
    notes: str(d.notes),
    status: oneOf(d.status, SERVICE_STATUSES, 'open'),
    adminNote: str(d.adminNote),
    createdAt: toDate(d.createdAt),
  };
}
