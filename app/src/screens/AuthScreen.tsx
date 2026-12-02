import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme';
import { Button, Chip, Field } from '../components/ui';
import { normalizePhone } from '../lib/format';

function friendlyError(e: unknown): string {
  const code = (e as { code?: string }).code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Wrong email or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/network-request-failed':
      return 'No internet connection. Please try again.';
    default:
      return (e as Error).message || 'Something went wrong. Please try again.';
  }
}

export default function AuthScreen() {
  const { signIn, signUp } = useAuth();
  const { colors } = useTheme();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<'customer' | 'dealer'>('customer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [business, setBusiness] = useState('');
  const [gstin, setGstin] = useState('');
  const [referral, setReferral] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (mode === 'register') {
      if (name.trim().length < 2) return setError('Enter your full name.');
      if (!normalizePhone(phone)) return setError('Enter a valid phone number, for example 9876543210.');
      if (role === 'dealer' && business.trim().length < 2) return setError('Enter your business name.');
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        await signIn(email, password);
      } else {
        await signUp({
          name,
          email,
          password,
          phone: normalizePhone(phone) ?? phone,
          role,
          businessName: business,
          gstin,
          referredBy: role === 'customer' ? referral : undefined,
        });
      }
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', marginVertical: 24 }}>
            <View style={{ backgroundColor: colors.chip, borderRadius: 24, padding: 16 }}>
              <Ionicons name="water" size={40} color={colors.primary} />
            </View>
            <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800', marginTop: 12 }}>AquaNova Store</Text>
            <Text style={{ color: colors.sub, marginTop: 4 }}>Water purifiers, pumps, filters and spares</Text>
          </View>

          <View style={{ flexDirection: 'row', marginBottom: 12 }}>
            <Chip label="Sign in" selected={mode === 'login'} onPress={() => setMode('login')} />
            <Chip label="Create account" selected={mode === 'register'} onPress={() => setMode('register')} />
          </View>

          {mode === 'register' ? (
            <>
              <View style={{ flexDirection: 'row' }}>
                <Chip label="I am a customer" selected={role === 'customer'} onPress={() => setRole('customer')} />
                <Chip label="I am a dealer" selected={role === 'dealer'} onPress={() => setRole('dealer')} />
              </View>
              <Field label="Full name" value={name} onChangeText={setName} placeholder="Your name" />
              <Field
                label="Phone number"
                value={phone}
                onChangeText={setPhone}
                placeholder="9876543210"
                keyboardType="phone-pad"
              />
            </>
          ) : null}

          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Field label="Password" value={password} onChangeText={setPassword} placeholder="At least 6 characters" secureTextEntry />

          {mode === 'register' && role === 'dealer' ? (
            <>
              <Field label="Business name" value={business} onChangeText={setBusiness} placeholder="Your shop or company" />
              <Field label="GSTIN (optional)" value={gstin} onChangeText={setGstin} autoCapitalize="characters" />
              <Text style={{ color: colors.sub, fontSize: 12, marginBottom: 12 }}>
                Dealer accounts are reviewed by our team. You will see wholesale prices once approved.
              </Text>
            </>
          ) : null}
          {mode === 'register' && role === 'customer' ? (
            <Field
              label="Referral code (optional)"
              value={referral}
              onChangeText={setReferral}
              autoCapitalize="characters"
              placeholder="Friend's code"
            />
          ) : null}

          {error ? <Text style={{ color: colors.danger, marginBottom: 12 }}>{error}</Text> : null}
          <Button title={mode === 'login' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
