import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { DateField } from '@/components/DateField';
import { Colors } from '@/constants/theme';
import { periodLengthDays, usePlanningPeriod } from '@/contexts/PlanningPeriodContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { formatISODate } from '@/utils/week';

type Props = {
  periodStart: string;
  periodEnd: string;
  onChangeStart: (value: string) => void;
  onChangeEnd: (value: string) => void;
};

export function PeriodPicker({ periodStart, periodEnd, onChangeStart, onChangeEnd }: Props) {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const isPast = periodEnd < formatISODate(new Date());
  const { defaultLengthDays, shiftPeriod, resetToDefaultLength } = usePlanningPeriod();
  const length = periodLengthDays(periodStart, periodEnd);

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Pressable
          style={[styles.arrow, { borderColor: theme.border }]}
          onPress={() => shiftPeriod(-1)}
          hitSlop={6}
          accessibilityLabel="Période précédente"
        >
          <MaterialCommunityIcons name="chevron-left" size={26} color={theme.tint} />
        </Pressable>
        <View style={styles.field}>
          <DateField label="Du" value={periodStart} onChange={(v) => v && onChangeStart(v)} />
        </View>
        <View style={styles.field}>
          <DateField label="Au" value={periodEnd} onChange={(v) => v && onChangeEnd(v)} />
        </View>
        <Pressable
          style={[styles.arrow, { borderColor: theme.border }]}
          onPress={() => shiftPeriod(1)}
          hitSlop={6}
          accessibilityLabel="Période suivante"
        >
          <MaterialCommunityIcons name="chevron-right" size={26} color={theme.tint} />
        </Pressable>
      </View>
      {length !== defaultLengthDays ? (
        <Pressable onPress={resetToDefaultLength} hitSlop={6}>
          <Text style={[styles.lengthNote, { color: theme.tint }]}>
            Durée personnalisée ({length} j) · revenir à {defaultLengthDays} j
          </Text>
        </Pressable>
      ) : null}
      {isPast ? (
        <Text style={[styles.warning, { color: theme.text }]}>⚠️ Cette période est déjà passée.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  arrow: {
    width: 36,
    height: 50,
    borderWidth: 1,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lengthNote: {
    fontSize: 13,
    fontWeight: '600',
  },
  field: {
    flex: 1,
  },
  warning: {
    fontSize: 13,
    fontWeight: '600',
  },
});
