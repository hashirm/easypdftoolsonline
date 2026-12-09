import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { X, ShieldCheck, CheckCircle2 } from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { AdSenseScriptLoader } from '../components/AdSlot';
import CookieConsentBanner, {
  getStoredCookieConsent,
  setStoredCookieConsent,
} from '../components/CookieConsentBanner';

export default function MainLayout() {
  const [authModalMode, setAuthModalMode] = useState(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authSubmitted, setAuthSubmitted] = useState(false);
  const [cookieConsent, setCookieConsent] = useState(() => getStoredCookieConsent());
  const [cookieBannerOpen, setCookieBannerOpen] = useState(() => !getStoredCookieConsent());
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);

  const handleCloseModal = () => {
    setAuthModalMode(null);
    setAuthSubmitted(false);
    setAuthEmail('');
  };

  const handleSelectCookieConsent = (choice) => {
    setStoredCookieConsent(choice);
    setCookieConsent(choice);
    setCookieBannerOpen(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <AdSenseScriptLoader consentMode={cookieConsent || 'undecided'} />
      <Header onOpenAuthModal={(mode) => setAuthModalMode(mode)} />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer onOpenCookiePreferences={() => setCookieBannerOpen(true)} />

      <CookieConsentBanner
        visible={cookieBannerOpen}
        onSelectConsent={handleSelectCookieConsent}
      />

      {/* Optional Login / Sign Up Modal (Anonymous-first design) */}
      {authModalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={handleCloseModal}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close dialog"
            >
              <X className="h-5 w-5" />
            </button>

            {authSubmitted ? (
              <div className="py-4 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">All 15 Tools Are Unlocked!</h2>
                <p className="mt-2 text-sm text-slate-600">
                  All 15 PDF utilities on <strong>Easy PDF Tools Online</strong> are 100% free to
                  use without creating an account. Cloud workspace accounts will launch alongside
                  upcoming Pro OCR features.
                </p>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="mt-5 w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Continue Using Free PDF Tools
                </button>
              </div>
            ) : (
              <>
                <div className="mb-5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" /> Free Access Active
                  </span>
                  <h2 id="auth-modal-title" className="mt-2 text-xl font-bold text-slate-900">
                    {authModalMode === 'login' ? 'Welcome Back' : 'Create Optional Account'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    No account is required to merge, split, compress, convert, protect, or edit
                    PDFs. Join our early access list for cloud history and batch Pro tools.
                  </p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setAuthSubmitted(true);
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
                  >
                    {authModalMode === 'login' ? 'Continue' : 'Notify Me When Accounts Launch'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
