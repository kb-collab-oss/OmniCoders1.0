require('dotenv').config();

// Tes sécurités anti-crash
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err.message);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

const app = require('./app');
const pool = require('./config/db');

// Ta route Healthcheck avec le test 503
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error('Healthcheck DB error:', err.message);
    res.status(503).json({ status: 'error', database: 'unreachable' });
  }
});

const port = process.env.PORT || 4000;

app.listen(port, () => {
  console.log(`Backend démarré sur le port ${port}`);
});