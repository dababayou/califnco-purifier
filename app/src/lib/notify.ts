import { auth } from '../firebase';
import { config } from '../config';

export type NotifyEvent = 'order_placed' | 'service_booked';

/**
 * Asks the Vercel notify function to send push, email and SMS for a document this user created.
 * It runs server side so the EmailJS and TextBee keys never ship inside the app.
 * Failures are swallowed on purpose: a notification problem must never block an order.
 */
export async function notify(event: NotifyEvent, id: string): Promise<void> {
  try {
    const token = await auth.currentUser?.getIdToken();
    if (!token || !config.apiBaseUrl) return;
    await fetch(`${config.apiBaseUrl}/api/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ event, id }),
    });
  } catch {
    // ignore
  }
}
