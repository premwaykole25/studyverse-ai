import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FileUp,
  HelpCircle,
  Loader2,
  MessageSquare,
  Mic,
  Network,
  PenTool,
  Sparkles,
  Trash2,
  Type,
  Users,
  Youtube,
  Zap,
} from 'lucide-react';
import {
  ConfirmDialog,
  EmptyState,
  getSourceIcon,
} from '@/components/ui/Common';
import {
  ApiClientError,
  importYouTubeMaterial,
  submitPastedMaterial,
  uploadMaterialFile,
} from '@/lib/api';
import { formatBytes } from '@/lib/gamification';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { Material } from '@/types/studyverse';

const ACCEPTED_EXTENSIONS = '.pdf,.ppt,.pptx,.doc,.docx,.txt,.md';

export const WorkspacePage: React.FC = () => {
  const {
    state,
    activeMaterial,
    setActiveMaterialId,
    addMaterial,
    deleteMaterial,
    pushToast,
  } = useStudyVerse();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<'file' | 'paste' | 'youtube'>('file');
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [youtubeFallbackNeeded, setYoutubeFallbackNeeded] = useState(false);

  // Paste Text / Fallback form
  const [pasteTitle, setPasteTitle] = useState('');
  const [pasteSubject, setPasteSubject] = useState('');
  const [pasteText, setPasteText] = useState('');

  // YouTube form
  const [youtubeUrl, setYoutubeUrl] = useState('');

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Material | null>(null);

  const handleFileProcess = async (file: File) => {
    setErrorMsg(null);
    const maxBytes = 20 * 1024 * 1024;
    if (file.size > maxBytes) {
      setErrorMsg('File exceeds the 20 MB maximum size limit.');
      return;
    }

    setUploading(true);
    setUploadProgress(10);
    setStatusMessage(`Uploading and extracting text from "${file.name}"...`);

    try {
      const res = await uploadMaterialFile(file, (pct) => setUploadProgress(pct));
      const m = res.material;

      const created: Material = {
        id: `mat-${Date.now()}`,
        title: m.title,
        sourceType: m.sourceType,
        fileName: m.fileName,
        fileSize: m.fileSize,
        extractedText: m.extractedText,
        wordCount: m.wordCount,
        pageCount: m.pageCount,
        slideCount: m.slideCount,
        ocrRequired: m.ocrRequired,
        warning: m.warning,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      addMaterial(created);
      setStatusMessage(
        m.ocrRequired
          ? 'Scanned PDF detected — OCR notice attached.'
          : `Successfully extracted ${m.wordCount} words.`
      );
      pushToast({
        title: m.ocrRequired ? 'Scanned PDF Detected' : 'Material Imported',
        description: m.ocrRequired
          ? 'This PDF appears scanned. Review the OCR notice in the preview.'
          : `"${m.title}" is ready in your StudyVerse workspace.`,
        variant: m.ocrRequired ? 'warning' : 'success',
      });
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : 'Failed to extract document text.';
      setErrorMsg(message);
      pushToast({ title: 'Upload Failed', description: message, variant: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const handlePasteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!pasteTitle.trim()) {
      setErrorMsg('Please enter a document or chapter title.');
      return;
    }
    if (pasteText.trim().length < 30) {
      setErrorMsg('Please paste at least 30 characters of study content.');
      return;
    }

    setUploading(true);
    setStatusMessage('Validating and indexing study text...');
    try {
      const res = await submitPastedMaterial({
        title: pasteTitle.trim(),
        text: pasteText.trim(),
        sourceType: youtubeFallbackNeeded ? 'youtube' : 'text',
        youtubeUrl: youtubeFallbackNeeded && youtubeUrl ? youtubeUrl : undefined,
      });

      const created: Material = {
        id: `mat-${Date.now()}`,
        title: res.material.title,
        subject: pasteSubject.trim() || undefined,
        sourceType: res.material.sourceType,
        extractedText: res.material.extractedText,
        wordCount: res.material.wordCount,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      addMaterial(created);
      setPasteTitle('');
      setPasteSubject('');
      setPasteText('');
      setYoutubeFallbackNeeded(false);
      pushToast({
        title: 'Material Created',
        description: `"${created.title}" (${created.wordCount} words) is ready.`,
        variant: 'success',
      });
    } catch (err) {
      const message = err instanceof ApiClientError ? err.message : 'Failed to save material.';
      setErrorMsg(message);
    } finally {
      setUploading(false);
    }
  };

  const handleYouTubeImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setYoutubeFallbackNeeded(false);
    if (!youtubeUrl.trim()) {
      setErrorMsg('Please enter a YouTube video URL.');
      return;
    }

    setUploading(true);
    setStatusMessage('Fetching YouTube captions/transcript...');
    try {
      const res = await importYouTubeMaterial(youtubeUrl.trim());
      const created: Material = {
        id: `mat-${Date.now()}`,
        title: res.material.title,
        sourceType: 'youtube',
        extractedText: res.material.extractedText,
        wordCount: res.material.wordCount,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      addMaterial(created);
      setYoutubeUrl('');
      pushToast({
        title: 'YouTube Transcript Imported',
        description: `"${created.title}" (${created.wordCount} words) extracted.`,
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      const message = apiErr?.message || 'Could not retrieve YouTube captions.';
      setErrorMsg(message);
      if (apiErr?.code === 'TRANSCRIPT_UNAVAILABLE') {
        setYoutubeFallbackNeeded(true);
        setPasteTitle('YouTube Lecture Transcript');
      }
    } finally {
      setUploading(false);
    }
  };

  const quickTools = [
    { label: 'Smart Notes', icon: BookOpen, to: '/notes', color: 'text-brand-600' },
    { label: 'Flashcards', icon: Zap, to: '/flashcards', color: 'text-violet-600' },
    { label: 'AI Quiz', icon: HelpCircle, to: '/quiz', color: 'text-emerald-600' },
    { label: 'AI Tutor', icon: MessageSquare, to: '/tutor', color: 'text-blue-600' },
    { label: 'Voice Teacher', icon: Mic, to: '/voice-teacher', color: 'text-indigo-500' },
    { label: 'Mind Map', icon: Network, to: '/mind-maps', color: 'text-amber-600' },
    { label: 'Answer Evaluator', icon: PenTool, to: '/answer-evaluator', color: 'text-emerald-500' },
    { label: 'Revision Sheet', icon: FileText, to: '/revision', color: 'text-rose-600' },
    { label: 'Mock Exam', icon: ClipboardCheck, to: '/exam-simulator', color: 'text-indigo-600' },
    { label: 'Study Rooms', icon: Users, to: '/study-rooms', color: 'text-violet-500' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            AI Study Workspace & Content Import
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Upload documents, paste lecture notes, or extract YouTube transcripts to power every AI study tool.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/handwritten-scanner')}
          className="sv-btn-secondary shrink-0"
        >
          <Camera className="h-4 w-4 text-brand-500" />
          Scan Handwritten Photo (OCR)
        </button>
      </div>

      {/* Smart Content Import Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900 sm:p-6">
        <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200 pb-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setTab('file');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'file'
                ? 'bg-brand-600 text-white shadow-soft'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-navy-950 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <FileUp className="h-4 w-4" />
            Upload File (PDF, PPTX, DOCX, TXT)
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('paste');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'paste'
                ? 'bg-brand-600 text-white shadow-soft'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-navy-950 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Type className="h-4 w-4" />
            Paste Text
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('youtube');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'youtube'
                ? 'bg-brand-600 text-white shadow-soft'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-navy-950 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Youtube className="h-4 w-4" />
            YouTube Video URL
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{errorMsg}</p>
          </div>
        )}

        {tab === 'file' && (
          <div>
            <div
              role="button"
              tabIndex={0}
              aria-label="Upload study document"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handleFileProcess(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition ${
                dragging
                  ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/30'
                  : 'border-slate-300 bg-slate-50/70 hover:border-brand-400 dark:border-slate-700 dark:bg-navy-950/40'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_EXTENSIONS}
                className="hidden"
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  if (chosen) handleFileProcess(chosen);
                  e.target.value = '';
                }}
              />
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-600 dark:bg-brand-950/70 dark:text-brand-400">
                {uploading ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <FileUp className="h-6 w-6" />
                )}
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Drag and drop your study document here, or click to browse
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Supports PDF, PPT, PPTX, DOC, DOCX, and TXT (up to 20 MB)
              </p>
            </div>

            {uploading && (
              <div className="mt-4 space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                  <span>{statusMessage}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-brand-600 transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'paste' && (
          <form onSubmit={handlePasteSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ws-paste-title" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Document / Chapter Title *
                </label>
                <input
                  id="ws-paste-title"
                  type="text"
                  value={pasteTitle}
                  onChange={(e) => setPasteTitle(e.target.value)}
                  placeholder="e.g., Operating Systems: Process Scheduling"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="ws-paste-subject" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Subject (Optional)
                </label>
                <input
                  id="ws-paste-subject"
                  type="text"
                  value={pasteSubject}
                  onChange={(e) => setPasteSubject(e.target.value)}
                  placeholder="e.g., Computer Science"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-white"
                />
              </div>
            </div>
            <div>
              <label htmlFor="ws-paste-text" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Study Text / Transcript Content *
              </label>
              <textarea
                id="ws-paste-text"
                rows={7}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste chapter notes, textbook excerpts, or lecture transcripts..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Create Study Workspace
            </button>
          </form>
        )}

        {tab === 'youtube' && (
          <div className="space-y-4">
            <form onSubmit={handleYouTubeImport} className="flex flex-col gap-3 sm:flex-row">
              <input
                type="url"
                value={youtubeUrl}
                onChange={(e) => setYoutubeUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-navy-950 dark:text-white"
              />
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Youtube className="h-4 w-4" />
                )}
                Extract Transcript
              </button>
            </form>

            {youtubeFallbackNeeded && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-800/60 dark:bg-amber-950/30">
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                  Transcript Fallback: Paste captions manually
                </p>
                <p className="mt-1 text-xs text-amber-800/90 dark:text-amber-300/90">
                  StudyVerse never fabricates video transcripts when captions are disabled. Paste the transcript below to create your study workspace:
                </p>
                <form onSubmit={handlePasteSubmit} className="mt-3 space-y-3">
                  <input
                    type="text"
                    value={pasteTitle}
                    onChange={(e) => setPasteTitle(e.target.value)}
                    placeholder="Video Lecture Title"
                    className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm dark:border-amber-800 dark:bg-navy-950 dark:text-white"
                  />
                  <textarea
                    rows={5}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Paste YouTube transcript text here..."
                    className="w-full rounded-xl border border-amber-300 bg-white p-3 text-sm dark:border-amber-800 dark:bg-navy-950 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    Save Pasted Transcript
                  </button>
                </form>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Materials Library + Active Material Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Saved Materials List */}
        <div className="space-y-3 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Your Study Materials ({state.materials.length})
          </h2>

          {state.materials.length === 0 ? (
            <EmptyState
              icon={<FileUp className="h-6 w-6" />}
              title="No materials yet"
              description="Upload a PDF, PPTX, DOCX, TXT, or YouTube video above to get started."
            />
          ) : (
            <div className="space-y-2.5">
              {state.materials.map((m) => {
                const isActive = activeMaterial?.id === m.id;
                return (
                  <div
                    key={m.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isActive}
                    onClick={() => setActiveMaterialId(m.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveMaterialId(m.id);
                      }
                    }}
                    className={`cursor-pointer rounded-2xl border p-4 transition ${
                      isActive
                        ? 'border-brand-500 bg-brand-50/40 shadow-soft dark:border-brand-500 dark:bg-brand-950/30'
                        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-navy-900'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-navy-950">
                          {getSourceIcon(m.sourceType)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                            {m.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="uppercase">{m.sourceType}</span>
                            <span>• {m.wordCount} words</span>
                            {m.fileSize ? <span>• {formatBytes(m.fileSize)}</span> : null}
                            {m.pageCount ? <span>• {m.pageCount} pages</span> : null}
                            {m.slideCount ? <span>• {m.slideCount} slides</span> : null}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete ${m.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(m);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Material Preview & AI Tool Launcher */}
        <div className="lg:col-span-7">
          {!activeMaterial ? (
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title="Select or upload a material"
              description="Choose any material on the left to inspect its extracted text and launch AI study tools."
            />
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft dark:border-slate-800 dark:bg-navy-900 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Extracted & Ready
                  </span>
                  <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                    {activeMaterial.title}
                  </h2>
                </div>
              </div>

              {activeMaterial.warning && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <p>{activeMaterial.warning}</p>
                </div>
              )}

              {/* Quick Launch AI Study Tools */}
              <div className="mt-4">
                <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Launch AI Study Tools for This Material
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {quickTools.map((tool) => {
                    const Icon = tool.icon;
                    return (
                      <button
                        key={tool.to}
                        type="button"
                        onClick={() => navigate(tool.to)}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-brand-300 hover:bg-white dark:border-slate-700 dark:bg-navy-950 dark:text-slate-200 dark:hover:border-brand-700"
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${tool.color}`} />
                        <span className="truncate">{tool.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Extracted Text Preview */}
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-500">
                  <span>EXTRACTED TEXT PREVIEW</span>
                  <span>{activeMaterial.wordCount} words</span>
                </div>
                <div className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-navy-950 dark:text-slate-300">
                  {activeMaterial.extractedText ||
                    'No selectable text extracted from this document.'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Study Material?"
        description={`This removes "${deleteTarget?.title}" and its associated generated notes, flashcards, mind maps, and tutor threads.`}
        confirmLabel="Delete Material"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMaterial(deleteTarget.id);
            pushToast({ title: 'Material Deleted', variant: 'info' });
          }
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
