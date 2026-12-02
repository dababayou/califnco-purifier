import { createHmac, timingSafeEqual } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import type { Firestore } from 'firebase-admin/firestore';
import { initFirebase } from '../server/firebase.js';

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

type Input = Record<string, unknown>;
type RazorOrder = { id: string; amount: number; currency: string };
type RazorPayment = { id: string; order_id: string; status: string; amount: number; currency: string };
type RazorRequest = <T>(endpoint: string, payload?: Input) => Promise<T>;

function readObject(value: unknown): Input {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'Expected a JSON object.');
  }
  return value as Input;
}

function readBody(body: unknown) {
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      throw new HttpError(400, 'Invalid JSON.');
    }
  }
  return readObject(body);
}

async function createOrder(db: Firestore, uid: string, body: Input, razorpay: RazorRequest) {
  const profile = (await db.collection('users').doc(uid).get()).data();
  const dealer = profile?.role === 'dealer' && profile.dealerStatus === 'approved';
  if (!profile || (profile.role !== 'customer' && !dealer)) {
    throw new HttpError(403, 'This account cannot place orders.');
  }

  const phone = body.phone;
  const { line, lat, lon } = readObject(body.address);
  if (typeof phone !== 'string' || !/^\+\d{10,14}$/.test(phone)
      || typeof line !== 'string' || line.trim().length < 10 || line.length > 500
      || typeof lat !== 'number' || !Number.isFinite(lat) || Math.abs(lat) > 90
      || typeof lon !== 'number' || !Number.isFinite(lon) || Math.abs(lon) > 180) {
    throw new HttpError(400, 'Enter a valid delivery address and phone number.');
  }
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 100) {
    throw new HttpError(400, 'Enter a valid cart.');
  }
  const quantities = new Map<string, number>();
  for (const input of body.items) {
    const { productId, qty } = readObject(input);
    if (typeof productId !== 'string' || !/^[a-z0-9-]{1,120}$/.test(productId)
        || typeof qty !== 'number' || !Number.isSafeInteger(qty) || qty < 1 || qty > 200
        || quantities.has(productId)) {
      throw new HttpError(400, 'Invalid cart line.');
    }
    quantities.set(productId, qty);
  }
  const ids = [...quantities.keys()];
  const docs = await db.getAll(
    ...ids.map((id) => db.collection('products').doc(id)),
    ...(dealer ? ids.map((id) => db.collection('wholesale').doc(id)) : []),
  );
  const items = ids.map((productId, index) => {
    const qty = quantities.get(productId)!;
    const product = docs[index].data();
    const unitPrice: unknown = dealer ? docs[ids.length + index].data()?.price : product?.mrp;
    if (!product || typeof product.name !== 'string' || typeof unitPrice !== 'number'
        || !Number.isFinite(unitPrice) || unitPrice <= 0 || qty > Number(product.stock || 0)) {
      throw new HttpError(409, 'An item is unavailable. Check the cart and try again.');
    }
    return { productId, qty, unitPrice, name: product.name, image: product.image || '' };
  });
  const total = items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
  const amount = Math.round(total * 100);
  const checkout = await razorpay<RazorOrder>('/orders', { amount, currency: 'INR' });
  if (!/^order_[A-Za-z0-9]+$/.test(checkout.id) || checkout.amount !== amount || checkout.currency !== 'INR') {
    throw new HttpError(502, 'Razorpay returned an unexpected order.');
  }
  await db.collection('paymentAttempts').doc(checkout.id).create({
    userId: uid,
    amount,
    order: {
      userId: uid, userName: profile.name, userEmail: profile.email, userPhone: phone,
      role: profile.role, bulk: dealer, items, subtotal: total, total, status: 'placed',
      address: { line: line.trim(), lat, lon },
    },
    createdAt: FieldValue.serverTimestamp(),
  });
  return { orderId: checkout.id, amount };
}

async function confirmOrder(db: Firestore, uid: string, body: Input, secret: string, razorpay: RazorRequest) {
  const { orderId, paymentId, signature } = body;
  if (typeof orderId !== 'string' || !/^order_[A-Za-z0-9]+$/.test(orderId)
      || typeof paymentId !== 'string' || !/^pay_[A-Za-z0-9]+$/.test(paymentId)
      || typeof signature !== 'string' || !/^[a-f0-9]{64}$/i.test(signature)) {
    throw new HttpError(400, 'Invalid payment confirmation.');
  }
  const attempt = (await db.collection('paymentAttempts').doc(orderId).get()).data();
  if (!attempt || attempt.userId !== uid) throw new HttpError(404, 'Payment attempt was not found.');
  const expected = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) {
    throw new HttpError(400, 'Payment signature did not match.');
  }

  const orderRef = db.collection('orders').doc(orderId);
  const previous = await orderRef.get();
  if (previous.exists && previous.get('payment.razorpayPaymentId') === paymentId) return { id: orderId };
  const payment = await razorpay<RazorPayment>(`/payments/${paymentId}`);
  if (payment.order_id !== orderId || payment.amount !== attempt.amount || payment.currency !== 'INR') {
    throw new HttpError(409, 'Payment does not match the order.');
  }
  if (payment.status !== 'captured') {
    throw new HttpError(409, 'Payment is being processed. Retry confirmation shortly.');
  }
  await db.runTransaction(async (transaction) => {
    const stored = await transaction.get(orderRef);
    if (stored.exists) {
      if (stored.get('payment.razorpayPaymentId') === paymentId) return;
      throw new HttpError(409, 'Order is associated with a different payment.');
    }
    transaction.create(orderRef, {
      ...attempt.order,
      payment: { method: 'razorpay', status: 'paid', razorpayPaymentId: paymentId },
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
  return { id: orderId };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      throw new HttpError(405, 'Use POST.');
    }
    const keyId = process.env.RAZORPAY_TEST_KEY_ID;
    const secret = process.env.RAZORPAY_TEST_KEY_SECRET;
    if (!keyId?.startsWith('rzp_test_') || !secret) {
      throw new HttpError(503, 'Razorpay test checkout is unavailable. Select cash on delivery.');
    }
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new HttpError(401, 'Sign in to continue.');
    const app = initFirebase();
    const user = await getAuth(app).verifyIdToken(token).catch(() => null);
    if (!user) throw new HttpError(401, 'Sign in again to continue.');
    const db = getFirestore(app);
    const body = readBody(req.body);
    const razorpay: RazorRequest = async <T>(endpoint: string, payload?: Input) => {
      const response = await fetch(`https://api.razorpay.com/v1${endpoint}`, {
        method: payload ? 'POST' : 'GET',
        headers: {
          Authorization: 'Basic ' + Buffer.from(`${keyId}:${secret}`).toString('base64'),
          'Content-Type': 'application/json',
        },
        body: payload ? JSON.stringify(payload) : undefined,
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        console.error('Razorpay request failed', endpoint.split('/')[1], response.status);
        throw new HttpError(502, 'Razorpay could not process this request.');
      }
      return response.json() as Promise<T>;
    };
    if (body.action === 'create') return res.json({ ...await createOrder(db, user.uid, body, razorpay), keyId });
    if (body.action === 'confirm') return res.json(await confirmOrder(db, user.uid, body, secret, razorpay));
    throw new HttpError(400, 'Unknown payment action.');
  } catch (err) {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    console.error('Checkout failed', err instanceof Error ? err.name : 'Unknown error');
    return res.status(500).json({ error: 'Checkout failed. Please try again.' });
  }
}
