import React from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../navigation/types';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';
import { useTheme } from '../theme';
import { inr } from '../lib/format';
import { Button, Card, Empty, Stepper } from '../components/ui';
import { ProductImage } from '../components/ProductImage';

export default function CartScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { lines, total, setQty, remove } = useCart();
  const { isDealer, byId } = useCatalog();
  const { colors } = useTheme();

  if (lines.length === 0) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Empty icon="cart-outline" title="Your cart is empty" subtitle="Add a purifier, pump or filter from the Shop tab." />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={lines}
        keyExtractor={(l) => l.productId}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        ListHeaderComponent={
          isDealer ? (
            <Text style={{ color: colors.success, fontWeight: '700', marginBottom: 4 }}>
              Bulk order: wholesale prices applied
            </Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <Card style={{ flexDirection: 'row', gap: 12 }}>
            <ProductImage uri={item.image} style={{ width: 76, height: 76, borderRadius: 12 }} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={2} style={{ color: colors.text, fontWeight: '600' }}>
                {item.name}
              </Text>
              <Text style={{ color: colors.sub, marginTop: 2 }}>{inr(item.unitPrice)} each</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
                <Stepper
                  value={item.qty}
                  onChange={(n) => setQty(item.productId, n)}
                  max={Math.max(byId(item.productId)?.stock ?? 999, 1)}
                  quick={isDealer ? 10 : undefined}
                />
                <Pressable onPress={() => remove(item.productId)} hitSlop={10}>
                  <Ionicons name="trash-outline" size={20} color={colors.danger} />
                </Pressable>
              </View>
            </View>
          </Card>
        )}
      />
      <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
          <Text style={{ color: colors.sub, fontWeight: '600' }}>Total</Text>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 18 }}>{inr(total)}</Text>
        </View>
        <Button title="Proceed to checkout" icon="arrow-forward" onPress={() => nav.navigate('Checkout')} />
      </View>
    </View>
  );
}
