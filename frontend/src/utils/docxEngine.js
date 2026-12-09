import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

/**
 * Strips XML 1.0 illegal control characters and escapes special XML entities
 * so generated word/document.xml opens cleanly in Microsoft Word, Google Docs, and LibreOffice.
 */
export function escapeXml(input = '') {
  const cleaned = String(input ?? '').replace(
    // eslint-disable-next-line no-control-regex
    /[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,
    ''
  );
  return cleaned
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function unescapeXml(str = '') {
  return String(str)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, '&');
}

/**
 * Normalizes Unicode punctuation & characters into WinAnsi-safe characters
 * supported by pdf-lib's StandardFonts so rendering never throws encoding errors.
 */
const WIN_ANSI_EXTRA_ALLOWED = new Set([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160,
  0x2039, 0x0152, 0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014,
  0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178,
]);

export function sanitizeForWinAnsi(input = '') {
  const normalized = String(input ?? '')
    .replace(/\u00A0/g, ' ')
    .replace(/[\u2010\u2011\u2012]/g, '-')
    .replace(/[\u25CF\u25AA\u25E6\u2023\u2043]/g, '\u2022')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\t/g, '    ');

  let out = '';
  for (const ch of normalized) {
    const code = ch.codePointAt(0);
    if (code === 0x0a || code === 0x0d) {
      out += ch;
    } else if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa1 && code <= 0xff)) {
      out += ch;
    } else if (WIN_ANSI_EXTRA_ALLOWED.has(code)) {
      out += ch;
    } else {
      // Try NFD decomposition to preserve accented Latin letters
      const base = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (base && /^[\x20-\x7e\xa1-\xff]+$/.test(base)) {
        out += base;
      } else {
        out += '?';
      }
    }
  }
  return out;
}

/**
 * Reconstructs visual lines and structured paragraphs from PDF.js text items for a single page.
 */
