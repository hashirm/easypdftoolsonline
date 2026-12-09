const crypto = require('crypto');
const {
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
} = require('pdf-lib');

const PDF_PASSWORD_PADDING = Buffer.from([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
  0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
  0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);

const AES_SALT_SUFFIX = Buffer.from('sAlT', 'ascii');

function md5(buf) {
  return crypto.createHash('md5').update(buf).digest();
}

function shaHash(algo, buf) {
  return crypto.createHash(algo).update(buf).digest();
}

function rc4(key, data) {
  const S = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) S[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i += 1) {
    j = (j + S[i] + key[i % key.length]) & 0xff;
    const t = S[i];
    S[i] = S[j];
    S[j] = t;
  }
  const out = Buffer.alloc(data.length);
  let x = 0;
  let y = 0;
  for (let k = 0; k < data.length; k += 1) {
    x = (x + 1) & 0xff;
    y = (y + S[x]) & 0xff;
    const t = S[x];
    S[x] = S[y];
    S[y] = t;
    out[k] = data[k] ^ S[(S[x] + S[y]) & 0xff];
  }
  return out;
}

function aesCbcEncrypt(key, iv, plaintext, autoPad = true) {
  const cipher = crypto.createCipheriv(
    key.length === 32 ? 'aes-256-cbc' : 'aes-128-cbc',
    key,
    iv
  );
  cipher.setAutoPadding(autoPad);
  return Buffer.concat([cipher.update(plaintext), cipher.final()]);
}

function aesCbcDecrypt(key, iv, ciphertext, autoPad = true) {
  if (ciphertext.length === 0) return Buffer.alloc(0);
  const decipher = crypto.createDecipheriv(
    key.length === 32 ? 'aes-256-cbc' : 'aes-128-cbc',
    key,
    iv
  );
  decipher.setAutoPadding(autoPad);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

function padPassword(password = '') {
  const raw = Buffer.isBuffer(password) || password instanceof Uint8Array
    ? Buffer.from(password).subarray(0, 32)
    : Buffer.from(String(password || ''), 'latin1').subarray(0, 32);
  const out = Buffer.alloc(32);
  raw.copy(out, 0);
  if (raw.length < 32) {
    PDF_PASSWORD_PADDING.copy(out, raw.length, 0, 32 - raw.length);
  }
  return out;
}

function int32ToLeBytes(val) {
  const b = Buffer.alloc(4);
  b.writeInt32LE(val | 0, 0);
  return b;
}

function buildPermissionsMask({
  allowPrinting = true,
  allowModifying = false,
  allowCopying = false,
  allowAnnotating = false,
} = {}) {
  let p = -3904;
  if (allowPrinting) p |= (1 << 2) | (1 << 11);
  if (allowModifying) p |= (1 << 3) | (1 << 10);
  if (allowCopying) p |= (1 << 4) | (1 << 9);
  if (allowAnnotating) p |= (1 << 5) | (1 << 8);
  return p | 0;
}

function computeOwnerHashR2To4(userPassword, ownerPassword, revision = 4, keyLenBytes = 16) {
  const effectiveOwner = ownerPassword ? ownerPassword : userPassword;
  let digest = md5(padPassword(effectiveOwner));
  if (revision >= 3) {
    for (let i = 0; i < 50; i += 1) digest = md5(digest);
  }
  const rc4Key = digest.subarray(0, keyLenBytes);
  let encrypted = rc4(rc4Key, padPassword(userPassword));
  if (revision >= 3) {
    const iterKey = Buffer.alloc(keyLenBytes);
    for (let i = 1; i <= 19; i += 1) {
      for (let j = 0; j < keyLenBytes; j += 1) iterKey[j] = rc4Key[j] ^ i;
      encrypted = rc4(iterKey, encrypted);
    }
  }
  return encrypted;
}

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
    Buffer.from(paddedUserPassword),
    Buffer.from(ownerHash),
    int32ToLeBytes(permissions),
    Buffer.from(fileId0),
  ];
  if (revision >= 4 && !encryptMetadata) {
    parts.push(Buffer.from([0xff, 0xff, 0xff, 0xff]));
  }
  let digest = md5(Buffer.concat(parts));
  if (revision >= 3) {
    for (let i = 0; i < 50; i += 1) {
      digest = md5(digest.subarray(0, keyLenBytes));
    }
  }
  return digest.subarray(0, keyLenBytes);
}

