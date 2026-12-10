process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = 'YOUR_MONGODB_ATLAS_CONNECTION_STRING';
process.env.GEMINI_API_KEY = 'YOUR_GEMINI_API_KEY';

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const JSZip = require('jszip');
const sharp = require('sharp');

const app = require('../app');
const {
  ensureDirectories,
  countActiveTempFiles,
  purgeExpiredTempFiles,
  TEMP_DIR,
} = require('../utils/fileCleanup');
const { sanitizeErrorMessage } = require('../middleware/errorMiddleware');
const { connectDatabase, getDatabaseStatus } = require('../utils/db');

let server;
let baseUrl;

/**
 * Helper: Creates a real multi-page PDF where each page i has unique width (400 + index*50)
 * so tests can verify exact page ordering after merge, split, and delete!
 */
async function createRealPdf(pageWidths = [400, 450, 500], addMetadataBloat = false) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  pageWidths.forEach((w, idx) => {
    const page = doc.addPage([w, 600]);
    page.drawText(`Easy PDF Tools Test - Page ${idx + 1} (width=${w})`, {
      x: 36,
      y: 520,
      size: 16,
      font,
    });
  });

  if (addMetadataBloat) {
    doc.setTitle('X'.repeat(25000));
    doc.setProducer('Y'.repeat(25000));
    doc.setCreator('Z'.repeat(25000));
    return Buffer.from(await doc.save({ useObjectStreams: false }));
  }

  return Buffer.from(await doc.save({ useObjectStreams: true }));
}

async function createRealImage(format = 'jpeg', width = 320, height = 240, color = { r: 79, g: 70, b: 229 }) {
  const pipeline = sharp({
    create: {
      width,
      height,
      channels: 3,
      background: color,
    },
  });
  return format === 'png' ? pipeline.png().toBuffer() : pipeline.jpeg({ quality: 90 }).toBuffer();
}

