import axios from 'axios';
import { parsePageRanges } from '../utils/pageRanges.js';
import { reconstructPageBlocksFromItems } from '../utils/docxEngine.js';
import {
  extractGridFromPdfPageItems,
  buildXlsxFromSheets,
  buildCsvFromRows,
} from '../utils/spreadsheetEngine.js';
import {
  generateExtractiveSummary,
  retrieveRelevantPages,
  answerQuestionLocally,
} from '../utils/localNlpEngine.js';
import { sanitizeBaseName } from './fileValidation.js';

const GEMINI_AI_STUDIO_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
const GEMINI_VERTEX_EXPRESS_ENDPOINT =
  'https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent';

async function loadPdfJs() {
  const isBrowser = typeof window !== 'undefined' && typeof document !== 'undefined';
  if (isBrowser) {
    const mod = await import('./pdfPreviewService.js');
    return mod.pdfjsLib;
  }
  const spec = 'pdfjs-dist/legacy/build/pdf.mjs';
  return import(/* @vite-ignore */ spec);
}

/**
 * Extracts per-page clean selectable text from a PDF file.
 */
export async function extractPdfPagesForAi(
  file,
  { pageScope = 'all', customRange = '' } = {},
  onProgress
) {
  const pdfjsLib = await loadPdfJs();
  const rawBuffer = await file.arrayBuffer();
  let pdfDoc;

  try {
    pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(rawBuffer) }).promise;
  } catch (err) {
    if (err?.name === 'PasswordException') {
      throw new Error(
        `"${file.name}" is password-protected. Please unlock it first before running AI analysis.`
      );
    }
    throw new Error(`"${file.name}" could not be parsed. It may be damaged or corrupted.`);
  }

  try {
    const totalPages = pdfDoc.numPages;
    if (totalPages < 1) throw new Error(`"${file.name}" contains zero pages.`);

    let targetPageNums = [];
    if (pageScope === 'custom' && customRange.trim()) {
      targetPageNums = parsePageRanges(customRange, totalPages).uniqueSortedPages;
    } else {
      for (let i = 1; i <= totalPages; i += 1) targetPageNums.push(i);
    }

    const pages = [];
    let totalChars = 0;

    for (let idx = 0; idx < targetPageNums.length; idx += 1) {
      const pNum = targetPageNums[idx];
      const page = await pdfDoc.getPage(pNum);
      const viewport = page.getViewport({ scale: 1 });
      const textContent = await page.getTextContent();
      const blocks = reconstructPageBlocksFromItems(
        textContent.items,
        textContent.styles || {},
        { pageWidth: viewport.width, pageHeight: viewport.height }
      );
      const pageText = blocks.paragraphs.map((p) => p.text).join('\n\n').trim();
      totalChars += pageText.length;

      pages.push({
        pageNumber: pNum,
        widthPt: viewport.width,
        heightPt: viewport.height,
        text: pageText,
        charCount: pageText.length,
      });

      page.cleanup();
      if (onProgress) {
        onProgress(Math.round(((idx + 1) / targetPageNums.length) * 45));
      }
    }

    return {
      totalPages,
      pages,
      totalChars,
      hasSelectableText: totalChars > 0,
    };
  } finally {
    await pdfDoc.destroy();
  }
}

/**
 * Calls our Vercel Serverless Function (/api/ai) OR directly calls Gemini REST API if the user
 * supplied a session-only Gemini API key in browser memory.
 */