function computeUserHashR2To4(encryptionKey, fileId0, revision = 4) {
  if (revision === 2) {
    return rc4(encryptionKey, PDF_PASSWORD_PADDING);
  }
  const digest = md5(Buffer.concat([PDF_PASSWORD_PADDING, Buffer.from(fileId0)]));
  let acc = rc4(encryptionKey, digest);
  const iterKey = Buffer.alloc(encryptionKey.length);
  for (let i = 1; i <= 19; i += 1) {
    for (let j = 0; j < encryptionKey.length; j += 1) iterKey[j] = encryptionKey[j] ^ i;
    acc = rc4(iterKey, acc);
  }
  return Buffer.concat([acc, Buffer.alloc(16)]);
}

function deriveObjectKey(fileEncryptionKey, objNum, genNum, useAes) {
  const header = Buffer.from([
    objNum & 0xff,
    (objNum >>> 8) & 0xff,
    (objNum >>> 16) & 0xff,
    genNum & 0xff,
    (genNum >>> 8) & 0xff,
  ]);
  const parts = useAes
    ? [Buffer.from(fileEncryptionKey), header, AES_SALT_SUFFIX]
    : [Buffer.from(fileEncryptionKey), header];
  const digest = md5(Buffer.concat(parts));
  return digest.subarray(0, Math.min(fileEncryptionKey.length + 5, 16));
}

function encryptBytesForObject(dataBytes, fileEncryptionKey, objNum, genNum, method) {
  const plain = Buffer.from(dataBytes);
  if (method === 'AESV2') {
    const objKey = deriveObjectKey(fileEncryptionKey, objNum, genNum, true);
    const iv = crypto.randomBytes(16);
    const cipher = aesCbcEncrypt(objKey, iv, plain, true);
    return Buffer.concat([iv, cipher]);
  }
  const objKey = deriveObjectKey(fileEncryptionKey, objNum, genNum, false);
  return rc4(objKey, plain);
}

function decryptBytesForObject(dataBytes, fileEncryptionKey, objNum, genNum, method) {
  const buf = Buffer.from(dataBytes);
  if (buf.length === 0) return Buffer.alloc(0);
  if (method === 'AESV3') {
    if (buf.length < 16) return Buffer.alloc(0);
    const cipher = buf.subarray(16);
    if (cipher.length === 0) return Buffer.alloc(0);
    return aesCbcDecrypt(Buffer.from(fileEncryptionKey), buf.subarray(0, 16), cipher, true);
  }
  if (method === 'AESV2') {
    if (buf.length < 16) return Buffer.alloc(0);
    const cipher = buf.subarray(16);
    if (cipher.length === 0) return Buffer.alloc(0);
    const objKey = deriveObjectKey(fileEncryptionKey, objNum, genNum, true);
    return aesCbcDecrypt(objKey, buf.subarray(0, 16), cipher, true);
  }
  const objKey = deriveObjectKey(fileEncryptionKey, objNum, genNum, false);
  return rc4(objKey, buf);
}

function isSignatureDict(obj) {
  if (!(obj instanceof PDFDict)) return false;
  const typeVal = obj.get(PDFName.of('Type'));
  const ftVal = obj.get(PDFName.of('FT'));
  return (
    typeVal === PDFName.of('Sig') ||
    typeVal === PDFName.of('DocTimeStamp') ||
    ftVal === PDFName.of('Sig')
  );
}

