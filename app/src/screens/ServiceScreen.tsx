import React, { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Text, View } from 'react-native';
import { addDoc, collection, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme';
import { SERVICE_TYPES, ServiceDoc, ServiceType } from '../types';
import { isoDate } from '../lib/format';
import { notify } from '../lib/notify';
import { Button, Card, Chip, Empty, Field, StatusBadge } from '../components/ui';

export default function ServiceScreen() {
  const { profile } = useAuth();
  const { colors } = useTheme();
  const uid = profile?.uid;

  const [type, setType] = useState<ServiceType>('Installation');
  const [productName, setProductName] = useState('');
  const [date, setDate] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [requests, setRequests] = useState<ServiceDoc[]>([]);

  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i + 1);
        return { iso: isoDate(d), label: d.toDateString().slice(0, 10) };
      }),
    [],
  );

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(query(collection(db, 'services'), where('userId', '==', uid)), (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as Omit<ServiceDoc, 'id'>), id: d.id }));
      const time = (s: ServiceDoc) => s.createdAt?.toDate().getTime() ?? Date.now();
      list.sort((a, b) => time(b) - time(a));
      setRequests(list);
    });
  }, [uid]);

  async function submit() {
    if (!profile) return;
    if (productName.trim().length < 2) return Alert.alert('Almost there', 'Tell us which product needs service.');
    if (!date) return Alert.alert('Almost there', 'Pick a preferred date.');
    if (address.trim().length < 10) return Alert.alert('Almost there', 'Enter the full service address.');
    setBusy(true);
    try {
      const ref = await addDoc(collection(db, 'services'), {
        userId: profile.uid,
        userName: profile.name,
        userEmail: profile.email,
        userPhone: profile.phone ?? '',
        type,
        productName: productName.trim(),
        preferredDate: date,
        address: address.trim(),
        notes: notes.trim(),
        status: 'open',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      notify('service_booked', ref.id);
      setProductName('');
      setDate('');
      setNotes('');
      Alert.alert('Service requested', 'Our service desk will confirm your visit shortly.');
    } catch {
      Alert.alert('Could not book service', 'Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const form = (
    <Card style={{ marginBottom: 16 }}>
      <Text style={{ color: colors.text, fontWeight: '800', marginBottom: 10 }}>Book a service visit</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {SERVICE_TYPES.map((t) => (
          <Chip key={t} label={t} selected={type === t} onPress={() => setType(t)} />
        ))}
      </View>
      <Field label="Product" value={productName} onChangeText={setProductName} placeholder="For example: RO+UV purifier 8L" />
      <Text style={{ color: colors.sub, fontSize: 12, fontWeight: '600', marginBottom: 6 }}>Preferred date</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {days.map((d) => (
          <Chip key={d.iso} label={d.label} selected={date === d.iso} onPress={() => setDate(d.iso)} />
        ))}
      </View>
      <Field
        label="Service address"
        value={address}
        onChangeText={setAddress}
        placeholder="House number, street, city, PIN code"
        multiline
        style={{ minHeight: 64, textAlignVertical: 'top' }}
      />
      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Describe the problem" />
      <Button title="Request service" icon="construct" loading={busy} onPress={submit} />
    </Card>
  );

  return (
    <FlatList
      data={requests}
      keyExtractor={(s) => s.id}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={form}
      ListEmptyComponent={<Empty icon="construct-outline" title="No service requests yet" />}
      renderItem={({ item }) => (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: colors.text, fontWeight: '800' }}>{item.type}</Text>
            <StatusBadge status={item.status} />
          </View>
          <Text style={{ color: colors.sub, marginTop: 4 }}>
            {item.productName}, {item.preferredDate}
          </Text>
          {item.adminNote ? (
            <Text style={{ color: colors.text, marginTop: 6 }}>Service desk: {item.adminNote}</Text>
          ) : null}
        </Card>
      )}
    />
  );
}
