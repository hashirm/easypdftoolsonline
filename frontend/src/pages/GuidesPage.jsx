import React from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Minimize2,
  Lock,
  FileType2,
  Layers,
  ShieldCheck,
  ArrowRight,
  Clock,
} from 'lucide-react';
import SeoHead from '../components/SeoHead';

export const PDF_GUIDES = [
  {
    id: 'reduce-pdf-size-without-losing-quality',
    category: 'Optimization',
    readTime: '4 min read',
    Icon: Minimize2,
    accent: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    title: 'How to Reduce PDF File Size Without Blurring Text or Charts',
    summary:
      'Understand why some PDFs balloon past 25 MB and how to pick between lossless object-stream packing and DPI downsampling for crisp results.',
    paragraphs: [
      'Not all large PDF files are heavy for the same reason. Digitally exported reports from Word, Excel, or LaTeX frequently carry uncompressed cross-reference tables, embedded font duplicates, and verbose document metadata while their actual text and vector lines occupy only kilobytes. Applying aggressive image rasterization to a text-only contract unnecessarily converts sharp vector letters into soft pixels.',
      'By contrast, smartphone camera scans and office flatbed scans store every page as a full-bleed 300 to 600 DPI photograph. On those scan-heavy PDFs, lossless stream cleanup barely moves the needle because JPEG streams are already entropy-coded—downsampling page imagery to 144 DPI (Balanced) or 105 DPI (Strong) routinely cuts file size by 50% to 80% while keeping printed text completely legible.',
      'Best workflow: always test Lossless Structure Cleanup first when your PDF contains selectable text. If you still need to fit under a strict 2 MB university, visa, or government upload cap, switch to Balanced Compression and compare the exact before-and-after byte figures shown on screen.',
    ],
    relatedLinks: [
      { label: 'Compress PDF', to: '/compress-pdf' },
      { label: 'Delete Unneeded Pages', to: '/delete-pdf-pages' },
    ],
  },
  {
    id: 'aes-password-protection-best-practices',
    category: 'Document Security',
    readTime: '5 min read',
    Icon: Lock,
    accent: 'bg-amber-50 text-amber-700 border-amber-100',
    title: 'Securing Confidential Contracts & Tax Records with AES PDF Encryption',
    summary:
      'Learn how ISO 32000-1 AES-128 PDF encryption protects sensitive files in transit, the difference between Open and Owner passwords, and safe key-sharing habits.',
    paragraphs: [
      'Standard email attachments travel across multiple mail relays and sit indefinitely inside cloud inboxes. Whenever you send tax returns, payroll statements, medical records, or signed NDAs, encrypting the PDF itself ensures the file remains unreadable even if an email thread is forwarded or an inbox is compromised.',
      'The PDF specification defines two distinct credential levels: a Document Open Password (User Password) and a Permissions Password (Owner Password). Setting an Open Password encrypts every content stream and string inside the PDF with an AES key derived from your passphrase—no PDF reader can render a single word without it. An Owner Password governs viewer restrictions such as printing, copying text, or modifying pages.',
      'For maximum security, choose an Open Password of at least 10 mixed characters, encrypt the file locally inside your browser so neither the plaintext PDF nor the passphrase leaves your device, and deliver the password through a separate communication channel (such as SMS or Signal) rather than inside the same email.',
    ],
    relatedLinks: [
      { label: 'Protect PDF with AES-128', to: '/protect-pdf' },
      { label: 'Authorized Unlock PDF', to: '/unlock-pdf' },
      { label: 'Stamp Confidential Watermark', to: '/watermark-pdf' },
    ],
  },
  {
    id: 'converting-between-word-and-pdf-cleanly',
    category: 'File Conversion',
    readTime: '4 min read',
    Icon: FileType2,
    accent: 'bg-blue-50 text-blue-600 border-blue-100',
    title: 'Converting Between Word (.docx) and PDF Without Breaking Formatting',
    summary:
      'Why Word and PDF store documents fundamentally differently, and practical tips for clean round-trip conversions of resumes, proposals, and reports.',
    paragraphs: [
      'Microsoft Word (.docx) is a reflowable markup format: paragraphs, headings, and tables adjust dynamically to the reader’s installed fonts, printer drivers, and margin defaults. PDF, by contrast, is a fixed-layout page description format where every glyph is pinned to exact (X, Y) coordinates in points (1/72 of an inch).',
      'When converting Word to PDF for final distribution, use standard cross-platform typefaces, anchor images inline rather than floating behind text, and inspect page breaks so tables do not split awkwardly across sheets. Server-side LibreOffice Writer rendering locks those styles into a self-contained PDF that looks identical on macOS, Windows, iOS, and Android.',
      'When going in reverse—converting PDF back to editable Word (.docx)—start from a digitally generated PDF containing selectable text rather than a flat camera scan. Choose "Continuous Flowing Text" if you plan to heavily rewrite paragraphs, or "Preserve PDF Page Breaks" when making quick date and clause edits to a multi-page agreement.',
    ],
    relatedLinks: [
      { label: 'Word to PDF', to: '/word-to-pdf' },
      { label: 'PDF to Word (.docx)', to: '/pdf-to-word' },
      { label: 'PDF to Plain Text (.txt)', to: '/pdf-to-text' },
    ],
  },
  {
    id: 'assembling-professional-multi-document-packets',
    category: 'Organization',
    readTime: '4 min read',
    Icon: Layers,
    accent: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    title: 'How to Assemble Polished Job, Visa, and Legal Submission Packets',
    summary:
      'A step-by-step sequence for combining PDFs, smartphone receipt photos, rotated scans, and clean footer numbering into one submission-ready file.',
    paragraphs: [
      'Official application portals—whether for graduate school admissions, embassy visa applications, mortgage underwriting, or court filings—frequently require uploading one single PDF file containing heterogeneous records: a typed cover letter, scanned ID cards, PNG screenshots, and multi-page bank statements.',
      'Follow a clean four-stage assembly pipeline to avoid messy results: First, convert any loose JPG or PNG photos into A4 or US Letter PDFs using JPG to PDF so page widths match your text documents. Second, unlock any password-locked bank statements you are authorized to include. Third, bring all files together in Organize PDF (or Merge PDF) to arrange exact page order, rotate sideways scans upright, and delete trailing blank sheets.',
      'Finally, run PDF Page Numbers as your very last step—enabling "Skip First Page" if you included a title cover—so every exhibit carries continuous "Page X of Y" footer numbering from start to finish.',
    ],
    relatedLinks: [
      { label: 'Organize PDF Workspace', to: '/organize-pdf' },
      { label: 'Merge PDF Files', to: '/merge-pdf' },
      { label: 'Add PDF Page Numbers', to: '/pdf-page-numbers' },
      { label: 'JPG to PDF', to: '/jpg-to-pdf' },
    ],
  },
  {
    id: 'browser-side-vs-server-side-pdf-privacy',
    category: 'Privacy & Architecture',
    readTime: '3 min read',
    Icon: ShieldCheck,
    accent: 'bg-teal-50 text-teal-600 border-teal-100',
    title: 'Browser-Side vs. Server-Side PDF Processing: How Your Files Stay Private',
    summary:
      'How modern browser WebAssembly, HTML5 Canvas, and WebCrypto allow complex PDF editing locally on your device without unnecessary cloud uploads.',
    paragraphs: [
      'Historically, web browsers could barely display a PDF without third-party plugins, forcing every online PDF website to upload your files to remote servers even to rotate a page 90 degrees. Today, standards-compliant JavaScript and WebAssembly libraries (`pdf-lib`, Mozilla `PDF.js`, and the browser WebCrypto API) execute directly inside your device’s sandboxed tab memory.',
      'Local browser execution delivers two major wins simultaneously: speed and privacy. Merging ten megabytes of contracts locally takes milliseconds because zero bytes travel over your upload connection, and sensitive client data never touches external storage.',
      'Server-side processing still shines when native desktop suites—like headless LibreOffice Writer for complex binary Word documents—provide superior print fidelity. For those operations, look for platforms that isolate uploads with randomized UUID filenames, skip database binary storage, and purge temporary disk/RAM files immediately after delivering your converted download.',
    ],
    relatedLinks: [
      { label: 'Explore All 15 PDF Tools', to: '/tools' },
      { label: 'Read Our Privacy Policy', to: '/privacy-policy' },
    ],
  },
];