function transformObjectStringsSync(obj, transformFn) {
  if (obj instanceof PDFString || obj instanceof PDFHexString) {
    const outBytes = transformFn(obj.asBytes());
    return PDFHexString.of(Buffer.from(outBytes).toString('hex'));
  }
  if (obj instanceof PDFArray) {
    const len = obj.size();
    for (let i = 0; i < len; i += 1) {
      const item = obj.get(i);
      if (item instanceof PDFString || item instanceof PDFHexString) {
        const outBytes = transformFn(item.asBytes());
        obj.set(i, PDFHexString.of(Buffer.from(outBytes).toString('hex')));
      } else if (item instanceof PDFDict || item instanceof PDFArray) {
        transformObjectStringsSync(item, transformFn);
      }
    }
    return obj;
  }
  if (obj instanceof PDFDict) {
    const sig = isSignatureDict(obj);
    for (const [keyName, val] of obj.entries()) {
      if (sig && keyName === PDFName.of('Contents')) continue;
      if (val instanceof PDFString || val instanceof PDFHexString) {
        const outBytes = transformFn(val.asBytes());
        obj.set(keyName, PDFHexString.of(Buffer.from(outBytes).toString('hex')));
      } else if (val instanceof PDFDict || val instanceof PDFArray) {
        transformObjectStringsSync(val, transformFn);
      }
    }
    return obj;
  }
  return obj;
}

function computeRevision6Hash(passwordBytes, salt, userKeyBytes = Buffer.alloc(0)) {
  let K = shaHash('sha256', Buffer.concat([passwordBytes, salt, userKeyBytes]));
  let E = Buffer.alloc(0);
  let i = 0;
  while (i < 64 || E[E.length - 1] > i - 32) {
    const block = Buffer.concat([passwordBytes, K, userKeyBytes]);
    const K1 = Buffer.alloc(block.length * 64);
    for (let r = 0; r < 64; r += 1) {
      block.copy(K1, r * block.length);
    }
    E = aesCbcEncrypt(K.subarray(0, 16), K.subarray(16, 32), K1, false);
    let rem = 0;
    for (let b = 0; b < 16; b += 1) rem = (rem * 256 + E[b]) % 3;
    const algo = rem === 0 ? 'sha256' : rem === 1 ? 'sha384' : 'sha512';
    K = shaHash(algo, E);
    i += 1;
  }
  return K.subarray(0, 32);
}

function authenticateRevision5Or6(password, revision, O, U, OE, UE) {
  const utf8Bytes = Buffer.from(String(password || ''), 'utf8').subarray(0, 127);
  const zeroIv = Buffer.alloc(16);

  if (U && U.length >= 48 && UE && UE.length >= 32) {
    const uValSalt = Buffer.from(U.subarray(32, 40));
    const uKeySalt = Buffer.from(U.subarray(40, 48));
    const uHash =
      revision === 6
        ? computeRevision6Hash(utf8Bytes, uValSalt)
        : shaHash('sha256', Buffer.concat([utf8Bytes, uValSalt]));
    if (crypto.timingSafeEqual(uHash, Buffer.from(U.subarray(0, 32)))) {
      const unwrapKey =
        revision === 6
          ? computeRevision6Hash(utf8Bytes, uKeySalt)
          : shaHash('sha256', Buffer.concat([utf8Bytes, uKeySalt]));
      return aesCbcDecrypt(unwrapKey, zeroIv, Buffer.from(UE.subarray(0, 32)), false);
    }
  }

  if (O && O.length >= 48 && OE && OE.length >= 32 && U && U.length >= 48) {
    const u48 = Buffer.from(U.subarray(0, 48));
    const oValSalt = Buffer.from(O.subarray(32, 40));
    const oKeySalt = Buffer.from(O.subarray(40, 48));
    const oHash =
      revision === 6
        ? computeRevision6Hash(utf8Bytes, oValSalt, u48)
        : shaHash('sha256', Buffer.concat([utf8Bytes, oValSalt, u48]));
    if (crypto.timingSafeEqual(oHash, Buffer.from(O.subarray(0, 32)))) {
      const unwrapKey =
        revision === 6
          ? computeRevision6Hash(utf8Bytes, oKeySalt, u48)
          : shaHash('sha256', Buffer.concat([utf8Bytes, oKeySalt, u48]));
      return aesCbcDecrypt(unwrapKey, zeroIv, Buffer.from(OE.subarray(0, 32)), false);
    }
  }

  return null;
}

