export type Store = {
  _id: string;
  userId: string;
  name: string;
};

export type UserCategory = {
  _id: string;
  userId: string;
  name: string;
  color: string;
  icon: string;
};

export type CategoryStoreDefault = {
  _id: string;
  userId: string;
  category: string;
  store: string;
};

export type IngredientPreference = {
  _id: string;
  userId: string;
  ingredientName: string;
  ingredientNameLower: string;
  store: string | null;
  category: string | null;
  // null/absent = pas de réglage (défaut). 'never' = jamais dans la liste, 'pantry' = en réserve.
  mode?: IngredientMode | null;
  // Viande ou poisson qui ne passe pas par le congélateur.
  neverFrozen?: boolean;
  // Exclusion par défaut (ex. eau), pas encore un réglage enregistré.
  isDefault?: boolean;
};

export type IngredientMode = 'normal' | 'pantry' | 'never';
