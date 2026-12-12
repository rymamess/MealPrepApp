---
name: add-recipe
description: Ajoute une recette à l'app MealPrep à partir d'un texte collé par l'utilisateur. Réutilise les ingrédients existants (catalogue de base et ingrédients perso), crée les manquants comme ingrédients perso, et demande validation avant toute écriture. À utiliser quand l'utilisateur colle une recette ou dit /add-recipe.
---

# Ajouter une recette

L'utilisateur colle une recette en texte libre (souvent en français). Tu la structures, tu la
fais valider, puis tu l'enregistres via l'API du backend.

## API

- Base : `https://mealprepapp-hbww.onrender.com` (backend Render, plan gratuit : le premier appel
  peut prendre 50 s ou plus. Utilise `curl -m 120` et réessaie une fois avant de conclure à une panne.)
- Authentification : en-tête `x-api-key`. La vraie clé est injectée par le proxy de l'environnement
  (secret réseau) : envoie toujours une valeur factice, `-H "x-api-key: placeholder"`. Ne demande
  jamais la clé à l'utilisateur et ne l'affiche jamais.
- Si la réponse est 401 : la clé n'est pas configurée (Render : `IMPORT_API_KEY` et `IMPORT_USER_EMAIL`,
  puis secret réseau sur l'environnement), dis-le et arrête-toi.
- Routes autorisées avec la clé (aucune autre) :
  - `GET /ingredients` → `[{ itemType: "Ingredient" | "UserIngredient", itemId, name, category, isFavorite }]`
    (catalogue de base + ingrédients perso de l'utilisateur)
  - `POST /ingredients` `{ name, category }` → crée un ingrédient **perso** (jamais dans le catalogue)
  - `GET /userMeals` → recettes existantes (pour détecter un doublon par nom)
  - `POST /userMeals` → crée la recette

## Valeurs autorisées (listes fermées)

- Unités : `g`, `kg`, `ml`, `l`, `unité`, `c. à soupe`, `c. à café`, `pincée`, `tasse`, `au goût`
- Catégories d'ingrédient : `Meat`, `Seafood`, `Dairy`, `Vegetables`, `Fruits`, `Grains`, `Spices`, `Condiments`, `Other`
- Catégories de recette (au moins une) : `Breakfast`, `Snack`, `Lunch`, `Dinner`, `Dessert`
- `cookMode` : `Plaque` (défaut), `Four`, `Airfryer`, `Micro-ondes`, `Grill`, `Aucune`
- `difficulty` : `Easy`, `Medium`, `Hard`

## Corps de `POST /userMeals`

```json
{
  "name": "…",
  "category": ["Dinner"],
  "prepTime": 15, "cookTime": 30, "cookMode": "Four", "cookTemp": 180,
  "difficulty": "Easy", "servings": 4,
  "ingredients": [{ "name": "…", "quantity": 2, "unit": "unité", "category": "Vegetables" }],
  "spices": [{ "name": "…", "quantity": 1, "unit": "pincée", "category": "Spices" }],
  "description": "étapes de préparation en texte"
}
```

Temps en minutes, `cookTemp` en °C. Omets les champs que le texte ne permet pas de déterminer
(ne les invente pas), sauf `category` et `ingredients`, obligatoires. `quantity` est un nombre
(`0` pour « au goût »). Les épices et aromates secs vont dans `spices` (unité `pincée` par défaut).
Ne mets jamais `userId` dans le corps.

## Déroulement

1. Récupère `GET /ingredients` (et `GET /userMeals` pour repérer un doublon de nom).
2. Structure la recette à partir du texte. Convertis les unités vers la liste autorisée
   (« 1 cuillère à soupe » → `c. à soupe`, « 250 grammes » → `g`, « 2 gousses d'ail » → `2 unité`).
3. **Rapprochement des ingrédients** : compare sans tenir compte des majuscules, accents et pluriels.
   Réutilise le nom **exact** de l'ingrédient existant (catalogue ou perso) quand c'est le même
   produit (« tomates » ↔ « Tomate »). N'assimile pas des produits différents (« crème fraîche » ≠ « crème
   liquide », « oignon » ≠ « oignon vert »). Dans le doute, pose la question.
   Pour un ingrédient absent : prépare sa création avec la catégorie la plus adaptée.
4. **Validation obligatoire** : présente à l'utilisateur la recette structurée (nom, catégories, temps,
   portions, ingrédients avec quantité et unité, étapes) en distinguant pour chaque ingrédient :
   « existant (base) », « existant (à toi) » ou « **à créer** (catégorie X) ». Signale aussi toute
   valeur déduite ou incertaine, et tout doublon de nom de recette. N'écris RIEN avant son accord
   explicite ; applique ses corrections et représente la version modifiée si elle est importante.
5. Après accord : crée d'abord les ingrédients manquants (`POST /ingredients`, un seul appel par nom),
   puis la recette (`POST /userMeals`). Une erreur 400 de duplicat sur un ingrédient signifie qu'il existe
   déjà : réutilise-le sans le recréer.
6. Confirme : nom de la recette créée, ingrédients créés, et rappelle qu'elle est visible dans
   l'app (onglet Recettes, rubrique « mes recettes »).

## Garde-fous

- N'utilise que les routes listées ci-dessus. Ne supprime ni ne modifie rien d'existant.
- Une recette par invocation, sauf demande explicite.
- Ne publie rien ailleurs que dans cette API.