describe('Easy PDF Tools Online — Backend API, Security & All PDF Operations', () => {
  before(async () => {
    await ensureDirectories();
    await connectDatabase();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('validates MongoDB placeholder gracefully and serves /api/health without leaking paths', async () => {
    const dbState = getDatabaseStatus();
    assert.equal(dbState.connected, false);
    assert.equal(dbState.status, 'unconfigured');

    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.database.status, 'unconfigured');
    assert.equal(body.capabilities.pdfLib, true);
    assert.equal(body.capabilities.sharp, true);
  });

  it('merges multiple PDFs in exact page order and cleans up temporary uploads', async () => {
    const pdfA = await createRealPdf([410, 420]);
    const pdfB = await createRealPdf([510, 520, 530]);

    const form = new FormData();
    form.append('files', new Blob([pdfA], { type: 'application/pdf' }), 'first.pdf');
    form.append('files', new Blob([pdfB], { type: 'application/pdf' }), 'second.pdf');

    const res = await fetch(`${baseUrl}/api/pdf/merge`, { method: 'POST', body: form });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/pdf');

    const mergedBytes = await res.arrayBuffer();
    const mergedDoc = await PDFDocument.load(mergedBytes);
    assert.equal(mergedDoc.getPageCount(), 5);

    const widths = mergedDoc.getPages().map((p) => p.getSize().width);
    assert.deepEqual(widths, [410, 420, 510, 520, 530]);
    assert.equal(await countActiveTempFiles(), 0);
  });

  it('splits PDF by custom ranges (both merged PDF and multi-file ZIP archive)', async () => {
    const srcPdf = await createRealPdf([301, 302, 303, 304]);

    // 1. Merged extracted ranges: "2-3, 1" -> pages 2, 3, 1 in exact order!
    const form1 = new FormData();
    form1.append('file', new Blob([srcPdf], { type: 'application/pdf' }), 'report.pdf');
    form1.append('mode', 'ranges');
    form1.append('ranges', '2-3, 1');
    form1.append('mergeRanges', 'true');

    const res1 = await fetch(`${baseUrl}/api/pdf/split`, { method: 'POST', body: form1 });
    assert.equal(res1.status, 200);
    const splitDoc = await PDFDocument.load(await res1.arrayBuffer());
    assert.equal(splitDoc.getPageCount(), 3);
    assert.deepEqual(
      splitDoc.getPages().map((p) => p.getSize().width),
      [302, 303, 301]
    );

    // 2. Burst all pages into ZIP archive
    const form2 = new FormData();
    form2.append('file', new Blob([srcPdf], { type: 'application/pdf' }), 'report.pdf');
    form2.append('mode', 'all');

    const res2 = await fetch(`${baseUrl}/api/pdf/split`, { method: 'POST', body: form2 });
    assert.equal(res2.status, 200);
    assert.equal(res2.headers.get('content-type'), 'application/zip');
    const zip = await JSZip.loadAsync(await res2.arrayBuffer());
    assert.equal(Object.keys(zip.files).length, 4);
    assert.equal(await countActiveTempFiles(), 0);
  });

  it('compresses bloated PDFs genuinely AND refuses to falsely claim compression on minimal PDFs', async () => {
    // Case A: Bloated metadata/uncompressed streams PDF -> shrinks genuinely
    const bloatedPdf = await createRealPdf([400, 400], true);
    const formA = new FormData();
    formA.append('file', new Blob([bloatedPdf], { type: 'application/pdf' }), 'bloated.pdf');
    formA.append('level', 'lossless');

    const resA = await fetch(`${baseUrl}/api/pdf/compress`, { method: 'POST', body: formA });
    assert.equal(resA.status, 200);
    assert.equal(resA.headers.get('x-did-compress'), 'true');
    const outA = await resA.arrayBuffer();
    assert.ok(outA.byteLength < bloatedPdf.length, 'Expected compressed output to be smaller');

    // Case B: Already tightly packed PDF -> never outputs larger file or claims fake compression
    const alreadyOptimal = Buffer.from(outA);
    const formB = new FormData();
    formB.append('file', new Blob([alreadyOptimal], { type: 'application/pdf' }), 'optimal.pdf');
    formB.append('level', 'lossless');

    const resB = await fetch(`${baseUrl}/api/pdf/compress`, { method: 'POST', body: formB });
    assert.equal(resB.status, 200);
    const outB = await resB.arrayBuffer();
    assert.ok(outB.byteLength <= alreadyOptimal.length, 'Output must never be larger than original');
    if (outB.byteLength === alreadyOptimal.length) {
      assert.equal(resB.headers.get('x-did-compress'), 'false');
    }
    assert.equal(await countActiveTempFiles(), 0);
  });

  it('converts multiple JPG and PNG images into a single ordered PDF', async () => {
    const img1 = await createRealImage('jpeg', 800, 500); // landscape
    const img2 = await createRealImage('png', 400, 700); // portrait

    const form = new FormData();
    form.append('files', new Blob([img1], { type: 'image/jpeg' }), 'photo1.jpg');
    form.append('files', new Blob([img2], { type: 'image/png' }), 'scan2.png');
    form.append('pageSize', 'a4');

    const res = await fetch(`${baseUrl}/api/pdf/jpg-to-pdf`, { method: 'POST', body: form });
    assert.equal(res.status, 200);
    const doc = await PDFDocument.load(await res.arrayBuffer());
    assert.equal(doc.getPageCount(), 2);
    // First page auto-oriented to landscape A4 (width > height)
    assert.ok(doc.getPage(0).getSize().width > doc.getPage(0).getSize().height);
    // Second page portrait A4 (height > width)
    assert.ok(doc.getPage(1).getSize().height > doc.getPage(1).getSize().width);
    assert.equal(await countActiveTempFiles(), 0);
  });

  it('rotates PDF pages permanently', async () => {
    const pdf = await createRealPdf([400, 450]);
    const form = new FormData();
    form.append('file', new Blob([pdf], { type: 'application/pdf' }), 'sideways.pdf');
    form.append('angle', '90');
    form.append('pages', '2');

    const res = await fetch(`${baseUrl}/api/pdf/rotate`, { method: 'POST', body: form });
    assert.equal(res.status, 200);
    const doc = await PDFDocument.load(await res.arrayBuffer());
    assert.equal(doc.getPage(0).getRotation().angle, 0);
    assert.equal(doc.getPage(1).getRotation().angle, 90);
    assert.equal(await countActiveTempFiles(), 0);
  });

  it('deletes selected PDF pages and blocks deleting every page', async () => {
    const pdf = await createRealPdf([401, 402, 403, 404]);

    const form = new FormData();
    form.append('file', new Blob([pdf], { type: 'application/pdf' }), 'draft.pdf');
    form.append('pagesToDelete', '2, 4');

    const res = await fetch(`${baseUrl}/api/pdf/delete-pages`, { method: 'POST', body: form });
    assert.equal(res.status, 200);
    const doc = await PDFDocument.load(await res.arrayBuffer());
    assert.equal(doc.getPageCount(), 2);
    assert.deepEqual(
      doc.getPages().map((p) => p.getSize().width),
      [401, 403]
    );

    // Rejects deleting ALL pages
    const badForm = new FormData();
    badForm.append('file', new Blob([pdf], { type: 'application/pdf' }), 'draft.pdf');
    badForm.append('pagesToDelete', '1-4');
    const badRes = await fetch(`${baseUrl}/api/pdf/delete-pages`, {
      method: 'POST',
      body: badForm,
    });
    assert.equal(badRes.status, 400);
    assert.equal(await countActiveTempFiles(), 0);
  });

  it('applies custom text watermarks to PDF pages', async () => {
    const pdf = await createRealPdf([500, 500]);
    const form = new FormData();
    form.append('file', new Blob([pdf], { type: 'application/pdf' }), 'contract.pdf');
    form.append('text', 'CONFIDENTIAL DRAFT');
    form.append('fontSize', '40');
    form.append('opacity', '0.35');

    const res = await fetch(`${baseUrl}/api/pdf/watermark`, { method: 'POST', body: form });
    assert.equal(res.status, 200);
    const outBytes = await res.arrayBuffer();
    const outDoc = await PDFDocument.load(outBytes);
    assert.equal(outDoc.getPageCount(), 2);
    assert.ok(outBytes.byteLength > pdf.length);
    assert.equal(await countActiveTempFiles(), 0);
  });

  it('rejects invalid extensions, spoofed magic bytes, empty uploads, and corrupted PDFs cleanly', async () => {
    // 1. Empty upload (no files field)
    const emptyForm = new FormData();
    const resEmpty = await fetch(`${baseUrl}/api/pdf/rotate`, { method: 'POST', body: emptyForm });
    assert.equal(resEmpty.status, 400);

    // 2. Spoofed extension: HTML/script payload disguised as .pdf -> rejected by magic-byte check
    const spoofForm = new FormData();
    spoofForm.append(
      'file',
      new Blob(['<html><script>alert(1)</script></html>'], { type: 'application/pdf' }),
      'evil.pdf'
    );
    const resSpoof = await fetch(`${baseUrl}/api/pdf/rotate`, { method: 'POST', body: spoofForm });
    assert.equal(resSpoof.status, 400);
    const spoofBody = await resSpoof.json();
    assert.match(spoofBody.error, /signature/i);

    // 3. 0-byte empty file
    const zeroForm = new FormData();
    zeroForm.append('file', new Blob([''], { type: 'application/pdf' }), 'zero.pdf');
    const resZero = await fetch(`${baseUrl}/api/pdf/rotate`, { method: 'POST', body: zeroForm });
    assert.equal(resZero.status, 400);

    // 4. Corrupted PDF (has %PDF- header but broken structure)
    const corruptForm = new FormData();
    corruptForm.append(
      'file',
      new Blob(['%PDF-1.4\nCORRUPTED_BINARY_STREAM_NO_EOF'], { type: 'application/pdf' }),
      'broken.pdf'
    );
    corruptForm.append('angle', '90');
    const resCorrupt = await fetch(`${baseUrl}/api/pdf/rotate`, {
      method: 'POST',
      body: corruptForm,
    });
    assert.equal(resCorrupt.status, 422);
    const corruptBody = await resCorrupt.json();
    assert.equal(corruptBody.error.includes('/Users/'), false, 'Never leak server file paths');

    // Verify all rejected/corrupted uploads were deleted from disk immediately
    assert.equal(await countActiveTempFiles(), 0);
  });

  it('purges stale temporary files and redacts filesystem paths from errors', async () => {
    const staleFile = path.join(TEMP_DIR, 'stale-orphan.pdf');
    await fs.writeFile(staleFile, '%PDF-1.4 test');
    // Backdate mtime by 30 minutes
    const past = new Date(Date.now() - 30 * 60 * 1000);
    await fs.utimes(staleFile, past, past);

    const purged = await purgeExpiredTempFiles(15);
    assert.equal(purged, 1);
    assert.equal(await countActiveTempFiles(), 0);

    const sanitized = sanitizeErrorMessage('Failed reading /var/www/backend/uploads/secret.pdf');
    assert.equal(sanitized.includes('/var/www'), false);
  });

  it('handles telemetry recording gracefully when MongoDB is unconfigured', async () => {
    const res = await fetch(`${baseUrl}/api/telemetry/record`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'anon_test',
        toolName: 'merge-pdf',
        originalFileName: 'sample.pdf',
        fileSize: 2048,
      }),
    });
    assert.equal(res.status, 202);
    const json = await res.json();
    assert.equal(json.recorded, false);

    // Accepts Phase 2 tool telemetry
    const phase2Tel = await fetch(`${baseUrl}/api/telemetry/record`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: 'anon_test',
        toolName: 'word-to-pdf',
        originalFileName: 'brief.docx',
        fileSize: 4096,
        processingMode: 'server',
      }),
    });
    assert.equal(phase2Tel.status, 202);

    // Rejects unknown toolName
    const badRes = await fetch(`${baseUrl}/api/telemetry/record`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toolName: 'unknown-fake-tool' }),
    });
    assert.equal(badRes.status, 400);
  });

  it('converts PDF to editable Word (.docx) and Word (.docx) back to PDF while rejecting spoofed Word uploads', async () => {
    const srcPdf = await createRealPdf([595, 595]);

    // 1. POST /api/pdf/pdf-to-word
    const toWordForm = new FormData();
    toWordForm.append('file', new Blob([srcPdf], { type: 'application/pdf' }), 'contract.pdf');
    const wordRes = await fetch(`${baseUrl}/api/pdf/pdf-to-word`, {
      method: 'POST',
      body: toWordForm,
    });
    assert.equal(wordRes.status, 200);
    assert.match(wordRes.headers.get('content-type'), /wordprocessingml\.document/);

    const docxBuffer = Buffer.from(await wordRes.arrayBuffer());
    const parsedDocx = await JSZip.loadAsync(docxBuffer);
    const docXml = await parsedDocx.file('word/document.xml').async('string');
    assert.match(docXml, /Easy PDF Tools Test - Page 1/);
    assert.match(docXml, /Easy PDF Tools Test - Page 2/);

    // 2. POST /api/pdf/word-to-pdf with genuine .docx
    const toPdfForm = new FormData();
    toPdfForm.append(
      'file',
      new Blob([docxBuffer], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
      'contract.docx'
    );
    const pdfRes = await fetch(`${baseUrl}/api/pdf/word-to-pdf`, {
      method: 'POST',
      body: toPdfForm,
    });
    assert.equal(pdfRes.status, 200);
    assert.equal(pdfRes.headers.get('content-type'), 'application/pdf');
    assert.ok(pdfRes.headers.get('x-conversion-engine'));
    const roundTripDoc = await PDFDocument.load(await pdfRes.arrayBuffer());
    assert.ok(roundTripDoc.getPageCount() >= 1);

    // 3. Rejects plain ZIP archive without word/document.xml disguised as .docx
    const fakeZip = new JSZip();
    fakeZip.file('readme.txt', 'not a word doc');
    const fakeZipBuf = await fakeZip.generateAsync({ type: 'nodebuffer' });
    const badWordForm = new FormData();
    badWordForm.append('file', new Blob([fakeZipBuf]), 'fake.docx');
    const badWordRes = await fetch(`${baseUrl}/api/pdf/word-to-pdf`, {
      method: 'POST',
      body: badWordForm,
    });
    assert.equal(badWordRes.status, 400);
    assert.equal(await countActiveTempFiles(), 0);
  });

  it('encrypts PDF with AES-128 (/protect) and enforces password & authorization (/unlock)', async () => {
    const plainPdf = await createRealPdf([500]);

    // 1. Protect PDF
    const protectForm = new FormData();
    protectForm.append('file', new Blob([plainPdf], { type: 'application/pdf' }), 'secret.pdf');
    protectForm.append('userPassword', 'alpha9876');
    protectForm.append('ownerPassword', 'omega5432');
    protectForm.append('allowPrinting', 'true');
    protectForm.append('allowCopying', 'false');

    const protRes = await fetch(`${baseUrl}/api/pdf/protect`, {
      method: 'POST',
      body: protectForm,
    });
    assert.equal(protRes.status, 200);
    const encryptedBytes = Buffer.from(await protRes.arrayBuffer());

    // Standard pdf-lib load without password/ignoreEncryption must fail because it is genuinely encrypted
    await assert.rejects(() => PDFDocument.load(encryptedBytes), /encrypted/i);

    // 2. Unlock without authorization confirmation -> 400
    const noAuthForm = new FormData();
    noAuthForm.append('file', new Blob([encryptedBytes], { type: 'application/pdf' }), 'secret.pdf');
    noAuthForm.append('password', 'alpha9876');
    noAuthForm.append('authorizedConfirmed', 'false');
    const noAuthRes = await fetch(`${baseUrl}/api/pdf/unlock`, {
      method: 'POST',
      body: noAuthForm,
    });
    assert.equal(noAuthRes.status, 400);

    // 3. Unlock with wrong password -> 403
    const wrongPwForm = new FormData();
    wrongPwForm.append('file', new Blob([encryptedBytes], { type: 'application/pdf' }), 'secret.pdf');
    wrongPwForm.append('password', 'wrongPassword');
    wrongPwForm.append('authorizedConfirmed', 'true');
    const wrongRes = await fetch(`${baseUrl}/api/pdf/unlock`, {
      method: 'POST',
      body: wrongPwForm,
    });
    assert.equal(wrongRes.status, 403);

    // 4. Unlock with valid authorized password -> 200
    const validUnlockForm = new FormData();
    validUnlockForm.append(
      'file',
      new Blob([encryptedBytes], { type: 'application/pdf' }),
      'secret.pdf'
    );
    validUnlockForm.append('password', 'alpha9876');
    validUnlockForm.append('authorizedConfirmed', 'true');
    const unlockRes = await fetch(`${baseUrl}/api/pdf/unlock`, {
      method: 'POST',
      body: validUnlockForm,
    });
    assert.equal(unlockRes.status, 200);
    const unlockedDoc = await PDFDocument.load(await unlockRes.arrayBuffer());
    assert.equal(unlockedDoc.getPageCount(), 1);
    assert.equal(await countActiveTempFiles(), 0);
  });

  it('executes Organize PDF, PDF Page Numbers, and PDF to Text endpoints cleanly', async () => {
    const srcPdf = await createRealPdf([410, 460, 510]);

    // 1. Organize PDF: page 3 rotated 90°, blank 600x700 page, page 1
    const orgForm = new FormData();
    orgForm.append('file', new Blob([srcPdf], { type: 'application/pdf' }), 'slides.pdf');
    orgForm.append(
      'pagePlan',
      JSON.stringify([
        { type: 'page', pageNumber: 3, rotationDelta: 90 },
        { type: 'blank', width: 600, height: 700 },
        { type: 'page', pageNumber: 1, rotationDelta: 0 },
      ])
    );
    const orgRes = await fetch(`${baseUrl}/api/pdf/organize`, {
      method: 'POST',
      body: orgForm,
    });
    assert.equal(orgRes.status, 200);
    const orgDoc = await PDFDocument.load(await orgRes.arrayBuffer());
    assert.equal(orgDoc.getPageCount(), 3);
    assert.deepEqual(
      orgDoc.getPages().map((p) => p.getSize().width),
      [510, 600, 410]
    );
    assert.equal(orgDoc.getPage(0).getRotation().angle, 90);

    // 2. Add Page Numbers skipping cover page
    const numForm = new FormData();
    numForm.append('file', new Blob([srcPdf], { type: 'application/pdf' }), 'manual.pdf');
    numForm.append('position', 'bottom-center');
    numForm.append('format', 'page-n-of-total');
    numForm.append('pageScope', 'skip-first');
    numForm.append('startNumber', '1');
    const numRes = await fetch(`${baseUrl}/api/pdf/page-numbers`, {
      method: 'POST',
      body: numForm,
    });
    assert.equal(numRes.status, 200);
    const numberedBytes = Buffer.from(await numRes.arrayBuffer());

    // 3. Extract text via /api/pdf/pdf-to-text and verify page numbers + text
    const txtForm = new FormData();
    txtForm.append('file', new Blob([numberedBytes], { type: 'application/pdf' }), 'manual.pdf');
    txtForm.append('pages', '2-3');
    txtForm.append('includePageHeaders', 'true');
    const txtRes = await fetch(`${baseUrl}/api/pdf/pdf-to-text`, {
      method: 'POST',
      body: txtForm,
    });
    assert.equal(txtRes.status, 200);
    assert.match(txtRes.headers.get('content-type'), /text\/plain/);
    const extractedTxt = await txtRes.text();
    assert.match(extractedTxt, /--- Page 2 of 3 ---/);
    assert.match(extractedTxt, /Page 1 of 2/);
    assert.match(extractedTxt, /Page 2 of 2/);
    assert.equal(await countActiveTempFiles(), 0);
  });

  it('validates and acknowledges Contact Us inquiries via POST /api/contact', async () => {
    const badRes = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'A',
        email: 'not-an-email',
        subject: 'Hi',
        message: 'short',
      }),
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/contact`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alex Morgan',
        email: 'alex@example.com',
        subject: 'Advertising & Support Question',
        message: 'Hello team, testing the Contact Us endpoint before launching on production.',
      }),
    });
    assert.equal(okRes.status, 202);
    const body = await okRes.json();
    assert.equal(body.success, true);

    // Validates /api/ai task parameter and reports 501 unconfigured when GEMINI_API_KEY is unset
    const badAiRes = await fetch(`${baseUrl}/api/ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task: 'invalid-task', prompt: 'hello' }),
    });
    assert.equal(badAiRes.status, 400);

    const unconfAiRes = await fetch(`${baseUrl}/api/ai`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ task: 'summarize', prompt: 'Summarize sample text.' }),
    });
    assert.equal(unconfAiRes.status, 501);
    const unconfBody = await unconfAiRes.json();
    assert.equal(unconfBody.unconfigured, true);
  });
});
