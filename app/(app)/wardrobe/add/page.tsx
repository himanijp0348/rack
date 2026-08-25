'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import ImageUploader from '@/components/wardrobe/image-uploader';
import { createClient } from '@/lib/supabase/client';

export default function AddWardrobeItemPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<{
    path: string;
    publicUrl: string;
  } | null>(null);

  const handleUpload = async () => {
    if (!selectedFile) {
      setUploadError('Please select a clothing image before continuing.');
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const supabase = createClient();

      // Retrieve current authenticated user
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setUploadError(
          'Authentication required: You must be logged in to upload images to Supabase Storage.'
        );
        setIsUploading(false);
        return;
      }

      // Generate unique file path: <user_id>/<item_id>.<extension>
      const fileExt = selectedFile.name.split('.').pop()?.toLowerCase() || 'png';
      const itemId = crypto.randomUUID();
      const storagePath = `${user.id}/${itemId}.${fileExt}`;

      // Upload to Supabase Storage bucket 'wardrobe-images'
      const { data, error: storageError } = await supabase.storage
        .from('wardrobe-images')
        .upload(storagePath, selectedFile, {
          cacheControl: '3600',
          upsert: false,
        });

      if (storageError) {
        throw storageError;
      }

      // Obtain public URL for verification
      const { data: publicUrlData } = supabase.storage
        .from('wardrobe-images')
        .getPublicUrl(data.path);

      setUploadSuccess({
        path: data.path,
        publicUrl: publicUrlData.publicUrl,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'An error occurred during upload.';
      setUploadError(message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setUploadError(null);
    setUploadSuccess(null);
  };

  return (
    <div className="max-w-2xl space-y-6">
      {/* ── Header & Navigation ─────────────────────────────────── */}
      <div className="space-y-2">
        <Link
          href="/wardrobe"
          className="inline-flex items-center text-xs font-medium text-rack-muted transition-colors hover:text-rack-accent"
        >
          ← Back to Wardrobe
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight text-rack-text">
          Add Clothing Item
        </h1>
        <p className="text-sm text-rack-muted">
          Select a clear photo of your clothing item to upload it to Supabase Storage.
        </p>
      </div>

      {/* ── Error Banner ────────────────────────────────────────── */}
      {uploadError && (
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
              <p className="font-semibold text-red-800">Upload Failed</p>
              <p className="mt-0.5 text-red-700">{uploadError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            className="font-semibold text-red-600 hover:text-red-800"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── Upload Success Verification State ───────────────────── */}
      {uploadSuccess ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-semibold text-emerald-900">
                Storage Upload Successful!
              </h2>
              <p className="text-xs text-emerald-700">
                Image uploaded to Supabase Storage bucket <code className="font-mono bg-emerald-100 px-1 py-0.5 rounded text-emerald-800">wardrobe-images</code>.
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-200/80 bg-white p-4 space-y-2 text-xs">
            <div>
              <span className="font-medium text-rack-muted">Storage Path:</span>
              <p className="font-mono text-rack-text break-all mt-0.5">{uploadSuccess.path}</p>
            </div>
            <div>
              <span className="font-medium text-rack-muted">Public URL:</span>
              <p className="font-mono text-rack-accent break-all mt-0.5">{uploadSuccess.publicUrl}</p>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between">
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-rack-border bg-white px-4 py-2 text-sm font-medium text-rack-text transition-colors hover:bg-rack-bg"
            >
              Upload Another Image
            </button>
            <Link
              href="/wardrobe"
              className="rounded-lg bg-rack-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
            >
              Done
            </Link>
          </div>
        </div>
      ) : (
        /* ── Image Upload Form Card ───────────────────────────────── */
        <div className="rounded-xl border border-rack-border bg-rack-surface p-6 shadow-xs">
          <ImageUploader
            onImageSelect={(file) => {
              setSelectedFile(file);
              setUploadError(null);
            }}
          />

          {/* Action Controls Footer */}
          <div className="mt-6 border-t border-rack-border/60 pt-5 flex items-center justify-between">
            <Link
              href="/wardrobe"
              className="rounded-lg border border-rack-border bg-rack-surface px-4 py-2 text-sm font-medium text-rack-muted transition-colors hover:bg-rack-bg hover:text-rack-text"
            >
              Cancel
            </Link>

            <button
              type="button"
              disabled={!selectedFile || isUploading}
              onClick={handleUpload}
              className={[
                'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                selectedFile && !isUploading
                  ? 'bg-rack-accent text-white hover:bg-rack-accent-hover cursor-pointer'
                  : 'bg-rack-border/60 text-rack-muted cursor-not-allowed',
              ].join(' ')}
            >
              {isUploading ? (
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
                  <span>Uploading to Storage...</span>
                </>
              ) : (
                <span>Upload to Storage</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Step Indicator Note */}
      <div className="rounded-lg border border-rack-border/60 bg-rack-surface/60 p-4 text-xs text-rack-muted">
        <span className="font-semibold text-rack-text">Storage Upload Verification:</span> This step uploads your image directly to Supabase Storage at <code className="font-mono text-rack-text">wardrobe-images/&lt;user_id&gt;/&lt;item_id&gt;.&lt;ext&gt;</code>. Gemini analysis and database insertion will follow in subsequent steps.
      </div>
    </div>
  );
}
