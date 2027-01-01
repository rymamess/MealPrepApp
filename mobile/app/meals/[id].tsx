import React, { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';

import { MealDetailContent } from '@/components/MealDetailContent';
import { fetchMealById } from '@/services/mealService';
import { Meal } from '@/types/Meal';

export default function MealDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [meal, setMeal] = useState<Meal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadMeal = async (mealId: string) => {
      try {
        const data = await fetchMealById(mealId);
        setMeal(data);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erreur lors de la récupération du repas';
        setError(message);
      } finally {
        setLoading(false);
      }
    };

    if (typeof id === 'string') {
      setLoading(true);
      setError(null);
      loadMeal(id);
    } else {
      setMeal(null);
      setError('Identifiant de recette invalide');
      setLoading(false);
    }
  }, [id]);

  return <MealDetailContent meal={meal} loading={loading} error={error} itemType="Meal" />;
}
