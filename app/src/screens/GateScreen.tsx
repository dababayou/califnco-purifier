import React from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme';
import { Button, IconName } from '../components/ui';

type Kind = 'pending' | 'rejected' | 'admin' | 'missing';

const COPY: Record<Kind, { icon: IconName; title: string; text: string }> = {
  pending: {
    icon: 'time-outline',
    title: 'Dealer approval pending',
    text: 'Our team is reviewing your dealer account. This screen updates automatically the moment you are approved.',
  },
  rejected: {
    icon: 'close-circle-outline',
    title: 'Dealer request not approved',
    text: 'Your dealer request was not approved. Contact support if you think this is a mistake.',
  },
  admin: {
    icon: 'desktop-outline',
    title: 'Admin account',
    text: 'Admins manage orders, dealers and service requests from the web admin panel, not from this app.',
  },
  missing: {
    icon: 'alert-circle-outline',
    title: 'Profile not found',
    text: 'We could not find your profile. Sign out and create your account again.',
  },
};

export default function GateScreen({ kind }: { kind: Kind }) {
  const { signOut } = useAuth();
  const { colors } = useTheme();
  const copy = COPY[kind];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        <Ionicons name={copy.icon} size={64} color={colors.primary} />
        <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 16, textAlign: 'center' }}>
          {copy.title}
        </Text>
        <Text style={{ color: colors.sub, textAlign: 'center', marginTop: 8, lineHeight: 20 }}>{copy.text}</Text>
        <Button title="Sign out" variant="ghost" onPress={signOut} style={{ marginTop: 24, alignSelf: 'stretch' }} />
      </View>
    </SafeAreaView>
  );
}
