'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import ImageUploader from '@/components/wardrobe/image-uploader';

export default function AddWardrobeItemPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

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
          Select a clear photo of your clothing item to add it to your rack.
        </p>
      </div>

      {/* ── Image Upload Card ───────────────────────────────────── */}
      <div className="rounded-xl border border-rack-border bg-rack-surface p-6 shadow-xs">
        <ImageUploader onImageSelect={setSelectedFile} />

        {/* Action Controls Footer */}
        <div className="mt-6 border-t border-rack-border/60 pt-5 flex items-center justify-between">
          <Link
            href="/wardrobe"
            className="rounded-lg border border-rack-border bg-rack-surface px-4 py-2 text-sm font-medium text-rack-muted transition-colors hover:bg-rack-bg hover:text-rack-text"
          >
            Cancel
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={!selectedFile}
              className={[
                'rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                selectedFile
                  ? 'bg-rack-accent text-white hover:bg-rack-accent-hover cursor-pointer'
                  : 'bg-rack-border/60 text-rack-muted cursor-not-allowed',
              ].join(' ')}
              onClick={() => {
                alert(
                  `Image selected: ${selectedFile?.name}\n\nAI analysis & storage upload will be connected in the next step.`
                );
              }}
            >
              Analyze with Gemini
            </button>
          </div>
        </div>
      </div>

      {/* Step Indicator Note */}
      <div className="rounded-lg border border-rack-border/60 bg-rack-surface/60 p-4 text-xs text-rack-muted">
        <span className="font-semibold text-rack-text">Step 1 of 2:</span> Select your item image. Next, Gemini AI will automatically detect clothing categories, colors, patterns, and styles for your review.
      </div>
    </div>
  );
}
