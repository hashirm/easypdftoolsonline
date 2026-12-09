import React from 'react';
import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';

export const COOKIE_CONSENT_KEY = 'epdf_cookie_consent_v1';

export function getStoredCookieConsent() {
  try {
    return localStorage.getItem(COOKIE_CONSENT_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredCookieConsent(value) {
  try {
    localStorage.setItem(COOKIE_CONSENT_KEY, value);
  } catch {
    // Ignore storage errors in restricted private browsing modes
  }
}

export default function CookieConsentBanner({ visible, onSelectConsent }) {
  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Cookie and Privacy Preferences"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 p-4 shadow-2xl shadow-slate-900/15 backdrop-blur-md sm:px-6"
    >
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3 text-xs leading-relaxed text-slate-600">
          <Shield className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
          <p>
            <strong className="font-bold text-slate-900">Privacy & Cookie Notice:</strong> We use
            essential local storage to keep our PDF tools working smoothly and, when enabled,
            third-party cookies (such as Google AdSense) to support free access through relevant
            ads. Your uploaded documents are never used for ad targeting. Read our{' '}
            <Link to="/privacy-policy" className="font-semibold text-indigo-600 underline hover:text-indigo-700">
              Privacy Policy
            </Link>{' '}
            for details and opt-out controls.
          </p>
        </div>

        <div className="flex w-full shrink-0 items-center justify-end gap-2.5 sm:w-auto">
          <button
            type="button"
            onClick={() => onSelectConsent('essential')}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 sm:flex-initial"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => onSelectConsent('all')}
            className="flex-1 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-indigo-700 sm:flex-initial"
          >
            Accept All
          </button>
        </div>
      </div>
    </div>
  );
}
