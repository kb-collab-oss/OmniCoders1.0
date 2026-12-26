// Middleware d'erreurs global : journalise et transforme les pannes DB en 503.
// Utilisé pour la résilience (slide 14) : le serveur ne crashe pas si PostgreSQL tombe.

const CODES_DB_INDISPO = [
  'ECONNREFUSED',
  'ETIMEDOUT',
  '57P01',  // admin_shutdown
  '57P02',  // crash_shutdown
  '57P03',  // cannot_connect_now
  '08000',  // connection_exception
  '08003',  // connection_does_not_exist
  '08006',  // connection_failure
  '08001',  // sqlclient_unable_to_establish_sqlconnection
];

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  console.error(JSON.stringify({
    ts: new Date().toISOString(),
    level: 'error',
    service: 'carnet-backend',
    message: 'Erreur applicative',
    error: err.message,
    code: err.code,
    path: req.originalUrl,
    method: req.method,
  }));

  if (CODES_DB_INDISPO.includes(err.code)) {
    return res.status(503).json({
      error: 'Base de données indisponible. Merci de réessayer plus tard.',
    });
  }

  return res.status(500).json({ error: 'Erreur interne du serveur.' });
}

module.exports = { errorHandler };