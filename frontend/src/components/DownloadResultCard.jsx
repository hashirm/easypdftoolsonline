import React from 'react';
import { Download, RefreshCw, CheckCircle2, FileCheck2 } from 'lucide-react';
import { formatBytes, triggerBlobDownload } from '../services/fileValidation';

export default function DownloadResultCard({
  blob,
  filename,
  title = 'Your File is Ready!',
  subtitle,
  extraDetails = null,
  onReset,
  downloadLabel = 'Download File',
}) {
  if (!blob) return null;

  return (
    <div className="rounded-2xl border border-emerald-200 bg-gradient-to-b from-emerald-50/70 to-white p-6 text-center sm:p-8">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
        <CheckCircle2 className="h-7 w-7" />
      </div>

      <h2 className="mt-4 text-xl font-extrabold text-slate-900 sm:text-2xl">{title}</h2>
      {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}

      <div className="mx-auto mt-5 inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 shadow-2xs">
        <FileCheck2 className="h-4 w-4 text-indigo-600" />
        <span className="max-w-xs truncate font-semibold">{filename}</span>
        <span className="text-slate-300">•</span>
        <span className="text-slate-500">{formatBytes(blob.size)}</span>
      </div>

      {extraDetails && <div className="mt-5">{extraDetails}</div>}

      <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => triggerBlobDownload(blob, filename)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-7 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition-all hover:bg-indigo-700 sm:w-auto"
        >
          <Download className="h-4 w-4" />
          {downloadLabel}
        </button>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:w-auto"
          >
            <RefreshCw className="h-4 w-4" />
            Process Another File
          </button>
        )}
      </div>
    </div>
  );
}
