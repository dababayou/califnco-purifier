import type { ReactNode } from 'react';
import { BellIcon, BoxIcon, UsersIcon, WrenchIcon } from './Icons';

export interface Stat {
  key: string;
  label: string;
  value: number | null;
  icon: ReactNode;
  tone: 'teal' | 'amber' | 'violet' | 'blue';
  hint: string;
  onClick: () => void;
}

export function StatCards({ stats }: { stats: Stat[] }) {
  return (
    <section className="stats" aria-label="Summary">
      {stats.map((s) => (
        <button key={s.key} className={`stat tone-${s.tone}`} onClick={s.onClick}>
          <span className="stat-icon">{s.icon}</span>
          <span className="stat-body">
            <span className="stat-value">{s.value === null ? <span className="skeleton" /> : s.value}</span>
            <span className="stat-label">{s.label}</span>
            <span className="stat-hint">{s.hint}</span>
          </span>
        </button>
      ))}
    </section>
  );
}

export const statIcons = {
  orders: <BoxIcon />,
  awaiting: <BellIcon />,
  dealers: <UsersIcon />,
  services: <WrenchIcon />,
};
