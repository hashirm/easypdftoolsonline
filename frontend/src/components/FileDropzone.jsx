import React, { useRef, useState } from 'react';
import { UploadCloud, FolderOpen, Plus } from 'lucide-react';

export default function FileDropzone({
  accept = '.pdf,application/pdf',
  multiple = false,
  onFilesSelected,
  disabled = false,
  compact = false,
  helperText = 'Maximum 50 MB per file • Processed privately in your browser',
  buttonLabel = 'Browse Files',
  dropLabel = 'Drag & drop your file here',
}) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList) => {
    if (disabled || !fileList || fileList.length === 0) return;
    const filesArray = Array.from(fileList);
    onFilesSelected(multiple ? filesArray : [filesArray[0]]);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer?.files);
  };

  if (compact) {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-dashed p-3.5 transition-colors ${
          isDragging
            ? 'border-indigo-500 bg-indigo-50/70'
            : 'border-slate-300 bg-slate-50/80 hover:border-indigo-400'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
        <span className="text-xs font-medium text-slate-600">
          Want to add more files? Drag & drop here or click Add Files.
        </span>
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-2xs transition-colors hover:bg-indigo-50 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Add More Files
        </button>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => !disabled && inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      aria-label={dropLabel}
      className={`group cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all sm:p-12 ${
        disabled
          ? 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-60'
          : isDragging
          ? 'scale-[1.01] border-indigo-500 bg-indigo-50/80 shadow-inner'
          : 'border-indigo-200 bg-gradient-to-b from-indigo-50/40 to-white hover:border-indigo-400 hover:bg-indigo-50/40'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={(e) => handleFiles(e.target.files)}
        className="hidden"
      />

      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20 transition-transform duration-200 group-hover:scale-105">
        <UploadCloud className="h-8 w-8" />
      </div>

      <h2 className="mt-5 text-lg font-bold text-slate-900 sm:text-xl">{dropLabel}</h2>
      <p className="mt-1.5 text-sm text-slate-500">or select documents from your computer or phone</p>

      <div className="mt-6">
        <span className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors group-hover:bg-indigo-700">
          <FolderOpen className="h-4 w-4" />
          {buttonLabel}
        </span>
      </div>

      <p className="mt-4 text-xs text-slate-400">{helperText}</p>
    </div>
  );
}
