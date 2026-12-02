import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme';
import { OrderDoc } from '../types';
import { fmtDate, inr, shortId } from '../lib/format';
import { Card, Empty, StatusBadge } from '../components/ui';

export default function OrdersScreen() {
  const { profile } = useAuth();
  const { colors } = useTheme();
  const [orders, setOrders] = useState<OrderDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);
  const uid = profile?.uid;

  useEffect(() => {
    if (!uid) return;
    // Single field filter, sorted on the client, so no composite index is needed.
    return onSnapshot(
      query(collection(db, 'orders'), where('userId', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as Omit<OrderDoc, 'id'>), id: d.id }));
        const time = (o: OrderDoc) => o.createdAt?.toDate().getTime() ?? Date.now();
        list.sort((a, b) => time(b) - time(a));
        setOrders(list);
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, [uid]);

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <FlatList
      data={orders}
      keyExtractor={(o) => o.id}
      contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
      ListEmptyComponent={
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Empty icon="receipt-outline" title="No orders yet" subtitle="Your orders will appear here as soon as you place one." />
        </View>
      }
      renderItem={({ item }) => {
        const expanded = open === item.id;
        return (
          <Pressable onPress={() => setOpen(expanded ? null : item.id)}>
            <Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: colors.text, fontWeight: '800' }}>
                  {shortId(item.id)}
                  {item.bulk ? '  (bulk)' : ''}
                </Text>
                <StatusBadge status={item.status} />
              </View>
              <Text style={{ color: colors.sub, marginTop: 4 }}>{fmtDate(item.createdAt)}</Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                <Text style={{ color: colors.sub }}>
                  {item.items.length} item{item.items.length === 1 ? '' : 's'}, {item.payment.method === 'cod' ? 'cash on delivery' : 'paid online'}
                </Text>
                <Text style={{ color: colors.text, fontWeight: '800' }}>{inr(item.total)}</Text>
              </View>
              {expanded ? (
                <View style={{ marginTop: 10, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 }}>
                  {item.items.map((l) => (
                    <View key={l.productId} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
                      <Text numberOfLines={1} style={{ color: colors.text, flex: 1, paddingRight: 8 }}>
                        {l.qty} x {l.name}
                      </Text>
                      <Text style={{ color: colors.sub }}>{inr(l.qty * l.unitPrice)}</Text>
                    </View>
                  ))}
                  <Text style={{ color: colors.sub, marginTop: 6, fontSize: 12 }}>Deliver to: {item.address.line}</Text>
                </View>
              ) : null}
            </Card>
          </Pressable>
        );
      }}
    />
  );
}
