require('dotenv').config();

// 1. Fail Fast : Vérification du secret JWT
if (!process.env.JWT_SECRET) {
  console.error("ERREUR FATALE : JWT_SECRET n'est pas defini.");
  process.exit(1);
}

// 2. 🔒 SÉCURITÉ (Review) : Gestion des erreurs globales
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  // En production, on pourrait ajouter process.exit(1) pour redémarrer le conteneur
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  // En production, on pourrait ajouter process.exit(1) pour redémarrer le conteneur
});

// 3. Démarrage du serveur
const app = require('./app');
const port = process.env.PORT || 4000;

app.listen(port, () => {
  console.log(`Backend demarre sur le port ${port}`);
});