'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ImageUploader from '@/components/wardrobe/image-uploader';
import { createClient } from '@/lib/supabase/client';
import type { GeminiClothingAnalysis } from '@/types/clothing';

type UploadStatus = 'idle' | 'uploading' | 'analyzing' | 'saving' | 'complete' | 'error';

interface UploadedImageInfo {
  itemId: string;
  path: string;
  publicUrl: string;
}

const AUTH_TIMEOUT_MS = 15_000;
const UPLOAD_TIMEOUT_MS = 30_000;
const ANALYZE_TIMEOUT_MS = 45_000;
const SAVE_TIMEOUT_MS = 20_000;

class UserCancelledError extends Error {
  constructor() {
    super('Upload cancelled.');
    this.name = 'UserCancelledError';
  }
}

async function runWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string,
  signal?: AbortSignal
): Promise<T> {
  if (signal?.aborted) {
    throw new UserCancelledError();
  }

  let timerId: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;

  const racePromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => {
      const err = new Error(timeoutMessage);
      err.name = 'TimeoutError';
      reject(err);
    }, timeoutMs);

    if (signal) {
      onAbort = () => reject(new UserCancelledError());
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });

  try {
    return await Promise.race([promise, racePromise]);
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
    if (signal && onAbort) {
      signal.removeEventListener('abort', onAbort);
    }
  }
}

function toFriendlyErrorMessage(err: unknown, httpStatus?: number): string {
  if (httpStatus === 503) {
    return 'Gemini AI is temporarily unavailable due to high demand. Your photo is preserved—please try again in a moment.';
  }
  if (httpStatus === 429) {
    return 'Gemini AI is receiving too many requests right now. Your photo is preserved—please wait a moment and try again.';
  }
  if (httpStatus === 504) {
    return 'Clothing analysis took too long to respond. Your photo is preserved—please try again.';
  }

  if (err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError')) {
    return err.message && !err.message.toLowerCase().includes('aborted')
      ? err.message
      : 'The request timed out. Your photo is preserved—please try again.';
  }

  const raw = err instanceof Error ? err.message : 'An unexpected error occurred during processing.';
  const lower = raw.toLowerCase();

  if (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded')
  ) {
    return 'Gemini AI is temporarily unavailable due to high demand. Your photo is preserved—please try again in a moment.';
  }

  // Never surface raw JSON blobs from upstream APIs in the UI
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string }; message?: string };
      const nestedMsg = parsed.error?.message || parsed.message;
      if (nestedMsg && !nestedMsg.trim().startsWith('{')) {
        return nestedMsg;
      }
    } catch {
      // Fall through to generic friendly message
    }
    return 'Unable to analyze this clothing photo right now. Please try again.';
  }

  return raw;
}

