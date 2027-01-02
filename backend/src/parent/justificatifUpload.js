const { Buffer } = require('buffer');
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

const MIME_BY_EXT = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const DEFAULT_JUSTIFICATIFS_DIR = path.resolve(__dirname, '../../uploads/justificatifs');

function getJustificatifsDir() {
  return process.env.JUSTIFICATIFS_DIR
    ? path.resolve(process.env.JUSTIFICATIFS_DIR)
    : DEFAULT_JUSTIFICATIFS_DIR;
}

const MULTER_ERROR_MESSAGES = {
  LIMIT_FILE_SIZE: 'Le fichier dépasse la taille maximale autorisée (5 Mo)',
  LIMIT_FILE_COUNT: 'Un seul fichier justificatif est autorisé',
  LIMIT_UNEXPECTED_FILE: 'Champ de fichier invalide (justificatif attendu)',
  LIMIT_FIELD_KEY: 'Nom de champ invalide dans le formulaire',
  LIMIT_FIELD_VALUE: 'Valeur de champ trop volumineuse dans le formulaire',
  LIMIT_FIELD_COUNT: 'Trop de champs dans le formulaire',
  LIMIT_PART_COUNT: 'Trop de parties dans la requête multipart',
};

function matchesBytes(buffer, bytesRead, signature, offset = 0) {
  if (bytesRead < offset + signature.length) return false;
  for (let i = 0; i < signature.length; i += 1) {
    if (buffer[offset + i] !== signature[i]) return false;
  }
  return true;
}

async function detectFileSignature(filePath) {
  let handle;
  try {
    handle = await fs.promises.open(filePath, 'r');
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);

    // PDF : %PDF-
    if (matchesBytes(header, bytesRead, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
      return { mime: 'application/pdf', ext: '.pdf' };
    }
    // JPEG : FF D8 FF
    if (matchesBytes(header, bytesRead, [0xff, 0xd8, 0xff])) {
      return { mime: 'image/jpeg', ext: '.jpg' };
    }
    // PNG : 89 50 4E 47 0D 0A 1A 0A
    if (matchesBytes(header, bytesRead, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
      return { mime: 'image/png', ext: '.png' };
    }
    // WebP : RIFF....WEBP
    if (
      matchesBytes(header, bytesRead, [0x52, 0x49, 0x46, 0x46], 0) &&
      matchesBytes(header, bytesRead, [0x57, 0x45, 0x42, 0x50], 8)
    ) {
      return { mime: 'image/webp', ext: '.webp' };
    }

    return null;
  } finally {
    if (handle) {
      await handle.close();
    }
  }
}

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    try {
      const dir = getJustificatifsDir();
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    } catch (err) {
      cb(err);
    }
  },
  filename(_req, _file, cb) {
    // Stockage temporaire sans extension tant que la signature binaire n'est pas vérifiée
    cb(null, `${crypto.randomUUID()}.tmp`);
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

async function cleanupUploadedFile(file) {
  if (!file || !file.path) return;
  try {
    await fs.promises.unlink(file.path);
  } catch {
    // Fichier déjà absent
  }
}

async function cleanupStoredJustificatif(pieceJointe) {
  if (!pieceJointe || typeof pieceJointe !== 'string') return;
  const dir = getJustificatifsDir();
  const safeName = path.basename(pieceJointe);
  if (!safeName || safeName === '.' || safeName === '..') return;
  const fullPath = path.resolve(dir, safeName);
  if (!fullPath.startsWith(dir + path.sep)) return;
  try {
    await fs.promises.unlink(fullPath);
  } catch {
    // Fichier déjà absent
  }
}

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

  return uploader(req, res, async (err) => {
    if (err) {
      await cleanupUploadedFile(req.file);
      if (err instanceof multer.MulterError) {
        return res.status(400).json({
          error:
            MULTER_ERROR_MESSAGES[err.code] ||
            'Requête d’envoi de fichier invalide',
        });
      }
      if (err.code === 'INVALID_FILE_TYPE') {
        return res.status(400).json({ error: err.message });
      }
      if (err.code && MULTER_ERROR_MESSAGES[err.code]) {
        return res.status(400).json({
          error: MULTER_ERROR_MESSAGES[err.code],
        });
      }
      return next(err);
    }

    if (!req.file) {
      return next();
    }

    try {
      const detected = await detectFileSignature(req.file.path);
      if (!detected || detected.mime !== req.file.mimetype) {
        await cleanupUploadedFile(req.file);
        return res.status(400).json({
          error: !detected
            ? 'Contenu du fichier invalide (signature PDF, JPG, PNG ou WebP non reconnue)'
            : 'Le contenu du fichier ne correspond pas au format déclaré',
        });
      }

      const finalFilename = `${crypto.randomUUID()}${detected.ext}`;
      const finalPath = path.join(path.dirname(req.file.path), finalFilename);
      await fs.promises.rename(req.file.path, finalPath);
      req.file.filename = finalFilename;
      req.file.path = finalPath;
      req.file.detectedMimeType = detected.mime;
      return next();
    } catch (verifyErr) {
      await cleanupUploadedFile(req.file);
      return next(verifyErr);
    }
  });
}

module.exports = {
  JUSTIFICATIFS_DIR: DEFAULT_JUSTIFICATIFS_DIR,
  getJustificatifsDir,
  MAX_JUSTIF_FILE_SIZE,
  ALLOWED_MIME_TYPES,
  MIME_BY_EXT,
  detectFileSignature,
  uploadJustificatif,
  cleanupUploadedFile,
  cleanupStoredJustificatif,
};
