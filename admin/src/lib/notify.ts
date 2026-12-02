import { auth } from './firebase';

export type NotifyEvent = 'order_placed' | 'order_status' | 'dealer_status' | 'service_booked' | 'service_status';

export interface NotifyResults {
  push: string;
  email: string;
  sms: string;
}

export async function notify(event: NotifyEvent, id: string): Promise<NotifyResults> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  const token = await user.getIdToken();

  const response = await fetch(`${import.meta.env.VITE_API_BASE ?? ''}/api/notify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ event, id }),
  });

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    throw new Error(`Notify API is not reachable (HTTP ${response.status}). It only runs on Vercel or with "vercel dev".`);
  }

  const body = (data ?? {}) as { ok?: boolean; error?: string; results?: Partial<NotifyResults> };
  if (!response.ok || !body.ok || !body.results) {
    throw new Error(body.error ? `${body.error} (HTTP ${response.status})` : `Notify API failed (HTTP ${response.status})`);
  }
  return {
    push: body.results.push ?? 'unknown',
    email: body.results.email ?? 'unknown',
    sms: body.results.sms ?? 'unknown',
  };
}