async function encryptPdfBuffer(
  inputBuffer,
  { userPassword = '', ownerPassword = '', permissions = {} } = {}
) {
  const cleanUserPw = String(userPassword || '');
  const cleanOwnerPw = String(ownerPassword || cleanUserPw);
  if (!cleanUserPw && !ownerPassword) {
    const e = new Error('Password is required to protect the PDF.');
    e.statusCode = 400;
    throw e;
  }

  let baseDoc;
  try {
    baseDoc = await PDFDocument.load(inputBuffer, {
      updateMetadata: false,
      throwOnInvalidObject: true,
    });
  } catch (err) {
    const msg = String(err?.message || '').toLowerCase();
    if (msg.includes('encrypted')) {
      const e = new Error('PDF is already password-protected. Unlock it first before re-encrypting.');
      e.statusCode = 422;
      throw e;
    }
    const e = new Error('PDF file is corrupted or unsupported.');
    e.statusCode = 422;
    throw e;
  }

  if (baseDoc.getPageCount() === 0) {
    const e = new Error('PDF contains zero valid pages.');
    e.statusCode = 422;
    throw e;
  }

  const normalizedBytes = await baseDoc.save({ useObjectStreams: false });
  const context = await PDFParser.forBytesWithOptions(normalizedBytes, 100, true, false).parseDocument();

  const fileId0 = crypto.randomBytes(16);
  const fileIdHex = PDFHexString.of(fileId0.toString('hex'));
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

  for (const [ref, obj] of context.enumerateIndirectObjects()) {
    const objNum = ref.objectNumber;
    const genNum = ref.generationNumber;
    if (obj instanceof PDFRawStream) {
      transformObjectStringsSync(obj.dict, (strBytes) =>
        encryptBytesForObject(strBytes, fileEncryptionKey, objNum, genNum, 'AESV2')
      );
      const encryptedStream = encryptBytesForObject(
        obj.contents,
        fileEncryptionKey,
        objNum,
        genNum,
        'AESV2'
      );
      obj.contents = new Uint8Array(encryptedStream);
      obj.dict.set(PDFName.of('Length'), PDFNumber.of(encryptedStream.length));
    } else if (obj instanceof PDFDict || obj instanceof PDFArray) {
      transformObjectStringsSync(obj, (strBytes) =>
        encryptBytesForObject(strBytes, fileEncryptionKey, objNum, genNum, 'AESV2')
      );
    } else if (obj instanceof PDFString || obj instanceof PDFHexString) {
      const enc = encryptBytesForObject(obj.asBytes(), fileEncryptionKey, objNum, genNum, 'AESV2');
      context.assign(ref, PDFHexString.of(enc.toString('hex')));
    }
  }

  const encryptDict = context.obj({
    Filter: 'Standard',
    V: 4,
    R: 4,
    Length: 128,
    CF: context.obj({
      StdCF: context.obj({
        AuthEvent: 'DocOpen',
        CFM: 'AESV2',
        Length: 16,
      }),
    }),
    StmF: 'StdCF',
    StrF: 'StdCF',
    EncryptMetadata: true,
    P,
    O: PDFHexString.of(O.toString('hex')),
    U: PDFHexString.of(U.toString('hex')),
  });

  context.trailerInfo.Encrypt = context.register(encryptDict);
  const outBytes = await PDFWriter.forContext(context, 100).serializeToBuffer();
  return Buffer.from(outBytes);
}

function readDictBytesEntry(dict, key) {
  const val = dict.lookup(PDFName.of(key));
  if (val instanceof PDFString || val instanceof PDFHexString) {
    return Buffer.from(val.asBytes());
  }
  return null;
}

