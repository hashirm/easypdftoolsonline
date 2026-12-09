import React, { useState } from 'react';
import { FileMinus2, Trash2, FileText, RotateCcw } from 'lucide-react';
import ToolPageLayout from '../components/ToolPageLayout';
import FileDropzone from '../components/FileDropzone';
import DownloadResultCard from '../components/DownloadResultCard';
import { getToolById } from '../services/toolsCatalog';
import {
  validateUploadedFile,
  formatBytes,
  sanitizeBaseName,
} from '../services/fileValidation';
import { renderPdfThumbnails, parsePageRanges } from '../services/pdfPreviewService';
import { deleteSelectedPdfPages } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

export default function DeletePdfPagesTool() {
  const tool = getToolById('delete-pdf-pages');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [thumbnails, setThumbnails] = useState([]);
  const [selectedToDelete, setSelectedToDelete] = useState(new Set());
  const [quickRange, setQuickRange] = useState('');
  const [error, setError] = useState('');
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const handleFileSelected = async ([selected]) => {
    if (!selected) return;
    setError('');
    setResult(null);
    setSelectedToDelete(new Set());
    setQuickRange('');

    const check = await validateUploadedFile(selected, 'pdf');
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setIsLoadingPreview(true);
    setProgress(10);
    try {
      const preview = await renderPdfThumbnails(selected, {
        scale: 0.38,
        maxPages: 120,
        onProgress: (pct) => setProgress(pct),
      });
      if (preview.pageCount < 2) {
        setError('This PDF only has 1 page. Upload a multi-page PDF to delete pages.');
        return;
      }
      setFile(selected);
      setPageCount(preview.pageCount);
      setThumbnails(preview.thumbnails);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const togglePage = (pageNum) => {
    setError('');
    setSelectedToDelete((prev) => {
      const next = new Set(prev);
      if (next.has(pageNum)) {
        next.delete(pageNum);
      } else {
        next.add(pageNum);
      }
      return next;
    });
  };

  const handleApplyQuickRange = () => {
    setError('');
    try {
      const parsed = parsePageRanges(quickRange, pageCount);
      setSelectedToDelete(new Set(parsed.uniqueSortedPages));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeletePages = async () => {
    if (!file) return;
    setError('');
    setIsProcessing(true);
    setProgress(10);

    try {
      const output = await deleteSelectedPdfPages(
        file,
        Array.from(selectedToDelete),
        setProgress
      );
      setResult({
        ...output,
        filename: `${sanitizeBaseName(file.name)}-cleaned.pdf`,
      });

      recordToolTelemetry({
        toolName: 'delete-pdf-pages',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: output.blob.size,
      });
    } catch (err) {
      setError(err.message || 'Failed to delete selected PDF pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setThumbnails([]);
    setSelectedToDelete(new Set());
    setQuickRange('');
    setPageCount(0);
    setResult(null);
    setError('');
  };

  const remainingPages = Math.max(0, pageCount - selectedToDelete.size);

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isLoadingPreview || isProcessing}
      progress={progress}
      progressLabel={
        isLoadingPreview ? 'Rendering page thumbnails...' : 'Rebuilding clean PDF...'
      }
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title="Selected Pages Removed!"
          subtitle={`Deleted ${result.deletedCount} page${
            result.deletedCount === 1 ? '' : 's'
          }. Your new PDF has ${result.remainingCount} page${
            result.remainingCount === 1 ? '' : 's'
          }.`}
          downloadLabel="Download Updated PDF"
          onReset={handleReset}
        />
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a multi-page PDF to remove unwanted pages"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          {/* Header summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText className="h-5 w-5 shrink-0 text-orange-600" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{file.name}</p>
                <p className="text-xs text-slate-500">
                  Total: {pageCount} •{' '}
                  <span className="font-semibold text-rose-600">
                    Deleting: {selectedToDelete.size}
                  </span>{' '}
                  •{' '}
                  <span className="font-semibold text-emerald-700">
                    Keeping: {remainingPages}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {selectedToDelete.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedToDelete(new Set())}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear Selection
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove File
              </button>
            </div>
          </div>

          {/* Quick Range Input */}
          <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Click thumbnails below or enter pages/ranges to delete (e.g., 2, 4-6)
              </label>
              <input
                type="text"
                value={quickRange}
                onChange={(e) => setQuickRange(e.target.value)}
                placeholder={`e.g. 2, ${Math.min(pageCount, 4)}`}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyQuickRange}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              Select Range
            </button>
          </div>

          {/* Clickable Thumbnail Grid */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {thumbnails.map((thumb) => {
              const marked = selectedToDelete.has(thumb.pageNumber);
              return (
                <button
                  key={thumb.pageNumber}
                  type="button"
                  onClick={() => togglePage(thumb.pageNumber)}
                  className={`group relative flex flex-col items-center rounded-2xl border p-2.5 text-center transition-all ${
                    marked
                      ? 'border-rose-500 bg-rose-50/70 ring-2 ring-rose-500/20'
                      : 'border-slate-200 bg-white hover:border-orange-400'
                  }`}
                >
                  <div className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-xl bg-slate-50">
                    <img
                      src={thumb.dataUrl}
                      alt={`Page ${thumb.pageNumber}`}
                      className={`max-h-full max-w-full object-contain transition-opacity ${
                        marked ? 'opacity-35' : ''
                      }`}
                    />
                    {marked && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-rose-600/15">
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </span>
                      </div>
                    )}
                  </div>
                  <span
                    className={`mt-2 text-xs font-bold ${
                      marked ? 'text-rose-700 line-through' : 'text-slate-700'
                    }`}
                  >
                    Page {thumb.pageNumber}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={
                isProcessing || selectedToDelete.size === 0 || selectedToDelete.size >= pageCount
              }
              onClick={handleDeletePages}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileMinus2 className="h-4 w-4" />
              Delete {selectedToDelete.size}{' '}
              {selectedToDelete.size === 1 ? 'Page' : 'Pages'} & Download
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
