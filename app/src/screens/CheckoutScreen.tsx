import React, { useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { config } from '../config';
import { RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../theme';
import { inr, normalizePhone } from '../lib/format';
import { GeoResult, reverseGeocode, searchPlaces } from '../lib/geo';
import { notify } from '../lib/notify';
import { Button, Card, Chip, Field } from '../components/ui';
import { MapPicker, MapPickerHandle } from '../components/MapPicker';
import { RazorpaySheet } from '../components/RazorpaySheet';

const DEFAULT_POS = { lat: 28.6139, lon: 77.209 };

export default function CheckoutScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { profile, updateProfile } = useAuth();
  const { lines, total, clear } = useCart();
  const { colors } = useTheme();
  const mapRef = useRef<MapPickerHandle>(null);

  const [address, setAddress] = useState('');
  const [pos, setPos] = useState(DEFAULT_POS);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [method, setMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [payOpen, setPayOpen] = useState(false);
  const [placing, setPlacing] = useState(false);

  if (!profile) return null;
  const isDealer = profile.role === 'dealer';

  async function runSearch() {
    if (query.trim().length < 3) return;
    setSearching(true);
    try {
      setResults(await searchPlaces(query.trim()));
    } catch {
      Alert.alert('Search failed', 'Could not search addresses right now. You can still type the address below.');
    } finally {
      setSearching(false);
    }
  }

  function pickResult(r: GeoResult) {
    setAddress(r.label);
    setPos({ lat: r.lat, lon: r.lon });
    mapRef.current?.moveTo(r.lat, r.lon);
    setResults([]);
  }

  async function useMyLocation() {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert('Location permission needed', 'Allow location access or search for your address instead.');
        return;
      }
      const here = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = here.coords;
      setPos({ lat: latitude, lon: longitude });
      mapRef.current?.moveTo(latitude, longitude);
      const found = await reverseGeocode(latitude, longitude);
      if (found) setAddress(found);
    } catch {
      Alert.alert('Location unavailable', 'Could not read your location. Search for your address instead.');
    } finally {
      setLocating(false);
    }
  }

  async function onMapPick(lat: number, lon: number) {
    setPos({ lat, lon });
    const found = await reverseGeocode(lat, lon);
    if (found) setAddress(found);
  }

  function validate(): string | null {
    if (lines.length === 0) return 'Your cart is empty.';
    if (address.trim().length < 10) return 'Enter your full delivery address (at least 10 characters).';
    if (!normalizePhone(phone)) return 'Enter a valid phone number for delivery updates.';
    return null;
  }

  function startPayment() {
    const problem = validate();
    if (problem) return Alert.alert('Almost there', problem);
    if (method === 'razorpay') setPayOpen(true);
    else placeOrder();
  }

  async function placeOrder(paymentId?: string) {
    if (!profile) return;
    const e164 = normalizePhone(phone) ?? phone;
    setPlacing(true);
    try {
      if (e164 !== profile.phone) await updateProfile({ phone: e164 });
      const ref = await addDoc(collection(db, 'orders'), {
        userId: profile.uid,
        userName: profile.name,
        userEmail: profile.email,
        userPhone: e164,
        role: profile.role,
        bulk: isDealer,
        items: lines,
        subtotal: total,
        total,
        status: 'placed',
        payment: paymentId
          ? { method: 'razorpay', status: 'paid', razorpayPaymentId: paymentId }
          : { method: 'cod', status: 'pending' },
        address: { line: address.trim(), lat: pos.lat, lon: pos.lon },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await clear();
      notify('order_placed', ref.id);
      nav.reset({ index: 0, routes: [{ name: 'Tabs', params: { screen: 'Orders' } }] });
      Alert.alert('Order placed', 'We have received your order. You will get updates by push, email and SMS.');
    } catch {
      Alert.alert('Could not place order', 'Please check your connection and try again.');
    } finally {
      setPlacing(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Card>
        <Text style={{ color: colors.sub, fontWeight: '600' }}>
          {lines.length} item{lines.length === 1 ? '' : 's'}
          {isDealer ? ' (bulk order)' : ''}
        </Text>
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', marginTop: 2 }}>{inr(total)}</Text>
      </Card>

      <Text style={{ color: colors.text, fontWeight: '800', marginTop: 20, marginBottom: 10 }}>Delivery address</Text>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <Field label="Search address" value={query} onChangeText={setQuery} placeholder="Area, street or landmark" />
        </View>
        <Button title="Search" small loading={searching} onPress={runSearch} style={{ marginBottom: 12 }} />
      </View>
      {results.map((r) => (
        <Pressable
          key={`${r.lat},${r.lon}`}
          onPress={() => pickResult(r)}
          style={{ padding: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}
        >
          <Text numberOfLines={2} style={{ color: colors.text }}>
            {r.label}
          </Text>
        </Pressable>
      ))}
      <Button
        title="Use my current location"
        icon="locate"
        variant="ghost"
        loading={locating}
        onPress={useMyLocation}
        style={{ marginVertical: 10 }}
      />
      <MapPicker ref={mapRef} lat={pos.lat} lon={pos.lon} onPick={onMapPick} />
      <Text style={{ color: colors.sub, fontSize: 12, marginTop: 6, marginBottom: 10 }}>
        Tap the map or drag the pin to set the exact location. Map data from OpenStreetMap.
      </Text>
      <Field
        label="Full address"
        value={address}
        onChangeText={setAddress}
        placeholder="House number, street, city, PIN code"
        multiline
        style={{ minHeight: 70, textAlignVertical: 'top' }}
      />
      <Field label="Phone for delivery updates" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="9876543210" />

      <Text style={{ color: colors.text, fontWeight: '800', marginTop: 8, marginBottom: 10 }}>Payment</Text>
      <View style={{ flexDirection: 'row' }}>
        <Chip label="Razorpay (test mode)" selected={method === 'razorpay'} onPress={() => setMethod('razorpay')} />
        <Chip label="Cash on delivery" selected={method === 'cod'} onPress={() => setMethod('cod')} />
      </View>
      {method === 'razorpay' ? (
        <Text style={{ color: colors.sub, fontSize: 12, marginBottom: 8 }}>
          Test card: 4111 1111 1111 1111, any future expiry, any CVV. No real money is charged.
        </Text>
      ) : null}

      <Button
        title={method === 'razorpay' ? `Pay ${inr(total)}` : 'Place order'}
        icon="lock-closed"
        loading={placing}
        disabled={method === 'razorpay' && !config.razorpayKey}
        onPress={startPayment}
        style={{ marginTop: 12 }}
      />

      <RazorpaySheet
        visible={payOpen}
        razorpayKey={config.razorpayKey}
        amountRupees={total}
        description={`AquaNova order, ${lines.length} item(s)`}
        name={profile.name}
        email={profile.email}
        contact={normalizePhone(phone) ?? phone}
        onClose={() => setPayOpen(false)}
        onSuccess={(paymentId) => {
          setPayOpen(false);
          placeOrder(paymentId);
        }}
      />
    </ScrollView>
  );
}
