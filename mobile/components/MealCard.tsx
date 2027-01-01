import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { MealDisplayMode } from '@/services/mealDisplayModeStorage';
import { Meal, MEAL_CATEGORY_LABELS } from '@/types/Meal';
import { difficultyLabel, formatMealSummary, formatPrepCook } from '@/utils/mealFormat';

type Props = {
  meal: Meal;
  onPress?: () => void;
  // Appui long : actions secondaires (modifier / supprimer) dans les affichages sans pied de carte.
  onLongPress?: () => void;
  // Pied de carte (actions), affiché uniquement dans l'affichage « liste ».
  footer?: React.ReactNode;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  variant?: MealDisplayMode;
};

export const MealCard: React.FC<Props> = ({
  meal,
  onPress,
  onLongPress,
  footer,
  isFavorite,
  onToggleFavorite,
  variant = 'list',
}) => {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];

  const handlePress = () => {
    if (onPress) {
      onPress();
      return;
    }

    router.push(`/meals/${meal._id}`);
  };

  const heart = onToggleFavorite ? (
    <Pressable
      style={variant === 'compact' ? styles.compactHeart : styles.favoriteButton}
      onPress={onToggleFavorite}
      hitSlop={8}
      accessibilityLabel={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
    >
      <MaterialCommunityIcons
        name={isFavorite ? 'heart' : 'heart-outline'}
        size={variant === 'compact' ? 22 : 20}
        color={isFavorite ? '#ef4444' : variant === 'compact' ? `${theme.text}99` : '#ffffff'}
      />
    </Pressable>
  ) : null;

  const photo = meal.photo ? (
    <Image source={{ uri: meal.photo }} style={styles.photoFill} />
  ) : (
    <View style={[styles.photoFill, styles.photoPlaceholder, { backgroundColor: `${theme.text}12` }]}>
      <MaterialCommunityIcons name="silverware-fork-knife" size={variant === 'compact' ? 24 : 32} color={`${theme.text}44`} />
    </View>
  );

  if (variant === 'compact') {
    const summary = formatMealSummary(meal);
    return (
      <Pressable
        style={[styles.compactRow, { backgroundColor: theme.card, borderColor: theme.border }]}
        android_ripple={{ color: `${theme.tint}33` }}
        onPress={handlePress}
        onLongPress={onLongPress}
      >
        <View style={styles.compactThumb}>{photo}</View>
        <View style={styles.compactInfo}>
          <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
            {meal.name}
          </Text>
          {summary ? (
            <Text style={[styles.meta, { color: theme.text }]} numberOfLines={1}>
              {summary}
            </Text>
          ) : null}
        </View>
        {heart}
      </Pressable>
    );
  }

  if (variant === 'grid') {
    const summary = formatMealSummary(meal);
    return (
      <Pressable
        style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
        android_ripple={{ color: `${theme.tint}33` }}
        onPress={handlePress}
        onLongPress={onLongPress}
      >
        <View style={styles.gridImageWrapper}>
          {photo}
          {heart}
        </View>
        <View style={styles.gridInfo}>
          <Text style={[styles.name, styles.gridName, { color: theme.text }]} numberOfLines={2}>
            {meal.name}
          </Text>
          {summary ? (
            <Text style={[styles.meta, { color: theme.text }]} numberOfLines={1}>
              {summary}
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
      android_ripple={{ color: `${theme.tint}33` }}
      onPress={handlePress}
      onLongPress={onLongPress}
    >
      <View style={styles.imageWrapper}>
        {photo}
        {heart}
      </View>
      <View style={styles.info}>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
          {meal.name}
        </Text>
        <Text style={[styles.meta, { color: theme.text }]} numberOfLines={1}>
          {formatPrepCook(meal.prepTime, meal.cookTime)}
        </Text>
        {difficultyLabel(meal.difficulty) ? (
          <Text style={[styles.tag, { color: theme.text }]}>{difficultyLabel(meal.difficulty)}</Text>
        ) : null}
        {meal.category?.length ? (
          <Text style={[styles.meta, { color: theme.text }]} numberOfLines={1}>
            {meal.category.map((c) => MEAL_CATEGORY_LABELS[c]).join(' • ')}
          </Text>
        ) : null}
      </View>
      {footer ? <View style={[styles.footer, { borderTopColor: theme.border }]}>{footer}</View> : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
  },
  imageWrapper: {
    position: 'relative',
    height: 160,
  },
  gridImageWrapper: {
    position: 'relative',
    aspectRatio: 1,
  },
  photoFill: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  favoriteButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  info: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  gridInfo: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
  },
  // Réserve toujours 2 lignes pour que toutes les cartes de la grille aient la même hauteur.
  gridName: {
    lineHeight: 21,
    minHeight: 42,
  },
  meta: {
    fontSize: 12,
    opacity: 0.7,
  },
  tag: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    opacity: 0.8,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 16,
    padding: 8,
  },
  compactThumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
    overflow: 'hidden',
  },
  compactInfo: {
    flex: 1,
    gap: 4,
  },
  compactHeart: {
    padding: 6,
  },
});
