import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleProp,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface ButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'ghost' | 'danger';
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}

/** Button with a small spring press animation. */
export function Button({ title, onPress, loading, disabled, variant = 'primary', icon, style, small }: ButtonProps) {
  const { colors } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (to: number) =>
    Animated.spring(scale, { toValue: to, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  const bg = variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : 'transparent';
  const fg = variant === 'ghost' ? colors.primary : '#FFFFFF';
  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        onPress={onPress}
        disabled={disabled || loading}
        onPressIn={() => spring(0.97)}
        onPressOut={() => spring(1)}
        style={{
          backgroundColor: bg,
          borderColor: colors.primary,
          borderWidth: variant === 'ghost' ? 1 : 0,
          borderRadius: 12,
          paddingVertical: small ? 8 : 13,
          paddingHorizontal: 16,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.5 : 1,
        }}
      >
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <>
            {icon ? <Ionicons name={icon} size={small ? 15 : 18} color={fg} style={{ marginRight: 6 }} /> : null}
            <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 13 : 15 }}>{title}</Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

export function Field({ label, error, style, ...props }: TextInputProps & { label: string; error?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ color: colors.sub, fontSize: 12, fontWeight: '600', marginBottom: 6 }}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.sub}
        {...props}
        style={[
          {
            backgroundColor: colors.input,
            borderColor: error ? colors.danger : colors.border,
            borderWidth: 1,
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: 12,
            color: colors.text,
            fontSize: 15,
          },
          style,
        ]}
      />
      {error ? <Text style={{ color: colors.danger, fontSize: 12, marginTop: 4 }}>{error}</Text> : null}
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        marginRight: 8,
        marginBottom: 8,
        backgroundColor: selected ? colors.primary : colors.chip,
      }}
    >
      <Text style={{ color: selected ? '#FFFFFF' : colors.primary, fontWeight: '600', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
}

const BADGE_COLORS: Record<string, string> = {
  placed: '#2563EB',
  open: '#2563EB',
  confirmed: '#7C3AED',
  scheduled: '#7C3AED',
  shipped: '#D97706',
  pending: '#D97706',
  delivered: '#15803D',
  completed: '#15803D',
  approved: '#15803D',
  paid: '#15803D',
  cancelled: '#DC2626',
  rejected: '#DC2626',
};

export function StatusBadge({ status }: { status: string }) {
  const color = BADGE_COLORS[status] ?? '#64748B';
  return (
    <View style={{ backgroundColor: color + '22', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Text style={{ color, fontWeight: '700', fontSize: 11, textTransform: 'capitalize' }}>{status}</Text>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 14 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Empty({ icon, title, subtitle }: { icon: IconName; title: string; subtitle?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', padding: 32 }}>
      <Ionicons name={icon} size={48} color={colors.sub} />
      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16, marginTop: 12 }}>{title}</Text>
      {subtitle ? <Text style={{ color: colors.sub, textAlign: 'center', marginTop: 6 }}>{subtitle}</Text> : null}
    </View>
  );
}

interface StepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  /** Extra jump button, used by dealers for bulk quantities. */
  quick?: number;
}

export function Stepper({ value, onChange, min = 1, max = 999, quick }: StepperProps) {
  const { colors } = useTheme();
  const btn = (label: string, onPress: () => void, disabled: boolean) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={{
        minWidth: 36,
        height: 36,
        paddingHorizontal: 8,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.chip,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {btn('-', () => onChange(Math.max(min, value - 1)), value <= min)}
      <Text style={{ color: colors.text, fontWeight: '700', minWidth: 28, textAlign: 'center' }}>{value}</Text>
      {btn('+', () => onChange(Math.min(max, value + 1)), value >= max)}
      {quick ? btn(`+${quick}`, () => onChange(Math.min(max, value + quick)), value >= max) : null}
    </View>
  );
}
