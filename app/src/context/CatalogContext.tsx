import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import { CatalogItem, Product } from '../types';
import { useAuth } from './AuthContext';

interface CatalogValue {
  items: CatalogItem[];
  loading: boolean;
  isDealer: boolean;
  byId: (id: string) => CatalogItem | undefined;
}

const CatalogContext = createContext<CatalogValue | null>(null);

/**
 * Products come from the public catalog. Wholesale prices live in a separate collection that
 * Firestore rules only expose to approved dealers, so a customer can never read them.
 */
export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  const uid = profile?.uid;
  const isDealer = profile?.role === 'dealer' && profile.dealerStatus === 'approved';

  const [products, setProducts] = useState<Product[]>([]);
  const [productsReady, setProductsReady] = useState(false);
  const [wholesale, setWholesale] = useState<Record<string, number>>({});
  const [wholesaleReady, setWholesaleReady] = useState(false);

  useEffect(() => {
    if (!uid) {
      setProducts([]);
      setProductsReady(false);
      return;
    }
    return onSnapshot(
      collection(db, 'products'),
      (snap) => {
        setProducts(snap.docs.map((d) => ({ ...(d.data() as Omit<Product, 'id'>), id: d.id })));
        setProductsReady(true);
      },
      () => setProductsReady(true),
    );
  }, [uid]);

  useEffect(() => {
    if (!isDealer) {
      setWholesale({});
      setWholesaleReady(false);
      return;
    }
    return onSnapshot(
      collection(db, 'wholesale'),
      (snap) => {
        const next: Record<string, number> = {};
        snap.forEach((d) => {
          next[d.id] = Number(d.data().price);
        });
        setWholesale(next);
        setWholesaleReady(true);
      },
      () => setWholesaleReady(true),
    );
  }, [isDealer]);

  const items = useMemo<CatalogItem[]>(
    () =>
      products
        .map((p) => {
          const w = isDealer ? wholesale[p.id] : undefined;
          return { ...p, price: w ?? p.mrp, wholesale: w !== undefined };
        })
        .sort((a, b) => a.sortIndex - b.sortIndex),
    [products, wholesale, isDealer],
  );

  const value = useMemo<CatalogValue>(
    () => ({
      items,
      // Dealers wait for wholesale prices so they are never shown (or charged) the retail price by accident.
      loading: !productsReady || (isDealer && !wholesaleReady),
      isDealer,
      byId: (id) => items.find((i) => i.id === id),
    }),
    [items, productsReady, wholesaleReady, isDealer],
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider');
  return ctx;
}
