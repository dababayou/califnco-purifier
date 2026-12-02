import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../navigation/types';
import { useCatalog } from '../context/CatalogContext';
import { useCart } from '../context/CartContext';
import { useTheme } from '../theme';
import { inr } from '../lib/format';
import { Button, Card, Empty, Stepper } from '../components/ui';
import { ProductImage } from '../components/ProductImage';
import { ImageLightbox } from '../components/ImageLightbox';

export default function ProductScreen({ route }: NativeStackScreenProps<RootStackParamList, 'Product'>) {
  const { byId, isDealer } = useCatalog();
  const { add } = useCart();
  const { colors } = useTheme();
  const item = byId(route.params.productId);
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState(false);
  const [added, setAdded] = useState(false);

  if (!item) return <Empty icon="alert-circle-outline" title="Product not found" />;

  const savings = item.wholesale && item.mrp > item.price ? Math.round((1 - item.price / item.mrp) * 100) : 0;
  const soldOut = item.stock <= 0;

  function addToCart() {
    if (!item) return;
    add(item, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Pressable onPress={() => setZoom(true)}>
        <ProductImage uri={item.image} style={{ width: '100%', height: 280, borderRadius: 16 }} />
        <View
          style={{
            position: 'absolute',
            right: 10,
            bottom: 10,
            backgroundColor: 'rgba(0,0,0,0.55)',
            borderRadius: 12,
            padding: 6,
          }}
        >
          <Ionicons name="expand-outline" size={18} color="#FFFFFF" />
        </View>
      </Pressable>

      <Text style={{ color: colors.sub, marginTop: 14, fontSize: 12, fontWeight: '600' }}>{item.category.toUpperCase()}</Text>
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 4 }}>{item.name}</Text>

      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 10 }}>
        <Text style={{ color: item.wholesale ? colors.success : colors.text, fontSize: 24, fontWeight: '800' }}>
          {inr(item.price)}
        </Text>
        {item.wholesale ? (
          <>
            <Text style={{ color: colors.sub, textDecorationLine: 'line-through' }}>{inr(item.mrp)}</Text>
            {savings > 0 ? <Text style={{ color: colors.success, fontWeight: '700' }}>{savings}% off</Text> : null}
          </>
        ) : null}
      </View>
      {item.wholesale ? (
        <Text style={{ color: colors.success, fontWeight: '700', marginTop: 2 }}>Dealer wholesale price</Text>
      ) : null}

      <Card style={{ marginTop: 16 }}>
        <Text style={{ color: colors.text, lineHeight: 21 }}>{item.description}</Text>
        <Text style={{ color: soldOut ? colors.danger : colors.sub, marginTop: 10, fontWeight: '600' }}>
          {soldOut ? 'Out of stock' : `${item.stock} in stock`}
        </Text>
      </Card>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 }}>
        <Text style={{ color: colors.text, fontWeight: '700' }}>{isDealer ? 'Bulk quantity' : 'Quantity'}</Text>
        <Stepper value={qty} onChange={setQty} max={Math.max(item.stock, 1)} quick={isDealer ? 10 : undefined} />
      </View>

      <Button
        title={added ? 'Added to cart' : `Add to cart  |  ${inr(item.price * qty)}`}
        icon={added ? 'checkmark-circle' : 'cart-outline'}
        onPress={addToCart}
        disabled={soldOut}
        style={{ marginTop: 18 }}
      />

      <ImageLightbox visible={zoom} uri={item.image} onClose={() => setZoom(false)} />
    </ScrollView>
  );
}