export async function invokeAiEndpoint({
  task,
  prompt,
  systemInstruction,
  imageBase64,
  imageMimeType = 'image/jpeg',
  sessionApiKey = '',
  responseMimeType = 'text/plain',
}) {
  const cleanSessionKey = String(sessionApiKey || '').trim();

  // Direct client-to-Gemini call when visitor provides their own session API key
  if (cleanSessionKey) {
    const parts = [];
    if (imageBase64) {
      parts.push({
        inlineData: {
          mimeType: imageMimeType,
          data: imageBase64,
        },
      });
    }
    parts.push({ text: prompt });

    const body = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: task === 'translate' || task === 'ocr' ? 0.15 : 0.3,
        responseMimeType,
      },
    };
    if (systemInstruction) {
      body.systemInstruction = { parts: [{ text: systemInstruction }] };
    }

    const directUrl = cleanSessionKey.startsWith('AQ.')
      ? GEMINI_VERTEX_EXPRESS_ENDPOINT
      : GEMINI_AI_STUDIO_ENDPOINT;

    const { data } = await axios.post(
      `${directUrl}?key=${encodeURIComponent(cleanSessionKey)}`,
      body,
      { timeout: 90000 }
    );
    const outText =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!outText.trim()) {
      throw new Error('Gemini returned an empty response.');
    }
    return { text: outText.trim(), engine: 'gemini-session-key' };
  }

  // Default: Call Vercel Serverless Function (/api/ai) or Express Backend (/api/ai)
  const rawBase = (import.meta.env?.VITE_API_BASE_URL || '').trim();
  const endpointUrl = rawBase ? `${rawBase.replace(/\/$/, '')}/ai` : '/api/ai';

  try {
    const { data } = await axios.post(
      endpointUrl,
      {
        task,
        prompt,
        systemInstruction,
        imageBase64,
        imageMimeType,
        responseMimeType,
      },
      { timeout: 90000 }
    );
    if (!data?.text) {
      const unconf = new Error(data?.error || 'AI service returned no text.');
      unconf.isAiUnconfigured = Boolean(data?.unconfigured);
      throw unconf;
    }
    return { text: data.text, engine: data.engine || 'gemini-serverless' };
  } catch (err) {
    if (err?.isAiUnconfigured) throw err;
    const status = err?.response?.status;
    const apiErrText = err?.response?.data?.error || err?.message || 'AI request failed.';
    const wrapped = new Error(apiErrText);
    wrapped.isAiUnconfigured =
      Boolean(err?.response?.data?.unconfigured) ||
      !err?.response ||
      [404, 405, 501, 502, 503].includes(status);
    throw wrapped;
  }
}

/**
 * 16. AI PDF SUMMARIZER
 * Primary: Google Gemini AI via /api/ai (or session key).
 * Fallback: Built-in browser Extractive TF-IDF NLP Summarizer so the tool always produces real summaries.
 */
export async function summarizePdfWithAi(
  file,
  { style = 'executive', length = 'balanced', sessionApiKey = '' } = {},
  onProgress
) {
  const extracted = await extractPdfPagesForAi(file, {}, onProgress);

  if (!extracted.hasSelectableText) {
    throw new Error(
      `"${file.name}" appears to be a scanned image PDF with zero selectable text. Run our AI OCR tool first to extract the text layer.`
    );
  }

  const docContext = extracted.pages
    .map((p) => `[Page ${p.pageNumber}]\n${p.text}`)
    .join('\n\n')
    .slice(0, 95000);

  const stylePrompts = {
    executive:
      'Provide a clear Executive Overview paragraph, followed by bulleted Key Takeaways with [Page X] citations, and a final Actionable Conclusions section.',
    bullets:
      'Provide a concise, high-signal list of bulleted takeaways covering every major fact, metric, and conclusion with [Page X] citations.',
    sections:
      'Break down the document section-by-section / page-by-page in chronological order with clear headings and [Page X] references.',
    study:
      'Format as structured Academic / Study Notes: Core Thesis, Key Definitions & Concepts, Important Figures/Dates, and Review Questions.',
  };

  const lengthGuide =
    length === 'concise'
      ? 'Keep the summary tight and quick to scan (roughly 150-250 words).'
      : length === 'comprehensive'
      ? 'Provide a thorough, detailed summary covering nuances and supporting data (500-800 words).'
      : 'Provide a balanced, well-structured summary (300-450 words).';

  if (onProgress) onProgress(60);

  try {
    const aiRes = await invokeAiEndpoint({
      task: 'summarize',
      sessionApiKey,
      systemInstruction:
        'You are an accurate document analyst. Summarize strictly based on the provided PDF text without inventing facts. Cite source page numbers like [Page 2]. Use clean plain-text headings and bullet points (•).',
      prompt: `Document Name: ${file.name} (${extracted.totalPages} pages)\nStyle: ${
        stylePrompts[style] || stylePrompts.executive
      }\nLength: ${lengthGuide}\n\nPDF TEXT:\n${docContext}`,
    });

    if (onProgress) onProgress(100);
    return {
      summaryText: aiRes.text,
      engine: aiRes.engine,
      usedFallback: false,
      pageCount: extracted.totalPages,
      totalChars: extracted.totalChars,
    };
  } catch (err) {
    if (!err?.isAiUnconfigured) {
      throw err;
    }

    // Automatic local Extractive NLP fallback when GEMINI_API_KEY is not configured yet
    const localRes = generateExtractiveSummary(extracted.pages, {
      style,
      length,
      documentName: file.name,
    });
    if (onProgress) onProgress(100);
    return {
      summaryText: localRes.summaryText,
      keyTopics: localRes.keyTopics,
      engine: 'local-extractive-nlp',
      usedFallback: true,
      pageCount: extracted.totalPages,
      totalChars: extracted.totalChars,
    };
  }
}

