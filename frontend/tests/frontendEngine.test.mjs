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
import {
  PHASE_1_TOOLS,
  PHASE_2_TOOLS,
  AI_POWERED_TOOLS,
  ALL_TOOLS,
  PHASE_2_ROADMAP_TOOLS,
} from '../src/services/toolsCatalog.js';
import { getEditorialForTool } from '../src/services/toolEditorialContent.js';
import {
  summarizePdfWithAi,
  askQuestionToPdfAi,
  extractPdfPagesForAi,
  convertPdfToExcelFile,
} from '../src/services/aiService.js';
import { exportTextDocumentAsPdf, exportTextDocumentAsDocx } from '../src/utils/localNlpEngine.js';
import { executeGeminiRequest } from '../api/ai.js';
import {
  mergePdfFiles,
  splitPdfFile,
  compressPdfFile,
  rotatePdfPages,
  deleteSelectedPdfPages,
  applyTextWatermarkToPdf,
  convertWordToPdfFile,
  convertPdfToWordFile,
  checkIsPdfEncrypted,
  protectPdfFile,
  unlockPdfFile,
  organizePdfPages,
  addPageNumbersToPdf,
  extractTextFromPdfFile,
} from '../src/services/pdfEngine.js';

async function makeBrowserPdfFile(
  filename,
  pageWidths = [400, 450],
  { bloat = false, includeText = true } = {}
) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);
  pageWidths.forEach((w, idx) => {
    const p = doc.addPage([w, 600]);
    if (includeText) {
      p.drawText(`Heading Section ${idx + 1}`, { x: 40, y: 530, size: 18, font: boldFont });
      p.drawText(`Easy PDF Tools paragraph content on page ${idx + 1}.`, {
        x: 40,
        y: 495,
        size: 12,
        font,
      });
    }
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

describe('Frontend Browser PDF Engine, Magic-Byte Validator & Full 15-Tool Catalog', () => {
  it('verifies all 20 tools (8 Phase 1 + 7 Phase 2 + 5 AI Powered) are active and completely configured', () => {
    assert.equal(PHASE_1_TOOLS.length, 8);
    assert.equal(PHASE_2_TOOLS.length, 7);
    assert.equal(AI_POWERED_TOOLS.length, 5);
    assert.equal(ALL_TOOLS.length, 20);
    assert.equal(PHASE_2_ROADMAP_TOOLS.length, 0);

    for (const tool of ALL_TOOLS) {
      assert.equal(tool.status, 'active');
      assert.ok(tool.slug.startsWith('/'));
      assert.ok(tool.steps.length >= 3);
      assert.ok(tool.faqs.length >= 3);
      assert.ok(Array.isArray(tool.relatedIds) && tool.relatedIds.length >= 2);

      // Every active tool must have rich original editorial content for SEO & AdSense quality
      const editorial = getEditorialForTool(tool.id);
      assert.ok(editorial, `Missing editorial content for ${tool.id}`);
      assert.ok(editorial.overviewParagraphs.length >= 2);
      assert.equal(editorial.highlights.length, 3);
      assert.equal(editorial.useCases.length, 3);
      assert.ok(editorial.proTip.length > 20);
    }
  });

  it('validates real PDF, Image, and Word (.docx/.doc) magic bytes and rejects spoofed files', async () => {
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
    assert.equal((await validateUploadedFile(spoofed, 'pdf')).valid, false);

    // Plain ZIP archive without word/document.xml disguised as .docx -> rejected
    const fakeZip = new JSZip();
    fakeZip.file('evil.txt', 'not a word doc');
    const fakeZipBytes = await fakeZip.generateAsync({ type: 'uint8array' });
    const fakeDocx = new File([fakeZipBytes], 'spoof.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    assert.equal((await validateUploadedFile(fakeDocx, 'word')).valid, false);

    // Genuine OLE2 header for legacy .doc -> accepted
    const ole2Header = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0x00]);
    const validDoc = new File([ole2Header], 'legacy.doc', { type: 'application/msword' });
    assert.equal((await validateUploadedFile(validDoc, 'word')).valid, true);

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

  it('executes Phase 1 browser merge, split (PDF & ZIP), rotate, delete, watermark, and honest compress', async () => {
    const f1 = await makeBrowserPdfFile('a.pdf', [310, 320]);
    const f2 = await makeBrowserPdfFile('b.pdf', [410]);

    const merged = await mergePdfFiles([f1, f2]);
    assert.equal(merged.totalPages, 3);
    const mergedDoc = await PDFDocument.load(await merged.blob.arrayBuffer());
    assert.deepEqual(
      mergedDoc.getPages().map((p) => p.getSize().width),
      [310, 320, 410]
    );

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

    const rotated = await rotatePdfPages(mergedFile, { 1: 90, 3: -90 });
    const rotDoc = await PDFDocument.load(await rotated.blob.arrayBuffer());
    assert.equal(rotDoc.getPage(0).getRotation().angle, 90);
    assert.equal(rotDoc.getPage(1).getRotation().angle, 0);
    assert.equal(rotDoc.getPage(2).getRotation().angle, 270);

    const deleted = await deleteSelectedPdfPages(mergedFile, [2]);
    assert.equal(deleted.remainingCount, 2);

    const watermarked = await applyTextWatermarkToPdf(mergedFile, {
      text: 'APPROVED',
      position: 'tile',
      pageScope: 'custom',
      customRange: '1, 3',
    });
    assert.equal(watermarked.watermarkedPages, 2);

    const bloated = await makeBrowserPdfFile('bloated.pdf', [400], { bloat: true });
    const comp1 = await compressPdfFile(bloated, { level: 'lossless' });
    assert.equal(comp1.didCompress, true);
    assert.ok(comp1.finalSize < comp1.originalSize);

    const optimalFile = new File([await comp1.blob.arrayBuffer()], 'optimal.pdf', {
      type: 'application/pdf',
    });
    const comp2 = await compressPdfFile(optimalFile, { level: 'lossless' });
    assert.ok(comp2.finalSize <= comp2.originalSize);
  });

  it('executes Phase 2 PDF to Word (.docx) and Word (.docx) to PDF round-trip accurately', async () => {
    const sourcePdf = await makeBrowserPdfFile('proposal.pdf', [595, 595]);

    // 1. PDF -> Word (.docx)
    const wordOut = await convertPdfToWordFile(sourcePdf, {
      pageBreakBetweenPages: true,
    });
    assert.equal(wordOut.pageCount, 2);
    assert.ok(wordOut.totalCharacters > 40);

    const docxFile = new File([await wordOut.blob.arrayBuffer()], 'proposal.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    assert.equal((await validateUploadedFile(docxFile, 'word')).valid, true);

    // 2. Scanned/zero-text PDF rejected honestly when snapshot embedding is off
    const emptyTextPdf = await makeBrowserPdfFile('scanned.pdf', [500], { includeText: false });
    await assert.rejects(
      () => convertPdfToWordFile(emptyTextPdf, { embedScannedSnapshots: false }),
      /selectable text/i
    );

    // 3. Word (.docx) -> PDF round-trip
    const pdfFromWord = await convertWordToPdfFile(docxFile, { preferServer: false });
    const extracted = await extractTextFromPdfFile(
      new File([await pdfFromWord.blob.arrayBuffer()], 'roundtrip.pdf', {
        type: 'application/pdf',
      })
    );
    assert.match(extracted.text, /Heading Section 1/);
    assert.match(extracted.text, /paragraph content on page 2/);
  });

  it('encrypts PDFs with AES-128 (Protect PDF) and enforces authorized credentials in Unlock PDF', async () => {
    const plainPdf = await makeBrowserPdfFile('confidential.pdf', [500]);
    assert.equal((await checkIsPdfEncrypted(plainPdf)).isEncrypted, false);

    // Protect with open + owner password
    const protectedOut = await protectPdfFile(plainPdf, {
      userPassword: 'openPassword99',
      ownerPassword: 'ownerPassword77',
      permissions: { allowPrinting: true, allowCopying: false },
    });

    const lockedFile = new File([await protectedOut.blob.arrayBuffer()], 'locked.pdf', {
      type: 'application/pdf',
    });
    const encMeta = await checkIsPdfEncrypted(lockedFile);
    assert.equal(encMeta.isEncrypted, true);
    assert.equal(encMeta.version, 4);

    // Standard PDF tools must fail on locked PDF until unlocked
    await assert.rejects(() => rotatePdfPages(lockedFile, { 1: 90 }), /encrypted|password/i);

    // Unlock PDF must block missing authorization confirmation
    await assert.rejects(
      () => unlockPdfFile(lockedFile, { password: 'openPassword99', authorizedConfirmed: false }),
      /authorization/i
    );

    // Unlock PDF must block wrong passwords
    await assert.rejects(
      () => unlockPdfFile(lockedFile, { password: 'wrongGuess', authorizedConfirmed: true }),
      /Incorrect password/i
    );

    // Unlock PDF succeeds with valid User Password OR Owner Password
    const unlockedOut = await unlockPdfFile(lockedFile, {
      password: 'ownerPassword77',
      authorizedConfirmed: true,
    });
    const unlockedFile = new File([await unlockedOut.blob.arrayBuffer()], 'unlocked.pdf', {
      type: 'application/pdf',
    });
    assert.equal((await checkIsPdfEncrypted(unlockedFile)).isEncrypted, false);

    const textCheck = await extractTextFromPdfFile(unlockedFile);
    assert.match(textCheck.text, /Heading Section 1/);
  });

  it('executes Organize PDF, PDF Page Numbers (with cover skip), and PDF to Text', async () => {
    const pdfA = await makeBrowserPdfFile('deckA.pdf', [400, 450, 500]);
    const pdfB = await makeBrowserPdfFile('deckB.pdf', [550]);

    // Organize: [pdfA p3 rotated 90°, blank 600x800, pdfB p1, pdfA p1]
    const organized = await organizePdfPages([pdfA, pdfB], [
      { type: 'page', sourceIndex: 0, pageNumber: 3, rotationDelta: 90 },
      { type: 'blank', width: 600, height: 800, rotationDelta: 0 },
      { type: 'page', sourceIndex: 1, pageNumber: 1, rotationDelta: 0 },
      { type: 'page', sourceIndex: 0, pageNumber: 1, rotationDelta: 0 },
    ]);
    assert.equal(organized.totalPages, 4);
    const orgDoc = await PDFDocument.load(await organized.blob.arrayBuffer());
    assert.deepEqual(
      orgDoc.getPages().map((p) => p.getSize().width),
      [500, 600, 550, 400]
    );
    assert.equal(orgDoc.getPage(0).getRotation().angle, 90);

    // Add Page Numbers skipping cover page (Page 1 skipped, Pages 2-3 numbered "Page 1 of 2", "Page 2 of 2")
    const numbered = await addPageNumbersToPdf(pdfA, {
      position: 'bottom-right',
      format: 'page-n-of-total',
      startNumber: 1,
      pageScope: 'skip-first',
      fontFamily: 'times',
      bold: true,
      fontSize: 12,
    });
    assert.equal(numbered.numberedPages, 2);

    const numberedFile = new File([await numbered.blob.arrayBuffer()], 'numbered.pdf', {
      type: 'application/pdf',
    });

    // Verify cover page has NO page number stamp while pages 2-3 have exact stamp
    const p1Text = await extractTextFromPdfFile(numberedFile, {
      includePageHeaders: false,
      pageScope: 'custom',
      customRange: '1',
    });
    assert.doesNotMatch(p1Text.text, /Page 1 of 2/);

    const p2To3Text = await extractTextFromPdfFile(numberedFile, {
      includePageHeaders: true,
      pageScope: 'custom',
      customRange: '2-3',
    });
    assert.match(p2To3Text.text, /Page 1 of 2/);
    assert.match(p2To3Text.text, /Page 2 of 2/);
    assert.ok(p2To3Text.wordCount > 10);
  });

  it('executes AI PDF Summarizer, Chat with PDF, PDF to Excel (.xlsx/.csv), and serverless AI validator', async () => {
    // Create a 2-page PDF containing both rich sentences and a multi-column financial table
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const bold = await doc.embedFont(StandardFonts.HelveticaBold);

    const p1 = doc.addPage([600, 750]);
    p1.drawText('Annual Cloud Infrastructure Report 2026', { x: 40, y: 700, size: 18, font: bold });
    p1.drawText(
      'Executive finding: Total platform uptime reached 99.98% across twelve global regions during fiscal year 2026.',
      { x: 40, y: 660, size: 11, font }
    );
    p1.drawText(
      'Security audit deadline is scheduled for October 15 with zero critical vulnerabilities reported.',
      { x: 40, y: 635, size: 11, font }
    );

    const p2 = doc.addPage([600, 750]);
    // Draw aligned 3-column table
    const tableRows = [
      ['ItemCode', 'Description', 'Amount'],
      ['INV-101', 'Compute Cluster', '$1,450.75'],
      ['INV-102', 'Object Storage', '$320.00'],
      ['00984', 'Backup Retention', '$95.25'],
    ];
    tableRows.forEach((row, rIdx) => {
      const y = 680 - rIdx * 28;
      p2.drawText(row[0], { x: 45, y, size: 11, font: rIdx === 0 ? bold : font });
      p2.drawText(row[1], { x: 180, y, size: 11, font: rIdx === 0 ? bold : font });
      p2.drawText(row[2], { x: 420, y, size: 11, font: rIdx === 0 ? bold : font });
    });

    const pdfBytes = await doc.save();
    const reportFile = new File([pdfBytes], 'cloud-report.pdf', { type: 'application/pdf' });

    // 1. AI PDF Summarizer (uses local extractive NLP fallback cleanly when no API key is set)
    const summaryRes = await summarizePdfWithAi(reportFile, {
      style: 'executive',
      length: 'concise',
    });
    assert.ok(summaryRes.summaryText.includes('99.98%'));
    assert.equal(summaryRes.pageCount, 2);

    // Export summary to PDF and DOCX
    const sumPdfBlob = await exportTextDocumentAsPdf('Summary', summaryRes.summaryText);
    const sumDoc = await PDFDocument.load(await sumPdfBlob.arrayBuffer());
    assert.ok(sumDoc.getPageCount() >= 1);

    const sumDocxBlob = await exportTextDocumentAsDocx('Summary', 'Unicode Test: Español العربية 中文');
    const sumZip = await JSZip.loadAsync(await sumDocxBlob.arrayBuffer());
    const sumXml = await sumZip.file('word/document.xml').async('string');
    assert.match(sumXml, /Español/);

    // 2. Chat with PDF (BM25 passage retrieval + local fallback answer with [Page 1] citation)
    const indexed = await extractPdfPagesForAi(reportFile);
    const chatRes = await askQuestionToPdfAi({
      pages: indexed.pages,
      documentName: reportFile.name,
      question: 'When is the security audit deadline and what was uptime?',
    });
    assert.match(chatRes.answer, /October 15|99\.98%/);
    assert.match(chatRes.answer, /\[Page 1\]/);

    // 3. PDF to Excel (.xlsx and .csv)
    const excelRes = await convertPdfToExcelFile(reportFile, {
      sheetMode: 'per-page',
      pageScope: 'custom',
      customRange: '2',
    });
    assert.equal(excelRes.sheets.length, 1);
    assert.equal(excelRes.maxColsDetected, 3);
    assert.equal(excelRes.totalRowsCount, 4);

    // Verify generated .xlsx archive has valid SpreadsheetML and typed numeric value 1450.75 while keeping "00984" as inlineStr
    const xlsxZip = await JSZip.loadAsync(await excelRes.xlsxBlob.arrayBuffer());
    const sheet1Xml = await xlsxZip.file('xl/worksheets/sheet1.xml').async('string');
    assert.match(sheet1Xml, /<v>1450\.75<\/v>/);
    assert.match(sheet1Xml, /00984/);

    const csvText = await excelRes.csvBlob.text();
    assert.match(csvText, /Compute Cluster/);

    // 4. Vercel Serverless AI request validator
    await assert.rejects(
      () => executeGeminiRequest({ apiKey: '', task: 'unknown-task', prompt: 'hi' }),
      /Unsupported AI task/
    );
    await assert.rejects(
      () => executeGeminiRequest({ apiKey: 'YOUR_GEMINI_API_KEY', task: 'summarize', prompt: 'test' }),
      (err) => err.unconfigured === true && err.statusCode === 501
    );
  });
});
