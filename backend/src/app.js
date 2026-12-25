const express = require('express');
const cors = require('cors');
const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');
const adminRequestsRoutes = require('./routes/admin-requests');
const settingsRoutes = require('./routes/settings');
const meRoutes = require('./routes/me');
const requestsRoutes = require('./routes/requests');
const { errorHandler } = require('./middleware/error');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/health', healthRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin-requests', adminRequestsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/me', meRoutes);
app.use('/api/requests', requestsRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Route non trouvée' });
});
app.use(errorHandler);

module.exports = app;