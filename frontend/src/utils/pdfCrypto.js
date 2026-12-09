import {
  PDFDocument,
  PDFParser,
  PDFWriter,
  PDFName,
  PDFNumber,
  PDFHexString,
  PDFString,
  PDFDict,
  PDFArray,
  PDFRawStream,
  PDFRef,
  PDFBool,
  PDFInvalidObject,
  PDFObjectStreamParser,
} from 'pdf-lib';

const PDF_PASSWORD_PADDING = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
  0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);

const AES_SALT_SUFFIX = new Uint8Array([0x73, 0x41, 0x6c, 0x54]); // "sAlT"

function concatBytes(...arrays) {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const arr of arrays) {
    out.set(arr, offset);
    offset += arr.length;
  }
  return out;
}

export function bytesToHex(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function randomBytes(length) {
  const buf = new Uint8Array(length);
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < length; i += 1) {
      buf[i] = Math.floor(Math.random() * 256);
    }
  }
  return buf;
}

function constantTimeEquals(a, b, len = a.length) {
  if (a.length < len || b.length < len) return false;
  let diff = 0;
  for (let i = 0; i < len; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Pure JS RFC 1321 MD5 implementation returning 16-byte Uint8Array.
 * Required by ISO 32000-1 PDF Standard Security Handler (Revisions 2-4).
 */
const MD5_K = new Uint32Array(64);
for (let i = 0; i < 64; i += 1) {
  MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
}
const MD5_S = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

export function md5(input) {
  const msg = input instanceof Uint8Array ? input : new Uint8Array(input);
  const origLen = msg.length;
  const bitLenLo = (origLen << 3) >>> 0;
  const bitLenHi = (origLen >>> 29) >>> 0;

  const padLen = ((56 - ((origLen + 1) % 64)) + 64) % 64;
  const totalLen = origLen + 1 + padLen + 8;
  const buf = new Uint8Array(totalLen);
  buf.set(msg, 0);
  buf[origLen] = 0x80;

  const view = new DataView(buf.buffer);
  view.setUint32(totalLen - 8, bitLenLo, true);
  view.setUint32(totalLen - 4, bitLenHi, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  const M = new Uint32Array(16);

  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let j = 0; j < 16; j += 1) {
      M[j] = view.getUint32(offset + j * 4, true);
    }

    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i += 1) {
      let F;
      let g;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }

      const temp = D;
      D = C;
      C = B;
      const sum = (A + F + MD5_K[i] + M[g]) >>> 0;
      const s = MD5_S[i];
      const rotated = ((sum << s) | (sum >>> (32 - s))) >>> 0;
      B = (B + rotated) >>> 0;
      A = temp;
    }

    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const out = new Uint8Array(16);
  const outView = new DataView(out.buffer);
  outView.setUint32(0, a0, true);
  outView.setUint32(4, b0, true);
  outView.setUint32(8, c0, true);
  outView.setUint32(12, d0, true);
  return out;
}

/**
 * RC4 symmetric stream cipher used in PDF key derivation & Revision 2/3/4 RC4 streams.
 */
export function rc4(key, data) {
  const S = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) S[i] = i;

  let j = 0;
  const keyLen = key.length;
  for (let i = 0; i < 256; i += 1) {
    j = (j + S[i] + key[i % keyLen]) & 0xff;
    const tmp = S[i];
    S[i] = S[j];
    S[j] = tmp;
  }

  const out = new Uint8Array(data.length);
  let x = 0;
  let y = 0;
  for (let k = 0; k < data.length; k += 1) {
    x = (x + 1) & 0xff;
    y = (y + S[x]) & 0xff;
    const tmp = S[x];
    S[x] = S[y];
    S[y] = tmp;
    out[k] = data[k] ^ S[(S[x] + S[y]) & 0xff];
  }
  return out;
}

async function aesCbcEncrypt(keyBytes, ivBytes, plaintextBytes) {
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-CBC' },
    false,
    ['encrypt']
  );
  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-CBC', iv: ivBytes },
    cryptoKey,
    plaintextBytes
  );
  return new Uint8Array(encrypted);
}

async function aesCbcDecrypt(keyBytes, ivBytes, ciphertextBytes) {
  if (ciphertextBytes.length === 0) return new Uint8Array(0);
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-CBC' },
    false,
    ['decrypt']
  );
  const decrypted = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-CBC', iv: ivBytes },
    cryptoKey,
    ciphertextBytes
  );
  return new Uint8Array(decrypted);
}

/**
 * Raw AES-CBC decryption without PKCS#7 unpadding (needed for V=5 /UE and /OE key unwrapping).
 * Uses WebCrypto by appending a synthetic encrypted padding block.
 */
