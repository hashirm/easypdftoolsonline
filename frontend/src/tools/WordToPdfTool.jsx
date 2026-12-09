import React, { useState } from 'react';
import {
  FileText,
  Trash2,
  Server,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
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
import { convertWordToPdfFile } from '../services/pdfEngine';
import { recordToolTelemetry, IS_BACKEND_CONFIGURED } from '../services/api';

export default function WordToPdfTool() {
  const tool = getToolById('word-to-pdf');
  const [file, setFile] = useState(null);
  const [detectedFormat, setDetectedFormat] = useState('docx');
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const handleFileSelected = async ([selected]) => {
    if (!selected) return;
    setError('');
    setResult(null);

    const check = await validateUploadedFile(selected, 'word');
    if (!check.valid) {
      setError(check.error);
      return;
    }

    if (check.detectedFormat === 'doc' && !IS_BACKEND_CONFIGURED) {
      setError(
        `"${selected.name}" uses the legacy Word 97–2003 (.doc) binary format. Please save it as a modern .docx document (File → Save As → .docx) to convert it directly in your browser.`
      );
      return;
    }

    setFile(selected);
    setDetectedFormat(check.detectedFormat || 'docx');
  };

  const handleConvert = async () => {
    if (!file) return;
    setError('');
    setIsProcessing(true);
    setProgress(12);

    try {
      const output = await convertWordToPdfFile(
        file,
        { preferServer: IS_BACKEND_CONFIGURED },
        setProgress
      );
      const outFilename = `${sanitizeBaseName(file.name)}.pdf`;

      setResult({
        blob: output.blob,
        filename: outFilename,
        engine: output.engine,
        processingMode: output.processingMode,
      });

      recordToolTelemetry({
        toolName: 'word-to-pdf',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: output.blob.size,
        processingMode: output.processingMode || 'browser',
      });
    } catch (err) {
      setError(err.message || 'Failed to convert Word document to PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setResult(null);
    setError('');
    setProgress(0);
  };

  const engineLabel =
    result?.engine === 'libreoffice'
      ? 'LibreOffice Writer (Print-Fidelity Engine)'
      : 'OOXML Browser Document Renderer';

  const acceptAttr = IS_BACKEND_CONFIGURED
    ? tool.accept
    : '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isProcessing}
      progress={progress}
      progressLabel="Converting Word document to PDF..."
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title="Word Converted to PDF!"
          subtitle={`Converted "${file?.name}" into a clean PDF document.`}
          downloadLabel="Download PDF File"
          onReset={handleReset}
          extraDetails={
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Engine: {engineLabel}
            </div>
          }
        />
      ) : !file ? (
        <FileDropzone
          accept={acceptAttr}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel={
            IS_BACKEND_CONFIGURED
              ? 'Drag & drop a Word (.docx or .doc) file here'
              : 'Drag & drop a Word (.docx) file here'
          }
          buttonLabel="Select Word File"
          helperText={
            IS_BACKEND_CONFIGURED
              ? 'Supports .docx and .doc up to 50 MB • Auto-deleted immediately after conversion'
              : 'Supports Microsoft Word (.docx) up to 50 MB • Processed privately in your browser'
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Uploaded Word File Card */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-xs font-extrabold uppercase text-blue-700">
                {detectedFormat}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{file.name}</p>
                <p className="text-xs text-slate-500">
                  Microsoft Word ({detectedFormat.toUpperCase()}) • {formatBytes(file.size)}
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

          {/* Honest Mode-Aware Conversion Info Box */}
          <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-xs leading-relaxed text-slate-700">
            <div className="flex items-start gap-2.5">
              {IS_BACKEND_CONFIGURED ? (
                <Server className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              ) : (
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              )}
              <div>
                <p className="font-bold text-slate-900">
                  {IS_BACKEND_CONFIGURED
                    ? 'Server-Assisted Conversion & Automatic Cleanup'
                    : 'Local Browser OOXML-to-PDF Conversion'}
                </p>
                <p className="mt-0.5 text-slate-600">
                  {IS_BACKEND_CONFIGURED
                    ? 'Your Word document is converted into a standard PDF preserving headings, paragraphs, lists, tables, and embedded images. Temporary server files are deleted immediately once your PDF is generated.'
                    : 'Your .docx document is parsed and rendered directly inside your web browser—preserving headings, styled text runs, lists, tables, and embedded PNG/JPEG images without uploading your file to any external server.'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleConvert}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              <FileText className="h-4 w-4" />
              Convert Word to PDF
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
