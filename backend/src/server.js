const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
const { authenticate } = require('./middleware/auth');
require('dotenv').config();

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err.message);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

const authRoutes = require('./routes/auth');
const adminRequestsRoutes = require('./routes/admin-requests');
const settingsRoutes = require('./routes/settings');

const app = express();
app.use(cors());
app.use(express.json());

// Route factice pour le test
app.get('/api/me/notes', authenticate, (req, res) => {
  res.json({ message: "Notes de l'utilisateur" });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin/requests', adminRequestsRoutes);
app.use('/api/admin/settings', settingsRoutes);

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    console.error('Healthcheck DB error:', err.message);
    res.status(503).json({ status: 'error', database: 'unreachable' });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Backend démarré sur le port ${PORT}`);
});