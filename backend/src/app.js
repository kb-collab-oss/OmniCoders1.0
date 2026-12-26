const express = require('express');
const cors = require('cors');
const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');
const adminRequestsRoutes = require('./routes/admin-requests');
const settingsRoutes = require('./routes/settings');
const meRoutes = require('./routes/me');
const auditLogsRoutes = require('./routes/audit-logs');
const twoFaRoutes = require('./routes/2fa');
const requestsRoutes = require('./routes/requests');
const { errorHandler } = require('./middleware/error');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');


const app = express();
app.use(cors());
app.use(express.json());
app.use(helmet({
  contentSecurityPolicy: false,  // dev : désactivé pour permettre le HMR Vite
}));

// Rate limiting sur /auth/login (CDC §7.3)
// Désactivé en test/CI/dev (via NODE_ENV=test ou DISABLE_RATE_LIMIT=true)
// Actif uniquement en production (NODE_ENV=production)
const rateLimitDisabled =
  process.env.NODE_ENV === 'test' ||
  process.env.DISABLE_RATE_LIMIT === 'true';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de tentatives, réessayez dans 15 minutes' },
  skip: () => rateLimitDisabled,
});

app.use('/api/auth/login', loginLimiter);

app.use('/health', healthRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin-requests', adminRequestsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/me', meRoutes);
app.use('/api/audit-logs', auditLogsRoutes);
app.use('/api/auth/2fa', twoFaRoutes);
app.use('/api/requests', requestsRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Route non trouvée' });
});
app.use(errorHandler);

module.exports = app;