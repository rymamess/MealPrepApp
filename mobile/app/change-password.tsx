import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Alert } from '@/utils/alert';
import { useRouter } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { changePasswordRequest } from '@/services/authService';
import { getContrastTextColor } from '@/utils/color';

const MIN_PASSWORD_LENGTH = 8;

export default function ChangePasswordScreen() {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const router = useRouter();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert('Erreur', 'Tous les champs sont requis');
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      Alert.alert('Erreur', `Le nouveau mot de passe doit faire au moins ${MIN_PASSWORD_LENGTH} caractères`);
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Erreur', 'Les deux nouveaux mots de passe ne correspondent pas');
      return;
    }
    if (newPassword === currentPassword) {
      Alert.alert('Erreur', "Le nouveau mot de passe doit être différent de l'actuel");
      return;
    }

    try {
      setSubmitting(true);
      await changePasswordRequest(currentPassword, newPassword);
      Alert.alert('Mot de passe modifié', 'Ton mot de passe a bien été mis à jour.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err) {
      Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de changer le mot de passe');
    } finally {
      setSubmitting(false);
    }
  };

  const renderField = (label: string, value: string, onChange: (v: string) => void) => (
    <View style={styles.inputBlock}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      <TextInput
        style={[styles.input, { borderColor: theme.border, color: theme.text }]}
        placeholder="••••••••"
        placeholderTextColor={`${theme.text}55`}
        value={value}
        onChangeText={onChange}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
      <View style={[styles.section, { backgroundColor: theme.card, borderColor: theme.border }]}>
        {renderField('Mot de passe actuel', currentPassword, setCurrentPassword)}
        {renderField('Nouveau mot de passe', newPassword, setNewPassword)}
        {renderField('Confirmer le nouveau mot de passe', confirmPassword, setConfirmPassword)}
      </View>

      <Text style={[styles.hint, { color: `${theme.text}99` }]}>
        Au moins {MIN_PASSWORD_LENGTH} caractères.
      </Text>

      <Pressable
        style={[styles.primaryButton, { backgroundColor: theme.tint, opacity: submitting ? 0.6 : 1 }]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        <Text style={[styles.primaryLabel, { color: getContrastTextColor(theme.tint) }]}>
          {submitting ? 'Enregistrement…' : 'Enregistrer'}
        </Text>
      </Pressable>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  container: {
    padding: 24,
    gap: 20,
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
  hint: {
    fontSize: 13,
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
});
