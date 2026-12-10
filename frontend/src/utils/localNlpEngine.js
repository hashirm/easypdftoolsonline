import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { buildDocxFromPages, sanitizeForWinAnsi } from './docxEngine.js';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'this', 'with', 'from', 'are', 'was', 'were', 'been',
  'have', 'has', 'had', 'will', 'would', 'could', 'should', 'into', 'about', 'their',
  'there', 'which', 'when', 'where', 'what', 'who', 'whom', 'whose', 'your', 'our',
  'can', 'may', 'might', 'must', 'shall', 'than', 'then', 'them', 'they', 'these',
  'those', 'also', 'such', 'only', 'other', 'some', 'more', 'most', 'very', 'just',
  'over', 'under', 'after', 'before', 'between', 'through', 'during', 'each', 'both',
  'does', 'did', 'not', 'but', 'you', 'all', 'any', 'its', 'his', 'her', 'out', 'per',
]);

function tokenizeWords(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u00C0-\u024F\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
}

function splitIntoSentences(text = '', pageNumber = 1) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const rawParts = cleaned.split(/(?<=[.!?])\s+(?=[A-Z0-9"“‘(])/);
  return rawParts
    .map((s) => s.trim())
    .filter((s) => s.length >= 28 && /[a-zA-Z]/.test(s))
    .map((s, idx) => ({
      text: s,
      pageNumber,
      positionInPage: idx,
      tokens: tokenizeWords(s),
    }));
}

/**
 * Built-in browser Extractive NLP Summarizer (TF-IDF + sentence centrality + position weighting).
 * Runs 100% locally as a fast, zero-key fallback when cloud Gemini API is not configured.
 */
export function generateExtractiveSummary(
  pages = [],
  { style = 'executive', length = 'balanced', documentName = 'Document' } = {}
) {
  const allSentences = [];
  const wordFreq = new Map();
  const docFreq = new Map();

  for (const page of pages) {
    const pageSentences = splitIntoSentences(page.text || '', page.pageNumber);
    const seenOnPage = new Set();
    for (const s of pageSentences) {
      allSentences.push(s);
      for (const tok of s.tokens) {
        wordFreq.set(tok, (wordFreq.get(tok) || 0) + 1);
        seenOnPage.add(tok);
      }
    }
    for (const tok of seenOnPage) {
      docFreq.set(tok, (docFreq.get(tok) || 0) + 1);
    }
  }

  if (allSentences.length === 0) {
    const rawPreview = pages
      .map((p) => (p.text || '').trim())
      .filter(Boolean)
      .join('\n')
      .slice(0, 900);
    return {
      summaryText: rawPreview
        ? `Document Excerpt (${documentName}):\n\n${rawPreview}`
        : 'No selectable text sentences were found to summarize.',
      keyTopics: [],
    };
  }

  const totalPages = Math.max(1, pages.length);
  const topTopics = Array.from(wordFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word]) => word);

  // Score each sentence by TF-IDF density, lead-position bonus, and reasonable sentence length
  const scored = allSentences.map((sent, globalIdx) => {
    if (sent.tokens.length === 0) return { ...sent, globalIdx, score: 0 };
    let tfIdfSum = 0;
    for (const tok of sent.tokens) {
      const tf = wordFreq.get(tok) || 1;
      const df = docFreq.get(tok) || 1;
      const idf = Math.log(1 + totalPages / df);
      tfIdfSum += tf * idf;
    }
    let score = tfIdfSum / Math.pow(sent.tokens.length, 0.72);
    if (sent.positionInPage === 0) score *= 1.25;
    if (sent.pageNumber === 1) score *= 1.18;
    if (/\d+%|\$\d+|\b(?:total|conclusion|summary|key|result|important|deadline)\b/i.test(sent.text)) {
      score *= 1.15;
    }
    if (sent.text.length > 340) score *= 0.78;
    return { ...sent, globalIdx, score };
  });

  // Select diverse non-redundant top sentences (Jaccard similarity deduplication)
  const targetCount =
    length === 'concise' ? 4 : length === 'comprehensive' ? 10 : 6;
  const sortedByScore = [...scored].sort((a, b) => b.score - a.score);
  const selected = [];

  for (const cand of sortedByScore) {
    if (selected.length >= targetCount) break;
    const candSet = new Set(cand.tokens);
    const isDuplicate = selected.some((existing) => {
      const exSet = new Set(existing.tokens);
      let overlap = 0;
      for (const t of candSet) if (exSet.has(t)) overlap += 1;
      const union = candSet.size + exSet.size - overlap;
      return union > 0 && overlap / union > 0.55;
    });
    if (!isDuplicate) {
      selected.push(cand);
    }
  }

  // Restore chronological document order
  selected.sort((a, b) => a.globalIdx - b.globalIdx);

  const topicsLine =
    topTopics.length > 0
      ? `Core Topics Detected: ${topTopics.join(', ')}`
      : '';

  if (style === 'bullets') {
    const bullets = selected
      .map((s) => `• ${s.text} [Page ${s.pageNumber}]`)
      .join('\n\n');
    return {
      summaryText: `Key Takeaways (${pages.length} ${pages.length === 1 ? 'Page' : 'Pages'}):\n${topicsLine}\n\n${bullets}`,
      keyTopics: topTopics,
    };
  }

  if (style === 'sections') {
    const byPage = new Map();
    for (const s of selected) {
      if (!byPage.has(s.pageNumber)) byPage.set(s.pageNumber, []);
      byPage.get(s.pageNumber).push(s.text);
    }
    const secBlocks = Array.from(byPage.entries())
      .map(([pNum, texts]) => `Page ${pNum} Highlights:\n${texts.map((t) => `• ${t}`).join('\n')}`)
      .join('\n\n');
    return {
      summaryText: `Page-by-Page Breakdown:\n${topicsLine}\n\n${secBlocks}`,
      keyTopics: topTopics,
    };
  }

  const leadParagraph = selected
    .slice(0, Math.min(3, selected.length))
    .map((s) => s.text)
    .join(' ');
  const remainingBullets = selected
    .slice(Math.min(3, selected.length))
    .map((s) => `• ${s.text} [Page ${s.pageNumber}]`)
    .join('\n');

  const combined = [
    `Executive Overview:\n${leadParagraph}`,
    remainingBullets ? `\nKey Points & Citations:\n${remainingBullets}` : '',
    topicsLine ? `\n${topicsLine}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    summaryText: combined,
    keyTopics: topTopics,
  };
}

/**
 * Ranks the most relevant PDF pages for a user question using BM25 keyword scoring.
 * Used both to feed focused RAG context to Gemini on large PDFs and for offline Q&A fallback.
 */
export function retrieveRelevantPages(pages = [], query = '', topK = 6) {
  const qTokens = tokenizeWords(query);
  if (qTokens.length === 0 || pages.length <= topK) {
    return pages.slice(0, topK);
  }

  const avgLen =
    pages.reduce((sum, p) => sum + (p.text?.length || 0), 0) / Math.max(1, pages.length) || 500;

  const docFreq = new Map();
  const pageTokenCounts = pages.map((p) => {
    const toks = tokenizeWords(p.text || '');
    const counts = new Map();
    for (const t of toks) counts.set(t, (counts.get(t) || 0) + 1);
    for (const uniqueT of counts.keys()) {
      docFreq.set(uniqueT, (docFreq.get(uniqueT) || 0) + 1);
    }
    return { total: toks.length, counts, charLen: p.text?.length || 0 };
  });

  const N = pages.length;
  const k1 = 1.5;
  const b = 0.75;

  const scoredPages = pages.map((page, idx) => {
    const stats = pageTokenCounts[idx];
    let score = 0;
    for (const qt of qTokens) {
      const tf = stats.counts.get(qt) || 0;
      if (tf === 0) continue;
      const df = docFreq.get(qt) || 1;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const norm = tf + k1 * (1 - b + b * (stats.charLen / avgLen));
      score += idf * ((tf * (k1 + 1)) / Math.max(0.01, norm));
    }
    // Slight tie-breaker bonus for Page 1 overview
    if (page.pageNumber === 1) score += 0.05;
    return { page, score };
  });

  scoredPages.sort((a, b) => b.score - a.score);
  return scoredPages
    .slice(0, topK)
    .sort((a, b) => a.page.pageNumber - b.page.pageNumber)
    .map((item) => item.page);
}

/**
 * Local passage-retrieval Q&A fallback when Gemini API key is not configured.
 */
export function answerQuestionLocally(pages = [], question = '') {
  const qLower = String(question || '').trim().toLowerCase();
  if (/summarize|overview|main point|what is this (?:pdf|document|file) about/i.test(qLower)) {
    const sum = generateExtractiveSummary(pages, { style: 'bullets', length: 'concise' });
    return `Here is an extractive summary of the document:\n\n${sum.summaryText}`;
  }

  const qTokens = tokenizeWords(question);
  const allSentences = [];
  for (const p of pages) {
    allSentences.push(...splitIntoSentences(p.text || '', p.pageNumber));
  }

  if (allSentences.length === 0) {
    return 'This PDF does not contain selectable text passages to search. Try running AI OCR first if it is a scanned document.';
  }

  const scored = allSentences.map((s) => {
    let matches = 0;
    for (const qt of qTokens) {
      if (s.tokens.includes(qt)) matches += 1;
      else if (s.text.toLowerCase().includes(qt)) matches += 0.6;
    }
    const density = qTokens.length > 0 ? matches / Math.sqrt(s.tokens.length + 2) : 0;
    return { ...s, matches, score: matches * 2 + density };
  });

  scored.sort((a, b) => b.score - a.score);
  const topMatches = scored.filter((s) => s.matches > 0).slice(0, 4);

  if (topMatches.length === 0) {
    const fallbackSum = generateExtractiveSummary(pages, { style: 'concise', length: 'concise' });
    return `I could not find exact keyword matches for "${question}" in the selectable text. Here are the main topics covered in the document:\n\n${fallbackSum.summaryText}`;
  }

  const lines = topMatches.map((m) => `• "${m.text}" — [Page ${m.pageNumber}]`);
  return `Most relevant passages found in your PDF:\n\n${lines.join('\n\n')}`;
}

/**
 * Renders plain/structured text output (summaries, translations, OCR results) into a downloadable PDF.
 */
export async function exportTextDocumentAsPdf(title = 'Document Output', bodyText = '') {
  const pdfDoc = await PDFDocument.create();
  const regFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 52;
  const maxWidth = pageWidth - margin * 2;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - margin;

  // Draw Document Title
  const safeTitle = sanitizeForWinAnsi(title).slice(0, 90);
  page.drawText(safeTitle, {
    x: margin,
    y: cursorY - 16,
    size: 16,
    font: boldFont,
    color: rgb(0.06, 0.09, 0.16),
  });
  cursorY -= 34;

  const paragraphs = sanitizeForWinAnsi(bodyText).split('\n');
  const fontSize = 10.5;
  const lineHeight = 14.5;

  for (const rawLine of paragraphs) {
    const trimmed = rawLine.trimEnd();
    if (!trimmed) {
      cursorY -= 8;
      if (cursorY < margin + lineHeight) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        cursorY = pageHeight - margin;
      }
      continue;
    }

    const isHeader =
      /^--- Page \d+/.test(trimmed) ||
      /^(?:Executive Overview|Key Takeaways|Key Points|Page \d+ Highlights):/i.test(trimmed);
    const activeFont = isHeader ? boldFont : regFont;

    const words = trimmed.split(/\s+/);
    const wrapped = [];
    let acc = words[0] || '';

    for (let i = 1; i < words.length; i += 1) {
      const cand = `${acc} ${words[i]}`;
      if (activeFont.widthOfTextAtSize(cand, fontSize) <= maxWidth) {
        acc = cand;
      } else {
        wrapped.push(acc);
        acc = words[i];
      }
    }
    if (acc) wrapped.push(acc);

    for (const wLine of wrapped) {
      if (cursorY - lineHeight < margin) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        cursorY = pageHeight - margin;
      }
      cursorY -= fontSize;
      page.drawText(wLine, {
        x: margin,
        y: cursorY,
        size: fontSize,
        font: activeFont,
        color: rgb(0.12, 0.16, 0.23),
      });
      cursorY -= lineHeight - fontSize;
    }
  }

  const bytes = await pdfDoc.save({ useObjectStreams: true });
  return new Blob([bytes], { type: 'application/pdf' });
}

/**
 * Exports full Unicode text (including Arabic, Urdu, Hindi, Chinese, Japanese, Cyrillic translations/OCR)
 * into an editable Microsoft Word (.docx) file without WinAnsi font limitations.
 */
export async function exportTextDocumentAsDocx(title = 'Document Output', bodyText = '') {
  const paragraphs = String(bodyText || '')
    .split('\n')
    .filter((line, idx, arr) => line.trim() !== '' || (idx > 0 && arr[idx - 1].trim() !== ''))
    .map((line) => {
      const trimmed = line.trim();
      const isHeading = /^--- Page \d+/.test(trimmed) || trimmed.endsWith(':') && trimmed.length < 60;
      return {
        text: trimmed || ' ',
        runs: [{ text: trimmed || ' ', fontSize: isHeading ? 13 : 11, bold: isHeading }],
        fontSize: isHeading ? 13 : 11,
        isHeading,
        headingLevel: 2,
      };
    });

  const docxBytes = await buildDocxFromPages(
    [
      {
        pageNumber: 1,
        widthPt: 595.28,
        heightPt: 841.89,
        paragraphs:
          paragraphs.length > 0
            ? paragraphs
            : [{ text: bodyText || ' ', runs: [{ text: bodyText || ' ', fontSize: 11 }] }],
      },
    ],
    { title, pageBreakBetweenPages: false }
  );

  return new Blob([docxBytes], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
