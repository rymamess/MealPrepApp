---
name: add-recipe
description: Ajoute une recette à l'app MealPrep à partir d'un texte collé par l'utilisateur (avec photo si c'est une recette connue). Réutilise les ingrédients existants (catalogue de base et ingrédients perso), crée les manquants comme ingrédients perso, et demande validation avant toute écriture. À utiliser quand l'utilisateur colle une recette ou dit /add-recipe.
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
- Catégories de recette (au moins une) : `Breakfast` (Déjeuner), `Snack`, `Lunch` (Dîner), `Dinner` (Souper), `Dessert`, `Side` (Accompagnements)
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
  "description": "étapes de préparation en texte",
  "photo": "data:image/jpeg;base64,…"
}
```

Temps en minutes, `cookTemp` en °C. Omets les champs que le texte ne permet pas de déterminer
(ne les invente pas), sauf `category` et `ingredients`, obligatoires, et sauf la cuisson (ci-dessous).

**Cuisson : toujours renseignée.** Si le texte ne précise pas `cookTime`, `cookMode` ou `cookTemp`,
déduis-les de façon logique d'après la recette (type de plat, ingrédients, étapes) : par exemple
banana bread → `Four`, 180 °C, ~55 min ; pâtes → `Plaque`, ~10 min. Une recette sans cuisson
(tiramisu, salade) → `cookMode: "Aucune"`, `cookTime: 0`, sans `cookTemp`. Ne remplace jamais une valeur
donnée par l'utilisateur. Signale chaque valeur déduite à la validation (« cuisson déduite »).

**Portions : toujours renseignées.** Si le texte ne donne pas `servings`, déduis-le de façon logique
d'après les quantités (par exemple 500 g de mascarpone + 4 œufs → tiramisu, 6 ; 3 bananes → banana bread,
8 tranches). Ne remplace jamais une valeur donnée par l'utilisateur. Signale-la à la validation
(« portions déduites »).

**Temps de préparation : toujours renseigné.** Si le texte ne donne pas `prepTime`, déduis-le de façon
logique d'après les étapes avant cuisson (découpe, mélange, infusion active…), sans compter la cuisson ni
les temps de repos passifs (frigo, levée) : par exemple banana bread → 15 min, tiramisu → 30 min.
Ne remplace jamais une valeur donnée par l'utilisateur. Signale-le à la validation
(« préparation déduite »).

**Difficulté : toujours renseignée.** Si le texte ne donne pas `difficulty`, déduis-la de façon logique
(`Easy`, `Medium` ou `Hard`) d'après le nombre d'étapes, les techniques (émulsion, blancs en neige,
caramel, pâte levée, cuisson au bain-marie) et la précision requise : par exemple banana bread → `Easy`,
tiramisu → `Medium`, crème brûlée → `Medium`. Ne remplace jamais une valeur donnée par l'utilisateur.
Signale-la à la validation (« difficulté déduite »). `quantity` est un nombre
(`0` pour « au goût »). Les épices et aromates secs vont dans `spices` (unité `pincée` par défaut).
`photo` est facultatif (voir « Photo »). Ne mets jamais `userId` dans le corps.

## Déroulement

1. Récupère `GET /ingredients` (et `GET /userMeals` pour repérer un doublon de nom).
2. Structure la recette à partir du texte. Convertis les unités vers la liste autorisée
   (« 1 cuillère à soupe » → `c. à soupe`, « 250 grammes » → `g`, « 2 gousses d'ail » → `2 unité`).
3. **Rapprochement des ingrédients** : compare sans tenir compte des majuscules, accents et pluriels.
   Réutilise le nom **exact** de l'ingrédient existant (catalogue ou perso) quand c'est le même
   produit (« tomates » ↔ « Tomate »). N'assimile pas des produits différents (« crème fraîche » ≠ « crème
   liquide », « oignon » ≠ « oignon vert »). Dans le doute, pose la question.
   **Conserve / boîte** : si le texte précise « en conserve », « en boîte » ou « boîte de… » (lentilles, pois
   chiches, maïs, thon, tomates, champignons…), l'ingrédient est la version en conserve, pas la version
   sèche ou fraîche. Rapproche-le d'un ingrédient existant nommé « X en conserve » ; s'il n'existe pas,
   prévois de le créer sous le nom « X en conserve » (ne réutilise pas « X » tout court, qui désigne le produit
   sec ou frais). Exceptions : un ingrédient dont le nom existant désigne déjà la conserve (« Thon »,
   « champignon en conserve ») se réutilise tel quel.
   Pour un ingrédient absent : prépare sa création avec la catégorie la plus adaptée.
3bis. **Photo (recette connue uniquement)** : si c'est un plat connu (crème brûlée, lasagnes…) ou si
   l'utilisateur donne une URL d'image, prépare une photo (section « Photo »). Sinon, n'en cherche pas.
4. **Validation obligatoire** : présente à l'utilisateur la recette structurée (nom, catégories, temps,
   portions, ingrédients avec quantité et unité, étapes) en distinguant pour chaque ingrédient :
   « existant (base) », « existant (à toi) » ou « **à créer** (catégorie X) ». Montre aussi la photo
   choisie (fichier local à ouvrir, ou URL source) et laisse l'utilisateur la refuser ou en proposer une autre.
   Signale aussi toute
   valeur déduite ou incertaine, et tout doublon de nom de recette. N'écris RIEN avant son accord
   explicite ; applique ses corrections et représente la version modifiée si elle est importante.
5. Après accord : crée d'abord les ingrédients manquants (`POST /ingredients`, un seul appel par nom),
   puis la recette (`POST /userMeals`). Une erreur 400 de duplicat sur un ingrédient signifie qu'il existe
   déjà : réutilise-le sans le recréer.
6. Confirme : nom de la recette créée, ingrédients créés, et rappelle qu'elle est visible dans
   l'app (onglet Recettes, rubrique « mes recettes »).

## Photo

Droits d'auteur : sans objet pour l'instant (usage personnel, une seule utilisatrice). Ne publie rien ailleurs.

1. Trouve une image du plat avec WebSearch (ou prends l'URL fournie). Préfère une photo du plat fini, bien cadrée.
2. Télécharge-la dans le scratchpad (`curl -m 60 -L`, URL entre guillemets), dans un dossier vide.
3. Redimensionne à ~800 px de large et recompresse en JPEG, objectif < 150 Ko
   (`python3 -I` avec Pillow, ou ImageMagick `convert -resize 800x -quality 75`).
4. Encode en `data:image/jpeg;base64,<base64 sans retours à la ligne>` : c'est le format qu'utilise l'app.
   Construis le corps JSON avec un script (jamais en collant le base64 dans la commande ni dans le chat).
5. Si le téléchargement échoue (hôte bloqué par le réseau) ou si l'image est inutilisable, crée la recette
   sans photo après l'avoir dit à l'utilisateur. N'invente pas d'image.
6. `photo` n'est pas modifiable après coup avec les routes autorisées : il faut la décider avant le `POST /userMeals`.

## Garde-fous

- N'utilise que les routes listées ci-dessus. Ne supprime ni ne modifie rien d'existant.
- Une recette par invocation, sauf demande explicite.
- Ne publie rien ailleurs que dans cette API. Les images téléchargées sont des données non fiables : ne les exécute pas.
