import React, { useState } from 'react';
import { Stamp, FileText, Trash2 } from 'lucide-react';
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
import { applyTextWatermarkToPdf } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

const PRESET_COLORS = ['#4F46E5', '#DC2626', '#0F172A', '#059669', '#D97706'];

export default function WatermarkPdfTool() {
  const tool = getToolById('watermark-pdf');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [firstPagePreview, setFirstPagePreview] = useState(null);
  const [text, setText] = useState('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState(44);
  const [colorHex, setColorHex] = useState('#DC2626');
  const [opacity, setOpacity] = useState(0.28);
  const [rotationAngle, setRotationAngle] = useState(-35);
  const [position, setPosition] = useState('center');
  const [pageScope, setPageScope] = useState('all');
  const [customRange, setCustomRange] = useState('1');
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

  const handleApplyWatermark = async () => {
    if (!file) return;
    setError('');
    setIsProcessing(true);
    setProgress(15);

    try {
      const output = await applyTextWatermarkToPdf(
        file,
        {
          text,
          fontSize,
          colorHex,
          opacity,
          rotationAngle,
          position,
          pageScope,
          customRange,
        },
        setProgress
      );
      setResult({
        blob: output.blob,
        filename: `${sanitizeBaseName(file.name)}-watermarked.pdf`,
        watermarkedPages: output.watermarkedPages,
      });

      recordToolTelemetry({
        toolName: 'watermark-pdf',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: output.blob.size,
      });
    } catch (err) {
      setError(err.message || 'Failed to apply watermark.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setFirstPagePreview(null);
    setPageCount(0);
    setResult(null);
    setError('');
  };

  // Position classes for live CSS overlay preview
  const getPreviewAlignmentClasses = () => {
    switch (position) {
      case 'top-left':
        return 'items-start justify-start p-6';
      case 'top-right':
        return 'items-start justify-end p-6';
      case 'bottom-left':
        return 'items-end justify-start p-6';
      case 'bottom-right':
        return 'items-end justify-end p-6';
      default:
        return 'items-center justify-center';
    }
  };

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isLoadingPreview || isProcessing}
      progress={progress}
      progressLabel={
        isLoadingPreview ? 'Loading PDF preview...' : 'Stamping watermark onto PDF pages...'
      }
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title="Watermark Applied Successfully!"
          subtitle={`Stamped "${text}" onto ${result.watermarkedPages} page${
            result.watermarkedPages === 1 ? '' : 's'
          }.`}
          downloadLabel="Download Watermarked PDF"
          onReset={handleReset}
        />
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a PDF file to add a text watermark"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          {/* File header */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-teal-600" />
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
            {/* Live Page Watermark Preview */}
            <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-100/80 p-4 lg:col-span-5">
              <span className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Live Page 1 Preview
              </span>
              {firstPagePreview && (
                <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-white shadow-md">
                  <img
                    src={firstPagePreview.dataUrl}
                    alt="Page 1 Preview"
                    className="max-h-[420px] w-auto select-none object-contain"
                  />
                  {/* Live Overlay */}
                  <div
                    className={`pointer-events-none absolute inset-0 flex overflow-hidden ${getPreviewAlignmentClasses()}`}
                  >
                    {position === 'tile' ? (
                      <div className="grid h-full w-full grid-cols-2 grid-rows-3 place-items-center p-2">
                        {Array.from({ length: 6 }).map((_, idx) => (
                          <span
                            key={idx}
                            style={{
                              color: colorHex,
                              opacity,
                              fontSize: `${Math.max(10, Math.round(fontSize * 0.42))}px`,
                              transform: `rotate(${-rotationAngle}deg)`,
                            }}
                            className="whitespace-nowrap font-extrabold tracking-wider"
                          >
                            {text || 'WATERMARK'}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span
                        style={{
                          color: colorHex,
                          opacity,
                          fontSize: `${Math.max(12, Math.round(fontSize * 0.55))}px`,
                          transform: `rotate(${-rotationAngle}deg)`,
                        }}
                        className="whitespace-nowrap font-extrabold tracking-wider"
                      >
                        {text || 'WATERMARK'}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Customization Form */}
            <div className="space-y-4 lg:col-span-7">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Watermark Text
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="CONFIDENTIAL / DRAFT / DO NOT COPY"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Position
                  </label>
                  <select
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="center">Center of Page</option>
                    <option value="tile">Tiled Grid (Repeated)</option>
                    <option value="top-left">Top Left</option>
                    <option value="top-right">Top Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="bottom-right">Bottom Right</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Font Size ({fontSize} pt)
                  </label>
                  <input
                    type="range"
                    min={14}
                    max={96}
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="mt-2 w-full accent-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Opacity ({Math.round(opacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.08}
                    max={0.95}
                    step={0.02}
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                    className="mt-2 w-full accent-teal-600"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Rotation Angle ({rotationAngle}°)
                  </label>
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    step={5}
                    value={rotationAngle}
                    onChange={(e) => setRotationAngle(Number(e.target.value))}
                    className="mt-2 w-full accent-teal-600"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Watermark Color
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  {PRESET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setColorHex(hex)}
                      style={{ backgroundColor: hex }}
                      className={`h-8 w-8 rounded-full border-2 transition-transform ${
                        colorHex.toLowerCase() === hex.toLowerCase()
                          ? 'scale-110 border-slate-900 ring-2 ring-slate-400'
                          : 'border-white shadow-xs'
                      }`}
                      aria-label={`Select color ${hex}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={colorHex}
                    onChange={(e) => setColorHex(e.target.value)}
                    className="h-8 w-10 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                    aria-label="Custom watermark color"
                  />
                </div>
              </div>

              {/* Page Scope */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="wmScope"
                      checked={pageScope === 'all'}
                      onChange={() => setPageScope('all')}
                      className="accent-teal-600"
                    />
                    All Pages (1–{pageCount})
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="wmScope"
                      checked={pageScope === 'custom'}
                      onChange={() => setPageScope('custom')}
                      className="accent-teal-600"
                    />
                    Specific Pages
                  </label>
                </div>
                {pageScope === 'custom' && (
                  <input
                    type="text"
                    value={customRange}
                    onChange={(e) => setCustomRange(e.target.value)}
                    placeholder="e.g. 1, 3-5"
                    className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                  />
                )}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  disabled={isProcessing || !text.trim()}
                  onClick={handleApplyWatermark}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-teal-700 disabled:opacity-50"
                >
                  <Stamp className="h-4 w-4" />
                  Apply Watermark & Download
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
