import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { NotifyResults } from './notify';

export type ToastKind = 'success' | 'info' | 'warn' | 'error';

export interface ToastInput {
  kind: ToastKind;
  title: string;
  detail?: string;
  channels?: NotifyResults;
  ms?: number;
}

interface ToastItem extends ToastInput {
  id: number;
}

type PushToast = (toast: ToastInput) => void;

const ToastContext = createContext<PushToast>(() => undefined);

export const useToast = (): PushToast => useContext(ToastContext);

function channelTone(value: string): 'ok' | 'skip' | 'bad' {
  if (value.startsWith('sent')) return 'ok';
  if (value.startsWith('failed')) return 'bad';
  return 'skip';
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const push = useCallback<PushToast>(
    (input) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-3), { ...input, id }]);
      window.setTimeout(() => dismiss(id), input.ms ?? (input.channels ? 9000 : 6000));
    },
    [dismiss],
  );

  const value = useMemo(() => push, [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" role="region" aria-live="polite" aria-label="Notifications">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>
            <div className="toast-body">
              <p className="toast-title">{t.title}</p>
              {t.detail && <p className="toast-detail">{t.detail}</p>}
              {t.channels && (
                <ul className="toast-channels">
                  {(['push', 'email', 'sms'] as const).map((ch) => (
                    <li key={ch} className={`ch ch-${channelTone(t.channels![ch])}`}>
                      <span className="ch-name">{ch === 'sms' ? 'SMS' : ch === 'push' ? 'Push' : 'Email'}</span>
                      <span className="ch-value">{t.channels![ch]}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <button className="toast-close" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              &times;
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
