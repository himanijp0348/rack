import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSafeUserStoragePath } from '@/lib/supabase/storage-path';
import {
  CATEGORIES,
  PRIMARY_COLORS,
  PATTERNS,
  STYLES,
} from '@/lib/constants/clothing';
import type { GeminiClothingAnalysis, WardrobeItem } from '@/types/clothing';

const DB_INSERT_TIMEOUT_MS = 15_000;

export async function POST(request: Request) {
  const reqId = crypto.randomUUID().slice(0, 8);
  const requestStartMs = Date.now();

  const logStage = (stage: string, details: Record<string, string | number | boolean>) => {
    console.info(`[wardrobe-items][${reqId}] ${stage}`, details);
  };

  const finalize = (
    payload: Record<string, unknown>,
    status: number,
    outcome: string
  ) => {
    logStage('final-response', {
      status,
      outcome,
      totalDurationMs: Date.now() - requestStartMs,
    });
    return NextResponse.json(payload, { status });
  };

  try {
    // 1. Authenticate user
    const authStartMs = Date.now();
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      logStage('auth', { durationMs: Date.now() - authStartMs, outcome: 'unauthorized' });
      return finalize(
        { success: false, error: 'Authentication required: Please sign in to save clothing items.' },
        401,
        'unauthorized'
      );
    }
    logStage('auth', { durationMs: Date.now() - authStartMs, outcome: 'ok' });

    // 2. Parse & validate request payload
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return finalize({ success: false, error: 'Invalid request body.' }, 400, 'invalid-body');
    }

    const payload = body as {
      id?: unknown;
      storagePath?: unknown;
      analysis?: unknown;
    } | null;

    const itemId = typeof payload?.id === 'string' ? payload.id.trim() : '';
    const storagePath = typeof payload?.storagePath === 'string' ? payload.storagePath.trim() : '';
    const analysis = payload?.analysis as Partial<GeminiClothingAnalysis> | undefined;

    if (!itemId || !storagePath || !analysis || typeof analysis !== 'object') {
      return finalize(
        { success: false, error: 'Missing item details required for saving.' },
        400,
        'missing-fields'
      );
    }

    if (!isSafeUserStoragePath(storagePath, user.id)) {
      return finalize(
        { success: false, error: 'Access denied: Storage path does not belong to your account.' },
        403,
        'forbidden-path'
      );
    }

    if (
      typeof analysis.item_name !== 'string' ||
      !analysis.item_name.trim() ||
      typeof analysis.item_type !== 'string' ||
      !analysis.item_type.trim() ||
      !(CATEGORIES as readonly string[]).includes(String(analysis.category)) ||
      !(PRIMARY_COLORS as readonly string[]).includes(String(analysis.primary_color)) ||
      !(PATTERNS as readonly string[]).includes(String(analysis.pattern)) ||
      !Array.isArray(analysis.styles)
    ) {
      return finalize(
        { success: false, error: 'Invalid clothing analysis payload.' },
        400,
        'invalid-analysis'
      );
    }

    const validStyles = analysis.styles.filter((tag) =>
      (STYLES as readonly string[]).includes(String(tag))
    );

    const now = new Date().toISOString();
    const dbRecord: WardrobeItem = {
      id: itemId,
      user_id: user.id,
      image_url: storagePath,
      created_at: now,
      updated_at: now,
      item_name: analysis.item_name.trim(),
      category: analysis.category as GeminiClothingAnalysis['category'],
      item_type: analysis.item_type.trim(),
      primary_color: analysis.primary_color as GeminiClothingAnalysis['primary_color'],
      secondary_colors: Array.isArray(analysis.secondary_colors)
        ? analysis.secondary_colors.filter((c): c is string => typeof c === 'string')
        : [],
      pattern: analysis.pattern as GeminiClothingAnalysis['pattern'],
      styles: validStyles.length > 0 ? validStyles : ['other'],
      is_favorite: false,
    };

    // 3. Insert into wardrobe_items with bounded timeout and idempotency on primary key id
    const dbStartMs = Date.now();
    const dbController = new AbortController();
    const dbTimer = setTimeout(() => {
      dbController.abort(new Error('Database insert timed out.'));
    }, DB_INSERT_TIMEOUT_MS);

    let insertError: { code?: string; message: string } | null = null;
    try {
      const result = await supabase
        .from('wardrobe_items')
        .insert(dbRecord)
        .abortSignal(dbController.signal);
      insertError = result.error;
    } finally {
      clearTimeout(dbTimer);
    }

    if (insertError && insertError.code !== '23505') {
      logStage('db-insert', {
        durationMs: Date.now() - dbStartMs,
        outcome: 'error',
        code: insertError.code ?? 'unknown',
      });
      return finalize(
        { success: false, error: `Database Save Error: ${insertError.message}` },
        500,
        'db-insert-failed'
      );
    }

    const wasDuplicate = insertError?.code === '23505';
    logStage('db-insert', {
      durationMs: Date.now() - dbStartMs,
      outcome: 'ok',
      duplicate: wasDuplicate,
    });

    revalidatePath('/wardrobe');

    return finalize(
      {
        success: true,
        id: itemId,
        duplicate: wasDuplicate,
      },
      200,
      'ok'
    );
  } catch (err: unknown) {
    const timedOut =
      err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError');
    return finalize(
      {
        success: false,
        error: timedOut
          ? 'Saving to your wardrobe timed out. Please try again.'
          : err instanceof Error
          ? err.message
          : 'Failed to save clothing item.',
      },
      timedOut ? 504 : 500,
      timedOut ? 'db-timeout' : 'unexpected-error'
    );
  }
}
