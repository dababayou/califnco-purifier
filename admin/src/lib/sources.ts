import { collection, orderBy, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { toDealer, toOrder, toService } from '../types';
import type { Dealer, Order, ServiceRequest } from '../types';
import type { LiveSource } from './useLive';

// Module level constants so the listeners are created once.
export const ordersSource: LiveSource<Order> = {
  build: () => query(collection(db, 'orders'), orderBy('createdAt', 'desc')),
  map: toOrder,
};

export const dealersSource: LiveSource<Dealer> = {
  build: () => query(collection(db, 'users'), where('role', '==', 'dealer')),
  map: toDealer,
};

export const servicesSource: LiveSource<ServiceRequest> = {
  build: () => query(collection(db, 'services'), orderBy('createdAt', 'desc')),
  map: toService,
};
