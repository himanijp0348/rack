import { ApiError, GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSafeUserStoragePath } from '@/lib/supabase/storage-path';
import {
  CATEGORIES,
  PRIMARY_COLORS,
  PATTERNS,
  STYLES,
} from '@/lib/constants/clothing';
import type {
  Category,
  GeminiClothingAnalysis,
  Pattern,
  PrimaryColor,
  StyleTag,
} from '@/types/clothing';

// Measured reliability fix: gemini-3.6-flash returned 503 UNAVAILABLE across all test
// requests on the Gemini Developer API, whereas gemini-3.5-flash-lite (already used in
// /api/gemini-clothing-test) succeeded consistently in 1.3s-5.7s.
const MODEL_NAME = 'gemini-3.5-flash-lite';
const STORAGE_DOWNLOAD_TIMEOUT_MS = 15_000;
const GEMINI_REQUEST_TIMEOUT_MS = 25_000;

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage: string
): Promise<T> {
  let timerId: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => {
      const timeoutError = new Error(timeoutMessage);
      timeoutError.name = 'TimeoutError';
      reject(timeoutError);
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
  }
}

function tryExtractNestedError(
  rawMessage: string
): { code?: number; status?: string; message?: string } | null {
  const trimmed = rawMessage.trim();
  const jsonStart = trimmed.indexOf('{');
  if (jsonStart === -1) return null;

  try {
    const parsed = JSON.parse(trimmed.slice(jsonStart)) as {
      error?: { code?: number; status?: string; message?: string };
      code?: number;
      status?: string;
      message?: string;
    };
    if (parsed.error && typeof parsed.error === 'object') {
      return parsed.error;
    }
    return parsed;
  } catch {
    return null;
  }
}

function formatGeminiError(
  error: unknown,
  timedOutOnServer: boolean
): { status: number; message: string; code: string } {
  if (
    timedOutOnServer ||
    (error instanceof Error && (error.name === 'AbortError' || error.name === 'TimeoutError'))
  ) {
    return {
      status: 504,
      code: 'GEMINI_TIMEOUT',
      message:
        'Clothing analysis took too long to respond. Your photo is still ready—please try again.',
    };
  }

  const rawMessage = error instanceof Error ? error.message : String(error ?? '');
  const nested = tryExtractNestedError(rawMessage);
  const apiStatus =
    error instanceof ApiError
      ? error.status
      : typeof nested?.code === 'number'
      ? nested.code
      : undefined;
  const statusText = (nested?.status ?? '').toUpperCase();
  const normalized = rawMessage.toLowerCase();

  if (
    apiStatus === 503 ||
    statusText === 'UNAVAILABLE' ||
    normalized.includes('503') ||
    normalized.includes('high demand') ||
    normalized.includes('overloaded') ||
    normalized.includes('service unavailable')
  ) {
    return {
      status: 503,
      code: 'GEMINI_UNAVAILABLE',
      message:
        'Gemini AI is experiencing high demand right now. Your photo is still saved—please try again in a moment.',
    };
  }

  if (
    apiStatus === 429 ||
    statusText === 'RESOURCE_EXHAUSTED' ||
    normalized.includes('429') ||
    normalized.includes('rate limit') ||
    normalized.includes('quota')
  ) {
    return {
      status: 429,
      code: 'GEMINI_RATE_LIMITED',
      message:
        'Too many analysis requests right now. Your photo is still saved—please wait a moment and try again.',
    };
  }

  if (nested?.message && !nested.message.trim().startsWith('{')) {
    return {
      status: apiStatus && apiStatus >= 400 && apiStatus < 600 ? apiStatus : 502,
      code: 'GEMINI_ERROR',
      message: nested.message,
    };
  }

  if (rawMessage && !rawMessage.trim().startsWith('{')) {
    return {
      status: 500,
      code: 'ANALYSIS_FAILED',
      message: rawMessage,
    };
  }

  return {
    status: 502,
    code: 'GEMINI_ERROR',
    message: 'Unable to analyze this clothing photo right now. Please try again.',
  };
}

function resolveMimeType(storagePath: string, blobType?: string): string {
  const normalizedBlobType = blobType?.toLowerCase().trim() ?? '';
  if (normalizedBlobType === 'image/jpg') {
    return 'image/jpeg';
  }
  if (ALLOWED_MIME_TYPES.has(normalizedBlobType)) {
    return normalizedBlobType;
  }

  const ext = storagePath.split('.').pop()?.toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') {
    return 'image/jpeg';
  }
  if (ext === 'webp') {
    return 'image/webp';
  }
  return 'image/png';
}

