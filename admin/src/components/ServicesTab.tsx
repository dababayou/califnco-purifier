import { useEffect, useMemo, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { formatTime, titleCase } from '../lib/format';
import { useNotifier } from '../lib/useNotifier';
import { useToast } from '../lib/toast';
import { SERVICE_STATUSES } from '../types';
import type { ServiceRequest, ServiceStatus } from '../types';
import { Badge, SERVICE_TONE } from './Badge';
import { Chips } from './Chips';
import type { ChipOption } from './Chips';
import { PinIcon, WrenchIcon } from './Icons';
import { Empty, ErrorState, Loading } from './States';

type ServiceFilter = ServiceStatus | 'all';

function ServiceCard({ service }: { service: ServiceRequest }) {
  const [status, setStatus] = useState<ServiceStatus>(service.status);
  const [note, setNote] = useState(service.adminNote);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const notify = useNotifier();

  // Pick up changes saved elsewhere, including our own save once it syncs.
  useEffect(() => {
    setStatus(service.status);
    setNote(service.adminNote);
  }, [service.status, service.adminNote]);

  const dirty = status !== service.status || note.trim() !== service.adminNote;

  async function save() {
    setSaving(true);
    try {
      await updateDoc(doc(db, 'services', service.id), { status, adminNote: note.trim(), updatedAt: serverTimestamp() });
      await notify('service_status', service.id, service.userName);
    } catch (err) {
      toast({
        kind: 'error',
        title: 'Could not save the service request',
        detail: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className={`card${service.status === 'open' ? ' card-attention' : ''}`}>
      <header className="card-head">
        <div>
          <h3>{service.type}</h3>
          <p className="muted small">{service.productName || 'No product given'}</p>
        </div>
        <Badge tone={SERVICE_TONE[service.status]} dot>
          {titleCase(service.status)}
        </Badge>
      </header>

      <dl className="kv">
        <dt>Customer</dt>
        <dd>
          {service.userName}
          {service.userPhone && (
            <>
              {' '}
              <a href={`tel:${service.userPhone}`}>{service.userPhone}</a>
            </>
          )}
        </dd>
        <dt>Preferred</dt>
        <dd>{service.preferredDate || <span className="muted">No date</span>}</dd>
        <dt>Address</dt>
        <dd>
          <span className="addr">
            <PinIcon />
            {service.address || <span className="muted">Not provided</span>}
          </span>
        </dd>
        <dt>Notes</dt>
        <dd>{service.notes || <span className="muted">None</span>}</dd>
        <dt>Requested</dt>
        <dd>{formatTime(service.createdAt)}</dd>
      </dl>

      <div className="service-edit">
        <label className="field field-inline">
          <span>Status</span>
          <select className={`select tone-${SERVICE_TONE[status]}`} value={status} onChange={(e) => setStatus(e.target.value as ServiceStatus)}>
            {SERVICE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {titleCase(s)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Admin note (sent to the customer)</span>
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example: Technician visits between 10 and 12" maxLength={300} />
        </label>
        <button className="btn btn-primary" disabled={!dirty || saving} onClick={() => void save()}>
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </article>
  );
}

export function ServicesTab({ services, error }: { services: ServiceRequest[] | null; error: string | null }) {
  const [filter, setFilter] = useState<ServiceFilter>('all');

  const options = useMemo<ChipOption<ServiceFilter>[]>(() => {
    const list = services ?? [];
    return [
      { value: 'all', label: 'All', count: list.length },
      ...SERVICE_STATUSES.map((s) => ({ value: s, label: titleCase(s), count: list.filter((x) => x.status === s).length })),
    ];
  }, [services]);

  if (error) return <ErrorState message={error} />;
  if (services === null) return <Loading label="Loading service requests..." />;

  const visible = filter === 'all' ? services : services.filter((s) => s.status === filter);

  return (
    <div>
      <div className="toolbar">
        <Chips label="Filter by status" options={options} value={filter} onChange={setFilter} />
      </div>
      {visible.length === 0 ? (
        <div className="panel">
          <Empty
            icon={<WrenchIcon />}
            title={services.length === 0 ? 'No service requests yet' : `No ${filter} requests`}
            hint={services.length === 0 ? 'Bookings from the app will appear here instantly.' : 'Try another status filter.'}
          />
        </div>
      ) : (
        <div className="cards">
          {visible.map((s) => (
            <ServiceCard key={s.id} service={s} />
          ))}
        </div>
      )}
    </div>
  );
}
