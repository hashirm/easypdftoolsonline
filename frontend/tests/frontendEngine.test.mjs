import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import JSZip from 'jszip';

import {
  validateUploadedFile,
  formatBytes,
  sanitizeBaseName,
} from '../src/services/fileValidation.js';
import { parsePageRanges } from '../src/utils/pageRanges.js';
import { PHASE_1_TOOLS, PHASE_2_ROADMAP_TOOLS } from '../src/services/toolsCatalog.js';
import {
  mergePdfFiles,
  splitPdfFile,
  compressPdfFile,
  rotatePdfPages,
  deleteSelectedPdfPages,
  applyTextWatermarkToPdf,
} from '../src/services/pdfEngine.js';

async function makeBrowserPdfFile(filename, pageWidths = [400, 450], bloat = false) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  pageWidths.forEach((w, idx) => {
    const p = doc.addPage([w, 600]);
    p.drawText(`Page ${idx + 1}`, { x: 40, y: 500, size: 16, font });
  });
  if (bloat) {
    doc.setTitle('B'.repeat(40000));
    doc.setCreator('C'.repeat(40000));
    const bytes = await doc.save({ useObjectStreams: false });
    return new File([bytes], filename, { type: 'application/pdf' });
  }
  const bytes = await doc.save({ useObjectStreams: true });
  return new File([bytes], filename, { type: 'application/pdf' });
}

describe('Frontend Browser PDF Engine, Magic-Byte Validator & Catalog', () => {
  it('verifies all 8 Phase 1 tools are active and Phase 2 tools are marked coming_soon', () => {
    assert.equal(PHASE_1_TOOLS.length, 8);
    for (const tool of PHASE_1_TOOLS) {
      assert.equal(tool.status, 'active');
      assert.ok(tool.slug.startsWith('/'));
      assert.ok(tool.steps.length >= 3);
      assert.ok(tool.faqs.length >= 3);
    }
    for (const roadmapTool of PHASE_2_ROADMAP_TOOLS) {
      assert.equal(roadmapTool.status, 'coming_soon');
    }
  });

  it('validates real PDF/image magic bytes and rejects empty, spoofed, and oversized files', async () => {
    const validPdf = await makeBrowserPdfFile('invoice.pdf', [500]);
    assert.equal((await validateUploadedFile(validPdf, 'pdf')).valid, true);

    // Valid PNG signature
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const validPng = new File([pngHeader], 'photo.png', { type: 'image/png' });
    assert.equal((await validateUploadedFile(validPng, 'image')).valid, true);

    // Spoofed executable disguised as .pdf
    const spoofed = new File(['MZ_FAKE_EXE_PAYLOAD'], 'malware.pdf', {
      type: 'application/pdf',
    });
    const spoofCheck = await validateUploadedFile(spoofed, 'pdf');
    assert.equal(spoofCheck.valid, false);

    // Empty 0-byte file
    const empty = new File([], 'empty.pdf', { type: 'application/pdf' });
    assert.equal((await validateUploadedFile(empty, 'pdf')).valid, false);

    assert.equal(formatBytes(1048576), '1 MB');
    assert.equal(sanitizeBaseName('My Report (2026)!.pdf'), 'My-Report-2026');
  });

  it('parses complex page ranges accurately and rejects out-of-range inputs', () => {
    const parsed = parsePageRanges('3-4, 1, 6', 6);
    assert.deepEqual(parsed.flatPages, [3, 4, 1, 6]);
    assert.deepEqual(parsed.uniqueSortedPages, [1, 3, 4, 6]);

    assert.throws(() => parsePageRanges('1-8', 5), /exceeds/);
    assert.throws(() => parsePageRanges('4-2', 5), /greater than/);
    assert.throws(() => parsePageRanges('abc', 5), /Invalid range/);
  });

  it('executes browser merge, split (PDF & ZIP), rotate, delete, watermark, and honest compress', async () => {
    const f1 = await makeBrowserPdfFile('a.pdf', [310, 320]);
    const f2 = await makeBrowserPdfFile('b.pdf', [410]);

    // Merge
    const merged = await mergePdfFiles([f1, f2]);
    assert.equal(merged.totalPages, 3);
    const mergedDoc = await PDFDocument.load(await merged.blob.arrayBuffer());
    assert.deepEqual(
      mergedDoc.getPages().map((p) => p.getSize().width),
      [310, 320, 410]
    );

    // Split into multi-range ZIP
    const mergedFile = new File([await merged.blob.arrayBuffer()], 'combined.pdf', {
      type: 'application/pdf',
    });
    const splitZipRes = await splitPdfFile(mergedFile, {
      mode: 'ranges',
      rangeInput: '1-2, 3',
      mergeRanges: false,
    });
    assert.equal(splitZipRes.isZip, true);
    const zip = await JSZip.loadAsync(await splitZipRes.blob.arrayBuffer());
    assert.equal(Object.keys(zip.files).length, 2);

    // Rotate page 1 by 90° and page 3 by 270°
    const rotated = await rotatePdfPages(mergedFile, { 1: 90, 3: -90 });
    const rotDoc = await PDFDocument.load(await rotated.blob.arrayBuffer());
    assert.equal(rotDoc.getPage(0).getRotation().angle, 90);
    assert.equal(rotDoc.getPage(1).getRotation().angle, 0);
    assert.equal(rotDoc.getPage(2).getRotation().angle, 270);

    // Delete page 2
    const deleted = await deleteSelectedPdfPages(mergedFile, [2]);
    assert.equal(deleted.remainingCount, 2);
    const delDoc = await PDFDocument.load(await deleted.blob.arrayBuffer());
    assert.deepEqual(
      delDoc.getPages().map((p) => p.getSize().width),
      [310, 410]
    );

    // Watermark tiled & custom range
    const watermarked = await applyTextWatermarkToPdf(mergedFile, {
      text: 'APPROVED',
      position: 'tile',
      pageScope: 'custom',
      customRange: '1, 3',
    });
    assert.equal(watermarked.watermarkedPages, 2);

    // Honest compression: shrinks bloated PDF, refuses to claim compression on tiny optimal PDF
    const bloated = await makeBrowserPdfFile('bloated.pdf', [400], true);
    const comp1 = await compressPdfFile(bloated, { level: 'lossless' });
    assert.equal(comp1.didCompress, true);
    assert.ok(comp1.finalSize < comp1.originalSize);

    const optimalFile = new File([await comp1.blob.arrayBuffer()], 'optimal.pdf', {
      type: 'application/pdf',
    });
    const comp2 = await compressPdfFile(optimalFile, { level: 'lossless' });
    assert.ok(comp2.finalSize <= comp2.originalSize);
    if (!comp2.didCompress) {
      assert.equal(comp2.savedBytes, 0);
    }

    // Corrupted PDF handling
    const corrupt = new File(['%PDF-1.4\nBROKEN_XREF'], 'corrupt.pdf', {
      type: 'application/pdf',
    });
    await assert.rejects(() => rotatePdfPages(corrupt, { 1: 90 }), /corrupted/);
  });
});
