import React, { useState } from 'react';
import {
  Languages,
  FileText,
  Trash2,
  Copy,
  Check,
  Download,
  RefreshCw,
  KeyRound,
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
import { translatePdfWithAi } from '../services/aiService';
import {
  exportTextDocumentAsDocx,
  exportTextDocumentAsPdf,
} from '../utils/localNlpEngine';
import { recordToolTelemetry } from '../services/api';

const TARGET_LANGUAGES = [
  'Spanish',
  'French',
  'German',
  'Arabic',
  'Urdu',
  'Hindi',
  'Chinese (Simplified)',
  'Chinese (Traditional)',
  'Japanese',
  'Korean',
  'Portuguese',
  'Italian',
  'Turkish',
  'Russian',
  'Dutch',
  'Indonesian',
  'Vietnamese',
  'Polish',
  'Swedish',
  'Bengali',
  'Persian (Farsi)',
  'Thai',
  'Malay',
  'Greek',
  'English',
];

export default function PdfTranslatorTool() {
  const tool = getToolById('pdf-translator');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [sourceLanguage, setSourceLanguage] = useState('Auto-Detect');
  const [targetLanguage, setTargetLanguage] = useState('Spanish');
  const [pageScope, setPageScope] = useState('all');
  const [customRange, setCustomRange] = useState('1');
  const [showKeyBox, setShowKeyBox] = useState(false);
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

    const check = await validateUploadedFile(selected, 'pdf');
    if (!check.valid) {
      setError(check.error);
      return;
    }

    try {
      const count = await getPdfPageCount(selected);
      setFile(selected);
      setPageCount(count);
      setCustomRange(count > 1 ? `1-${Math.min(count, 10)}` : '1');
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
      // Ignore
    }
  };

  const handleTranslate = async () => {
    if (!file) return;
    setError('');
    setCopied(false);
    setIsProcessing(true);
    setProgress(10);

    try {
      const out = await translatePdfWithAi(
        file,
        {
          sourceLanguage,
          targetLanguage,
          pageScope,
          customRange,
          sessionApiKey,
        },
        setProgress
      );
      setResult(out);

      recordToolTelemetry({
        toolName: 'pdf-translator',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: out.translatedText.length,
      });
    } catch (err) {
      if (err?.requiresApiKey) {
        setShowKeyBox(true);
      }
      setError(err.message || 'Failed to translate PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.translatedText) return;
    try {
      await navigator.clipboard.writeText(result.translatedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Clipboard permission blocked. Use the download buttons below.');
    }
  };

  const handleDownloadDocx = async () => {
    if (!result?.translatedText || !file) return;
    const base = sanitizeBaseName(file.name);
    const blob = await exportTextDocumentAsDocx(
      `${file.name} (${result.targetLanguage})`,
      result.translatedText
    );
    triggerBlobDownload(blob, `${base}-${result.targetLanguage.toLowerCase().replace(/[^a-z]+/g, '-')}.docx`);
  };

  const handleDownloadTxt = () => {
    if (!result?.translatedText || !file) return;
    const base = sanitizeBaseName(file.name);
    const blob = new Blob([result.translatedText], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, `${base}-${result.targetLanguage.toLowerCase().replace(/[^a-z]+/g, '-')}.txt`);
  };

  const handleDownloadPdf = async () => {
    if (!result?.translatedText || !file) return;
    const base = sanitizeBaseName(file.name);
    const blob = await exportTextDocumentAsPdf(
      `${file.name} - Translated (${result.targetLanguage})`,
      result.translatedText
    );
    triggerBlobDownload(blob, `${base}-${result.targetLanguage.toLowerCase().replace(/[^a-z]+/g, '-')}.pdf`);
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setResult(null);
    setError('');
    setProgress(0);
  };

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isProcessing}
      progress={progress}
      progressLabel={`Translating PDF content into ${targetLanguage}...`}
    >
      {result ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-5 py-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Translation Complete ({result.targetLanguage})
              </h2>
              <p className="text-xs text-slate-600">
                Translated {result.pageCount} {result.pageCount === 1 ? 'page' : 'pages'} from &ldquo;{file?.name}&rdquo;
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Translation</span>
                </>
              )}
            </button>
          </div>

          {/* Side-by-Side Original vs Translated View */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                Original Extracted Text
              </span>
              <textarea
                readOnly
                rows={13}
                value={result.originalText}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600 focus:outline-none"
              />
            </div>
            <div>
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-sky-700">
                Translated Text ({result.targetLanguage})
              </span>
              <textarea
                readOnly
                rows={13}
                value={result.translatedText}
                className="w-full rounded-2xl border border-sky-200 bg-white p-3.5 text-xs leading-relaxed text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Translate Another PDF
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                UTF-8 (.TXT)
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                PDF (Latin Scripts)
              </button>
              <button
                type="button"
                onClick={handleDownloadDocx}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white shadow-2xs hover:bg-sky-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download Word (.DOCX)
              </button>
            </div>
          </div>
        </div>
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a PDF file to translate into 25+ languages"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-sky-600" />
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Source Language
              </label>
              <select
                value={sourceLanguage}
                onChange={(e) => setSourceLanguage(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-sky-600 focus:outline-none"
              >
                <option value="Auto-Detect">Auto-Detect Language</option>
                {TARGET_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Translate To
              </label>
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-sky-600 focus:outline-none"
              >
                {TARGET_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Pages to Translate
              </label>
              <select
                value={pageScope}
                onChange={(e) => setPageScope(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-sky-600 focus:outline-none"
              >
                <option value="all">All Pages (1–{pageCount})</option>
                <option value="custom">Custom Page Range</option>
              </select>
              {pageScope === 'custom' && (
                <input
                  type="text"
                  value={customRange}
                  onChange={(e) => setCustomRange(e.target.value)}
                  placeholder="e.g. 1-5"
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-sky-600 focus:outline-none"
                />
              )}
            </div>
          </div>

          {/* Optional Session Gemini Key Box */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <button
              type="button"
              onClick={() => setShowKeyBox((p) => !p)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-600"
            >
              <span className="inline-flex items-center gap-2">
                <KeyRound className="h-3.5 w-3.5 text-sky-600" />
                Optional: Use your own free Google Gemini API Key (if server key is not set yet)
              </span>
              <span className="text-sky-600">{showKeyBox ? 'Hide' : 'Configure'}</span>
            </button>
            {showKeyBox && (
              <div className="mt-3">
                <input
                  type="password"
                  value={sessionApiKey}
                  onChange={(e) => handleSaveSessionKey(e.target.value)}
                  placeholder="Paste free Gemini API key (AIzaSy...)"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs focus:border-sky-600 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Create a free Gemini API key in seconds at{' '}
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-sky-600 underline"
                  >
                    aistudio.google.com/app/apikey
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
              onClick={handleTranslate}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-sky-700 disabled:opacity-50"
            >
              <Languages className="h-4 w-4" />
              Translate PDF to {targetLanguage}
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