export default function AddWardrobeItemPage() {
  const router = useRouter();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isPreprocessing, setIsPreprocessing] = useState<boolean>(false);
  const [status, setStatus] = useState<UploadStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<UploadedImageInfo | null>(null);
  const [analysisResult, setAnalysisResult] = useState<GeminiClothingAnalysis | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [savedItemId, setSavedItemId] = useState<string | null>(null);

  const inFlightRef = useRef(false);
  const isMountedRef = useRef(true);
  const cancelRequestedRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const savedItemIdRef = useRef<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cancelRequestedRef.current = true;
      abortControllerRef.current?.abort('unmounted');
    };
  }, []);

  const handleUploadAndAnalyze = async () => {
    if (inFlightRef.current || isPreprocessing) return;

    if (!selectedFile) {
      setErrorMessage('Please select a clothing image before continuing.');
      return;
    }

    // Prevent duplicate database inserts or storage uploads for an already-saved item
    if (savedItemIdRef.current && uploadResult && analysisResult) {
      setErrorMessage(null);
      setStatus('complete');
      return;
    }

    inFlightRef.current = true;
    cancelRequestedRef.current = false;
    setErrorMessage(null);

    const attemptController = new AbortController();
    abortControllerRef.current = attemptController;

    let currentUpload = uploadResult;
    let currentAnalysis = analysisResult;

    try {
      const supabase = createClient();

      // 1. Retrieve authenticated user (only when upload is needed; server routes verify auth too)
      if (!currentUpload) {
        setStatus('uploading');

        const {
          data: { user },
          error: authError,
        } = await runWithTimeout(
          supabase.auth.getUser(),
          AUTH_TIMEOUT_MS,
          'Authentication check timed out. Please try again.',
          attemptController.signal
        );

        if (authError || !user) {
          throw new Error('Authentication required: Please sign in to add clothing items.');
        }

        // 2. Upload image to Supabase Storage (skipped on retry if already uploaded)
        const fileExt = selectedFile.name.split('.').pop()?.toLowerCase() || 'png';
        const itemId = crypto.randomUUID();
        const storagePath = `${user.id}/${itemId}.${fileExt}`;

        const { data: storageData, error: storageError } = await runWithTimeout(
          supabase.storage.from('wardrobe-images').upload(storagePath, selectedFile, {
            cacheControl: '3600',
            upsert: false,
          }),
          UPLOAD_TIMEOUT_MS,
          'Image upload timed out. Please check your connection and try again.',
          attemptController.signal
        );

        if (storageError || !storageData) {
          throw new Error(`Storage Upload Error: ${storageError?.message || 'Upload failed.'}`);
        }

        const { data: publicUrlData } = supabase.storage
          .from('wardrobe-images')
          .getPublicUrl(storageData.path);

        currentUpload = {
          itemId,
          path: storageData.path,
          publicUrl: publicUrlData.publicUrl,
        };

        if (isMountedRef.current) {
          setUploadResult(currentUpload);
        }
      }

      if (attemptController.signal.aborted || cancelRequestedRef.current) {
        throw new UserCancelledError();
      }

      // 3. Trigger Gemini Vision analysis API (skipped on retry if analysis already succeeded)
      if (!currentAnalysis) {
        setStatus('analyzing');

        const analyzeController = new AbortController();
        const forwardAttemptAbort = () => analyzeController.abort('attempt-aborted');
        attemptController.signal.addEventListener('abort', forwardAttemptAbort, { once: true });

        const analyzeTimer = setTimeout(() => {
          analyzeController.abort('analyze-timeout');
        }, ANALYZE_TIMEOUT_MS);

        let analyzeResponse: Response;
        let analyzeBodyText = '';

        try {
          analyzeResponse = await fetch('/api/gemini-clothing-analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ storagePath: currentUpload.path }),
            signal: analyzeController.signal,
          });
          analyzeBodyText = await analyzeResponse.text();
        } catch (fetchErr: unknown) {
          if (cancelRequestedRef.current || attemptController.signal.aborted) {
            throw new UserCancelledError();
          }
          if (analyzeController.signal.aborted) {
            throw new Error(toFriendlyErrorMessage(fetchErr, 504));
          }
          throw fetchErr;
        } finally {
          clearTimeout(analyzeTimer);
          attemptController.signal.removeEventListener('abort', forwardAttemptAbort);
        }

        let analyzeJson: {
          success?: boolean;
          error?: string;
          modelUsed?: string;
          data?: GeminiClothingAnalysis;
        } | null = null;

        if (analyzeBodyText) {
          try {
            analyzeJson = JSON.parse(analyzeBodyText) as {
              success?: boolean;
              error?: string;
              modelUsed?: string;
              data?: GeminiClothingAnalysis;
            };
          } catch {
            analyzeJson = null;
          }
        }

        if (!analyzeResponse.ok || !analyzeJson?.success || !analyzeJson.data) {
          const fallbackMessage =
            analyzeJson?.error || 'Gemini image analysis failed. Please try again.';
          throw new Error(toFriendlyErrorMessage(new Error(fallbackMessage), analyzeResponse.status));
        }

        currentAnalysis = analyzeJson.data;
        if (isMountedRef.current) {
          setAnalysisResult(currentAnalysis);
          setModelUsed(analyzeJson.modelUsed ?? null);
        }
      }

      if (attemptController.signal.aborted || cancelRequestedRef.current) {
        throw new UserCancelledError();
      }

      // 4. Persist to database via server route (logs duration, enforces idempotency on itemId)
      if (savedItemIdRef.current !== currentUpload.itemId) {
        setStatus('saving');

        const saveController = new AbortController();
        const saveTimer = setTimeout(() => {
          saveController.abort('save-timeout');
        }, SAVE_TIMEOUT_MS);

        let saveResponse: Response;
        let saveBodyText = '';

        try {
          saveResponse = await fetch('/api/wardrobe/items', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              id: currentUpload.itemId,
              storagePath: currentUpload.path,
              analysis: currentAnalysis,
            }),
            signal: saveController.signal,
          });
          saveBodyText = await saveResponse.text();
        } catch (saveErr: unknown) {
          if (saveController.signal.aborted) {
            throw new Error('Saving to your wardrobe timed out. Please try again.');
          }
          throw saveErr;
        } finally {
          clearTimeout(saveTimer);
        }

        let saveJson: { success?: boolean; error?: string; id?: string } | null = null;
        if (saveBodyText) {
          try {
            saveJson = JSON.parse(saveBodyText) as {
              success?: boolean;
              error?: string;
              id?: string;
            };
          } catch {
            saveJson = null;
          }
        }

        if (!saveResponse.ok || !saveJson?.success) {
          throw new Error(saveJson?.error || 'Failed to save clothing item to your wardrobe.');
        }

        savedItemIdRef.current = currentUpload.itemId;
        if (isMountedRef.current) {
          setSavedItemId(currentUpload.itemId);
        }
      }

      if (isMountedRef.current) {
        setAnalysisResult(currentAnalysis);
        setStatus('complete');
        router.refresh();
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) return;

      // Never show a failure state if the user intentionally cancelled or if the item was already saved.
      if (
        err instanceof UserCancelledError ||
        cancelRequestedRef.current ||
        (currentUpload && savedItemIdRef.current === currentUpload.itemId)
      ) {
        setErrorMessage(null);
        setStatus(
          currentUpload && savedItemIdRef.current === currentUpload.itemId ? 'complete' : 'idle'
        );
        return;
      }

      setErrorMessage(toFriendlyErrorMessage(err));
      setStatus('error');
    } finally {
      inFlightRef.current = false;
      if (abortControllerRef.current === attemptController) {
        abortControllerRef.current = null;
      }
      if (isMountedRef.current) {
        setStatus((prev) =>
          prev === 'uploading' || prev === 'analyzing' || prev === 'saving' ? 'idle' : prev
        );
      }
    }
  };

  const handleImageSelect = (file: File | null, isNewSourceFile = true) => {
    if (inFlightRef.current) return;
    setSelectedFile(file);
    setErrorMessage(null);
    setStatus('idle');

    // Only reset uploaded/analyzed cache when the chosen image file changes
    if (isNewSourceFile || !file) {
      setUploadResult(null);
      setAnalysisResult(null);
      setModelUsed(null);
      setSavedItemId(null);
      savedItemIdRef.current = null;
    }
  };

  const handleReset = () => {
    if (inFlightRef.current) return;
    cancelRequestedRef.current = false;
    setSelectedFile(null);
    setStatus('idle');
    setErrorMessage(null);
    setUploadResult(null);
    setAnalysisResult(null);
    setModelUsed(null);
    setSavedItemId(null);
    savedItemIdRef.current = null;
  };

  const handleNavigateToWardrobe = () => {
    cancelRequestedRef.current = true;
    abortControllerRef.current?.abort('user-cancelled');
    setErrorMessage(null);
    router.refresh();
    router.push('/wardrobe');
  };

  const isProcessing = status === 'uploading' || status === 'analyzing' || status === 'saving';

  const processingLabel =
    status === 'uploading'
      ? 'Uploading image...'
      : status === 'analyzing'
      ? 'Analyzing clothing...'
      : 'Saving to wardrobe...';

  const actionButtonLabel =
    status === 'error' && uploadResult && !analysisResult
      ? 'Retry Analysis'
      : status === 'error' && uploadResult && analysisResult && !savedItemId
      ? 'Retry Save'
      : 'Upload & Analyze';

  return (
    <div className="max-w-2xl space-y-6">
      {/* ── Header & Navigation ─────────────────────────────────── */}
      <div className="space-y-2">
        <Link
          href="/wardrobe"
          onClick={() => {
            cancelRequestedRef.current = true;
            abortControllerRef.current?.abort('user-navigated');
            router.refresh();
          }}
          className="inline-flex items-center text-xs font-medium text-rack-muted transition-colors hover:text-rack-accent"
        >
          ← Back to Wardrobe
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-rack-text">
          Add Clothing Item
        </h1>
        <p className="text-sm text-rack-muted">
          Select a photo of your clothing item to upload and automatically analyze it with Gemini AI.
        </p>
      </div>

      {/* ── Error Alert Banner ──────────────────────────────────── */}
      {errorMessage && (
        <div className="flex items-start justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          <div className="flex items-start gap-2.5">
            <svg className="h-4 w-4 mt-0.5 shrink-0 fill-current text-red-500" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
            <div>
              <p className="font-semibold text-red-800">Processing Failed</p>
              <p className="mt-0.5 text-red-700">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="font-semibold text-red-600 hover:text-red-800"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── Gemini Analysis Result View ────────────────────────── */}
      {status === 'complete' && analysisResult ? (
        <div className="space-y-6">
          {/* Storage Upload & Save Confirmation */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 flex items-center justify-between text-xs text-emerald-800">
            <div className="flex items-center gap-2">
              <svg className="h-4 w-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
              <span>
                Saved to your wardrobe &amp; analyzed with {modelUsed ?? 'Gemini AI'}
              </span>
            </div>
            {uploadResult && (
              <span className="font-mono text-[11px] bg-white/80 px-2 py-0.5 rounded border border-emerald-200 text-emerald-900 truncate max-w-[200px]">
                {uploadResult.path}
              </span>
            )}
          </div>

          {/* AI Analysis Card */}
          <div className="rounded-xl border border-rack-border bg-rack-surface p-6 space-y-5 shadow-xs">
            <div className="flex items-center justify-between border-b border-rack-border/60 pb-3">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-widest text-rack-accent">
                  Gemini Vision Analysis
                </span>
                <h2 className="text-lg font-semibold text-rack-text">
                  {analysisResult.item_name}
                </h2>
              </div>
              <span className="rounded-full bg-rack-accent/10 px-3 py-1 text-xs font-medium text-rack-accent capitalize">
                {analysisResult.category}
              </span>
            </div>

            {/* Extracted Attributes Grid */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="space-y-1 rounded-lg border border-rack-border/60 bg-rack-bg p-3">
                <span className="font-semibold uppercase tracking-wider text-rack-muted text-[10px]">
                  Item Type
                </span>
                <p className="font-medium text-rack-text capitalize">{analysisResult.item_type}</p>
              </div>

              <div className="space-y-1 rounded-lg border border-rack-border/60 bg-rack-bg p-3">
                <span className="font-semibold uppercase tracking-wider text-rack-muted text-[10px]">
                  Primary Color
                </span>
                <p className="font-medium text-rack-text capitalize">{analysisResult.primary_color}</p>
              </div>

              <div className="space-y-1 rounded-lg border border-rack-border/60 bg-rack-bg p-3">
                <span className="font-semibold uppercase tracking-wider text-rack-muted text-[10px]">
                  Secondary Colors
                </span>
                <p className="font-medium text-rack-text capitalize">
                  {analysisResult.secondary_colors.length > 0
                    ? analysisResult.secondary_colors.join(', ')
                    : 'None'}
                </p>
              </div>

              <div className="space-y-1 rounded-lg border border-rack-border/60 bg-rack-bg p-3">
                <span className="font-semibold uppercase tracking-wider text-rack-muted text-[10px]">
                  Pattern
                </span>
                <p className="font-medium text-rack-text capitalize">{analysisResult.pattern}</p>
              </div>
            </div>

            {/* Style Tags */}
            <div className="space-y-2 pt-1">
              <span className="font-semibold uppercase tracking-wider text-rack-muted text-[10px]">
                Style Tags
              </span>
              <div className="flex flex-wrap gap-1.5">
                {analysisResult.styles.map((style) => (
                  <span
                    key={style}
                    className="rounded-md border border-rack-border bg-rack-bg px-2.5 py-1 text-xs font-medium text-rack-text capitalize"
                  >
                    {style}
                  </span>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="pt-4 border-t border-rack-border/60 flex items-center justify-between">
              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg border border-rack-border bg-rack-surface px-4 py-2 text-sm font-medium text-rack-text transition-colors hover:bg-rack-bg"
              >
                Analyze Another Image
              </button>
              <button
                type="button"
                onClick={handleNavigateToWardrobe}
                className="rounded-lg bg-rack-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ── Image Upload & Analysis Card ────────────────────────── */
        <div className="rounded-xl border border-rack-border bg-rack-surface p-6 shadow-xs">
          <ImageUploader
            disabled={isProcessing}
            onImageSelect={handleImageSelect}
            onProcessingChange={setIsPreprocessing}
          />

          {/* Action Controls Footer */}
          <div className="mt-6 border-t border-rack-border/60 pt-5 flex items-center justify-between">
            <button
              type="button"
              onClick={handleNavigateToWardrobe}
              className="rounded-lg border border-rack-border bg-rack-surface px-4 py-2 text-sm font-medium text-rack-muted transition-colors hover:bg-rack-bg hover:text-rack-text cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={!selectedFile || isProcessing || isPreprocessing}
              onClick={handleUploadAndAnalyze}
              className={[
                'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                selectedFile && !isProcessing && !isPreprocessing
                  ? 'bg-rack-accent text-white hover:bg-rack-accent-hover cursor-pointer'
                  : 'bg-rack-border/60 text-rack-muted cursor-not-allowed',
              ].join(' ')}
            >
              {isProcessing ? (
                <>
                  <svg
                    className="h-4 w-4 animate-spin text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>{processingLabel}</span>
                </>
              ) : (
                <span>{actionButtonLabel}</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Step Indicator Note */}
      <div className="rounded-lg border border-rack-border/60 bg-rack-surface/60 p-4 text-xs text-rack-muted">
        <span className="font-semibold text-rack-text">Live Gemini Integration:</span> Uploading sends your photo to Supabase Storage, and Gemini AI automatically detects item name, category, color, pattern, and style tags.
      </div>
    </div>
  );
}
