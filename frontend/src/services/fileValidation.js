import JSZip from 'jszip';

export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
export const MAX_BATCH_FILES = 20;

export function formatBytes(bytes, decimals = 2) {
  if (!Number.isFinite(bytes) || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(Math.abs(bytes)) / Math.log(k)), sizes.length - 1);
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

export function sanitizeBaseName(filename = 'document') {
  const withoutExt = filename.replace(/\.[^/.]+$/, '');
  const cleaned = withoutExt.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'document';
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}

async function readMagicBytes(file, length = 32) {
  const slice = file.slice(0, Math.min(file.size, length));
  const buffer = await slice.arrayBuffer();
  return new Uint8Array(buffer);
}

function hasPdfSignature(bytes) {
  // PDF header "%PDF-" can appear at offset 0 (or within first few bytes if BOM exists)
  const ascii = Array.from(bytes)
    .map((b) => String.fromCharCode(b))
    .join('');
  return ascii.includes('%PDF-');
}

function detectImageFormat(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return 'png';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }
  return null;
}

function hasZipSignature(bytes) {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07) &&
    (bytes[3] === 0x04 || bytes[3] === 0x06 || bytes[3] === 0x08)
  );
}

function hasOle2Signature(bytes) {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0 &&
    bytes[4] === 0xa1 &&
    bytes[5] === 0xb1 &&
    bytes[6] === 0x1a &&
    bytes[7] === 0xe1
  );
}

/**
 * Validates file size, extension, and actual binary magic bytes.
 * @param {File} file
 * @param {'pdf' | 'image' | 'word'} expectedType
 * @returns {Promise<{ valid: boolean, error?: string, detectedFormat?: string }>}
 */
export async function validateUploadedFile(file, expectedType = 'pdf') {
  if (!file) {
    return { valid: false, error: 'No file selected.' };
  }
  if (file.size === 0) {
    return { valid: false, error: `"${file.name}" is empty (0 bytes).` };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `"${file.name}" (${formatBytes(file.size)}) exceeds the 50 MB size limit.`,
    };
  }

  const lowerName = (file.name || '').toLowerCase();
  const headerBytes = await readMagicBytes(file, 32);

  if (expectedType === 'pdf') {
    const extOk = lowerName.endsWith('.pdf');
    const magicOk = hasPdfSignature(headerBytes);
    if (!extOk || !magicOk) {
      return {
        valid: false,
        error: `"${file.name}" is not a valid PDF file. Please upload a standard .pdf document.`,
      };
    }
    return { valid: true, detectedFormat: 'pdf' };
  }

  if (expectedType === 'image') {
    const extOk = /\.(jpe?g|png|webp)$/i.test(lowerName);
    const detectedFormat = detectImageFormat(headerBytes);
    if (!extOk || !detectedFormat) {
      return {
        valid: false,
        error: `"${file.name}" is not a valid JPG, PNG, or WebP image.`,
      };
    }
    return { valid: true, detectedFormat };
  }

  if (expectedType === 'word') {
    if (lowerName.endsWith('.docx')) {
      if (!hasZipSignature(headerBytes)) {
        return {
          valid: false,
          error: `"${file.name}" does not match a valid DOCX document signature.`,
        };
      }
      try {
        const zip = await JSZip.loadAsync(await file.arrayBuffer());
        if (!zip.file('word/document.xml')) {
          return {
            valid: false,
            error: `"${file.name}" is a ZIP archive, not a valid Microsoft Word (.docx) document.`,
          };
        }
      } catch {
        return {
          valid: false,
          error: `"${file.name}" appears to be corrupted and could not be opened as a DOCX document.`,
        };
      }
      return { valid: true, detectedFormat: 'docx' };
    }

    if (lowerName.endsWith('.doc')) {
      if (!hasOle2Signature(headerBytes)) {
        return {
          valid: false,
          error: `"${file.name}" does not match a valid Microsoft Word (.doc) binary signature.`,
        };
      }
      return { valid: true, detectedFormat: 'doc' };
    }

    return {
      valid: false,
      error: `"${file.name}" is not a supported Word document. Please upload a .docx or .doc file.`,
    };
  }

  return { valid: true };
}
