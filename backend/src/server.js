require('dotenv').config();
if (!process.env.JWT_SECRET) {
console.error("ERREUR FATALE : JWT_SECRET n'est pas defini.");
process.exit(1);
}
const app = require('./app');
const port = process.env.PORT || 4000;
app.listen(port, () => {
console.log(`Backend demarre sur le port ${port}`);
});