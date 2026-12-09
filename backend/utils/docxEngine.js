const zlib = require('zlib');
const JSZip = require('jszip');
const sharp = require('sharp');
const {
  PDFDocument,
  StandardFonts,
  rgb,
  PDFName,
  PDFDict,
  PDFArray,
  PDFRawStream,
} = require('pdf-lib');

function escapeXml(input = '') {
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

function unescapeXml(str = '') {
  return String(str)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, '&');
}

const WIN_ANSI_EXTRA_ALLOWED = new Set([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160,
  0x2039, 0x0152, 0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014,
  0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178,
]);

function sanitizeForWinAnsi(input = '') {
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
 * Decodes a PDF raw content or ToUnicode stream (handling /FlateDecode).
 */
function decodeRawPdfStream(context, streamObj) {
  if (!(streamObj instanceof PDFRawStream)) return Buffer.alloc(0);
  const raw = Buffer.from(streamObj.contents);
  const filter = context.lookup(streamObj.dict.get(PDFName.of('Filter')));
  const isFlate =
    filter === PDFName.of('FlateDecode') ||
    (filter instanceof PDFArray &&
      filter.size() === 1 &&
      context.lookup(filter.get(0)) === PDFName.of('FlateDecode'));

  if (isFlate) {
    try {
      return zlib.inflateSync(raw);
    } catch {
      try {
        return zlib.inflateRawSync(raw);
      } catch {
        return Buffer.alloc(0);
      }
    }
  }
  return raw;
}

/**
 * Parses a PDF /ToUnicode CMap stream into a code -> Unicode string lookup Map.
 */
function parseToUnicodeCMap(cmapText) {
  const map = new Map();
  let byteWidth = 1;

  const bfcharRegex = /beginbfchar([\s\S]*?)endbfchar/g;
  let m;
  while ((m = bfcharRegex.exec(cmapText)) !== null) {
    const pairRegex = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
    let pm;
    while ((pm = pairRegex.exec(m[1])) !== null) {
      if (pm[1].length >= 4) byteWidth = 2;
      const src = parseInt(pm[1], 16);
      const dstHex = pm[2];
      let unicode = '';
      for (let i = 0; i < dstHex.length; i += 4) {
        unicode += String.fromCharCode(parseInt(dstHex.slice(i, i + 4), 16));
      }
      map.set(src, unicode);
    }
  }

  const bfrangeRegex = /beginbfrange([\s\S]*?)endbfrange/g;
  while ((m = bfrangeRegex.exec(cmapText)) !== null) {
    const lineRegex = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(?:<([0-9a-fA-F]+)>|\[([^\]]+)\])/g;
    let lm;
    while ((lm = lineRegex.exec(m[1])) !== null) {
      if (lm[1].length >= 4) byteWidth = 2;
      const start = parseInt(lm[1], 16);
      const end = parseInt(lm[2], 16);
      if (lm[3]) {
        let baseCp = parseInt(lm[3], 16);
        for (let code = start; code <= end && code - start < 1024; code += 1) {
          map.set(code, String.fromCodePoint(baseCp + (code - start)));
        }
      } else if (lm[4]) {
        const targets = lm[4].match(/<([0-9a-fA-F]+)>/g) || [];
        for (let idx = 0; idx < targets.length && start + idx <= end; idx += 1) {
          const hex = targets[idx].slice(1, -1);
          map.set(start + idx, String.fromCodePoint(parseInt(hex, 16)));
        }
      }
    }
  }

  return { map, byteWidth };
}

