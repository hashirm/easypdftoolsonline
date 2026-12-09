import React, { useState } from 'react';
import {
  Lock,
  FileText,
  Trash2,
  Eye,
  EyeOff,
  ShieldCheck,
  ChevronDown,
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
import { getPdfPageCount } from '../services/pdfPreviewService';
import { checkIsPdfEncrypted, protectPdfFile } from '../services/pdfEngine';
import { recordToolTelemetry } from '../services/api';

function evaluatePasswordStrength(pw = '') {
  if (!pw) return { label: '', color: 'bg-slate-200', width: '0%' };
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;

  if (pw.length < 4) {
    return { label: 'Too short (min 4 characters)', color: 'bg-rose-500', width: '25%' };
  }
  if (score <= 1) return { label: 'Basic', color: 'bg-amber-500', width: '50%' };
  if (score <= 2) return { label: 'Good', color: 'bg-emerald-500', width: '75%' };
  return { label: 'Strong', color: 'bg-emerald-600', width: '100%' };
}

export default function ProtectPdfTool() {
  const tool = getToolById('protect-pdf');
  const [file, setFile] = useState(null);
  const [pageCount, setPageCount] = useState(0);
  const [userPassword, setUserPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [ownerPassword, setOwnerPassword] = useState('');
  const [allowPrinting, setAllowPrinting] = useState(true);
  const [allowCopying, setAllowCopying] = useState(false);
  const [allowModifying, setAllowModifying] = useState(false);
  const [allowAnnotating, setAllowAnnotating] = useState(false);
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
      const encStatus = await checkIsPdfEncrypted(selected);
      if (encStatus.isEncrypted) {
        setError(
          `"${selected.name}" is already password-protected. Use Unlock PDF first if you want to change its password.`
        );
        return;
      }
      const count = await getPdfPageCount(selected);
      setFile(selected);
      setPageCount(count);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleProtect = async (e) => {
    e.preventDefault();
    if (!file) return;
    setError('');

    if (userPassword.length < 4) {
      setError('Please enter a Document Open Password of at least 4 characters.');
      return;
    }
    if (userPassword !== confirmPassword) {
      setError('Passwords do not match. Please re-enter the confirmation password.');
      return;
    }

    setIsProcessing(true);
    setProgress(15);

    try {
      const output = await protectPdfFile(
        file,
        {
          userPassword,
          ownerPassword: ownerPassword.trim() || userPassword,
          permissions: {
            allowPrinting,
            allowCopying,
            allowModifying,
            allowAnnotating,
          },
        },
        setProgress
      );

      setResult({
        blob: output.blob,
        filename: `${sanitizeBaseName(file.name)}-protected.pdf`,
        encryptionStandard: output.encryptionStandard,
      });

      recordToolTelemetry({
        toolName: 'protect-pdf',
        originalFileName: file.name,
        fileSize: file.size,
        outputFileSize: output.blob.size,
      });
    } catch (err) {
      setError(err.message || 'Failed to encrypt PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setPageCount(0);
    setUserPassword('');
    setConfirmPassword('');
    setOwnerPassword('');
    setResult(null);
    setError('');
    setProgress(0);
  };

  const strength = evaluatePasswordStrength(userPassword);

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isProcessing}
      progress={progress}
      progressLabel="Encrypting PDF streams with 128-bit AES..."
    >
      {result ? (
        <DownloadResultCard
          blob={result.blob}
          filename={result.filename}
          title="PDF Password Protection Applied!"
          subtitle="Anyone opening this document will now be prompted for your password."
          downloadLabel="Download Protected PDF"
          onReset={handleReset}
          extraDetails={
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              {result.encryptionStandard} • Encrypted locally in your browser
            </div>
          }
        />
      ) : !file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a PDF file to add password protection"
          buttonLabel="Select PDF File"
        />
      ) : (
        <form onSubmit={handleProtect} className="space-y-6">
          {/* File Header */}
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

          {/* Password Inputs */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Document Open Password *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={4}
                  maxLength={32}
                  value={userPassword}
                  onChange={(e) => setUserPassword(e.target.value)}
                  placeholder="Enter password (min 4 chars)"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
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
              {userPassword && (
                <div className="mt-2">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full transition-all ${strength.color}`}
                      style={{ width: strength.width }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] font-medium text-slate-500">
                    Strength: {strength.label}
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Confirm Open Password *
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={4}
                maxLength={32}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                  confirmPassword && confirmPassword !== userPassword
                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-emerald-600 focus:ring-emerald-500/20'
                }`}
              />
              {confirmPassword && confirmPassword !== userPassword && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">
                  Passwords do not match yet.
                </p>
              )}
            </div>
          </div>

          {/* Optional Permissions & Owner Password */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-slate-700 hover:text-slate-900"
            >
              <span>Document Permissions & Owner Password (Optional)</span>
              <ChevronDown
                className={`h-4 w-4 text-slate-400 transition-transform ${
                  showAdvanced ? 'rotate-180 text-emerald-600' : ''
                }`}
              />
            </button>

            {showAdvanced && (
              <div className="space-y-4 border-t border-slate-200 px-4 py-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Separate Owner Permissions Password (Optional)
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    maxLength={32}
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    placeholder="Defaults to Open Password if left blank"
                    className="w-full max-w-md rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={allowPrinting}
                      onChange={(e) => setAllowPrinting(e.target.checked)}
                      className="accent-emerald-600"
                    />
                    Allow printing document
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={allowCopying}
                      onChange={(e) => setAllowCopying(e.target.checked)}
                      className="accent-emerald-600"
                    />
                    Allow copying text and graphics
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={allowModifying}
                      onChange={(e) => setAllowModifying(e.target.checked)}
                      className="accent-emerald-600"
                    />
                    Allow modifying pages and assembly
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={allowAnnotating}
                      onChange={(e) => setAllowAnnotating(e.target.checked)}
                      className="accent-emerald-600"
                    />
                    Allow comments and form filling
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isProcessing || userPassword.length < 4}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-8 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              Encrypt & Protect PDF
            </button>
          </div>
        </form>
      )}
    </ToolPageLayout>
  );
}
