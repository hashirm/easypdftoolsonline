import React, { useState, useEffect } from 'react';
import { ArrowLeft, ArrowRight, Trash2, ImagePlus } from 'lucide-react';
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
import { convertImagesToPdf } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

export default function JpgToPdfTool() {
  const tool = getToolById('jpg-to-pdf');
  const [images, setImages] = useState([]);
  const [dragIndex, setDragIndex] = useState(null);
  const [pageSize, setPageSize] = useState('a4');
  const [orientation, setOrientation] = useState('auto');
  const [margin, setMargin] = useState('small');
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    return () => {
      images.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, []);

  const handleFilesSelected = async (selectedFiles) => {
    setError('');
    setResult(null);

    if (images.length + selectedFiles.length > MAX_BATCH_FILES) {
      setError(`You can convert up to ${MAX_BATCH_FILES} images per PDF.`);
      return;
    }

    const added = [];
    for (const file of selectedFiles) {
      const check = await validateUploadedFile(file, 'image');
      if (!check.valid) {
        setError(check.error);
        return;
      }
      added.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    setImages((prev) => [...prev, ...added]);
  };

  const moveImage = (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const removeImage = (id) => {
    setImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleConvert = async () => {
    if (images.length === 0) return;
    setError('');
    setIsProcessing(true);
    setProgress(10);

    try {
      const files = images.map((item) => item.file);
      const output = await convertImagesToPdf(
        files,
        { pageSize, orientation, margin },
        setProgress
      );
      const base = sanitizeBaseName(files[0].name);
      setResult({
        blob: output.blob,
        filename: `${base}-images.pdf`,
        pageCount: output.pageCount,
      });

      recordToolTelemetry({
        toolName: 'jpg-to-pdf',
        originalFileName: `${files.length}_images`,
        fileSize: files.reduce((s, f) => s + f.size, 0),
        outputFileSize: output.blob.size,
      });
    } catch (err) {
      setError(err.message || 'Failed to convert images to PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    images.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setImages([]);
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
      progressLabel="Building PDF from your images..."
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title="Images Converted to PDF!"
          subtitle={`Created a ${result.pageCount}-page PDF document.`}
          downloadLabel="Download PDF"
          onReset={handleReset}
        />
      ) : images.length === 0 ? (
        <FileDropzone
          accept={tool.accept}
          multiple
          onFilesSelected={handleFilesSelected}
          dropLabel="Drag & drop JPG, PNG, or WebP images here"
          buttonLabel="Select Images"
          helperText="Supports JPG, JPEG, PNG, and WebP • Up to 20 images (50 MB each)"
        />
      ) : (
        <div className="space-y-6">
          {/* Image Grid */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {images.map((item, idx) => (
              <div
                key={item.id}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null && dragIndex !== idx) {
                    moveImage(dragIndex, idx);
                  }
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                className="group relative flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5 transition-all hover:border-amber-400"
              >
                <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-xl bg-white">
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="max-h-full max-w-full object-contain"
                  />
                  <span className="absolute left-2 top-2 rounded-md bg-slate-900/75 px-2 py-0.5 text-[11px] font-bold text-white">
                    #{idx + 1}
                  </span>
                </div>

                <div className="mt-2">
                  <p className="truncate text-xs font-semibold text-slate-800">{item.file.name}</p>
                  <p className="text-[11px] text-slate-500">{formatBytes(item.file.size)}</p>
                </div>

                <div className="mt-2 flex items-center justify-between border-t border-slate-200/70 pt-2">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveImage(idx, idx - 1)}
                      className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30"
                      aria-label="Move earlier"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === images.length - 1}
                      onClick={() => moveImage(idx, idx + 1)}
                      className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30"
                      aria-label="Move later"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeImage(item.id)}
                    className="rounded p-1 text-rose-500 hover:bg-rose-50"
                    aria-label="Remove image"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <FileDropzone
            accept={tool.accept}
            multiple
            compact
            disabled={isProcessing}
            onFilesSelected={handleFilesSelected}
          />

          {/* Layout Options */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Page Size</label>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="a4">A4 (210 × 297 mm)</option>
                <option value="letter">US Letter (8.5 × 11 in)</option>
                <option value="fit">Fit Exact Image Dimensions</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Orientation</label>
              <select
                value={orientation}
                disabled={pageSize === 'fit'}
                onChange={(e) => setOrientation(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:opacity-50"
              >
                <option value="auto">Auto (Match Image Shape)</option>
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Page Margin</label>
              <select
                value={margin}
                onChange={(e) => setMargin(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="none">No Margin (Full Bleed)</option>
                <option value="small">Small Margin</option>
                <option value="large">Large Margin</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleConvert}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:opacity-50"
            >
              <ImagePlus className="h-4 w-4" />
              Convert {images.length} {images.length === 1 ? 'Image' : 'Images'} to PDF
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
