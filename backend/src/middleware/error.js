const logger = require('../config/logger');

const CODES_DB_INDISPO = [
  'ECONNREFUSED',
  'ETIMEDOUT',
  '57P01',
  '57P02',
  '57P03',
  '08000',
  '08003',
  '08006',
  '08001',
];

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  logger.error('Erreur applicative', {
    message: err.message,
    code: err.code,
    path: req.originalUrl,
    method: req.method,
  });

  if (CODES_DB_INDISPO.includes(err.code)) {
    return res.status(503).json({
      error: 'Base de données indisponible. Merci de réessayer plus tard.',
    });
  }

  return res.status(500).json({ error: 'Erreur interne du serveur.' });
}

module.exports = { errorHandler };