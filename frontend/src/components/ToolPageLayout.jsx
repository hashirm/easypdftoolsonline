import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronRight,
  ChevronDown,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import SeoHead from './SeoHead';
import ToolIcon from './ToolIcon';
import ToolCard from './ToolCard';
import AdSlot from './AdSlot';
import { getRelatedTools } from '../services/toolsCatalog';

export default function ToolPageLayout({
  tool,
  error,
  onDismissError,
  successMessage,
  isProcessing = false,
  progress = null,
  progressLabel = 'Processing your document...',
  children,
}) {
  const [openFaq, setOpenFaq] = useState(0);
  const relatedTools = getRelatedTools(tool);

  const faqStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: (tool.faqs || []).map((f) => ({
      '@type': 'Question',
      name: f.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: f.answer,
      },
    })),
  };

  return (
    <>
      <SeoHead
        title={`${tool.name} Online Free`}
        description={tool.longDescription || tool.shortDescription}
        path={tool.slug}
        structuredData={faqStructuredData}
      />

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {/* Breadcrumb */}
        <nav className="mb-6 flex items-center gap-1.5 text-xs font-medium text-slate-500" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-indigo-600">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          <Link to="/tools" className="hover:text-indigo-600">
            PDF Tools
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          <span className="font-semibold text-slate-800">{tool.name}</span>
        </nav>

        {/* Tool Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div
            className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border shadow-2xs ${tool.accentBg}`}
          >
            <ToolIcon name={tool.icon} className="h-7 w-7" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            {tool.name}
          </h1>
          <p className="mt-2.5 text-base leading-relaxed text-slate-600">
            {tool.longDescription || tool.shortDescription}
          </p>
        </div>

        {/* Main Interactive Tool Card */}
        <div className="mt-8 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-md shadow-slate-900/5 sm:p-8">
          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="mb-6 flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div>
                  <p className="font-semibold">Unable to complete operation</p>
                  <p className="mt-0.5 text-rose-700">{error}</p>
                </div>
              </div>
              {onDismissError && (
                <button
                  type="button"
                  onClick={onDismissError}
                  className="text-xs font-semibold text-rose-700 underline hover:text-rose-900"
                >
                  Dismiss
                </button>
              )}
            </div>
          )}

          {/* Success Banner */}
          {successMessage && !error && (
            <div
              role="status"
              className="mb-6 flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm font-medium text-emerald-800"
            >
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Active Progress Indicator */}
          {isProcessing && (
            <div className="mb-6 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
              <div className="flex items-center justify-between text-sm font-semibold text-indigo-900">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                  {progressLabel}
                </span>
                {typeof progress === 'number' && <span>{Math.min(100, Math.max(0, progress))}%</span>}
              </div>
              {typeof progress === 'number' && (
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-indigo-200/70">
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-200"
                    style={{ width: `${Math.min(100, Math.max(4, progress))}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {children}

          <div className="mt-6 flex items-center justify-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span>Your files are processed privately and never permanently stored.</span>
          </div>
        </div>

        <AdSlot slotId={`tool-${tool.id}`} format="horizontal" />

        {/* Instructions Section */}
        <section className="mt-14 grid grid-cols-1 gap-8 rounded-3xl border border-slate-200 bg-white p-7 sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Step-by-Step Guide
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
              How to {tool.name} Online
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Follow these quick steps to generate your output file right in your web browser.
            </p>
          </div>
          <ol className="space-y-4 lg:col-span-8">
            {(tool.steps || []).map((stepText, index) => (
              <li
                key={stepText}
                className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                  {index + 1}
                </span>
                <p className="pt-0.5 text-sm leading-relaxed text-slate-700">{stepText}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Tool-specific FAQs */}
        {tool.faqs && tool.faqs.length > 0 && (
          <section className="mt-14">
            <h2 className="text-2xl font-extrabold text-slate-900">
              {tool.name} — Frequently Asked Questions
            </h2>
            <div className="mt-6 space-y-3">
              {tool.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={faq.question}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="flex w-full items-center justify-between px-6 py-4 text-left text-sm font-semibold text-slate-900 hover:bg-slate-50 sm:text-base"
                      aria-expanded={isOpen}
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-slate-400 transition-transform ${
                          isOpen ? 'rotate-180 text-indigo-600' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-slate-100 px-6 py-4 text-sm leading-relaxed text-slate-600">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Related PDF Tools */}
        <section className="mt-14">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-extrabold text-slate-900">Related PDF Tools</h2>
            <Link to="/tools" className="text-sm font-semibold text-indigo-600 hover:text-indigo-700">
              All tools →
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
            {relatedTools.map((relTool) => (
              <ToolCard key={relTool.id} tool={relTool} />
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
