import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import JSZip from 'jszip';
import { parsePageRanges } from '../utils/pageRanges.js';
import { sanitizeBaseName } from './fileValidation.js';

function hexToRgbValues(hex = '#4F46E5') {
  const clean = hex.replace('#', '');
  const bigint = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  if (Number.isNaN(bigint)) return { r: 0.31, g: 0.27, b: 0.9 };
  return {
    r: ((bigint >> 16) & 255) / 255,
    g: ((bigint >> 8) & 255) / 255,
    b: (bigint & 255) / 255,
  };
}

async function loadPdfLibDocument(file) {
  const bytes = await file.arrayBuffer();
  try {
    const doc = await PDFDocument.load(bytes, {
      updateMetadata: false,
      throwOnInvalidObject: true,
    });
    const pages = doc.getPages();
    if (!pages || pages.length === 0) {
      throw new Error('Zero pages found');
    }
    return doc;
  } catch (err) {
    const msg = String(err?.message || '');
    if (msg.toLowerCase().includes('encrypted')) {
      throw new Error(
        `"${file.name}" is encrypted with password protection and cannot be modified without unlocking.`
      );
    }
    throw new Error(`"${file.name}" could not be parsed. It may be damaged or corrupted.`);
  }
}

function canvasToBlob(canvas, mimeType = 'image/jpeg', quality = 0.85) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode rendered canvas image.'));
      },
      mimeType,
      quality
    );
  });
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Unable to decode image "${file.name}".`));
    };
    img.src = url;
  });
}

/**
 * 1. MERGE PDF
 */
export async function mergePdfFiles(files, onProgress) {
  if (!files || files.length < 2) {
    throw new Error('Please upload at least 2 PDF files to merge.');
  }

  const mergedPdf = await PDFDocument.create();
  let totalPages = 0;

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const srcDoc = await loadPdfLibDocument(file);
    const indices = srcDoc.getPageIndices();
    const copiedPages = await mergedPdf.copyPages(srcDoc, indices);
    copiedPages.forEach((p) => mergedPdf.addPage(p));
    totalPages += copiedPages.length;

    if (onProgress) {
      onProgress(Math.round(((i + 1) / files.length) * 90));
    }
  }

  const pdfBytes = await mergedPdf.save({ useObjectStreams: true });
  if (onProgress) onProgress(100);

  return {
    blob: new Blob([pdfBytes], { type: 'application/pdf' }),
    totalPages,
  };
}

/**
 * 2. SPLIT PDF
 */
export async function splitPdfFile(
  file,
  { mode = 'ranges', rangeInput = '1', mergeRanges = true } = {},
  onProgress
) {
  const srcDoc = await loadPdfLibDocument(file);
  const totalPages = srcDoc.getPageCount();
  const baseName = sanitizeBaseName(file.name);

  if (mode === 'all') {
    if (totalPages === 1) {
      const singleDoc = await PDFDocument.create();
      const [copied] = await singleDoc.copyPages(srcDoc, [0]);
      singleDoc.addPage(copied);
      const bytes = await singleDoc.save({ useObjectStreams: true });
      if (onProgress) onProgress(100);
      return {
        blob: new Blob([bytes], { type: 'application/pdf' }),
        filename: `${baseName}-page-1.pdf`,
        isZip: false,
        extractedCount: 1,
      };
    }

    const zip = new JSZip();
    for (let i = 0; i < totalPages; i += 1) {
      const outDoc = await PDFDocument.create();
      const [copied] = await outDoc.copyPages(srcDoc, [i]);
      outDoc.addPage(copied);
      const bytes = await outDoc.save({ useObjectStreams: true });
      zip.file(`${baseName}-page-${i + 1}.pdf`, bytes);
      if (onProgress) {
        onProgress(Math.round(((i + 1) / totalPages) * 90));
      }
    }

    const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    if (onProgress) onProgress(100);
    return {
      blob: zipBlob,
      filename: `${baseName}-split-pages.zip`,
      isZip: true,
      extractedCount: totalPages,
    };
  }

  // Custom range mode
  const { segments, flatPages } = parsePageRanges(rangeInput, totalPages);

  if (mergeRanges || segments.length === 1) {
    const outDoc = await PDFDocument.create();
    const zeroBased = flatPages.map((p) => p - 1);
    const copiedPages = await outDoc.copyPages(srcDoc, zeroBased);
    copiedPages.forEach((p) => outDoc.addPage(p));
    const bytes = await outDoc.save({ useObjectStreams: true });
    if (onProgress) onProgress(100);
    return {
      blob: new Blob([bytes], { type: 'application/pdf' }),
      filename: `${baseName}-extracted.pdf`,
      isZip: false,
      extractedCount: copiedPages.length,
    };
  }

  // Separate PDF per range packaged into a ZIP
  const zip = new JSZip();
  for (let s = 0; s < segments.length; s += 1) {
    const seg = segments[s];
    const outDoc = await PDFDocument.create();
    const copiedPages = await outDoc.copyPages(
      srcDoc,
      seg.pages.map((p) => p - 1)
    );
    copiedPages.forEach((p) => outDoc.addPage(p));
    const bytes = await outDoc.save({ useObjectStreams: true });
    zip.file(`${baseName}-${seg.label}.pdf`, bytes);
    if (onProgress) {
      onProgress(Math.round(((s + 1) / segments.length) * 90));
    }
  }

  const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  if (onProgress) onProgress(100);
  return {
    blob: zipBlob,
    filename: `${baseName}-split-ranges.zip`,
    isZip: true,
    extractedCount: segments.length,
  };
}

/**
 * 3. COMPRESS PDF
 * Strictly truthful: never claims compression occurred if output >= original size.
 */
export async function compressPdfFile(file, { level = 'balanced' } = {}, onProgress) {
  const originalSize = file.size;
  let candidateBytes;

  if (level === 'lossless') {
    const doc = await loadPdfLibDocument(file);
    doc.setTitle('');
    doc.setProducer('');
    doc.setCreator('');
    if (onProgress) onProgress(55);
    candidateBytes = await doc.save({
      useObjectStreams: true,
      addDefaultPage: false,
      objectsPerTick: 100,
    });
    if (onProgress) onProgress(95);
  } else {
    // Visual re-compression via PDF.js rasterization at controlled DPI & JPEG quality
    const { pdfjsLib } = await import('./pdfPreviewService.js');
    const dpi = level === 'strong' ? 105 : 144;
    const jpegQuality = level === 'strong' ? 0.52 : 0.72;
    const scale = dpi / 72;

    const rawBuffer = await file.arrayBuffer();
    let pdfDoc;
    try {
      pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(rawBuffer) }).promise;
    } catch (err) {
      if (err?.name === 'PasswordException') {
        throw new Error(`"${file.name}" is password-protected.`);
      }
      throw new Error(`"${file.name}" could not be decoded for compression.`);
    }

    try {
      const outPdf = await PDFDocument.create();
      const total = pdfDoc.numPages;

      for (let i = 1; i <= total; i += 1) {
        const page = await pdfDoc.getPage(i);
        const origViewport = page.getViewport({ scale: 1 });
        const renderViewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(renderViewport.width));
        canvas.height = Math.max(1, Math.floor(renderViewport.height));
        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;
        const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', jpegQuality);
        const jpegBytes = await jpegBlob.arrayBuffer();

        const embeddedJpg = await outPdf.embedJpg(jpegBytes);
        const pdfPage = outPdf.addPage([origViewport.width, origViewport.height]);
        pdfPage.drawImage(embeddedJpg, {
          x: 0,
          y: 0,
          width: origViewport.width,
          height: origViewport.height,
        });

        page.cleanup();
        if (onProgress) {
          onProgress(Math.round((i / total) * 90));
        }
      }

      candidateBytes = await outPdf.save({ useObjectStreams: true });
    } finally {
      await pdfDoc.destroy();
    }
  }

  const candidateSize = candidateBytes.byteLength;
  if (onProgress) onProgress(100);

  if (candidateSize < originalSize) {
    const savedBytes = originalSize - candidateSize;
    const savedPercent = Number(((savedBytes / originalSize) * 100).toFixed(1));
    return {
      blob: new Blob([candidateBytes], { type: 'application/pdf' }),
      didCompress: true,
      originalSize,
      finalSize: candidateSize,
      candidateSize,
      savedBytes,
      savedPercent,
    };
  }

  // Output was NOT smaller — return original file honestly without claiming compression
  const originalBytes = await file.arrayBuffer();
  return {
    blob: new Blob([originalBytes], { type: 'application/pdf' }),
    didCompress: false,
    originalSize,
    finalSize: originalSize,
    candidateSize,
    savedBytes: 0,
    savedPercent: 0,
  };
}

/**
 * 4. JPG / PNG / WEBP TO PDF
 */
export async function convertImagesToPdf(
  files,
  { pageSize = 'a4', orientation = 'auto', margin = 'small' } = {},
  onProgress
) {
  if (!files || files.length === 0) {
    throw new Error('Please upload at least one image.');
  }

  const PAGE_PRESETS = {
    a4: [595.28, 841.89],
    letter: [612, 792],
  };
  const MARGIN_MAP = {
    none: 0,
    small: 24,
    large: 52,
  };

  const marginPt = MARGIN_MAP[margin] ?? 24;
  const pdfDoc = await PDFDocument.create();

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const img = await loadImageElement(file);
    const imgW = img.naturalWidth || img.width;
    const imgH = img.naturalHeight || img.height;

    // Normalize via canvas to handle EXIF orientation, WebP, and 16-bit/CMYK edge cases cleanly
    const canvas = document.createElement('canvas');
    canvas.width = imgW;
    canvas.height = imgH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, imgW, imgH);
    ctx.drawImage(img, 0, 0, imgW, imgH);

    const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
    const normalizedBlob = await canvasToBlob(
      canvas,
      isPng ? 'image/png' : 'image/jpeg',
      0.92
    );
    const imgBytes = await normalizedBlob.arrayBuffer();
    const embeddedImage = isPng
      ? await pdfDoc.embedPng(imgBytes)
      : await pdfDoc.embedJpg(imgBytes);

    let pageW;
    let pageH;

    if (pageSize === 'fit') {
      pageW = imgW + marginPt * 2;
      pageH = imgH + marginPt * 2;
    } else {
      const [presetW, presetH] = PAGE_PRESETS[pageSize] || PAGE_PRESETS.a4;
      const useLandscape =
        orientation === 'landscape' || (orientation === 'auto' && imgW > imgH);
      pageW = useLandscape ? presetH : presetW;
      pageH = useLandscape ? presetW : presetH;
    }

    const availW = Math.max(10, pageW - marginPt * 2);
    const availH = Math.max(10, pageH - marginPt * 2);
    const scale = Math.min(availW / imgW, availH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    const drawX = (pageW - drawW) / 2;
    const drawY = (pageH - drawH) / 2;

    const page = pdfDoc.addPage([pageW, pageH]);
    page.drawImage(embeddedImage, {
      x: drawX,
      y: drawY,
      width: drawW,
      height: drawH,
    });

    if (onProgress) {
      onProgress(Math.round(((i + 1) / files.length) * 92));
    }
  }

  const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
  if (onProgress) onProgress(100);

  return {
    blob: new Blob([pdfBytes], { type: 'application/pdf' }),
    pageCount: files.length,
  };
}

/**
 * 5. PDF TO JPG
 */
export async function convertPdfToJpgPages(
  file,
  { dpi = 150, quality = 0.88 } = {},
  onProgress
) {
  const { pdfjsLib } = await import('./pdfPreviewService.js');
  const scale = dpi / 72;
  const baseName = sanitizeBaseName(file.name);
  const rawBuffer = await file.arrayBuffer();
  let pdfDoc;

  try {
    pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(rawBuffer) }).promise;
  } catch (err) {
    if (err?.name === 'PasswordException') {
      throw new Error(`"${file.name}" is password-protected.`);
    }
    throw new Error(`"${file.name}" could not be rendered.`);
  }

  try {
    const total = pdfDoc.numPages;
    const images = [];
    const zip = new JSZip();

    for (let i = 1; i <= total; i += 1) {
      const page = await pdfDoc.getPage(i);
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;
      const jpgBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
      const filename = `${baseName}-page-${String(i).padStart(2, '0')}.jpg`;
      const previewUrl = URL.createObjectURL(jpgBlob);

      images.push({
        pageNumber: i,
        filename,
        blob: jpgBlob,
        size: jpgBlob.size,
        width: canvas.width,
        height: canvas.height,
        previewUrl,
      });

      zip.file(filename, await jpgBlob.arrayBuffer());
      page.cleanup();

      if (onProgress) {
        onProgress(Math.round((i / total) * 90));
      }
      if (i % 4 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
    if (onProgress) onProgress(100);

    return {
      images,
      zipBlob,
      zipFilename: `${baseName}-jpg-images.zip`,
    };
  } finally {
    await pdfDoc.destroy();
  }
}

/**
 * 6. ROTATE PDF
 */
export async function rotatePdfPages(file, rotationsByPage = {}, onProgress) {
  const pdfDoc = await loadPdfLibDocument(file);
  const pages = pdfDoc.getPages();

  pages.forEach((page, idx) => {
    const delta = rotationsByPage[idx + 1] || 0;
    if (delta !== 0) {
      const current = page.getRotation().angle || 0;
      const updated = (((current + delta) % 360) + 360) % 360;
      page.setRotation(degrees(updated));
    }
    if (onProgress) {
      onProgress(Math.round(((idx + 1) / pages.length) * 85));
    }
  });

  const bytes = await pdfDoc.save({ useObjectStreams: true });
  if (onProgress) onProgress(100);

  return {
    blob: new Blob([bytes], { type: 'application/pdf' }),
    pageCount: pages.length,
  };
}

/**
 * 7. DELETE PDF PAGES
 */
export async function deleteSelectedPdfPages(file, pagesToDelete = [], onProgress) {
  const srcDoc = await loadPdfLibDocument(file);
  const totalPages = srcDoc.getPageCount();
  const deleteSet = new Set(pagesToDelete);

  if (deleteSet.size === 0) {
    throw new Error('Please select at least one page to delete.');
  }
  if (deleteSet.size >= totalPages) {
    throw new Error(
      'You cannot delete every page in the PDF. Keep at least 1 page in the document.'
    );
  }

  const keptZeroBased = [];
  for (let p = 1; p <= totalPages; p += 1) {
    if (!deleteSet.has(p)) {
      keptZeroBased.push(p - 1);
    }
  }

  const outDoc = await PDFDocument.create();
  const copiedPages = await outDoc.copyPages(srcDoc, keptZeroBased);
  copiedPages.forEach((page, idx) => {
    outDoc.addPage(page);
    if (onProgress) {
      onProgress(Math.round(((idx + 1) / copiedPages.length) * 90));
    }
  });

  const bytes = await outDoc.save({ useObjectStreams: true });
  if (onProgress) onProgress(100);

  return {
    blob: new Blob([bytes], { type: 'application/pdf' }),
    originalCount: totalPages,
    deletedCount: deleteSet.size,
    remainingCount: copiedPages.length,
  };
}

/**
 * 8. WATERMARK PDF
 */
export async function applyTextWatermarkToPdf(
  file,
  {
    text = 'CONFIDENTIAL',
    fontSize = 44,
    colorHex = '#4F46E5',
    opacity = 0.28,
    rotationAngle = -35,
    position = 'center',
    pageScope = 'all',
    customRange = '',
  } = {},
  onProgress
) {
  const cleanText = (text || '').trim();
  if (!cleanText) {
    throw new Error('Please enter watermark text.');
  }

  const pdfDoc = await loadPdfLibDocument(file);
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  let targetPageSet = new Set(pages.map((_, idx) => idx + 1));
  if (pageScope === 'custom') {
    const parsed = parsePageRanges(customRange, totalPages);
    targetPageSet = new Set(parsed.uniqueSortedPages);
  }

  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const { r, g, b } = hexToRgbValues(colorHex);
  const color = rgb(r, g, b);
  const clampedOpacity = Math.min(1, Math.max(0.05, Number(opacity) || 0.28));
  const size = Math.min(140, Math.max(10, Number(fontSize) || 44));
  const angleDeg = Number(rotationAngle) || 0;
  const angleRad = (angleDeg * Math.PI) / 180;

  const textWidth = font.widthOfTextAtSize(cleanText, size);
  const textHeight = font.heightAtSize(size);

  const drawCenteredRotatedText = (page, centerX, centerY) => {
    // Offset baseline origin so the text's visual center sits at (centerX, centerY) after rotation
    const dx = textWidth / 2;
    const dy = textHeight / 3;
    const originX = centerX - (dx * Math.cos(angleRad) - dy * Math.sin(angleRad));
    const originY = centerY - (dx * Math.sin(angleRad) + dy * Math.cos(angleRad));

    page.drawText(cleanText, {
      x: originX,
      y: originY,
      size,
      font,
      color,
      opacity: clampedOpacity,
      rotate: degrees(angleDeg),
    });
  };

  pages.forEach((page, idx) => {
    const pageNum = idx + 1;
    if (targetPageSet.has(pageNum)) {
      const { width, height } = page.getSize();
      const padX = Math.max(60, textWidth * 0.55);
      const padY = Math.max(50, size * 1.4);

      if (position === 'tile') {
        const stepX = Math.max(180, textWidth + 90);
        const stepY = Math.max(150, size * 3.5);
        for (let y = stepY * 0.45; y < height; y += stepY) {
          for (let x = stepX * 0.45; x < width; x += stepX) {
            drawCenteredRotatedText(page, x, y);
          }
        }
      } else {
        let cx = width / 2;
        let cy = height / 2;
        if (position === 'top-left') {
          cx = Math.min(width / 2, padX);
          cy = Math.max(height / 2, height - padY);
        } else if (position === 'top-right') {
          cx = Math.max(width / 2, width - padX);
          cy = Math.max(height / 2, height - padY);
        } else if (position === 'bottom-left') {
          cx = Math.min(width / 2, padX);
          cy = Math.min(height / 2, padY);
        } else if (position === 'bottom-right') {
          cx = Math.max(width / 2, width - padX);
          cy = Math.min(height / 2, padY);
        }
        drawCenteredRotatedText(page, cx, cy);
      }
    }

    if (onProgress) {
      onProgress(Math.round(((idx + 1) / totalPages) * 90));
    }
  });

  const bytes = await pdfDoc.save({ useObjectStreams: true });
  if (onProgress) onProgress(100);

  return {
    blob: new Blob([bytes], { type: 'application/pdf' }),
    watermarkedPages: targetPageSet.size,
  };
}