function unescapePdfLiteralBytes(rawStr) {
  const bytes = [];
  for (let i = 0; i < rawStr.length; i += 1) {
    const ch = rawStr.charCodeAt(i);
    if (ch !== 0x5c) {
      bytes.push(ch & 0xff);
      continue;
    }
    i += 1;
    if (i >= rawStr.length) break;
    const esc = rawStr[i];
    if (esc === 'n') bytes.push(0x0a);
    else if (esc === 'r') bytes.push(0x0d);
    else if (esc === 't') bytes.push(0x09);
    else if (esc === 'b') bytes.push(0x08);
    else if (esc === 'f') bytes.push(0x0c);
    else if (esc === '(') bytes.push(0x28);
    else if (esc === ')') bytes.push(0x29);
    else if (esc === '\\') bytes.push(0x5c);
    else if (esc === '\r') {
      if (rawStr[i + 1] === '\n') i += 1;
    } else if (esc === '\n') {
      // Line continuation
    } else if (esc >= '0' && esc <= '7') {
      let oct = esc;
      if (rawStr[i + 1] >= '0' && rawStr[i + 1] <= '7') oct += rawStr[++i];
      if (rawStr[i + 1] >= '0' && rawStr[i + 1] <= '7') oct += rawStr[++i];
      bytes.push(parseInt(oct, 8) & 0xff);
    } else {
      bytes.push(esc.charCodeAt(0) & 0xff);
    }
  }
  return Buffer.from(bytes);
}

function decodePdfStringBytesWithFont(buf, fontInfo) {
  if (!fontInfo || !fontInfo.cmap || fontInfo.cmap.size === 0) {
    if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
      let s = '';
      for (let i = 2; i + 1 < buf.length; i += 2) {
        s += String.fromCharCode((buf[i] << 8) | buf[i + 1]);
      }
      return s;
    }
    return buf.toString('latin1');
  }

  let out = '';
  if (fontInfo.byteWidth === 2 && buf.length % 2 === 0) {
    for (let i = 0; i < buf.length; i += 2) {
      const code = (buf[i] << 8) | buf[i + 1];
      out += fontInfo.cmap.get(code) ?? String.fromCharCode(code);
    }
  } else {
    for (let i = 0; i < buf.length; i += 1) {
      const code = buf[i];
      out += fontInfo.cmap.get(code) ?? String.fromCharCode(code);
    }
  }
  return out;
}

/**
 * Pure Node.js PDF content-stream text & layout extractor using pdf-lib + zlib.
 * Extracts positioned text runs per page without requiring external binaries.
 */
