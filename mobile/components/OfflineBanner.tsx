import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

type Props = {
  // Date de la dernière synchro des données affichées (null = en ligne).
  savedAt: string | null;
  // Modifications faites hors-ligne et pas encore envoyées.
  pendingCount?: number;
  onRetry: () => void;
};

// Bandeau affiché quand les données viennent du cache local ; toucher = réessayer.
export function OfflineBanner({ savedAt, pendingCount = 0, onRetry }: Props) {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  if (savedAt === null && pendingCount === 0) return null;

  const date = savedAt
    ? new Date(savedAt).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <Pressable
      style={[styles.banner, { backgroundColor: `${theme.tint}22`, borderColor: theme.tint }]}
      onPress={onRetry}
      accessibilityLabel="Réessayer la synchronisation"
    >
      <MaterialCommunityIcons name="cloud-off-outline" size={18} color={theme.tint} />
      <Text style={[styles.text, { color: theme.text }]}>
        {savedAt !== null ? 'Hors-ligne' : 'Synchronisation en attente'}
        {date ? ` · données du ${date}` : ''}
        {pendingCount > 0 ? ` · ${pendingCount} modification${pendingCount > 1 ? 's' : ''} à envoyer` : ''}
      </Text>
      <Text style={{ color: theme.tint, fontWeight: '600' }}>Réessayer</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  text: { flex: 1, fontSize: 13 },
});
