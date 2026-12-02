import { useEffect, useRef, useState } from 'react';
import { onSnapshot } from 'firebase/firestore';
import type { DocumentData, Query } from 'firebase/firestore';

export interface LiveSource<T> {
  build: () => Query;
  map: (id: string, data: DocumentData) => T;
}

export interface LiveState<T> {
  items: T[] | null; // null until the first snapshot
  error: string | null;
  fresh: Set<string>; // ids added after the first snapshot, cleared after a few seconds
}

const FRESH_MS = 4500;

// Realtime listener. Documents added after the first snapshot are reported through onAdded and kept in `fresh` briefly.
export function useLive<T>(source: LiveSource<T>, onAdded?: (items: T[]) => void): LiveState<T> {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());
  const onAddedRef = useRef(onAdded);
  onAddedRef.current = onAdded;

  useEffect(() => {
    let first = true;
    const timers: number[] = [];
    const unsubscribe = onSnapshot(
      source.build(),
      (snap) => {
        setItems(snap.docs.map((d) => source.map(d.id, d.data())));
        setError(null);
        if (first) {
          first = false;
          return;
        }
        const added = snap.docChanges().filter((c) => c.type === 'added');
        if (added.length === 0) return;
        const ids = added.map((c) => c.doc.id);
        setFresh((prev) => new Set([...prev, ...ids]));
        timers.push(
          window.setTimeout(() => {
            setFresh((prev) => {
              const next = new Set(prev);
              ids.forEach((id) => next.delete(id));
              return next;
            });
          }, FRESH_MS),
        );
        onAddedRef.current?.(added.map((c) => source.map(c.doc.id, c.doc.data())));
      },
      (err) => setError(err.message),
    );
    return () => {
      unsubscribe();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [source]);

  return { items, error, fresh };
}
