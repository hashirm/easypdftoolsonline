import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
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

/**
 * Non-blocking usage & processing history telemetry.
 * Never blocks browser-side PDF tools if backend or MongoDB is offline.
 */
export async function recordToolTelemetry({
  toolName,
  originalFileName,
  fileSize,
  outputFileSize,
  processingStatus = 'completed',
  processingMode = 'browser',
}) {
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
  const { data } = await apiClient.get('/health');
  return data;
}
