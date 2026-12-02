import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { CatalogItem } from '../types';
import { useTheme } from '../theme';
import { inr } from '../lib/format';
import { Button } from './ui';
import { ProductImage } from './ProductImage';

interface Props {
  item: CatalogItem;
  index: number;
  onPress: () => void;
  onAdd: () => void;
}

export function ProductCard({ item, index, onPress, onAdd }: Props) {
  const { colors } = useTheme();
  const fade = useRef(new Animated.Value(0)).current;

  // Cards fade and slide in, staggered for the first few rows.
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 350, delay: Math.min(index, 8) * 50, useNativeDriver: true }).start();
  }, [fade, index]);

  const outOfStock = item.stock <= 0;

  return (
    <Animated.View
      style={{
        flex: 1,
        maxWidth: '50%',
        margin: 6,
        opacity: fade,
        transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
      }}
    >
      <Pressable
        onPress={onPress}
        style={{
          backgroundColor: colors.card,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: colors.border,
          overflow: 'hidden',
        }}
      >
        <ProductImage uri={item.image} style={{ width: '100%', height: 140 }} />
        <View style={{ padding: 10 }}>
          <Text numberOfLines={2} style={{ color: colors.text, fontWeight: '600', fontSize: 13, minHeight: 34 }}>
            {item.name}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', marginTop: 6, gap: 6 }}>
            <Text style={{ color: item.wholesale ? colors.success : colors.text, fontWeight: '800', fontSize: 15 }}>
              {inr(item.price)}
            </Text>
            {item.wholesale ? (
              <Text style={{ color: colors.sub, fontSize: 12, textDecorationLine: 'line-through' }}>{inr(item.mrp)}</Text>
            ) : null}
          </View>
          {item.wholesale ? (
            <Text style={{ color: colors.success, fontSize: 11, fontWeight: '700', marginTop: 2 }}>Wholesale price</Text>
          ) : null}
          <Button
            title={outOfStock ? 'Out of stock' : 'Add to cart'}
            icon="cart-outline"
            small
            disabled={outOfStock}
            onPress={onAdd}
            style={{ marginTop: 8 }}
          />
        </View>
      </Pressable>
    </Animated.View>
  );
}
