import React, { useState } from 'react';
import { Image, ImageStyle, StyleProp, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';

interface Props {
  uri?: string;
  style?: StyleProp<ImageStyle>;
  resizeMode?: 'contain' | 'cover';
}

/** Product photo with a clean placeholder when the URL is empty or fails to load. */
export function ProductImage({ uri, style, resizeMode = 'contain' }: Props) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);

  if (!uri || failed) {
    return (
      <View
        style={[{ alignItems: 'center', justifyContent: 'center', backgroundColor: colors.chip }, style as StyleProp<ViewStyle>]}
      >
        <Ionicons name="water-outline" size={36} color={colors.primary} />
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={[{ backgroundColor: colors.imageBg }, style]}
      resizeMode={resizeMode}
      onError={() => setFailed(true)}
    />
  );
}
