import mongoose from "mongoose";
import dotenv from "dotenv";
import Meal, { UNITS, COOK_MODES } from "../models/Meal.js";
import { INGREDIENT_CATEGORIES } from "../models/Ingredient.js";

dotenv.config();

const APPLY = process.argv.includes("--apply");

// Recettes classiques et basiques pour enrichir l'onglet "Explorer".
// Format conforme au schéma actuel de Meal (server/models/Meal.js).
const SEED_MEALS = [
  // ---------- Breakfast ----------
  {
    name: "Pancakes moelleux",
    photo: "https://upload.wikimedia.org/wikipedia/commons/4/40/Foodiesfeed.com_pouring-honey-on-pancakes-with-walnuts.jpg",
    category: "Breakfast",
    prepTime: 15,
    cookTime: 15,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Farine", quantity: 250, unit: "g", category: "Grains" },
      { name: "Lait", quantity: 300, unit: "ml", category: "Dairy" },
      { name: "Œufs", quantity: 2, unit: "unité", category: "Dairy" },
      { name: "Beurre", quantity: 40, unit: "g", category: "Dairy" },
      { name: "Sucre", quantity: 30, unit: "g", category: "Other" },
    ],
    spices: [
      { name: "Levure chimique", quantity: 2, unit: "c. à café", category: "Other" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Mélanger la farine, le sucre, la levure et le sel. Ajouter le lait, les œufs battus et le beurre fondu, fouetter jusqu'à obtenir une pâte lisse. Cuire à la poêle 2 à 3 minutes de chaque côté jusqu'à ce que des bulles apparaissent en surface, puis retourner. Servir avec sirop d'érable ou fruits frais.",
  },
  {
    name: "Œufs brouillés crémeux",
    photo: "https://upload.wikimedia.org/wikipedia/commons/4/47/Scrambled_eggs_with_basil.jpg",
    category: "Breakfast",
    prepTime: 5,
    cookTime: 5,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 2,
    ingredients: [
      { name: "Œufs", quantity: 4, unit: "unité", category: "Dairy" },
      { name: "Beurre", quantity: 20, unit: "g", category: "Dairy" },
      { name: "Crème 35%", quantity: 30, unit: "ml", category: "Dairy" },
    ],
    spices: [
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Ciboulette fraîche", quantity: 1, unit: "c. à soupe", category: "Spices" },
    ],
    description:
      "Battre les œufs avec la crème, le sel et le poivre. Faire fondre le beurre dans une poêle à feu doux, verser les œufs et remuer constamment à la spatule jusqu'à obtenir une texture crémeuse. Retirer du feu avant qu'ils ne soient complètement pris, parsemer de ciboulette et servir immédiatement.",
  },
  {
    name: "Porridge à l'avoine et fruits",
    photo: "https://upload.wikimedia.org/wikipedia/commons/d/d0/Swedish_cuisine-Oatmeal_with_cloudberry.jpg",
    category: "Breakfast",
    prepTime: 5,
    cookTime: 10,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 2,
    ingredients: [
      { name: "Avoine", quantity: 100, unit: "g", category: "Grains" },
      { name: "Lait", quantity: 400, unit: "ml", category: "Dairy" },
      { name: "Banane", quantity: 1, unit: "unité", category: "Fruits" },
    ],
    spices: [
      { name: "Cannelle", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Miel", quantity: 1, unit: "c. à soupe", category: "Condiments" },
    ],
    description:
      "Porter le lait à ébullition, ajouter l'avoine et cuire à feu doux 8 à 10 minutes en remuant régulièrement jusqu'à obtenir une texture crémeuse. Servir dans des bols, garnir de rondelles de banane, d'un filet de miel et d'une pincée de cannelle.",
  },

  // ---------- Snack ----------
  {
    name: "Houmous maison",
    photo: "https://upload.wikimedia.org/wikipedia/commons/9/90/Homemade_hummus_and_pita_03.jpg",
    category: "Snack",
    prepTime: 10,
    cookTime: 0,
    cookMode: "Aucune",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Pois chiches cuits", quantity: 400, unit: "g", category: "Other" },
      { name: "Tahini", quantity: 60, unit: "g", category: "Condiments" },
      { name: "Citron", quantity: 1, unit: "unité", category: "Fruits" },
      { name: "Ail", quantity: 1, unit: "unité", category: "Vegetables" },
    ],
    spices: [
      { name: "Huile d'olive", quantity: 3, unit: "c. à soupe", category: "Condiments" },
      { name: "Cumin", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Mixer les pois chiches, le tahini, le jus de citron, l'ail et le cumin jusqu'à obtenir une texture lisse, en ajoutant un peu d'eau si nécessaire. Assaisonner de sel, verser dans un bol et arroser d'huile d'olive avant de servir avec des crudités ou du pain pita.",
  },
  {
    name: "Guacamole frais",
    photo: "https://upload.wikimedia.org/wikipedia/commons/0/02/Guacamole_IMGP1256.jpg",
    category: "Snack",
    prepTime: 10,
    cookTime: 0,
    cookMode: "Aucune",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Avocats", quantity: 3, unit: "unité", category: "Fruits" },
      { name: "Tomate", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Oignon rouge", quantity: 0.5, unit: "unité", category: "Vegetables" },
      { name: "Citron vert", quantity: 1, unit: "unité", category: "Fruits" },
    ],
    spices: [
      { name: "Coriandre fraîche", quantity: 2, unit: "c. à soupe", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Piment de Cayenne", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Écraser la chair des avocats à la fourchette. Ajouter la tomate et l'oignon rouge finement coupés, le jus de citron vert et la coriandre ciselée. Assaisonner de sel et d'une pincée de piment, mélanger et servir aussitôt avec des tortillas ou des nachos.",
  },
  {
    name: "Barres tendres à l'avoine",
    photo: "https://upload.wikimedia.org/wikipedia/commons/7/74/Flapjacks.jpg",
    category: "Snack",
    prepTime: 15,
    cookTime: 20,
    cookMode: "Four",
    cookTemp: 180,
    difficulty: "Medium",
    servings: 8,
    ingredients: [
      { name: "Avoine", quantity: 200, unit: "g", category: "Grains" },
      { name: "Beurre", quantity: 80, unit: "g", category: "Dairy" },
      { name: "Miel", quantity: 100, unit: "g", category: "Condiments" },
      { name: "Canneberges séchées", quantity: 50, unit: "g", category: "Fruits" },
    ],
    spices: [
      { name: "Cannelle", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Préchauffer le four à 180°C. Faire fondre le beurre avec le miel, verser sur l'avoine et les canneberges, mélanger avec la cannelle et le sel. Presser fermement le mélange dans un moule carré tapissé de papier cuisson. Cuire 20 minutes jusqu'à ce que les bords soient dorés, laisser refroidir complètement avant de découper en barres.",
  },

  // ---------- Lunch ----------
  {
    name: "Salade César au poulet",
    photo: "https://upload.wikimedia.org/wikipedia/commons/3/38/Chicken_Caesar_Salad_-_Amo_2026-04-11.jpg",
    category: "Lunch",
    prepTime: 15,
    cookTime: 10,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 2,
    ingredients: [
      { name: "Poitrine de poulet", quantity: 2, unit: "unité", category: "Meat" },
      { name: "Laitue romaine", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Parmesan", quantity: 50, unit: "g", category: "Dairy" },
      { name: "Croûtons", quantity: 60, unit: "g", category: "Grains" },
    ],
    spices: [
      { name: "Huile d'olive", quantity: 2, unit: "c. à soupe", category: "Condiments" },
      { name: "Sauce César", quantity: 4, unit: "c. à soupe", category: "Condiments" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Assaisonner et cuire les poitrines de poulet à la poêle avec un filet d'huile jusqu'à cuisson complète, puis trancher. Déchirer la laitue romaine, la répartir dans les assiettes avec le poulet, les croûtons et le parmesan râpé. Napper de sauce César et poivrer avant de servir.",
  },
  {
    name: "Sandwich club au poulet",
    photo: "https://upload.wikimedia.org/wikipedia/commons/b/bd/Club-sandwich.jpg",
    category: "Lunch",
    prepTime: 15,
    cookTime: 10,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 2,
    ingredients: [
      { name: "Pain de mie", quantity: 6, unit: "unité", category: "Grains" },
      { name: "Poitrine de poulet", quantity: 1, unit: "unité", category: "Meat" },
      { name: "Bacon", quantity: 4, unit: "unité", category: "Meat" },
      { name: "Tomate", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Laitue", quantity: 4, unit: "unité", category: "Vegetables" },
    ],
    spices: [
      { name: "Mayonnaise", quantity: 3, unit: "c. à soupe", category: "Condiments" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Griller le pain de mie. Cuire la poitrine de poulet à la poêle et la trancher, faire cuire le bacon jusqu'à ce qu'il soit croustillant. Tartiner le pain de mayonnaise, superposer poulet, bacon, tomate et laitue entre les tranches grillées. Couper en triangles et maintenir avec des cure-dents avant de servir.",
  },
  {
    name: "Quiche lorraine",
    photo: "https://upload.wikimedia.org/wikipedia/commons/3/34/Quiche_lorraine_01.JPG",
    category: "Lunch",
    prepTime: 20,
    cookTime: 35,
    cookMode: "Four",
    cookTemp: 190,
    difficulty: "Medium",
    servings: 6,
    ingredients: [
      { name: "Pâte brisée", quantity: 1, unit: "unité", category: "Grains" },
      { name: "Œufs", quantity: 4, unit: "unité", category: "Dairy" },
      { name: "Crème 35%", quantity: 200, unit: "ml", category: "Dairy" },
      { name: "Lait", quantity: 100, unit: "ml", category: "Dairy" },
      { name: "Bacon", quantity: 150, unit: "g", category: "Meat" },
      { name: "Fromage gruyère", quantity: 100, unit: "g", category: "Dairy" },
    ],
    spices: [
      { name: "Muscade", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Préchauffer le four à 190°C. Foncer un moule avec la pâte brisée et piquer le fond à la fourchette. Faire revenir le bacon, le répartir sur la pâte avec le gruyère râpé. Battre les œufs avec la crème, le lait, la muscade, le sel et le poivre, puis verser sur la garniture. Cuire 35 minutes jusqu'à ce que la quiche soit dorée et prise au centre.",
  },
  {
    name: "Salade de riz aux légumes",
    photo: "https://upload.wikimedia.org/wikipedia/commons/d/df/Rice_salad_with_balsamic_cream_and_black_sesame_%287581872284%29.jpg",
    category: "Lunch",
    prepTime: 15,
    cookTime: 15,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Riz", quantity: 200, unit: "g", category: "Grains" },
      { name: "Poivron", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Concombre", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Tomates cerises", quantity: 150, unit: "g", category: "Vegetables" },
      { name: "Maïs", quantity: 100, unit: "g", category: "Vegetables" },
    ],
    spices: [
      { name: "Huile d'olive", quantity: 3, unit: "c. à soupe", category: "Condiments" },
      { name: "Vinaigre balsamique", quantity: 1, unit: "c. à soupe", category: "Condiments" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Persil", quantity: 1, unit: "c. à soupe", category: "Spices" },
    ],
    description:
      "Cuire le riz selon les instructions du paquet puis laisser refroidir. Couper le poivron, le concombre et les tomates cerises en petits morceaux. Mélanger le riz froid avec les légumes et le maïs, assaisonner d'huile d'olive, de vinaigre balsamique, de sel, de poivre et de persil ciselé. Servir frais.",
  },

  // ---------- Dinner ----------
  {
    name: "Pâtes à la carbonara",
    photo: "https://upload.wikimedia.org/wikipedia/commons/9/93/Spaghetti_alla_Carbonara.jpg",
    category: "Dinner",
    prepTime: 10,
    cookTime: 15,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Pâtes", quantity: 400, unit: "g", category: "Grains" },
      { name: "Lardons", quantity: 150, unit: "g", category: "Meat" },
      { name: "Œufs", quantity: 3, unit: "unité", category: "Dairy" },
      { name: "Parmesan", quantity: 80, unit: "g", category: "Dairy" },
    ],
    spices: [
      { name: "Poivre noir", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Cuire les pâtes dans l'eau bouillante salée. Pendant ce temps, faire revenir les lardons à sec jusqu'à ce qu'ils soient croustillants. Battre les œufs avec le parmesan et le poivre. Égoutter les pâtes en réservant un peu d'eau de cuisson, les mélanger hors du feu avec les lardons puis avec le mélange œufs-parmesan pour créer une sauce crémeuse. Ajouter un peu d'eau de cuisson si nécessaire et servir aussitôt.",
  },
  {
    name: "Ratatouille",
    photo: "https://upload.wikimedia.org/wikipedia/commons/2/27/Ratatouille.jpg",
    category: "Dinner",
    prepTime: 20,
    cookTime: 40,
    cookMode: "Plaque",
    difficulty: "Medium",
    servings: 4,
    ingredients: [
      { name: "Aubergine", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Courgette", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Poivron", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Tomate", quantity: 4, unit: "unité", category: "Vegetables" },
      { name: "Oignon", quantity: 1, unit: "unité", category: "Vegetables" },
    ],
    spices: [
      { name: "Huile d'olive", quantity: 4, unit: "c. à soupe", category: "Condiments" },
      { name: "Ail", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Thym", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Couper tous les légumes en cubes. Faire revenir l'oignon et l'ail dans l'huile d'olive, ajouter l'aubergine et le poivron, cuire quelques minutes. Ajouter la courgette et les tomates, assaisonner de thym, sel et poivre. Laisser mijoter à couvert environ 35 minutes en remuant de temps en temps, jusqu'à ce que les légumes soient fondants. Servir chaud ou tiède.",
  },
  {
    name: "Poulet au curry et riz",
    photo: "https://upload.wikimedia.org/wikipedia/commons/b/b3/Chicken_Curry_with_Rice.jpg",
    category: "Dinner",
    prepTime: 15,
    cookTime: 25,
    cookMode: "Plaque",
    difficulty: "Medium",
    servings: 4,
    ingredients: [
      { name: "Poitrine de poulet", quantity: 4, unit: "unité", category: "Meat" },
      { name: "Lait de coco", quantity: 400, unit: "ml", category: "Other" },
      { name: "Oignon", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Riz", quantity: 300, unit: "g", category: "Grains" },
    ],
    spices: [
      { name: "Curry en poudre", quantity: 2, unit: "c. à soupe", category: "Spices" },
      { name: "Ail", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Gingembre moulu", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Huile d'olive", quantity: 2, unit: "c. à soupe", category: "Condiments" },
    ],
    description:
      "Couper le poulet en morceaux et le faire dorer dans l'huile avec l'oignon émincé et l'ail. Ajouter le curry et le gingembre, mélanger pour bien enrober. Verser le lait de coco, saler et laisser mijoter environ 20 minutes jusqu'à ce que le poulet soit cuit et la sauce légèrement épaissie. Servir sur un lit de riz cuit.",
  },
  {
    name: "Chili con carne",
    photo: "https://upload.wikimedia.org/wikipedia/commons/9/90/Chili_con_carne_50_A.jpg",
    category: "Dinner",
    prepTime: 15,
    cookTime: 35,
    cookMode: "Plaque",
    difficulty: "Medium",
    servings: 6,
    ingredients: [
      { name: "Bœuf haché", quantity: 500, unit: "g", category: "Meat" },
      { name: "Haricots rouges", quantity: 400, unit: "g", category: "Other" },
      { name: "Tomates concassées", quantity: 400, unit: "g", category: "Vegetables" },
      { name: "Oignon", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Poivron", quantity: 1, unit: "unité", category: "Vegetables" },
    ],
    spices: [
      { name: "Ail", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Cumin", quantity: 1, unit: "c. à soupe", category: "Spices" },
      { name: "Paprika", quantity: 1, unit: "c. à soupe", category: "Spices" },
      { name: "Piment de Cayenne", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Faire revenir l'oignon, le poivron et l'ail, ajouter le bœuf haché et cuire jusqu'à ce qu'il soit doré. Ajouter le cumin, le paprika et le piment, mélanger. Verser les tomates concassées et les haricots rouges égouttés, saler et laisser mijoter à couvert environ 30 minutes en remuant de temps en temps. Servir avec du riz ou des tortillas.",
  },
  {
    name: "Saumon grillé aux légumes",
    photo: "https://upload.wikimedia.org/wikipedia/commons/3/3d/Liat_Portal_for_Foodie_Disorder_-_Homemade_grilled_salmon_with_butternut_squash.jpg",
    category: "Dinner",
    prepTime: 10,
    cookTime: 20,
    cookMode: "Four",
    cookTemp: 200,
    difficulty: "Easy",
    servings: 2,
    ingredients: [
      { name: "Filet de saumon", quantity: 2, unit: "unité", category: "Seafood" },
      { name: "Courgette", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Poivron", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Citron", quantity: 1, unit: "unité", category: "Fruits" },
    ],
    spices: [
      { name: "Huile d'olive", quantity: 2, unit: "c. à soupe", category: "Condiments" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Aneth", quantity: 1, unit: "c. à café", category: "Spices" },
    ],
    description:
      "Préchauffer le four à 200°C. Disposer le saumon et les légumes coupés en morceaux sur une plaque, arroser d'huile d'olive, assaisonner de sel, poivre et aneth. Ajouter quelques rondelles de citron. Cuire 18 à 20 minutes jusqu'à ce que le saumon soit cuit et les légumes tendres. Servir immédiatement.",
  },
  {
    name: "Tacos au bœuf épicé",
    photo: "https://upload.wikimedia.org/wikipedia/commons/e/e6/Tacos_de_%28carne%29_asada.jpg",
    category: "Dinner",
    prepTime: 15,
    cookTime: 15,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Bœuf haché", quantity: 400, unit: "g", category: "Meat" },
      { name: "Tortillas de maïs", quantity: 8, unit: "unité", category: "Grains" },
      { name: "Tomate", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Laitue", quantity: 0.5, unit: "unité", category: "Vegetables" },
      { name: "Fromage cheddar", quantity: 80, unit: "g", category: "Dairy" },
    ],
    spices: [
      { name: "Cumin", quantity: 1, unit: "c. à soupe", category: "Spices" },
      { name: "Paprika", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Ail", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Faire revenir le bœuf haché avec l'ail émincé, le cumin, le paprika et le sel jusqu'à ce que la viande soit bien cuite. Réchauffer les tortillas. Garnir chaque tortilla de viande, de tomate coupée en dés, de laitue émincée et de cheddar râpé. Servir aussitôt avec de la sauce piquante au goût.",
  },
  {
    name: "Pizza margherita maison",
    photo: "https://upload.wikimedia.org/wikipedia/commons/d/de/Margherita_pizza_on_plate.jpg",
    category: "Dinner",
    prepTime: 25,
    cookTime: 15,
    cookMode: "Four",
    cookTemp: 220,
    difficulty: "Medium",
    servings: 4,
    ingredients: [
      { name: "Pâte à pizza", quantity: 1, unit: "unité", category: "Grains" },
      { name: "Sauce tomate", quantity: 150, unit: "ml", category: "Condiments" },
      { name: "Mozzarella", quantity: 200, unit: "g", category: "Dairy" },
      { name: "Tomate", quantity: 1, unit: "unité", category: "Vegetables" },
    ],
    spices: [
      { name: "Basilic", quantity: 2, unit: "c. à soupe", category: "Spices" },
      { name: "Huile d'olive", quantity: 2, unit: "c. à soupe", category: "Condiments" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Préchauffer le four à 220°C. Étaler la pâte à pizza sur une plaque, napper de sauce tomate en laissant un bord. Répartir la mozzarella émincée et les tranches de tomate, saler légèrement. Cuire 12 à 15 minutes jusqu'à ce que la croûte soit dorée et le fromage fondu. Garnir de feuilles de basilic frais et d'un filet d'huile d'olive avant de servir.",
  },
  {
    name: "Soupe à l'oignon gratinée",
    photo: "https://upload.wikimedia.org/wikipedia/commons/b/be/French_Onion_Soup%2C_Applebee%27s.jpg",
    category: "Dinner",
    prepTime: 15,
    cookTime: 45,
    cookMode: "Four",
    cookTemp: 200,
    difficulty: "Medium",
    servings: 4,
    ingredients: [
      { name: "Oignon", quantity: 4, unit: "unité", category: "Vegetables" },
      { name: "Bouillon de bœuf", quantity: 1, unit: "l", category: "Other" },
      { name: "Pain baguette", quantity: 4, unit: "unité", category: "Grains" },
      { name: "Fromage gruyère", quantity: 100, unit: "g", category: "Dairy" },
    ],
    spices: [
      { name: "Beurre", quantity: 30, unit: "g", category: "Dairy" },
      { name: "Thym", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Émincer finement les oignons et les faire caraméliser doucement dans le beurre pendant 25 minutes en remuant régulièrement. Ajouter le bouillon de bœuf et le thym, saler, poivrer et laisser mijoter 15 minutes. Répartir la soupe dans des bols individuels allant au four, déposer une tranche de pain grillé et couvrir de gruyère râpé. Passer sous le four à 200°C jusqu'à ce que le fromage soit gratiné et doré.",
  },

  // ---------- Dessert ----------
  {
    name: "Mousse au chocolat",
    photo: "https://upload.wikimedia.org/wikipedia/commons/b/b9/Chocolate_mousse_%2816013444604%29.jpg",
    category: "Dessert",
    prepTime: 20,
    cookTime: 0,
    cookMode: "Aucune",
    difficulty: "Medium",
    servings: 4,
    ingredients: [
      { name: "Chocolat noir", quantity: 200, unit: "g", category: "Other" },
      { name: "Œufs", quantity: 4, unit: "unité", category: "Dairy" },
      { name: "Sucre", quantity: 30, unit: "g", category: "Other" },
    ],
    spices: [{ name: "Sel", quantity: 1, unit: "pincée", category: "Spices" }],
    description:
      "Faire fondre le chocolat noir au bain-marie et laisser tiédir. Séparer les blancs des jaunes d'œufs. Mélanger les jaunes avec le chocolat fondu. Monter les blancs en neige ferme avec une pincée de sel, ajouter le sucre en fin de montage. Incorporer délicatement les blancs au mélange chocolaté en trois fois. Répartir dans des ramequins et réfrigérer au moins 3 heures avant de servir.",
  },
  {
    name: "Crêpes sucrées",
    photo: "https://upload.wikimedia.org/wikipedia/commons/2/26/Pfannkuchen_mit_Zucker.jpg",
    category: "Dessert",
    prepTime: 10,
    cookTime: 20,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Farine", quantity: 250, unit: "g", category: "Grains" },
      { name: "Lait", quantity: 500, unit: "ml", category: "Dairy" },
      { name: "Œufs", quantity: 3, unit: "unité", category: "Dairy" },
      { name: "Beurre", quantity: 30, unit: "g", category: "Dairy" },
    ],
    spices: [
      { name: "Sucre", quantity: 2, unit: "c. à soupe", category: "Other" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Extrait de vanille", quantity: 1, unit: "c. à café", category: "Other" },
    ],
    description:
      "Mélanger la farine, le sucre et le sel dans un saladier. Creuser un puits, ajouter les œufs puis verser le lait progressivement en fouettant pour éviter les grumeaux. Ajouter le beurre fondu et la vanille. Laisser reposer la pâte 30 minutes. Cuire les crêpes dans une poêle chaude légèrement beurrée, environ 1 à 2 minutes de chaque côté. Servir avec du sucre, de la confiture ou du sirop d'érable.",
  },
  {
    name: "Compote de pommes maison",
    photo: "https://upload.wikimedia.org/wikipedia/commons/f/fa/Applesauce.jpg",
    category: "Dessert",
    prepTime: 10,
    cookTime: 20,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Pomme", quantity: 6, unit: "unité", category: "Fruits" },
      { name: "Eau", quantity: 100, unit: "ml", category: "Other" },
    ],
    spices: [
      { name: "Cannelle", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sucre", quantity: 2, unit: "c. à soupe", category: "Other" },
    ],
    description:
      "Éplucher, épépiner et couper les pommes en morceaux. Les mettre dans une casserole avec l'eau, le sucre et la cannelle. Cuire à feu doux à couvert environ 20 minutes en remuant de temps en temps, jusqu'à ce que les pommes soient bien tendres. Écraser à la fourchette ou mixer selon la texture désirée. Servir tiède ou froid.",
  },
  {
    name: "Cookies aux pépites de chocolat",
    photo: "https://upload.wikimedia.org/wikipedia/commons/a/ae/Chocolate_chip_cookies_on_cutting_board.jpg",
    category: "Dessert",
    prepTime: 15,
    cookTime: 12,
    cookMode: "Four",
    cookTemp: 180,
    difficulty: "Easy",
    servings: 12,
    ingredients: [
      { name: "Farine", quantity: 280, unit: "g", category: "Grains" },
      { name: "Beurre", quantity: 150, unit: "g", category: "Dairy" },
      { name: "Sucre", quantity: 150, unit: "g", category: "Other" },
      { name: "Pépites de chocolat", quantity: 200, unit: "g", category: "Other" },
      { name: "Œufs", quantity: 1, unit: "unité", category: "Dairy" },
    ],
    spices: [
      { name: "Levure chimique", quantity: 1, unit: "c. à café", category: "Other" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Extrait de vanille", quantity: 1, unit: "c. à café", category: "Other" },
    ],
    description:
      "Préchauffer le four à 180°C. Mélanger le beurre ramolli avec le sucre jusqu'à obtenir une texture crémeuse, ajouter l'œuf et la vanille. Incorporer la farine, la levure et le sel, puis ajouter les pépites de chocolat. Former des boules de pâte et les disposer sur une plaque tapissée de papier cuisson en les espaçant. Cuire 10 à 12 minutes jusqu'à ce que les bords soient dorés. Laisser refroidir sur une grille avant de déguster.",
  },

  // ---------- Ajouts : Breakfast ----------
  {
    name: "Pain doré",
    photo: "https://upload.wikimedia.org/wikipedia/commons/3/35/French_toast_001.jpg",
    category: "Breakfast",
    prepTime: 10,
    cookTime: 10,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Pain de mie", quantity: 8, unit: "unité", category: "Grains" },
      { name: "Œufs", quantity: 3, unit: "unité", category: "Dairy" },
      { name: "Lait", quantity: 200, unit: "ml", category: "Dairy" },
      { name: "Beurre", quantity: 30, unit: "g", category: "Dairy" },
      { name: "Sucre", quantity: 2, unit: "c. à soupe", category: "Other" },
    ],
    spices: [
      { name: "Cannelle", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Extrait de vanille", quantity: 1, unit: "c. à café", category: "Other" },
    ],
    description:
      "Battre les œufs avec le lait, le sucre, la cannelle et la vanille dans une assiette creuse. Tremper chaque tranche de pain quelques secondes de chaque côté. Faire fondre un peu de beurre dans une poêle à feu moyen et dorer les tranches 2 à 3 minutes de chaque côté. Servir chaud avec du sirop d'érable, des fruits frais ou du sucre en poudre.",
  },
  {
    name: "Toast à l'avocat et œuf",
    photo: "https://upload.wikimedia.org/wikipedia/commons/6/6c/Avocado_toast_with_sesame_seeds.jpg",
    category: ["Breakfast", "Lunch"],
    prepTime: 10,
    cookTime: 5,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 2,
    ingredients: [
      { name: "Pain de mie", quantity: 4, unit: "unité", category: "Grains" },
      { name: "Avocats", quantity: 1, unit: "unité", category: "Fruits" },
      { name: "Œufs", quantity: 2, unit: "unité", category: "Dairy" },
      { name: "Citron", quantity: 0.5, unit: "unité", category: "Fruits" },
      { name: "Tomates cerises", quantity: 6, unit: "unité", category: "Vegetables" },
    ],
    spices: [
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Piment de Cayenne", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Griller le pain. Écraser l'avocat à la fourchette avec le jus de citron, le sel et le poivre. Cuire les œufs au plat (ou pochés) dans une poêle antiadhésive. Tartiner les toasts d'avocat, ajouter un œuf et des tomates cerises coupées en deux, puis saupoudrer d'une pincée de piment.",
  },

  // ---------- Ajouts : Lunch ----------
  {
    name: "Croque-monsieur",
    photo: "https://upload.wikimedia.org/wikipedia/commons/6/66/Croque_Monsieur_and_salad_at_Paris_Bakery.jpg",
    category: "Lunch",
    prepTime: 15,
    cookTime: 15,
    cookMode: "Four",
    cookTemp: 200,
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Pain de mie", quantity: 8, unit: "unité", category: "Grains" },
      { name: "Jambon", quantity: 4, unit: "unité", category: "Meat" },
      { name: "Fromage gruyère", quantity: 150, unit: "g", category: "Dairy" },
      { name: "Beurre", quantity: 40, unit: "g", category: "Dairy" },
      { name: "Farine", quantity: 30, unit: "g", category: "Grains" },
      { name: "Lait", quantity: 300, unit: "ml", category: "Dairy" },
    ],
    spices: [
      { name: "Muscade", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Préparer la béchamel : faire fondre 30 g de beurre, ajouter la farine, cuire 1 minute puis verser le lait peu à peu en fouettant jusqu'à épaississement. Assaisonner de sel, poivre et muscade. Garnir 4 tranches de pain d'une tranche de jambon et d'un peu de gruyère, refermer avec les autres tranches. Napper de béchamel, parsemer du reste de gruyère et cuire au four à 200°C environ 12 minutes, jusqu'à ce que le dessus soit doré et gratiné.",
  },
  {
    name: "Wraps au poulet et avocat",
    photo: "https://upload.wikimedia.org/wikipedia/commons/f/f8/Smoked_chicken_and_avocado_wrap.jpg",
    category: "Lunch",
    prepTime: 15,
    cookTime: 10,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Poitrine de poulet", quantity: 400, unit: "g", category: "Meat" },
      { name: "Tortillas de blé", quantity: 4, unit: "unité", category: "Grains" },
      { name: "Avocats", quantity: 1, unit: "unité", category: "Fruits" },
      { name: "Laitue romaine", quantity: 4, unit: "unité", category: "Vegetables" },
      { name: "Tomate", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Mayonnaise", quantity: 2, unit: "c. à soupe", category: "Condiments" },
      { name: "Huile d'olive", quantity: 1, unit: "c. à soupe", category: "Condiments" },
    ],
    spices: [
      { name: "Paprika", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Couper le poulet en lanières, les assaisonner de paprika, sel et poivre et les saisir dans l'huile d'olive 6 à 8 minutes jusqu'à cuisson complète. Réchauffer les tortillas à sec quelques secondes. Tartiner de mayonnaise, garnir de feuilles de laitue, de tomate en dés, d'avocat en tranches et de poulet. Rouler serré en repliant les côtés, couper en deux et servir.",
  },
  {
    name: "Soupe au poulet et aux nouilles",
    photo: "https://upload.wikimedia.org/wikipedia/commons/b/b3/Chicken_Noodle_Soup.jpg",
    category: ["Lunch", "Dinner"],
    prepTime: 15,
    cookTime: 30,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Poitrine de poulet", quantity: 300, unit: "g", category: "Meat" },
      { name: "Carotte", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Céleri", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Oignon", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Ail", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Nouilles aux œufs", quantity: 120, unit: "g", category: "Grains" },
      { name: "Bouillon de poulet", quantity: 1.5, unit: "l", category: "Other" },
    ],
    spices: [
      { name: "Thym", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Persil", quantity: 2, unit: "c. à soupe", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Faire revenir l'oignon, l'ail, les carottes et le céleri coupés en dés dans un peu d'huile 5 minutes. Ajouter le bouillon, le thym et la poitrine de poulet entière, porter à ébullition puis laisser mijoter à feu doux 20 minutes. Retirer le poulet, l'effilocher à la fourchette et le remettre dans la soupe. Ajouter les nouilles et cuire selon le temps indiqué sur l'emballage. Rectifier l'assaisonnement et parsemer de persil.",
  },

  // ---------- Ajouts : Dinner ----------
  {
    name: "Spaghetti sauce bolognaise",
    photo: "https://upload.wikimedia.org/wikipedia/commons/1/11/Spaghetti_Bolognese_Lokal_K.jpg",
    category: "Dinner",
    prepTime: 15,
    cookTime: 40,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Pâtes", quantity: 400, unit: "g", category: "Grains" },
      { name: "Bœuf haché", quantity: 400, unit: "g", category: "Meat" },
      { name: "Oignon", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Carotte", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Ail", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Tomates concassées", quantity: 800, unit: "g", category: "Vegetables" },
      { name: "Huile d'olive", quantity: 2, unit: "c. à soupe", category: "Condiments" },
      { name: "Parmesan", quantity: 40, unit: "g", category: "Dairy" },
    ],
    spices: [
      { name: "Origan", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Faire revenir l'oignon, la carotte et l'ail finement hachés dans l'huile d'olive 5 minutes. Ajouter le bœuf haché et le faire dorer en l'émiettant. Verser les tomates concassées, ajouter l'origan, le sel et le poivre, puis laisser mijoter à feu doux 30 minutes en remuant de temps en temps. Cuire les pâtes dans l'eau bouillante salée, égoutter et servir nappées de sauce avec du parmesan râpé.",
  },
  {
    name: "Lasagnes à la viande",
    photo: "https://upload.wikimedia.org/wikipedia/commons/0/06/Lasagne_piece.jpg",
    category: "Dinner",
    prepTime: 30,
    cookTime: 45,
    cookMode: "Four",
    cookTemp: 190,
    difficulty: "Medium",
    servings: 6,
    ingredients: [
      { name: "Feuilles de lasagne", quantity: 250, unit: "g", category: "Grains" },
      { name: "Bœuf haché", quantity: 500, unit: "g", category: "Meat" },
      { name: "Oignon", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Ail", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Sauce tomate", quantity: 700, unit: "ml", category: "Condiments" },
      { name: "Beurre", quantity: 50, unit: "g", category: "Dairy" },
      { name: "Farine", quantity: 50, unit: "g", category: "Grains" },
      { name: "Lait", quantity: 600, unit: "ml", category: "Dairy" },
      { name: "Mozzarella", quantity: 200, unit: "g", category: "Dairy" },
      { name: "Parmesan", quantity: 50, unit: "g", category: "Dairy" },
    ],
    spices: [
      { name: "Origan", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Muscade", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Faire revenir l'oignon et l'ail hachés, ajouter le bœuf et le dorer, puis verser la sauce tomate et l'origan et laisser mijoter 20 minutes. Préparer la béchamel : faire fondre le beurre, ajouter la farine, cuire 1 minute, verser le lait en fouettant et cuire jusqu'à épaississement, puis assaisonner de sel, poivre et muscade. Dans un plat allant au four, alterner couches de sauce à la viande, de feuilles de lasagne et de béchamel, en terminant par de la béchamel. Couvrir de mozzarella et de parmesan. Cuire au four à 190°C environ 40 minutes jusqu'à ce que le dessus soit doré. Laisser reposer 10 minutes avant de couper.",
  },
  {
    name: "Hachis Parmentier",
    photo: "https://upload.wikimedia.org/wikipedia/commons/7/76/Shepherd%27s_pie_%2822470901009%29.jpg",
    category: "Dinner",
    prepTime: 25,
    cookTime: 40,
    cookMode: "Four",
    cookTemp: 190,
    difficulty: "Easy",
    servings: 6,
    ingredients: [
      { name: "Bœuf haché", quantity: 600, unit: "g", category: "Meat" },
      { name: "Oignon", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Ail", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Pomme de terre", quantity: 1, unit: "kg", category: "Vegetables" },
      { name: "Beurre", quantity: 50, unit: "g", category: "Dairy" },
      { name: "Lait", quantity: 100, unit: "ml", category: "Dairy" },
      { name: "Fromage gruyère", quantity: 60, unit: "g", category: "Dairy" },
    ],
    spices: [
      { name: "Thym", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Muscade", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Cuire les pommes de terre pelées dans l'eau bouillante salée 20 minutes, puis les égoutter et les écraser avec le beurre, le lait et la muscade pour obtenir une purée lisse. Pendant ce temps, faire revenir l'oignon et l'ail hachés, ajouter le bœuf haché, le thym, le sel et le poivre, et cuire jusqu'à ce que la viande soit dorée. Étaler la viande au fond d'un plat, recouvrir de purée et parsemer de gruyère râpé. Cuire au four à 190°C environ 25 minutes jusqu'à ce que le dessus soit gratiné.",
  },
  {
    name: "Gratin dauphinois",
    photo: "https://upload.wikimedia.org/wikipedia/commons/2/2a/Gratin_dauphinois.jpg",
    category: "Dinner",
    prepTime: 20,
    cookTime: 60,
    cookMode: "Four",
    cookTemp: 180,
    difficulty: "Easy",
    servings: 6,
    ingredients: [
      { name: "Pomme de terre", quantity: 1.2, unit: "kg", category: "Vegetables" },
      { name: "Crème 35%", quantity: 400, unit: "ml", category: "Dairy" },
      { name: "Lait", quantity: 200, unit: "ml", category: "Dairy" },
      { name: "Ail", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Fromage gruyère", quantity: 100, unit: "g", category: "Dairy" },
      { name: "Beurre", quantity: 20, unit: "g", category: "Dairy" },
    ],
    spices: [
      { name: "Muscade", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Préchauffer le four à 180°C. Frotter un plat avec une gousse d'ail et le beurrer. Peler et trancher finement les pommes de terre. Chauffer la crème et le lait avec l'autre gousse d'ail écrasée, le sel, le poivre et la muscade. Disposer les pommes de terre en couches dans le plat, verser le mélange chaud et parsemer de gruyère râpé. Cuire environ 1 heure jusqu'à ce que les pommes de terre soient tendres et la surface bien dorée.",
  },
  {
    name: "Poulet rôti et pommes de terre",
    photo: "https://upload.wikimedia.org/wikipedia/commons/1/1d/Roasted_Chicken_with_Potato.jpg",
    category: "Dinner",
    prepTime: 15,
    cookTime: 75,
    cookMode: "Four",
    cookTemp: 200,
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Poulet entier", quantity: 1.6, unit: "kg", category: "Meat" },
      { name: "Pomme de terre", quantity: 800, unit: "g", category: "Vegetables" },
      { name: "Oignon", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Ail", quantity: 4, unit: "unité", category: "Vegetables" },
      { name: "Citron", quantity: 1, unit: "unité", category: "Fruits" },
      { name: "Beurre", quantity: 30, unit: "g", category: "Dairy" },
      { name: "Huile d'olive", quantity: 2, unit: "c. à soupe", category: "Condiments" },
    ],
    spices: [
      { name: "Thym", quantity: 1, unit: "c. à soupe", category: "Spices" },
      { name: "Paprika", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 2, unit: "c. à café", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "c. à café", category: "Spices" },
    ],
    description:
      "Préchauffer le four à 200°C. Sortir le poulet du réfrigérateur 30 minutes avant. Le frotter de beurre mou, de sel, de poivre, de thym et de paprika, puis glisser dans la cavité le citron coupé en deux et 2 gousses d'ail. Disposer les pommes de terre en quartiers, l'oignon émincé et le reste de l'ail dans un plat, arroser d'huile d'olive et saler. Poser le poulet par-dessus. Cuire environ 1 h 15 en arrosant avec le jus de cuisson de temps en temps, jusqu'à ce que le jus soit clair quand on pique la cuisse. Laisser reposer 10 minutes avant de découper.",
  },
  {
    name: "Fajitas au poulet",
    photo: "https://upload.wikimedia.org/wikipedia/commons/9/9f/Chicken_fajitas_-_La_Hacienda_-_Sarah_Stierch.jpg",
    category: "Dinner",
    prepTime: 20,
    cookTime: 15,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Poitrine de poulet", quantity: 500, unit: "g", category: "Meat" },
      { name: "Poivron", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Oignon", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Tortillas de blé", quantity: 8, unit: "unité", category: "Grains" },
      { name: "Fromage cheddar", quantity: 100, unit: "g", category: "Dairy" },
      { name: "Citron vert", quantity: 1, unit: "unité", category: "Fruits" },
      { name: "Huile d'olive", quantity: 2, unit: "c. à soupe", category: "Condiments" },
    ],
    spices: [
      { name: "Cumin", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Paprika", quantity: 2, unit: "c. à café", category: "Spices" },
      { name: "Ail en poudre", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "c. à café", category: "Spices" },
    ],
    description:
      "Couper le poulet, les poivrons et l'oignon en lanières. Mélanger le cumin, le paprika, l'ail en poudre et le sel, et en enrober le poulet avec le jus du citron vert. Saisir le poulet dans l'huile d'olive à feu vif 6 à 8 minutes jusqu'à cuisson complète, puis réserver. Faire sauter les poivrons et l'oignon 5 minutes dans la même poêle pour qu'ils restent légèrement croquants. Réchauffer les tortillas, garnir de poulet, de légumes et de cheddar râpé.",
  },
  {
    name: "Shakshuka",
    photo: "https://upload.wikimedia.org/wikipedia/commons/2/26/Shakshuka1.jpg",
    category: ["Dinner", "Lunch"],
    prepTime: 10,
    cookTime: 25,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 2,
    ingredients: [
      { name: "Œufs", quantity: 4, unit: "unité", category: "Dairy" },
      { name: "Tomates concassées", quantity: 400, unit: "g", category: "Vegetables" },
      { name: "Poivron", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Oignon", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Ail", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Huile d'olive", quantity: 2, unit: "c. à soupe", category: "Condiments" },
    ],
    spices: [
      { name: "Cumin", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Paprika", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Piment de Cayenne", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Coriandre fraîche", quantity: 1, unit: "c. à soupe", category: "Spices" },
    ],
    description:
      "Faire revenir l'oignon et le poivron émincés dans l'huile d'olive 8 minutes dans une grande poêle. Ajouter l'ail, le cumin, le paprika et le piment, cuire 1 minute. Verser les tomates concassées, saler et laisser mijoter 10 minutes jusqu'à ce que la sauce épaississe. Creuser 4 puits dans la sauce, y casser les œufs, couvrir et cuire 5 à 7 minutes jusqu'à ce que les blancs soient pris. Parsemer de coriandre et servir avec du pain.",
  },
  {
    name: "Poulet au beurre (butter chicken)",
    photo: "https://upload.wikimedia.org/wikipedia/commons/3/3c/Chicken_makhani.jpg",
    category: "Dinner",
    prepTime: 20,
    cookTime: 30,
    cookMode: "Plaque",
    difficulty: "Medium",
    servings: 4,
    ingredients: [
      { name: "Poitrine de poulet", quantity: 600, unit: "g", category: "Meat" },
      { name: "Yaourt nature", quantity: 150, unit: "g", category: "Dairy" },
      { name: "Beurre", quantity: 40, unit: "g", category: "Dairy" },
      { name: "Oignon", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Ail", quantity: 3, unit: "unité", category: "Vegetables" },
      { name: "Tomates concassées", quantity: 400, unit: "g", category: "Vegetables" },
      { name: "Crème 35%", quantity: 150, unit: "ml", category: "Dairy" },
      { name: "Riz", quantity: 300, unit: "g", category: "Grains" },
    ],
    spices: [
      { name: "Garam masala", quantity: 2, unit: "c. à café", category: "Spices" },
      { name: "Curry en poudre", quantity: 1, unit: "c. à soupe", category: "Spices" },
      { name: "Paprika", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Gingembre moulu", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "c. à café", category: "Spices" },
    ],
    description:
      "Couper le poulet en cubes et le laisser mariner 20 minutes (ou plus) dans le yaourt avec la moitié des épices et du sel. Faire fondre le beurre dans une grande poêle, y saisir le poulet mariné 5 minutes puis le réserver. Dans la même poêle, faire revenir l'oignon haché et l'ail 5 minutes, ajouter les épices restantes puis les tomates concassées et laisser mijoter 10 minutes. Mixer la sauce si l'on souhaite une texture lisse, remettre le poulet, ajouter la crème et laisser mijoter 10 minutes. Servir sur du riz cuit.",
  },

  // ---------- Ajouts : Dessert / Snack ----------
  {
    name: "Brownies au chocolat",
    photo: "https://upload.wikimedia.org/wikipedia/commons/0/0a/Brownie.jpg",
    category: "Dessert",
    prepTime: 15,
    cookTime: 25,
    cookMode: "Four",
    cookTemp: 180,
    difficulty: "Easy",
    servings: 12,
    ingredients: [
      { name: "Chocolat noir", quantity: 200, unit: "g", category: "Other" },
      { name: "Beurre", quantity: 150, unit: "g", category: "Dairy" },
      { name: "Sucre", quantity: 150, unit: "g", category: "Other" },
      { name: "Œufs", quantity: 3, unit: "unité", category: "Dairy" },
      { name: "Farine", quantity: 80, unit: "g", category: "Grains" },
    ],
    spices: [
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Extrait de vanille", quantity: 1, unit: "c. à café", category: "Other" },
    ],
    description:
      "Préchauffer le four à 180°C et chemiser un moule carré de papier cuisson. Faire fondre le chocolat avec le beurre au bain-marie ou au micro-ondes. Hors du feu, ajouter le sucre, la vanille puis les œufs un à un en fouettant. Incorporer la farine et le sel sans trop mélanger. Verser dans le moule et cuire 20 à 25 minutes : le centre doit rester légèrement moelleux. Laisser refroidir avant de couper en carrés.",
  },
  {
    name: "Crumble aux pommes",
    photo: "https://upload.wikimedia.org/wikipedia/commons/1/10/British_apple_crumble_05.jpg",
    category: "Dessert",
    prepTime: 20,
    cookTime: 40,
    cookMode: "Four",
    cookTemp: 180,
    difficulty: "Easy",
    servings: 6,
    ingredients: [
      { name: "Pomme", quantity: 6, unit: "unité", category: "Fruits" },
      { name: "Farine", quantity: 150, unit: "g", category: "Grains" },
      { name: "Beurre", quantity: 100, unit: "g", category: "Dairy" },
      { name: "Sucre", quantity: 100, unit: "g", category: "Other" },
      { name: "Avoine", quantity: 50, unit: "g", category: "Grains" },
    ],
    spices: [
      { name: "Cannelle", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Préchauffer le four à 180°C. Peler les pommes, les couper en morceaux et les disposer dans un plat beurré avec la cannelle. Pour la croûte, mélanger du bout des doigts la farine, l'avoine, le sucre, le sel et le beurre froid en dés jusqu'à obtenir une texture sableuse avec de petits grumeaux. Répartir sur les pommes sans tasser. Cuire environ 40 minutes jusqu'à ce que le dessus soit doré et que les pommes soient tendres. Servir tiède avec de la crème glacée à la vanille.",
  },
  {
    name: "Pain aux bananes",
    photo: "https://upload.wikimedia.org/wikipedia/commons/5/55/Banana_bread_slices.jpg",
    category: ["Dessert", "Breakfast", "Snack"],
    prepTime: 15,
    cookTime: 55,
    cookMode: "Four",
    cookTemp: 175,
    difficulty: "Easy",
    servings: 10,
    ingredients: [
      { name: "Banane", quantity: 3, unit: "unité", category: "Fruits" },
      { name: "Farine", quantity: 250, unit: "g", category: "Grains" },
      { name: "Beurre", quantity: 100, unit: "g", category: "Dairy" },
      { name: "Sucre", quantity: 120, unit: "g", category: "Other" },
      { name: "Œufs", quantity: 2, unit: "unité", category: "Dairy" },
    ],
    spices: [
      { name: "Levure chimique", quantity: 2, unit: "c. à café", category: "Other" },
      { name: "Cannelle", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Préchauffer le four à 175°C et beurrer un moule à pain. Écraser les bananes bien mûres à la fourchette. Mélanger le beurre fondu avec le sucre, ajouter les œufs puis les bananes. Incorporer la farine, la levure, la cannelle et le sel jusqu'à ce que la pâte soit homogène, sans trop mélanger. Verser dans le moule et cuire 50 à 55 minutes : une lame plantée au centre doit ressortir propre. Laisser tiédir avant de démouler.",
  },

  {
    name: "Riz sauté aux légumes et à l'œuf",
    photo: "https://upload.wikimedia.org/wikipedia/commons/9/9b/Fried_rice_in_home.jpg",
    category: ["Lunch", "Dinner"],
    prepTime: 15,
    cookTime: 15,
    cookMode: "Plaque",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Riz", quantity: 300, unit: "g", category: "Grains" },
      { name: "Œufs", quantity: 3, unit: "unité", category: "Dairy" },
      { name: "Carotte", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Maïs", quantity: 150, unit: "g", category: "Vegetables" },
      { name: "Oignon", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Ail", quantity: 2, unit: "unité", category: "Vegetables" },
      { name: "Sauce soya", quantity: 3, unit: "c. à soupe", category: "Condiments" },
      { name: "Huile végétale", quantity: 2, unit: "c. à soupe", category: "Condiments" },
    ],
    spices: [
      { name: "Gingembre moulu", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Cuire le riz à l'avance et le laisser refroidir (idéalement de la veille). Faire chauffer l'huile dans un grand wok ou une grande poêle, y faire sauter l'oignon, l'ail et les carottes en petits dés 5 minutes. Pousser les légumes sur le côté, verser les œufs battus et les brouiller. Ajouter le riz et le maïs, mélanger à feu vif 4 à 5 minutes, assaisonner de sauce soya, de gingembre et de poivre. Servir bien chaud.",
  },
  {
    name: "Salade grecque",
    photo: "https://upload.wikimedia.org/wikipedia/commons/7/7a/Greek_Salad_from_Thessaloniki.jpg",
    category: "Lunch",
    prepTime: 15,
    cookTime: 0,
    cookMode: "Aucune",
    difficulty: "Easy",
    servings: 4,
    ingredients: [
      { name: "Tomate", quantity: 4, unit: "unité", category: "Vegetables" },
      { name: "Concombre", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Oignon rouge", quantity: 0.5, unit: "unité", category: "Vegetables" },
      { name: "Poivron", quantity: 1, unit: "unité", category: "Vegetables" },
      { name: "Fromage feta", quantity: 200, unit: "g", category: "Dairy" },
      { name: "Olives noires", quantity: 80, unit: "g", category: "Other" },
      { name: "Huile d'olive", quantity: 4, unit: "c. à soupe", category: "Condiments" },
    ],
    spices: [
      { name: "Origan", quantity: 1, unit: "c. à café", category: "Spices" },
      { name: "Sel", quantity: 1, unit: "pincée", category: "Spices" },
      { name: "Poivre noir", quantity: 1, unit: "pincée", category: "Spices" },
    ],
    description:
      "Couper les tomates en quartiers, le concombre en demi-rondelles, le poivron en lanières et l'oignon rouge en fines rondelles. Disposer les légumes dans un saladier avec les olives. Poser le bloc de feta (ou des cubes) par-dessus, arroser d'huile d'olive, saupoudrer d'origan, de sel et de poivre. Servir frais, avec du pain.",
  },
];

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connecté à MongoDB (${APPLY ? "mode ÉCRITURE" : "mode DRY RUN, lecture seule"})`);

  // Validation stricte contre le schéma actuel avant toute écriture.
  const MEAL_CATEGORIES = ["Breakfast", "Snack", "Lunch", "Dinner", "Dessert"];
  const DIFFICULTIES = ["Easy", "Medium", "Hard"];
  let hasErrors = false;

  for (const meal of SEED_MEALS) {
    const errors = [];
    if (!meal.name) errors.push("name manquant");
    if (!meal.photo || meal.photo === "PLACEHOLDER") errors.push("photo manquante");
    const categories = Array.isArray(meal.category) ? meal.category : [meal.category];
    if (!categories.length || categories.some((c) => !MEAL_CATEGORIES.includes(c))) {
      errors.push(`category invalide: ${JSON.stringify(meal.category)}`);
    } else {
      meal.category = categories;
    }
    if (!DIFFICULTIES.includes(meal.difficulty)) errors.push(`difficulty invalide: "${meal.difficulty}"`);
    if (!COOK_MODES.includes(meal.cookMode)) errors.push(`cookMode invalide: "${meal.cookMode}"`);
    for (const [label, list] of [["ingredients", meal.ingredients], ["spices", meal.spices]]) {
      (list || []).forEach((item, i) => {
        if (!item.name) errors.push(`${label}[${i}]: nom manquant`);
        if (typeof item.quantity !== "number") errors.push(`${label}[${i}] "${item.name}": quantity doit être un nombre`);
        if (!UNITS.includes(item.unit)) errors.push(`${label}[${i}] "${item.name}": unité invalide "${item.unit}"`);
        if (item.category && !INGREDIENT_CATEGORIES.includes(item.category)) {
          errors.push(`${label}[${i}] "${item.name}": catégorie invalide "${item.category}"`);
        }
      });
    }
    if (errors.length) {
      hasErrors = true;
      console.error(`❌ Recette "${meal.name}" invalide:`);
      errors.forEach((e) => console.error(`  - ${e}`));
    }
  }

  if (hasErrors) {
    await mongoose.disconnect();
    process.exit(1);
  }

  const existing = await Meal.find({}).select("name").lean();
  const existingNames = new Set(existing.map((m) => m.name.toLowerCase()));
  const toInsert = SEED_MEALS.filter((m) => !existingNames.has(m.name.toLowerCase()));

  console.log(
    `\n${APPLY ? "Ajouté" : "À ajouter"}: ${toInsert.length} recette(s) (${SEED_MEALS.length - toInsert.length} déjà présentes, ignorées).`
  );
  toInsert.forEach((m) => console.log(`  - ${m.name} (${m.category})`));

  if (APPLY && toInsert.length) {
    await Meal.insertMany(toInsert);
    console.log(`\n✅ ${toInsert.length} recette(s) ajoutée(s) à la collection meals.`);
  } else if (!APPLY && toInsert.length) {
    console.log("\n👉 Relance avec --apply pour les ajouter.");
  } else {
    console.log("\nRien à ajouter 🎉");
  }

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error("❌ Échec:", err);
  process.exit(1);
});
