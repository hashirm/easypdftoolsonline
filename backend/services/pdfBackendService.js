const fs = require('fs/promises');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { PDFDocument, StandardFonts, rgb, degrees } = require('pdf-lib');
const JSZip = require('jszip');
const sharp = require('sharp');

const execFileAsync = promisify(execFile);

async function checkBinaryInstalled(binaryName) {
  try {
    await execFileAsync('which', [binaryName], { timeout: 2500 });
    return true;
  } catch {
    return false;
  }
}

function parsePageRangesBackend(input, totalPages) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Page range is required (e.g., 1-3, 5).');

  const tokens = raw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0) throw new Error('Invalid empty page range.');

  const segments = [];
  const flatPages = [];

  for (const token of tokens) {
    const single = /^(\d+)$/.exec(token);
    const range = /^(\d+)\s*-\s*(\d+)$/.exec(token);

    if (single) {
      const p = parseInt(single[1], 10);
      if (p < 1 || p > totalPages) {
        throw new Error(`Page ${p} is outside document bounds (1-${totalPages}).`);
      }
      segments.push({ label: `page-${p}`, pages: [p] });
      flatPages.push(p);
    } else if (range) {
      const start = parseInt(range[1], 10);
      const end = parseInt(range[2], 10);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages || start > end) {
        throw new Error(`Invalid page range "${token}" for a ${totalPages}-page PDF.`);
      }
      const pages = [];
      for (let p = start; p <= end; p += 1) {
        pages.push(p);
        flatPages.push(p);
      }
      segments.push({ label: `pages-${start}-${end}`, pages });
    } else {
      throw new Error(`Invalid page range format "${token}".`);
    }
  }

  return {
    segments,
    flatPages,
    uniqueSortedPages: Array.from(new Set(flatPages)).sort((a, b) => a - b),
  };
}

async function loadPdfFromDisk(filePath, displayName = 'document.pdf') {
  const bytes = await fs.readFile(filePath);
  try {
    const doc = await PDFDocument.load(bytes, {
      updateMetadata: false,
      throwOnInvalidObject: true,
    });
    const pages = doc.getPages();
    if (!pages || pages.length === 0) {
      const emptyErr = new Error('PDF contains zero valid pages.');
      emptyErr.isCorrupt = true;
      throw emptyErr;
    }
    return doc;
  } catch (err) {
    if (String(err?.message || '').toLowerCase().includes('encrypted')) {
      const e = new Error(`"${displayName}" is password-protected.`);
      e.statusCode = 422;
      throw e;
    }
    const e = new Error(`"${displayName}" is corrupted or not a supported PDF file.`);
    e.statusCode = 422;
    throw e;
  }
}

/**
 * 1. Merge PDFs on backend
 */
async function mergePdfsBackend(uploadedFiles) {
  if (!uploadedFiles || uploadedFiles.length < 2) {
    const e = new Error('At least 2 PDF files are required to merge.');
    e.statusCode = 400;
    throw e;
  }

  const merged = await PDFDocument.create();
  for (const file of uploadedFiles) {
    const src = await loadPdfFromDisk(file.path, file.originalname);
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }

  const outBytes = await merged.save({ useObjectStreams: true });
  return {
    buffer: Buffer.from(outBytes),
    contentType: 'application/pdf',
    extension: 'pdf',
  };
}

/**
 * 2. Split PDF on backend
 */
async function splitPdfBackend(uploadedFile, { mode = 'ranges', ranges = '1', mergeRanges = true }) {
  const src = await loadPdfFromDisk(uploadedFile.path, uploadedFile.originalname);
  const totalPages = src.getPageCount();

  if (mode === 'all') {
    const zip = new JSZip();
    for (let i = 0; i < totalPages; i += 1) {
      const doc = await PDFDocument.create();
      const [copied] = await doc.copyPages(src, [i]);
      doc.addPage(copied);
      zip.file(`page-${i + 1}.pdf`, await doc.save({ useObjectStreams: true }));
    }
    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    return {
      buffer: zipBuffer,
      contentType: 'application/zip',
      extension: 'zip',
    };
  }

  const { segments, flatPages } = parsePageRangesBackend(ranges, totalPages);
  if (String(mergeRanges) !== 'false' || segments.length === 1) {
    const doc = await PDFDocument.create();
    const copied = await doc.copyPages(
      src,
      flatPages.map((p) => p - 1)
    );
    copied.forEach((p) => doc.addPage(p));
    const bytes = await doc.save({ useObjectStreams: true });
    return {
      buffer: Buffer.from(bytes),
      contentType: 'application/pdf',
      extension: 'pdf',
    };
  }

  const zip = new JSZip();
  for (const seg of segments) {
    const doc = await PDFDocument.create();
    const copied = await doc.copyPages(
      src,
      seg.pages.map((p) => p - 1)
    );
    copied.forEach((p) => doc.addPage(p));
    zip.file(`${seg.label}.pdf`, await doc.save({ useObjectStreams: true }));
  }
  const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  return {
    buffer: zipBuffer,
    contentType: 'application/zip',
    extension: 'zip',
  };
}

