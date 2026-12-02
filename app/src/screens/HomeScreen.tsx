import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, Text, TextInput, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { RootStackParamList } from '../navigation/types';
import { useCatalog } from '../context/CatalogContext';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme';
import { CATEGORIES } from '../types';
import { ProductCard } from '../components/ProductCard';
import { Chip, Empty } from '../components/ui';

export default function HomeScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { items, loading, isDealer } = useCatalog();
  const { add } = useCart();
  const { profile } = useAuth();
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('All');

  const data = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return items.filter((i) => (cat === 'All' || i.category === cat) && i.name.toLowerCase().includes(needle));
  }, [items, q, cat]);

  const header = (
    <View style={{ paddingHorizontal: 6, paddingBottom: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
          Hi, {profile?.name.split(' ')[0] ?? 'there'}
        </Text>
        {isDealer ? (
          <View style={{ backgroundColor: colors.success + '22', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 }}>
            <Text style={{ color: colors.success, fontWeight: '700', fontSize: 12 }}>Dealer: wholesale prices</Text>
          </View>
        ) : null}
      </View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.input,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 12,
          paddingHorizontal: 12,
          marginBottom: 10,
        }}
      >
        <Ionicons name="search" size={18} color={colors.sub} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search purifiers, pumps, filters"
          placeholderTextColor={colors.sub}
          style={{ flex: 1, color: colors.text, paddingVertical: 10, paddingHorizontal: 8 }}
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {['All', ...CATEGORIES].map((c) => (
          <Chip key={c} label={c} selected={cat === c} onPress={() => setCat(c)} />
        ))}
      </ScrollView>
    </View>
  );

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <FlatList
      data={data}
      keyExtractor={(i) => i.id}
      numColumns={2}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 10, paddingBottom: 24 }}
      ListEmptyComponent={
        <Empty
          icon="search-outline"
          title="No products found"
          subtitle={items.length === 0 ? 'The catalog is empty. Run the seed script first.' : 'Try another search or category.'}
        />
      }
      renderItem={({ item, index }) => (
        <ProductCard
          item={item}
          index={index}
          onPress={() => nav.navigate('Product', { productId: item.id })}
          onAdd={() => add(item, 1)}
        />
      )}
    />
  );
}