async function extractStructuredPagesFromPdfBuffer(pdfBuffer) {
  const pdfDoc = await PDFDocument.load(pdfBuffer, {
    updateMetadata: false,
    throwOnInvalidObject: true,
  });
  const context = pdfDoc.context;
  const pages = pdfDoc.getPages();
  const extractedPages = [];

  for (let pIdx = 0; pIdx < pages.length; pIdx += 1) {
    const page = pages[pIdx];
    const { width: pageWidth, height: pageHeight } = page.getSize();

    // Parse font ToUnicode CMaps & bold/italic hints from page Resources
    const fontTable = new Map();
    const resources = context.lookup(page.node.get(PDFName.of('Resources')));
    const fontDict = resources instanceof PDFDict ? context.lookup(resources.get(PDFName.of('Font'))) : null;
    if (fontDict instanceof PDFDict) {
      for (const [fontKey, fontRef] of fontDict.entries()) {
        const fObj = context.lookup(fontRef);
        if (fObj instanceof PDFDict) {
          const baseFontObj = context.lookup(fObj.get(PDFName.of('BaseFont')));
          const baseFont = baseFontObj ? baseFontObj.toString().toLowerCase() : '';
          const bold = baseFont.includes('bold') || baseFont.includes('black');
          const italic = baseFont.includes('italic') || baseFont.includes('oblique');
          const mono = baseFont.includes('courier') || baseFont.includes('mono');

          let cmap = null;
          let byteWidth = 1;
          const toUniStream = context.lookup(fObj.get(PDFName.of('ToUnicode')));
          if (toUniStream instanceof PDFRawStream) {
            const cmapBuf = decodeRawPdfStream(context, toUniStream);
            const parsed = parseToUnicodeCMap(cmapBuf.toString('latin1'));
            cmap = parsed.map;
            byteWidth = parsed.byteWidth;
          }
          fontTable.set(fontKey.decodeText(), { bold, italic, mono, cmap, byteWidth });
        }
      }
    }

    // Collect content streams
    const contentsEntry = context.lookup(page.node.get(PDFName.of('Contents')));
    const streamBuffers = [];
    if (contentsEntry instanceof PDFRawStream) {
      streamBuffers.push(decodeRawPdfStream(context, contentsEntry));
    } else if (contentsEntry instanceof PDFArray) {
      for (let i = 0; i < contentsEntry.size(); i += 1) {
        const stm = context.lookup(contentsEntry.get(i));
        if (stm instanceof PDFRawStream) {
          streamBuffers.push(decodeRawPdfStream(context, stm));
        }
      }
    }

    const contentText = Buffer.concat(streamBuffers).toString('latin1');
    const items = [];

    let currentFont = { bold: false, italic: false, mono: false, cmap: null, byteWidth: 1 };
    let fontSize = 12;
    let lineX = 36;
    let lineY = pageHeight - 48;
    let curX = lineX;
    let curY = lineY;
    let leading = 14;
    let scaleY = 1;

    // Tokenize PDF content stream operators inside BT ... ET blocks
    const btRegex = /\bBT\b([\s\S]*?)\bET\b/g;
    let btMatch;
    while ((btMatch = btRegex.exec(contentText)) !== null) {
      const block = btMatch[1];
      lineX = 36;
      lineY = pageHeight - 48;
      curX = lineX;
      curY = lineY;

      const tokens = [];
      let pos = 0;
      while (pos < block.length) {
        const ch = block[pos];
        if (/\s/.test(ch)) {
          pos += 1;
        } else if (ch === '%') {
          while (pos < block.length && block[pos] !== '\n' && block[pos] !== '\r') pos += 1;
        } else if (ch === '(') {
          let depth = 1;
          let s = '';
          pos += 1;
          while (pos < block.length && depth > 0) {
            const c = block[pos];
            if (c === '\\') {
              s += c + (block[pos + 1] || '');
              pos += 2;
              continue;
            }
            if (c === '(') depth += 1;
            else if (c === ')') {
              depth -= 1;
              if (depth === 0) {
                pos += 1;
                break;
              }
            }
            s += c;
            pos += 1;
          }
          tokens.push({ type: 'lit', val: s });
        } else if (ch === '<' && block[pos + 1] !== '<') {
          const endIdx = block.indexOf('>', pos + 1);
          const hex = endIdx !== -1 ? block.slice(pos + 1, endIdx).replace(/\s+/g, '') : '';
          tokens.push({ type: 'hex', val: hex });
          pos = endIdx !== -1 ? endIdx + 1 : block.length;
        } else if (ch === '[') {
          const arr = [];
          pos += 1;
          while (pos < block.length && block[pos] !== ']') {
            const c = block[pos];
            if (/\s/.test(c)) {
              pos += 1;
            } else if (c === '(') {
              let depth = 1;
              let s = '';
              pos += 1;
              while (pos < block.length && depth > 0) {
                const cc = block[pos];
                if (cc === '\\') {
                  s += cc + (block[pos + 1] || '');
                  pos += 2;
                  continue;
                }
                if (cc === '(') depth += 1;
                else if (cc === ')') {
                  depth -= 1;
                  if (depth === 0) {
                    pos += 1;
                    break;
                  }
                }
                s += cc;
                pos += 1;
              }
              arr.push({ type: 'lit', val: s });
            } else if (c === '<') {
              const eIdx = block.indexOf('>', pos + 1);
              const hex = eIdx !== -1 ? block.slice(pos + 1, eIdx).replace(/\s+/g, '') : '';
              arr.push({ type: 'hex', val: hex });
              pos = eIdx !== -1 ? eIdx + 1 : block.length;
            } else {
              let numStr = '';
              while (pos < block.length && !/[\s()<>[\]/]/.test(block[pos])) {
                numStr += block[pos++];
              }
              if (numStr) arr.push({ type: 'num', val: Number(numStr) });
            }
          }
          if (block[pos] === ']') pos += 1;
          tokens.push({ type: 'arr', val: arr });
        } else if (ch === '/') {
          let name = '';
          pos += 1;
          while (pos < block.length && !/[\s()<>[\]/%]/.test(block[pos])) {
            name += block[pos++];
          }
          tokens.push({ type: 'name', val: name });
        } else {
          let word = '';
          while (pos < block.length && !/[\s()<>[\]/%]/.test(block[pos])) {
            word += block[pos++];
          }
          const asNum = Number(word);
          if (word !== '' && !Number.isNaN(asNum)) {
            tokens.push({ type: 'num', val: asNum });
          } else if (word) {
            tokens.push({ type: 'op', val: word });
          }
        }
      }

      const args = [];
      const pushTextBytes = (buf) => {
        const decoded = decodePdfStringBytesWithFont(buf, currentFont);
        const effFs = Math.max(6, Math.min(96, Math.abs(fontSize * scaleY) || 12));
        if (decoded) {
          const estWidth = decoded.length * effFs * 0.52;
          items.push({
            text: decoded,
            x: curX,
            y: curY,
            width: estWidth,
            fontSize: effFs,
            bold: currentFont.bold,
            italic: currentFont.italic,
            mono: currentFont.mono,
          });
          curX += estWidth;
        }
      };

      for (const tok of tokens) {
        if (tok.type !== 'op') {
          args.push(tok);
          continue;
        }
        const op = tok.val;
        if (op === 'Tf' && args.length >= 2) {
          const sizeArg = args[args.length - 1];
          const fontArg = args[args.length - 2];
          if (sizeArg.type === 'num') fontSize = Math.abs(sizeArg.val) || 12;
          if (fontArg.type === 'name' && fontTable.has(fontArg.val)) {
            currentFont = fontTable.get(fontArg.val);
          }
        } else if (op === 'TL' && args.length >= 1) {
          leading = Number(args[args.length - 1].val) || fontSize * 1.2;
        } else if ((op === 'Td' || op === 'TD') && args.length >= 2) {
          const ty = Number(args[args.length - 1].val) || 0;
          const tx = Number(args[args.length - 2].val) || 0;
          if (op === 'TD') leading = -ty;
          lineX += tx;
          lineY += ty * scaleY;
          curX = lineX;
          curY = lineY;
        } else if (op === 'Tm' && args.length >= 6) {
          const base = args.length - 6;
          const a = Number(args[base].val) || 1;
          const b = Number(args[base + 1].val) || 0;
          const d = Number(args[base + 3].val) || 1;
          scaleY = Math.hypot(a, b) || Math.abs(d) || 1;
          lineX = Number(args[base + 4].val) || 0;
          lineY = Number(args[base + 5].val) || 0;
          curX = lineX;
          curY = lineY;
        } else if (op === 'T*') {
          lineY -= leading * scaleY;
          curX = lineX;
          curY = lineY;
        } else if (op === 'Tj' && args.length >= 1) {
          const strArg = args[args.length - 1];
          if (strArg.type === 'lit') pushTextBytes(unescapePdfLiteralBytes(strArg.val));
          else if (strArg.type === 'hex') {
            const padded = strArg.val.length % 2 === 1 ? `${strArg.val}0` : strArg.val;
            pushTextBytes(Buffer.from(padded, 'hex'));
          }
        } else if ((op === "'" || op === '"') && args.length >= 1) {
          lineY -= leading * scaleY;
          curX = lineX;
          curY = lineY;
          const strArg = args[args.length - 1];
          if (strArg.type === 'lit') pushTextBytes(unescapePdfLiteralBytes(strArg.val));
          else if (strArg.type === 'hex') {
            const padded = strArg.val.length % 2 === 1 ? `${strArg.val}0` : strArg.val;
            pushTextBytes(Buffer.from(padded, 'hex'));
          }
        } else if (op === 'TJ' && args.length >= 1) {
          const arrArg = args[args.length - 1];
          if (arrArg.type === 'arr') {
            const effFs = Math.max(6, Math.min(96, Math.abs(fontSize * scaleY) || 12));
            for (const el of arrArg.val) {
              if (el.type === 'lit') pushTextBytes(unescapePdfLiteralBytes(el.val));
              else if (el.type === 'hex') {
                const padded = el.val.length % 2 === 1 ? `${el.val}0` : el.val;
                pushTextBytes(Buffer.from(padded, 'hex'));
              } else if (el.type === 'num') {
                // In PDF TJ arrays, negative numbers shift right by (-num / 1000) * fontSize
                curX -= (el.val / 1000) * effFs;
              }
            }
          }
        }
        args.length = 0;
      }
    }

    // Group items into lines & paragraphs
    items.sort((a, b) => {
      const tol = Math.max(2.5, Math.min(a.fontSize, b.fontSize) * 0.35);
      if (Math.abs(b.y - a.y) > tol) return b.y - a.y;
      return a.x - b.x;
    });

    const lines = [];
    for (const it of items) {
      const last = lines[lines.length - 1];
      const tol = last ? Math.max(2.5, last.fontSize * 0.38) : 3;
      if (last && Math.abs(last.y - it.y) <= tol) {
        last.runs.push(it);
        last.fontSize = Math.max(last.fontSize, it.fontSize);
      } else {
        lines.push({ y: it.y, fontSize: it.fontSize, runs: [it] });
      }
    }

    const paragraphs = [];
    for (const line of lines) {
      line.runs.sort((a, b) => a.x - b.x);
      let txt = '';
      const mergedRuns = [];
      for (let i = 0; i < line.runs.length; i += 1) {
        const curr = line.runs[i];
        let prefix = '';
        if (i > 0) {
          const prev = line.runs[i - 1];
          const gap = curr.x - (prev.x + prev.width);
          if (!prev.text.endsWith(' ') && !curr.text.startsWith(' ') && gap > line.fontSize * 0.14) {
            prefix = ' ';
          }
        }
        txt += prefix + curr.text;
        mergedRuns.push({
          text: prefix + curr.text,
          fontSize: curr.fontSize,
          bold: curr.bold,
          italic: curr.italic,
          mono: curr.mono,
        });
      }
      if (txt.trim()) {
        paragraphs.push({
          text: txt.trim(),
          runs: mergedRuns,
          fontSize: line.fontSize,
          isHeading: line.fontSize >= 15.5,
          headingLevel: line.fontSize >= 19 ? 1 : 2,
          align: 'left',
        });
      }
    }

    extractedPages.push({
      pageNumber: pIdx + 1,
      widthPt: pageWidth,
      heightPt: pageHeight,
      paragraphs,
      plainText: paragraphs.map((p) => p.text).join('\n'),
    });
  }

  return extractedPages;
}

