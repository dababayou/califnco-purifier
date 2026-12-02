import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import type { App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

// Self-contained on purpose: no relative imports, so Vercel bundles it as is.

type NotifyEvent = 'order_placed' | 'order_status' | 'dealer_status' | 'service_booked' | 'service_status';

const EVENTS: NotifyEvent[] = ['order_placed', 'order_status', 'dealer_status', 'service_booked', 'service_status'];
// Events a customer may trigger for their own documents.
const SELF_EVENTS: NotifyEvent[] = ['order_placed', 'service_booked'];

type Doc = Record<string, unknown>;

interface Message {
  title: string;
  body: string;
}

interface Recipient {
  name: string;
  email: string;
  phone: string;
  fcmToken: string;
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ---------- helpers ----------

function str(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function num(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function errText(err: unknown): string {
  const text = err instanceof Error ? err.message : String(err);
  return text.replace(/\s+/g, ' ').slice(0, 200);
}

// Indian digit grouping, for example Rs. 1,23,456
function rupees(amount: number): string {
  return 'Rs. ' + amount.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

function shortId(id: string): string {
  return '#' + id.slice(-6).toUpperCase();
}

function initFirebase(): App {
  if (getApps().length > 0) return getApp();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set');
  const account = JSON.parse(raw) as Record<string, unknown>;
  if (typeof account.private_key === 'string') {
    // Env var UIs often store the key with a literal backslash-n.
    account.private_key = account.private_key.replace(/\\n/g, '\n');
  }
  return initializeApp({ credential: cert(account as Parameters<typeof cert>[0]) });
}

function readBody(req: VercelRequest): Record<string, unknown> {
  let body: unknown = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      throw new HttpError(400, 'Body must be valid JSON');
    }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Body must be a JSON object');
  }
  return body as Record<string, unknown>;
}

// ---------- message building ----------

const ORDER_STATUS_TEXT: Record<string, string> = {
  placed: 'We have received your order.',
  confirmed: 'Your order is confirmed and is being prepared.',
  shipped: 'Your order has been shipped and is on its way.',
  delivered: 'Your order has been delivered. Thank you for choosing Califnco.',
  cancelled: 'Your order has been cancelled. Contact us if you have questions.',
};

const SERVICE_STATUS_TEXT: Record<string, string> = {
  open: 'We have received your request.',
  scheduled: 'Your visit is scheduled. Our technician will contact you.',
  completed: 'Your service is completed. Thank you for choosing Califnco.',
  cancelled: 'Your service request has been cancelled.',
};

function itemCount(order: Doc): number {
  const items = Array.isArray(order.items) ? (order.items as Doc[]) : [];
  return items.reduce((sum, item) => sum + (num(item.qty) || 1), 0);
}

function buildMessage(event: NotifyEvent, id: string, doc: Doc, recipient: Recipient): Message {
  const name = recipient.name || 'there';

  if (event === 'order_placed') {
    const count = itemCount(doc);
    return {
      title: `Order ${shortId(id)} placed`,
      body:
        `Hi ${name}, thanks for your order. ${count} item${count === 1 ? '' : 's'}, total ${rupees(num(doc.total))}. ` +
        'We will confirm it shortly.',
    };
  }

  if (event === 'order_status') {
    const status = str(doc.status) || 'updated';
    const wording = ORDER_STATUS_TEXT[status] ?? 'Your order status has changed.';
    return {
      title: `Order ${shortId(id)} status: ${status}`,
      body: `Hi ${name}, ${wording} Order total: ${rupees(num(doc.total))}.`,
    };
  }

  if (event === 'dealer_status') {
    const status = str(doc.dealerStatus);
    const business = str(doc.businessName);
    const forBusiness = business ? ` for ${business}` : '';
    if (status === 'approved') {
      return {
        title: 'Dealer account approved',
        body: `Hi ${name}, your dealer account${forBusiness} is approved. You can now see wholesale prices and place bulk orders.`,
      };
    }
    if (status === 'rejected') {
      return {
        title: 'Dealer account not approved',
        body: `Hi ${name}, we could not approve your dealer account${forBusiness} at this time. Please contact us for details.`,
      };
    }
    return {
      title: `Dealer account status: ${status || 'updated'}`,
      body: `Hi ${name}, your dealer account status is now ${status || 'updated'}.`,
    };
  }

  const type = str(doc.type) || 'Service';
  const product = str(doc.productName);
  const forProduct = product ? ` for ${product}` : '';

  if (event === 'service_booked') {
    const date = str(doc.preferredDate);
    return {
      title: `${type} request received`,
      body: `Hi ${name}, we received your ${type.toLowerCase()} request${forProduct}${date ? ` for ${date}` : ''}. We will get back to you soon.`,
    };
  }

  // service_status
  const status = str(doc.status) || 'updated';
  const wording = SERVICE_STATUS_TEXT[status] ?? 'Your service request status has changed.';
  const note = str(doc.adminNote);
  return {
    title: `${type} request status: ${status}`,
    body: `Hi ${name}, ${wording}${forProduct ? ` (${type}${forProduct})` : ''}${note ? ` Note from our team: ${note}` : ''}`,
  };
}

// ---------- channels ----------

async function sendPush(recipient: Recipient, msg: Message, event: NotifyEvent, id: string): Promise<string> {
  if (!recipient.fcmToken) return 'skipped: user has no fcmToken';
  try {
    await getMessaging(getApp()).send({
      token: recipient.fcmToken,
      notification: { title: msg.title, body: msg.body },
      data: { event, id },
      android: { priority: 'high', notification: { channelId: 'default' } },
    });
    return 'sent';
  } catch (err) {
    return `failed: ${errText(err)}`;
  }
}

async function sendEmail(recipient: Recipient, msg: Message): Promise<string> {
  const { EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY, EMAILJS_PRIVATE_KEY } = process.env;
  if (!EMAILJS_SERVICE_ID || !EMAILJS_TEMPLATE_ID || !EMAILJS_PUBLIC_KEY || !EMAILJS_PRIVATE_KEY) {
    return 'skipped: EmailJS env vars missing';
  }
  if (!recipient.email) return 'skipped: user has no email';
  try {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: EMAILJS_SERVICE_ID,
        template_id: EMAILJS_TEMPLATE_ID,
        user_id: EMAILJS_PUBLIC_KEY,
        accessToken: EMAILJS_PRIVATE_KEY,
        template_params: {
          to_email: recipient.email,
          to_name: recipient.name || 'Customer',
          subject: msg.title,
          message: msg.body,
        },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      return `failed: EmailJS ${response.status} ${text}`.trim().slice(0, 220);
    }
    return 'sent';
  } catch (err) {
    return `failed: ${errText(err)}`;
  }
}

async function sendSms(recipient: Recipient, msg: Message): Promise<string> {
  const { TEXTBEE_API_KEY, TEXTBEE_DEVICE_ID } = process.env;
  if (!TEXTBEE_API_KEY || !TEXTBEE_DEVICE_ID) return 'skipped: TextBee env vars missing';
  if (!recipient.phone) return 'skipped: user has no phone';
  try {
    const url = `https://api.textbee.dev/api/v1/gateway/devices/${encodeURIComponent(TEXTBEE_DEVICE_ID)}/send-sms`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': TEXTBEE_API_KEY },
      body: JSON.stringify({ recipients: [recipient.phone], message: `Califnco: ${msg.title}. ${msg.body}` }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      const text = await response.text().catch(() => '');
      return `failed: TextBee ${response.status} ${text}`.trim().slice(0, 220);
    }
    return 'sent';
  } catch (err) {
    return `failed: ${errText(err)}`;
  }
}

function settled(result: PromiseSettledResult<string>): string {
  return result.status === 'fulfilled' ? result.value : `failed: ${errText(result.reason)}`;
}

// ---------- handler ----------

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Max-Age', '86400');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  try {
    // Body shape first, so a bad body is a 400 even before auth work.
    const body = readBody(req);
    const event = body.event as NotifyEvent;
    const id = str(body.id);
    if (!EVENTS.includes(event)) throw new HttpError(400, 'Unknown event');
    if (!id || id.includes('/')) throw new HttpError(400, 'Missing or invalid id');

    // Auth
    const header = req.headers.authorization ?? '';
    const match = /^Bearer\s+(.+)$/i.exec(header);
    if (!match) throw new HttpError(401, 'Missing bearer token');

    const app = initFirebase();
    let callerUid: string;
    try {
      callerUid = (await getAuth(app).verifyIdToken(match[1])).uid;
    } catch {
      throw new HttpError(401, 'Invalid or expired token');
    }

    const db = getFirestore(app);
    const callerSnap = await db.collection('users').doc(callerUid).get();
    const isAdmin = callerSnap.exists && callerSnap.get('role') === 'admin';
    if (!isAdmin && !SELF_EVENTS.includes(event)) throw new HttpError(403, 'Not allowed');

    // Load the target document
    const collection = event === 'order_placed' || event === 'order_status' ? 'orders' : event === 'dealer_status' ? 'users' : 'services';
    const docSnap = await db.collection(collection).doc(id).get();
    if (!docSnap.exists) throw new HttpError(404, 'Document not found');
    const doc = (docSnap.data() ?? {}) as Doc;

    // Resolve the recipient
    const recipientUid = event === 'dealer_status' ? id : str(doc.userId);
    if (!isAdmin && recipientUid !== callerUid) throw new HttpError(403, 'Not allowed');

    let profile: Doc = {};
    if (event === 'dealer_status') {
      profile = doc;
    } else if (recipientUid) {
      const userSnap = await db.collection('users').doc(recipientUid).get();
      if (userSnap.exists) profile = (userSnap.data() ?? {}) as Doc;
    }
    // Orders and services carry a copy of contact details, used when the profile lacks them.
    const recipient: Recipient = {
      name: str(profile.name) || str(doc.userName),
      email: str(profile.email) || str(doc.userEmail),
      phone: str(profile.phone) || str(doc.userPhone),
      fcmToken: str(profile.fcmToken),
    };

    const msg = buildMessage(event, id, doc, recipient);

    const [push, email, sms] = await Promise.allSettled([
      sendPush(recipient, msg, event, id),
      sendEmail(recipient, msg),
      sendSms(recipient, msg),
    ]);

    res.status(200).json({ ok: true, results: { push: settled(push), email: settled(email), sms: settled(sms) } });
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.status).json({ ok: false, error: err.message });
      return;
    }
    console.error('notify failed', err);
    res.status(500).json({ ok: false, error: 'Internal error: ' + errText(err) });
  }
}
