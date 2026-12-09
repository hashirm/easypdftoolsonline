const fs = require('fs/promises');
const path = require('path');
const { pathToFileURL } = require('url');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { v4: uuidv4 } = require('uuid');
const { PDFDocument, StandardFonts, rgb, degrees } = require('pdf-lib');
const JSZip = require('jszip');
const sharp = require('sharp');
const { encryptPdfBuffer, decryptPdfBuffer } = require('../utils/pdfCrypto');
const {
  sanitizeForWinAnsi,
  extractStructuredPagesFromPdfBuffer,
  buildDocxBufferFromPages,
  convertDocxBufferToPdfBuffer,
} = require('../utils/docxEngine');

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

/**
 * 8. Word (.doc / .docx) to PDF on backend
 * Primary: LibreOffice Writer headless (`soffice` / `libreoffice`) with isolated per-job profile.
 * Fallback: Built-in OOXML (.docx) renderer when LibreOffice is absent on a local dev machine.
 */
async function wordToPdfBackend(uploadedFile, { tempDir }) {
  const ext = path.extname(uploadedFile.originalname || uploadedFile.path).toLowerCase();
  const hasSoffice = await checkBinaryInstalled('soffice');
  const hasLibreOffice = !hasSoffice && (await checkBinaryInstalled('libreoffice'));
  const loBin = hasSoffice ? 'soffice' : hasLibreOffice ? 'libreoffice' : null;

  if (loBin) {
    const jobDir = path.join(tempDir, `lo-${uuidv4()}`);
    const profileDir = path.join(jobDir, 'profile');
    const outDir = path.join(jobDir, 'out');
    await fs.mkdir(profileDir, { recursive: true });
    await fs.mkdir(outDir, { recursive: true });

    try {
      const profileUrl = pathToFileURL(profileDir).href;
      await execFileAsync(
        loBin,
        [
          '--headless',
          '--nologo',
          '--nofirststartwizard',
          '--norestore',
          `-env:UserInstallation=${profileUrl}`,
          '--convert-to',
          'pdf:writer_pdf_Export',
          '--outdir',
          outDir,
          uploadedFile.path,
        ],
        { timeout: 60000 }
      );

      const outFiles = await fs.readdir(outDir);
      const pdfName = outFiles.find((f) => f.toLowerCase().endsWith('.pdf'));
      if (!pdfName) {
        const e = new Error('LibreOffice could not convert this Word document to PDF.');
        e.statusCode = 422;
        throw e;
      }
      const pdfBuffer = await fs.readFile(path.join(outDir, pdfName));
      return {
        buffer: pdfBuffer,
        contentType: 'application/pdf',
        extension: 'pdf',
        meta: {
          conversionEngine: 'libreoffice',
        },
      };
    } finally {
      await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  // Fallback when LibreOffice is not installed on local machine
  if (ext === '.docx') {
    const docxBuffer = await fs.readFile(uploadedFile.path);
    const pdfBuffer = await convertDocxBufferToPdfBuffer(docxBuffer);
    return {
      buffer: pdfBuffer,
      contentType: 'application/pdf',
      extension: 'pdf',
      meta: {
        conversionEngine: 'docx-ooxml',
      },
    };
  }

  const err = new Error(
    'LibreOffice Writer is required on the server to convert legacy binary .doc files. Upload a .docx file or deploy with the provided Docker image.'
  );
  err.statusCode = 503;
  throw err;
}

/**
 * 9. PDF to Word (.docx) on backend
 */
async function pdfToWordBackend(uploadedFile, { pageBreakBetweenPages = true } = {}) {
  // Validate structure & non-encrypted state
  await loadPdfFromDisk(uploadedFile.path, uploadedFile.originalname);
  const rawBuffer = await fs.readFile(uploadedFile.path);
  const pages = await extractStructuredPagesFromPdfBuffer(rawBuffer);

  const totalChars = pages.reduce((sum, p) => sum + (p.plainText || '').trim().length, 0);
  if (totalChars === 0) {
    const e = new Error(
      `"${uploadedFile.originalname}" contains no selectable text (it appears to be a scanned image PDF).`
    );
    e.statusCode = 422;
    throw e;
  }

  const baseTitle = path.basename(uploadedFile.originalname || 'document', '.pdf');
  const docxBuffer = await buildDocxBufferFromPages(pages, {
    title: baseTitle,
    pageBreakBetweenPages: String(pageBreakBetweenPages) !== 'false',
  });

  return {
    buffer: docxBuffer,
    contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    extension: 'docx',
    meta: {
      conversionEngine: 'ooxml-reconstructor',
    },
  };
}

/**
 * 10. Protect PDF (128-bit AES ISO 32000-1 Standard Encryption) on backend
 */
async function protectPdfBackend(
  uploadedFile,
  {
    userPassword = '',
    ownerPassword = '',
    allowPrinting = 'true',
    allowCopying = 'false',
    allowModifying = 'false',
    allowAnnotating = 'false',
  } = {}
) {
  const cleanUserPw = String(userPassword || '');
  if (cleanUserPw.length < 4) {
    const e = new Error('Password must be at least 4 characters long.');
    e.statusCode = 400;
    throw e;
  }

  const inputBuffer = await fs.readFile(uploadedFile.path);
  const encryptedBuffer = await encryptPdfBuffer(inputBuffer, {
    userPassword: cleanUserPw,
    ownerPassword: String(ownerPassword || cleanUserPw),
    permissions: {
      allowPrinting: String(allowPrinting) !== 'false',
      allowCopying: String(allowCopying) === 'true',
      allowModifying: String(allowModifying) === 'true',
      allowAnnotating: String(allowAnnotating) === 'true',
    },
  });

  return {
    buffer: encryptedBuffer,
    contentType: 'application/pdf',
    extension: 'pdf',
  };
}

/**
 * 11. Unlock PDF on backend (Strictly requires valid authorized password + confirmation)
 */
async function unlockPdfBackend(
  uploadedFile,
  { password = '', authorizedConfirmed = 'false' } = {}
) {
  if (String(authorizedConfirmed) !== 'true') {
    const e = new Error(
      'Authorization confirmation is required before unlocking a password-protected PDF.'
    );
    e.statusCode = 400;
    throw e;
  }
  if (!password || String(password).length === 0) {
    const e = new Error('Password is required to unlock an encrypted PDF.');
    e.statusCode = 400;
    throw e;
  }

  const inputBuffer = await fs.readFile(uploadedFile.path);
  const unlockedBuffer = await decryptPdfBuffer(inputBuffer, String(password));

  return {
    buffer: unlockedBuffer,
    contentType: 'application/pdf',
    extension: 'pdf',
  };
}

/**
 * 12. Organize PDF (Reorder, rotate, duplicate, insert blank pages, delete) on backend
 */
async function organizePdfBackend(uploadedFile, { pagePlan, pageOrder } = {}) {
  const src = await loadPdfFromDisk(uploadedFile.path, uploadedFile.originalname);
  const totalPages = src.getPageCount();
  const firstPageSize = src.getPage(0).getSize();

  let plan = [];
  if (pagePlan) {
    try {
      plan = typeof pagePlan === 'string' ? JSON.parse(pagePlan) : pagePlan;
    } catch {
      const e = new Error('Invalid JSON in pagePlan parameter.');
      e.statusCode = 400;
      throw e;
    }
  } else if (pageOrder) {
    const parsed = parsePageRangesBackend(pageOrder, totalPages);
    plan = parsed.flatPages.map((p) => ({ type: 'page', pageNumber: p, rotationDelta: 0 }));
  } else {
    const e = new Error('Either pagePlan or pageOrder is required.');
    e.statusCode = 400;
    throw e;
  }

  if (!Array.isArray(plan) || plan.length === 0) {
    const e = new Error('Organized PDF must retain at least 1 page.');
    e.statusCode = 400;
    throw e;
  }

  const outDoc = await PDFDocument.create();
  for (const item of plan) {
    if (item && item.type === 'blank') {
      const w = Number(item.width) > 50 ? Number(item.width) : firstPageSize.width;
      const h = Number(item.height) > 50 ? Number(item.height) : firstPageSize.height;
      outDoc.addPage([w, h]);
    } else {
      const pNum = Number(item?.pageNumber);
      if (!Number.isInteger(pNum) || pNum < 1 || pNum > totalPages) {
        const e = new Error(`Page number ${item?.pageNumber} is outside bounds (1-${totalPages}).`);
        e.statusCode = 400;
        throw e;
      }
      const [copied] = await outDoc.copyPages(src, [pNum - 1]);
      const delta = Number(item?.rotationDelta) || 0;
      if (delta % 360 !== 0) {
        const cur = copied.getRotation().angle || 0;
        copied.setRotation(degrees((((cur + delta) % 360) + 360) % 360));
      }
      outDoc.addPage(copied);
    }
  }

  const bytes = await outDoc.save({ useObjectStreams: true });
  return {
    buffer: Buffer.from(bytes),
    contentType: 'application/pdf',
    extension: 'pdf',
  };
}

function formatBackendPageLabel(format, num, total) {
  switch (format) {
    case 'page-n':
      return `Page ${num}`;
    case 'page-n-of-total':
      return `Page ${num} of ${total}`;
    case 'n-slash-total':
      return `${num} / ${total}`;
    case 'dash-n-dash':
      return `- ${num} -`;
    default:
      return `${num}`;
  }
}

/**
 * 13. Add PDF Page Numbers on backend
 */
async function addPageNumbersBackend(
  uploadedFile,
  {
    position = 'bottom-center',
    format = 'page-n-of-total',
    startNumber = 1,
    pageScope = 'all',
    customRange = '',
    fontSize = 11,
  } = {}
) {
  const doc = await loadPdfFromDisk(uploadedFile.path, uploadedFile.originalname);
  const pages = doc.getPages();
  const totalPages = pages.length;

  let targetPages = [];
  if (pageScope === 'skip-first') {
    if (totalPages < 2) {
      const e = new Error('Cannot skip first page on a 1-page PDF.');
      e.statusCode = 400;
      throw e;
    }
    for (let p = 2; p <= totalPages; p += 1) targetPages.push(p);
  } else if (pageScope === 'custom') {
    targetPages = parsePageRangesBackend(customRange, totalPages).uniqueSortedPages;
  } else {
    for (let p = 1; p <= totalPages; p += 1) targetPages.push(p);
  }

  const targetSet = new Set(targetPages);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = Math.min(36, Math.max(7, Number(fontSize) || 11));
  const safeStart = Math.max(1, Math.floor(Number(startNumber) || 1));
  const displayTotal = safeStart + targetPages.length - 1;
  const marginPt = 34;

  let counter = 0;
  pages.forEach((page, idx) => {
    if (targetSet.has(idx + 1)) {
      const currentNum = safeStart + counter;
      counter += 1;
      const label = sanitizeForWinAnsi(formatBackendPageLabel(format, currentNum, displayTotal));
      const tw = font.widthOfTextAtSize(label, size);
      const th = font.heightAtSize(size);
      const { width, height } = page.getSize();
      const isTop = String(position).startsWith('top-');
      const y = isTop ? Math.max(size, height - marginPt - th * 0.75) : marginPt;
      let x = (width - tw) / 2;
      if (String(position).endsWith('-left')) x = marginPt;
      else if (String(position).endsWith('-right')) x = Math.max(marginPt, width - marginPt - tw);

      page.drawText(label, {
        x,
        y,
        size,
        font,
        color: rgb(0.2, 0.25, 0.33),
      });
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
 * 14. PDF to Text (.txt) on backend
 */
async function pdfToTextBackend(
  uploadedFile,
  { includePageHeaders = 'true', pages = 'all' } = {}
) {
  await loadPdfFromDisk(uploadedFile.path, uploadedFile.originalname);
  const rawBuffer = await fs.readFile(uploadedFile.path);
  const extractedPages = await extractStructuredPagesFromPdfBuffer(rawBuffer);
  const totalPages = extractedPages.length;

  const targetNumbers =
    pages === 'all'
      ? extractedPages.map((p) => p.pageNumber)
      : parsePageRangesBackend(pages, totalPages).uniqueSortedPages;

  const withHeaders = String(includePageHeaders) !== 'false';
  const chunks = [];

  for (const pNum of targetNumbers) {
    const pageObj = extractedPages[pNum - 1];
    const body = (pageObj?.plainText || '').trim();
    if (withHeaders) {
      chunks.push(`--- Page ${pNum} of ${totalPages} ---\n${body || '[No selectable text on this page]'}`);
    } else if (body) {
      chunks.push(body);
    }
  }

  const finalString = chunks.join('\n\n');
  return {
    buffer: Buffer.from(finalString, 'utf8'),
    contentType: 'text/plain; charset=utf-8',
    extension: 'txt',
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
  wordToPdfBackend,
  pdfToWordBackend,
  protectPdfBackend,
  unlockPdfBackend,
  organizePdfBackend,
  addPageNumbersBackend,
  pdfToTextBackend,
};
