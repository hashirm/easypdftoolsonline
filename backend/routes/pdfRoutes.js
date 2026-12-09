const express = require('express');
const {
  createMulterUploader,
  verifyUploadedFileSignatures,
} = require('../middleware/uploadMiddleware');
const { pdfProcessingLimiter } = require('../middleware/rateLimiter');
const {
  handleMerge,
  handleSplit,
  handleCompress,
  handleImagesToPdf,
  handleRotate,
  handleDeletePages,
  handleWatermark,
  handleWordToPdf,
  handlePdfToWord,
  handleProtectPdf,
  handleUnlockPdf,
  handleOrganizePdf,
  handlePageNumbers,
  handlePdfToText,
} = require('../controllers/pdfController');

const router = express.Router();

const pdfUpload = createMulterUploader('pdf');
const imageUpload = createMulterUploader('image');
const wordUpload = createMulterUploader('word');

router.use(pdfProcessingLimiter);

// Phase 1 Endpoints
router.post(
  '/merge',
  pdfUpload.array('files', 20),
  verifyUploadedFileSignatures('pdf'),
  handleMerge
);

router.post(
  '/split',
  pdfUpload.single('file'),
  verifyUploadedFileSignatures('pdf'),
  handleSplit
);

router.post(
  '/compress',
  pdfUpload.single('file'),
  verifyUploadedFileSignatures('pdf'),
  handleCompress
);

router.post(
  '/jpg-to-pdf',
  imageUpload.array('files', 20),
  verifyUploadedFileSignatures('image'),
  handleImagesToPdf
);

router.post(
  '/rotate',
  pdfUpload.single('file'),
  verifyUploadedFileSignatures('pdf'),
  handleRotate
);

router.post(
  '/delete-pages',
  pdfUpload.single('file'),
  verifyUploadedFileSignatures('pdf'),
  handleDeletePages
);

router.post(
  '/watermark',
  pdfUpload.single('file'),
  verifyUploadedFileSignatures('pdf'),
  handleWatermark
);

// Phase 2 Endpoints
router.post(
  '/word-to-pdf',
  wordUpload.single('file'),
  verifyUploadedFileSignatures('word'),
  handleWordToPdf
);

router.post(
  '/pdf-to-word',
  pdfUpload.single('file'),
  verifyUploadedFileSignatures('pdf'),
  handlePdfToWord
);

router.post(
  '/protect',
  pdfUpload.single('file'),
  verifyUploadedFileSignatures('pdf'),
  handleProtectPdf
);

router.post(
  '/unlock',
  pdfUpload.single('file'),
  verifyUploadedFileSignatures('pdf'),
  handleUnlockPdf
);

router.post(
  '/organize',
  pdfUpload.single('file'),
  verifyUploadedFileSignatures('pdf'),
  handleOrganizePdf
);

router.post(
  '/page-numbers',
  pdfUpload.single('file'),
  verifyUploadedFileSignatures('pdf'),
  handlePageNumbers
);

router.post(
  '/pdf-to-text',
  pdfUpload.single('file'),
  verifyUploadedFileSignatures('pdf'),
  handlePdfToText
);

module.exports = router;