async function buildDocxBufferFromPages(
  pages = [],
  { title = 'Converted PDF Document', pageBreakBetweenPages = true } = {}
) {
  const zip = new JSZip();
  const nowIso = new Date().toISOString();
  const firstPage = pages[0] || { widthPt: 595.28, heightPt: 841.89 };
  const widthTwips = Math.round((firstPage.widthPt || 595.28) * 20);
  const heightTwips = Math.round((firstPage.heightPt || 841.89) * 20);
  const orient = widthTwips > heightTwips ? 'landscape' : 'portrait';

  const bodyParts = [];
  for (let i = 0; i < pages.length; i += 1) {
    if (i > 0 && pageBreakBetweenPages) {
      bodyParts.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    }
    const paras = pages[i].paragraphs || [];
    if (paras.length === 0) {
      bodyParts.push('<w:p><w:r><w:t></w:t></w:r></w:p>');
    } else {
      for (const para of paras) {
        const pPr = [];
        if (para.isHeading) pPr.push(`<w:pStyle w:val="Heading${para.headingLevel || 2}"/>`);
        pPr.push('<w:spacing w:after="120" w:line="260" w:lineRule="auto"/>');
        const runs = (para.runs && para.runs.length > 0 ? para.runs : [{ text: para.text, fontSize: para.fontSize || 11 }])
          .filter((r) => r.text)
          .map((r) => {
            const halfPts = Math.max(14, Math.min(144, Math.round((r.fontSize || 11) * 2)));
            const rPr = [];
            if (r.mono) rPr.push('<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>');
            if (r.bold || para.isHeading) rPr.push('<w:b/>');
            if (r.italic) rPr.push('<w:i/>');
            rPr.push(`<w:sz w:val="${halfPts}"/><w:szCs w:val="${halfPts}"/>`);
            return `<w:r><w:rPr>${rPr.join('')}</w:rPr><w:t xml:space="preserve">${escapeXml(r.text)}</w:t></w:r>`;
          })
          .join('');
        bodyParts.push(`<w:p><w:pPr>${pPr.join('')}</w:pPr>${runs}</w:p>`);
      }
    }
  }

  bodyParts.push(`
    <w:sectPr>
      <w:pgSz w:w="${widthTwips}" w:h="${heightTwips}" w:orient="${orient}"/>
      <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  `);

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/package/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`
  );

  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>
</w:styles>`
  );

  zip.file(
    'docProps/core.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:dcterms="http://purl.org/dc/terms/"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${escapeXml(title)}</dc:title>
  <dc:creator>Easy PDF Tools Online</dc:creator>
  <dcterms:created xsi:type="dcterms:W3CDTF">${nowIso}</dcterms:created>
</cp:coreProperties>`
  );

  zip.file(
    'docProps/app.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">
  <Application>Easy PDF Tools Online</Application>
</Properties>`
  );

  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