async function decryptPdfBuffer(inputBuffer, password) {
  if (!password || String(password).length === 0) {
    const e = new Error('A valid password is required to unlock an encrypted PDF.');
    e.statusCode = 400;
    throw e;
  }

  let context;
  try {
    context = await PDFParser.forBytesWithOptions(
      new Uint8Array(inputBuffer),
      100,
      false,
      false
    ).parseDocument();
  } catch {
    const e = new Error('Could not parse PDF document. It may be corrupted.');
    e.statusCode = 422;
    throw e;
  }

  const encryptRef = context.trailerInfo.Encrypt;
  if (!encryptRef) {
    const e = new Error('This PDF file is not password-protected.');
    e.statusCode = 400;
    throw e;
  }

  const encryptDict = context.lookup(encryptRef);
  if (!(encryptDict instanceof PDFDict)) {
    const e = new Error('Malformed PDF encryption dictionary.');
    e.statusCode = 422;
    throw e;
  }

  const filterObj = encryptDict.lookup(PDFName.of('Filter'));
  if (!(filterObj instanceof PDFName) || filterObj !== PDFName.of('Standard')) {
    const e = new Error('Unsupported non-standard PDF security handler.');
    e.statusCode = 422;
    throw e;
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
    const e = new Error('Malformed PDF encryption dictionary (missing /O or /U).');
    e.statusCode = 422;
    throw e;
  }

  let fileId0 = Buffer.alloc(0);
  const idArr = context.lookup(context.trailerInfo.ID);
  if (idArr instanceof PDFArray && idArr.size() > 0) {
    const firstId = context.lookup(idArr.get(0));
    if (firstId instanceof PDFString || firstId instanceof PDFHexString) {
      fileId0 = Buffer.from(firstId.asBytes());
    }
  }

  let fileEncryptionKey = null;
  let stmMethod = 'V2';
  let strMethod = 'V2';

  if (V === 5 && (R === 5 || R === 6)) {
    const OE = readDictBytesEntry(encryptDict, 'OE');
    const UE = readDictBytesEntry(encryptDict, 'UE');
    fileEncryptionKey = authenticateRevision5Or6(password, R, O, U, OE, UE);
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
    if (
      U.length >= checkLen &&
      crypto.timingSafeEqual(candidateU.subarray(0, checkLen), U.subarray(0, checkLen))
    ) {
      fileEncryptionKey = candidateUserKey;
    } else {
      let ownerDigest = md5(padPassword(password));
      if (R >= 3) {
        for (let i = 0; i < 50; i += 1) ownerDigest = md5(ownerDigest);
      }
      const rc4Key = ownerDigest.subarray(0, keyLenBytes);
      let recoveredPaddedUser = Buffer.from(O.subarray(0, 32));
      if (R === 2) {
        recoveredPaddedUser = rc4(rc4Key, recoveredPaddedUser);
      } else {
        const iterKey = Buffer.alloc(keyLenBytes);
        for (let i = 19; i >= 0; i -= 1) {
          for (let j = 0; j < keyLenBytes; j += 1) iterKey[j] = rc4Key[j] ^ i;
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
      if (
        U.length >= checkLen &&
        crypto.timingSafeEqual(ownerCheckU.subarray(0, checkLen), U.subarray(0, checkLen))
      ) {
        fileEncryptionKey = ownerDerivedKey;
      }
    }
  } else {
    const e = new Error(`Unsupported PDF encryption revision (V=${V}, R=${R}).`);
    e.statusCode = 422;
    throw e;
  }

  if (!fileEncryptionKey) {
    const e = new Error(
      'Incorrect password. Please supply the authorized user or owner password for this PDF.'
    );
    e.statusCode = 403;
    throw e;
  }

  const encryptObjNum = encryptRef instanceof PDFRef ? encryptRef.objectNumber : -1;
  const objStmParsedRefs = new Set();

  for (const [ref, obj] of context.enumerateIndirectObjects()) {
    if (ref.objectNumber === encryptObjNum) continue;
    if (obj instanceof PDFInvalidObject) {
      try {
        const subAscii = Buffer.from(obj.data).toString('latin1');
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

            const decryptedPayload = decryptBytesForObject(
              obj.data.subarray(contentStart, contentEnd),
              fileEncryptionKey,
              ref.objectNumber,
              ref.generationNumber,
              stmMethod
            );
            const dictBytes = Buffer.concat([
              Buffer.from('%PDF-1.7\n1 0 obj\n', 'latin1'),
              Buffer.from(obj.data.subarray(0, streamTokenIdx)),
              Buffer.from('\nendobj\ntrailer\n<< >>\n%%EOF', 'latin1'),
            ]);
            const dictCtx = await PDFParser.forBytesWithOptions(
              new Uint8Array(dictBytes),
              100,
              false,
              false
            ).parseDocument();
            const parsedDict = dictCtx.lookup(PDFRef.of(1, 0));
            if (parsedDict instanceof PDFDict) {
              parsedDict.set(PDFName.of('Length'), PDFNumber.of(decryptedPayload.length));
              const rawStm = PDFRawStream.of(parsedDict, new Uint8Array(decryptedPayload));
              rawStm.dict.context = context;
              const beforeKeys = new Set(
                context.enumerateIndirectObjects().map(([r]) => `${r.objectNumber}:${r.generationNumber}`)
              );
              await PDFObjectStreamParser.forStream(rawStm, () => false).parseIntoContext();
              context.delete(ref);
              for (const [newRef] of context.enumerateIndirectObjects()) {
                const key = `${newRef.objectNumber}:${newRef.generationNumber}`;
                if (!beforeKeys.has(key)) objStmParsedRefs.add(key);
              }
            }
          }
        }
      } catch {
        // Keep non-ObjStm object untouched
      }
    }
  }

  for (const [ref, obj] of context.enumerateIndirectObjects()) {
    if (ref.objectNumber === encryptObjNum) continue;
    if (objStmParsedRefs.has(`${ref.objectNumber}:${ref.generationNumber}`)) continue;

    const objNum = ref.objectNumber;
    const genNum = ref.generationNumber;

    if (obj instanceof PDFRawStream) {
      const streamType = obj.dict.lookup(PDFName.of('Type'));
      if (streamType === PDFName.of('XRef')) continue;
      const isMetadata = streamType === PDFName.of('Metadata');
      if (strMethod !== 'None') {
        transformObjectStringsSync(obj.dict, (strBytes) =>
          decryptBytesForObject(strBytes, fileEncryptionKey, objNum, genNum, strMethod)
        );
      }
      if (stmMethod !== 'None' && (!isMetadata || encryptMetadata)) {
        const dec = decryptBytesForObject(
          obj.contents,
          fileEncryptionKey,
          objNum,
          genNum,
          stmMethod
        );
        obj.contents = new Uint8Array(dec);
        obj.dict.set(PDFName.of('Length'), PDFNumber.of(dec.length));
      }
    } else if (obj instanceof PDFDict || obj instanceof PDFArray) {
      if (strMethod !== 'None') {
        transformObjectStringsSync(obj, (strBytes) =>
          decryptBytesForObject(strBytes, fileEncryptionKey, objNum, genNum, strMethod)
        );
      }
    } else if ((obj instanceof PDFString || obj instanceof PDFHexString) && strMethod !== 'None') {
      const dec = decryptBytesForObject(
        obj.asBytes(),
        fileEncryptionKey,
        objNum,
        genNum,
        strMethod
      );
      context.assign(ref, PDFHexString.of(dec.toString('hex')));
    }
  }

  if (encryptRef instanceof PDFRef) context.delete(encryptRef);
  delete context.trailerInfo.Encrypt;

  const decryptedBytes = await PDFWriter.forContext(context, 100).serializeToBuffer();
  const verifyDoc = await PDFDocument.load(decryptedBytes, { updateMetadata: false });
  const cleanSaved = await verifyDoc.save({ useObjectStreams: true });
  return Buffer.from(cleanSaved);
}

module.exports = {
  buildPermissionsMask,
  encryptPdfBuffer,
  decryptPdfBuffer,
};
