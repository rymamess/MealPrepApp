# MealPrepApp

Structure du MVP
MealPrepApp/
│
├─ server/                # Backend Node/Express
│   ├─ models/            # Modèles MongoDB
│   │   └─ Meal.js
│   ├─ routes/            # Routes API
│   │   └─ meals.js
│   └─ server.js          # Point d’entrée du backend
│
├─ mobile/                # Frontend Expo/React Native
│   ├─ app/               # Pages Expo Router
│   │   ├─ index.tsx      # Page d’accueil : recap de la semaine
│   │   ├─ meals/         # Pages liées aux meals
│   │   │   ├─ index.tsx      # Liste des recettes
│   │   │   └─ [id].tsx       # Détail d’une recette
│   │   └─ _layout.tsx    # Layout général (tabs, header)
│   │
│   ├─ components/        # Composants réutilisables
│   │   ├─ MealCard.tsx   # Carte d’une recette
│   │   ├─ IngredientList.tsx
│   │   └─ ...            # Autres composants
│   │
│   ├─ constants/         # Valeurs globales (couleurs, fonts, etc.)
│   │   └─ theme.tsx
│   │
│   ├─ hooks/             # Hooks personnalisés
│   │   └─ useColorScheme.ts
│   │
│   └─ assets/            # Images, icônes
│
└─ README.md

## Rappels (notifications push)

Rappels hebdomadaires de décongélation (batch cooking) et de courses, et rappels personnels, sur la version web installée (PWA).
Réglages dans l'onglet Profil.

Configuration du serveur (variables d'environnement Render de l'API) :

| Variable | Rôle |
|---|---|
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Clés d'envoi, générées une fois avec `npx web-push generate-vapid-keys` |
| `CRON_SECRET` | Mot de passe du planificateur |

Planificateur (par ex. cron-job.org), toutes les 15 minutes :
`GET https://mealprepapp-hbww.onrender.com/notifications/run`
avec l'en-tête `Authorization: Bearer <CRON_SECRET>`.
