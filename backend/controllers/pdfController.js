const {
  mergePdfsBackend,
  splitPdfBackend,
  compressPdfBackend,
  imagesToPdfBackend,
  rotatePdfBackend,
  deletePagesBackend,
  watermarkPdfBackend,
} = require('../services/pdfBackendService');
const { cleanupUploadedFiles, TEMP_DIR } = require('../utils/fileCleanup');

function sendProcessedBuffer(res, result, filenameBase) {
  const safeBase = String(filenameBase || 'output')
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .slice(0, 80) || 'output';

  const outName = `${safeBase}.${result.extension}`;
  res.setHeader('Content-Type', result.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${outName}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (result.meta) {
    res.setHeader('X-Original-Size', String(result.meta.originalSize));
    res.setHeader('X-Compressed-Size', String(result.meta.compressedSize));
    res.setHeader('X-Did-Compress', String(result.meta.didCompress));
    res.setHeader('X-Compression-Engine', String(result.meta.engine));
  }

  return res.status(200).send(result.buffer);
}

async function handleMerge(req, res, next) {
  try {
    const result = await mergePdfsBackend(req.files);
    return sendProcessedBuffer(res, result, 'merged-document');
  } catch (err) {
    return next(err);
  } finally {
    await cleanupUploadedFiles(req);
  }
}

async function handleSplit(req, res, next) {
  try {
    const result = await splitPdfBackend(req.file, req.body || {});
    return sendProcessedBuffer(res, result, `${req.file.originalname}-split`);
  } catch (err) {
    return next(err);
  } finally {
    await cleanupUploadedFiles(req);
  }
}

async function handleCompress(req, res, next) {
  try {
    const result = await compressPdfBackend(req.file, {
      level: req.body?.level || 'balanced',
      tempDir: TEMP_DIR,
    });
    return sendProcessedBuffer(res, result, `${req.file.originalname}-optimized`);
  } catch (err) {
    return next(err);
  } finally {
    await cleanupUploadedFiles(req);
  }
}

async function handleImagesToPdf(req, res, next) {
  try {
    const result = await imagesToPdfBackend(req.files, req.body || {});
    return sendProcessedBuffer(res, result, 'converted-images');
  } catch (err) {
    return next(err);
  } finally {
    await cleanupUploadedFiles(req);
  }
}

async function handleRotate(req, res, next) {
  try {
    const result = await rotatePdfBackend(req.file, req.body || {});
    return sendProcessedBuffer(res, result, `${req.file.originalname}-rotated`);
  } catch (err) {
    return next(err);
  } finally {
    await cleanupUploadedFiles(req);
  }
}

async function handleDeletePages(req, res, next) {
  try {
    const result = await deletePagesBackend(req.file, req.body || {});
    return sendProcessedBuffer(res, result, `${req.file.originalname}-cleaned`);
  } catch (err) {
    return next(err);
  } finally {
    await cleanupUploadedFiles(req);
  }
}

async function handleWatermark(req, res, next) {
  try {
    const result = await watermarkPdfBackend(req.file, req.body || {});
    return sendProcessedBuffer(res, result, `${req.file.originalname}-watermarked`);
  } catch (err) {
    return next(err);
  } finally {
    await cleanupUploadedFiles(req);
  }
}

module.exports = {
  handleMerge,
  handleSplit,
  handleCompress,
  handleImagesToPdf,
  handleRotate,
  handleDeletePages,
  handleWatermark,
};
