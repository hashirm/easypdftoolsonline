import axios from 'axios';

const RAW_ENV_API_URL = (import.meta.env?.VITE_API_BASE_URL || '').trim();
const API_BASE_URL = RAW_ENV_API_URL || '/api';

/**
 * True when an explicit backend API URL is configured (production VPS) or during local Vite dev.
 * On a $0 Vercel frontend-only deployment (PROD with no VITE_API_BASE_URL), this is false so the
 * browser never fires dead /api requests or logs 404/405 console errors.
 */
export const IS_BACKEND_CONFIGURED =
  Boolean(RAW_ENV_API_URL) || Boolean(import.meta.env?.DEV);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 120000,
});

function getOrCreateSessionId() {
  try {
    const key = 'epdf_anon_session_id';
    let id = localStorage.getItem(key);
    if (!id) {
      id = `anon_${crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)}`;
      localStorage.setItem(key, id);
    }
    return id;
  } catch {
    return 'anon_browser';
  }
}

async function extractApiErrorMessage(err, fallbackMsg = 'Server request failed.') {
  if (err?.response?.data instanceof Blob) {
    try {
      const text = await err.response.data.text();
      const parsed = JSON.parse(text);
      if (parsed?.error) return parsed.error;
    } catch {
      // Fallback below
    }
  }
  if (err?.response?.data?.error) {
    return err.response.data.error;
  }
  return err?.message || fallbackMsg;
}

/**
 * Calls backend POST /api/pdf/word-to-pdf when a backend API is configured and reachable.
 * Marks static-host / proxy absence (404, 405, 502, 503, 504, or HTML fallback responses)
 * with `isBackendUnavailable = true` so .docx files fall back to the browser OOXML engine.
 */
export async function convertWordToPdfApi(file, onUploadProgress) {
  if (!IS_BACKEND_CONFIGURED) {
    const offlineErr = new Error('Frontend-only mode active.');
    offlineErr.isNetworkOffline = true;
    offlineErr.isBackendUnavailable = true;
    throw offlineErr;
  }

  const formData = new FormData();
  formData.append('file', file);

  try {
    const response = await apiClient.post('/pdf/word-to-pdf', formData, {
      responseType: 'blob',
      onUploadProgress: (evt) => {
        if (onUploadProgress && evt.total) {
          onUploadProgress(Math.round((evt.loaded / evt.total) * 55));
        }
      },
    });

    const contentType = String(response.headers?.['content-type'] || '').toLowerCase();
    if (!contentType.includes('application/pdf')) {
      const htmlFallbackErr = new Error('Static host returned non-PDF response.');
      htmlFallbackErr.isBackendUnavailable = true;
      throw htmlFallbackErr;
    }

    const engine = response.headers?.['x-conversion-engine'] || 'server';
    return {
      blob: new Blob([response.data], { type: 'application/pdf' }),
      engine,
    };
  } catch (err) {
    if (err?.isBackendUnavailable) throw err;
    const status = err?.response?.status;
    const isNetworkOffline = !err?.response;
    // Vite dev proxy with stopped backend returns 500/502/504; static Vercel returns 404/405
    const isStaticOrUnreachable =
      isNetworkOffline || [404, 405, 502, 503, 504].includes(status);

    const message = await extractApiErrorMessage(err, 'Word to PDF conversion failed on server.');
    const wrapped = new Error(message);
    wrapped.isNetworkOffline = isNetworkOffline;
    wrapped.isBackendUnavailable = isStaticOrUnreachable;
    wrapped.statusCode = status;
    throw wrapped;
  }
}

/**
 * Non-blocking usage & processing history telemetry.
 * Skips network requests completely on frontend-only static deployments so DevTools stays 100% clean.
 */
export async function recordToolTelemetry({
  toolName,
  originalFileName,
  fileSize,
  outputFileSize,
  processingStatus = 'completed',
  processingMode = 'browser',
}) {
  if (!IS_BACKEND_CONFIGURED) return;

  try {
    await apiClient.post(
      '/telemetry/record',
      {
        sessionId: getOrCreateSessionId(),
        toolName,
        originalFileName,
        fileSize,
        outputFileSize,
        processingStatus,
        processingMode,
      },
      { timeout: 4000 }
    );
  } catch {
    // Intentionally silent: browser PDF operations do not depend on backend/MongoDB availability
  }
}

export async function fetchHealthStatus() {
  if (!IS_BACKEND_CONFIGURED) {
    return { success: true, mode: 'frontend-only' };
  }
  const { data } = await apiClient.get('/health');
  return data;
}

export async function submitContactInquiry(payload) {
  const formspreeUrl = (import.meta.env?.VITE_CONTACT_FORM_ENDPOINT || '').trim();
  if (formspreeUrl) {
    const { data } = await axios.post(formspreeUrl, payload, {
      headers: { Accept: 'application/json' },
      timeout: 10000,
    });
    return { success: true, mode: 'webhook', data };
  }

  if (!IS_BACKEND_CONFIGURED) {
    return { success: true, mode: 'mailto-fallback' };
  }

  const { data } = await apiClient.post('/contact', payload, { timeout: 10000 });
  return { ...data, mode: 'backend' };
}