export function reconstructPageBlocksFromItems(
  items = [],
  styles = {},
  { pageWidth = 595.28, pageHeight = 841.89, preserveLayoutSpacing = false } = {}
) {
  const positioned = [];

  for (const item of items) {
    if (!item || typeof item.str !== 'string') continue;
    if (!item.str && !item.hasEOL) continue;
    const tr = item.transform || [11, 0, 0, 11, 0, 0];
    const fontSize = Math.max(6, Math.min(96, Math.hypot(tr[0], tr[1]) || Math.abs(tr[3]) || item.height || 11));
    const x = Number(tr[4]) || 0;
    const y = Number(tr[5]) || 0;
    const width = Math.max(0, Number(item.width) || item.str.length * fontSize * 0.5);
    const styleObj = styles[item.fontName] || {};
    const fontHint = `${item.fontName || ''} ${styleObj.fontFamily || ''}`.toLowerCase();
    const bold = fontHint.includes('bold') || fontHint.includes('black') || fontHint.includes('heavy');
    const italic = fontHint.includes('italic') || fontHint.includes('oblique');
    const mono = fontHint.includes('mono') || fontHint.includes('courier') || fontHint.includes('consol');

    if (item.str.length > 0) {
      positioned.push({
        text: item.str,
        x,
        y,
        width,
        fontSize,
        bold,
        italic,
        mono,
      });
    }
  }

  if (positioned.length === 0) {
    return { lines: [], paragraphs: [], charCount: 0 };
  }

  // Sort top-to-bottom (descending PDF Y), then left-to-right (ascending X)
  positioned.sort((a, b) => {
    const tol = Math.max(2.5, Math.min(a.fontSize, b.fontSize) * 0.35);
    if (Math.abs(b.y - a.y) > tol) return b.y - a.y;
    return a.x - b.x;
  });

  // Group into horizontal lines
  const lines = [];
  for (const item of positioned) {
    const lastLine = lines[lines.length - 1];
    const yTol = lastLine ? Math.max(2.5, lastLine.fontSize * 0.38) : 3;
    if (lastLine && Math.abs(lastLine.y - item.y) <= yTol) {
      lastLine.runs.push(item);
      lastLine.y = (lastLine.y * (lastLine.runs.length - 1) + item.y) / lastLine.runs.length;
      lastLine.fontSize = Math.max(lastLine.fontSize, item.fontSize);
    } else {
      lines.push({
        y: item.y,
        fontSize: item.fontSize,
        runs: [item],
      });
    }
  }

  // Sort runs left-to-right within each line and assemble line text + runs
  let minPageX = pageWidth;
  let maxPageX = 0;
  const fontSizeBuckets = new Map();

  for (const line of lines) {
    line.runs.sort((a, b) => a.x - b.x);
    line.minX = line.runs[0].x;
    const lastRun = line.runs[line.runs.length - 1];
    line.maxX = lastRun.x + lastRun.width;
    minPageX = Math.min(minPageX, line.minX);
    maxPageX = Math.max(maxPageX, line.maxX);

    const roundedFs = Math.round(line.fontSize);
    fontSizeBuckets.set(roundedFs, (fontSizeBuckets.get(roundedFs) || 0) + line.runs.length);

    let lineText = '';
    const mergedRuns = [];

    for (let i = 0; i < line.runs.length; i += 1) {
      const curr = line.runs[i];
      let prefix = '';
      if (i > 0) {
        const prev = line.runs[i - 1];
        const gap = curr.x - (prev.x + prev.width);
        const alreadySpaced = prev.text.endsWith(' ') || curr.text.startsWith(' ');
        if (!alreadySpaced) {
          if (preserveLayoutSpacing && gap > line.fontSize * 2.4) {
            const spaces = Math.min(12, Math.max(2, Math.round(gap / (line.fontSize * 0.45))));
            prefix = ' '.repeat(spaces);
          } else if (gap > line.fontSize * 0.14) {
            prefix = ' ';
          }
        }
      }

      const chunk = prefix + curr.text;
      lineText += chunk;

      const prevMerged = mergedRuns[mergedRuns.length - 1];
      if (
        prevMerged &&
        prevMerged.bold === curr.bold &&
        prevMerged.italic === curr.italic &&
        prevMerged.mono === curr.mono &&
        Math.abs(prevMerged.fontSize - curr.fontSize) < 0.8
      ) {
        prevMerged.text += chunk;
      } else {
        mergedRuns.push({
          text: chunk,
          fontSize: curr.fontSize,
          bold: curr.bold,
          italic: curr.italic,
          mono: curr.mono,
        });
      }
    }

    line.text = lineText.replace(/\s+$/g, '');
    line.mergedRuns = mergedRuns;
  }

  // Determine dominant body font size
  let bodyFontSize = 11;
  let maxBucketCount = 0;
  for (const [fs, count] of fontSizeBuckets.entries()) {
    if (count > maxBucketCount) {
      maxBucketCount = count;
      bodyFontSize = fs;
    }
  }

  const effectiveLeftMargin = Number.isFinite(minPageX) ? Math.max(18, Math.min(120, minPageX)) : 54;
  const contentWidth = Math.max(120, (maxPageX || pageWidth - 54) - effectiveLeftMargin);

  // Group lines into logical paragraphs
  const paragraphs = [];
  const listPattern = /^([•●▪◦\-*]|\d{1,3}[.)]|[a-zA-Z][.)])\s+/;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.text.trim()) continue;

    if (preserveLayoutSpacing) {
      const indentPt = Math.max(0, line.minX - effectiveLeftMargin);
      const prevLine = i > 0 ? lines[i - 1] : null;
      const gapY = prevLine ? Math.max(0, prevLine.y - line.y - line.fontSize) : 0;
      paragraphs.push({
        text: line.text,
        runs: line.mergedRuns,
        fontSize: line.fontSize,
        indentPt,
        spaceBeforePt: Math.min(36, Math.max(0, gapY)),
        align: 'left',
        isHeading: line.fontSize >= bodyFontSize * 1.28,
        headingLevel: line.fontSize >= bodyFontSize * 1.55 ? 1 : 2,
      });
      continue;
    }

    const prevPara = paragraphs[paragraphs.length - 1];
    const prevLine = i > 0 ? lines[i - 1] : null;
    const verticalStep = prevLine ? prevLine.y - line.y : 999;
    const isList = listPattern.test(line.text.trim());
    const isLargeHeading = line.fontSize >= bodyFontSize * 1.25;
    const prevLineFilledWidth =
      prevLine && prevLine.maxX - effectiveLeftMargin >= contentWidth * 0.65;

    const canMergeIntoPrev =
      prevPara &&
      prevLine &&
      !isList &&
      !isLargeHeading &&
      !prevPara.isHeading &&
      verticalStep > 0 &&
      verticalStep <= prevLine.fontSize * 1.72 &&
      Math.abs(line.fontSize - prevLine.fontSize) <= 1.5 &&
      prevLineFilledWidth;

    if (canMergeIntoPrev) {
      const joinWithNoSpace = prevPara.text.endsWith('-') && /^[a-z]/.test(line.text.trim());
      if (joinWithNoSpace) {
        prevPara.text = prevPara.text.slice(0, -1) + line.text.trimStart();
        const lastR = prevPara.runs[prevPara.runs.length - 1];
        if (lastR && lastR.text.endsWith('-')) {
          lastR.text = lastR.text.slice(0, -1);
        }
      } else {
        prevPara.text += ` ${line.text.trimStart()}`;
        prevPara.runs.push({
          text: ' ',
          fontSize: line.fontSize,
          bold: false,
          italic: false,
          mono: false,
        });
      }
      prevPara.runs.push(
        ...line.mergedRuns.map((r, idx) =>
          idx === 0 ? { ...r, text: r.text.trimStart() } : r
        )
      );
    } else {
      const indentPt = Math.max(0, line.minX - effectiveLeftMargin);
      const lineCenter = (line.minX + line.maxX) / 2;
      const isCentered =
        line.maxX - line.minX < contentWidth * 0.8 &&
        line.minX > effectiveLeftMargin + 28 &&
        Math.abs(lineCenter - pageWidth / 2) < 24;

      const spaceBeforePt = prevLine
        ? Math.min(32, Math.max(0, verticalStep - line.fontSize * 1.25))
        : 0;

      paragraphs.push({
        text: line.text.trim(),
        runs: line.mergedRuns,
        fontSize: line.fontSize,
        indentPt: isCentered ? 0 : indentPt,
        spaceBeforePt,
        align: isCentered ? 'center' : 'left',
        isHeading: isLargeHeading,
        headingLevel: line.fontSize >= bodyFontSize * 1.55 ? 1 : 2,
        isList,
      });
    }
  }

  const charCount = lines.reduce((sum, l) => sum + l.text.trim().length, 0);
  void pageHeight;

  return {
    lines,
    paragraphs,
    charCount,
    bodyFontSize,
    leftMarginPt: effectiveLeftMargin,
  };
}

