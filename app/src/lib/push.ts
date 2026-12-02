import { Platform } from 'react-native';
import * as Device from 'expo-device';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';

// Show notifications even while the app is in the foreground.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/** Asks for permission, reads the native FCM token and stores it on the user profile. */
export async function registerForPush(uid: string): Promise<void> {
  try {
    if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return;
    if (Platform.OS !== 'android' && !Device.isDevice) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Order and service updates',
        importance: Notifications.AndroidImportance.MAX,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== 'granted') return;
    const token = await Notifications.getDevicePushTokenAsync();
    if (typeof token.data === 'string') {
      await updateDoc(doc(db, 'users', uid), { fcmToken: token.data });
    }
  } catch (e) {
    console.warn('Push registration failed', e);
  }
}
