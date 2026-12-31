const express = require('express');
const cors = require('cors');

const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');
const twoFaRoutes = require('./routes/2fa');
const adminRequestsRoutes = require('./routes/admin-requests');
const requestsRoutes = require('./routes/requests');
const settingsRoutes = require('./routes/settings');
const enseignantRoutes = require('./routes/enseignant');
const auditLogsRoutes = require('./routes/audit-logs');
const etablissementsRoutes = require('./routes/etablissements');
const meRoutes = require('./routes/me');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/health', healthRoutes);
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/auth/2fa', twoFaRoutes);
app.use('/api/admin-requests', adminRequestsRoutes);
app.use('/api/audit-logs', auditLogsRoutes);
app.use('/api/requests', requestsRoutes);
app.use('/api/etablissements', etablissementsRoutes);
app.use('/api/me', meRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/enseignant', enseignantRoutes);

module.exports = app;
