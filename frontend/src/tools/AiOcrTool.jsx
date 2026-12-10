import React, { useState } from 'react';
import {
  ScanText,
  FileText,
  Trash2,
  Copy,
  Check,
  Download,
  RefreshCw,
  KeyRound,
  Sparkles,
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
import { runAiOcrOnPdf } from '../services/aiService';
import { exportTextDocumentAsDocx } from '../utils/localNlpEngine';
import { recordToolTelemetry } from '../services/api';

const OCR_LANGUAGES = [
  'Auto-Detect',
  'English',
  'Spanish',
  'French',
  'German',
  'Arabic',
  'Urdu',
  'Hindi',
  'Chinese',
  'Japanese',
  'Korean',
  'Portuguese',
  'Italian',
  'Turkish',
  'Russian',
];

export default function AiOcrTool() {
  const tool = getToolById('ai-ocr');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [ocrEngineMode, setOcrEngineMode] = useState('ai-vision');
  const [languageHint, setLanguageHint] = useState('Auto-Detect');
  const [pageScope, setPageScope] = useState('all');
  const [customRange, setCustomRange] = useState('1');
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [sessionApiKey, setSessionApiKey] = useState(
    () => sessionStorage.getItem('epdf_gemini_session_key') || ''
  );
  const [editableText, setEditableText] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const handleFileSelected = async ([selected]) => {
    if (!selected) return;
    setError('');
    setResult(null);
    setEditableText('');

    const check = await validateUploadedFile(selected, 'pdf');
    if (!check.valid) {
      setError(check.error);
      return;
    }

    try {
      const count = await getPdfPageCount(selected);
      setFile(selected);
      setPageCount(count);
      if (count > 25) {
        setPageScope('custom');
        setCustomRange('1-10');
      } else {
        setPageScope('all');
        setCustomRange(count > 1 ? `1-${count}` : '1');
      }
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

  const handleRunOcr = async () => {
    if (!file) return;
    setError('');
    setCopied(false);
    setIsProcessing(true);
    setProgress(8);

    try {
      const out = await runAiOcrOnPdf(
        file,
        {
          pageScope,
          customRange,
          languageHint,
          ocrEngineMode,
          sessionApiKey,
        },
        setProgress
      );

      setResult(out);
      setEditableText(out.text);

      recordToolTelemetry({
        toolName: 'ai-ocr',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: out.text.length,
      });
    } catch (err) {
      if (err?.requiresApiKey) {
        setShowKeyBox(true);
      }
      setError(err.message || 'AI OCR failed to process scanned pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    if (!editableText) return;
    try {
      await navigator.clipboard.writeText(editableText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Clipboard permission blocked. Use the download buttons below.');
    }
  };

  const handleDownloadTxt = () => {
    if (!file) return;
    const blob = new Blob([editableText], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, `${sanitizeBaseName(file.name)}-ocr.txt`);
  };

  const handleDownloadDocx = async () => {
    if (!file) return;
    const blob = await exportTextDocumentAsDocx(
      `OCR Transcript - ${file.name}`,
      editableText
    );
    triggerBlobDownload(blob, `${sanitizeBaseName(file.name)}-ocr.docx`);
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setResult(null);
    setEditableText('');
    setError('');
    setProgress(0);
  };

  const currentWords = editableText.trim() ? editableText.trim().split(/\s+/).length : 0;

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isProcessing}
      progress={progress}
      progressLabel="Rendering scanned pages and running Optical Character Recognition..."
    >
      {result ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-5 py-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                AI OCR Transcription Complete
              </h2>
              <p className="text-xs text-slate-600">
                Scanned {result.scannedPages} of {result.totalPages}{' '}
                {result.totalPages === 1 ? 'page' : 'pages'} • {currentWords.toLocaleString()} words
              </p>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-white px-3 py-1 text-xs font-semibold text-amber-800">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              {result.engine === 'tesseract-wasm'
                ? 'Browser Tesseract WASM'
                : 'Gemini Multimodal Vision AI'}
            </span>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Recognized Text (Editable Before Export)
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
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>
            <textarea
              rows={14}
              value={editableText}
              onChange={(e) => setEditableText(e.target.value)}
              aria-label="Editable OCR extracted text"
              className="w-full rounded-2xl border border-slate-300 bg-white p-4 font-mono text-xs leading-relaxed text-slate-800 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Scan Another PDF
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download .TXT
              </button>
              <button
                type="button"
                onClick={handleDownloadDocx}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-5 py-2.5 text-xs font-bold text-white shadow-2xs hover:bg-amber-700"
              >
                <Download className="h-3.5 w-3.5" />
                Download Editable Word (.DOCX)
              </button>
            </div>
          </div>
        </div>
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a scanned PDF, receipt, or faxed document"
          buttonLabel="Select Scanned PDF"
        />
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-amber-600" />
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
                OCR Recognition Engine
              </label>
              <select
                value={ocrEngineMode}
                onChange={(e) => setOcrEngineMode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-amber-600 focus:outline-none"
              >
                <option value="ai-vision">Gemini Vision AI (High Accuracy)</option>
                <option value="browser-wasm">Browser WebAssembly (Tesseract)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Document Language Hint
              </label>
              <select
                value={languageHint}
                onChange={(e) => setLanguageHint(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-amber-600 focus:outline-none"
              >
                {OCR_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Pages to Scan (Max 25/batch)
              </label>
              <select
                value={pageScope}
                onChange={(e) => setPageScope(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-amber-600 focus:outline-none"
              >
                {pageCount <= 25 && (
                  <option value="all">All Pages (1–{pageCount})</option>
                )}
                <option value="custom">Custom Page Range</option>
              </select>
              {pageScope === 'custom' && (
                <input
                  type="text"
                  value={customRange}
                  onChange={(e) => setCustomRange(e.target.value)}
                  placeholder="e.g. 1-5"
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-amber-600 focus:outline-none"
                />
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
            <button
              type="button"
              onClick={() => setShowKeyBox((p) => !p)}
              className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-600"
            >
              <span className="inline-flex items-center gap-2">
                <KeyRound className="h-3.5 w-3.5 text-amber-600" />
                Optional: Use your own free Google Gemini API Key (session-only)
              </span>
              <span className="text-amber-700">{showKeyBox ? 'Hide' : 'Configure'}</span>
            </button>
            {showKeyBox && (
              <div className="mt-3">
                <input
                  type="password"
                  value={sessionApiKey}
                  onChange={(e) => handleSaveSessionKey(e.target.value)}
                  placeholder="Paste free Gemini API key (AIzaSy...)"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs focus:border-amber-600 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleRunOcr}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:opacity-50"
            >
              <ScanText className="h-4 w-4" />
              Run AI OCR & Extract Text
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