/**
 * 3. Compress PDF on backend (Ghostscript if installed on VPS/Docker, else pdf-lib stream compression).
 * Never claims compression if output >= original size.
 */
async function compressPdfBackend(uploadedFile, { level = 'balanced', tempDir }) {
  const originalBuffer = await fs.readFile(uploadedFile.path);
  const originalSize = originalBuffer.length;
  // Validate PDF structure first
  const doc = await loadPdfFromDisk(uploadedFile.path, uploadedFile.originalname);

  let candidateBuffer = null;
  const hasGhostscript = await checkBinaryInstalled('gs');

  if (hasGhostscript && level !== 'lossless') {
    const gsSetting = level === 'strong' ? '/screen' : '/ebook';
    const gsOutPath = path.join(tempDir, `gs-${path.basename(uploadedFile.path)}`);
    try {
      await execFileAsync(
        'gs',
        [
          '-sDEVICE=pdfwrite',
          '-dCompatibilityLevel=1.4',
          `-dPDFSETTINGS=${gsSetting}`,
          '-dNOPAUSE',
          '-dQUIET',
          '-dBATCH',
          '-dSAFER',
          `-sOutputFile=${gsOutPath}`,
          uploadedFile.path,
        ],
        { timeout: 45000 }
      );
      candidateBuffer = await fs.readFile(gsOutPath);
    } finally {
      await fs.unlink(gsOutPath).catch(() => {});
    }
  } else {
    doc.setTitle('');
    doc.setProducer('');
    doc.setCreator('');
    const saved = await doc.save({ useObjectStreams: true });
    candidateBuffer = Buffer.from(saved);
  }

  const didCompress = candidateBuffer.length < originalSize;
  const finalBuffer = didCompress ? candidateBuffer : originalBuffer;

  return {
    buffer: finalBuffer,
    contentType: 'application/pdf',
    extension: 'pdf',
    meta: {
      originalSize,
      compressedSize: finalBuffer.length,
      candidateSize: candidateBuffer.length,
      didCompress,
      engine: hasGhostscript && level !== 'lossless' ? 'ghostscript' : 'pdf-lib',
    },
  };
}

/**
 * 4. JPG/PNG/WebP to PDF on backend using Sharp + pdf-lib
 */
