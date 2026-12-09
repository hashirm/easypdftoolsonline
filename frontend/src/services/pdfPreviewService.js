import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { parsePageRanges } from '../utils/pageRanges';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export { pdfjsLib, parsePageRanges };

/**
 * Opens a PDF using PDF.js and renders visual JPEG thumbnails for previewing pages.
 */
export async function renderPdfThumbnails(
  file,
  { scale = 0.45, maxPages = 150, quality = 0.8, onProgress } = {}
) {
  const arrayBuffer = await file.arrayBuffer();
  let loadingTask;
  let pdfDoc;

  try {
    loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
    pdfDoc = await loadingTask.promise;
  } catch (err) {
    if (err?.name === 'PasswordException') {
      throw new Error(
        `"${file.name}" is password-protected. Please unlock it first before modifying pages.`
      );
    }
    throw new Error(
      `"${file.name}" appears to be corrupted or uses an unsupported PDF structure.`
    );
  }

  try {
    const pageCount = pdfDoc.numPages;
    if (pageCount < 1) {
      throw new Error(`"${file.name}" contains no pages.`);
    }

    const pagesToRender = Math.min(pageCount, maxPages);
    const thumbnails = [];

    for (let i = 1; i <= pagesToRender; i += 1) {
      const page = await pdfDoc.getPage(i);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport }).promise;
      const dataUrl = canvas.toDataURL('image/jpeg', quality);

      const baseViewport = page.getViewport({ scale: 1 });
      thumbnails.push({
        pageNumber: i,
        dataUrl,
        width: baseViewport.width,
        height: baseViewport.height,
      });

      page.cleanup();
      if (onProgress) {
        onProgress(Math.round((i / pagesToRender) * 100), i, pageCount);
      }
      // Yield briefly every 6 pages so browser UI never freezes
      if (i % 6 === 0) {
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }

    return {
      pageCount,
      thumbnails,
      truncated: pageCount > maxPages,
    };
  } finally {
    if (pdfDoc) {
      await pdfDoc.destroy();
    }
  }
}

/**
 * Inspects just the page count of a PDF without rendering thumbnails.
 */
export async function getPdfPageCount(file) {
  const arrayBuffer = await file.arrayBuffer();
  let pdfDoc;
  try {
    pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
    return pdfDoc.numPages;
  } catch (err) {
    if (err?.name === 'PasswordException') {
      throw new Error(`"${file.name}" is encrypted with a password.`);
    }
    throw new Error(`"${file.name}" could not be read. It may be corrupted.`);
  } finally {
    if (pdfDoc) {
      await pdfDoc.destroy();
    }
  }
}
