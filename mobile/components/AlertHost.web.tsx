import React, { useSyncExternalStore } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type AlertButton } from 'react-native';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { closeAlert, currentAlert, subscribeAlerts } from '@/utils/alert.web';
import { getContrastTextColor } from '@/utils/color';

// Rouge lisible sur les fonds clair et sombre.
const RED = '#d64545';

/** Affiche les `Alert.alert` de la version web. Monté seulement quand il y a un dialogue, pour passer devant les autres. */
export function AlertHost() {
  const theme = Colors[useColorScheme() ?? 'light'];
  const alert = useSyncExternalStore(subscribeAlerts, currentAlert);
  if (!alert) return null;

  const cancel = alert.buttons.find((b) => b.style === 'cancel');
  const actions = [...alert.buttons.filter((b) => b !== cancel), ...(cancel ? [cancel] : [])];
  const press = (button?: AlertButton) => {
    closeAlert();
    // Appelé dans le même geste : l'ouverture de la caméra ou de la galerie reste autorisée par le navigateur.
    button?.onPress?.();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => press(cancel)}>
      <View style={styles.backdrop}>
        {/* Toucher à côté annule, seulement s'il existe un choix « Annuler ». */}
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Fermer" onPress={cancel ? () => press(cancel) : undefined} />
        <View accessibilityRole="alert" style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={[styles.title, { color: theme.text }]}>{alert.title}</Text>
            {alert.message ? <Text style={[styles.message, { color: `${theme.text}cc` }]}>{alert.message}</Text> : null}
            {actions.map((button, index) => {
              const primary = button.style !== 'cancel' && button.style !== 'destructive';
              const color = primary ? getContrastTextColor(theme.tint) : button.style === 'destructive' ? RED : theme.text;
              return (
                <Pressable
                  key={index}
                  accessibilityRole="button"
                  onPress={() => press(button)}
                  style={[styles.button, { borderColor: primary ? theme.tint : theme.border, backgroundColor: primary ? theme.tint : 'transparent' }]}
                >
                  <Text style={[styles.label, { color }]}>{button.text ?? 'OK'}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: '#00000088', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 340, maxHeight: '90%', borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  content: { padding: 18, gap: 10 },
  title: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  message: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  button: { borderWidth: 1, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  label: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
});
