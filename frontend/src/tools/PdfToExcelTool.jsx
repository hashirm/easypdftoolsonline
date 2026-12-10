import React, { useState } from 'react';
import {
  Table2,
  FileText,
  Trash2,
  Download,
  RefreshCw,
  Sparkles,
  CheckCircle2,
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
import { convertPdfToExcelFile } from '../services/aiService';
import { recordToolTelemetry } from '../services/api';

function colLetter(idx) {
  let n = idx + 1;
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export default function PdfToExcelTool() {
  const tool = getToolById('pdf-to-excel');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [sheetMode, setSheetMode] = useState('per-page');
  const [pageScope, setPageScope] = useState('all');
  const [customRange, setCustomRange] = useState('1');
  const [useAiRefinement, setUseAiRefinement] = useState(false);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const handleFileSelected = async ([selected]) => {
    if (!selected) return;
    setError('');
    setResult(null);
    setActiveSheetIdx(0);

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

  const handleExtractExcel = async () => {
    if (!file) return;
    setError('');
    setIsProcessing(true);
    setProgress(12);

    try {
      const sessionApiKey = sessionStorage.getItem('epdf_gemini_session_key') || '';
      const out = await convertPdfToExcelFile(
        file,
        {
          sheetMode,
          useAiRefinement,
          pageScope,
          customRange,
          sessionApiKey,
        },
        setProgress
      );

      setResult(out);
      setActiveSheetIdx(0);

      recordToolTelemetry({
        toolName: 'pdf-to-excel',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: out.xlsxBlob.size,
      });
    } catch (err) {
      setError(err.message || 'Failed to extract tables from PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setResult(null);
    setActiveSheetIdx(0);
    setError('');
    setProgress(0);
  };

  const currentSheet = result?.sheets?.[activeSheetIdx] || null;
  const previewRows = currentSheet ? currentSheet.rows.slice(0, 60) : [];
  const previewColCount = currentSheet
    ? Math.max(1, ...previewRows.map((r) => r.length))
    : 1;

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isProcessing}
      progress={progress}
      progressLabel="Detecting table columns and generating Excel (.xlsx) workbook..."
    >
      {result ? (
        <div className="space-y-5">
          {/* Summary Stats Banner */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-5 py-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Spreadsheet Workbook Ready!
              </h2>
              <p className="text-xs text-slate-600">
                Extracted {result.totalRowsCount.toLocaleString()} rows across{' '}
                {result.sheets.length} worksheet {result.sheets.length === 1 ? 'tab' : 'tabs'} (up
                to {result.maxColsDetected} columns)
              </p>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              {result.engine === 'geometric-table-parser'
                ? '100% Local Geometric Table Parser'
                : 'AI-Refined Table Structure'}
            </span>
          </div>

          {/* Interactive Worksheet Tabs + Live Spreadsheet Grid Preview */}
          {currentSheet && (
            <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-2xs">
              {/* Sheet Tab Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-3 py-2">
                <div className="flex flex-wrap gap-1.5">
                  {result.sheets.map((sh, idx) => (
                    <button
                      key={sh.name}
                      type="button"
                      onClick={() => setActiveSheetIdx(idx)}
                      className={`rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                        activeSheetIdx === idx
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {sh.name} ({sh.rows.length})
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-medium text-slate-500">
                  Previewing {previewRows.length} of {currentSheet.rows.length} rows
                </span>
              </div>

              {/* Scrollable Grid */}
              <div className="max-h-[340px] overflow-auto">
                <table className="min-w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-[11px] font-bold text-slate-500">
                    <tr>
                      <th className="w-10 border-b border-r border-slate-200 px-2 py-1.5 text-center">
                        #
                      </th>
                      {Array.from({ length: previewColCount }).map((_, cIdx) => (
                        <th
                          key={cIdx}
                          className="border-b border-r border-slate-200 px-3 py-1.5 font-mono"
                        >
                          {colLetter(cIdx)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={
                          rIdx === 0
                            ? 'bg-indigo-50/50 font-semibold text-slate-900'
                            : 'even:bg-slate-50/40 text-slate-700'
                        }
                      >
                        <td className="border-b border-r border-slate-200 bg-slate-50 px-2 py-1.5 text-center font-mono text-[11px] text-slate-400">
                          {rIdx + 1}
                        </td>
                        {Array.from({ length: previewColCount }).map((_, cIdx) => (
                          <td
                            key={cIdx}
                            className="max-w-[240px] truncate border-b border-r border-slate-200 px-3 py-1.5"
                            title={row[cIdx] || ''}
                          >
                            {row[cIdx] || ''}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Download Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Extract Another PDF
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => triggerBlobDownload(result.csvBlob, result.csvFilename)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
                Download .CSV ({formatBytes(result.csvBlob.size)})
              </button>
              <button
                type="button"
                onClick={() => triggerBlobDownload(result.xlsxBlob, result.xlsxFilename)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" />
                Download Excel .XLSX ({formatBytes(result.xlsxBlob.size)})
              </button>
            </div>
          </div>
        </div>
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a PDF invoice, statement, or table to convert to Excel (.xlsx)"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-emerald-600" />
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Worksheet Structure
              </label>
              <select
                value={sheetMode}
                onChange={(e) => setSheetMode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="per-page">Separate Excel Tab per PDF Page</option>
                <option value="combined">Single Combined Worksheet</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Pages to Extract
              </label>
              <select
                value={pageScope}
                onChange={(e) => setPageScope(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="all">All Pages (1–{pageCount})</option>
                <option value="custom">Custom Page Range</option>
              </select>
              {pageScope === 'custom' && (
                <input
                  type="text"
                  value={customRange}
                  onChange={(e) => setCustomRange(e.target.value)}
                  placeholder="e.g. 1-4, 7"
                  className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
                />
              )}
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 text-xs leading-relaxed text-slate-700">
            <input
              type="checkbox"
              checked={useAiRefinement}
              onChange={(e) => setUseAiRefinement(e.target.checked)}
              className="mt-0.5 accent-emerald-600"
            />
            <div>
              <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                Enhance irregular or borderless tables with Gemini AI structuring (Optional)
              </span>
              <p className="mt-0.5 text-slate-600">
                Leave unchecked for 100% local browser coordinate clustering (recommended for clean
                financial tables and maximum privacy).
              </p>
            </div>
          </label>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleExtractExcel}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              <Table2 className="h-4 w-4" />
              Extract Tables to Excel (.XLSX)
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
