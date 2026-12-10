import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  FileText,
  Trash2,
  Copy,
  Check,
  Download,
  RefreshCw,
  KeyRound,
  ChevronDown,
} from 'lucide-react';
import ToolPageLayout from '../components/ToolPageLayout';
import FileDropzone from '../components/FileDropzone';
import { getToolById } from '../services/toolsCatalog';
import {
  validateUploadedFile,
  formatBytes,
  sanitizeBaseName,
  triggerBlobDownload,
} from '../services/fileValidation';
import { getPdfPageCount } from '../services/pdfPreviewService';
import { summarizePdfWithAi } from '../services/aiService';
import {
  exportTextDocumentAsPdf,
  exportTextDocumentAsDocx,
} from '../utils/localNlpEngine';
import { recordToolTelemetry } from '../services/api';

export default function AiPdfSummarizerTool() {
  const tool = getToolById('ai-pdf-summarizer');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [style, setStyle] = useState('executive');
  const [length, setLength] = useState('balanced');
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [sessionApiKey, setSessionApiKey] = useState(
    () => sessionStorage.getItem('epdf_gemini_session_key') || ''
  );
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const handleFileSelected = async ([selected]) => {
    if (!selected) return;
    setError('');
    setResult(null);
    setCopied(false);

    const check = await validateUploadedFile(selected, 'pdf');
    if (!check.valid) {
      setError(check.error);
      return;
    }

    try {
      const count = await getPdfPageCount(selected);
      setFile(selected);
      setPageCount(count);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveSessionKey = (val) => {
    setSessionApiKey(val);
    try {
      if (val.trim()) sessionStorage.setItem('epdf_gemini_session_key', val.trim());
      else sessionStorage.removeItem('epdf_gemini_session_key');
    } catch {
      // Ignore storage errors
    }
  };

  const handleSummarize = async () => {
    if (!file) return;
    setError('');
    setCopied(false);
    setIsProcessing(true);
    setProgress(12);

    try {
      const out = await summarizePdfWithAi(
        file,
        {
          style,
          length,
          sessionApiKey,
        },
        setProgress
      );

      setResult(out);
      recordToolTelemetry({
        toolName: 'ai-pdf-summarizer',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: out.summaryText.length,
      });
    } catch (err) {
      setError(err.message || 'Failed to summarize PDF document.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.summaryText) return;
    try {
      await navigator.clipboard.writeText(result.summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Clipboard access was blocked by your browser. Use the download buttons below.');
    }
  };

  const handleDownloadPdf = async () => {
    if (!result?.summaryText || !file) return;
    const base = sanitizeBaseName(file.name);
    const pdfBlob = await exportTextDocumentAsPdf(
      `AI Summary - ${file.name}`,
      result.summaryText
    );
    triggerBlobDownload(pdfBlob, `${base}-summary.pdf`);
  };

  const handleDownloadDocx = async () => {
    if (!result?.summaryText || !file) return;
    const base = sanitizeBaseName(file.name);
    const docxBlob = await exportTextDocumentAsDocx(
      `AI Summary - ${file.name}`,
      result.summaryText
    );
    triggerBlobDownload(docxBlob, `${base}-summary.docx`);
  };

  const handleDownloadTxt = () => {
    if (!result?.summaryText || !file) return;
    const base = sanitizeBaseName(file.name);
    const txtBlob = new Blob([result.summaryText], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(txtBlob, `${base}-summary.txt`);
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setResult(null);
    setError('');
    setCopied(false);
    setProgress(0);
  };

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isProcessing}
      progress={progress}
      progressLabel="Analyzing PDF pages and generating structured summary..."
    >
      {result ? (
        <div className="space-y-5">
          {/* Header Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50/70 px-5 py-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Document Summary Ready
              </h2>
              <p className="text-xs text-slate-600">
                Summarized {result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'} from &ldquo;{file?.name}&rdquo;
              </p>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-white px-3 py-1 text-xs font-semibold text-violet-700">
              <Sparkles className="h-3.5 w-3.5" />
              {result.usedFallback
                ? 'Local Extractive NLP Engine'
                : 'Google Gemini Generative AI'}
            </span>
          </div>

          {result.usedFallback && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900">
              Generated locally using TF-IDF extractive sentence ranking. For full generative AI
              synthesis, configure <code>GEMINI_API_KEY</code> on Vercel or add a free session key
              below.
            </div>
          )}

          {/* Summary Content Box */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5">
            <div className="mb-3 flex items-center justify-between border-b border-slate-200/80 pb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Structured Takeaways & Page Citations
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Summary</span>
                  </>
                )}
              </button>
            </div>

            <div className="max-h-[460px] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
              {result.summaryText}
            </div>
          </div>

          {/* Export & Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Summarize Another PDF
              </button>
              <Link
                to="/chat-with-pdf"
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                Ask Follow-Up Questions in Chat →
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                .TXT
              </button>
              <button
                type="button"
                onClick={handleDownloadDocx}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Word (.DOCX)
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-2xs hover:bg-violet-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download Summary PDF
              </button>
            </div>
          </div>
        </div>
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a PDF report, paper, or contract to summarize"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          {/* File Card */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-violet-600" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{file.name}</p>
                <p className="text-xs text-slate-500">
                  {pageCount} {pageCount === 1 ? 'page' : 'pages'} • {formatBytes(file.size)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          </div>

          {/* Summary Style & Length Options */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Summary Format
              </label>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-violet-600 focus:outline-none"
              >
                <option value="executive">Executive Overview + Key Takeaways</option>
                <option value="bullets">High-Signal Bullet Points</option>
                <option value="sections">Section-by-Section / Page Breakdown</option>
                <option value="study">Academic & Exam Study Notes</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Detail Depth
              </label>
              <select
                value={length}
                onChange={(e) => setLength(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-violet-600 focus:outline-none"
              >
                <option value="concise">Concise (1-Minute Quick Read)</option>
                <option value="balanced">Balanced (Recommended)</option>
                <option value="comprehensive">Comprehensive Deep Dive</option>
              </select>
            </div>
          </div>

          {/* Optional Bring-Your-Own Session API Key */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70">
            <button
              type="button"
              onClick={() => setShowKeyInput((prev) => !prev)}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              <span className="inline-flex items-center gap-2">
                <KeyRound className="h-3.5 w-3.5 text-violet-600" />
                Optional: Use your own free Google Gemini API Key (session-only)
              </span>
              <ChevronDown
                className={`h-4 w-4 text-slate-400 transition-transform ${
                  showKeyInput ? 'rotate-180 text-violet-600' : ''
                }`}
              />
            </button>
            {showKeyInput && (
              <div className="border-t border-slate-200 px-4 py-3.5">
                <input
                  type="password"
                  value={sessionApiKey}
                  onChange={(e) => handleSaveSessionKey(e.target.value)}
                  placeholder="AIzaSy... (Leave blank to use server AI or local NLP fallback)"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs focus:border-violet-600 focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Stored only in your current browser tab session. Get a free key anytime at{' '}
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-violet-600 underline"
                  >
                    Google AI Studio
                  </a>
                  .
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleSummarize}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-violet-700 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              Summarize PDF
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
