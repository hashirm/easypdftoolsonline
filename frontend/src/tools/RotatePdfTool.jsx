import React, { useState } from 'react';
import {
  RotateCcw,
  RotateCw,
  RefreshCcw,
  FileText,
  Trash2,
} from 'lucide-react';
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
import { rotatePdfPages } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

export default function RotatePdfTool() {
  const tool = getToolById('rotate-pdf');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [thumbnails, setThumbnails] = useState([]);
  const [rotations, setRotations] = useState({});
  const [error, setError] = useState('');
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const handleFileSelected = async ([selected]) => {
    if (!selected) return;
    setError('');
    setResult(null);
    setRotations({});

    const check = await validateUploadedFile(selected, 'pdf');
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setIsLoadingPreview(true);
    setProgress(10);
    try {
      const preview = await renderPdfThumbnails(selected, {
        scale: 0.4,
        maxPages: 100,
        onProgress: (pct) => setProgress(pct),
      });
      setFile(selected);
      setPageCount(preview.pageCount);
      setThumbnails(preview.thumbnails);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const rotateSinglePage = (pageNum, delta) => {
    setRotations((prev) => {
      const current = prev[pageNum] || 0;
      const nextAngle = (((current + delta) % 360) + 360) % 360;
      return { ...prev, [pageNum]: nextAngle };
    });
  };

  const rotateAllPages = (delta) => {
    setRotations((prev) => {
      const next = { ...prev };
      for (let i = 1; i <= pageCount; i += 1) {
        const current = next[i] || 0;
        next[i] = (((current + delta) % 360) + 360) % 360;
      }
      return next;
    });
  };

  const modifiedPagesCount = Object.values(rotations).filter((deg) => deg % 360 !== 0).length;

  const handleApplyRotation = async () => {
    if (!file) return;
    setError('');
    setIsProcessing(true);
    setProgress(15);

    try {
      const output = await rotatePdfPages(file, rotations, setProgress);
      setResult({
        blob: output.blob,
        filename: `${sanitizeBaseName(file.name)}-rotated.pdf`,
        modifiedPagesCount,
      });

      recordToolTelemetry({
        toolName: 'rotate-pdf',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: output.blob.size,
      });
    } catch (err) {
      setError(err.message || 'Failed to rotate PDF pages.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setThumbnails([]);
    setRotations({});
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
        isLoadingPreview ? 'Generating page thumbnails...' : 'Saving rotated PDF pages...'
      }
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title="PDF Rotation Saved!"
          subtitle={`Applied permanent rotation updates across ${
            result.modifiedPagesCount || pageCount
          } page${result.modifiedPagesCount === 1 ? '' : 's'}.`}
          downloadLabel="Download Rotated PDF"
          onReset={handleReset}
        />
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a PDF file to rotate pages"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText className="h-5 w-5 shrink-0 text-violet-600" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{file.name}</p>
                <p className="text-xs text-slate-500">
                  {pageCount} pages • {modifiedPagesCount} rotated
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => rotateAllPages(-90)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Rotate All Left 90°
              </button>
              <button
                type="button"
                onClick={() => rotateAllPages(90)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RotateCw className="h-3.5 w-3.5" />
                Rotate All Right 90°
              </button>
              <button
                type="button"
                onClick={() => setRotations({})}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                <RefreshCcw className="h-3.5 w-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>

          {/* Thumbnail Grid */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {thumbnails.map((thumb) => {
              const deg = rotations[thumb.pageNumber] || 0;
              return (
                <div
                  key={thumb.pageNumber}
                  className={`flex flex-col items-center justify-between rounded-2xl border p-3 transition-all ${
                    deg !== 0
                      ? 'border-violet-400 bg-violet-50/40'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-xl bg-white p-2">
                    <img
                      src={thumb.dataUrl}
                      alt={`Page ${thumb.pageNumber}`}
                      style={{ transform: `rotate(${deg}deg)` }}
                      className="max-h-36 max-w-36 object-contain transition-transform duration-200"
                    />
                    {deg !== 0 && (
                      <span className="absolute right-2 top-2 rounded-md bg-violet-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        {deg}°
                      </span>
                    )}
                  </div>

                  <div className="mt-2.5 flex w-full items-center justify-between">
                    <span className="text-xs font-bold text-slate-700">
                      Page {thumb.pageNumber}
                    </span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => rotateSinglePage(thumb.pageNumber, -90)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:border-violet-400 hover:text-violet-600"
                        aria-label={`Rotate page ${thumb.pageNumber} counter-clockwise`}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => rotateSinglePage(thumb.pageNumber, 90)}
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-700 hover:border-violet-400 hover:text-violet-600"
                        aria-label={`Rotate page ${thumb.pageNumber} clockwise`}
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleApplyRotation}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-violet-700 disabled:opacity-50"
            >
              <RotateCw className="h-4 w-4" />
              Apply Rotation & Download
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
