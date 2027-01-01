import React, { useEffect, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const SPACING = 20;
const MIN_CARD_WIDTH = 200;
// Espacement vertical entre cartes selon l'affichage (compact : lignes plus serrées).
const COMPACT_SPACING = 10;

type MealGridProps<T> = {
  data: T[];
  loading: boolean;
  error?: string | null;
  renderItem: (item: T) => React.ReactElement;
  keyExtractor: (item: T, index: number) => string;
  refreshing?: boolean;
  onRefresh?: () => void;
  emptyState?: React.ReactNode;
  onRetry?: () => void;
  scrollToKey?: string;
  // Force le nombre de colonnes (ex. 2 pour la grille). Par défaut : selon la largeur de l'écran.
  columns?: number;
  // Largeur minimale d'une carte pour le calcul automatique des colonnes (défaut : 200).
  minCardWidth?: number;
  compact?: boolean;
};

export function MealGrid<T>({
  data,
  loading,
  error,
  renderItem,
  keyExtractor,
  refreshing = false,
  onRefresh,
  emptyState,
  onRetry,
  scrollToKey,
  columns,
  minCardWidth = MIN_CARD_WIDTH,
  compact = false,
}: MealGridProps<T>) {
  const { width } = useWindowDimensions();
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const listRef = useRef<FlatList<T | null>>(null);
  const scrolledKeyRef = useRef<string | undefined>(undefined);

  const numColumns = useMemo(() => {
    if (columns) return columns;
    return Math.max(1, Math.floor((width - SPACING) / (minCardWidth + SPACING)));
  }, [width, columns, minCardWidth]);

  const cardWidth = useMemo(() => {
    return (width - SPACING * (numColumns + 1)) / numColumns;
  }, [width, numColumns]);

  const dataWithPlaceholders = useMemo(() => {
    const remainder = data.length % numColumns;
    if (remainder === 0) return data as (T | null)[];

    const placeholders: (T | null)[] = Array(numColumns - remainder).fill(null);
    return [...data, ...placeholders];
  }, [data, numColumns]);

  useEffect(() => {
    if (!scrollToKey || loading || data.length === 0) return;
    if (scrolledKeyRef.current === scrollToKey) return;

    const index = dataWithPlaceholders.findIndex(
      (item, idx) => item != null && keyExtractor(item, idx) === scrollToKey
    );
    if (index === -1) return;

    scrolledKeyRef.current = scrollToKey;
    requestAnimationFrame(() => {
      listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
    });
  }, [scrollToKey, data, loading, dataWithPlaceholders, keyExtractor]);

  if (loading) {
    return (
      <View style={styles.feedbackContainer}>
        <ActivityIndicator size="large" color={theme.tint} />
        <Text style={[styles.feedbackText, { color: theme.text }]}>Chargement des recettes...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.feedbackContainer}>
        <Text style={[styles.feedbackTitle, { color: theme.text }]}>Une erreur est survenue</Text>
        <Text style={[styles.feedbackText, { color: theme.text }]}>{error}</Text>
        {onRetry && (
          <Pressable style={[styles.retryButton, { borderColor: theme.border }]} onPress={onRetry}>
            <Text style={[styles.retryLabel, { color: theme.tint }]}>Réessayer</Text>
          </Pressable>
        )}
      </View>
    );
  }

  if (data.length === 0 && emptyState) {
    return <View style={styles.feedbackContainer}>{emptyState}</View>;
  }

  return (
    <FlatList
      ref={listRef}
      key={`${numColumns}-${compact ? 'c' : 'n'}`}
      data={dataWithPlaceholders}
      keyExtractor={(item, index) => (item ? keyExtractor(item, index) : `placeholder-${index}`)}
      numColumns={numColumns}
      renderItem={({ item }) => {
        const wrapperStyle = [styles.cardWrapper, compact && { marginBottom: COMPACT_SPACING }, { width: cardWidth }];
        if (!item) {
          return <View style={wrapperStyle} />;
        }

        return <View style={wrapperStyle}>{renderItem(item)}</View>;
      }}
      contentContainerStyle={styles.listContent}
      columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
      showsVerticalScrollIndicator={false}
      onScrollToIndexFailed={(info) => {
        setTimeout(() => {
          listRef.current?.scrollToIndex({ index: info.index, animated: true, viewPosition: 0.5 });
        }, 100);
      }}
      refreshControl={
        onRefresh
          ? (
              <RefreshControl
                tintColor={theme.tint}
                colors={[theme.tint]}
                refreshing={refreshing}
                onRefresh={onRefresh}
              />
            )
          : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: SPACING,
    paddingBottom: SPACING * 2,
  },
  columnWrapper: {
    justifyContent: 'space-between',
  },
  cardWrapper: {
    marginBottom: SPACING,
  },
  feedbackContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 12,
  },
  feedbackTitle: {
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  feedbackText: {
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 4,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 999,
  },
  retryLabel: {
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
