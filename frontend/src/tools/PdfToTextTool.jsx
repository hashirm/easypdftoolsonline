import React, { useState } from 'react';
import {
  AlignLeft,
  FileText,
  Trash2,
  Copy,
  Check,
  Download,
  RefreshCw,
  AlertTriangle,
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
import { extractTextFromPdfFile } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

export default function PdfToTextTool() {
  const tool = getToolById('pdf-to-text');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [includePageHeaders, setIncludePageHeaders] = useState(true);
  const [preserveLayoutSpacing, setPreserveLayoutSpacing] = useState(false);
  const [pageScope, setPageScope] = useState('all');
  const [customRange, setCustomRange] = useState('1');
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
      setCustomRange(count > 1 ? `1-${count}` : '1');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleExtractText = async () => {
    if (!file) return;
    setError('');
    setCopied(false);
    setIsProcessing(true);
    setProgress(15);

    try {
      const output = await extractTextFromPdfFile(
        file,
        {
          includePageHeaders,
          preserveLayoutSpacing,
          pageScope,
          customRange,
        },
        setProgress
      );

      setResult({
        ...output,
        filename: `${sanitizeBaseName(file.name)}.txt`,
      });

      recordToolTelemetry({
        toolName: 'pdf-to-text',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: output.blob.size,
      });
    } catch (err) {
      setError(err.message || 'Failed to extract text from PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyText = async () => {
    if (!result?.text) return;
    try {
      await navigator.clipboard.writeText(result.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError('Clipboard permission denied by browser. Use the Download .txt button instead.');
    }
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setResult(null);
    setCopied(false);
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
      progressLabel="Extracting selectable text layer..."
    >
      {result ? (
        <div className="space-y-5">
          {/* Stats Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">Text Extraction Complete</h2>
              <p className="text-xs text-slate-600">
                Extracted from {result.extractedPageCount} of {result.pageCount}{' '}
                {result.pageCount === 1 ? 'page' : 'pages'} ({result.filename})
              </p>
            </div>

            <div className="flex flex-wrap gap-3 text-xs font-semibold">
              <span className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-slate-700">
                {result.wordCount.toLocaleString()} words
              </span>
              <span className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-slate-700">
                {result.charCount.toLocaleString()} characters
              </span>
              <span className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-slate-700">
                {formatBytes(result.blob.size)}
              </span>
            </div>
          </div>

          {!result.hasSelectableText && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-bold">No Selectable Text Layer Found</p>
                <p className="mt-0.5 text-amber-800">
                  This PDF appears to consist of scanned images or vector outlines without embedded
                  selectable characters.
                </p>
              </div>
            </div>
          )}

          {/* Extracted Text Viewer */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Extracted Plain Text Preview (UTF-8)
              </span>
              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied to Clipboard!</span>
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
              readOnly
              value={result.text}
              rows={14}
              aria-label="Extracted PDF plain text"
              className="w-full rounded-2xl border border-slate-300 bg-slate-50/70 p-4 font-mono text-xs leading-relaxed text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Primary Actions */}
          <div className="flex flex-col items-center justify-end gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:w-auto"
            >
              <RefreshCw className="h-4 w-4" />
              Extract Another PDF
            </button>
            <button
              type="button"
              onClick={() => triggerBlobDownload(result.blob, result.filename)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-7 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 sm:w-auto"
            >
              <Download className="h-4 w-4" />
              Download .txt File
            </button>
          </div>
        </div>
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a PDF file to extract selectable plain text"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          {/* File Card */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-slate-700" />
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

          {/* Extraction Options */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Text Formatting
              </span>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={includePageHeaders}
                  onChange={(e) => setIncludePageHeaders(e.target.checked)}
                  className="accent-indigo-600"
                />
                <span>Include "--- Page X ---" dividers</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={preserveLayoutSpacing}
                  onChange={(e) => setPreserveLayoutSpacing(e.target.checked)}
                  className="accent-indigo-600"
                />
                <span>Preserve line-by-line & column spacing</span>
              </label>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4">
              <span className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Pages to Extract
              </span>
              <div className="flex items-center gap-4 text-sm font-medium text-slate-700">
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="txtScope"
                    checked={pageScope === 'all'}
                    onChange={() => setPageScope('all')}
                    className="accent-indigo-600"
                  />
                  All Pages (1–{pageCount})
                </label>
                <label className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="txtScope"
                    checked={pageScope === 'custom'}
                    onChange={() => setPageScope('custom')}
                    className="accent-indigo-600"
                  />
                  Custom Range
                </label>
              </div>
              {pageScope === 'custom' && (
                <input
                  type="text"
                  value={customRange}
                  onChange={(e) => setCustomRange(e.target.value)}
                  placeholder="e.g. 1-3, 6"
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                />
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleExtractText}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-slate-800 disabled:opacity-50"
            >
              <AlignLeft className="h-4 w-4" />
              Extract Text from PDF
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