async function imagesToPdfBackend(uploadedFiles, { pageSize = 'a4', margin = 24 } = {}) {
  if (!uploadedFiles || uploadedFiles.length === 0) {
    const e = new Error('At least one image file is required.');
    e.statusCode = 400;
    throw e;
  }

  const pdfDoc = await PDFDocument.create();
  const marginPt = Math.max(0, Math.min(72, Number(margin) || 24));

  for (const file of uploadedFiles) {
    // Auto-orient EXIF and normalize to clean JPEG via Sharp
    const imagePipeline = sharp(file.path).rotate();
    const metadata = await imagePipeline.metadata();
    const jpegBuffer = await imagePipeline.jpeg({ quality: 90 }).toBuffer();

    const embedded = await pdfDoc.embedJpg(jpegBuffer);
    const imgW = embedded.width || metadata.width || 600;
    const imgH = embedded.height || metadata.height || 800;

    let pageW = 595.28;
    let pageH = 841.89;
    if (pageSize === 'letter') {
      pageW = 612;
      pageH = 792;
    }
    if (pageSize === 'fit') {
      pageW = imgW + marginPt * 2;
      pageH = imgH + marginPt * 2;
    } else if (imgW > imgH) {
      [pageW, pageH] = [pageH, pageW];
    }

    const availW = Math.max(10, pageW - marginPt * 2);
    const availH = Math.max(10, pageH - marginPt * 2);
    const scale = Math.min(availW / imgW, availH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;

    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  const bytes = await pdfDoc.save({ useObjectStreams: true });
  return {
    buffer: Buffer.from(bytes),
    contentType: 'application/pdf',
    extension: 'pdf',
  };
}

/**
 * 5. Rotate PDF on backend
 */
async function rotatePdfBackend(uploadedFile, { angle = 90, pages = 'all' } = {}) {
  const delta = Number(angle);
  if (![90, 180, 270, -90, -180, -270].includes(delta)) {
    const e = new Error('Rotation angle must be a multiple of 90 degrees.');
    e.statusCode = 400;
    throw e;
  }

  const doc = await loadPdfFromDisk(uploadedFile.path, uploadedFile.originalname);
  const allPages = doc.getPages();
  const targetSet =
    pages === 'all'
      ? new Set(allPages.map((_, i) => i + 1))
      : new Set(parsePageRangesBackend(pages, allPages.length).uniqueSortedPages);

  allPages.forEach((page, idx) => {
    if (targetSet.has(idx + 1)) {
      const current = page.getRotation().angle || 0;
      page.setRotation(degrees((((current + delta) % 360) + 360) % 360));
    }
  });

  const bytes = await doc.save({ useObjectStreams: true });
  return {
    buffer: Buffer.from(bytes),
    contentType: 'application/pdf',
    extension: 'pdf',
  };
}

/**
 * 6. Delete PDF pages on backend
 */
async function deletePagesBackend(uploadedFile, { pagesToDelete }) {
  const src = await loadPdfFromDisk(uploadedFile.path, uploadedFile.originalname);
  const total = src.getPageCount();
  const parsed = parsePageRangesBackend(pagesToDelete, total);
  const deleteSet = new Set(parsed.uniqueSortedPages);

  if (deleteSet.size >= total) {
    const e = new Error('Cannot delete all pages from a PDF document.');
    e.statusCode = 400;
    throw e;
  }

  const keptIndices = [];
  for (let p = 1; p <= total; p += 1) {
    if (!deleteSet.has(p)) keptIndices.push(p - 1);
  }

  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(src, keptIndices);
  copied.forEach((p) => outDoc.addPage(p));
  const bytes = await outDoc.save({ useObjectStreams: true });
  return {
    buffer: Buffer.from(bytes),
    contentType: 'application/pdf',
    extension: 'pdf',
  };
}

/**
 * 7. Watermark PDF on backend
 */
async function watermarkPdfBackend(
  uploadedFile,
  { text = 'CONFIDENTIAL', fontSize = 44, opacity = 0.28, angle = -35 } = {}
) {
  const cleanText = String(text || '').trim();
  if (!cleanText || cleanText.length > 80) {
    const e = new Error('Watermark text must be between 1 and 80 characters.');
    e.statusCode = 400;
    throw e;
  }

  const doc = await loadPdfFromDisk(uploadedFile.path, uploadedFile.originalname);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const size = Math.min(120, Math.max(10, Number(fontSize) || 44));
  const op = Math.min(1, Math.max(0.05, Number(opacity) || 0.28));
  const deg = Number(angle) || -35;
  const rad = (deg * Math.PI) / 180;
  const tw = font.widthOfTextAtSize(cleanText, size);
  const th = font.heightAtSize(size);

  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const dx = tw / 2;
    const dy = th / 3;
    page.drawText(cleanText, {
      x: width / 2 - (dx * Math.cos(rad) - dy * Math.sin(rad)),
      y: height / 2 - (dx * Math.sin(rad) + dy * Math.cos(rad)),
      size,
      font,
      color: rgb(0.82, 0.15, 0.15),
      opacity: op,
      rotate: degrees(deg),
    });
  }

  const bytes = await doc.save({ useObjectStreams: true });
  return {
    buffer: Buffer.from(bytes),
    contentType: 'application/pdf',
    extension: 'pdf',
  };
}

module.exports = {
  checkBinaryInstalled,
  mergePdfsBackend,
  splitPdfBackend,
  compressPdfBackend,
  imagesToPdfBackend,
  rotatePdfBackend,
  deletePagesBackend,
  watermarkPdfBackend,
};
