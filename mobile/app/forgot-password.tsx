import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, useRouter } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { forgotPasswordRequest } from '@/services/authService';
import { getContrastTextColor } from '@/utils/color';

export default function ForgotPasswordScreen() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      Alert.alert('Erreur', 'E-mail requis');
      return;
    }
    try {
      setSubmitting(true);
      await forgotPasswordRequest(trimmed);
      router.push({ pathname: '/reset-password', params: { email: trimmed } });
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : "Impossible d'envoyer le code");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ThemedView safeTop style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.heading, { color: theme.text }]}>Mot de passe oublié</Text>
        <Text style={[styles.caption, { color: `${theme.text}99` }]}>
          Entre ton e-mail, on t&apos;envoie un code à 6 chiffres pour choisir un nouveau mot de passe.
        </Text>
      </View>

      <View style={[styles.section, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.inputBlock}>
          <Text style={[styles.label, { color: theme.text }]}>E-mail</Text>
          <TextInput
            style={[styles.input, { borderColor: theme.border, color: theme.text }]}
            placeholder="toi@exemple.com"
            placeholderTextColor={`${theme.text}55`}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
          />
        </View>
      </View>

      <Pressable
        style={[styles.primaryButton, { backgroundColor: theme.tint, opacity: submitting ? 0.6 : 1 }]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        <Text style={[styles.primaryLabel, { color: getContrastTextColor(theme.tint) }]}>
          {submitting ? 'Envoi…' : 'Recevoir le code'}
        </Text>
      </Pressable>

      <Link href="/login" style={[styles.link, { color: theme.tint }]}>
        Retour à la connexion
      </Link>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    gap: 20,
  },
  header: {
    gap: 8,
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
  },
  caption: {
    fontSize: 14,
    lineHeight: 20,
  },
  section: {
    padding: 22,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 16,
  },
  inputBlock: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
  },
  primaryButton: {
    borderRadius: 999,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryLabel: {
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  link: {
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '600',
  },
  hint: {
    textAlign: 'center',
    fontSize: 13,
  },
});