async function aesCbcDecryptNoPadding(keyBytes, ivBytes, ciphertextBytes) {
  if (ciphertextBytes.length === 0 || ciphertextBytes.length % 16 !== 0) {
    throw new Error('Invalid AES block size for unpadded key unwrap.');
  }
  const cryptoKey = await globalThis.crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-CBC' },
    false,
    ['encrypt', 'decrypt']
  );
  // Encrypt an empty buffer using the last ciphertext block as IV -> produces 1 valid PKCS#7 block (16 x 0x10)
  const lastBlock = ciphertextBytes.subarray(ciphertextBytes.length - 16);
  const padBlock = new Uint8Array(
    await globalThis.crypto.subtle.encrypt({ name: 'AES-CBC', iv: lastBlock }, cryptoKey, new Uint8Array(0))
  );
  const combined = concatBytes(ciphertextBytes, padBlock.subarray(0, 16));
  const decrypted = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-CBC', iv: ivBytes },
    cryptoKey,
    combined
  );
  return new Uint8Array(decrypted);
}

async function shaHash(algo, bytes) {
  const digest = await globalThis.crypto.subtle.digest(algo, bytes);
  return new Uint8Array(digest);
}

function passwordToLatin1Bytes(password = '') {
  const str = String(password || '');
  const out = new Uint8Array(Math.min(32, str.length));
  for (let i = 0; i < out.length; i += 1) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function padPassword(password = '') {
  const raw = password instanceof Uint8Array ? password.subarray(0, 32) : passwordToLatin1Bytes(password);
  const out = new Uint8Array(32);
  out.set(raw, 0);
  if (raw.length < 32) {
    out.set(PDF_PASSWORD_PADDING.subarray(0, 32 - raw.length), raw.length);
  }
  return out;
}

function int32ToLeBytes(val) {
  const v = val | 0;
  return new Uint8Array([v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff]);
}

export function buildPermissionsMask({
  allowPrinting = true,
  allowModifying = false,
  allowCopying = false,
  allowAnnotating = false,
} = {}) {
  // ISO 32000-1 Table 22: reserved upper bits 13-32 and bits 7-8 must be 1 (0xFFFFF0C0 = -3904)
  let p = -3904;
  if (allowPrinting) {
    p |= (1 << 2) | (1 << 11); // low + high-res print
  }
  if (allowModifying) {
    p |= (1 << 3) | (1 << 10); // modify + assemble
  }
  if (allowCopying) {
    p |= (1 << 4) | (1 << 9); // copy + accessibility extract
  }
  if (allowAnnotating) {
    p |= (1 << 5) | (1 << 8); // annotations + form fill
  }
  return p | 0;
}

/**
 * ISO 32000-1 Algorithm 3: Compute /O value (32 bytes) for Revision 2, 3, or 4.
 */
function computeOwnerHashR2To4(userPassword, ownerPassword, revision = 4, keyLenBytes = 16) {
  const effectiveOwner = ownerPassword ? ownerPassword : userPassword;
  let digest = md5(padPassword(effectiveOwner));
  if (revision >= 3) {
    for (let i = 0; i < 50; i += 1) {
      digest = md5(digest);
    }
  }
  const rc4Key = digest.subarray(0, keyLenBytes);
  let encrypted = rc4(rc4Key, padPassword(userPassword));
  if (revision >= 3) {
    const iterKey = new Uint8Array(keyLenBytes);
    for (let i = 1; i <= 19; i += 1) {
      for (let j = 0; j < keyLenBytes; j += 1) {
        iterKey[j] = rc4Key[j] ^ i;
      }
      encrypted = rc4(iterKey, encrypted);
    }
  }
  return encrypted;
}

/**
 * ISO 32000-1 Algorithm 2: Compute File Encryption Key for Revision 2, 3, or 4.
 */
function computeEncryptionKeyR2To4({
  paddedUserPassword,
  ownerHash,
  permissions,
  fileId0,
  revision = 4,
  keyLenBytes = 16,
  encryptMetadata = true,
}) {
  const parts = [
    paddedUserPassword,
    ownerHash,
    int32ToLeBytes(permissions),
    fileId0,
  ];
  if (revision >= 4 && !encryptMetadata) {
    parts.push(new Uint8Array([0xff, 0xff, 0xff, 0xff]));
  }
  let digest = md5(concatBytes(...parts));
  if (revision >= 3) {
    for (let i = 0; i < 50; i += 1) {
      digest = md5(digest.subarray(0, keyLenBytes));
    }
  }
  return digest.subarray(0, keyLenBytes);
}

/**
 * ISO 32000-1 Algorithm 4 & 5: Compute /U value (32 bytes) for Revision 2, 3, or 4.
 */
function computeUserHashR2To4(encryptionKey, fileId0, revision = 4) {
  if (revision === 2) {
    return rc4(encryptionKey, PDF_PASSWORD_PADDING);
  }
  const digest = md5(concatBytes(PDF_PASSWORD_PADDING, fileId0));
  let acc = rc4(encryptionKey, digest);
  const iterKey = new Uint8Array(encryptionKey.length);
  for (let i = 1; i <= 19; i += 1) {
    for (let j = 0; j < encryptionKey.length; j += 1) {
      iterKey[j] = encryptionKey[j] ^ i;
    }
    acc = rc4(iterKey, acc);
  }
  return concatBytes(acc, new Uint8Array(16));
}

function deriveObjectKey(fileEncryptionKey, objNum, genNum, useAes) {
  const header = new Uint8Array([
    objNum & 0xff,
    (objNum >>> 8) & 0xff,
    (objNum >>> 16) & 0xff,
    genNum & 0xff,
    (genNum >>> 8) & 0xff,
  ]);
  const material = useAes
    ? concatBytes(fileEncryptionKey, header, AES_SALT_SUFFIX)
    : concatBytes(fileEncryptionKey, header);
  const digest = md5(material);
  const keyLen = Math.min(fileEncryptionKey.length + 5, 16);
  return digest.subarray(0, keyLen);
}

async function encryptBytesForObject(dataBytes, fileEncryptionKey, objNum, genNum, method) {
  if (method === 'AESV2') {
    const objKey = deriveObjectKey(fileEncryptionKey, objNum, genNum, true);
    const iv = randomBytes(16);
    const cipher = await aesCbcEncrypt(objKey, iv, dataBytes);
    return concatBytes(iv, cipher);
  }
  const objKey = deriveObjectKey(fileEncryptionKey, objNum, genNum, false);
  return rc4(objKey, dataBytes);
}

async function decryptBytesForObject(dataBytes, fileEncryptionKey, objNum, genNum, method) {
  if (dataBytes.length === 0) return new Uint8Array(0);
  if (method === 'AESV3') {
    if (dataBytes.length < 16) return new Uint8Array(0);
    const iv = dataBytes.subarray(0, 16);
    const cipher = dataBytes.subarray(16);
    if (cipher.length === 0) return new Uint8Array(0);
    return aesCbcDecrypt(fileEncryptionKey, iv, cipher);
  }
  if (method === 'AESV2') {
    if (dataBytes.length < 16) return new Uint8Array(0);
    const objKey = deriveObjectKey(fileEncryptionKey, objNum, genNum, true);
    const iv = dataBytes.subarray(0, 16);
    const cipher = dataBytes.subarray(16);
    if (cipher.length === 0) return new Uint8Array(0);
    return aesCbcDecrypt(objKey, iv, cipher);
  }
  const objKey = deriveObjectKey(fileEncryptionKey, objNum, genNum, false);
  return rc4(objKey, dataBytes);
}

function isSignatureDict(obj) {
  if (!(obj instanceof PDFDict)) return false;
  const typeVal = obj.get(PDFName.of('Type'));
  const ftVal = obj.get(PDFName.of('FT'));
  return typeVal === PDFName.of('Sig') || typeVal === PDFName.of('DocTimeStamp') || ftVal === PDFName.of('Sig');
}

async function transformObjectStrings(obj, transformFn) {
  if (obj instanceof PDFString || obj instanceof PDFHexString) {
    const outBytes = await transformFn(obj.asBytes());
    return PDFHexString.of(bytesToHex(outBytes));
  }

  if (obj instanceof PDFArray) {
    const len = obj.size();
    for (let i = 0; i < len; i += 1) {
      const item = obj.get(i);
      if (item instanceof PDFString || item instanceof PDFHexString) {
        const outBytes = await transformFn(item.asBytes());
        obj.set(i, PDFHexString.of(bytesToHex(outBytes)));
      } else if (item instanceof PDFDict || item instanceof PDFArray) {
        await transformObjectStrings(item, transformFn);
      }
    }
    return obj;
  }

  if (obj instanceof PDFDict) {
    const sig = isSignatureDict(obj);
    const entries = obj.entries();
    for (const [keyName, val] of entries) {
      if (sig && keyName === PDFName.of('Contents')) {
        continue;
      }
      if (val instanceof PDFString || val instanceof PDFHexString) {
        const outBytes = await transformFn(val.asBytes());
        obj.set(keyName, PDFHexString.of(bytesToHex(outBytes)));
      } else if (val instanceof PDFDict || val instanceof PDFArray) {
        await transformObjectStrings(val, transformFn);
      }
    }
    return obj;
  }

  return obj;
}

/**
 * ISO 32000-2 Algorithm 2.B hash for Revision 6 (AES-256) password verification.
 */
async function computeRevision6Hash(passwordBytes, salt, userKeyBytes = new Uint8Array(0)) {
  let K = await shaHash('SHA-256', concatBytes(passwordBytes, salt, userKeyBytes));
  let E = new Uint8Array(0);
  let i = 0;

  while (i < 64 || E[E.length - 1] > i - 32) {
    const block = concatBytes(passwordBytes, K, userKeyBytes);
    const K1 = new Uint8Array(block.length * 64);
    for (let r = 0; r < 64; r += 1) {
      K1.set(block, r * block.length);
    }
    const aesKey = K.subarray(0, 16);
    const aesIv = K.subarray(16, 32);
    const encryptedWithPad = await aesCbcEncrypt(aesKey, aesIv, K1);
    // Discard the final 16-byte PKCS#7 padding block (K1 length is always a multiple of 16? Note: K is 32 bytes, userKeyBytes is 0 or 48 bytes, passwordBytes may not be a multiple of 16 -> 64 * len IS ALWAYS a multiple of 64, hence a multiple of 16!)
    E = encryptedWithPad.subarray(0, K1.length);

    // Modulo 3 of big-endian 128-bit integer formed by first 16 bytes of E
    let rem = 0;
    for (let b = 0; b < 16; b += 1) {
      rem = (rem * 256 + E[b]) % 3;
    }
    const algo = rem === 0 ? 'SHA-256' : rem === 1 ? 'SHA-384' : 'SHA-512';
    K = await shaHash(algo, E);
    i += 1;
  }

  return K.subarray(0, 32);
}

async function authenticateRevision5Or6(password, revision, O, U, OE, UE) {
  const utf8Bytes = new TextEncoder().encode(String(password || '')).subarray(0, 127);
  const zeroIv = new Uint8Array(16);

  // 1. Try User Password against /U (bytes 0..31 = hash, 32..39 = validation salt, 40..47 = key salt)
  if (U && U.length >= 48 && UE && UE.length >= 32) {
    const uValSalt = U.subarray(32, 40);
    const uKeySalt = U.subarray(40, 48);
    const uHash =
      revision === 6
        ? await computeRevision6Hash(utf8Bytes, uValSalt)
        : await shaHash('SHA-256', concatBytes(utf8Bytes, uValSalt));

    if (constantTimeEquals(uHash, U, 32)) {
      const unwrapKey =
        revision === 6
          ? await computeRevision6Hash(utf8Bytes, uKeySalt)
          : await shaHash('SHA-256', concatBytes(utf8Bytes, uKeySalt));
      return aesCbcDecryptNoPadding(unwrapKey, zeroIv, UE.subarray(0, 32));
    }
  }

  // 2. Try Owner Password against /O (with first 48 bytes of /U appended)
  if (O && O.length >= 48 && OE && OE.length >= 32 && U && U.length >= 48) {
    const u48 = U.subarray(0, 48);
    const oValSalt = O.subarray(32, 40);
    const oKeySalt = O.subarray(40, 48);
    const oHash =
      revision === 6
        ? await computeRevision6Hash(utf8Bytes, oValSalt, u48)
        : await shaHash('SHA-256', concatBytes(utf8Bytes, oValSalt, u48));

    if (constantTimeEquals(oHash, O, 32)) {
      const unwrapKey =
        revision === 6
          ? await computeRevision6Hash(utf8Bytes, oKeySalt, u48)
          : await shaHash('SHA-256', concatBytes(utf8Bytes, oKeySalt, u48));
      return aesCbcDecryptNoPadding(unwrapKey, zeroIv, OE.subarray(0, 32));
    }
  }

  return null;
}

/**
 * Inspects raw PDF bytes to check whether the PDF has an active /Encrypt dictionary.
 */
export async function inspectPdfEncryption(pdfBytesInput) {
  const bytes =
    pdfBytesInput instanceof Uint8Array ? pdfBytesInput : new Uint8Array(pdfBytesInput);
  const context = await PDFParser.forBytesWithOptions(bytes, 100, false, false).parseDocument();
  const encryptRef = context.trailerInfo.Encrypt;
  if (!encryptRef) {
    return { isEncrypted: false };
  }
  const encryptDict = context.lookup(encryptRef);
  if (!(encryptDict instanceof PDFDict)) {
    return { isEncrypted: false };
  }
  const filter = encryptDict.lookup(PDFName.of('Filter'));
  const vObj = encryptDict.lookup(PDFName.of('V'));
  const rObj = encryptDict.lookup(PDFName.of('R'));
  return {
    isEncrypted: true,
    filter: filter instanceof PDFName ? filter.decodeText() : 'Unknown',
    version: vObj instanceof PDFNumber ? vObj.asNumber() : 0,
    revision: rObj instanceof PDFNumber ? rObj.asNumber() : 0,
  };
}

/**
 * Encrypts a PDF document using ISO 32000-1 Standard Security Handler (128-bit AES-CBC / AESV2).
 */
export async function encryptPdfBytes(
  inputPdfBytes,
  {
    userPassword = '',
    ownerPassword = '',
    permissions = {},
  } = {},
  onProgress
) {
  const cleanUserPw = String(userPassword || '');
  const cleanOwnerPw = String(ownerPassword || cleanUserPw);

  if (!cleanUserPw && !ownerPassword) {
    throw new Error('Please provide a password to protect the PDF.');
  }

  const rawBytes =
    inputPdfBytes instanceof Uint8Array ? inputPdfBytes : new Uint8Array(inputPdfBytes);

  // Load and normalize into uncompressed indirect objects (no /ObjStm) so every indirect object can be encrypted cleanly
  let baseDoc;
  try {
    baseDoc = await PDFDocument.load(rawBytes, {
      updateMetadata: false,
      throwOnInvalidObject: true,
    });
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    if (msg.includes('encrypted')) {
      throw new Error(
        'This PDF is already password-protected. Please unlock it first before setting a new password.'
      );
    }
    throw new Error('Could not parse PDF document. It may be damaged or corrupted.');
  }

  if (baseDoc.getPageCount() === 0) {
    throw new Error('PDF contains zero pages.');
  }

  if (onProgress) onProgress(25);

  const normalizedBytes = await baseDoc.save({ useObjectStreams: false });
  const context = await PDFParser.forBytesWithOptions(
    normalizedBytes,
    100,
    true,
    false
  ).parseDocument();

  const fileId0 = randomBytes(16);
  const fileIdHex = PDFHexString.of(bytesToHex(fileId0));
  context.trailerInfo.ID = context.obj([fileIdHex, fileIdHex]);

  const P = buildPermissionsMask(permissions);
  const O = computeOwnerHashR2To4(cleanUserPw, cleanOwnerPw, 4, 16);
  const fileEncryptionKey = computeEncryptionKeyR2To4({
    paddedUserPassword: padPassword(cleanUserPw),
    ownerHash: O,
    permissions: P,
    fileId0,
    revision: 4,
    keyLenBytes: 16,
    encryptMetadata: true,
  });
  const U = computeUserHashR2To4(fileEncryptionKey, fileId0, 4);

  if (onProgress) onProgress(45);

  const indirectObjects = context.enumerateIndirectObjects();
  const totalObjects = indirectObjects.length;

  for (let idx = 0; idx < totalObjects; idx += 1) {
    const [ref, obj] = indirectObjects[idx];
    const objNum = ref.objectNumber;
    const genNum = ref.generationNumber;

    if (obj instanceof PDFRawStream) {
      await transformObjectStrings(obj.dict, (strBytes) =>
        encryptBytesForObject(strBytes, fileEncryptionKey, objNum, genNum, 'AESV2')
      );
      const encryptedStreamBytes = await encryptBytesForObject(
        obj.contents,
        fileEncryptionKey,
        objNum,
        genNum,
        'AESV2'
      );
      obj.contents = encryptedStreamBytes;
      obj.dict.set(PDFName.of('Length'), PDFNumber.of(encryptedStreamBytes.length));
    } else if (obj instanceof PDFDict || obj instanceof PDFArray) {
      await transformObjectStrings(obj, (strBytes) =>
        encryptBytesForObject(strBytes, fileEncryptionKey, objNum, genNum, 'AESV2')
      );
    } else if (obj instanceof PDFString || obj instanceof PDFHexString) {
      const encBytes = await encryptBytesForObject(
        obj.asBytes(),
        fileEncryptionKey,
        objNum,
        genNum,
        'AESV2'
      );
      context.assign(ref, PDFHexString.of(bytesToHex(encBytes)));
    }

    if (onProgress && idx % 15 === 0) {
      onProgress(45 + Math.round(((idx + 1) / totalObjects) * 45));
    }
  }

  // Register unencrypted /Encrypt dictionary in trailer
  const stdCfDict = context.obj({
    AuthEvent: 'DocOpen',
    CFM: 'AESV2',
    Length: 16,
  });
  const cfDict = context.obj({
    StdCF: stdCfDict,
  });

  const encryptDict = context.obj({
    Filter: 'Standard',
    V: 4,
    R: 4,
    Length: 128,
    CF: cfDict,
    StmF: 'StdCF',
    StrF: 'StdCF',
    EncryptMetadata: true,
    P,
    O: PDFHexString.of(bytesToHex(O)),
    U: PDFHexString.of(bytesToHex(U)),
  });

  const encryptRef = context.register(encryptDict);
  context.trailerInfo.Encrypt = encryptRef;

  const encryptedPdfBytes = await PDFWriter.forContext(context, 100).serializeToBuffer();
  if (onProgress) onProgress(100);
  return encryptedPdfBytes;
}

function readDictBytesEntry(dict, key) {
  const val = dict.lookup(PDFName.of(key));
  if (val instanceof PDFString || val instanceof PDFHexString) {
    return val.asBytes();
  }
  return null;
}

/**
 * Decrypts a password-protected PDF ONLY when an authorized, valid user or owner password is supplied.
 * Never bypasses access controls without matching cryptographic credentials.
 */
export async function decryptPdfBytes(inputPdfBytes, password, onProgress) {
  if (!password || String(password).length === 0) {
    throw new Error('A valid password is required to unlock an encrypted PDF.');
  }

  const rawBytes =
    inputPdfBytes instanceof Uint8Array ? inputPdfBytes : new Uint8Array(inputPdfBytes);

  let context;
  try {
    context = await PDFParser.forBytesWithOptions(rawBytes, 100, false, false).parseDocument();
  } catch {
    throw new Error('Could not parse PDF document. It may be damaged or corrupted.');
  }

  const encryptRef = context.trailerInfo.Encrypt;
  if (!encryptRef) {
    const notEncErr = new Error('This PDF file is not password-protected.');
    notEncErr.code = 'NOT_ENCRYPTED';
    throw notEncErr;
  }

  const encryptDict = context.lookup(encryptRef);
  if (!(encryptDict instanceof PDFDict)) {
    throw new Error('Invalid PDF encryption dictionary.');
  }

  const filterObj = encryptDict.lookup(PDFName.of('Filter'));
  if (!(filterObj instanceof PDFName) || filterObj !== PDFName.of('Standard')) {
    throw new Error('Unsupported non-standard PDF security handler.');
  }

  const V = encryptDict.lookup(PDFName.of('V'))?.asNumber?.() ?? 0;
  const R = encryptDict.lookup(PDFName.of('R'))?.asNumber?.() ?? 0;
  const lengthBits = encryptDict.lookup(PDFName.of('Length'))?.asNumber?.() ?? (V === 1 ? 40 : 128);
  const P = encryptDict.lookup(PDFName.of('P'))?.asNumber?.() ?? -4;
  const encMetaObj = encryptDict.lookup(PDFName.of('EncryptMetadata'));
  const encryptMetadata = encMetaObj instanceof PDFBool ? encMetaObj.asBoolean() : true;

  const O = readDictBytesEntry(encryptDict, 'O');
  const U = readDictBytesEntry(encryptDict, 'U');
  if (!O || !U) {
    throw new Error('Malformed PDF encryption dictionary (missing /O or /U).');
  }

  let fileId0 = new Uint8Array(0);
  const idArr = context.lookup(context.trailerInfo.ID);
  if (idArr instanceof PDFArray && idArr.size() > 0) {
    const firstId = context.lookup(idArr.get(0));
    if (firstId instanceof PDFString || firstId instanceof PDFHexString) {
      fileId0 = firstId.asBytes();
    }
  }

  let fileEncryptionKey = null;
  let stmMethod = 'V2';
  let strMethod = 'V2';

  if (V === 5 && (R === 5 || R === 6)) {
    const OE = readDictBytesEntry(encryptDict, 'OE');
    const UE = readDictBytesEntry(encryptDict, 'UE');
    fileEncryptionKey = await authenticateRevision5Or6(password, R, O, U, OE, UE);
    stmMethod = 'AESV3';
    strMethod = 'AESV3';
  } else if ((V === 1 || V === 2 || V === 4) && (R === 2 || R === 3 || R === 4)) {
    const keyLenBytes = V === 1 ? 5 : Math.max(5, Math.min(16, Math.floor(lengthBits / 8)));

    if (V === 4) {
      const cfDict = encryptDict.lookup(PDFName.of('CF'));
      const stmF = encryptDict.lookup(PDFName.of('StmF'));
      const strF = encryptDict.lookup(PDFName.of('StrF'));
      if (cfDict instanceof PDFDict) {
        if (stmF instanceof PDFName) {
          const stmCf = cfDict.lookup(stmF);
          const cfm = stmCf instanceof PDFDict ? stmCf.lookup(PDFName.of('CFM')) : null;
          if (cfm === PDFName.of('AESV2')) stmMethod = 'AESV2';
          else if (cfm === PDFName.of('None')) stmMethod = 'None';
        }
        if (strF instanceof PDFName) {
          const strCf = cfDict.lookup(strF);
          const cfm = strCf instanceof PDFDict ? strCf.lookup(PDFName.of('CFM')) : null;
          if (cfm === PDFName.of('AESV2')) strMethod = 'AESV2';
          else if (cfm === PDFName.of('None')) strMethod = 'None';
        }
      }
    }

    const checkLen = R === 2 ? 32 : 16;

    // 1. Authenticate as User Password
    const candidateUserKey = computeEncryptionKeyR2To4({
      paddedUserPassword: padPassword(password),
      ownerHash: O.subarray(0, 32),
      permissions: P,
      fileId0,
      revision: R,
      keyLenBytes,
      encryptMetadata,
    });
    const candidateU = computeUserHashR2To4(candidateUserKey, fileId0, R);
    if (constantTimeEquals(candidateU, U, checkLen)) {
      fileEncryptionKey = candidateUserKey;
    } else {
      // 2. Authenticate as Owner Password (ISO 32000-1 Algorithm 7)
      let ownerDigest = md5(padPassword(password));
      if (R >= 3) {
        for (let i = 0; i < 50; i += 1) {
          ownerDigest = md5(ownerDigest);
        }
      }
      const rc4Key = ownerDigest.subarray(0, keyLenBytes);
      let recoveredPaddedUser = O.subarray(0, 32);
      if (R === 2) {
        recoveredPaddedUser = rc4(rc4Key, recoveredPaddedUser);
      } else {
        const iterKey = new Uint8Array(keyLenBytes);
        for (let i = 19; i >= 0; i -= 1) {
          for (let j = 0; j < keyLenBytes; j += 1) {
            iterKey[j] = rc4Key[j] ^ i;
          }
          recoveredPaddedUser = rc4(iterKey, recoveredPaddedUser);
        }
      }

      const ownerDerivedKey = computeEncryptionKeyR2To4({
        paddedUserPassword: recoveredPaddedUser,
        ownerHash: O.subarray(0, 32),
        permissions: P,
        fileId0,
        revision: R,
        keyLenBytes,
        encryptMetadata,
      });
      const ownerCheckU = computeUserHashR2To4(ownerDerivedKey, fileId0, R);
      if (constantTimeEquals(ownerCheckU, U, checkLen)) {
        fileEncryptionKey = ownerDerivedKey;
      }
    }
  } else {
    throw new Error(`Unsupported PDF encryption revision (V=${V}, R=${R}).`);
  }

  if (!fileEncryptionKey) {
    const authErr = new Error(
      'Incorrect password. Please enter the valid user or owner password authorized for this PDF.'
    );
    authErr.code = 'INVALID_PASSWORD';
    throw authErr;
  }

  if (onProgress) onProgress(35);

  const encryptObjNum = encryptRef instanceof PDFRef ? encryptRef.objectNumber : -1;
  const indirectObjects = context.enumerateIndirectObjects();
  const objStmParsedRefs = new Set();

  // First pass: recover any encrypted /ObjStm streams that PDFParser stored as PDFInvalidObject
  for (const [ref, obj] of indirectObjects) {
    if (ref.objectNumber === encryptObjNum) continue;
    if (obj instanceof PDFInvalidObject) {
      try {
        const wrappedBytes = concatBytes(
          new TextEncoder().encode(`%PDF-1.7\n${ref.objectNumber} ${ref.generationNumber} obj\n`),
          obj.data,
          new TextEncoder().encode('\nendobj\ntrailer\n<< >>\n%%EOF')
        );
        // Parse just the raw stream without auto-expanding ObjStm
        const subAscii = new TextDecoder('latin1').decode(obj.data);
        if (subAscii.includes('/ObjStm')) {
          const streamTokenIdx = subAscii.indexOf('stream');
          const endStreamIdx = subAscii.lastIndexOf('endstream');
          if (streamTokenIdx !== -1 && endStreamIdx > streamTokenIdx) {
            let contentStart = streamTokenIdx + 6;
            if (obj.data[contentStart] === 0x0d && obj.data[contentStart + 1] === 0x0a) {
              contentStart += 2;
            } else if (obj.data[contentStart] === 0x0a || obj.data[contentStart] === 0x0d) {
              contentStart += 1;
            }
            let contentEnd = endStreamIdx;
            if (obj.data[contentEnd - 1] === 0x0a) contentEnd -= 1;
            if (obj.data[contentEnd - 1] === 0x0d) contentEnd -= 1;

            const encryptedPayload = obj.data.subarray(contentStart, contentEnd);
            const decryptedPayload = await decryptBytesForObject(
              encryptedPayload,
              fileEncryptionKey,
              ref.objectNumber,
              ref.generationNumber,
              stmMethod
            );

            // Parse header dictionary of the ObjStm
            const dictBytes = concatBytes(
              new TextEncoder().encode(`%PDF-1.7\n1 0 obj\n`),
              obj.data.subarray(0, streamTokenIdx),
              new TextEncoder().encode(`\nendobj\ntrailer\n<< >>\n%%EOF`)
            );
            const dictCtx = await PDFParser.forBytesWithOptions(dictBytes, 100, false, false).parseDocument();
            const parsedDict = dictCtx.lookup(PDFRef.of(1, 0));
            if (parsedDict instanceof PDFDict) {
              parsedDict.set(PDFName.of('Length'), PDFNumber.of(decryptedPayload.length));
              const rawStm = PDFRawStream.of(parsedDict, decryptedPayload);
              rawStm.dict.context = context;
              const beforeKeys = new Set(
                context.enumerateIndirectObjects().map(([r]) => `${r.objectNumber}:${r.generationNumber}`)
              );
              await PDFObjectStreamParser.forStream(rawStm, () => false).parseIntoContext();
              context.delete(ref);
              for (const [newRef] of context.enumerateIndirectObjects()) {
                const key = `${newRef.objectNumber}:${newRef.generationNumber}`;
                if (!beforeKeys.has(key)) {
                  objStmParsedRefs.add(key);
                }
              }
            }
          }
        }
        void wrappedBytes;
      } catch {
        // Non-ObjStm invalid object; keep as-is
      }
    }
  }

  // Second pass: decrypt all standard indirect streams & strings
  const finalObjects = context.enumerateIndirectObjects();
  const total = finalObjects.length;

  for (let idx = 0; idx < total; idx += 1) {
    const [ref, obj] = finalObjects[idx];
    if (ref.objectNumber === encryptObjNum) continue;
    if (objStmParsedRefs.has(`${ref.objectNumber}:${ref.generationNumber}`)) {
      // Objects extracted from an already-decrypted /ObjStm are not individually encrypted
      continue;
    }

    const objNum = ref.objectNumber;
    const genNum = ref.generationNumber;

    if (obj instanceof PDFRawStream) {
      const streamType = obj.dict.lookup(PDFName.of('Type'));
      if (streamType === PDFName.of('XRef')) {
        continue;
      }
      const isMetadataStream = streamType === PDFName.of('Metadata');
      if (strMethod !== 'None') {
        await transformObjectStrings(obj.dict, (strBytes) =>
          decryptBytesForObject(strBytes, fileEncryptionKey, objNum, genNum, strMethod)
        );
      }
      if (stmMethod !== 'None' && (!isMetadataStream || encryptMetadata)) {
        const decBytes = await decryptBytesForObject(
          obj.contents,
          fileEncryptionKey,
          objNum,
          genNum,
          stmMethod
        );
        obj.contents = decBytes;
        obj.dict.set(PDFName.of('Length'), PDFNumber.of(decBytes.length));
      }
    } else if (obj instanceof PDFDict || obj instanceof PDFArray) {
      if (strMethod !== 'None') {
        await transformObjectStrings(obj, (strBytes) =>
          decryptBytesForObject(strBytes, fileEncryptionKey, objNum, genNum, strMethod)
        );
      }
    } else if ((obj instanceof PDFString || obj instanceof PDFHexString) && strMethod !== 'None') {
      const decBytes = await decryptBytesForObject(
        obj.asBytes(),
        fileEncryptionKey,
        objNum,
        genNum,
        strMethod
      );
      context.assign(ref, PDFHexString.of(bytesToHex(decBytes)));
    }

    if (onProgress && idx % 15 === 0) {
      onProgress(40 + Math.round(((idx + 1) / total) * 50));
    }
  }

  // Remove /Encrypt dictionary from indirect objects and trailer
  if (encryptRef instanceof PDFRef) {
    context.delete(encryptRef);
  }
  delete context.trailerInfo.Encrypt;

  const decryptedBytes = await PDFWriter.forContext(context, 100).serializeToBuffer();

  // Validate decrypted output loads cleanly as a standard PDF
  const verifyDoc = await PDFDocument.load(decryptedBytes, { updateMetadata: false });
  const cleanSaved = await verifyDoc.save({ useObjectStreams: true });
  if (onProgress) onProgress(100);
  return cleanSaved;
}
