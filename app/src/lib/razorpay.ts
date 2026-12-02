import { config } from '../config';
import { auth } from '../firebase';

export interface PaymentSession {
  orderId: string;
  amount: number;
  keyId: string;
}

export interface PaymentProof {
  orderId: string;
  paymentId: string;
  signature: string;
}

async function request<T>(body: object): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error('Sign in to continue.');
  if (!config.apiBaseUrl) throw new Error('Online checkout is unavailable. You can pay on delivery.');
  const response = await fetch(`${config.apiBaseUrl}/api/razorpay`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Could not reach the payment service.');
  return data as T;
}

export function createPayment(
  items: { productId: string; qty: number }[],
  address: { line: string; lat: number; lon: number },
  phone: string,
) {
  return request<PaymentSession>({ action: 'create', items, address, phone });
}

export function confirmPayment(proof: PaymentProof) {
  return request<{ id: string }>({ action: 'confirm', ...proof });
}