/**
 * 17. CHAT WITH PDF (Multi-turn RAG Q&A with [Page X] citations)
 */
export async function askQuestionToPdfAi({
  pages = [],
  documentName = 'document.pdf',
  question = '',
  chatHistory = [],
  sessionApiKey = '',
}) {
  const cleanQ = String(question || '').trim();
  if (!cleanQ) {
    throw new Error('Please enter a question about your PDF.');
  }

  // Retrieve top 8 most relevant pages via BM25 (+ Page 1 overview) so even 100-page PDFs stay fast & focused
  const relevantPages = retrieveRelevantPages(pages, cleanQ, 8);
  const contextText = relevantPages
    .map((p) => `[Page ${p.pageNumber}]\n${p.text}`)
    .join('\n\n')
    .slice(0, 75000);

  const recentTurns = chatHistory
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n');

  try {
    const aiRes = await invokeAiEndpoint({
      task: 'chat',
      sessionApiKey,
      systemInstruction:
        'You are a helpful PDF research assistant. Answer the user’s question strictly using the provided PDF page excerpts. Always cite page numbers like [Page 3] when referencing facts. If the answer is not present in the document, state that honestly.',
      prompt: `Document: ${documentName} (${pages.length} total pages)\n\nRELEVANT PDF EXCERPTS:\n${contextText}\n\n${
        recentTurns ? `RECENT CONVERSATION:\n${recentTurns}\n\n` : ''
      }USER QUESTION: ${cleanQ}`,
    });

    return {
      answer: aiRes.text,
      engine: aiRes.engine,
      usedFallback: false,
    };
  } catch (err) {
    if (!err?.isAiUnconfigured) {
      throw err;
    }

    const localAnswer = answerQuestionLocally(pages, cleanQ);
    return {
      answer: localAnswer,
      engine: 'local-bm25-retrieval',
      usedFallback: true,
    };
  }
}

/**
 * 18. PDF TRANSLATOR (Multi-language AI Document Translation)
 */