/**
 * Generates a genuine, standards-compliant Office Open XML (.docx) archive from extracted PDF pages.
 * Supports editable paragraphs, headings, font sizes, bold/italic/monospace runs, indentation,
 * page dimensions, page breaks, and optional embedded page snapshot images for scanned pages.
 */
export async function buildDocxFromPages(
  pages = [],
  {
    title = 'Converted PDF Document',
    pageBreakBetweenPages = true,
  } = {}
) {
  if (!pages || pages.length === 0) {
    throw new Error('No pages provided to generate Word document.');
  }

  const zip = new JSZip();
  const nowIso = new Date().toISOString();
  const mediaRels = [];
  let relCounter = 10;

  const firstPage = pages[0];
  const defaultWidthTwips = Math.round((firstPage.widthPt || 595.28) * 20);
  const defaultHeightTwips = Math.round((firstPage.heightPt || 841.89) * 20);
  const defaultOrient = defaultWidthTwips > defaultHeightTwips ? 'landscape' : 'portrait';
  const marginTwips = Math.round(Math.max(36, Math.min(72, firstPage.leftMarginPt || 54)) * 20);

  const bodyXmlParts = [];

  for (let pIdx = 0; pIdx < pages.length; pIdx += 1) {
    const page = pages[pIdx];
    const paragraphs = page.paragraphs || [];

    if (pIdx > 0 && pageBreakBetweenPages) {
      bodyXmlParts.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    }

    if (paragraphs.length > 0) {
      for (const para of paragraphs) {
        const pPrParts = [];
        if (para.isHeading) {
          pPrParts.push(`<w:pStyle w:val="Heading${para.headingLevel || 2}"/>`);
        }
        if (para.align && para.align !== 'left') {
          pPrParts.push(`<w:jc w:val="${para.align}"/>`);
        }
        if (para.indentPt && para.indentPt > 4) {
          pPrParts.push(`<w:ind w:left="${Math.round(Math.min(280, para.indentPt) * 20)}"/>`);
        }
        const beforeTwips = Math.round((para.spaceBeforePt || 0) * 20);
        const afterTwips = para.isHeading ? 120 : 100;
        pPrParts.push(`<w:spacing w:before="${beforeTwips}" w:after="${afterTwips}" w:line="260" w:lineRule="auto"/>`);

        const runsXml = (para.runs && para.runs.length > 0 ? para.runs : [{ text: para.text, fontSize: para.fontSize }])
          .filter((r) => r.text && r.text.length > 0)
          .map((run) => {
            const halfPts = Math.max(14, Math.min(144, Math.round((run.fontSize || 11) * 2)));
            const rPr = [];
            if (run.mono) {
              rPr.push('<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/>');
            }
            if (run.bold || para.isHeading) rPr.push('<w:b/>');
            if (run.italic) rPr.push('<w:i/>');
            rPr.push(`<w:sz w:val="${halfPts}"/><w:szCs w:val="${halfPts}"/>`);
            return `<w:r><w:rPr>${rPr.join('')}</w:rPr><w:t xml:space="preserve">${escapeXml(run.text)}</w:t></w:r>`;
          })
          .join('');

        bodyXmlParts.push(`<w:p><w:pPr>${pPrParts.join('')}</w:pPr>${runsXml}</w:p>`);
      }
    }

    // Optional embedded snapshot image for scanned image-only pages
    if (page.imageBytes && page.imageBytes.byteLength > 0) {
      relCounter += 1;
      const rId = `rId${relCounter}`;
      const ext = page.imageMime === 'image/png' ? 'png' : 'jpg';
      const mediaFilename = `page-${pIdx + 1}.${ext}`;
      zip.file(`word/media/${mediaFilename}`, page.imageBytes);
      mediaRels.push({
        id: rId,
        target: `media/${mediaFilename}`,
      });

      // Convert PDF points -> EMUs (1 pt = 12700 EMUs), scaled inside margins
      const availW = Math.max(200, (page.widthPt || 595.28) - 72 * 2);
      const availH = Math.max(200, (page.heightPt || 841.89) - 72 * 2);
      const aspect = (page.heightPt || 841.89) / (page.widthPt || 595.28);
      let drawWPt = availW;
      let drawHPt = drawWPt * aspect;
      if (drawHPt > availH) {
        drawHPt = availH;
        drawWPt = drawHPt / aspect;
      }
      const cx = Math.round(drawWPt * 12700);
      const cy = Math.round(drawHPt * 12700);

      bodyXmlParts.push(`
        <w:p>
          <w:pPr><w:jc w:val="center"/></w:pPr>
          <w:r>
            <w:drawing>
              <wp:inline distT="0" distB="0" distL="0" distR="0"
                xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">
                <wp:extent cx="${cx}" cy="${cy}"/>
                <wp:docPr id="${relCounter}" name="Page ${pIdx + 1}"/>
                <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
                  <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                    <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                      <pic:nvPicPr>
                        <pic:cNvPr id="${relCounter}" name="${mediaFilename}"/>
                        <pic:cNvPicPr/>
                      </pic:nvPicPr>
                      <pic:blipFill>
                        <a:blip r:embed="${rId}"/>
                        <a:stretch><a:fillRect/></a:stretch>
                      </pic:blipFill>
                      <pic:spPr>
                        <a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
                        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                      </pic:spPr>
                    </pic:pic>
                  </a:graphicData>
                </a:graphic>
              </wp:inline>
            </w:drawing>
          </w:r>
        </w:p>
      `);
    } else if (paragraphs.length === 0) {
      bodyXmlParts.push('<w:p><w:r><w:t></w:t></w:r></w:p>');
    }
  }

  bodyXmlParts.push(`
    <w:sectPr>
      <w:pgSz w:w="${defaultWidthTwips}" w:h="${defaultHeightTwips}" w:orient="${defaultOrient}"/>
      <w:pgMar w:top="${marginTwips}" w:right="${marginTwips}" w:bottom="${marginTwips}" w:left="${marginTwips}" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  `);

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

  const mediaRelLines = mediaRels
    .map(
      (rel) =>
        `  <Relationship Id="${rel.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${rel.target}"/>`
    )
    .join('\n');

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
${mediaRelLines}
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="22"/>
        <w:szCs w:val="22"/>
        <w:lang w:val="en-US"/>
      </w:rPr>
    </w:rPrDefault>
    <w:pPrDefault>
      <w:pPr>
        <w:spacing w:after="120" w:line="260" w:lineRule="auto"/>
      </w:pPr>
    </w:pPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:qFormat/>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr><w:keepNext/><w:spacing w:before="240" w:after="120"/></w:pPr>
    <w:rPr><w:b/><w:color w:val="0F172A"/><w:sz w:val="36"/><w:szCs w:val="36"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:qFormat/>
    <w:pPr><w:keepNext/><w:spacing w:before="200" w:after="100"/></w:pPr>
    <w:rPr><w:b/><w:color w:val="1E293B"/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr>
  </w:style>
</w:styles>`;

  const settingsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:zoom w:percent="100"/>
  <w:compat>
    <w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/>
  </w:compat>
</w:settings>`;

  const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:dcterms="http://purl.org/dc/terms/"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${escapeXml(title)}</dc:title>
  <dc:creator>Easy PDF Tools Online</dc:creator>
  <cp:lastModifiedBy>Easy PDF Tools Online</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:modified>
</cp:coreProperties>`;

  const appXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>Easy PDF Tools Online</Application>
  <Pages>${pages.length}</Pages>
</Properties>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
${bodyXmlParts.join('\n')}
  </w:body>
</w:document>`;

  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('_rels/.rels', rootRelsXml);
  zip.file('word/_rels/document.xml.rels', docRelsXml);
  zip.file('word/styles.xml', stylesXml);
  zip.file('word/settings.xml', settingsXml);
  zip.file('docProps/core.xml', coreXml);
  zip.file('docProps/app.xml', appXml);
  zip.file('word/document.xml', documentXml);

  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

/**
 * Parses an Office Open XML (.docx) buffer and renders a genuine multi-page PDF via pdf-lib.
 * Used when headless LibreOffice is unavailable (local dev / pure-JS fallback), preserving
 * headings, font sizes, bold/italic/underline runs, colors, alignment, lists, tables, and PNG/JPG images.
 */
function parseXmlAttr(tag, attrLocalName) {
  const regex = new RegExp(`(?:^|\\s|[a-zA-Z0-9]+:)${attrLocalName}\\s*=\\s*["']([^"']*)["']`);
  const match = regex.exec(tag);
  return match ? unescapeXml(match[1]) : null;
}

function parseHexColorRgb(hexStr) {
  if (!hexStr || hexStr === 'auto') return { r: 0.08, g: 0.1, b: 0.14 };
  const clean = hexStr.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 0.08, g: 0.1, b: 0.14 };
  const n = parseInt(clean, 16);
  return {
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
  };
}

