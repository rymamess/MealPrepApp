import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { MealDisplayMode } from '@/services/mealDisplayModeStorage';

const OPTIONS: { mode: MealDisplayMode; label: string; description: string; icon: string }[] = [
  { mode: 'list', label: 'Liste', description: 'Une recette par ligne, grande photo', icon: 'view-agenda-outline' },
  { mode: 'grid', label: 'Grille', description: 'Deux recettes par ligne', icon: 'view-grid-outline' },
  { mode: 'compact', label: 'Compact', description: 'Petite vignette, plus de recettes à l\'écran', icon: 'view-list-outline' },
];

type Props = {
  mode: MealDisplayMode;
  onChange: (mode: MealDisplayMode) => void;
};

export function MealDisplayModeButton({ mode, onChange }: Props) {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const [open, setOpen] = useState(false);
  const current = OPTIONS.find((o) => o.mode === mode) ?? OPTIONS[0];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Affichage des recettes : ${current.label}`}
        hitSlop={8}
        style={[styles.button, { borderColor: theme.border, backgroundColor: theme.card }]}
        onPress={() => setOpen(true)}
      >
        <MaterialCommunityIcons name={current.icon as any} size={20} color={theme.text} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable
            style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={[styles.title, { color: theme.text }]}>Affichage</Text>
            {OPTIONS.map((option) => {
              const active = option.mode === mode;
              return (
                <Pressable
                  key={option.mode}
                  style={[styles.option, { borderColor: active ? theme.tint : theme.border }]}
                  onPress={() => {
                    onChange(option.mode);
                    setOpen(false);
                  }}
                >
                  <MaterialCommunityIcons name={option.icon as any} size={24} color={active ? theme.tint : theme.text} />
                  <View style={styles.optionText}>
                    <Text style={[styles.optionLabel, { color: theme.text }]}>{option.label}</Text>
                    <Text style={[styles.optionDescription, { color: `${theme.text}99` }]}>{option.description}</Text>
                  </View>
                  {active ? <MaterialCommunityIcons name="check" size={20} color={theme.tint} /> : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
    padding: 20,
    gap: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  optionLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  optionDescription: {
    fontSize: 12,
  },
});
