const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const adminUsersRoutes = require('./routes/admin-users');
const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');
const twoFaRoutes = require('./routes/2fa');
const adminRequestsRoutes = require('./routes/admin-requests');
const adminRoutes = require('./routes/admin');
const elevesRoutes = require('./routes/eleves');
const requestsRoutes = require('./routes/requests');
const settingsRoutes = require('./routes/settings');
const parentRoutes = require('./parent/parent');
const enseignantRoutes = require('./routes/enseignant');
const auditLogsRoutes = require('./routes/audit-logs');
const etablissementsRoutes = require('./routes/etablissements');
const meRoutes = require('./routes/me');
const { errorHandler } = require('./middleware/error');

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());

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
app.use('/api/admin-users', adminUsersRoutes);
app.use('/health', healthRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/auth/2fa', twoFaRoutes);
app.use('/api/admin-requests', adminRequestsRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/eleves', elevesRoutes);
app.use('/api/audit-logs', auditLogsRoutes);
app.use('/api/requests', requestsRoutes);
app.use('/api/etablissements', etablissementsRoutes);
app.use('/api/me', meRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/parent', parentRoutes);
app.use('/api/enseignant', enseignantRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Route non trouvée' });
});
app.use(errorHandler);

module.exports = app;