import type { ReactNode } from 'react';
import type { DealerStatus, OrderStatus, ServiceStatus } from '../types';

export type Tone = 'amber' | 'blue' | 'violet' | 'green' | 'red' | 'gray' | 'teal';

export const ORDER_TONE: Record<OrderStatus, Tone> = {
  placed: 'amber',
  confirmed: 'blue',
  shipped: 'violet',
  delivered: 'green',
  cancelled: 'red',
};

export const DEALER_TONE: Record<DealerStatus, Tone> = {
  none: 'gray',
  pending: 'amber',
  approved: 'green',
  rejected: 'red',
};

export const SERVICE_TONE: Record<ServiceStatus, Tone> = {
  open: 'amber',
  scheduled: 'blue',
  completed: 'green',
  cancelled: 'gray',
};

export function Badge({ tone, children, dot = false }: { tone: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`badge tone-${tone}`}>
      {dot && <span className="badge-dot" />}
      {children}
    </span>
  );
}
