const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');
const JSZip = require('jszip');
const { v4: uuidv4 } = require('uuid');
const { UPLOADS_DIR, cleanupUploadedFiles } = require('../utils/fileCleanup');

const MAX_FILE_SIZE_BYTES = (Number(process.env.MAX_FILE_SIZE_MB) || 50) * 1024 * 1024;
const MAX_FILES = Number(process.env.MAX_FILES_PER_REQUEST) || 20;

const ALLOWED_EXTENSIONS = {
  pdf: new Set(['.pdf']),
  image: new Set(['.jpg', '.jpeg', '.png', '.webp']),
  word: new Set(['.doc', '.docx']),
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    // Randomized UUID filename prevents path traversal, collisions, and script execution
    const ext = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
    cb(null, `${uuidv4()}${ext || '.bin'}`);
  },
});

function createMulterUploader(expectedKind = 'pdf') {
  const allowedExtSet = ALLOWED_EXTENSIONS[expectedKind] || ALLOWED_EXTENSIONS.pdf;

  return multer({
    storage,
    limits: {
      fileSize: MAX_FILE_SIZE_BYTES,
      files: MAX_FILES,
    },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!allowedExtSet.has(ext)) {
        const msgMap = {
          pdf: 'Invalid file extension. Only .pdf documents are accepted.',
          image: 'Invalid image extension. Only .jpg, .jpeg, .png, and .webp images are accepted.',
          word: 'Invalid document extension. Only .docx and .doc Word documents are accepted.',
        };
        const err = new Error(msgMap[expectedKind] || msgMap.pdf);
        err.statusCode = 400;
        return cb(err);
      }
      return cb(null, true);
    },
  });
}

async function inspectMagicSignature(filePath, expectedKind) {
  const fh = await fs.open(filePath, 'r');
  let slice;
  try {
    const stat = await fh.stat();
    if (stat.size === 0) {
      return { valid: false, reason: 'Uploaded file is empty (0 bytes).' };
    }

    const buf = Buffer.alloc(32);
    const { bytesRead } = await fh.read(buf, 0, 32, 0);
    slice = buf.subarray(0, bytesRead);
  } finally {
    await fh.close();
  }

  if (expectedKind === 'pdf') {
    const ascii = slice.toString('latin1');
    if (!ascii.includes('%PDF-')) {
      return {
        valid: false,
        reason: 'File content does not match a valid PDF header signature.',
      };
    }
    return { valid: true };
  }

  if (expectedKind === 'image') {
    const isJpeg =
      slice.length >= 3 && slice[0] === 0xff && slice[1] === 0xd8 && slice[2] === 0xff;
    const isPng =
      slice.length >= 8 &&
      slice[0] === 0x89 &&
      slice[1] === 0x50 &&
      slice[2] === 0x4e &&
      slice[3] === 0x47;
    const isWebp =
      slice.length >= 12 &&
      slice.subarray(0, 4).toString('ascii') === 'RIFF' &&
      slice.subarray(8, 12).toString('ascii') === 'WEBP';

    if (!isJpeg && !isPng && !isWebp) {
      return {
        valid: false,
        reason: 'File content does not match a genuine JPEG, PNG, or WebP image signature.',
      };
    }
    return { valid: true };
  }

  if (expectedKind === 'word') {
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.docx') {
      const isZip =
        slice.length >= 4 &&
        slice[0] === 0x50 &&
        slice[1] === 0x4b &&
        (slice[2] === 0x03 || slice[2] === 0x05 || slice[2] === 0x07) &&
        (slice[3] === 0x04 || slice[3] === 0x06 || slice[3] === 0x08);
      if (!isZip) {
        return {
          valid: false,
          reason: 'File content does not match a valid DOCX (Office Open XML) signature.',
        };
      }
      try {
        const fullBuf = await fs.readFile(filePath);
        const zip = await JSZip.loadAsync(fullBuf);
        if (!zip.file('word/document.xml')) {
          return {
            valid: false,
            reason: 'ZIP archive does not contain a valid Microsoft Word word/document.xml payload.',
          };
        }
      } catch {
        return {
          valid: false,
          reason: 'DOCX archive is corrupted or unreadable.',
        };
      }
      return { valid: true };
    }

    if (ext === '.doc') {
      const isOle2 =
        slice.length >= 8 &&
        slice[0] === 0xd0 &&
        slice[1] === 0xcf &&
        slice[2] === 0x11 &&
        slice[3] === 0xe0 &&
        slice[4] === 0xa1 &&
        slice[5] === 0xb1 &&
        slice[6] === 0x1a &&
        slice[7] === 0xe1;
      if (!isOle2) {
        return {
          valid: false,
          reason: 'File content does not match a genuine Microsoft Word (.doc) OLE2 binary signature.',
        };
      }
      return { valid: true };
    }
  }

  return { valid: true };
}

/**
 * Post-upload middleware that inspects binary magic bytes of every uploaded file
 * and immediately deletes non-matching files from disk.
 */
function verifyUploadedFileSignatures(expectedKind = 'pdf') {
  return async (req, _res, next) => {
    const files = [];
    if (req.file) files.push(req.file);
    if (Array.isArray(req.files)) files.push(...req.files);

    if (files.length === 0) {
      const err = new Error('No file was uploaded.');
      err.statusCode = 400;
      return next(err);
    }

    try {
      for (const f of files) {
        const check = await inspectMagicSignature(f.path, expectedKind);
        if (!check.valid) {
          await cleanupUploadedFiles(req);
          const err = new Error(`Rejected "${f.originalname}": ${check.reason}`);
          err.statusCode = 400;
          return next(err);
        }
      }
      return next();
    } catch (err) {
      await cleanupUploadedFiles(req);
      return next(err);
    }
  };
}

module.exports = {
  createMulterUploader,
  verifyUploadedFileSignatures,
};
