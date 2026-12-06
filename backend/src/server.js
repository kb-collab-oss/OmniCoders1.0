require('dotenv').config();

const app = require('./app');

// Erreurs non gérées : on les journalise au lieu de les perdre en silence.
process.on('unhandledRejection', (raison) => {
  console.error('Promesse rejetée non gérée :', raison);
});

process.on('uncaughtException', (err) => {
  console.error('Exception non gérée :', err);
  // L'état du processus est incertain : on s'arrête, et Docker relance le
  // conteneur (restart: unless-stopped dans docker-compose.yml).
  process.exit(1);
});

const port = process.env.PORT || 4000;

app.listen(port, () => {
  console.log(`Backend démarré sur le port ${port}`);
});
