// Journal structuré JSON : une ligne = un événement, exploitable par docker logs / SIEM.
// Sert pour la slide 14 (observabilité : traçabilité des accès et erreurs).

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const NIVEAU_COURANT = LEVELS[process.env.LOG_LEVEL] || LEVELS.info;

function emit(level, message, meta = {}) {
  if (LEVELS[level] < NIVEAU_COURANT) return;
  const entree = {
    ts: new Date().toISOString(),
    level,
    service: 'carnet-backend',
    message,
    ...meta,
  };
  const ligne = JSON.stringify(entree);
  if (level === 'error' || level === 'warn') {
    console.error(ligne);
  } else {
    console.log(ligne);
  }
}

module.exports = {
  debug: (m, meta) => emit('debug', m, meta),
  info:  (m, meta) => emit('info',  m, meta),
  warn:  (m, meta) => emit('warn',  m, meta),
  error: (m, meta) => emit('error', m, meta),
};