${bodyParts.join('\n')}
  </w:body>
</w:document>`
  );

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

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
  const align =
    alignRaw === 'center' ? 'center' : alignRaw === 'right' || alignRaw === 'end' ? 'right' : 'left';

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
  if (isList && indentPt < 18) indentPt = 18;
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

    const bold = defaultBold || /<w:b\b(?![^>]*w:val=["'](?:false|0)["'])/.test(rPr);
    const italic = /<w:i\b(?![^>]*w:val=["'](?:false|0)["'])/.test(rPr);
    const underline = /<w:u\b(?![^>]*w:val=["']none["'])/.test(rPr);

    const szMatch = /<w:sz\b[^>]*w:val=["'](\d+)["']/.exec(rPr);
    const fontSize = szMatch ? Math.max(7, Math.min(64, Number(szMatch[1]) / 2)) : defaultFontSize;

    const colorMatch = /<w:color\b[^>]*w:val=["']([^"']+)["']/.exec(rPr);
    const color = parseHexColorRgb(colorMatch ? colorMatch[1] : null);

    const blipRegex = /<a:blip\b[^>]*r:embed=["']([^"']+)["']/g;
    let bMatch;
    while ((bMatch = blipRegex.exec(rBody)) !== null) {
      const target = relMap.get(bMatch[1]);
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

    const tokenRegex =
      /<w:t\b[^>]*>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/>|<w:br\b(?![^>]*w:type=["']page["'])[^>]*\/>/g;
    let tMatch;
    let runText = '';
    while ((tMatch = tokenRegex.exec(rBody)) !== null) {
      const tok = tMatch[0];
      if (tok.startsWith('<w:tab')) runText += '    ';
      else if (tok.startsWith('<w:br')) runText += '\n';
      else runText += unescapeXml(tMatch[1] || '');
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

async function convertDocxBufferToPdfBuffer(docxBuffer) {
  let zip;
  try {
    zip = await JSZip.loadAsync(docxBuffer);
  } catch {
    const e = new Error('Uploaded file is not a valid DOCX archive or is corrupted.');
    e.statusCode = 422;
    throw e;
  }

  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    const e = new Error('Invalid DOCX file: missing word/document.xml.');
    e.statusCode = 422;
    throw e;
  }

  const documentXml = await docXmlFile.async('string');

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
      if (rows.length > 0) blocks.push({ type: 'table', rows });
    } else {
      blocks.push(extractParagraphModelFromXml(chunk, relMap));
    }
  }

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

  for (const block of blocks) {
    if (block.type === 'paragraph') {
      if (block.pageBreakBefore && cursorY < pageHeight - marginTop - 5) startNewPage();
      cursorY -= block.spaceBefore || 0;

      for (const imgSpec of block.images || []) {
        const mediaEntry = zip.file(imgSpec.target);
        if (mediaEntry) {
          try {
            let embedded = embeddedMediaCache.get(imgSpec.target);
            if (!embedded) {
              const imgBuf = await mediaEntry.async('nodebuffer');
              const pngBuf = await sharp(imgBuf).png().toBuffer();
              embedded = await pdfDoc.embedPng(pngBuf);
              embeddedMediaCache.set(imgSpec.target, embedded);
            }
            let drawW = imgSpec.widthPt > 10 ? imgSpec.widthPt : embedded.width;
            let drawH = imgSpec.heightPt > 10 ? imgSpec.heightPt : embedded.height;
            const scale = Math.min(
              1,
              maxContentWidth / Math.max(1, drawW),
              (pageHeight - marginTop - marginBottom - 20) / Math.max(1, drawH)
            );
            drawW *= scale;
            drawH *= scale;
            if (cursorY - drawH < marginBottom) startNewPage();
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
          } catch {
            // Skip unsupported media cleanly
          }
        }
      }

      if (block.runs.length === 0 && (block.images?.length || 0) === 0) {
        cursorY -= 12;
        if (cursorY < marginBottom) startNewPage();
      } else if (block.runs.length > 0) {
        const availWidth = Math.max(60, maxContentWidth - block.indentPt);
        const tokens = [];
        for (const run of block.runs) {
          for (const part of run.text.split(/(\n|\s+)/)) {
            if (part) tokens.push({ ...run, text: part });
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
          const tokW = font.widthOfTextAtSize(tok.text, tok.fontSize);

          if (currentLine.length === 0 && /^\s+$/.test(tok.text)) continue;

          if (currentWidth + tokW > availWidth && currentLine.length > 0) {
            wrappedLines.push({ tokens: currentLine, width: currentWidth });
            currentLine = /^\s+$/.test(tok.text) ? [] : [tok];
            currentWidth = /^\s+$/.test(tok.text) ? 0 : tokW;
          } else {
            currentLine.push(tok);
            currentWidth += tokW;
          }
        }
        if (currentLine.length > 0) {
          wrappedLines.push({ tokens: currentLine, width: currentWidth });
        }

        for (const wLine of wrappedLines) {
          const lineMaxFs = wLine.tokens.reduce((m, t) => Math.max(m, t.fontSize || 11), 11);
          const lineHeight = lineMaxFs * 1.32;
          if (cursorY - lineHeight < marginBottom) startNewPage();
          cursorY -= lineMaxFs;

          let drawX = marginLeft + block.indentPt;
          if (block.align === 'center') drawX = marginLeft + (maxContentWidth - wLine.width) / 2;
          else if (block.align === 'right') drawX = pageWidth - marginRight - wLine.width;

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
      if (block.hasInlinePageBreak) startNewPage();
    } else if (block.type === 'table') {
      const colCount = Math.max(1, ...block.rows.map((r) => r.length));
      const colWidth = maxContentWidth / colCount;
      const cellPad = 5;
      const cellFs = 9.5;
      const cellLineH = 12.5;
      cursorY -= 6;

      for (let rIdx = 0; rIdx < block.rows.length; rIdx += 1) {
        const row = block.rows[rIdx];
        const isHeader = rIdx === 0 && block.rows.length > 1;
        const cellFont = isHeader ? fonts.bold : fonts.regular;
        const wrappedCells = [];
        let maxLines = 1;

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
              const cand = `${acc} ${words[w]}`;
              if (cellFont.widthOfTextAtSize(cand, cellFs) <= cellAvailW) acc = cand;
              else {
                cellLines.push(acc);
                acc = words[w];
              }
            }
            cellLines.push(acc);
          }
          wrappedCells.push(cellLines);
          maxLines = Math.max(maxLines, cellLines.length);
        }

        const rowH = maxLines * cellLineH + cellPad * 2;
        if (cursorY - rowH < marginBottom) startNewPage();

        for (let c = 0; c < colCount; c += 1) {
          const cellX = marginLeft + c * colWidth;
          currentPage.drawRectangle({
            x: cellX,
            y: cursorY - rowH,
            width: colWidth,
            height: rowH,
            color: isHeader ? rgb(0.95, 0.96, 0.98) : undefined,
            borderColor: rgb(0.78, 0.82, 0.88),
            borderWidth: 0.6,
          });
          const cLines = wrappedCells[c];
          for (let l = 0; l < cLines.length; l += 1) {
            if (!cLines[l]) continue;
            currentPage.drawText(cLines[l], {
              x: cellX + cellPad,
              y: cursorY - cellPad - cellFs - l * cellLineH,
              size: cellFs,
              font: cellFont,
              color: rgb(0.1, 0.12, 0.16),
            });
          }
        }
        cursorY -= rowH;
      }
      cursorY -= 10;
    }
  }

  return Buffer.from(await pdfDoc.save({ useObjectStreams: true }));
}

module.exports = {
  escapeXml,
  sanitizeForWinAnsi,
  extractStructuredPagesFromPdfBuffer,
  buildDocxBufferFromPages,
  convertDocxBufferToPdfBuffer,
};
