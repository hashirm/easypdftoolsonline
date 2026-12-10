import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  ShieldCheck,
  Zap,
  Globe,
  CheckCircle2,
  ChevronDown,
  ArrowRight,
  UploadCloud,
  Sliders,
  Download,
  Sparkles,
} from 'lucide-react';
import SeoHead from '../components/SeoHead';
import ToolCard from '../components/ToolCard';
import ToolIcon from '../components/ToolIcon';
import AdSlot from '../components/AdSlot';
import {
  ALL_TOOLS,
  PHASE_2_ROADMAP_TOOLS,
  TOOL_CATEGORIES,
} from '../services/toolsCatalog';

const HOMEPAGE_FAQS = [
  {
    question: 'Is Easy PDF Tools Online completely free to use?',
    answer:
      'Yes! All 15 PDF utilities—including Merge, Split, Compress, Word to PDF, PDF to Word, Protect, Unlock, Organize, Page Numbers, PDF to Text, JPG conversions, Rotate, Delete Pages, and Watermark—are free to use with no branding watermarks and no mandatory registration.',
  },
  {
    question: 'How secure are my PDF documents?',
    answer:
      'Privacy comes first. Essential page operations and conversions execute directly inside your browser using modern WebAssembly and JavaScript PDF engines, meaning your sensitive contracts and invoices stay on your device. Any temporary backend file uploads are isolated and automatically purged within 15 minutes.',
  },
  {
    question: 'Does Easy PDF Tools Online work on Mac, Windows, iOS, and Android?',
    answer:
      'Yes. Because Easy PDF Tools Online runs inside any modern web browser, it works identically across macOS, Windows, Linux, iPhones, iPads, and Android smartphones without installing desktop software.',
  },
  {
    question: 'Are there file size limits?',
    answer:
      'You can process PDFs and image batches up to 50 MB per file cleanly in your browser or through our API, covering the vast majority of reports, e-books, scanned forms, and slide decks.',
  },
  {
    question: 'Will my merged or rotated PDFs lose text quality?',
    answer:
      'No. Page-level operations like Merge, Split, Rotate, Delete Pages, and Watermark manipulate PDF structure directly without re-rasterizing selectable text or vector graphics.',
  },
];

