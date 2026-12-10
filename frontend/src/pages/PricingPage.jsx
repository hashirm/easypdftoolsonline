import React from 'react';
import { Link } from 'react-router-dom';
import { Check, Sparkles, Shield } from 'lucide-react';
import SeoHead from '../components/SeoHead';

export default function PricingPage() {
  return (
    <>
      <SeoHead
        title="Pricing — Free Online PDF Tools"
        description="Use all 15 PDF tools on Easy PDF Tools Online for free without creating an account. Learn about our upcoming Pro OCR & Cloud tier."
        path="/pricing"
      />

      <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Transparent & Accessible
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Simple Pricing — Free Forever Core Tools
          </h1>
          <p className="mt-3 text-base text-slate-600">
            Start merging, splitting, compressing, and converting PDFs today at $0. No credit card,
            no hidden trial traps.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2">
          {/* Free Tier */}
          <div className="flex flex-col justify-between rounded-3xl border-2 border-indigo-600 bg-white p-8 shadow-lg shadow-indigo-950/5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-900">Free Web Suite</h2>
                <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                  Available Now
                </span>
              </div>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-slate-900">$0</span>
                <span className="text-sm font-medium text-slate-500">/ forever</span>
              </div>
              <p className="mt-3 text-sm text-slate-600">
                Full access to all 15 Phase 1 & Phase 2 PDF utilities at zero cost.
              </p>

              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                {[
                  'Merge, Split, Organize, Rotate & Delete PDF Pages',
                  'Word to PDF, PDF to Word (.docx) & PDF to Text (.txt)',
                  'AES-128 Protect PDF & Authorized Password Unlock',
                  'Compress PDF with honest byte-size comparison',
                  'JPG/PNG to PDF, PDF to high-res JPG, Watermark & Page Numbers',
                  'Up to 50 MB per document • Zero watermarks • No signup required',
                ].map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              to="/tools"
              className="mt-8 block w-full rounded-xl bg-indigo-600 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-indigo-700"
            >
              Start Using Free Tools
            </Link>
          </div>

          {/* Upcoming Pro Tier */}
          <div className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-slate-50/70 p-8">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-slate-900">Pro Workspace</h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-3 py-1 text-xs font-semibold text-slate-700">
                  <Sparkles className="h-3 w-3" /> Future Pro Roadmap
                </span>
              </div>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-4xl font-extrabold text-slate-700">$6</span>
                <span className="text-sm font-medium text-slate-500">/ month (planned)</span>
              </div>
              <p className="mt-3 text-sm text-slate-600">
                Designed for heavy office workflows, OCR scanning, and ad-free cloud processing.
              </p>

              <ul className="mt-6 space-y-3 text-sm text-slate-600">
                {[
                  'Everything in the 15-tool Free Web Suite',
                  'Tesseract multi-language OCR for scanned paper PDFs',
                  'Batch cloud conversions up to 100 files at once',
                  'Larger 250 MB upload limits & ad-free workspace',
                  'Digital e-signatures & team shared templates',
                  'Optional encrypted processing history across devices',
                ].map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Shield className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              to="/contact"
              className="mt-8 block w-full rounded-xl border border-slate-300 bg-white py-3 text-center text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100"
            >
              Request Early Access
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
