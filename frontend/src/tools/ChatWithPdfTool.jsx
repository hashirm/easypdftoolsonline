import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquareText,
  Send,
  FileText,
  Trash2,
  Download,
  Sparkles,
  Loader2,
  KeyRound,
  AlertTriangle,
} from 'lucide-react';
import ToolPageLayout from '../components/ToolPageLayout';
import FileDropzone from '../components/FileDropzone';
import { getToolById } from '../services/toolsCatalog';
import {
  validateUploadedFile,
  formatBytes,
  sanitizeBaseName,
  triggerBlobDownload,
} from '../services/fileValidation';
import { extractPdfPagesForAi, askQuestionToPdfAi } from '../services/aiService';
import { recordToolTelemetry } from '../services/api';

const STARTER_QUESTIONS = [
  'Give me a clear executive summary of this PDF.',
  'What are the key dates, numbers, or deadlines mentioned?',
  'List the main action items, requirements, or conclusions.',
  'Are there any important conditions, risks, or limitations?',
];

export default function ChatWithPdfTool() {
  const tool = getToolById('chat-with-pdf');
  const chatEndRef = useRef(null);

  const [file, setFile] = useState(null);
  const [indexedData, setIndexedData] = useState(null);
  const [messages, setMessages] = useState([]);
  const [questionInput, setQuestionInput] = useState('');
  const [isIndexing, setIsIndexing] = useState(false);
  const [indexProgress, setIndexProgress] = useState(0);
  const [isAsking, setIsAsking] = useState(false);
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [sessionApiKey, setSessionApiKey] = useState(
    () => sessionStorage.getItem('epdf_gemini_session_key') || ''
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (messages.length > 1) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages, isAsking]);

  const handleFileSelected = async ([selected]) => {
    if (!selected) return;
    setError('');
    setMessages([]);
    setIndexedData(null);

    const check = await validateUploadedFile(selected, 'pdf');
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setIsIndexing(true);
    setIndexProgress(15);
    try {
      const parsed = await extractPdfPagesForAi(selected, {}, (p) =>
        setIndexProgress(Math.min(100, p * 2))
      );
      setFile(selected);
      setIndexedData(parsed);

      if (parsed.hasSelectableText) {
        setMessages([
          {
            id: 'welcome',
            role: 'assistant',
            content: `Indexed "${selected.name}" (${parsed.totalPages} ${
              parsed.totalPages === 1 ? 'page' : 'pages'
            }, ${parsed.totalChars.toLocaleString()} selectable characters). Ask any question below or click a starter prompt!`,
          },
        ]);
      }

      recordToolTelemetry({
        toolName: 'chat-with-pdf',
        originalFileName: selected.name,
        fileSize: selected.size,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setIsIndexing(false);
    }
  };

  const handleSaveSessionKey = (val) => {
    setSessionApiKey(val);
    try {
      if (val.trim()) sessionStorage.setItem('epdf_gemini_session_key', val.trim());
      else sessionStorage.removeItem('epdf_gemini_session_key');
    } catch {
      // Ignore
    }
  };

  const submitQuestion = async (rawQuestion) => {
    const cleanQ = String(rawQuestion || '').trim();
    if (!cleanQ || !indexedData || isAsking) return;

    setError('');
    setQuestionInput('');
    const userMsg = { id: `u-${Date.now()}`, role: 'user', content: cleanQ };
    const updatedHistory = [...messages.filter((m) => m.id !== 'welcome'), userMsg];
    setMessages((prev) => [...prev, userMsg]);
    setIsAsking(true);

    try {
      const res = await askQuestionToPdfAi({
        pages: indexedData.pages,
        documentName: file?.name,
        question: cleanQ,
        chatHistory: updatedHistory,
        sessionApiKey,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          engine: res.engine,
          usedFallback: res.usedFallback,
        },
      ]);
    } catch (err) {
      setError(err.message || 'Could not generate answer.');
    } finally {
      setIsAsking(false);
    }
  };

  const handleExportTranscript = () => {
    if (!file || messages.length === 0) return;
    const lines = messages.map(
      (m) => `[${m.role === 'user' ? 'You' : 'PDF Assistant'}]\n${m.content}`
    );
    const blob = new Blob(
      [`Chat Transcript — ${file.name}\n${'='.repeat(48)}\n\n${lines.join('\n\n')}`],
      { type: 'text/plain;charset=utf-8' }
    );
    triggerBlobDownload(blob, `${sanitizeBaseName(file.name)}-chat-transcript.txt`);
  };

  const handleReset = () => {
    setFile(null);
    setIndexedData(null);
    setMessages([]);
    setQuestionInput('');
    setError('');
  };

  return (
    <ToolPageLayout
      tool={tool}
      error={error}
      onDismissError={() => setError('')}
      isProcessing={isIndexing}
      progress={indexProgress}
      progressLabel="Indexing PDF pages locally for Q&A..."
    >
      {!file ? (
        <FileDropzone
          accept={tool.accept}
          multiple={false}
          onFilesSelected={handleFileSelected}
          dropLabel="Drag & drop a PDF file to start asking questions"
          buttonLabel="Select PDF File"
        />
      ) : (
        <div className="space-y-4">
          {/* Document Info Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <FileText className="h-5 w-5 shrink-0 text-indigo-600" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{file.name}</p>
                <p className="text-xs text-slate-500">
                  {indexedData?.totalPages || 0} pages indexed • {formatBytes(file.size)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowKeyBox((p) => !p)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                API Key
              </button>
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={handleExportTranscript}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Chat
                </button>
              )}
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Change PDF
              </button>
            </div>
          </div>

          {showKeyBox && (
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3.5">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Optional Free Google Gemini API Key (Session-Only)
              </label>
              <input
                type="password"
                value={sessionApiKey}
                onChange={(e) => handleSaveSessionKey(e.target.value)}
                placeholder="AIzaSy... (Leave empty to use server AI or local BM25 passage search)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          {/* Scanned PDF Warning */}
          {indexedData && !indexedData.hasSelectableText ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="text-sm font-bold">Scanned Image PDF Detected</p>
                  <p className="mt-0.5 text-amber-800">
                    This PDF has zero selectable text characters. Run our AI OCR tool first to
                    transcribe scanned pages into editable text.
                  </p>
                </div>
              </div>
              <Link
                to="/ai-ocr"
                className="shrink-0 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700"
              >
                Open AI OCR Tool →
              </Link>
            </div>
          ) : (
            <>
              {/* Starter Prompt Chips */}
              <div className="flex flex-wrap gap-2">
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={isAsking}
                    onClick={() => submitQuestion(q)}
                    className="rounded-full border border-indigo-200 bg-indigo-50/60 px-3 py-1.5 text-left text-xs font-medium text-indigo-800 transition-colors hover:bg-indigo-100 disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Conversation Window */}
              <div className="h-[380px] space-y-3.5 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-2xs ${
                        msg.role === 'user'
                          ? 'bg-indigo-600 text-white'
                          : 'border border-slate-200 bg-white text-slate-800'
                      }`}
                    >
                      {msg.role === 'assistant' && msg.engine && (
                        <div className="mb-1.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                          <Sparkles className="h-3 w-3" />
                          <span>
                            {msg.usedFallback ? 'Local Passage Retrieval' : 'Gemini AI'}
                          </span>
                        </div>
                      )}
                      <div className="whitespace-pre-wrap">{msg.content}</div>
                    </div>
                  </div>
                ))}

                {isAsking && (
                  <div className="flex justify-start">
                    <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold text-slate-600">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                      Searching pages and composing answer...
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitQuestion(questionInput);
                }}
                className="flex items-center gap-2.5"
              >
                <input
                  type="text"
                  value={questionInput}
                  onChange={(e) => setQuestionInput(e.target.value)}
                  disabled={isAsking}
                  placeholder={`Ask a question about "${file.name}"...`}
                  aria-label="Ask a question about your PDF"
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  type="submit"
                  disabled={isAsking || !questionInput.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-xs transition-colors hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Ask</span>
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </ToolPageLayout>
  );
}
