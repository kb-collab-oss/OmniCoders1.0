const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');
const adminRequestsRoutes = require('./routes/admin-requests');
const settingsRoutes = require('./routes/settings');
const meRoutes = require('./routes/me');
const elevesRoutes = require('./routes/eleves');
const requestsRoutes = require('./routes/requests');
const auditLogsRoutes = require('./routes/audit-logs');
const twoFaRoutes = require('./routes/2fa');
const etablissementsRoutes = require('./routes/etablissements');
const { errorHandler } = require('./middleware/error');

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());

// Rate limiting (désactivé en test/dev via DISABLE_RATE_LIMIT=true ou NODE_ENV=test)
const rateLimitDisabled =
  process.env.NODE_ENV === 'test' || process.env.DISABLE_RATE_LIMIT === 'true';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de tentatives, réessayez dans 15 minutes' },
  skip: () => rateLimitDisabled,
});

const requestsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Trop de demandes, réessayez dans 15 minutes' },
  skip: () => rateLimitDisabled,
});

app.use('/api/auth/login', loginLimiter);
app.use('/api/requests', requestsLimiter);

app.use('/health', healthRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/auth/2fa', twoFaRoutes);
app.use('/api/admin-requests', adminRequestsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/me', meRoutes);
app.use('/api/eleves', elevesRoutes);
app.use('/api/requests', requestsRoutes);
app.use('/api/audit-logs', auditLogsRoutes);
app.use('/api/etablissements', etablissementsRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Route non trouvée' });
});
app.use(errorHandler);

module.exports = app;