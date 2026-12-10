const express = require('express');

const router = express.Router();

const ALLOWED_TASKS = new Set(['summarize', 'chat', 'translate', 'ocr', 'excel']);
const CANDIDATE_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];

function isPlaceholderKey(key = '') {
  const trimmed = String(key || '').trim();
  return !trimmed || trimmed.startsWith('YOUR_') || trimmed.length < 15;
}

router.post('/', express.json({ limit: '8mb' }), async (req, res, next) => {
  try {
    const {
      task = 'summarize',
      prompt = '',
      systemInstruction = '',
      imageBase64 = '',
      imageMimeType = 'image/jpeg',
      responseMimeType = 'text/plain',
    } = req.body || {};

    if (!ALLOWED_TASKS.has(task)) {
      return res.status(400).json({ success: false, error: 'Unsupported AI task type.' });
    }

    const cleanPrompt = String(prompt || '').trim().slice(0, 120000);
    if (!cleanPrompt && !imageBase64) {
      return res.status(400).json({
        success: false,
        error: 'Prompt or document page image is required.',
      });
    }

    const apiKey = process.env.GEMINI_API_KEY || '';
    if (isPlaceholderKey(apiKey)) {
      return res.status(501).json({
        success: false,
        unconfigured: true,
        error: 'GEMINI_API_KEY is not configured on the server yet.',
      });
    }

    const parts = [];
    if (imageBase64) {
      const cleanB64 = String(imageBase64).replace(/^data:[^;]+;base64,/, '');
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
        responseMimeType:
          responseMimeType === 'application/json' ? 'application/json' : 'text/plain',
      },
    };
    if (systemInstruction) {
      requestBody.systemInstruction = {
        parts: [{ text: String(systemInstruction).slice(0, 4000) }],
      };
    }

    let lastError = 'Gemini AI request failed.';
    for (const modelName of CANDIDATE_MODELS) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
        apiKey.trim()
      )}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });
      const json = await response.json().catch(() => ({}));

      if (response.ok) {
        const text =
          json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
        return res.status(200).json({
          success: true,
          text: text.trim(),
          engine: modelName,
        });
      }

      lastError = json?.error?.message || `Gemini API returned HTTP ${response.status}.`;
      if (response.status !== 404) {
        return res.status(response.status).json({ success: false, error: lastError });
      }
    }

    return res.status(502).json({ success: false, error: lastError });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
