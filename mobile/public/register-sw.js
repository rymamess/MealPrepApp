// Fichier séparé : la politique de sécurité de index.html interdit les scripts écrits dans la page.
// Pas de cache avec le serveur de développement Expo (port 8081).
if ('serviceWorker' in navigator && location.port !== '8081') navigator.serviceWorker.register('/sw.js');
