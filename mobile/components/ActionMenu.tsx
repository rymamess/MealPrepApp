import React, { useCallback, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export type MenuAction = {
  label: string;
  onPress: () => void;
  destructive?: boolean;
};

type MenuState = { title: string; actions: MenuAction[] } | null;

// Délai avant d'exécuter l'action : sur iOS, ouvrir une alerte ou une autre fenêtre pendant que
// celle-ci se ferme est ignoré.
const CLOSE_DELAY_MS = 250;

// Menu d'actions en fenêtre : se ferme en touchant à côté, sans bouton « Annuler ».
// (Une Alert iOS ne le permet pas.)
export function useActionMenu() {
  const [menu, setMenu] = useState<MenuState>(null);
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];

  const show = useCallback((title: string, actions: MenuAction[]) => setMenu({ title, actions }), []);
  const close = useCallback(() => setMenu(null), []);

  const run = (action: MenuAction) => {
    setMenu(null);
    setTimeout(action.onPress, CLOSE_DELAY_MS);
  };

  const element = (
    <Modal visible={menu !== null} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Fermer le menu">
        <Pressable
          style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={2}>
            {menu?.title}
          </Text>
          <View style={styles.actions}>
            {menu?.actions.map((action) => (
              <Pressable
                key={action.label}
                style={[styles.action, { borderColor: theme.border }]}
                onPress={() => run(action)}
              >
                <Text style={[styles.actionLabel, { color: action.destructive ? '#d64545' : theme.text }]}>
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );

  return { show, element };
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#00000066',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    gap: 14,
  },
  title: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  actions: { gap: 8 },
  action: {
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  actionLabel: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
});
