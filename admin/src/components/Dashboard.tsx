import { useCallback, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { dealersSource, ordersSource, servicesSource } from '../lib/sources';
import { useLive } from '../lib/useLive';
import { useToast } from '../lib/toast';
import { rupees, shortId } from '../lib/format';
import type { Order } from '../types';
import { Header } from './Header';
import { StatCards, statIcons } from './Stats';
import type { Stat } from './Stats';
import { OrdersTab } from './OrdersTab';
import type { OrderFilter } from './OrdersTab';
import { DealersTab } from './DealersTab';
import { ServicesTab } from './ServicesTab';

type Tab = 'orders' | 'dealers' | 'services';

export function Dashboard({ user }: { user: User }) {
  const [tab, setTab] = useState<Tab>('orders');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const toast = useToast();

  const onNewOrders = useCallback(
    (added: Order[]) => {
      added.forEach((o) => toast({ kind: 'info', title: `New order ${shortId(o.id)}`, detail: `${o.userName}, ${rupees(o.total)}`, ms: 5000 }));
    },
    [toast],
  );

  const orders = useLive(ordersSource, onNewOrders);
  const dealers = useLive(dealersSource);
  const services = useLive(servicesSource);

  const counts = useMemo(
    () => ({
      orders: orders.items?.length ?? null,
      placed: orders.items ? orders.items.filter((o) => o.status === 'placed').length : null,
      pendingDealers: dealers.items ? dealers.items.filter((d) => d.dealerStatus === 'pending').length : null,
      openServices: services.items ? services.items.filter((s) => s.status === 'open').length : null,
    }),
    [orders.items, dealers.items, services.items],
  );

  const stats: Stat[] = [
    {
      key: 'orders',
      label: 'Total orders',
      value: counts.orders,
      icon: statIcons.orders,
      tone: 'teal',
      hint: 'All time',
      onClick: () => {
        setOrderFilter('all');
        setTab('orders');
      },
    },
    {
      key: 'awaiting',
      label: 'Awaiting action',
      value: counts.placed,
      icon: statIcons.awaiting,
      tone: 'amber',
      hint: 'Orders in placed status',
      onClick: () => {
        setOrderFilter('placed');
        setTab('orders');
      },
    },
    {
      key: 'dealers',
      label: 'Dealers pending',
      value: counts.pendingDealers,
      icon: statIcons.dealers,
      tone: 'violet',
      hint: 'Waiting for approval',
      onClick: () => setTab('dealers'),
    },
    {
      key: 'services',
      label: 'Open service requests',
      value: counts.openServices,
      icon: statIcons.services,
      tone: 'blue',
      hint: 'Not yet scheduled',
      onClick: () => setTab('services'),
    },
  ];

  const tabs: { id: Tab; label: string; badge: number | null }[] = [
    { id: 'orders', label: 'Orders', badge: counts.placed },
    { id: 'dealers', label: 'Dealers', badge: counts.pendingDealers },
    { id: 'services', label: 'Service desk', badge: counts.openServices },
  ];

  return (
    <>
      <Header email={user.email ?? 'admin'} />
      <main className="container">
        <StatCards stats={stats} />

        <div className="tabs" role="tablist">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tab${tab === t.id ? ' is-active' : ''}`} onClick={() => setTab(t.id)}>
              {t.label}
              {t.badge !== null && t.badge > 0 && <span className="tab-badge">{t.badge}</span>}
            </button>
          ))}
        </div>

        <section role="tabpanel">
          {tab === 'orders' && (
            <OrdersTab orders={orders.items} error={orders.error} fresh={orders.fresh} filter={orderFilter} onFilter={setOrderFilter} />
          )}
          {tab === 'dealers' && <DealersTab dealers={dealers.items} error={dealers.error} />}
          {tab === 'services' && <ServicesTab services={services.items} error={services.error} />}
        </section>
      </main>
    </>
  );
}
