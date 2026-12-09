import React, { useState } from 'react';
import { Hash, FileText, Trash2 } from 'lucide-react';
import ToolPageLayout from '../components/ToolPageLayout';
import FileDropzone from '../components/FileDropzone';
import DownloadResultCard from '../components/DownloadResultCard';
import { getToolById } from '../services/toolsCatalog';
import {
  validateUploadedFile,
  formatBytes,
  sanitizeBaseName,
} from '../services/fileValidation';
import { renderPdfThumbnails } from '../services/pdfPreviewService';
import { addPageNumbersToPdf, formatPageNumberLabel } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

const POSITIONS = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-center', label: 'Top Center' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-center', label: 'Bottom Center' },
  { id: 'bottom-right', label: 'Bottom Right' },
];

const COLOR_SWATCHES = ['#334155', '#0F172A', '#4F46E5', '#64748B', '#DC2626'];

export default function PdfPageNumbersTool() {
  const tool = getToolById('pdf-page-numbers');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [firstPagePreview, setFirstPagePreview] = useState(null);
  const [position, setPosition] = useState('bottom-center');
  const [format, setFormat] = useState('page-n-of-total');
  const [startNumber, setStartNumber] = useState(1);
  const [pageScope, setPageScope] = useState('all');
  const [customRange, setCustomRange] = useState('1');
  const [fontFamily, setFontFamily] = useState('helvetica');
  const [bold, setBold] = useState(false);
  const [fontSize, setFontSize] = useState(11);
  const [marginPreset, setMarginPreset] = useState('standard');
  const [colorHex, setColorHex] = useState('#334155');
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
    setProgress(20);
    try {
      const preview = await renderPdfThumbnails(selected, {
        scale: 0.75,
        maxPages: 1,
      });
      setFile(selected);
      setPageCount(preview.pageCount);
      setFirstPagePreview(preview.thumbnails[0] || null);
      setCustomRange(preview.pageCount > 1 ? `1-${preview.pageCount}` : '1');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleApplyPageNumbers = async () => {
    if (!file) return;
    setError('');
    setIsProcessing(true);
    setProgress(15);

    try {
      const output = await addPageNumbersToPdf(
        file,
        {
          position,
          format,
          startNumber,
          pageScope,
          customRange,
          fontFamily,
          bold,
          fontSize,
          colorHex,
          marginPreset,
        },
        setProgress
      );

      setResult({
        blob: output.blob,
        filename: `${sanitizeBaseName(file.name)}-numbered.pdf`,
        numberedPages: output.numberedPages,
      });

      recordToolTelemetry({
        toolName: 'pdf-page-numbers',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: output.blob.size,
      });
    } catch (err) {
      setError(err.message || 'Failed to add page numbers.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setFirstPagePreview(null);
    setResult(null);
    setError('');
    setProgress(0);
  };

  const getOverlayClasses = () => {
    const pad =
      marginPreset === 'compact' ? 'p-2.5' : marginPreset === 'generous' ? 'p-7' : 'p-4';
    const vert = position.startsWith('top-') ? 'items-start' : 'items-end';
    const horiz = position.endsWith('-left')
      ? 'justify-start'
      : position.endsWith('-right')
      ? 'justify-end'
      : 'justify-center';
    return `${vert} ${horiz} ${pad}`;
  };

  const previewFontFamily =
    fontFamily === 'times'
      ? 'Georgia, "Times New Roman", serif'
      : fontFamily === 'courier'
      ? '"Courier New", Courier, monospace'
      : 'Inter, system-ui, sans-serif';

  const safeStart = Math.max(1, Math.floor(Number(startNumber) || 1));
  const estimatedTotalCount =
    pageScope === 'skip-first' ? Math.max(1, pageCount - 1) : Math.max(1, pageCount);
  const previewLabel = formatPageNumberLabel(
    format,
    safeStart,
    safeStart + estimatedTotalCount - 1
  );

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isLoadingPreview || isProcessing}
      progress={progress}
      progressLabel={
        isLoadingPreview ? 'Loading PDF preview...' : 'Stamping page numbers onto PDF...'
      }
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title="Page Numbers Added!"
          subtitle={`Stamped page numbering onto ${result.numberedPages} ${
            result.numberedPages === 1 ? 'page' : 'pages'
          }.`}
          downloadLabel="Download Numbered PDF"
          onReset={handleReset}
        />
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a PDF file to add customizable page numbers"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          {/* File Header */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-purple-600" />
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

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Live Placement Preview */}
            <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-100/80 p-4 lg:col-span-5">
              <span className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Live Placement Preview
              </span>
              {firstPagePreview && (
                <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-md">
                  <img
                    src={firstPagePreview.dataUrl}
                    alt="Page Preview"
                    className="max-h-[420px] w-auto select-none object-contain"
                  />
                  <div
                    className={`pointer-events-none absolute inset-0 flex ${getOverlayClasses()}`}
                  >
                    <span
                      style={{
                        color: colorHex,
                        fontFamily: previewFontFamily,
                        fontWeight: bold ? 700 : 500,
                        fontSize: `${Math.max(9, Math.round(fontSize * 0.9))}px`,
                      }}
                      className="rounded bg-white/80 px-1.5 py-0.5 shadow-2xs"
                    >
                      {previewLabel}
                    </span>
                  </div>
                </div>
              )}
              {pageScope === 'skip-first' && (
                <p className="mt-2 text-center text-[11px] font-medium text-purple-700">
                  Cover page (Page 1) will be skipped; numbering starts on Page 2 as "{previewLabel}".
                </p>
              )}
            </div>

            {/* Numbering Configuration */}
            <div className="space-y-5 lg:col-span-7">
              {/* 6-Position Grid */}
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Header / Footer Position
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {POSITIONS.map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => setPosition(pos.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                        position === pos.id
                          ? 'border-purple-600 bg-purple-50 text-purple-700 shadow-2xs'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Number Format
                  </label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-purple-600 focus:outline-none"
                  >
                    <option value="page-n-of-total">Page 1 of N</option>
                    <option value="page-n">Page 1</option>
                    <option value="n-slash-total">1 / N</option>
                    <option value="number">1, 2, 3...</option>
                    <option value="dash-n-dash">- 1 -</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Start Numbering At
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={startNumber}
                    onChange={(e) => setStartNumber(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-purple-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Font Family
                  </label>
                  <select
                    value={fontFamily}
                    onChange={(e) => setFontFamily(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-purple-600 focus:outline-none"
                  >
                    <option value="helvetica">Helvetica (Sans)</option>
                    <option value="times">Times Roman (Serif)</option>
                    <option value="courier">Courier (Mono)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Edge Margin
                  </label>
                  <select
                    value={marginPreset}
                    onChange={(e) => setMarginPreset(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-purple-600 focus:outline-none"
                  >
                    <option value="compact">Compact (22 pt)</option>
                    <option value="standard">Standard (34 pt)</option>
                    <option value="generous">Generous (50 pt)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Font Size ({fontSize} pt)
                  </label>
                  <input
                    type="range"
                    min={8}
                    max={24}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="mt-2.5 w-full accent-purple-600"
                  />
                </div>
              </div>

              {/* Color & Bold */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Text Color
                  </label>
                  <div className="flex items-center gap-2">
                    {COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setColorHex(hex)}
                        style={{ backgroundColor: hex }}
                        className={`h-7 w-7 rounded-full border-2 ${
                          colorHex.toLowerCase() === hex.toLowerCase()
                            ? 'scale-110 border-purple-600 ring-2 ring-purple-300'
                            : 'border-white shadow-2xs'
                        }`}
                        aria-label={`Color ${hex}`}
                      />
                    ))}
                    <input
                      type="color"
                      value={colorHex}
                      onChange={(e) => setColorHex(e.target.value)}
                      className="h-7 w-9 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                    />
                  </div>
                </div>

                <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={bold}
                    onChange={(e) => setBold(e.target.checked)}
                    className="accent-purple-600"
                  />
                  Bold page numbers
                </label>
              </div>

              {/* Page Scope */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700">
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="radio"
                      name="pnScope"
                      checked={pageScope === 'all'}
                      onChange={() => setPageScope('all')}
                      className="accent-purple-600"
                    />
                    All Pages (1–{pageCount})
                  </label>
                  {pageCount > 1 && (
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="radio"
                        name="pnScope"
                        checked={pageScope === 'skip-first'}
                        onChange={() => setPageScope('skip-first')}
                        className="accent-purple-600"
                      />
                      Skip First Page (Cover)
                    </label>
                  )}
                  <label className="flex cursor-pointer items-center gap-1.5">
                    <input
                      type="radio"
                      name="pnScope"
                      checked={pageScope === 'custom'}
                      onChange={() => setPageScope('custom')}
                      className="accent-purple-600"
                    />
                    Custom Range
                  </label>
                </div>
                {pageScope === 'custom' && (
                  <input
                    type="text"
                    value={customRange}
                    onChange={(e) => setCustomRange(e.target.value)}
                    placeholder="e.g. 2-10, 12"
                    className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-purple-600 focus:outline-none"
                  />
                )}
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleApplyPageNumbers}
                  className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-purple-700 disabled:opacity-50"
                >
                  <Hash className="h-4 w-4" />
                  Add Page Numbers & Download
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
