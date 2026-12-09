import React, { useState } from 'react';
import { Unlock, Lock, FileText, Trash2, Eye, EyeOff, ShieldAlert } from 'lucide-react';
import ToolPageLayout from '../components/ToolPageLayout';
import FileDropzone from '../components/FileDropzone';
import DownloadResultCard from '../components/DownloadResultCard';
import { getToolById } from '../services/toolsCatalog';
import {
  validateUploadedFile,
  formatBytes,
  sanitizeBaseName,
} from '../services/fileValidation';
import { checkIsPdfEncrypted, unlockPdfFile } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

export default function UnlockPdfTool() {
  const tool = getToolById('unlock-pdf');
  const [file, setFile] = useState(null);
  const [encryptionMeta, setEncryptionMeta] = useState(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authorizedConfirmed, setAuthorizedConfirmed] = useState(false);
  const [error, setError] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);

  const handleFileSelected = async ([selected]) => {
    if (!selected) return;
    setError('');
    setResult(null);
    setPassword('');
    setAuthorizedConfirmed(false);

    const check = await validateUploadedFile(selected, 'pdf');
    if (!check.valid) {
      setError(check.error);
      return;
    }

    try {
      const encInfo = await checkIsPdfEncrypted(selected);
      if (!encInfo.isEncrypted) {
        setError(
          `"${selected.name}" is not password-protected—it is already unlocked and ready to use.`
        );
        return;
      }
      setFile(selected);
      setEncryptionMeta(encInfo);
    } catch (err) {
      setError(err.message || 'Unable to inspect PDF encryption header.');
    }
  };

  const handleUnlock = async (e) => {
    e.preventDefault();
    if (!file) return;
    setError('');

    setIsProcessing(true);
    setProgress(20);

    try {
      const output = await unlockPdfFile(
        file,
        {
          password,
          authorizedConfirmed,
        },
        setProgress
      );

      setResult({
        blob: output.blob,
        filename: `${sanitizeBaseName(file.name)}-unlocked.pdf`,
      });

      recordToolTelemetry({
        toolName: 'unlock-pdf',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: output.blob.size,
      });
    } catch (err) {
      setError(err.message || 'Failed to unlock PDF. Please verify your password.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setEncryptionMeta(null);
    setPassword('');
    setAuthorizedConfirmed(false);
    setResult(null);
    setError('');
    setProgress(0);
  };

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isProcessing}
      progress={progress}
      progressLabel="Verifying password and decrypting PDF streams..."
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title="PDF Unlocked Successfully!"
          subtitle="Password verified and encryption removed cleanly."
          downloadLabel="Download Unlocked PDF"
          onReset={handleReset}
        />
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a password-protected PDF file here"
          buttonLabel="Select Protected PDF"
        />
      ) : (
        <form onSubmit={handleUnlock} className="space-y-6">
          {/* File Card */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-amber-600" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{file.name}</p>
                <p className="text-xs text-slate-500">
                  {formatBytes(file.size)} • Encrypted ({encryptionMeta?.filter || 'Standard'} V
                  {encryptionMeta?.version || 4}/R{encryptionMeta?.revision || 4})
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                <Lock className="h-3 w-3" />
                Locked
              </span>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            </div>
          </div>

          {/* Authorized Password Input */}
          <div className="max-w-lg space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Enter PDF Password (User or Owner Password) *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter authorized password for this document"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-700">
              <input
                type="checkbox"
                required
                checked={authorizedConfirmed}
                onChange={(e) => setAuthorizedConfirmed(e.target.checked)}
                className="mt-0.5 accent-amber-600"
              />
              <span>
                I confirm that I am the owner of this PDF or have explicit authorization from the
                document owner to remove its password protection.
              </span>
            </label>
          </div>

          {/* Strict Authorization Policy Notice */}
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 text-xs leading-relaxed text-slate-600">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>
                <strong>Authorized Decryption Only:</strong> This tool verifies your password
                cryptographically against the PDF security dictionary inside your browser. It does
                not guess, crack, or bypass unknown passwords.
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isProcessing || !password || !authorizedConfirmed}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:opacity-50"
            >
              <Unlock className="h-4 w-4" />
              Verify Password & Unlock PDF
            </button>
          </div>
        </form>
      )}
    </ToolPageLayout>
  );
}
