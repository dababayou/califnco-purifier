import React, { useState } from 'react';
import { Alert, ScrollView, Share, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme, ThemeMode } from '../theme';
import { normalizePhone } from '../lib/format';
import { Button, Card, Chip, Field, StatusBadge } from '../components/ui';

export default function ProfileScreen() {
  const { profile, updateProfile, signOut } = useAuth();
  const { colors, mode, setMode } = useTheme();
  const [name, setName] = useState(profile?.name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saving, setSaving] = useState(false);

  if (!profile) return null;
  const changed = name.trim() !== profile.name || phone.trim() !== (profile.phone ?? '');

  async function save() {
    const e164 = normalizePhone(phone);
    if (name.trim().length < 2) return Alert.alert('Check your details', 'Enter your name.');
    if (!e164) return Alert.alert('Check your details', 'Enter a valid phone number.');
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), phone: e164 });
      setPhone(e164);
    } catch {
      Alert.alert('Could not save', 'Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const modes: { key: ThemeMode; label: string }[] = [
    { key: 'system', label: 'System' },
    { key: 'light', label: 'Light' },
    { key: 'dark', label: 'Dark' },
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>{profile.name}</Text>
          <StatusBadge status={profile.role === 'dealer' ? 'approved' : 'paid'} />
        </View>
        <Text style={{ color: colors.sub, marginTop: 2 }}>{profile.email}</Text>
        <Text style={{ color: colors.sub, marginTop: 2, textTransform: 'capitalize' }}>
          {profile.role} account{profile.businessName ? `, ${profile.businessName}` : ''}
        </Text>
        <Text style={{ color: profile.fcmToken ? colors.success : colors.warn, marginTop: 8, fontSize: 12, fontWeight: '600' }}>
          {profile.fcmToken ? 'Push notifications are on' : 'Push notifications are not enabled on this device'}
        </Text>
      </Card>

      <Text style={{ color: colors.text, fontWeight: '800', marginTop: 20, marginBottom: 10 }}>Your details</Text>
      <Field label="Name" value={name} onChangeText={setName} />
      <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Button title="Save changes" onPress={save} loading={saving} disabled={!changed} />

      <Text style={{ color: colors.text, fontWeight: '800', marginTop: 24, marginBottom: 10 }}>Appearance</Text>
      <View style={{ flexDirection: 'row' }}>
        {modes.map((m) => (
          <Chip key={m.key} label={m.label} selected={mode === m.key} onPress={() => setMode(m.key)} />
        ))}
      </View>

      <Text style={{ color: colors.text, fontWeight: '800', marginTop: 16, marginBottom: 10 }}>Refer a friend</Text>
      <Card>
        <Text style={{ color: colors.sub }}>Your referral code</Text>
        <Text style={{ color: colors.primary, fontSize: 28, fontWeight: '800', letterSpacing: 4, marginVertical: 6 }}>
          {profile.referralCode}
        </Text>
        <Button
          title="Share code"
          icon="share-social"
          variant="ghost"
          onPress={() =>
            Share.share({ message: `Get water purifiers, pumps and filters on AquaNova Store. Use my referral code ${profile.referralCode} when you sign up.` })
          }
        />
      </Card>

      <Button title="Sign out" variant="danger" onPress={signOut} style={{ marginTop: 28 }} />
    </ScrollView>
  );
}
