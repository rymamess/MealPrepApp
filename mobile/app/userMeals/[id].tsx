import React, { useCallback, useRef, useState } from 'react';
import {  } from 'react-native';

import { Alert } from '@/utils/alert';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';

import { MealDetailContent } from '@/components/MealDetailContent';
import { deleteUserMeal, getUserMeal } from '@/services/userMealService';
import { UserMeal } from '@/types/UserMeal';

export default function UserMealDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [meal, setMeal] = useState<UserMeal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hasLoadedRef = useRef(false);

  // Recharge à chaque retour sur l'écran (ex. après une modification) pour afficher les données à jour.
  useFocusEffect(
    useCallback(() => {
      if (typeof id !== 'string') {
        setMeal(null);
        setError('Identifiant de recette invalide');
        setLoading(false);
        return;
      }
      let cancelled = false;
      // Spinner uniquement au premier chargement, pour éviter un clignotement au retour.
      if (!hasLoadedRef.current) setLoading(true);
      setError(null);
      getUserMeal(id)
        .then((data) => {
          if (cancelled) return;
          setMeal(data);
          hasLoadedRef.current = true;
        })
        .catch((err) => {
          if (cancelled) return;
          setError(err instanceof Error ? err.message : "Erreur lors de la récupération de la recette");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }, [id]),
  );

  const handleEdit = () => {
    if (typeof id === 'string') router.push({ pathname: '/userMeals/edit/[id]', params: { id } });
  };

  const handleDelete = () => {
    if (typeof id !== 'string') return;
    Alert.alert('Supprimer la recette', 'Cette action est définitive. Supprimer cette recette ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteUserMeal(id);
            router.back();
          } catch (err) {
            Alert.alert('Erreur', err instanceof Error ? err.message : 'Impossible de supprimer la recette');
          }
        },
      },
    ]);
  };

  return (
    <MealDetailContent
      meal={meal}
      loading={loading}
      error={error}
      itemType="UserMeal"
      onEdit={handleEdit}
      onDelete={handleDelete}
    />
  );
}
