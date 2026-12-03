'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BACKGROUND_REMOVAL_STAGE_LABELS,
  BackgroundRemovalCancelledError,
  removeImageBackground,
  type BackgroundRemovalStage,
} from '@/lib/background-removal';

const ACCEPTED_FILE_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

type BgRemovalStatus = 'idle' | 'processing' | 'ready' | 'skipped' | 'error';
type ImageVariant = 'original' | 'processed';

interface ImageUploaderProps {
  onImageSelect?: (file: File | null, isNewSourceFile?: boolean) => void;
  onProcessingChange?: (processing: boolean) => void;
  disabled?: boolean;
}

export default function ImageUploader({
  onImageSelect,
  onProcessingChange,
  disabled = false,
}: ImageUploaderProps) {
  const [autoRemoveBg, setAutoRemoveBg] = useState<boolean>(true);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [originalPreviewUrl, setOriginalPreviewUrl] = useState<string | null>(null);

  const [processedFile, setProcessedFile] = useState<File | null>(null);
  const [processedPreviewUrl, setProcessedPreviewUrl] = useState<string | null>(null);

  const [activeVariant, setActiveVariant] = useState<ImageVariant>('original');
  const [bgStatus, setBgStatus] = useState<BgRemovalStatus>('idle');
  const [bgStage, setBgStage] = useState<BackgroundRemovalStage>('preparing');
  const [bgError, setBgError] = useState<string | null>(null);

  const [validationError, setValidationError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bgAbortControllerRef = useRef<AbortController | null>(null);
  const bgRequestSeqRef = useRef<number>(0);

  const originalUrlRef = useRef<string | null>(null);
  const processedUrlRef = useRef<string | null>(null);

  const revokeUrl = (ref: React.MutableRefObject<string | null>) => {
    if (ref.current) {
      URL.revokeObjectURL(ref.current);
      ref.current = null;
    }
  };

  useEffect(() => {
    return () => {
      bgAbortControllerRef.current?.abort();
      revokeUrl(originalUrlRef);
      revokeUrl(processedUrlRef);
    };
  }, []);

  const notifyProcessing = useCallback(
    (processing: boolean) => {
      onProcessingChange?.(processing);
    },
    [onProcessingChange]
  );

  const cancelOngoingBgRemoval = useCallback(() => {
    bgRequestSeqRef.current += 1;
    bgAbortControllerRef.current?.abort();
    bgAbortControllerRef.current = null;
    notifyProcessing(false);
  }, [notifyProcessing]);

  const runBgRemoval = useCallback(
    async (sourceFile: File) => {
      cancelOngoingBgRemoval();

      const seq = ++bgRequestSeqRef.current;
      const controller = new AbortController();
      bgAbortControllerRef.current = controller;

      setBgStatus('processing');
      setBgStage('preparing');
      setBgError(null);
      notifyProcessing(true);

      try {
        const result = await removeImageBackground(sourceFile, {
          signal: controller.signal,
          onStage: (stage) => {
            if (bgRequestSeqRef.current === seq) {
              setBgStage(stage);
            }
          },
        });

        if (bgRequestSeqRef.current !== seq || controller.signal.aborted) {
          return;
        }

        revokeUrl(processedUrlRef);
        const nextProcessedUrl = URL.createObjectURL(result.file);
        processedUrlRef.current = nextProcessedUrl;

        setProcessedFile(result.file);
        setProcessedPreviewUrl(nextProcessedUrl);
        setActiveVariant('processed');
        setBgStatus('ready');
        onImageSelect?.(result.file, false);
      } catch (err: unknown) {
        if (
          bgRequestSeqRef.current !== seq ||
          controller.signal.aborted ||
          err instanceof BackgroundRemovalCancelledError
        ) {
          return;
        }

        setBgStatus('error');
        setActiveVariant('original');
        setBgError(
          'Background removal could not be completed in your browser. You can retry or continue with your original photo.'
        );
        onImageSelect?.(sourceFile, false);
      } finally {
        if (bgRequestSeqRef.current === seq) {
          bgAbortControllerRef.current = null;
          notifyProcessing(false);
        }
      }
    },
    [cancelOngoingBgRemoval, notifyProcessing, onImageSelect]
  );

  const validateAndProcessFile = (file: File) => {
    setValidationError(null);

    if (!ACCEPTED_FILE_TYPES.includes(file.type.toLowerCase())) {
      setValidationError(
        'Invalid file format. Please select a PNG, JPG, JPEG, or WEBP image.'
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
      setValidationError(
        `File size (${sizeMB}MB) exceeds the 10MB limit. Please choose a smaller photo.`
      );
      return;
    }

    cancelOngoingBgRemoval();
    revokeUrl(originalUrlRef);
    revokeUrl(processedUrlRef);

    const nextOriginalUrl = URL.createObjectURL(file);
    originalUrlRef.current = nextOriginalUrl;

    setOriginalFile(file);
    setOriginalPreviewUrl(nextOriginalUrl);
    setProcessedFile(null);
    setProcessedPreviewUrl(null);
    setActiveVariant('original');
    setBgError(null);
    setBgStatus('idle');

    // Immediately show original and register source file
    onImageSelect?.(file, true);

    if (autoRemoveBg) {
      void runBgRemoval(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      validateAndProcessFile(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (disabled) return;

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      validateAndProcessFile(files[0]);
    }
  };

  const handleRemoveImage = () => {
    if (disabled) return;
    cancelOngoingBgRemoval();
    revokeUrl(originalUrlRef);
    revokeUrl(processedUrlRef);

    setOriginalFile(null);
    setOriginalPreviewUrl(null);
    setProcessedFile(null);
    setProcessedPreviewUrl(null);
    setActiveVariant('original');
    setBgStatus('idle');
    setBgError(null);
    setValidationError(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onImageSelect?.(null, true);
  };

  const handleTriggerFileInput = () => {
    if (disabled) return;
    fileInputRef.current?.click();
  };

  const handleToggleAutoRemove = (checked: boolean) => {
    if (disabled) return;
    setAutoRemoveBg(checked);

    if (!originalFile) return;

    if (!checked) {
      cancelOngoingBgRemoval();
      setActiveVariant('original');
      setBgError(null);
      if (bgStatus === 'processing') {
        setBgStatus('skipped');
      }
      onImageSelect?.(originalFile, false);
      return;
    }

    if (processedFile) {
      setActiveVariant('processed');
      setBgStatus('ready');
      onImageSelect?.(processedFile, false);
    } else {
      void runBgRemoval(originalFile);
    }
  };

  const handleSelectVariant = (variant: ImageVariant) => {
    if (disabled || !originalFile) return;
    if (variant === 'processed' && !processedFile) return;

    setActiveVariant(variant);
    const chosenFile = variant === 'processed' && processedFile ? processedFile : originalFile;
    onImageSelect?.(chosenFile, true);
  };

  const handleSkipBgRemoval = () => {
    if (!originalFile) return;
    cancelOngoingBgRemoval();
    setBgStatus('skipped');
    setBgError(null);
    setActiveVariant('original');
    onImageSelect?.(originalFile, false);
  };

  const displayedPreviewUrl =
    activeVariant === 'processed' && processedPreviewUrl
      ? processedPreviewUrl
      : originalPreviewUrl;

  const activeFile =
    activeVariant === 'processed' && processedFile ? processedFile : originalFile;

  return (
    <div className="w-full space-y-4">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/jpg,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Automatically Remove Background Toggle */}
      <div className="flex items-center justify-between rounded-lg border border-rack-border/80 bg-rack-bg/70 px-3.5 py-2.5">
        <div className="pr-3">
          <label
            htmlFor="auto-remove-bg-toggle"
            className="block cursor-pointer text-xs font-medium text-rack-text"
          >
            Automatically remove background
          </label>
          <p className="text-[11px] text-rack-muted">
            Runs locally in your browser to create a clean transparent cutout.
          </p>
        </div>

        <button
          id="auto-remove-bg-toggle"
          type="button"
          role="switch"
          aria-checked={autoRemoveBg}
          disabled={disabled}
          onClick={() => handleToggleAutoRemove(!autoRemoveBg)}
          className={[
            'relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-60',
            autoRemoveBg
              ? 'border-rack-accent bg-rack-accent'
              : 'border-rack-border bg-rack-surface',
          ].join(' ')}
        >
          <span
            className={[
              'inline-block h-3.5 w-3.5 rounded-full transition-transform',
              autoRemoveBg
                ? 'translate-x-4 bg-white'
                : 'translate-x-0.5 bg-rack-muted/70',
            ].join(' ')}
          />
        </button>
      </div>

      {/* Validation Error Alert */}
      {validationError && (
        <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
          <div className="flex items-center gap-2">
            <svg className="h-4 w-4 shrink-0 fill-current text-red-500" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
            <span>{validationError}</span>
          </div>
          <button
            type="button"
            onClick={() => setValidationError(null)}
            className="cursor-pointer font-semibold text-red-600 hover:text-red-800"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Upload Zone / Preview Area */}
      {!originalFile || !displayedPreviewUrl ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={handleTriggerFileInput}
          className={[
            'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-10 text-center transition-all',
            isDragging
              ? 'border-rack-accent bg-rack-accent/5'
              : 'border-rack-border bg-rack-surface hover:border-rack-accent/50 hover:bg-rack-bg/50',
          ].join(' ')}
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-rack-border bg-rack-bg text-rack-muted">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.75"
                d="M12 16v-8m0 0l-3 3m3-3l3 3M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1"
              />
            </svg>
          </div>

          <p className="text-sm font-medium text-rack-text">
            Click to upload <span className="font-normal text-rack-muted">or drag and drop</span>
          </p>
          <p className="mt-1 text-xs text-rack-muted">
            PNG, JPG, JPEG, or WEBP (max. 10MB)
          </p>
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-rack-border bg-rack-surface p-5">
          {/* Segmented Control & Background Removal Status */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {processedPreviewUrl ? (
              <div
                role="group"
                aria-label="Image version"
                className="inline-flex items-center rounded-lg border border-rack-border bg-rack-bg p-0.5"
              >
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectVariant('original')}
                  aria-pressed={activeVariant === 'original'}
                  className={[
                    'cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed',
                    activeVariant === 'original'
                      ? 'bg-rack-surface text-rack-text shadow-2xs'
                      : 'text-rack-muted hover:text-rack-text',
                  ].join(' ')}
                >
                  Original
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectVariant('processed')}
                  aria-pressed={activeVariant === 'processed'}
                  className={[
                    'cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed',
                    activeVariant === 'processed'
                      ? 'bg-rack-accent text-white shadow-2xs'
                      : 'text-rack-muted hover:text-rack-text',
                  ].join(' ')}
                >
                  Background removed
                </button>
              </div>
            ) : (
              <span className="text-xs font-medium text-rack-muted">Original preview</span>
            )}

            {bgStatus === 'ready' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>Background removed</span>
              </span>
            )}
          </div>

          {/* Preview Box (warm neutral container, object-contain preserving aspect ratio) */}
          <div className="relative flex h-[340px] w-full items-center justify-center overflow-hidden rounded-lg border border-rack-border bg-rack-bg p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={displayedPreviewUrl}
              alt="Selected clothing preview"
              className="h-full w-full object-contain"
            />

            {bgStatus === 'processing' && (
              <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rack-border bg-rack-surface/95 px-3.5 py-2.5 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-medium text-rack-text">
                  <svg
                    className="h-3.5 w-3.5 animate-spin text-rack-accent"
                    fill="none"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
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
                  <span>{BACKGROUND_REMOVAL_STAGE_LABELS[bgStage]}</span>
                </div>

                <button
                  type="button"
                  onClick={handleSkipBgRemoval}
                  className="cursor-pointer text-xs font-medium text-rack-accent hover:underline"
                >
                  Skip &amp; use original
                </button>
              </div>
            )}
          </div>

          {/* Non-blocking Background Removal Error Notice */}
          {bgStatus === 'error' && bgError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs text-amber-900">
              <span>{bgError}</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => void runBgRemoval(originalFile)}
                  className="cursor-pointer font-semibold text-rack-accent hover:underline disabled:opacity-60"
                >
                  Retry background removal
                </button>
                <button
                  type="button"
                  onClick={handleSkipBgRemoval}
                  className="cursor-pointer font-medium text-rack-muted hover:text-rack-text"
                >
                  Continue with original
                </button>
              </div>
            </div>
          )}

          {/* File Info & Controls */}
          <div className="flex w-full items-center justify-between border-t border-rack-border/60 pt-3">
            <div className="min-w-0 flex-1 pr-4">
              <p className="truncate text-sm font-medium text-rack-text">
                {activeFile?.name ?? originalFile.name}
              </p>
              <p className="text-xs text-rack-muted">
                {((activeFile?.size ?? originalFile.size) / (1024 * 1024)).toFixed(2)} MB •{' '}
                {(activeFile?.type || originalFile.type).split('/')[1]?.toUpperCase()}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={handleTriggerFileInput}
                className="cursor-pointer rounded-lg border border-rack-border bg-rack-surface px-3 py-1.5 text-xs font-medium text-rack-text transition-colors hover:bg-rack-bg disabled:cursor-not-allowed disabled:opacity-50"
              >
                Change Image
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={handleRemoveImage}
                className="cursor-pointer rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
