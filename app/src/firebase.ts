import { getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { config } from './config';

// Metro resolves "firebase/auth" to the React Native build, which exports getReactNativePersistence.
// TypeScript resolves the web typings instead, so the function is typed by hand here.
const { getReactNativePersistence } = FirebaseAuth as unknown as {
  getReactNativePersistence: (storage: typeof AsyncStorage) => FirebaseAuth.Persistence;
};

const app = getApps().length ? getApp() : initializeApp(config.firebase);

// Auth is initialised once with AsyncStorage persistence so the session survives app restarts.
function createAuth() {
  try {
    return FirebaseAuth.initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    // Already initialised (fast refresh).
    return FirebaseAuth.getAuth(app);
  }
}

export const auth = createAuth();
export const db = getFirestore(app);
