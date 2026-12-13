import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { forgotPasswordRequest, resetPasswordRequest } from '@/services/authService';
import { getContrastTextColor } from '@/utils/color';

const MIN_PASSWORD_LENGTH = 8;

export default function ResetPasswordScreen() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const router = useRouter();
  const { email = '' } = useLocalSearchParams<{ email?: string }>();

  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);

  const handleSubmit = async () => {
    if (code.trim().length !== 6) {
      Alert.alert('Erreur', 'Le code contient 6 chiffres');
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      Alert.alert('Erreur', `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères`);
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas');
      return;
    }
    try {
      setSubmitting(true);
      await resetPasswordRequest(email, code.trim(), newPassword);
      Alert.alert('Mot de passe modifié', 'Tu peux maintenant te connecter.', [
        { text: 'OK', onPress: () => router.replace('/login') },
      ]);
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de réinitialiser le mot de passe');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    try {
      setResending(true);
      await forgotPasswordRequest(email);
      Alert.alert('Code renvoyé', 'Si un compte existe, un nouveau code vient d\'être envoyé.');
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : "Impossible d'envoyer le code");
    } finally {
      setResending(false);
    }
  };

  return (
    <ThemedView safeTop style={styles.container}>
      <View style={styles.header}>
        <Text style={[styles.heading, { color: theme.text }]}>Nouveau mot de passe</Text>
        <Text style={[styles.caption, { color: `${theme.text}99` }]}>
          Si un compte existe pour {email}, un code à 6 chiffres vient d&apos;être envoyé (valable 15 minutes).
        </Text>
      </View>

      <View style={[styles.section, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={styles.inputBlock}>
          <Text style={[styles.label, { color: theme.text }]}>Code reçu par e-mail</Text>
          <TextInput
            style={[styles.input, { borderColor: theme.border, color: theme.text }]}
            placeholder="123456"
            placeholderTextColor={`${theme.text}55`}
            value={code}
            onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
          />
        </View>
        <View style={styles.inputBlock}>
          <Text style={[styles.label, { color: theme.text }]}>Nouveau mot de passe</Text>
          <TextInput
            style={[styles.input, { borderColor: theme.border, color: theme.text }]}
            placeholder={`Au moins ${MIN_PASSWORD_LENGTH} caractères`}
            placeholderTextColor={`${theme.text}55`}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
        <View style={styles.inputBlock}>
          <Text style={[styles.label, { color: theme.text }]}>Confirmer le mot de passe</Text>
          <TextInput
            style={[styles.input, { borderColor: theme.border, color: theme.text }]}
            placeholder="••••••••"
            placeholderTextColor={`${theme.text}55`}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      </View>

      <Pressable
        style={[styles.primaryButton, { backgroundColor: theme.tint, opacity: submitting ? 0.6 : 1 }]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        <Text style={[styles.primaryLabel, { color: getContrastTextColor(theme.tint) }]}>
          {submitting ? 'Enregistrement…' : 'Réinitialiser'}
        </Text>
      </Pressable>

      <Pressable onPress={handleResend} disabled={resending}>
        <Text style={[styles.link, { color: theme.tint, opacity: resending ? 0.6 : 1 }]}>
          {resending ? 'Envoi…' : 'Renvoyer le code'}
        </Text>
      </Pressable>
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
