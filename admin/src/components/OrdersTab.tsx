import { Fragment, useEffect, useMemo, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatTime, pluralize, relativeTime, rupees, shortId, titleCase } from '../lib/format';
import { useNotifier } from '../lib/useNotifier';
import { useToast } from '../lib/toast';
import { ORDER_STATUSES } from '../types';
import type { Order, OrderStatus } from '../types';
import { Badge, ORDER_TONE } from './Badge';
import { Chips } from './Chips';
import type { ChipOption } from './Chips';
import { ChevronIcon, PinIcon } from './Icons';
import { Empty, ErrorState, Loading } from './States';

export type OrderFilter = OrderStatus | 'all';

interface Props {
  orders: Order[] | null;
  error: string | null;
  fresh: Set<string>;
  filter: OrderFilter;
  onFilter: (f: OrderFilter) => void;
}

function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

function paymentTone(status: string) {
  return status === 'paid' ? 'green' : 'amber';
}

export function OrdersTab({ orders, error, fresh, filter, onFilter }: Props) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState<Set<string>>(() => new Set());
  const now = useNow(30000);
  const toast = useToast();
  const notify = useNotifier();

  const options = useMemo<ChipOption<OrderFilter>[]>(() => {
    const list = orders ?? [];
    return [
      { value: 'all', label: 'All', count: list.length },
      ...ORDER_STATUSES.map((s) => ({ value: s, label: titleCase(s), count: list.filter((o) => o.status === s).length })),
    ];
  }, [orders]);

  if (error) return <ErrorState message={error} />;
  if (orders === null) return <Loading label="Loading orders..." />;

  const visible = filter === 'all' ? orders : orders.filter((o) => o.status === filter);

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function changeStatus(order: Order, status: OrderStatus) {
    if (status === order.status) return;
    setBusy((prev) => new Set(prev).add(order.id));
    try {
      await updateDoc(doc(db, 'orders', order.id), { status, updatedAt: serverTimestamp() });
    } catch (err) {
      toast({
        kind: 'error',
        title: `Could not update order ${shortId(order.id)}`,
        detail: err instanceof Error ? err.message : 'Unknown error',
      });
      setBusy((prev) => {
        const next = new Set(prev);
        next.delete(order.id);
        return next;
      });
      return;
    }
    await notify('order_status', order.id, order.userName);
    setBusy((prev) => {
      const next = new Set(prev);
      next.delete(order.id);
      return next;
    });
  }

  return (
    <div>
      <div className="toolbar">
        <Chips label="Filter by status" options={options} value={filter} onChange={onFilter} />
      </div>

      {visible.length === 0 ? (
        <div className="panel">
          <Empty
            title={orders.length === 0 ? 'No orders yet' : `No ${filter} orders`}
            hint={orders.length === 0 ? 'New orders from the app will appear here instantly.' : 'Try another status filter.'}
          />
        </div>
      ) : (
        <div className="panel panel-flush">
          <table className="table orders-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Items</th>
                <th className="num">Total</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Placed</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((o) => {
                const open = expanded.has(o.id);
                const count = o.items.reduce((sum, it) => sum + it.qty, 0);
                const mapUrl =
                  o.address.lat !== null && o.address.lon !== null
                    ? `https://www.openstreetmap.org/?mlat=${o.address.lat}&mlon=${o.address.lon}#map=17/${o.address.lat}/${o.address.lon}`
                    : null;
                return (
                  <Fragment key={o.id}>
                    <tr className={`order-row${fresh.has(o.id) ? ' is-new' : ''}${open ? ' is-open' : ''}`} onClick={() => toggle(o.id)}>
                      <td className="c-id">
                        <button
                          type="button"
                          className="expander"
                          aria-expanded={open}
                          aria-label={`${open ? 'Collapse' : 'Expand'} order ${shortId(o.id)}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggle(o.id);
                          }}
                        >
                          <ChevronIcon />
                        </button>
                        <span className="mono strong">{shortId(o.id)}</span>
                      </td>
                      <td className="c-cust">
                        <span className="strong">{o.userName}</span>
                        {(o.role === 'dealer' || o.bulk) && <Badge tone="teal">Dealer / Bulk</Badge>}
                      </td>
                      <td className="c-items">{pluralize(count, 'item')}</td>
                      <td className="c-total num strong">{rupees(o.total)}</td>
                      <td className="c-pay">
                        <span className="pay-method">{o.payment.method === 'cod' ? 'COD' : titleCase(o.payment.method) || 'n/a'}</span>
                        {o.payment.status && <Badge tone={paymentTone(o.payment.status)}>{o.payment.status}</Badge>}
                      </td>
                      <td className="c-status" onClick={(e) => e.stopPropagation()}>
                        <select
                          className={`select tone-${ORDER_TONE[o.status]}`}
                          value={o.status}
                          disabled={busy.has(o.id)}
                          aria-label={`Status of order ${shortId(o.id)}`}
                          onChange={(e) => void changeStatus(o, e.target.value as OrderStatus)}
                        >
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {titleCase(s)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="c-time">
                        <span>{formatTime(o.createdAt)}</span>
                        <span className="muted small">{relativeTime(o.createdAt, now)}</span>
                      </td>
                    </tr>
                    {open && (
                      <tr className="detail-row">
                        <td colSpan={7}>
                          <div className="detail">
                            <div className="detail-items">
                              <h4>Items</h4>
                              <ul>
                                {o.items.map((it, i) => (
                                  <li key={`${it.productId}-${i}`}>
                                    <span className="item-name">{it.name}</span>
                                    <span className="muted">
                                      {it.qty} x {rupees(it.unitPrice)}
                                    </span>
                                    <span className="strong num">{rupees(it.qty * it.unitPrice)}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <div className="detail-contact">
                              <h4>Contact</h4>
                              <dl>
                                <dt>Phone</dt>
                                <dd>{o.userPhone ? <a href={`tel:${o.userPhone}`}>{o.userPhone}</a> : <span className="muted">Not provided</span>}</dd>
                                <dt>Email</dt>
                                <dd>{o.userEmail ? <a href={`mailto:${o.userEmail}`}>{o.userEmail}</a> : <span className="muted">Not provided</span>}</dd>
                                <dt>Address</dt>
                                <dd>
                                  {o.address.line || <span className="muted">Not provided</span>}
                                  {mapUrl && (
                                    <a className="maplink" href={mapUrl} target="_blank" rel="noopener noreferrer">
                                      <PinIcon /> View on OpenStreetMap
                                    </a>
                                  )}
                                </dd>
                                {o.payment.razorpayPaymentId && (
                                  <>
                                    <dt>Payment ID</dt>
                                    <dd className="mono">{o.payment.razorpayPaymentId}</dd>
                                  </>
                                )}
                              </dl>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
