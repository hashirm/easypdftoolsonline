const ALLOWED_TASKS = new Set(['summarize', 'chat', 'translate', 'ocr', 'excel']);
const CANDIDATE_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '8mb',
    },
  },
};

function isPlaceholderKey(key = '') {
  const trimmed = String(key || '').trim();
  return !trimmed || trimmed.startsWith('YOUR_') || trimmed.length < 15;
}

export async function executeGeminiRequest({
  apiKey,
  task = 'summarize',
  prompt = '',
  systemInstruction = '',
  imageBase64 = '',
  imageMimeType = 'image/jpeg',
  responseMimeType = 'text/plain',
}) {
  if (!ALLOWED_TASKS.has(task)) {
    const err = new Error('Unsupported AI task type.');
    err.statusCode = 400;
    throw err;
  }

  const cleanPrompt = String(prompt || '').trim().slice(0, 120000);
  if (!cleanPrompt && !imageBase64) {
    const err = new Error('Prompt or document page image is required.');
    err.statusCode = 400;
    throw err;
  }

  if (isPlaceholderKey(apiKey)) {
    const err = new Error(
      'GEMINI_API_KEY is not configured yet. Add a free Google AI Studio key to enable cloud Gemini AI.'
    );
    err.statusCode = 501;
    err.unconfigured = true;
    throw err;
  }

  const parts = [];
  if (imageBase64) {
    const cleanB64 = String(imageBase64).replace(/^data:[^;]+;base64,/, '');
    if (cleanB64.length > 7 * 1024 * 1024) {
      const err = new Error('Scanned page image exceeds maximum OCR payload size.');
      err.statusCode = 413;
      throw err;
    }
    parts.push({
      inlineData: {
        mimeType: imageMimeType === 'image/png' ? 'image/png' : 'image/jpeg',
        data: cleanB64,
      },
    });
  }
  parts.push({ text: cleanPrompt || 'Transcribe all visible text.' });

  const requestBody = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: task === 'translate' || task === 'ocr' || task === 'excel' ? 0.15 : 0.3,
      responseMimeType: responseMimeType === 'application/json' ? 'application/json' : 'text/plain',
    },
  };

  if (systemInstruction) {
    requestBody.systemInstruction = {
      parts: [{ text: String(systemInstruction).slice(0, 4000) }],
    };
  }

  let lastErrorMsg = 'Gemini AI request failed.';
  const trimmedKey = apiKey.trim();
  const baseEndpoints = trimmedKey.startsWith('AQ.')
    ? [
        'https://aiplatform.googleapis.com/v1/publishers/google/models',
        'https://generativelanguage.googleapis.com/v1beta/models',
      ]
    : ['https://generativelanguage.googleapis.com/v1beta/models'];

  for (const baseUrl of baseEndpoints) {
    for (const modelName of CANDIDATE_MODELS) {
      const url = `${baseUrl}/${modelName}:generateContent?key=${encodeURIComponent(trimmedKey)}`;

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      const json = await response.json().catch(() => ({}));

      if (response.ok) {
        const text =
          json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
        if (!text.trim()) {
          const err = new Error('AI model returned an empty response for this document.');
          err.statusCode = 422;
          throw err;
        }
        return { text: text.trim(), engine: modelName };
      }

      lastErrorMsg = json?.error?.message || `Gemini API returned HTTP ${response.status}.`;
      // If using an AQ. key and the first endpoint rejected the key type (400/401/403), try the alternate Google endpoint
      if (response.status === 404) {
        continue;
      }
      if (baseEndpoints.length > 1 && baseUrl === baseEndpoints[0] && [400, 401, 403].includes(response.status)) {
        break;
      }
      const err = new Error(lastErrorMsg);
      err.statusCode = response.status >= 400 && response.status < 600 ? response.status : 502;
      throw err;
    }
  }

  const err = new Error(lastErrorMsg);
  err.statusCode = 502;
  throw err;
}

/**
 * Vercel Serverless Function entrypoint (POST /api/ai)
 * Runs for $0 on Vercel Hobby Plan without needing a dedicated VPS.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, error: 'Method Not Allowed. Use POST.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const result = await executeGeminiRequest({
      apiKey: process.env.GEMINI_API_KEY || '',
      ...body,
    });
    return res.status(200).json({
      success: true,
      text: result.text,
      engine: result.engine,
    });
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({
      success: false,
      unconfigured: Boolean(err.unconfigured),
      error: err.message || 'AI document processing failed.',
    });
  }
}