function validateClothingAnalysis(raw: unknown): GeminiClothingAnalysis {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Analysis response is not a valid JSON object.');
  }

  const record = raw as Record<string, unknown>;

  const itemName = typeof record.item_name === 'string' ? record.item_name.trim() : '';
  const itemType = typeof record.item_type === 'string' ? record.item_type.trim().toLowerCase() : '';
  const rawCategory =
    typeof record.category === 'string' ? record.category.trim().toLowerCase() : '';

  if (!itemName || !itemType || !(CATEGORIES as readonly string[]).includes(rawCategory)) {
    throw new Error('Analysis response is missing required clothing classification fields.');
  }

  const rawPrimaryColor =
    typeof record.primary_color === 'string' ? record.primary_color.trim().toLowerCase() : 'other';
  const primaryColor: PrimaryColor = (PRIMARY_COLORS as readonly string[]).includes(rawPrimaryColor)
    ? (rawPrimaryColor as PrimaryColor)
    : 'other';

  const secondaryColors = Array.isArray(record.secondary_colors)
    ? record.secondary_colors
        .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
        .map((value) => value.trim().toLowerCase())
        .slice(0, 5)
    : [];

  const rawPattern =
    typeof record.pattern === 'string' ? record.pattern.trim().toLowerCase() : 'other';
  const pattern: Pattern = (PATTERNS as readonly string[]).includes(rawPattern)
    ? (rawPattern as Pattern)
    : 'other';

  const validStyles = Array.isArray(record.styles)
    ? Array.from(
        new Set(
          record.styles
            .filter((value): value is string => typeof value === 'string')
            .map((value) => value.trim().toLowerCase())
            .filter((value): value is StyleTag => (STYLES as readonly string[]).includes(value))
        )
      )
    : [];

  return {
    item_name: itemName,
    category: rawCategory as Category,
    item_type: itemType,
    primary_color: primaryColor,
    secondary_colors: secondaryColors,
    pattern,
    styles: validStyles.length > 0 ? validStyles : ['other'],
  };
}

