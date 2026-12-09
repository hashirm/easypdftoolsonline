import React, { useState } from 'react';
import { FileType2, FileText, Trash2, Info, AlertTriangle } from 'lucide-react';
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
import { convertPdfToWordFile } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

export default function PdfToWordTool() {
  const tool = getToolById('pdf-to-word');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageBreakBetweenPages, setPageBreakBetweenPages] = useState(true);
  const [preserveLayoutSpacing, setPreserveLayoutSpacing] = useState(false);
  const [embedScannedSnapshots, setEmbedScannedSnapshots] = useState(false);
  const [showNoTextPrompt, setShowNoTextPrompt] = useState(false);
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const handleFileSelected = async ([selected]) => {
    if (!selected) return;
    setError('');
    setResult(null);
    setShowNoTextPrompt(false);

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

  const runConversion = async (overrideSnapshots = embedScannedSnapshots) => {
    if (!file) return;
    setError('');
    setShowNoTextPrompt(false);
    setIsProcessing(true);
    setProgress(15);

    try {
      const output = await convertPdfToWordFile(
        file,
        {
          pageBreakBetweenPages,
          preserveLayoutSpacing,
          embedScannedSnapshots: overrideSnapshots,
        },
        setProgress
      );

      setResult({
        blob: output.blob,
        filename: `${sanitizeBaseName(file.name)}.docx`,
        pageCount: output.pageCount,
        pagesWithText: output.pagesWithText,
        scannedPageNumbers: output.scannedPageNumbers,
        totalCharacters: output.totalCharacters,
      });

      recordToolTelemetry({
        toolName: 'pdf-to-word',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: output.blob.size,
      });
    } catch (err) {
      if (err?.code === 'NO_SELECTABLE_TEXT') {
        setShowNoTextPrompt(true);
      }
      setError(err.message || 'Failed to convert PDF to Word.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setResult(null);
    setError('');
    setShowNoTextPrompt(false);
    setProgress(0);
  };

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isProcessing}
      progress={progress}
      progressLabel="Reconstructing editable Word (.docx) document..."
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title="Editable Word Document Ready!"
          subtitle={`Converted ${result.pageCount} PDF ${
            result.pageCount === 1 ? 'page' : 'pages'
          } (${result.totalCharacters.toLocaleString()} selectable characters extracted).`}
          downloadLabel="Download Word (.docx)"
          onReset={handleReset}
          extraDetails={
            result.scannedPageNumbers.length > 0 ? (
              <div className="mx-auto max-w-md rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
                Note: {result.scannedPageNumbers.length} scanned{' '}
                {result.scannedPageNumbers.length === 1 ? 'page had' : 'pages had'} no selectable
                text layer (Page {result.scannedPageNumbers.join(', ')}).
              </div>
            ) : null
          }
        />
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a selectable PDF file to convert to Word (.docx)"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          {/* Uploaded File Card */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-cyan-600" />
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

          {/* One-Click Fallback Offer for Scanned PDFs */}
          {showNoTextPrompt && (
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <p className="font-bold">Scanned Image PDF Detected (No Selectable Text)</p>
                  <p className="mt-0.5 text-amber-800">
                    Would you like to embed crisp visual snapshots of each page inside the .docx
                    file instead? (Note: embedded page images are not editable text without OCR.)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEmbedScannedSnapshots(true);
                  runConversion(true);
                }}
                className="shrink-0 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700"
              >
                Convert with Page Snapshots
              </button>
            </div>
          )}

          {/* Conversion Options */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Pagination Flow
              </label>
              <div className="space-y-2 text-sm">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="radio"
                    name="pageBreakMode"
                    checked={pageBreakBetweenPages}
                    onChange={() => setPageBreakBetweenPages(true)}
                    className="mt-1 accent-cyan-600"
                  />
                  <div>
                    <span className="font-semibold text-slate-900">Preserve PDF Page Breaks</span>
                    <p className="text-xs text-slate-500">
                      Inserts a Word page break between each original PDF page.
                    </p>
                  </div>
                </label>
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="radio"
                    name="pageBreakMode"
                    checked={!pageBreakBetweenPages}
                    onChange={() => setPageBreakBetweenPages(false)}
                    className="mt-1 accent-cyan-600"
                  />
                  <div>
                    <span className="font-semibold text-slate-900">Continuous Flowing Text</span>
                    <p className="text-xs text-slate-500">
                      Joins pages continuously for easier long-form editing.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Paragraph & Scanned Page Options
              </label>
              <div className="space-y-3 text-sm">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={preserveLayoutSpacing}
                    onChange={(e) => setPreserveLayoutSpacing(e.target.checked)}
                    className="mt-1 accent-cyan-600"
                  />
                  <div>
                    <span className="font-semibold text-slate-900">
                      Keep Line-by-Line Spacing
                    </span>
                    <p className="text-xs text-slate-500">
                      Useful for invoices, code listings, or tabular columns.
                    </p>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={embedScannedSnapshots}
                    onChange={(e) => setEmbedScannedSnapshots(e.target.checked)}
                    className="mt-1 accent-cyan-600"
                  />
                  <div>
                    <span className="font-semibold text-slate-900">
                      Embed visual snapshots for scanned pages
                    </span>
                    <p className="text-xs text-slate-500">
                      Places rendered page images on pages that have zero selectable text.
                    </p>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Transparent Conversion Limitations Banner */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-xs leading-relaxed text-slate-600">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-600" />
              <div>
                <p className="font-bold text-slate-800">Conversion Capabilities & Limitations</p>
                <p className="mt-0.5">
                  Selectable text, headings, font sizes, bold/italic styles, indentation, and page
                  dimensions are reconstructed into a genuine <code>.docx</code> document. Complex
                  multi-column magazine layouts, floating sidebars, vector graphics, and scanned
                  documents without OCR may differ from the original visual layout.
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => runConversion(embedScannedSnapshots)}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-cyan-700 disabled:opacity-50"
            >
              <FileType2 className="h-4 w-4" />
              Convert to Word (.docx)
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
