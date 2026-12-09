/**
 * Parses a human page range specification such as "1-3, 5, 8-10".
 * Returns 1-based segments and flat page list.
 */
export function parsePageRanges(input, totalPages) {
  const raw = (input || '').trim();
  if (!raw) {
    throw new Error('Please enter at least one page number or range (for example: 1-3, 5).');
  }

  const tokens = raw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  if (tokens.length === 0) {
    throw new Error('Please enter valid page numbers.');
  }

  const segments = [];
  const flatPages = [];

  for (const token of tokens) {
    const singleMatch = /^(\d+)$/.exec(token);
    const rangeMatch = /^(\d+)\s*-\s*(\d+)$/.exec(token);

    if (singleMatch) {
      const pageNum = parseInt(singleMatch[1], 10);
      if (pageNum < 1 || pageNum > totalPages) {
        throw new Error(
          `Page ${pageNum} is out of bounds (document has ${totalPages} page${
            totalPages === 1 ? '' : 's'
          }).`
        );
      }
      segments.push({ label: `page-${pageNum}`, pages: [pageNum] });
      flatPages.push(pageNum);
    } else if (rangeMatch) {
      const start = parseInt(rangeMatch[1], 10);
      const end = parseInt(rangeMatch[2], 10);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
        throw new Error(`Range "${token}" exceeds the document range (1 to ${totalPages}).`);
      }
      if (start > end) {
        throw new Error(
          `Invalid range "${token}": start page cannot be greater than end page.`
        );
      }
      const pages = [];
      for (let p = start; p <= end; p += 1) {
        pages.push(p);
        flatPages.push(p);
      }
      segments.push({ label: `pages-${start}-${end}`, pages });
    } else {
      throw new Error(
        `Invalid range syntax "${token}". Use numbers and hyphens separated by commas (e.g., 1-3, 5).`
      );
    }
  }

  return {
    segments,
    flatPages,
    uniqueSortedPages: Array.from(new Set(flatPages)).sort((a, b) => a - b),
  };
}