function extractParagraphModelFromXml(pXml, relMap) {
  const pPrMatch = /<w:pPr\b[^>]*>([\s\S]*?)<\/w:pPr>/.exec(pXml);
  const pPr = pPrMatch ? pPrMatch[1] : '';

  const styleMatch = /<w:pStyle\b[^>]*w:val=["']([^"']+)["']/.exec(pPr);
  const styleId = styleMatch ? styleMatch[1].toLowerCase() : '';

  let defaultFontSize = 11;
  let defaultBold = false;
  let spaceBefore = 0;
  let spaceAfter = 6;

  if (styleId.includes('title') && !styleId.includes('subtitle')) {
    defaultFontSize = 22;
    defaultBold = true;
    spaceBefore = 8;
    spaceAfter = 10;
  } else if (styleId.includes('heading1') || styleId === 'h1' || styleId === '1') {
    defaultFontSize = 18;
    defaultBold = true;
    spaceBefore = 12;
    spaceAfter = 6;
  } else if (styleId.includes('heading2') || styleId === 'h2' || styleId === '2') {
    defaultFontSize = 14.5;
    defaultBold = true;
    spaceBefore = 10;
    spaceAfter = 5;
  } else if (styleId.includes('heading3') || styleId.includes('subtitle')) {
    defaultFontSize = 12.5;
    defaultBold = true;
    spaceBefore = 8;
    spaceAfter = 4;
  }

  const jcMatch = /<w:jc\b[^>]*w:val=["']([^"']+)["']/.exec(pPr);
  const alignRaw = jcMatch ? jcMatch[1] : 'left';
  const align = alignRaw === 'center' ? 'center' : alignRaw === 'right' || alignRaw === 'end' ? 'right' : 'left';

  const indMatch = /<w:ind\b([^>]*)>/.exec(pPr);
  const leftTwips = indMatch ? Number(parseXmlAttr(indMatch[1], 'left') || 0) : 0;
  let indentPt = Math.max(0, Math.min(200, leftTwips / 20));

  const spacingMatch = /<w:spacing\b([^>]*)>/.exec(pPr);
  if (spacingMatch) {
    const bTwips = parseXmlAttr(spacingMatch[1], 'before');
    const aTwips = parseXmlAttr(spacingMatch[1], 'after');
    if (bTwips !== null && !Number.isNaN(Number(bTwips))) {
      spaceBefore = Math.min(48, Math.max(0, Number(bTwips) / 20));
    }
    if (aTwips !== null && !Number.isNaN(Number(aTwips))) {
      spaceAfter = Math.min(48, Math.max(2, Number(aTwips) / 20));
    }
  }

  const isList = /<w:numPr\b/.test(pPr);
  if (isList && indentPt < 18) {
    indentPt = 18;
  }

  const pageBreakBefore = /<w:pageBreakBefore\b/.test(pPr);

  const runs = [];
  const images = [];
  let hasInlinePageBreak = false;

  if (isList) {
    runs.push({
      text: '\u2022  ',
      fontSize: defaultFontSize,
      bold: true,
      italic: false,
      underline: false,
      color: { r: 0.08, g: 0.1, b: 0.14 },
    });
  }

  const runRegex = /<w:r\b[^>]*>([\s\S]*?)<\/w:r>/g;
  let rMatch;
  while ((rMatch = runRegex.exec(pXml)) !== null) {
    const rBody = rMatch[1];
    const rPrMatch = /<w:rPr\b[^>]*>([\s\S]*?)<\/w:rPr>/.exec(rBody);
    const rPr = rPrMatch ? rPrMatch[1] : '';

    const bold =
      defaultBold ||
      (/<w:b\b(?![^>]*w:val=["'](?:false|0)["'])/.test(rPr));
    const italic = /<w:i\b(?![^>]*w:val=["'](?:false|0)["'])/.test(rPr);
    const underline = /<w:u\b(?![^>]*w:val=["']none["'])/.test(rPr);

    const szMatch = /<w:sz\b[^>]*w:val=["'](\d+)["']/.exec(rPr);
    const fontSize = szMatch
      ? Math.max(7, Math.min(64, Number(szMatch[1]) / 2))
      : defaultFontSize;

    const colorMatch = /<w:color\b[^>]*w:val=["']([^"']+)["']/.exec(rPr);
    const color = parseHexColorRgb(colorMatch ? colorMatch[1] : null);

    // Check embedded drawings / blips
    const blipRegex = /<a:blip\b[^>]*r:embed=["']([^"']+)["']/g;
    let bMatch;
    while ((bMatch = blipRegex.exec(rBody)) !== null) {
      const rId = bMatch[1];
      const target = relMap.get(rId);
      if (target) {
        const extMatch = /<wp:extent\b([^>]*)>/.exec(rBody);
        const cxEmu = extMatch ? Number(parseXmlAttr(extMatch[1], 'cx') || 0) : 0;
        const cyEmu = extMatch ? Number(parseXmlAttr(extMatch[1], 'cy') || 0) : 0;
        images.push({
          target,
          widthPt: cxEmu > 0 ? cxEmu / 12700 : 0,
          heightPt: cyEmu > 0 ? cyEmu / 12700 : 0,
        });
      }
    }

    if (/<w:br\b[^>]*w:type=["']page["']/.test(rBody)) {
      hasInlinePageBreak = true;
    }

    // Extract text, tabs, and line breaks in order inside the run
    const tokenRegex = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/>|<w:br\b(?![^>]*w:type=["']page["'])[^>]*\/>/g;
    let tMatch;
    let runText = '';
    while ((tMatch = tokenRegex.exec(rBody)) !== null) {
      const tok = tMatch[0];
      if (tok.startsWith('<w:tab')) {
        runText += '    ';
      } else if (tok.startsWith('<w:br')) {
        runText += '\n';
      } else {
        runText += unescapeXml(tMatch[1] || '');
      }
    }

    if (runText.length > 0) {
      runs.push({
        text: sanitizeForWinAnsi(runText),
        fontSize,
        bold,
        italic,
        underline,
        color,
      });
    }
  }

  return {
    type: 'paragraph',
    align,
    indentPt,
    spaceBefore,
    spaceAfter,
    pageBreakBefore,
    hasInlinePageBreak,
    runs,
    images,
  };
}

export async function convertDocxBytesToPdfBytes(docxBytesInput, onProgress) {
  const bytes =
    docxBytesInput instanceof Uint8Array ? docxBytesInput : new Uint8Array(docxBytesInput);

  let zip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw new Error('Uploaded file is not a valid DOCX archive or is corrupted.');
  }

  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('Invalid DOCX structure: missing word/document.xml.');
  }

  const documentXml = await docXmlFile.async('string');

  // Parse relationships for embedded media images
  const relMap = new Map();
  const relsFile = zip.file('word/_rels/document.xml.rels');
  if (relsFile) {
    const relsXml = await relsFile.async('string');
    const relRegex = /<Relationship\b([^>]*)\/?>/g;
    let rm;
    while ((rm = relRegex.exec(relsXml)) !== null) {
      const id = parseXmlAttr(rm[1], 'Id');
      const target = parseXmlAttr(rm[1], 'Target');
      if (id && target) {
        const normalized = target.startsWith('word/')
          ? target
          : `word/${target.replace(/^\.?\//, '')}`;
        relMap.set(id, normalized);
      }
    }
  }

  // Parse section page size & margins
  let pageWidth = 595.28;
  let pageHeight = 841.89;
  let marginTop = 56;
  let marginBottom = 56;
  let marginLeft = 56;
  let marginRight = 56;

  const pgSzMatch = /<w:pgSz\b([^>]*)\/?>/.exec(documentXml);
  if (pgSzMatch) {
    const wTwips = Number(parseXmlAttr(pgSzMatch[1], 'w') || 0);
    const hTwips = Number(parseXmlAttr(pgSzMatch[1], 'h') || 0);
    if (wTwips >= 2000 && hTwips >= 2000) {
      pageWidth = wTwips / 20;
      pageHeight = hTwips / 20;
    }
  }

  const pgMarMatch = /<w:pgMar\b([^>]*)\/?>/.exec(documentXml);
  if (pgMarMatch) {
    const t = Number(parseXmlAttr(pgMarMatch[1], 'top'));
    const b = Number(parseXmlAttr(pgMarMatch[1], 'bottom'));
    const l = Number(parseXmlAttr(pgMarMatch[1], 'left'));
    const r = Number(parseXmlAttr(pgMarMatch[1], 'right'));
    if (t > 0) marginTop = Math.min(120, Math.max(28, t / 20));
    if (b > 0) marginBottom = Math.min(120, Math.max(28, b / 20));
    if (l > 0) marginLeft = Math.min(120, Math.max(28, l / 20));
    if (r > 0) marginRight = Math.min(120, Math.max(28, r / 20));
  }

  // Extract body blocks (tables & top-level paragraphs) in order
  const bodyMatch = /<w:body\b[^>]*>([\s\S]*?)<\/w:body>/.exec(documentXml);
  const bodyXml = bodyMatch ? bodyMatch[1] : documentXml;

  const blocks = [];
  const blockRegex = /<w:tbl\b[^>]*>[\s\S]*?<\/w:tbl>|<w:p\b[^>]*>[\s\S]*?<\/w:p>/g;
  let bMatch;
  while ((bMatch = blockRegex.exec(bodyXml)) !== null) {
    const chunk = bMatch[0];
    if (chunk.startsWith('<w:tbl')) {
      const rows = [];
      const trRegex = /<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g;
      let trMatch;
      while ((trMatch = trRegex.exec(chunk)) !== null) {
        const cells = [];
        const tcRegex = /<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g;
        let tcMatch;
        while ((tcMatch = tcRegex.exec(trMatch[1])) !== null) {
          const cellTexts = [];
          const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
          let cpMatch;
          while ((cpMatch = pRegex.exec(tcMatch[1])) !== null) {
            const pm = extractParagraphModelFromXml(cpMatch[0], relMap);
            const txt = pm.runs.map((r) => r.text).join('').trim();
            if (txt) cellTexts.push(txt);
          }
          cells.push(cellTexts.join('\n'));
        }
        if (cells.length > 0) rows.push(cells);
      }
      if (rows.length > 0) {
        blocks.push({ type: 'table', rows });
      }
    } else {
      blocks.push(extractParagraphModelFromXml(chunk, relMap));
    }
  }

  if (onProgress) onProgress(35);

  const pdfDoc = await PDFDocument.create();
  const fonts = {
    regular: await pdfDoc.embedFont(StandardFonts.Helvetica),
    bold: await pdfDoc.embedFont(StandardFonts.HelveticaBold),
    italic: await pdfDoc.embedFont(StandardFonts.HelveticaOblique),
    boldItalic: await pdfDoc.embedFont(StandardFonts.HelveticaBoldOblique),
  };

  const selectFont = (bold, italic) => {
    if (bold && italic) return fonts.boldItalic;
    if (bold) return fonts.bold;
    if (italic) return fonts.italic;
    return fonts.regular;
  };

  let currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - marginTop;
  const maxContentWidth = Math.max(100, pageWidth - marginLeft - marginRight);

  const startNewPage = () => {
    currentPage = pdfDoc.addPage([pageWidth, pageHeight]);
    cursorY = pageHeight - marginTop;
  };

  const embeddedMediaCache = new Map();

  for (let bIdx = 0; bIdx < blocks.length; bIdx += 1) {
    const block = blocks[bIdx];

    if (block.type === 'paragraph') {
      if (block.pageBreakBefore && cursorY < pageHeight - marginTop - 5) {
        startNewPage();
      }

      cursorY -= block.spaceBefore || 0;

      // Render any inline images in the paragraph
      for (const imgSpec of block.images || []) {
        const mediaEntry = zip.file(imgSpec.target);
        if (mediaEntry) {
          try {
            let embedded = embeddedMediaCache.get(imgSpec.target);
            if (!embedded) {
              const imgBytes = await mediaEntry.async('uint8array');
              const lower = imgSpec.target.toLowerCase();
              if (lower.endsWith('.png')) {
                embedded = await pdfDoc.embedPng(imgBytes);
              } else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
                embedded = await pdfDoc.embedJpg(imgBytes);
              }
              if (embedded) embeddedMediaCache.set(imgSpec.target, embedded);
            }
            if (embedded) {
              let drawW = imgSpec.widthPt > 10 ? imgSpec.widthPt : embedded.width;
              let drawH = imgSpec.heightPt > 10 ? imgSpec.heightPt : embedded.height;
              const scale = Math.min(
                1,
                maxContentWidth / Math.max(1, drawW),
                (pageHeight - marginTop - marginBottom - 20) / Math.max(1, drawH)
              );
              drawW *= scale;
              drawH *= scale;

              if (cursorY - drawH < marginBottom) {
                startNewPage();
              }
              const drawX =
                block.align === 'center'
                  ? marginLeft + (maxContentWidth - drawW) / 2
                  : marginLeft + block.indentPt;
              currentPage.drawImage(embedded, {
                x: drawX,
                y: cursorY - drawH,
                width: drawW,
                height: drawH,
              });
              cursorY -= drawH + 8;
            }
          } catch {
            // Unsupported embedded image format (e.g. WMF/EMF); skip gracefully
          }
        }
      }

      if (block.runs.length === 0 && (block.images?.length || 0) === 0) {
        cursorY -= 12;
        if (cursorY < marginBottom) startNewPage();
      } else if (block.runs.length > 0) {
        const availWidth = Math.max(60, maxContentWidth - block.indentPt);

        // Tokenize styled runs into word/whitespace/newline tokens for accurate word-wrapping
        const tokens = [];
        for (const run of block.runs) {
          const parts = run.text.split(/(\n|\s+)/);
          for (const part of parts) {
            if (!part) continue;
            tokens.push({ ...run, text: part });
          }
        }

        const wrappedLines = [];
        let currentLine = [];
        let currentWidth = 0;

        for (const tok of tokens) {
          if (tok.text === '\n') {
            wrappedLines.push({ tokens: currentLine, width: currentWidth });
            currentLine = [];
            currentWidth = 0;
            continue;
          }

          const font = selectFont(tok.bold, tok.italic);
          const tokWidth = font.widthOfTextAtSize(tok.text, tok.fontSize);

          if (currentLine.length === 0 && /^\s+$/.test(tok.text)) {
            continue;
          }

          if (currentWidth + tokWidth > availWidth && currentLine.length > 0) {
            wrappedLines.push({ tokens: currentLine, width: currentWidth });
            currentLine = /^\s+$/.test(tok.text) ? [] : [tok];
            currentWidth = /^\s+$/.test(tok.text) ? 0 : tokWidth;
          } else if (tokWidth > availWidth && currentLine.length === 0) {
            // Character-wrap ultra-long unbroken strings (like long URLs)
            let chunk = '';
            let chunkW = 0;
            for (const ch of tok.text) {
              const chW = font.widthOfTextAtSize(ch, tok.fontSize);
              if (chunkW + chW > availWidth && chunk.length > 0) {
                wrappedLines.push({
                  tokens: [{ ...tok, text: chunk }],
                  width: chunkW,
                });
                chunk = ch;
                chunkW = chW;
              } else {
                chunk += ch;
                chunkW += chW;
              }
            }
            if (chunk) {
              currentLine = [{ ...tok, text: chunk }];
              currentWidth = chunkW;
            }
          } else {
            currentLine.push(tok);
            currentWidth += tokWidth;
          }
        }

        if (currentLine.length > 0) {
          wrappedLines.push({ tokens: currentLine, width: currentWidth });
        }

        for (const wLine of wrappedLines) {
          const lineMaxFs = wLine.tokens.reduce(
            (m, t) => Math.max(m, t.fontSize || 11),
            11
          );
          const lineHeight = lineMaxFs * 1.32;

          if (cursorY - lineHeight < marginBottom) {
            startNewPage();
          }

          cursorY -= lineMaxFs;
          let drawX = marginLeft + block.indentPt;
          if (block.align === 'center') {
            drawX = marginLeft + (maxContentWidth - wLine.width) / 2;
          } else if (block.align === 'right') {
            drawX = pageWidth - marginRight - wLine.width;
          }

          for (const seg of wLine.tokens) {
            const font = selectFont(seg.bold, seg.italic);
            const segW = font.widthOfTextAtSize(seg.text, seg.fontSize);
            currentPage.drawText(seg.text, {
              x: drawX,
              y: cursorY,
              size: seg.fontSize,
              font,
              color: rgb(seg.color.r, seg.color.g, seg.color.b),
            });
            if (seg.underline && seg.text.trim()) {
              currentPage.drawLine({
                start: { x: drawX, y: cursorY - 1.5 },
                end: { x: drawX + segW, y: cursorY - 1.5 },
                thickness: 0.6,
                color: rgb(seg.color.r, seg.color.g, seg.color.b),
              });
            }
            drawX += segW;
          }

          cursorY -= lineHeight - lineMaxFs;
        }
      }

      cursorY -= block.spaceAfter || 4;

      if (block.hasInlinePageBreak) {
        startNewPage();
      }
    } else if (block.type === 'table') {
      const colCount = Math.max(1, ...block.rows.map((r) => r.length));
      const colWidth = maxContentWidth / colCount;
      const cellPad = 5;
      const cellFs = 9.5;
      const cellLineH = 12.5;

      cursorY -= 6;

      for (let rIdx = 0; rIdx < block.rows.length; rIdx += 1) {
        const row = block.rows[rIdx];
        const isHeaderRow = rIdx === 0 && block.rows.length > 1;
        const cellFont = isHeaderRow ? fonts.bold : fonts.regular;

        const wrappedCells = [];
        let maxLinesInRow = 1;

        for (let c = 0; c < colCount; c += 1) {
          const rawText = sanitizeForWinAnsi(row[c] || '');
          const cellAvailW = Math.max(24, colWidth - cellPad * 2);
          const cellLines = [];

          for (const subPara of rawText.split('\n')) {
            const words = subPara.split(/\s+/).filter(Boolean);
            if (words.length === 0) {
              cellLines.push('');
              continue;
            }
            let acc = words[0];
            for (let w = 1; w < words.length; w += 1) {
              const candidate = `${acc} ${words[w]}`;
              if (cellFont.widthOfTextAtSize(candidate, cellFs) <= cellAvailW) {
                acc = candidate;
              } else {
                cellLines.push(acc);
                acc = words[w];
              }
            }
            cellLines.push(acc);
          }

          wrappedCells.push(cellLines);
          maxLinesInRow = Math.max(maxLinesInRow, cellLines.length);
        }

        const rowHeight = maxLinesInRow * cellLineH + cellPad * 2;
        if (cursorY - rowHeight < marginBottom) {
          startNewPage();
        }

        for (let c = 0; c < colCount; c += 1) {
          const cellX = marginLeft + c * colWidth;
          const cellTopY = cursorY;

          currentPage.drawRectangle({
            x: cellX,
            y: cellTopY - rowHeight,
            width: colWidth,
            height: rowHeight,
            color: isHeaderRow ? rgb(0.95, 0.96, 0.98) : undefined,
            borderColor: rgb(0.78, 0.82, 0.88),
            borderWidth: 0.6,
          });

          const cLines = wrappedCells[c];
          for (let l = 0; l < cLines.length; l += 1) {
            if (!cLines[l]) continue;
            currentPage.drawText(cLines[l], {
              x: cellX + cellPad,
              y: cellTopY - cellPad - cellFs - l * cellLineH,
              size: cellFs,
              font: cellFont,
              color: rgb(0.1, 0.12, 0.16),
            });
          }
        }

        cursorY -= rowHeight;
      }

      cursorY -= 10;
    }

    if (onProgress && bIdx % 10 === 0) {
      onProgress(35 + Math.round(((bIdx + 1) / Math.max(1, blocks.length)) * 55));
    }
  }

  const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
  if (onProgress) onProgress(100);
  return pdfBytes;
}
