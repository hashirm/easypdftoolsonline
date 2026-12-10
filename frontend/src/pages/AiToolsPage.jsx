import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ShieldCheck, Cpu, ArrowRight, CheckCircle2 } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import ToolCard from '../components/ToolCard';
import AdSlot from '../components/AdSlot';
import { AI_POWERED_TOOLS } from '../services/toolsCatalog';

export default function AiToolsPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'AI Powered PDF Tools — Easy PDF Tools Online',
    url: 'https://easypdftoolsonline.com/ai-tools',
    description:
      'Summarize long PDFs, chat with your documents, translate PDFs into 25+ languages, run AI Vision OCR on scanned files, and extract PDF tables into Excel (.xlsx).',
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: AI_POWERED_TOOLS.map((tool, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: tool.name,
        url: `https://easypdftoolsonline.com${tool.slug}`,
      })),
    },
  };

  return (
    <>
      <SeoHead
        title="AI Powered PDF Tools — Summarize, Chat, Translate, OCR & Excel"
        description="Free AI-powered PDF utilities: summarize long reports, chat with PDF documents, translate across 25+ languages, run AI OCR on scanned PDFs, and extract tables into Excel (.xlsx)."
        path="/ai-tools"
        structuredData={structuredData}
      />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-violet-50/80 via-indigo-50/40 to-white py-14 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white px-3.5 py-1.5 text-xs font-bold text-violet-700 shadow-2xs">
            <Sparkles className="h-3.5 w-3.5 text-violet-600" />
            <span>Intelligent Document Suite • Zero Account Required</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            AI Powered{' '}
            <span className="bg-gradient-to-r from-violet-600 to-indigo-600 bg-clip-text text-transparent">
              PDF Tools
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Turn static PDFs into interactive knowledge. Summarize 80-page reports in seconds, ask
            questions with page citations, translate across 25+ languages, transcribe scanned paper
            via AI OCR, and extract tables into formula-ready Excel workbooks.
          </p>
        </div>
      </section>

      {/* 5 AI Tools Grid */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {AI_POWERED_TOOLS.map((tool) => (
            <ToolCard key={tool.id} tool={tool} />
          ))}
        </div>

        <AdSlot slotId="ai-tools-hub" format="horizontal" />

        {/* Architecture & Privacy Section */}
        <div className="mt-14 grid grid-cols-1 gap-8 rounded-3xl border border-slate-200 bg-white p-7 sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span className="text-xs font-bold uppercase tracking-widest text-violet-600">
              Hybrid Local + Cloud Intelligence
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-slate-900">
              How Our AI PDF Tools Protect Your Accuracy and Privacy
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Every AI tool on Easy PDF Tools Online starts by parsing and indexing pages locally
              inside your browser so only relevant excerpts are processed—and tools like PDF to
              Excel run 100% on your device by default.
            </p>
            <div className="mt-6">
              <Link
                to="/tools"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Explore all 20 PDF utilities
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
              <ShieldCheck className="h-6 w-6 text-emerald-600" />
              <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                Zero Permanent Document Storage
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Uploaded PDFs are read in browser memory and never archived inside a database or
                public cloud bucket.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
              <CheckCircle2 className="h-6 w-6 text-violet-600" />
              <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                Page-Cited Verification
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Summaries and Chat answers cite <code>[Page X]</code> numbers so you can audit every
                claim against the original PDF.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5 sm:col-span-2">
              <Cpu className="h-6 w-6 text-indigo-600" />
              <h3 className="mt-2.5 text-sm font-bold text-slate-900">
                Built-In Local Fallbacks + Multimodal Vision
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Geometric table extraction (.xlsx), TF-IDF sentence ranking, and BM25 passage
                retrieval run directly in your browser, pairing seamlessly with Google Gemini Flash
                for multilingual translation and scanned document Vision OCR.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
