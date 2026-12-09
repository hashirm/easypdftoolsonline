import React, { useState } from 'react';
import { Scissors, FileText, Trash2 } from 'lucide-react';
import ToolPageLayout from '../components/ToolPageLayout';
import FileDropzone from '../components/FileDropzone';
import DownloadResultCard from '../components/DownloadResultCard';
import { getToolById } from '../services/toolsCatalog';
import { validateUploadedFile, formatBytes } from '../services/fileValidation';
import { renderPdfThumbnails } from '../services/pdfPreviewService';
import { splitPdfFile } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

export default function SplitPdfTool() {
  const tool = getToolById('split-pdf');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [thumbnails, setThumbnails] = useState([]);
  const [mode, setMode] = useState('ranges'); // 'ranges' | 'all'
  const [rangeInput, setRangeInput] = useState('1');
  const [mergeRanges, setMergeRanges] = useState(true);
  const [error, setError] = useState('');
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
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

    setIsLoadingPreview(true);
    setProgress(15);
    try {
      const preview = await renderPdfThumbnails(selected, {
        scale: 0.35,
        maxPages: 60,
        onProgress: (pct) => setProgress(pct),
      });
      setFile(selected);
      setPageCount(preview.pageCount);
      setThumbnails(preview.thumbnails);
      setRangeInput(preview.pageCount > 1 ? `1-${Math.min(2, preview.pageCount)}` : '1');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const togglePageInRange = (pageNum) => {
    if (mode !== 'ranges') setMode('ranges');
    const currentTokens = rangeInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const pageStr = String(pageNum);
    if (currentTokens.includes(pageStr)) {
      const next = currentTokens.filter((t) => t !== pageStr);
      setRangeInput(next.join(', '));
    } else {
      setRangeInput([...currentTokens, pageStr].join(', '));
    }
  };

  const handleSplit = async () => {
    if (!file) return;
    setError('');
    setIsProcessing(true);
    setProgress(10);

    try {
      const output = await splitPdfFile(
        file,
        { mode, rangeInput, mergeRanges },
        setProgress
      );
      setResult(output);

      recordToolTelemetry({
        toolName: 'split-pdf',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: output.blob.size,
      });
    } catch (err) {
      setError(err.message || 'Failed to split PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setThumbnails([]);
    setPageCount(0);
    setResult(null);
    setError('');
  };

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isLoadingPreview || isProcessing}
      progress={progress}
      progressLabel={
        isLoadingPreview ? 'Rendering PDF page previews...' : 'Extracting selected PDF pages...'
      }
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title="PDF Split Complete!"
          subtitle={
            result.isZip
              ? `Packaged ${result.extractedCount} split PDF files into a downloadable ZIP archive.`
              : `Extracted ${result.extractedCount} page${result.extractedCount === 1 ? '' : 's'} into a new PDF.`
          }
          downloadLabel={result.isZip ? 'Download Split PDFs (ZIP)' : 'Download Extracted PDF'}
          onReset={handleReset}
        />
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a PDF file to split or extract pages"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          {/* File summary */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-rose-600" />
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

          {/* Split Mode Controls */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode('ranges')}
              className={`rounded-2xl border p-4 text-left transition-all ${
                mode === 'ranges'
                  ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-600/15'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="text-sm font-bold text-slate-900">Extract Custom Page Ranges</div>
              <p className="mt-1 text-xs text-slate-500">
                Enter specific pages or ranges (e.g., 1-3, 5, 8-10) or click thumbnails below.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('all')}
              className={`rounded-2xl border p-4 text-left transition-all ${
                mode === 'all'
                  ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-600/15'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="text-sm font-bold text-slate-900">Split Every Page Individually</div>
              <p className="mt-1 text-xs text-slate-500">
                Burst all {pageCount} pages into separate single-page PDF files inside a ZIP archive.
              </p>
            </button>
          </div>

          {mode === 'ranges' && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Page Ranges (1 to {pageCount})
                </label>
                <input
                  type="text"
                  value={rangeInput}
                  onChange={(e) => setRangeInput(e.target.value)}
                  placeholder="e.g. 1-3, 5, 7-9"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={mergeRanges}
                  onChange={(e) => setMergeRanges(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>
                  Merge all selected ranges into one single PDF (uncheck to export each range as its
                  own PDF in a ZIP)
                </span>
              </label>
            </div>
          )}

          {/* Interactive Page Preview Grid */}
          {thumbnails.length > 0 && (
            <div>
              <p className="mb-2.5 text-xs font-semibold text-slate-500">
                Page Preview (click a page thumbnail to append/toggle its page number):
              </p>
              <div className="thin-scrollbar grid max-h-80 grid-cols-3 gap-3 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-5 md:grid-cols-6">
                {thumbnails.map((thumb) => (
                  <button
                    key={thumb.pageNumber}
                    type="button"
                    onClick={() => togglePageInRange(thumb.pageNumber)}
                    className="group flex flex-col items-center rounded-xl border border-slate-200 bg-white p-2 transition-all hover:border-indigo-400 hover:shadow-xs"
                  >
                    <img
                      src={thumb.dataUrl}
                      alt={`Page ${thumb.pageNumber}`}
                      className="h-24 w-auto rounded object-contain"
                    />
                    <span className="mt-1.5 text-[11px] font-semibold text-slate-600 group-hover:text-indigo-600">
                      Page {thumb.pageNumber}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleSplit}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-700 disabled:opacity-50"
            >
              <Scissors className="h-4 w-4" />
              Split PDF Now
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