export async function POST(request: Request) {
  const reqId = crypto.randomUUID().slice(0, 8);
  const requestStartMs = Date.now();

  let serverTimedOut = false;
  const geminiController = new AbortController();

  const forwardClientAbort = () => {
    geminiController.abort(new Error('Client aborted request.'));
  };
  request.signal.addEventListener('abort', forwardClientAbort, { once: true });

  const logStage = (stage: string, details: Record<string, string | number | boolean>) => {
    console.info(`[clothing-analyze][${reqId}] ${stage}`, details);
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
    // 1. Authenticate server-side request
    const authStartMs = Date.now();
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      logStage('auth', { durationMs: Date.now() - authStartMs, outcome: 'unauthorized' });
      return finalize(
        { success: false, error: 'Unauthorized: Authentication required.' },
        401,
        'unauthorized'
      );
    }
    logStage('auth', { durationMs: Date.now() - authStartMs, outcome: 'ok' });

    // 2. Parse request body
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return finalize({ success: false, error: 'Invalid request body.' }, 400, 'invalid-body');
    }

    const storagePath =
      typeof body === 'object' && body !== null && 'storagePath' in body
        ? (body as { storagePath?: unknown }).storagePath
        : undefined;

    if (!storagePath || typeof storagePath !== 'string') {
      return finalize(
        { success: false, error: 'Invalid request: storagePath is required.' },
        400,
        'missing-storage-path'
      );
    }

    // 3. Security Verification: ensure storagePath belongs strictly to the authenticated user
    if (!isSafeUserStoragePath(storagePath, user.id)) {
      return finalize(
        {
          success: false,
          error: 'Access denied: Storage path does not belong to the authenticated user.',
        },
        403,
        'forbidden-path'
      );
    }

    // 4. Check Gemini API key
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return finalize(
        { success: false, error: 'Server configuration error: Gemini API key is missing.' },
        500,
        'missing-api-key'
      );
    }

    // 5. Download image from Supabase Storage with bounded timeout
    const storageStartMs = Date.now();
    const { data: fileData, error: downloadError } = await withTimeout(
      supabase.storage.from('wardrobe-images').download(storagePath),
      STORAGE_DOWNLOAD_TIMEOUT_MS,
      'Timed out while loading your uploaded photo for analysis.'
    );

    if (downloadError || !fileData) {
      logStage('storage-retrieval', {
        durationMs: Date.now() - storageStartMs,
        outcome: 'not-found',
      });
      return finalize(
        {
          success: false,
          error: `Failed to download image from storage: ${downloadError?.message || 'File not found'}`,
        },
        404,
        'storage-not-found'
      );
    }

    const arrayBuffer = await fileData.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString('base64');
    const mimeType = resolveMimeType(storagePath, fileData.type);

    logStage('storage-retrieval', {
      durationMs: Date.now() - storageStartMs,
      outcome: 'ok',
      bytes: arrayBuffer.byteLength,
      mimeType,
    });

    // 6. Call Gemini Vision API with a single bounded timeout controller
    const ai = new GoogleGenAI({ apiKey });
    const geminiStartMs = Date.now();
    const geminiTimer = setTimeout(() => {
      serverTimedOut = true;
      geminiController.abort(new Error('Gemini analysis timed out.'));
    }, GEMINI_REQUEST_TIMEOUT_MS);

    logStage('gemini-request', {
      model: MODEL_NAME,
      mimeType,
      bytes: arrayBuffer.byteLength,
      timeoutMs: GEMINI_REQUEST_TIMEOUT_MS,
    });

    let responseText: string | undefined;
    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: [
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          `You are an expert fashion cataloger. Analyze the primary clothing item shown in the image.
Ignore the background. Determine:
1. Short descriptive item_name (e.g. "Navy Blue Striped T-Shirt")
2. The high-level category (must be one of: ${CATEGORIES.join(', ')})
3. The specific item_type (e.g. "t-shirt", "jeans", "hoodie", "sneakers")
4. Dominant primary_color (must be one of: ${PRIMARY_COLORS.join(', ')})
5. Array of secondary_colors present (if any)
6. Visible pattern (must be one of: ${PATTERNS.join(', ')})
7. Applicable style tags (must be drawn from: ${STYLES.join(', ')})

Be precise and infer only what is clearly visible. Do not invent details.`,
        ],
        config: {
          abortSignal: geminiController.signal,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              item_name: {
                type: 'STRING',
                description: 'Short descriptive title of the item',
              },
              category: {
                type: 'STRING',
                enum: Array.from(CATEGORIES),
                description: 'High-level category',
              },
              item_type: {
                type: 'STRING',
                description: 'Specific clothing item type',
              },
              primary_color: {
                type: 'STRING',
                enum: Array.from(PRIMARY_COLORS),
                description: 'Dominant primary color',
              },
              secondary_colors: {
                type: 'ARRAY',
                items: { type: 'STRING' },
                description: 'Secondary accent colors',
              },
              pattern: {
                type: 'STRING',
                enum: Array.from(PATTERNS),
                description: 'Pattern style',
              },
              styles: {
                type: 'ARRAY',
                items: {
                  type: 'STRING',
                  enum: Array.from(STYLES),
                },
                description: 'Applicable fashion style tags',
              },
            },
            required: [
              'item_name',
              'category',
              'item_type',
              'primary_color',
              'secondary_colors',
              'pattern',
              'styles',
            ],
          },
        },
      });
      responseText = response.text;
      logStage('gemini-response', {
        durationMs: Date.now() - geminiStartMs,
        outcome: responseText ? 'ok' : 'empty',
        model: MODEL_NAME,
      });
    } catch (geminiErr) {
      const formatted = formatGeminiError(geminiErr, serverTimedOut);
      logStage('gemini-response', {
        durationMs: Date.now() - geminiStartMs,
        outcome: 'error',
        httpStatus: formatted.status,
        code: formatted.code,
      });
      throw geminiErr;
    } finally {
      clearTimeout(geminiTimer);
    }

    if (!responseText) {
      return finalize(
        {
          success: false,
          code: 'EMPTY_RESPONSE',
          error: 'Gemini returned an empty analysis result. Please try again.',
        },
        502,
        'empty-response'
      );
    }

    // 7. Parse and validate JSON output
    const parseStartMs = Date.now();
    let analysisData: GeminiClothingAnalysis;
    try {
      const parsedJson = JSON.parse(responseText) as unknown;
      analysisData = validateClothingAnalysis(parsedJson);
      logStage('json-parse-validate', {
        durationMs: Date.now() - parseStartMs,
        outcome: 'ok',
      });
    } catch {
      logStage('json-parse-validate', {
        durationMs: Date.now() - parseStartMs,
        outcome: 'invalid-json-or-schema',
      });
      return finalize(
        {
          success: false,
          code: 'INVALID_RESPONSE',
          error: 'Received an unexpected analysis format from Gemini. Please try again.',
        },
        502,
        'invalid-json-or-schema'
      );
    }

    return finalize(
      {
        success: true,
        modelUsed: MODEL_NAME,
        data: analysisData,
      },
      200,
      'ok'
    );
  } catch (error: unknown) {
    if (request.signal.aborted && !serverTimedOut) {
      return finalize(
        { success: false, code: 'REQUEST_CANCELLED', error: 'Analysis request was cancelled.' },
        499,
        'client-aborted'
      );
    }

    const formatted = formatGeminiError(error, serverTimedOut);
    return finalize(
      { success: false, code: formatted.code, error: formatted.message },
      formatted.status,
      formatted.code.toLowerCase()
    );
  } finally {
    request.signal.removeEventListener('abort', forwardClientAbort);
  }
}
