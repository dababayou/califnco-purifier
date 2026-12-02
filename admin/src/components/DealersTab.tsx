import { useMemo, useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatTime } from '../lib/format';
import { useNotifier } from '../lib/useNotifier';
import { useToast } from '../lib/toast';
import type { Dealer, DealerStatus } from '../types';
import { Badge, DEALER_TONE } from './Badge';
import { UsersIcon } from './Icons';
import { Empty, ErrorState, Loading } from './States';

const ORDER: Record<DealerStatus, number> = { pending: 0, approved: 1, rejected: 2, none: 3 };

const LABEL: Record<DealerStatus, string> = {
  none: 'Not a dealer',
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

export function DealersTab({ dealers, error }: { dealers: Dealer[] | null; error: string | null }) {
  const [busy, setBusy] = useState<Set<string>>(() => new Set());
  const toast = useToast();
  const notify = useNotifier();

  const sorted = useMemo(
    () =>
      [...(dealers ?? [])].sort((a, b) => {
        const byStatus = ORDER[a.dealerStatus] - ORDER[b.dealerStatus];
        if (byStatus !== 0) return byStatus;
        return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
      }),
    [dealers],
  );

  if (error) return <ErrorState message={error} />;
  if (dealers === null) return <Loading label="Loading dealers..." />;
  if (sorted.length === 0) {
    return (
      <div className="panel">
        <Empty icon={<UsersIcon />} title="No dealer registrations yet" hint="Dealers who register in the app will show up here for approval." />
      </div>
    );
  }

  async function setStatus(dealer: Dealer, dealerStatus: DealerStatus) {
    if (dealerStatus === 'rejected' && dealer.dealerStatus === 'approved' && !window.confirm(`Revoke approval for ${dealer.businessName || dealer.name}?`)) {
      return;
    }
    setBusy((prev) => new Set(prev).add(dealer.uid));
    try {
      await updateDoc(doc(db, 'users', dealer.uid), { dealerStatus });
      await notify('dealer_status', dealer.uid, dealer.name);
    } catch (err) {
      toast({
        kind: 'error',
        title: `Could not update ${dealer.businessName || dealer.name}`,
        detail: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      setBusy((prev) => {
        const next = new Set(prev);
        next.delete(dealer.uid);
        return next;
      });
    }
  }

  return (
    <div className="cards">
      {sorted.map((d) => {
        const working = busy.has(d.uid);
        return (
          <article key={d.uid} className={`card${d.dealerStatus === 'pending' ? ' card-attention' : ''}`}>
            <header className="card-head">
              <div>
                <h3>{d.businessName || 'Unnamed business'}</h3>
                <p className="muted small mono">GSTIN {d.gstin || 'not provided'}</p>
              </div>
              <Badge tone={DEALER_TONE[d.dealerStatus]} dot>
                {LABEL[d.dealerStatus]}
              </Badge>
            </header>
            <dl className="kv">
              <dt>Contact</dt>
              <dd>{d.name}</dd>
              <dt>Email</dt>
              <dd>{d.email ? <a href={`mailto:${d.email}`}>{d.email}</a> : <span className="muted">Not provided</span>}</dd>
              <dt>Phone</dt>
              <dd>{d.phone ? <a href={`tel:${d.phone}`}>{d.phone}</a> : <span className="muted">Not provided</span>}</dd>
              <dt>Registered</dt>
              <dd>{formatTime(d.createdAt)}</dd>
            </dl>
            <footer className="card-actions">
              {d.dealerStatus !== 'approved' && (
                <button className="btn btn-primary" disabled={working} onClick={() => void setStatus(d, 'approved')}>
                  {working ? 'Saving...' : 'Approve'}
                </button>
              )}
              {d.dealerStatus === 'pending' && (
                <button className="btn btn-danger" disabled={working} onClick={() => void setStatus(d, 'rejected')}>
                  Reject
                </button>
              )}
              {d.dealerStatus === 'approved' && (
                <button className="btn btn-danger-ghost" disabled={working} onClick={() => void setStatus(d, 'rejected')}>
                  {working ? 'Saving...' : 'Revoke approval'}
                </button>
              )}
            </footer>
          </article>
        );
      })}
    </div>
  );
}
