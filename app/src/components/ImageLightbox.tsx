import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ProductImage } from './ProductImage';

interface Props {
  visible: boolean;
  uri?: string;
  onClose: () => void;
}

/** Full screen image viewer. Tap the image to zoom in (pan by scrolling) and tap again to zoom out. */
export function ImageLightbox({ visible, uri, onClose }: Props) {
  const { width } = useWindowDimensions();
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (!visible) setZoomed(false);
  }, [visible]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.94)' }}>
        {zoomed ? (
          <ScrollView contentContainerStyle={{ alignItems: 'center', justifyContent: 'center', flexGrow: 1 }}>
            <ScrollView horizontal contentContainerStyle={{ alignItems: 'center' }}>
              <Pressable onPress={() => setZoomed(false)}>
                <ProductImage uri={uri} style={{ width: width * 2.4, height: width * 2.4 }} />
              </Pressable>
            </ScrollView>
          </ScrollView>
        ) : (
          <Pressable style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} onPress={() => setZoomed(true)}>
            <ProductImage uri={uri} style={{ width, height: width }} />
          </Pressable>
        )}
        <Pressable
          onPress={onClose}
          hitSlop={12}
          style={{ position: 'absolute', top: 48, right: 20, backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 20, padding: 8 }}
        >
          <Ionicons name="close" size={24} color="#FFFFFF" />
        </Pressable>
      </View>
    </Modal>
  );
}
