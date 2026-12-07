import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckCircle2,
  HelpCircle,
  ImagePlus,
  Loader2,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AiErrorBanner, EmptyState } from '@/components/ui/Common';
import { ApiClientError, scanHandwrittenImageApi } from '@/lib/api';
import { formatBytes } from '@/lib/gamification';
import { useStudyVerse } from '@/store/StudyVerseContext';
import type { Material } from '@/types/studyverse';

export const HandwrittenScannerPage: React.FC = () => {
  const { addMaterial, pushToast } = useStudyVerse();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [titleHint, setTitleHint] = useState('');
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<{ code?: string; message: string; retryable?: boolean } | null>(
    null
  );

  const [scanResult, setScanResult] = useState<{
    title: string;
    extractedText: string;
    confidence: 'high' | 'medium' | 'low';
    structureSummary: string;
    illegibleParts: string[];
  } | null>(null);
  const [savedMaterialId, setSavedMaterialId] = useState<string | null>(null);

  const handleChooseFile = (file: File) => {
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      setError({ message: 'Please upload a JPG, PNG, or WebP photograph of your handwritten notes.' });
      return;
    }
    setError(null);
    setSelectedFile(file);
    setScanResult(null);
    setSavedMaterialId(null);
    const reader = new FileReader();
    reader.onload = () => setPreviewUrl(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);
  };

  const handleScan = async () => {
    if (!selectedFile) return;
    setError(null);
    setScanning(true);
    try {
      const res = await scanHandwrittenImageApi(selectedFile, titleHint);
      setScanResult({
        title: res.ocr.title,
        extractedText: res.ocr.extractedText,
        confidence: res.ocr.confidence,
        structureSummary: res.ocr.structureSummary,
        illegibleParts: res.ocr.illegibleParts,
      });
      pushToast({
        title: 'Handwritten Notes Transcribed',
        description: `Extracted ${res.ocr.wordCount} words with ${res.ocr.confidence} confidence.`,
        variant: 'success',
      });
    } catch (err) {
      const apiErr = err instanceof ApiClientError ? err : null;
      setError({
        code: apiErr?.code,
        message: apiErr?.message || 'OCR extraction failed.',
        retryable: apiErr?.retryable ?? true,
      });
    } finally {
      setScanning(false);
    }
  };

  const handleSaveToWorkspace = () => {
    if (!scanResult || !scanResult.extractedText.trim()) return;
    const id = `mat-ocr-${Date.now()}`;
    const wordCount = scanResult.extractedText.trim().split(/\s+/).length;
    const material: Material = {
      id,
      title: scanResult.title.trim() || 'Scanned Handwritten Notes',
      sourceType: 'ocr',
      fileName: selectedFile?.name,
      fileSize: selectedFile?.size,
      extractedText: scanResult.extractedText.trim(),
      wordCount,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    addMaterial(material);
    setSavedMaterialId(id);
    pushToast({
      title: 'Saved to My Materials',
      description: `"${material.title}" is now active across all AI study tools.`,
      variant: 'success',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Handwritten Notes Scanner (OCR)
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Upload photos of notebook pages or whiteboard notes to transcribe them into structured, editable study material.
        </p>
      </div>

      <AiErrorBanner error={error} onRetry={handleScan} onDismiss={() => setError(null)} />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload & Image Preview */}
        <div className="sv-card space-y-4 p-5 lg:col-span-5">
          <div>
            <label htmlFor="ocr-title-hint" className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Topic / Chapter Hint (Optional)
            </label>
            <input
              id="ocr-title-hint"
              type="text"
              value={titleHint}
              onChange={(e) => setTitleHint(e.target.value)}
              placeholder="e.g., Organic Chemistry Reaction Mechanisms"
              className="sv-input"
            />
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-label="Upload handwritten note photo"
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileRef.current?.click();
              }
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) handleChooseFile(f);
            }}
            onClick={() => fileRef.current?.click()}
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition hover:border-brand-400 dark:border-slate-700 dark:bg-navy-950/50"
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleChooseFile(f);
                e.target.value = '';
              }}
            />
            {previewUrl ? (
              <div className="w-full space-y-2">
                <img
                  src={previewUrl}
                  alt="Handwritten notes preview"
                  className="mx-auto max-h-72 rounded-xl border border-slate-200 object-contain dark:border-slate-700"
                />
                <p className="text-xs text-slate-500">
                  {selectedFile?.name} ({formatBytes(selectedFile?.size)}) • Click to replace
                </p>
              </div>
            ) : (
              <>
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-600 dark:bg-brand-950/70 dark:text-brand-400">
                  <ImagePlus className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Drop handwritten note photo here or click to upload
                </p>
                <p className="mt-1 text-xs text-slate-500">Supports JPG, PNG, WebP (up to 20 MB)</p>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={!selectedFile || scanning}
            onClick={handleScan}
            className="sv-btn-primary w-full"
          >
            {scanning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Running Vision OCR...
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" />
                Extract Handwritten Text
              </>
            )}
          </button>
        </div>

        {/* Transcribed Output Editor */}
        <div className="sv-card p-5 lg:col-span-7">
          {!scanResult ? (
            <EmptyState
              icon={<Sparkles className="h-6 w-6" />}
              title="Ready to digitize your notes"
              description="Upload a clear photo of handwritten pages and click Extract Handwritten Text. You can review and edit formulas or headings before saving."
            />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                <div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                      scanResult.confidence === 'high'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : scanResult.confidence === 'medium'
                        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                        : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                    }`}
                  >
                    OCR Confidence: {scanResult.confidence}
                  </span>
                  {scanResult.structureSummary && (
                    <p className="mt-1 text-xs text-slate-500">{scanResult.structureSummary}</p>
                  )}
                </div>
                {savedMaterialId ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                    Saved to Workspace
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleSaveToWorkspace}
                    className="sv-btn-primary"
                  >
                    Save as Study Material
                  </button>
                )}
              </div>

              {scanResult.illegibleParts.length > 0 && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Unclear segments flagged for review:</p>
                    <p className="mt-0.5">{scanResult.illegibleParts.join(' • ')}</p>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="ocr-material-title" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Material Title
                </label>
                <input
                  id="ocr-material-title"
                  type="text"
                  value={scanResult.title}
                  onChange={(e) =>
                    setScanResult((s) => (s ? { ...s, title: e.target.value } : s))
                  }
                  className="sv-input font-semibold"
                />
              </div>

              <div>
                <label htmlFor="ocr-extracted-text" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Extracted Text (Editable before saving)
                </label>
                <textarea
                  id="ocr-extracted-text"
                  rows={12}
                  value={scanResult.extractedText}
                  onChange={(e) =>
                    setScanResult((s) => (s ? { ...s, extractedText: e.target.value } : s))
                  }
                  className="sv-input font-mono text-xs leading-relaxed"
                />
              </div>

              {savedMaterialId && (
                <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => navigate('/notes')}
                    className="sv-btn-secondary"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-brand-500" />
                    Generate Smart Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/flashcards')}
                    className="sv-btn-secondary"
                  >
                    <Zap className="h-3.5 w-3.5 text-violet-500" />
                    Build Flashcards
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/quiz')}
                    className="sv-btn-secondary"
                  >
                    <HelpCircle className="h-3.5 w-3.5 text-emerald-500" />
                    Practice Quiz
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
