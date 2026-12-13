import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { MealDetailContent } from '@/components/MealDetailContent';
import { deleteUserMeal, getUserMeal } from '@/services/userMealService';
import { UserMeal } from '@/types/UserMeal';

export default function UserMealDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [meal, setMeal] = useState<UserMeal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadUserMeal = async (mealId: string) => {
      try {
        const data = await getUserMeal(mealId);
        setMeal(data);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Erreur lors de la récupération de la recette";
        setError(message);
      } finally {
        setLoading(false);
      }
    };

    if (typeof id === 'string') {
      setLoading(true);
      setError(null);
      loadUserMeal(id);
    } else {
      setMeal(null);
      setError('Identifiant de recette invalide');
      setLoading(false);
    }
  }, [id]);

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
