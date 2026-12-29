import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useConnectivity } from '@/contexts/ConnectivityContext';

const BANNER_BG = '#f59e0b';
const BANNER_FG = '#1f1300';

const formatLastOnline = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : null;

// Bannière globale en haut de l'écran (sous la barre d'état), affichée tant que le serveur est
// injoignable. Elle occupe la zone de la barre d'état : voir AppShell dans app/_layout.tsx, qui
// annule alors l'inset du haut pour le reste de l'app. Toucher = réessayer.
export function OfflineBanner() {
  const { isOffline, lastOnlineAt, pendingCount, retry } = useConnectivity();
  const insets = useSafeAreaInsets();
  if (!isOffline) return null;

  const date = formatLastOnline(lastOnlineAt);
  return (
    <Pressable
      style={[styles.banner, { paddingTop: insets.top + 6 }]}
      onPress={retry}
      accessibilityRole="button"
      accessibilityLabel="Hors-ligne, toucher pour réessayer"
    >
      <View style={styles.row}>
        <MaterialCommunityIcons name="cloud-off-outline" size={16} color={BANNER_FG} />
        <Text style={styles.text} numberOfLines={2}>
          Hors-ligne
          {date ? ` · dernière synchro ${date}` : ''}
          {pendingCount > 0 ? ` · ${pendingCount} modification${pendingCount > 1 ? 's' : ''} à envoyer` : ''}
        </Text>
        <Text style={styles.retry}>Réessayer</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: BANNER_BG, paddingBottom: 6, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { flex: 1, color: BANNER_FG, fontSize: 12.5, fontWeight: '600' },
  retry: { color: BANNER_FG, fontSize: 12.5, fontWeight: '800', textDecorationLine: 'underline' },
});
