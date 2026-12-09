import React, { useState } from 'react';
import { Minimize2, FileText, Trash2, Info, TrendingDown } from 'lucide-react';
import ToolPageLayout from '../components/ToolPageLayout';
import FileDropzone from '../components/FileDropzone';
import DownloadResultCard from '../components/DownloadResultCard';
import { getToolById } from '../services/toolsCatalog';
import {
  validateUploadedFile,
  formatBytes,
  sanitizeBaseName,
} from '../services/fileValidation';
import { getPdfPageCount } from '../services/pdfPreviewService';
import { compressPdfFile } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

const COMPRESSION_MODES = [
  {
    id: 'lossless',
    title: 'Lossless Structure Cleanup',
    badge: '100% Vector Text',
    description:
      'Strips redundant metadata and packs PDF object streams without re-encoding images or text.',
  },
  {
    id: 'balanced',
    title: 'Balanced Compression',
    badge: 'Recommended for Scans',
    description:
      'Optimizes heavy scanned/image pages at 144 DPI JPEG quality for substantial size savings.',
  },
  {
    id: 'strong',
    title: 'Strong Compression',
    badge: 'Smallest Size',
    description:
      'Maximum file size reduction at 105 DPI—ideal for large scanned attachments over email.',
  },
];

export default function CompressPdfTool() {
  const tool = getToolById('compress-pdf');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [level, setLevel] = useState('balanced');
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
      // Default text-light tiny PDFs to lossless first
      if (selected.size < 120 * 1024) {
        setLevel('lossless');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCompress = async () => {
    if (!file) return;
    setError('');
    setIsProcessing(true);
    setProgress(10);

    try {
      const output = await compressPdfFile(file, { level }, setProgress);
      const suffix = output.didCompress ? 'compressed' : 'original';
      setResult({
        ...output,
        filename: `${sanitizeBaseName(file.name)}-${suffix}.pdf`,
      });

      recordToolTelemetry({
        toolName: 'compress-pdf',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: output.finalSize,
      });
    } catch (err) {
      setError(err.message || 'Failed to optimize PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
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
      progressLabel="Optimizing PDF size..."
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title={
            result.didCompress
              ? `Reduced PDF Size by ${result.savedPercent}%!`
              : 'Your PDF Is Already Well-Optimized'
          }
          subtitle={
            result.didCompress
              ? `Saved ${formatBytes(result.savedBytes)} using ${level} compression.`
              : `No additional compression occurred because re-encoding (${formatBytes(
                  result.candidateSize
                )}) was not smaller than your original file (${formatBytes(
                  result.originalSize
                )}). We kept your smaller original PDF intact.`
          }
          downloadLabel={
            result.didCompress ? 'Download Compressed PDF' : 'Download Original PDF'
          }
          onReset={handleReset}
          extraDetails={
            <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Original File Size</span>
                <span className="font-bold text-slate-800">{formatBytes(result.originalSize)}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs font-semibold text-slate-500">
                <span>Resulting File Size</span>
                <span
                  className={`font-bold ${
                    result.didCompress ? 'text-emerald-600' : 'text-slate-800'
                  }`}
                >
                  {formatBytes(result.finalSize)}
                </span>
              </div>
              {result.didCompress ? (
                <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                  <TrendingDown className="h-4 w-4 shrink-0" />
                  <span>
                    Net reduction: {formatBytes(result.savedBytes)} ({result.savedPercent}% smaller)
                  </span>
                </div>
              ) : (
                <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    Tip: Small vector-text PDFs already use internal deflate streams. Try another
                    mode only if your PDF contains large uncompressed images.
                  </span>
                </div>
              )}
            </div>
          }
        />
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a PDF file to reduce its file size"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          {/* File Info */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-emerald-600" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{file.name}</p>
                <p className="text-xs text-slate-500">
                  Original size: <strong>{formatBytes(file.size)}</strong> • {pageCount}{' '}
                  {pageCount === 1 ? 'page' : 'pages'}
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

          {/* Compression Mode Selector */}
          <div>
            <label className="mb-2.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Select Compression Mode
            </label>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {COMPRESSION_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLevel(m.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                    level === m.id
                      ? 'border-emerald-600 bg-emerald-50/40 ring-2 ring-emerald-600/15'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div>
                    <span className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {m.badge}
                    </span>
                    <div className="mt-2 text-sm font-bold text-slate-900">{m.title}</div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">{m.description}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleCompress}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              <Minimize2 className="h-4 w-4" />
              Compress PDF
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
