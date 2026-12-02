import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CartLine, CatalogItem } from '../types';
import { useAuth } from './AuthContext';
import { useCatalog } from './CatalogContext';

interface CartValue {
  lines: CartLine[];
  count: number;
  total: number;
  add: (item: CatalogItem, qty?: number) => void;
  setQty: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => Promise<void>;
}

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { profile } = useAuth();
  const { items } = useCatalog();
  const uid = profile?.uid;
  const key = uid ? `cart:${uid}` : null;

  const [stored, setStored] = useState<CartLine[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
    if (!key) {
      setStored([]);
      return;
    }
    AsyncStorage.getItem(key)
      .then((raw) => setStored(raw ? (JSON.parse(raw) as CartLine[]) : []))
      .catch(() => setStored([]))
      .finally(() => setLoaded(true));
  }, [key]);

  useEffect(() => {
    if (key && loaded) AsyncStorage.setItem(key, JSON.stringify(stored)).catch(() => {});
  }, [stored, key, loaded]);

  // Always price lines from the live catalog so wholesale changes are reflected immediately.
  const lines = useMemo(
    () =>
      stored.map((l) => {
        const live = items.find((i) => i.id === l.productId);
        return live ? { ...l, unitPrice: live.price, name: live.name, image: live.image } : l;
      }),
    [stored, items],
  );

  const add = useCallback((item: CatalogItem, qty = 1) => {
    setStored((prev) => {
      const existing = prev.find((l) => l.productId === item.id);
      if (existing) {
        return prev.map((l) =>
          l.productId === item.id ? { ...l, qty: Math.min(l.qty + qty, Math.max(item.stock, 1)) } : l,
        );
      }
      return [
        ...prev,
        { productId: item.id, name: item.name, image: item.image, qty: Math.min(qty, Math.max(item.stock, 1)), unitPrice: item.price },
      ];
    });
  }, []);

  const setQty = useCallback((productId: string, qty: number) => {
    setStored((prev) => prev.map((l) => (l.productId === productId ? { ...l, qty: Math.max(1, qty) } : l)));
  }, []);

  const remove = useCallback((productId: string) => {
    setStored((prev) => prev.filter((l) => l.productId !== productId));
  }, []);

  const clear = useCallback(async () => {
    setStored([]);
    if (key) await AsyncStorage.removeItem(key).catch(() => {});
  }, [key]);

  const value = useMemo<CartValue>(
    () => ({
      lines,
      count: lines.reduce((n, l) => n + l.qty, 0),
      total: lines.reduce((sum, l) => sum + l.qty * l.unitPrice, 0),
      add,
      setQty,
      remove,
      clear,
    }),
    [lines, add, setQty, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
