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
} = require('../controllers/pdfController');

const router = express.Router();

const pdfUpload = createMulterUploader('pdf');
const imageUpload = createMulterUploader('image');

router.use(pdfProcessingLimiter);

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

module.exports = router;
