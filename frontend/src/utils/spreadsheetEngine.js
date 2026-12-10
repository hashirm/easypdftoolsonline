import JSZip from 'jszip';
import { escapeXml } from './docxEngine.js';

function colIndexToLetter(colIdx) {
  let n = colIdx + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function sanitizeSheetName(rawName = 'Sheet1', usedNames = new Set()) {
  let base = String(rawName || 'Sheet')
    .replace(/[\\/?*[\]:]/g, ' ')
    .trim()
    .slice(0, 28) || 'Sheet';

  let candidate = base;
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = `_${counter}`;
    candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    counter += 1;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Parses clean numeric/currency cells so Excel treats numbers natively for SUM/AVERAGE formulas,
 * while preserving leading-zero IDs (like "00142"), phone numbers, and dates as text strings.
 */
function parseNumericCellValue(rawText) {
  const trimmed = String(rawText ?? '').trim();
  if (!trimmed) return null;
  // Preserve leading-zero identifiers (e.g. "00421", ZIP codes)
  if (/^0\d+$/.test(trimmed)) return null;

  // Strip common currency symbols and thousands commas: "$1,240.50" or "(450.00)"
  const isParenNegative = /^\(\$?\s*[\d,]+(?:\.\d+)?\s*\)$/.test(trimmed);
  const cleaned = trimmed
    .replace(/^\(|\)$/g, '')
    .replace(/^[$€£¥₹]\s*/, '')
    .replace(/,/g, '')
    .trim();

  if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(cleaned)) {
    const num = Number(cleaned);
    if (Number.isFinite(num)) {
      return isParenNegative ? -Math.abs(num) : num;
    }
  }
  return null;
}

/**
 * Clusters positioned PDF.js text items from a page into a structured 2D table (rows x columns).
 */
export function extractGridFromPdfPageItems(items = []) {
  const tokens = [];

  for (const item of items) {
    if (!item || typeof item.str !== 'string') continue;
    const text = item.str.trim();
    if (!text) continue;
    const tr = item.transform || [11, 0, 0, 11, 0, 0];
    const fontSize = Math.max(6, Math.min(72, Math.hypot(tr[0], tr[1]) || Math.abs(tr[3]) || 11));
    const x = Number(tr[4]) || 0;
    const y = Number(tr[5]) || 0;
    const width = Math.max(fontSize * 0.5, Number(item.width) || text.length * fontSize * 0.5);

    tokens.push({
      text,
      x,
      xEnd: x + width,
      y,
      width,
      fontSize,
    });
  }

  if (tokens.length === 0) {
    return { rows: [], columnCount: 0, multiColumnRowCount: 0 };
  }

  // 1. Sort top-to-bottom (descending Y), then left-to-right (ascending X)
  tokens.sort((a, b) => {
    const tol = Math.max(2.8, Math.min(a.fontSize, b.fontSize) * 0.42);
    if (Math.abs(b.y - a.y) > tol) return b.y - a.y;
    return a.x - b.x;
  });

  // 2. Group tokens into horizontal rows
  const rawRows = [];
  for (const tok of tokens) {
    const lastRow = rawRows[rawRows.length - 1];
    const yTol = lastRow ? Math.max(2.8, lastRow.avgFontSize * 0.44) : 3.2;
    if (lastRow && Math.abs(lastRow.y - tok.y) <= yTol) {
      lastRow.tokens.push(tok);
      lastRow.y = (lastRow.y * (lastRow.tokens.length - 1) + tok.y) / lastRow.tokens.length;
      lastRow.avgFontSize = Math.max(lastRow.avgFontSize, tok.fontSize);
    } else {
      rawRows.push({
        y: tok.y,
        avgFontSize: tok.fontSize,
        tokens: [tok],
      });
    }
  }

  // 3. Within each row, merge adjacent words separated only by normal single-space gaps
  // while keeping distinct column cells separate when horizontal gap > threshold (or multi-space text)
  const cellRows = [];
  for (const row of rawRows) {
    row.tokens.sort((a, b) => a.x - b.x);
    const cells = [];

    for (const tok of row.tokens) {
      // Also split single text runs that contain 3+ consecutive spaces or tabs (common in PDF tables)
      const subParts = tok.text.split(/\t+|\s{3,}/).filter(Boolean);
      if (subParts.length > 1) {
        const stepW = tok.width / subParts.length;
        subParts.forEach((part, idx) => {
          cells.push({
            text: part.trim(),
            x: tok.x + idx * stepW,
            xEnd: tok.x + (idx + 0.9) * stepW,
            fontSize: tok.fontSize,
          });
        });
        continue;
      }

      const prev = cells[cells.length - 1];
      const colGapThreshold = Math.max(12, row.avgFontSize * 1.35);
      if (prev && tok.x - prev.xEnd <= colGapThreshold) {
        prev.text = `${prev.text} ${tok.text}`;
        prev.xEnd = Math.max(prev.xEnd, tok.xEnd);
      } else {
        cells.push({
          text: tok.text,
          x: tok.x,
          xEnd: tok.xEnd,
          fontSize: tok.fontSize,
        });
      }
    }

    if (cells.length > 0) {
      cellRows.push(cells);
    }
  }

  // 4. Collect column anchor X positions from rows with >= 2 cells
  const multiColRows = cellRows.filter((r) => r.length >= 2);
  if (multiColRows.length === 0) {
    // Single-column text fallback: output 1 column per row
    return {
      rows: cellRows.map((r) => [r.map((c) => c.text).join(' ')]),
      columnCount: 1,
      multiColumnRowCount: 0,
    };
  }

  const xAnchors = [];
  const anchorTolerance = 26;
  for (const r of multiColRows) {
    for (const cell of r) {
      const existing = xAnchors.find((a) => Math.abs(a.center - cell.x) <= anchorTolerance);
      if (existing) {
        existing.center = (existing.center * existing.count + cell.x) / (existing.count + 1);
        existing.count += 1;
      } else {
        xAnchors.push({ center: cell.x, count: 1 });
      }
    }
  }

  // Keep anchors that appear in multiple rows (or all if very small table), capped to 24 columns
  const minHits = multiColRows.length >= 4 ? 2 : 1;
  let filteredAnchors = xAnchors
    .filter((a) => a.count >= minHits)
    .sort((a, b) => a.center - b.center);

  if (filteredAnchors.length === 0) {
    filteredAnchors = xAnchors.sort((a, b) => a.center - b.center);
  }
  filteredAnchors = filteredAnchors.slice(0, 24);

  const colCount = Math.max(1, filteredAnchors.length);

  // 5. Assign each cell in every row to its nearest X column bucket
  const gridRows = cellRows.map((cells) => {
    if (cells.length === 1 && colCount > 1) {
      // Section title or single-cell line -> place in its matching column (usually col 0)
      const rowArr = new Array(colCount).fill('');
      let bestCol = 0;
      let bestDist = Infinity;
      filteredAnchors.forEach((a, idx) => {
        const d = Math.abs(cells[0].x - a.center);
        if (d < bestDist) {
          bestDist = d;
          bestCol = idx;
        }
      });
      rowArr[bestCol] = cells[0].text;
      return rowArr;
    }

    const rowArr = new Array(colCount).fill('');
    for (const cell of cells) {
      let bestCol = 0;
      let bestDist = Infinity;
      filteredAnchors.forEach((a, idx) => {
        const d = Math.abs(cell.x - a.center);
        if (d < bestDist) {
          bestDist = d;
          bestCol = idx;
        }
      });
      rowArr[bestCol] = rowArr[bestCol] ? `${rowArr[bestCol]} ${cell.text}` : cell.text;
    }
    return rowArr;
  });

  // Trim completely empty columns across the entire grid
  const activeColIndices = [];
  for (let c = 0; c < colCount; c += 1) {
    if (gridRows.some((r) => String(r[c] || '').trim() !== '')) {
      activeColIndices.push(c);
    }
  }

  const trimmedRows = gridRows
    .map((r) => activeColIndices.map((c) => r[c]))
    .filter((r) => r.some((cell) => String(cell || '').trim() !== ''));

  return {
    rows: trimmedRows,
    columnCount: activeColIndices.length,
    multiColumnRowCount: multiColRows.length,
  };
}

/**
 * Generates a genuine Office Open XML SpreadsheetML (.xlsx) binary Uint8Array from 1 or more sheets.
 * Each sheet: { name: string, rows: string[][] }
 */
export async function buildXlsxFromSheets(sheets = []) {
  if (!sheets || sheets.length === 0) {
    throw new Error('At least one worksheet is required to generate an Excel (.xlsx) file.');
  }

  const zip = new JSZip();
  const usedNames = new Set();
  const normalizedSheets = sheets.map((s, idx) => ({
    name: sanitizeSheetName(s.name || `Sheet ${idx + 1}`, usedNames),
    rows: Array.isArray(s.rows) && s.rows.length > 0 ? s.rows : [['']],
  }));

  const contentTypesOverrides = normalizedSheets
    .map(
      (_, idx) =>
        `  <Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${contentTypesOverrides}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );

  const workbookSheetEntries = normalizedSheets
    .map(
      (s, idx) =>
        `    <sheet name="${escapeXml(s.name)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`
    )
    .join('\n');

  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
${workbookSheetEntries}
  </sheets>
</workbook>`
  );

  const wbRelsEntries = normalizedSheets
    .map(
      (_, idx) =>
        `  <Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`
    )
    .join('\n');
  const stylesRelId = `rId${normalizedSheets.length + 1}`;

  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${wbRelsEntries}
  <Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  // Clean Excel styles: style 0 = default body cell, style 1 = bold shaded table header
  zip.file(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEEF2FF"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
  </cellXfs>
</styleSheet>`
  );

  normalizedSheets.forEach((sheet, sIdx) => {
    const maxCols = Math.max(1, ...sheet.rows.map((r) => r.length));
    const colWidths = new Array(maxCols).fill(12);

    const rowsXml = sheet.rows
      .map((row, rIdx) => {
        const isHeaderRow = rIdx === 0 && sheet.rows.length > 1;
        const styleAttr = isHeaderRow ? ' s="1"' : ' s="0"';

        const cellsXml = row
          .map((rawCell, cIdx) => {
            const valStr = String(rawCell ?? '').trim();
            if (!valStr) return '';
            colWidths[cIdx] = Math.min(48, Math.max(colWidths[cIdx], valStr.length + 4));

            const cellRef = `${colIndexToLetter(cIdx)}${rIdx + 1}`;
            const numericVal = !isHeaderRow ? parseNumericCellValue(valStr) : null;

            if (numericVal !== null) {
              return `<c r="${cellRef}" t="n"${styleAttr}><v>${numericVal}</v></c>`;
            }
            return `<c r="${cellRef}" t="inlineStr"${styleAttr}><is><t xml:space="preserve">${escapeXml(
              valStr
            )}</t></is></c>`;
          })
          .filter(Boolean)
          .join('');

        return `    <row r="${rIdx + 1}">${cellsXml}</row>`;
      })
      .join('\n');

    const colsXml = colWidths
      .map(
        (w, cIdx) =>
          `    <col min="${cIdx + 1}" max="${cIdx + 1}" width="${w}" customWidth="1"/>`
      )
      .join('\n');

    zip.file(
      `xl/worksheets/sheet${sIdx + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
${colsXml}
  </cols>
  <sheetData>
${rowsXml}
  </sheetData>
</worksheet>`
    );
  });

  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

/**
 * Generates an RFC 4180 UTF-8 CSV string (with BOM for clean Excel UTF-8 opening).
 */
export function buildCsvFromRows(rows = []) {
  const lines = rows.map((row) =>
    row
      .map((cell) => {
        const s = String(cell ?? '');
        if (/[",\r\n]/.test(s)) {
          return `"${s.replace(/"/g, '""')}"`;
        }
        return s;
      })
      .join(',')
  );
  return `\uFEFF${lines.join('\r\n')}`;
}
