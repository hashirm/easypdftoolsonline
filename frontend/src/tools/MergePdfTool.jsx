import React, { useState } from 'react';
import {
  GripVertical,
  ArrowUp,
  ArrowDown,
  Trash2,
  FileText,
  Layers,
} from 'lucide-react';
import ToolPageLayout from '../components/ToolPageLayout';
import FileDropzone from '../components/FileDropzone';
import DownloadResultCard from '../components/DownloadResultCard';
import { getToolById } from '../services/toolsCatalog';
import {
  validateUploadedFile,
  formatBytes,
  MAX_BATCH_FILES,
  sanitizeBaseName,
} from '../services/fileValidation';
import { getPdfPageCount } from '../services/pdfPreviewService';
import { mergePdfFiles } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

export default function MergePdfTool() {
  const tool = getToolById('merge-pdf');
  const [items, setItems] = useState([]);
  const [dragIndex, setDragIndex] = useState(null);
  const [outputName, setOutputName] = useState('merged-document');
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const handleFilesSelected = async (selectedFiles) => {
    setError('');
    setResult(null);

    if (items.length + selectedFiles.length > MAX_BATCH_FILES) {
      setError(`You can combine up to ${MAX_BATCH_FILES} PDF files at once.`);
      return;
    }

    const validatedItems = [];
    for (const file of selectedFiles) {
      const check = await validateUploadedFile(file, 'pdf');
      if (!check.valid) {
        setError(check.error);
        return;
      }
      try {
        const pageCount = await getPdfPageCount(file);
        validatedItems.push({
          id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          file,
          pageCount,
        });
      } catch (err) {
        setError(err.message);
        return;
      }
    }

    setItems((prev) => {
      const updated = [...prev, ...validatedItems];
      if (prev.length === 0 && validatedItems.length > 0) {
        setOutputName(`${sanitizeBaseName(validatedItems[0].file.name)}-merged`);
      }
      return updated;
    });
  };

  const moveItem = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const removeItem = (id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setResult(null);
  };

  const handleMerge = async () => {
    setError('');
    if (items.length < 2) {
      setError('Please upload at least 2 PDF files so they can be merged together.');
      return;
    }

    setIsProcessing(true);
    setProgress(10);
    try {
      const files = items.map((i) => i.file);
      const merged = await mergePdfFiles(files, setProgress);
      const finalFilename = `${sanitizeBaseName(outputName || 'merged')}.pdf`;

      setResult({
        blob: merged.blob,
        filename: finalFilename,
        totalPages: merged.totalPages,
        fileCount: files.length,
      });

      const totalInputBytes = files.reduce((acc, f) => acc + f.size, 0);
      recordToolTelemetry({
        toolName: 'merge-pdf',
        originalFileName: `${files.length}_files_merged.pdf`,
        fileSize: totalInputBytes,
        outputFileSize: merged.blob.size,
      });
    } catch (err) {
      setError(err.message || 'An error occurred while merging your PDFs.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setItems([]);
    setResult(null);
    setError('');
    setProgress(0);
  };

  const totalPagesCount = items.reduce((sum, item) => sum + (item.pageCount || 0), 0);

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isProcessing}
      progress={progress}
      progressLabel="Merging PDF pages..."
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title="PDFs Merged Successfully!"
          subtitle={`Combined ${result.fileCount} files (${result.totalPages} total pages) into one document.`}
          downloadLabel="Download Merged PDF"
          onReset={handleReset}
        />
      ) : items.length === 0 ? (
        <FileDropzone
          accept={tool.accept}
          multiple
          onFilesSelected={handleFilesSelected}
          dropLabel="Drag & drop two or more PDF files here"
          buttonLabel="Select PDF Files"
        />
      ) : (
        <div className="space-y-6">
          {/* Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm">
            <div className="flex items-center gap-2 font-semibold text-slate-800">
              <Layers className="h-4 w-4 text-indigo-600" />
              <span>
                {items.length} PDF {items.length === 1 ? 'file' : 'files'} ({totalPagesCount} pages
                total)
              </span>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700"
            >
              Clear All
            </button>
          </div>

          {/* Sortable File List */}
          <ul className="space-y-2.5" aria-label="Uploaded PDF files in merge order">
            {items.map((item, idx) => (
              <li
                key={item.id}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null && dragIndex !== idx) {
                    moveItem(dragIndex, idx);
                  }
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`flex items-center justify-between gap-3 rounded-2xl border bg-white p-3.5 transition-all ${
                  dragIndex === idx
                    ? 'border-indigo-400 bg-indigo-50/40 opacity-75'
                    : 'border-slate-200 hover:border-indigo-300'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="cursor-grab text-slate-400 hover:text-slate-600"
                    title="Drag to reorder"
                  >
                    <GripVertical className="h-5 w-5" />
                  </span>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-700">
                    {idx + 1}
                  </span>
                  <FileText className="hidden h-5 w-5 shrink-0 text-indigo-500 sm:block" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {item.file.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.pageCount} {item.pageCount === 1 ? 'page' : 'pages'} •{' '}
                      {formatBytes(item.file.size)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, idx - 1)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                    aria-label={`Move ${item.file.name} up`}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === items.length - 1}
                    onClick={() => moveItem(idx, idx + 1)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                    aria-label={`Move ${item.file.name} down`}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                    aria-label={`Remove ${item.file.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <FileDropzone
            accept={tool.accept}
            multiple
            compact
            disabled={isProcessing}
            onFilesSelected={handleFilesSelected}
          />

          {/* Output Options & Action */}
          <div className="flex flex-col items-stretch justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Output Filename
              </label>
              <div className="flex items-center rounded-xl border border-slate-300 bg-white px-3 py-2">
                <input
                  type="text"
                  value={outputName}
                  onChange={(e) => setOutputName(e.target.value)}
                  className="w-full text-sm text-slate-900 focus:outline-none"
                  placeholder="merged-document"
                />
                <span className="text-xs font-semibold text-slate-400">.pdf</span>
              </div>
            </div>

            <button
              type="button"
              disabled={isProcessing || items.length < 2}
              onClick={handleMerge}
              className="rounded-xl bg-indigo-600 px-8 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Merge {items.length} PDF Files
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
