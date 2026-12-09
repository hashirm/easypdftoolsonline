import React, { useRef, useState } from 'react';
import {
  LayoutGrid,
  RotateCcw,
  RotateCw,
  ArrowLeft,
  ArrowRight,
  Copy,
  FilePlus2,
  PlusSquare,
  Trash2,
  RefreshCcw,
  ArrowUpDown,
  FileText,
} from 'lucide-react';
import ToolPageLayout from '../components/ToolPageLayout';
import FileDropzone from '../components/FileDropzone';
import DownloadResultCard from '../components/DownloadResultCard';
import { getToolById } from '../services/toolsCatalog';
import {
  validateUploadedFile,
  sanitizeBaseName,
  MAX_BATCH_FILES,
} from '../services/fileValidation';
import { renderPdfThumbnails } from '../services/pdfPreviewService';
import { organizePdfPages } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

function makeUid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function OrganizePdfTool() {
  const tool = getToolById('organize-pdf');
  const appendInputRef = useRef(null);

  const [sourceFiles, setSourceFiles] = useState([]);
  const [initialItemsSnapshot, setInitialItemsSnapshot] = useState([]);
  const [pageItems, setPageItems] = useState([]);
  const [dragIndex, setDragIndex] = useState(null);
  const [error, setError] = useState('');
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const loadAndBuildPageItems = async (selectedFile, sourceIdx) => {
    const preview = await renderPdfThumbnails(selectedFile, {
      scale: 0.42,
      maxPages: 120,
      onProgress: (pct) => setProgress(pct),
    });

    return preview.thumbnails.map((thumb) => ({
      uid: makeUid(),
      type: 'page',
      sourceIndex: sourceIdx,
      sourceName: selectedFile.name,
      pageNumber: thumb.pageNumber,
      dataUrl: thumb.dataUrl,
      width: thumb.width,
      height: thumb.height,
      rotationDelta: 0,
    }));
  };

  const handleInitialFileSelected = async ([selected]) => {
    if (!selected) return;
    setError('');
    setResult(null);

    const check = await validateUploadedFile(selected, 'pdf');
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setIsLoadingPreview(true);
    setProgress(10);
    try {
      const items = await loadAndBuildPageItems(selected, 0);
      setSourceFiles([selected]);
      setPageItems(items);
      setInitialItemsSnapshot(items.map((i) => ({ ...i })));
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleAppendPdf = async (e) => {
    const selected = e.target.files?.[0];
    if (appendInputRef.current) appendInputRef.current.value = '';
    if (!selected) return;

    setError('');
    if (sourceFiles.length >= MAX_BATCH_FILES) {
      setError(`You can combine pages from up to ${MAX_BATCH_FILES} PDF files in one session.`);
      return;
    }

    const check = await validateUploadedFile(selected, 'pdf');
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setIsLoadingPreview(true);
    setProgress(15);
    try {
      const nextSourceIdx = sourceFiles.length;
      const newItems = await loadAndBuildPageItems(selected, nextSourceIdx);
      setSourceFiles((prev) => [...prev, selected]);
      setPageItems((prev) => [...prev, ...newItems]);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const movePage = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= pageItems.length || fromIdx === toIdx) return;
    setPageItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const rotatePage = (idx, delta) => {
    setPageItems((prev) =>
      prev.map((item, i) =>
        i === idx
          ? { ...item, rotationDelta: (((item.rotationDelta + delta) % 360) + 360) % 360 }
          : item
      )
    );
  };

  const rotateAll = (delta) => {
    setPageItems((prev) =>
      prev.map((item) => ({
        ...item,
        rotationDelta: (((item.rotationDelta + delta) % 360) + 360) % 360,
      }))
    );
  };

  const duplicatePage = (idx) => {
    setPageItems((prev) => {
      const target = prev[idx];
      if (!target) return prev;
      const copy = { ...target, uid: makeUid() };
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
  };

  const insertBlankPageAfter = (idx) => {
    setPageItems((prev) => {
      const refItem = prev[idx] || prev[prev.length - 1];
      const blank = {
        uid: makeUid(),
        type: 'blank',
        width: refItem?.width || 595.28,
        height: refItem?.height || 841.89,
        rotationDelta: 0,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, blank);
      return next;
    });
  };

  const deletePage = (idx) => {
    if (pageItems.length <= 1) {
      setError('Your document must keep at least 1 page.');
      return;
    }
    setError('');
    setPageItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const reverseOrder = () => {
    setPageItems((prev) => [...prev].reverse());
  };

  const resetToInitial = () => {
    if (initialItemsSnapshot.length > 0 && sourceFiles.length > 0) {
      setSourceFiles([sourceFiles[0]]);
      setPageItems(initialItemsSnapshot.map((i) => ({ ...i, uid: makeUid(), rotationDelta: 0 })));
      setError('');
    }
  };

  const handleSaveOrganized = async () => {
    if (sourceFiles.length === 0 || pageItems.length === 0) return;
    setError('');
    setIsProcessing(true);
    setProgress(15);

    try {
      const output = await organizePdfPages(sourceFiles, pageItems, setProgress);
      const base = sanitizeBaseName(sourceFiles[0].name);
      setResult({
        blob: output.blob,
        filename: `${base}-organized.pdf`,
        totalPages: output.totalPages,
      });

      const totalInputSize = sourceFiles.reduce((s, f) => s + f.size, 0);
      recordToolTelemetry({
        toolName: 'organize-pdf',
        originalFileName: sourceFiles[0].name,
        fileSize: totalInputSize,
        outputFileSize: output.blob.size,
      });
    } catch (err) {
      setError(err.message || 'Failed to save organized PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFullReset = () => {
    setSourceFiles([]);
    setPageItems([]);
    setInitialItemsSnapshot([]);
    setResult(null);
    setError('');
    setProgress(0);
  };

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isLoadingPreview || isProcessing}
      progress={progress}
      progressLabel={
        isLoadingPreview ? 'Rendering page thumbnails...' : 'Building organized PDF document...'
      }
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title="Organized PDF Ready!"
          subtitle={`Exported ${result.totalPages} ${
            result.totalPages === 1 ? 'page' : 'pages'
          } in your custom sequence.`}
          downloadLabel="Download Organized PDF"
          onReset={handleFullReset}
        />
      ) : sourceFiles.length === 0 ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleInitialFileSelected}
          dropLabel="Drag & drop a PDF file to reorder, rotate, insert, or delete pages"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-6">
          {/* Hidden input for appending extra PDFs */}
          <input
            ref={appendInputRef}
            type="file"
            accept=".pdf,application/pdf"
            onChange={handleAppendPdf}
            className="hidden"
          />

          {/* Workspace Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText className="h-5 w-5 shrink-0 text-fuchsia-600" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {sourceFiles[0].name}
                  {sourceFiles.length > 1 ? ` (+${sourceFiles.length - 1} more)` : ''}
                </p>
                <p className="text-xs text-slate-500">
                  {pageItems.length} {pageItems.length === 1 ? 'page' : 'pages'} in workspace • Drag
                  cards to reorder
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => appendInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-200 bg-white px-3 py-1.5 text-xs font-semibold text-fuchsia-700 hover:bg-fuchsia-50"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                Append PDF
              </button>
              <button
                type="button"
                onClick={() => insertBlankPageAfter(pageItems.length - 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <PlusSquare className="h-3.5 w-3.5" />
                Add Blank Page
              </button>
              <button
                type="button"
                onClick={() => rotateAll(90)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RotateCw className="h-3.5 w-3.5" />
                Rotate All 90°
              </button>
              <button
                type="button"
                onClick={reverseOrder}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                Reverse
              </button>
              <button
                type="button"
                onClick={resetToInitial}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                <RefreshCcw className="h-3.5 w-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleFullReset}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>

          {/* Interactive Draggable Page Grid */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {pageItems.map((item, idx) => (
              <div
                key={item.uid}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null && dragIndex !== idx) {
                    movePage(dragIndex, idx);
                  }
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`group flex flex-col justify-between rounded-2xl border p-3 transition-all ${
                  dragIndex === idx
                    ? 'scale-95 border-fuchsia-400 bg-fuchsia-50/50 opacity-75'
                    : 'cursor-grab border-slate-200 bg-slate-50/60 hover:border-fuchsia-300 hover:bg-white hover:shadow-sm'
                }`}
              >
                {/* Top Position Badge & Quick Delete */}
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                    #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    {item.rotationDelta !== 0 && (
                      <span className="rounded-md bg-fuchsia-100 px-1.5 py-0.5 text-[10px] font-bold text-fuchsia-700">
                        {item.rotationDelta}°
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={pageItems.length <= 1}
                      onClick={() => deletePage(idx)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                      title="Delete page"
                      aria-label={`Delete page at position ${idx + 1}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Page Visual Preview */}
                <div className="relative flex h-44 w-full items-center justify-center overflow-hidden rounded-xl border border-slate-200/80 bg-white p-2">
                  {item.type === 'blank' ? (
                    <div
                      style={{ transform: `rotate(${item.rotationDelta}deg)` }}
                      className="flex h-32 w-24 flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-[11px] font-semibold text-slate-400 transition-transform"
                    >
                      <span>Blank Page</span>
                    </div>
                  ) : (
                    <img
                      src={item.dataUrl}
                      alt={`Source page ${item.pageNumber}`}
                      style={{ transform: `rotate(${item.rotationDelta}deg)` }}
                      className="max-h-36 max-w-36 select-none object-contain transition-transform duration-200"
                    />
                  )}
                </div>

                {/* Origin Subtitle */}
                <p className="mt-1.5 truncate text-center text-[11px] text-slate-500">
                  {item.type === 'blank'
                    ? 'Inserted Blank'
                    : sourceFiles.length > 1
                    ? `${item.sourceName} (p.${item.pageNumber})`
                    : `Original Page ${item.pageNumber}`}
                </p>

                {/* Page Card Action Controls */}
                <div className="mt-2 flex items-center justify-between border-t border-slate-200/70 pt-2">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => movePage(idx, idx - 1)}
                      className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:border-fuchsia-400 hover:text-fuchsia-600 disabled:opacity-30"
                      title="Move earlier"
                      aria-label="Move page left"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === pageItems.length - 1}
                      onClick={() => movePage(idx, idx + 1)}
                      className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:border-fuchsia-400 hover:text-fuchsia-600 disabled:opacity-30"
                      title="Move later"
                      aria-label="Move page right"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => rotatePage(idx, -90)}
                      className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:border-fuchsia-400 hover:text-fuchsia-600"
                      title="Rotate left 90°"
                      aria-label="Rotate page counter-clockwise"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => rotatePage(idx, 90)}
                      className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:border-fuchsia-400 hover:text-fuchsia-600"
                      title="Rotate right 90°"
                      aria-label="Rotate page clockwise"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicatePage(idx)}
                      className="rounded-lg border border-slate-200 bg-white p-1 text-slate-600 hover:border-fuchsia-400 hover:text-fuchsia-600"
                      title="Duplicate page"
                      aria-label="Duplicate page"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing || pageItems.length === 0}
              onClick={handleSaveOrganized}
              className="inline-flex items-center gap-2 rounded-xl bg-fuchsia-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-fuchsia-700 disabled:opacity-50"
            >
              <LayoutGrid className="h-4 w-4" />
              Save Organized PDF ({pageItems.length} {pageItems.length === 1 ? 'Page' : 'Pages'})
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