export default function GuidesPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'PDF Guides, Workflows & Security Tutorials — Easy PDF Tools Online',
    url: 'https://easypdftoolsonline.com/guides',
    description:
      'Practical tutorials and best practices for compressing PDFs, encrypting sensitive contracts with AES-128, converting between Word and PDF, and assembling professional document packets.',
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: PDF_GUIDES.map((g, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: g.title,
        url: `https://easypdftoolsonline.com/guides#${g.id}`,
      })),
    },
  };

  return (
    <>
      <SeoHead
        title="PDF Guides, Tutorials & Best Practices"
        description="Learn how to compress PDFs without losing text sharpness, protect confidential files with AES-128 passwords, convert Word and PDF cleanly, and organize multi-file packets."
        path="/guides"
        structuredData={structuredData}
      />

      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        {/* Header */}
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Knowledge Base & Document Workflows</span>
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            PDF Guides, Tutorials & Best Practices
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Practical, step-by-step guides to help you optimize file sizes, protect confidential
            records, preserve formatting between Word and PDF, and assemble clean multi-page
            submissions.
          </p>
        </div>

        {/* Quick Table of Contents */}
        <nav
          aria-label="Guide topics"
          className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
        >
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            In This Guide Hub
          </span>
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PDF_GUIDES.map((guide) => (
              <li key={guide.id}>
                <a
                  href={`#${guide.id}`}
                  className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-indigo-600"
                >
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                  <span className="line-clamp-1">{guide.title}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Full In-Depth Guide Articles */}
        <div className="mt-10 space-y-10">
          {PDF_GUIDES.map(({ id, category, readTime, Icon, accent, title, summary, paragraphs, relatedLinks }) => (
            <article
              key={id}
              id={id}
              className="scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-7 shadow-2xs sm:p-10"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border ${accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                    {category}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                  <Clock className="h-3.5 w-3.5" />
                  {readTime}
                </span>
              </div>

              <h2 className="mt-5 text-2xl font-extrabold tracking-tight text-slate-900">
                {title}
              </h2>
              <p className="mt-2 text-sm font-medium text-indigo-700">{summary}</p>

              <div className="mt-5 space-y-4 text-sm leading-relaxed text-slate-600 sm:text-base">
                {paragraphs.map((p) => (
                  <p key={p.slice(0, 40)}>{p}</p>
                ))}
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Try the tools:
                </span>
                {relatedLinks.map((lnk) => (
                  <Link
                    key={lnk.to}
                    to={lnk.to}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/60 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
                  >
                    {lnk.label}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}
