const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { parsePositiveInt } = require('./parentAccess');

const MAX_JUSTIF_FILE_SIZE = 5 * 1024 * 1024; // 5 Mo
const ALLOWED_MIME_TYPES = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const JUSTIFICATIFS_DIR = path.resolve(__dirname, '../../uploads/justificatifs');

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    try {
      fs.mkdirSync(JUSTIFICATIFS_DIR, { recursive: true });
      cb(null, JUSTIFICATIFS_DIR);
    } catch (err) {
      cb(err);
    }
  },
  filename(_req, file, cb) {
    const ext = ALLOWED_MIME_TYPES[file.mimetype] || '';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const uploader = multer({
  storage,
  limits: {
    fileSize: MAX_JUSTIF_FILE_SIZE,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME_TYPES[file.mimetype]) {
      const err = new Error(
        'Format de fichier non supporté (PDF, JPG, PNG ou WebP uniquement)'
      );
      err.code = 'INVALID_FILE_TYPE';
      return cb(err);
    }
    return cb(null, true);
  },
}).single('justificatif');

function uploadJustificatif(req, res, next) {
  if (!req.is('multipart/form-data')) {
    return next();
  }

  // Vérifier les droits et l'ID avant d'écrire un fichier sur disque
  if (!req.eleveAccess || !req.eleveAccess.droit_justification) {
    return res.status(403).json({
      error: "Vous n'avez pas le droit de justifier pour cet élève",
    });
  }

  if (parsePositiveInt(req.params.absenceId) === null) {
    return res.status(400).json({
      error: "Identifiant d'absence invalide",
    });
  }

  return uploader(req, res, (err) => {
    if (!err) return next();

    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'Le fichier dépasse la taille maximale autorisée (5 Mo)',
      });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        error: 'Champ de fichier invalide (justificatif attendu)',
      });
    }
    if (err.code === 'INVALID_FILE_TYPE') {
      return res.status(400).json({ error: err.message });
    }
    return next(err);
  });
}

async function cleanupUploadedFile(file) {
  if (!file || !file.path) return;
  try {
    await fs.promises.unlink(file.path);
  } catch {
    // Fichier déjà absent
  }
}

module.exports = {
  JUSTIFICATIFS_DIR,
  MAX_JUSTIF_FILE_SIZE,
  ALLOWED_MIME_TYPES,
  uploadJustificatif,
  cleanupUploadedFile,
};