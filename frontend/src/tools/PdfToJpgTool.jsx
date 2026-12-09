import React, { useState, useEffect } from 'react';
import {
  FileImage,
  Download,
  Archive,
  RefreshCw,
  FileText,
  Trash2,
} from 'lucide-react';
import ToolPageLayout from '../components/ToolPageLayout';
import FileDropzone from '../components/FileDropzone';
import { getToolById } from '../services/toolsCatalog';
import {
  validateUploadedFile,
  formatBytes,
  triggerBlobDownload,
} from '../services/fileValidation';
import { getPdfPageCount } from '../services/pdfPreviewService';
import { convertPdfToJpgPages } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

export default function PdfToJpgTool() {
  const tool = getToolById('pdf-to-jpg');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [dpi, setDpi] = useState(150);
  const [quality, setQuality] = useState(0.88);
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    return () => {
      if (result?.images) {
        result.images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
      }
    };
  }, [result]);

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
    } catch (err) {
      setError(err.message);
    }
  };

  const handleConvert = async () => {
    if (!file) return;
    setError('');
    setIsProcessing(true);
    setProgress(8);

    try {
      const output = await convertPdfToJpgPages(
        file,
        { dpi: Number(dpi), quality: Number(quality) },
        setProgress
      );
      setResult(output);

      recordToolTelemetry({
        toolName: 'pdf-to-jpg',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: output.zipBlob.size,
      });
    } catch (err) {
      setError(err.message || 'Failed to render PDF pages to JPG.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    if (result?.images) {
      result.images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    }
    setFile(null);
    setPageCount(0);
    setResult(null);
    setError('');
  };

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isProcessing}
      progress={progress}
      progressLabel="Rendering PDF pages to high-resolution JPGs..."
    >
      {result ? (
        <div className="space-y-6">
          <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:flex-row">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Converted {result.images.length}{' '}
                {result.images.length === 1 ? 'Page' : 'Pages'} to JPG!
              </h2>
              <p className="text-xs text-slate-600">
                Download individual page images below or grab all pages in one ZIP ({formatBytes(result.zipBlob.size)}).
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => triggerBlobDownload(result.zipBlob, result.zipFilename)}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
              >
                <Archive className="h-4 w-4" />
                Download All (ZIP)
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-4 w-4" />
                Start Over
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {result.images.map((img) => (
              <div
                key={img.pageNumber}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/60 p-3"
              >
                <div className="flex h-52 items-center justify-center overflow-hidden rounded-xl border border-slate-200/70 bg-white p-2">
                  <img
                    src={img.previewUrl}
                    alt={`Page ${img.pageNumber}`}
                    className="max-h-full max-w-full object-contain"
                  />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900">Page {img.pageNumber}</p>
                    <p className="text-[11px] text-slate-500">
                      {img.width}×{img.height}px • {formatBytes(img.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerBlobDownload(img.blob, img.filename)}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    JPG
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a PDF file to convert pages to JPG"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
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

          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Image Resolution (DPI)
              </label>
              <select
                value={dpi}
                onChange={(e) => setDpi(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value={150}>Standard — 150 DPI (Fast & Web Ready)</option>
                <option value={220}>High — 220 DPI (Sharp Presentations)</option>
                <option value={300}>Print — 300 DPI (Maximum Detail)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                JPEG Quality
              </label>
              <select
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value={0.8}>Good (Smaller JPG size)</option>
                <option value={0.88}>High Quality (Recommended)</option>
                <option value={0.95}>Maximum Quality</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleConvert}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-sky-700 disabled:opacity-50"
            >
              <FileImage className="h-4 w-4" />
              Convert PDF to JPG
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