export async function translatePdfWithAi(
  file,
  {
    sourceLanguage = 'Auto-Detect',
    targetLanguage = 'Spanish',
    pageScope = 'all',
    customRange = '',
    sessionApiKey = '',
  } = {},
  onProgress
) {
  const extracted = await extractPdfPagesForAi(
    file,
    { pageScope, customRange },
    (p) => onProgress && onProgress(Math.round(p * 0.4))
  );

  if (!extracted.hasSelectableText) {
    throw new Error(
      `"${file.name}" has no selectable text layer (scanned image PDF). Run AI OCR first to extract text before translating.`
    );
  }

  // Batch pages in chunks of ~12,000 chars for accurate, complete translation without truncation
  const batches = [];
  let currentBatch = [];
  let currentLen = 0;

  for (const page of extracted.pages) {
    if (!page.text) continue;
    const entry = `--- Page ${page.pageNumber} ---\n${page.text}`;
    if (currentLen + entry.length > 12000 && currentBatch.length > 0) {
      batches.push(currentBatch.join('\n\n'));
      currentBatch = [entry];
      currentLen = entry.length;
    } else {
      currentBatch.push(entry);
      currentLen += entry.length;
    }
  }
  if (currentBatch.length > 0) {
    batches.push(currentBatch.join('\n\n'));
  }

  const translatedChunks = [];
  let activeEngine = 'gemini-serverless';

  for (let i = 0; i < batches.length; i += 1) {
    try {
      const res = await invokeAiEndpoint({
        task: 'translate',
        sessionApiKey,
        systemInstruction: `You are a professional document translator. Translate the provided PDF text from ${sourceLanguage} into natural, accurate ${targetLanguage}. Preserve all "--- Page X ---" dividers, paragraph breaks, numbers, and bullet lists. Output ONLY the translated document text without extra commentary.`,
        prompt: batches[i],
      });
      translatedChunks.push(res.text);
      activeEngine = res.engine;
    } catch (err) {
      if (err?.isAiUnconfigured) {
        const keyErr = new Error(
          'Cloud AI translation requires a free Google Gemini API key. Add GEMINI_API_KEY in your Vercel Environment Variables, or paste a free Gemini API key in the optional key box below.'
        );
        keyErr.requiresApiKey = true;
        throw keyErr;
      }
      throw err;
    }

    if (onProgress) {
      onProgress(20 + Math.round(((i + 1) / batches.length) * 80));
    }
  }

  const originalCombined = extracted.pages
    .filter((p) => p.text)
    .map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`)
    .join('\n\n');

  return {
    translatedText: translatedChunks.join('\n\n'),
    originalText: originalCombined,
    targetLanguage,
    pageCount: extracted.pages.length,
    engine: activeEngine,
  };
}

function canvasToBase64Jpeg(canvas, quality = 0.84) {
  const dataUrl = canvas.toDataURL('image/jpeg', quality);
  return dataUrl.replace(/^data:image\/jpeg;base64,/, '');
}

/**
 * 19. AI OCR (Extracts text from scanned PDFs via Gemini Multimodal Vision or Browser Tesseract WASM)
 */
export async function runAiOcrOnPdf(
  file,
  {
    pageScope = 'all',
    customRange = '',
    languageHint = 'Auto-Detect',
    ocrEngineMode = 'ai-vision',
    sessionApiKey = '',
  } = {},
  onProgress
) {
  const pdfjsLib = await loadPdfJs();
  const rawBuffer = await file.arrayBuffer();
  let pdfDoc;

  try {
    pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(rawBuffer) }).promise;
  } catch (err) {
    if (err?.name === 'PasswordException') {
      throw new Error(`"${file.name}" is password-protected. Unlock it first before running OCR.`);
    }
    throw new Error(`"${file.name}" could not be opened for OCR scanning.`);
  }

  try {
    const totalPages = pdfDoc.numPages;
    const targetPages =
      pageScope === 'custom' && customRange.trim()
        ? parsePageRanges(customRange, totalPages).uniqueSortedPages
        : Array.from({ length: totalPages }, (_, i) => i + 1);

    if (targetPages.length > 25) {
      throw new Error(
        'For fast browser scanning, please OCR up to 25 pages at a time using a Custom Page Range (e.g., 1-25).'
      );
    }

    let tesseractWorker = null;
    let usedEngine = 'gemini-vision';

    const loadBrowserTesseract = async () => {
      if (tesseractWorker) return tesseractWorker;
      const cdnUrl = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.esm.min.js';
      const tessMod = await import(/* @vite-ignore */ cdnUrl);
      const createWorker = tessMod.createWorker || tessMod.default?.createWorker;
      tesseractWorker = await createWorker('eng');
      usedEngine = 'tesseract-wasm';
      return tesseractWorker;
    };

    const extractedSections = [];

    try {
      for (let idx = 0; idx < targetPages.length; idx += 1) {
        const pNum = targetPages[idx];
        const page = await pdfDoc.getPage(pNum);
        // Render at 175 DPI for sharp character recognition
        const viewport = page.getViewport({ scale: 175 / 72 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d', { alpha: false });
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;

        let pageText = '';

        if (ocrEngineMode === 'browser-wasm') {
          const worker = await loadBrowserTesseract();
          const { data } = await worker.recognize(canvas);
          pageText = (data?.text || '').trim();
        } else {
          const base64Jpg = canvasToBase64Jpeg(canvas, 0.84);
          try {
            const aiRes = await invokeAiEndpoint({
              task: 'ocr',
              sessionApiKey,
              imageBase64: base64Jpg,
              imageMimeType: 'image/jpeg',
              systemInstruction:
                'You are a high-precision Optical Character Recognition (OCR) engine. Transcribe all visible printed and handwritten text from the scanned document image faithfully, preserving paragraph breaks, headings, and table row order. Do not add commentary or markdown code fences.',
              prompt:
                languageHint && languageHint !== 'Auto-Detect'
                  ? `Transcribe all text from this scanned page (primary language: ${languageHint}).`
                  : 'Transcribe all visible text from this scanned PDF page accurately.',
            });
            pageText = aiRes.text;
            usedEngine = aiRes.engine;
          } catch (err) {
            if (err?.isAiUnconfigured) {
              // Automatically attempt free in-browser Tesseract WebAssembly OCR if online
              try {
                const worker = await loadBrowserTesseract();
                const { data } = await worker.recognize(canvas);
                pageText = (data?.text || '').trim();
              } catch {
                const keyErr = new Error(
                  'Gemini Vision OCR requires GEMINI_API_KEY in Vercel Environment Variables (or paste a free Gemini API key below).'
                );
                keyErr.requiresApiKey = true;
                throw keyErr;
              }
            } else {
              throw err;
            }
          }
        }

        extractedSections.push(
          `--- Page ${pNum} of ${totalPages} ---\n${pageText || '[No readable text detected on this page]'}`
        );
        page.cleanup();

        if (onProgress) {
          onProgress(Math.round(((idx + 1) / targetPages.length) * 100));
        }
      }
    } finally {
      if (tesseractWorker) {
        await tesseractWorker.terminate().catch(() => {});
      }
    }

    const fullText = extractedSections.join('\n\n');
    const wordCount = fullText.trim() ? fullText.trim().split(/\s+/).length : 0;

    return {
      text: fullText,
      wordCount,
      charCount: fullText.length,
      scannedPages: targetPages.length,
      totalPages,
      engine: usedEngine,
    };
  } finally {
    await pdfDoc.destroy();
  }
}

/**
 * 20. PDF TO EXCEL (.pdf -> genuine .xlsx & .csv spreadsheets)
 * Runs 100% locally via geometric coordinate clustering, with optional Gemini AI table structuring.
 */
export async function convertPdfToExcelFile(
  file,
  {
    sheetMode = 'per-page',
    useAiRefinement = false,
    pageScope = 'all',
    customRange = '',
    sessionApiKey = '',
  } = {},
  onProgress
) {
  const pdfjsLib = await loadPdfJs();
  const rawBuffer = await file.arrayBuffer();
  let pdfDoc;

  try {
    pdfDoc = await pdfjsLib.getDocument({ data: new Uint8Array(rawBuffer) }).promise;
  } catch (err) {
    if (err?.name === 'PasswordException') {
      throw new Error(`"${file.name}" is password-protected. Unlock it first before extracting tables.`);
    }
    throw new Error(`"${file.name}" could not be parsed. It may be corrupted.`);
  }

  try {
    const totalPages = pdfDoc.numPages;
    const targetPages =
      pageScope === 'custom' && customRange.trim()
        ? parsePageRanges(customRange, totalPages).uniqueSortedPages
        : Array.from({ length: totalPages }, (_, i) => i + 1);

    const extractedSheets = [];
    let totalRowsCount = 0;
    let maxColsDetected = 0;
    let activeEngine = 'geometric-table-parser';

    for (let idx = 0; idx < targetPages.length; idx += 1) {
      const pNum = targetPages[idx];
      const page = await pdfDoc.getPage(pNum);
      const textContent = await page.getTextContent();

      let grid = extractGridFromPdfPageItems(textContent.items);

      // Optional AI table structuring refinement when requested and rows exist
      if (useAiRefinement && grid.rows.length > 0) {
        try {
          const rawPreview = grid.rows
            .map((r) => r.join(' | '))
            .join('\n')
            .slice(0, 14000);
          const aiRes = await invokeAiEndpoint({
            task: 'excel',
            sessionApiKey,
            responseMimeType: 'application/json',
            systemInstruction:
              'Convert the extracted PDF table lines into a clean JSON object {"rows": [["Header1","Header2"],["Val1","Val2"]]} aligning columns accurately. Output strictly valid JSON.',
            prompt: rawPreview,
          });
          const parsedJson = JSON.parse(aiRes.text);
          if (Array.isArray(parsedJson?.rows) && parsedJson.rows.length > 0) {
            grid = {
              rows: parsedJson.rows.map((r) =>
                Array.isArray(r) ? r.map((c) => String(c ?? '')) : [String(r ?? '')]
              ),
              columnCount: Math.max(1, ...parsedJson.rows.map((r) => (Array.isArray(r) ? r.length : 1))),
            };
            activeEngine = aiRes.engine;
          }
        } catch {
          // Keep deterministic geometric grid if AI is unconfigured or declines JSON
        }
      }

      if (grid.rows.length > 0) {
        extractedSheets.push({
          name: `Page ${pNum}`,
          pageNumber: pNum,
          rows: grid.rows,
        });
        totalRowsCount += grid.rows.length;
        maxColsDetected = Math.max(maxColsDetected, grid.columnCount);
      }

      page.cleanup();
      if (onProgress) {
        onProgress(Math.round(((idx + 1) / targetPages.length) * 85));
      }
    }

    if (extractedSheets.length === 0 || totalRowsCount === 0) {
      throw new Error(
        `"${file.name}" contains no selectable table or text cells (it appears to be a scanned image PDF). Run AI OCR first to extract text.`
      );
    }

    let finalSheets = extractedSheets;
    if (sheetMode === 'combined' && extractedSheets.length > 1) {
      const combinedRows = [];
      extractedSheets.forEach((s, idx) => {
        if (idx > 0) combinedRows.push([]);
        combinedRows.push(...s.rows);
      });
      finalSheets = [{ name: 'Combined Data', rows: combinedRows }];
    }

    const xlsxBytes = await buildXlsxFromSheets(finalSheets);
    const allCsvRows = finalSheets.flatMap((s, idx) =>
      idx > 0 ? [[''], [`--- ${s.name} ---`], ...s.rows] : s.rows
    );
    const csvText = buildCsvFromRows(allCsvRows);
    const baseName = sanitizeBaseName(file.name);

    if (onProgress) onProgress(100);

    return {
      xlsxBlob: new Blob([xlsxBytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      csvBlob: new Blob([csvText], { type: 'text/csv;charset=utf-8' }),
      xlsxFilename: `${baseName}.xlsx`,
      csvFilename: `${baseName}.csv`,
      sheets: finalSheets,
      totalRowsCount,
      maxColsDetected,
      engine: activeEngine,
    };
  } finally {
    await pdfDoc.destroy();
  }
}