export default function HomePage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [openFaqIndex, setOpenFaqIndex] = useState(0);

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_TOOLS.filter((tool) => {
      const matchesCat = activeCategory === 'all' || tool.category === activeCategory;
      const matchesQuery =
        !q ||
        tool.name.toLowerCase().includes(q) ||
        tool.shortDescription.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [searchQuery, activeCategory]);

  const popularTools = useMemo(() => ALL_TOOLS.filter((t) => t.popular), []);

  const homeStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Easy PDF Tools Online',
    url: 'https://easypdftoolsonline.com/',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'All',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    description:
      'Convert, compress, merge, split, and edit PDF files online. Fast, simple, and free.',
  };

  return (
    <>
      <SeoHead
        title="Every PDF Tool You Need in One Place"
        description="Convert, compress, merge, split, and edit PDF files online. Fast, simple, and free PDF utilities directly in your browser."
        path="/"
        structuredData={homeStructuredData}
      />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-indigo-50/70 via-white to-white pb-16 pt-14 sm:pb-20 sm:pt-20">
        <div
          className="pointer-events-none absolute inset-x-0 -top-24 flex justify-center overflow-hidden blur-3xl"
          aria-hidden="true"
        >
          <div className="h-64 w-[38rem] rounded-full bg-gradient-to-tr from-indigo-200/60 via-violet-200/50 to-sky-200/50" />
        </div>

        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 shadow-2xs">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            <span>100% Free • Privacy-First Browser Processing • No Account Required</span>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
            Every PDF Tool You Need in{' '}
            <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
              One Place
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl">
            Convert, compress, merge, split, and edit PDF files online. Fast, simple, and free.
          </p>

          {/* Prominent Search Field */}
          <div className="mx-auto mt-8 max-w-xl">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-4 h-5 w-5 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search PDF tools (e.g., Merge, Compress, JPG to PDF, Watermark)..."
                aria-label="Search PDF tools"
                className="w-full rounded-2xl border border-slate-300 bg-white py-4 pl-12 pr-4 text-sm text-slate-900 shadow-md shadow-slate-900/5 transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 sm:text-base"
              />
            </div>

            {/* Quick Popular Pills */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="font-medium text-slate-400">Popular:</span>
              {popularTools.slice(0, 4).map((tool) => (
                <Link
                  key={tool.id}
                  to={tool.slug}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 font-medium text-slate-600 transition-colors hover:border-indigo-300 hover:text-indigo-600"
                >
                  {tool.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* PDF Tools Grid Section */}
      <section id="pdf-tools" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Essential PDF Tools
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Select a tool below to start working with your documents right away.
            </p>
          </div>

          {/* Category Tabs */}
          <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-200/60 p-1">
            {TOOL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                  activeCategory === cat.id
                    ? 'bg-white text-indigo-600 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {filteredTools.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-base font-semibold text-slate-800">
              No PDF tools matched "{searchQuery}"
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Try clearing your search filter or switching to "All Tools".
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setActiveCategory('all');
              }}
              className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {filteredTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} />
            ))}
          </div>
        )}

        <AdSlot slotId="home-below-tools" format="horizontal" />
      </section>

      {/* How It Works Section */}
      <section className="border-y border-slate-200/80 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Simple 3-Step Workflow
            </span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              How It Works
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Process any PDF document in seconds without complicated software installations.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
            {[
              {
                step: '01',
                title: 'Choose & Upload Your File',
                description:
                  'Pick the PDF tool you need and drag your PDF or images directly into the upload dropzone.',
                Icon: UploadCloud,
              },
              {
                step: '02',
                title: 'Customize & Process Instantly',
                description:
                  'Reorder pages, adjust compression or watermark styles, and process files right inside your browser.',
                Icon: Sliders,
              },
              {
                step: '03',
                title: 'Download Clean Output',
                description:
                  'Save your finished PDF or ZIP archive immediately—zero watermarks, zero sign-up walls.',
                Icon: Download,
              },
            ].map(({ step, title, description, Icon }) => (
              <div
                key={step}
                className="relative rounded-2xl border border-slate-200/80 bg-slate-50/60 p-7"
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="text-3xl font-black text-slate-200">{step}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Built for Speed & Trust
            </span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
              Why Choose Easy PDF Tools Online?
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              We designed Easy PDF Tools Online to eliminate clunky desktop suites, hidden paywalls,
              and unnecessary server uploads for everyday document tasks.
            </p>
            <div className="mt-6">
              <Link
                to="/tools"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-indigo-700"
              >
                Explore All Tools
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-7">
            {[
              {
                title: 'Privacy-First Local Engine',
                desc: 'Core PDF operations run locally in your browser memory so sensitive documents stay private.',
                Icon: ShieldCheck,
                color: 'bg-emerald-50 text-emerald-600',
              },
              {
                title: 'Lightning-Fast Execution',
                desc: 'Skip long upload and download queues—merge, rotate, or split multi-page files in milliseconds.',
                Icon: Zap,
                color: 'bg-amber-50 text-amber-600',
              },
              {
                title: 'Works on Any Device',
                desc: 'Responsive interface tailored for desktop monitors, laptops, tablets, and mobile browsers.',
                Icon: Globe,
                color: 'bg-sky-50 text-sky-600',
              },
              {
                title: 'Honest, Transparent Output',
                desc: 'Real byte-size comparisons, genuine PDF output files, and zero forced branding watermarks.',
                Icon: CheckCircle2,
                color: 'bg-indigo-50 text-indigo-600',
              },
            ].map(({ title, desc, Icon, color }) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs"
              >
                <div className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl ${color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Popular PDF Tools Highlight + Phase 2 Roadmap */}
      <section className="border-t border-slate-200/80 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                Most Used Daily
              </span>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                Popular PDF Tools
              </h2>
            </div>
            <Link
              to="/tools"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View full directory →
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {popularTools.map((tool) => (
              <Link
                key={tool.id}
                to={tool.slug}
                className="group flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-4 transition-all hover:border-indigo-300 hover:bg-white hover:shadow-md"
              >
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${tool.accentBg}`}
                >
                  <ToolIcon name={tool.icon} className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-indigo-600">
                    {tool.name}
                  </h3>
                  <p className="truncate text-xs text-slate-500">{tool.shortDescription}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-indigo-600" />
              </Link>
            ))}
          </div>

          {/* Transparent Upcoming Tools Section (only shown if roadmap items exist) */}
          {PHASE_2_ROADMAP_TOOLS.length > 0 && (
            <div className="mt-14">
              <h3 className="text-base font-bold text-slate-800">
                Upcoming Tools (In Development)
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                We only activate tools once they are 100% tested and verified:
              </p>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {PHASE_2_ROADMAP_TOOLS.slice(0, 4).map((tool) => (
                  <ToolCard key={tool.id} tool={tool} />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Got Questions?
          </span>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="mt-10 space-y-3">
          {HOMEPAGE_FAQS.map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div
                key={faq.question}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                  className="flex w-full items-center justify-between px-6 py-4 text-left text-base font-semibold text-slate-900 hover:bg-slate-50/80"
                  aria-expanded={isOpen}
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-slate-400 transition-transform duration-200 ${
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
    </>
  );
}
