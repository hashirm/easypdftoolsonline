import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, Zap, Lock } from 'lucide-react';
import { ALL_TOOLS } from '../services/toolsCatalog';

export default function Footer({ onOpenCookiePreferences }) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 bg-white text-slate-600">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          {/* Brand Column */}
          <div className="md:col-span-1">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
                <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                  <path d="M6 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6H6zm7 1.5L18.5 9H13V3.5z" />
                </svg>
              </div>
              <span className="text-base font-extrabold text-slate-900">
                Easy PDF Tools Online
              </span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-slate-500">
              Fast, reliable, and privacy-first PDF utilities right in your browser. Merge, split,
              compress, convert, and edit PDF files without hassle.
            </p>
            <div className="mt-4 flex flex-wrap gap-3 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3.5 w-3.5 text-emerald-600" /> Local Processing
              </span>
              <span className="inline-flex items-center gap-1">
                <Zap className="h-3.5 w-3.5 text-amber-500" /> Zero Watermarks
              </span>
            </div>
          </div>

          {/* Popular & Convert Tools */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Convert & Compress
            </h3>
            <ul className="mt-4 space-y-2 text-sm">
              {ALL_TOOLS.filter((t) => t.category === 'convert' || t.category === 'optimize').map(
                (tool) => (
                  <li key={tool.id}>
                    <Link to={tool.slug} className="transition-colors hover:text-indigo-600">
                      {tool.name}
                    </Link>
                  </li>
                )
              )}
            </ul>
          </div>

          {/* Organize, Edit & Security Tools */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Organize & Security
            </h3>
            <ul className="mt-4 space-y-2 text-sm">
              {ALL_TOOLS.filter((t) => t.category === 'organize' || t.category === 'edit')
                .slice(0, 7)
                .map((tool) => (
                  <li key={tool.id}>
                    <Link to={tool.slug} className="transition-colors hover:text-indigo-600">
                      {tool.name}
                    </Link>
                  </li>
                ))}
              <li>
                <Link to="/tools" className="font-medium text-indigo-600 hover:text-indigo-700">
                  Browse All {ALL_TOOLS.length} PDF Tools →
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Legal */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Resources & Legal
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link
                  to="/ai-tools"
                  className="font-semibold text-violet-600 transition-colors hover:text-violet-700"
                >
                  AI Powered PDF Tools
                </Link>
              </li>
              <li>
                <Link to="/guides" className="transition-colors hover:text-indigo-600">
                  PDF Guides & Tutorials
                </Link>
              </li>
              <li>
                <Link to="/about" className="transition-colors hover:text-indigo-600">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="transition-colors hover:text-indigo-600">
                  Pricing
                </Link>
              </li>
              <li>
                <Link to="/contact" className="transition-colors hover:text-indigo-600">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="transition-colors hover:text-indigo-600">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="transition-colors hover:text-indigo-600">
                  Terms of Service
                </Link>
              </li>
              {onOpenCookiePreferences && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenCookiePreferences}
                    className="text-left transition-colors hover:text-indigo-600"
                  >
                    Cookie Preferences
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-100 pt-8 text-xs text-slate-500 sm:flex-row">
          <p>© {currentYear} Easy PDF Tools Online. All rights reserved.</p>
          <div className="flex items-center gap-1.5">
            <Shield className="h-4 w-4 text-indigo-600" />
            <span>Files processed in-browser stay on your device; server uploads auto-delete within 15 minutes.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
