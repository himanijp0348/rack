export type BackgroundRemovalStage =
  | 'preparing'
  | 'downloading'
  | 'removing'
  | 'finalizing';

export const BACKGROUND_REMOVAL_STAGE_LABELS: Record<BackgroundRemovalStage, string> = {
  preparing: 'Preparing background removal...',
  downloading: 'Downloading image model...',
  removing: 'Removing background...',
  finalizing: 'Preparing your image...',
};

// Apache-2.0 general-purpose dichotomous foreground segmentation model (xuebinqin/DIS IS-Net)
export const BACKGROUND_REMOVAL_MODEL_ID = 'Ko033/isnet-general-use-onnx';

const MAX_OUTPUT_DIMENSION = 1600;

export class BackgroundRemovalCancelledError extends Error {
  constructor() {
    super('Background removal cancelled.');
    this.name = 'BackgroundRemovalCancelledError';
  }
}

interface TransformersModule {
  AutoModel: typeof import('@huggingface/transformers').AutoModel;
  AutoProcessor: typeof import('@huggingface/transformers').AutoProcessor;
  RawImage: typeof import('@huggingface/transformers').RawImage;
  env: typeof import('@huggingface/transformers').env;
}

interface LoadedPipeline {
  model: Awaited<ReturnType<TransformersModule['AutoModel']['from_pretrained']>>;
  processor: Awaited<ReturnType<TransformersModule['AutoProcessor']['from_pretrained']>>;
  RawImage: TransformersModule['RawImage'];
}

let pipelinePromise: Promise<LoadedPipeline> | null = null;
let inferenceChain: Promise<void> = Promise.resolve();

interface NavigatorWithGpu extends Navigator {
  gpu?: {
    requestAdapter?: () => Promise<{
      features?: { has: (feature: string) => boolean };
    } | null>;
  };
}

function assertNotAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new BackgroundRemovalCancelledError();
  }
}

async function detectPreferredRuntime(): Promise<{
  useWebGpu: boolean;
  supportsFp16: boolean;
}> {
  if (typeof navigator === 'undefined') {
    return { useWebGpu: false, supportsFp16: false };
  }

  const nav = navigator as NavigatorWithGpu;
  if (!nav.gpu?.requestAdapter) {
    return { useWebGpu: false, supportsFp16: false };
  }

  try {
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) {
      return { useWebGpu: false, supportsFp16: false };
    }
    const supportsFp16 = Boolean(adapter.features?.has('shader-f16'));
    return { useWebGpu: true, supportsFp16 };
  } catch {
    return { useWebGpu: false, supportsFp16: false };
  }
}

async function loadSegmentationPipeline(
  onStage?: (stage: BackgroundRemovalStage) => void
): Promise<LoadedPipeline> {
  if (typeof window === 'undefined') {
    throw new Error('Background removal can only run in the browser.');
  }

  if (pipelinePromise) {
    return pipelinePromise;
  }

  pipelinePromise = (async () => {
    const transformers = (await import('@huggingface/transformers')) as TransformersModule;
    const { AutoModel, AutoProcessor, RawImage, env } = transformers;

    env.allowLocalModels = false;

    const progressCallback = (info: { status?: string }) => {
      if (
        info?.status === 'initiate' ||
        info?.status === 'download' ||
        info?.status === 'progress'
      ) {
        onStage?.('downloading');
      }
    };

    const { useWebGpu, supportsFp16 } = await detectPreferredRuntime();

    const processorPromise = AutoProcessor.from_pretrained(BACKGROUND_REMOVAL_MODEL_ID, {
      progress_callback: progressCallback,
    });

    const loadModelWith = async (device: 'webgpu' | 'wasm', dtype: 'fp16' | 'q8') =>
      AutoModel.from_pretrained(BACKGROUND_REMOVAL_MODEL_ID, {
        device,
        dtype,
        progress_callback: progressCallback,
      });

    let model;
    if (useWebGpu) {
      try {
        model = await loadModelWith('webgpu', supportsFp16 ? 'fp16' : 'q8');
      } catch {
        // Fallback seamlessly to lightweight 43.8 MB q8 WASM model if WebGPU fails
        model = await loadModelWith('wasm', 'q8');
      }
    } else {
      model = await loadModelWith('wasm', 'q8');
    }

    const processor = await processorPromise;
    return { model, processor, RawImage };
  })().catch((err) => {
    pipelinePromise = null;
    throw err;
  });

  return pipelinePromise;
}

async function loadBrowserImage(
  blob: Blob
): Promise<{
  width: number;
  height: number;
  drawToCanvas: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    return {
      width: bitmap.width,
      height: bitmap.height,
      drawToCanvas: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(blob);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode image in browser.'));
    el.src = objectUrl;
  }).catch((err) => {
    URL.revokeObjectURL(objectUrl);
    throw err;
  });

  return {
    width: img.naturalWidth,
    height: img.naturalHeight,
    drawToCanvas: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
    cleanup: () => URL.revokeObjectURL(objectUrl),
  };
}

function buildOutputFilename(input: Blob): string {
  const originalName = input instanceof File && input.name ? input.name : 'clothing-item';
  const baseName = originalName.replace(/\.[^/.]+$/, '') || 'clothing-item';
  return `${baseName}-nobg.png`;
}

export interface RemoveBackgroundResult {
  file: File;
  width: number;
  height: number;
  elapsedMs: number;
}

export async function removeImageBackground(
  input: Blob,
  options?: {
    signal?: AbortSignal;
    onStage?: (stage: BackgroundRemovalStage) => void;
  }
): Promise<RemoveBackgroundResult> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Background removal is only supported in browser environments.');
  }

  const { signal, onStage } = options ?? {};
  assertNotAborted(signal);

  const startedAt = performance.now();
  onStage?.('preparing');

  const runTask = async (): Promise<RemoveBackgroundResult> => {
    assertNotAborted(signal);

    const { model, processor, RawImage } = await loadSegmentationPipeline(onStage);
    assertNotAborted(signal);

    onStage?.('removing');

    const decoded = await loadBrowserImage(input);
    try {
      assertNotAborted(signal);

      const scale = Math.min(1, MAX_OUTPUT_DIMENSION / Math.max(decoded.width, decoded.height));
      const targetWidth = Math.max(1, Math.round(decoded.width * scale));
      const targetHeight = Math.max(1, Math.round(decoded.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        throw new Error('Canvas 2D context is unavailable in this browser.');
      }

      decoded.drawToCanvas(ctx, targetWidth, targetHeight);
      assertNotAborted(signal);

      const rawImage = await RawImage.fromBlob(input);
      assertNotAborted(signal);

      const processedInputs = (await processor(rawImage)) as {
        pixel_values?: { dispose?: () => void };
      };
      assertNotAborted(signal);

      interface OutputTensorLike {
        data: Float32Array | ArrayLike<number>;
        dims: number[];
        dispose?: () => void;
      }

      let outputImageTensor: OutputTensorLike | null = null;

      try {
        const modelOutput = (await model({ input_image: processedInputs.pixel_values })) as {
          output_image?: OutputTensorLike;
        };

        const rawOutput = modelOutput.output_image;
        if (!rawOutput || !rawOutput.data) {
          throw new Error('Segmentation model returned no foreground mask.');
        }
        outputImageTensor = rawOutput;

        assertNotAborted(signal);
        onStage?.('finalizing');

        // Ko033/isnet-general-use-onnx outputs [1, 1, H, W] sigmoid probabilities in [0, 1].
        // Min-max normalize into [0, 255] uint8 alpha matte (matching rembg).
        const probs = rawOutput.data;
        const dims = rawOutput.dims;
        const maskHeight = dims[dims.length - 2] ?? 1024;
        const maskWidth = dims[dims.length - 1] ?? 1024;
        const maskLen = maskHeight * maskWidth;

        let minVal = Infinity;
        let maxVal = -Infinity;
        for (let i = 0; i < maskLen; i += 1) {
          const v = probs[i] ?? 0;
          if (v < minVal) minVal = v;
          if (v > maxVal) maxVal = v;
        }

        const range = maxVal - minVal;
        const alphaBytes = new Uint8ClampedArray(maskLen);
        if (range > 1e-4) {
          for (let i = 0; i < maskLen; i += 1) {
            const norm = ((probs[i] ?? 0) - minVal) / range;
            alphaBytes[i] = Math.max(0, Math.min(255, Math.round(norm * 255)));
          }
        } else {
          alphaBytes.fill(255);
        }

        const maskRawImage = new RawImage(alphaBytes, maskWidth, maskHeight, 1);
        const resizedMask = await maskRawImage.resize(targetWidth, targetHeight);

        assertNotAborted(signal);

        const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
        const rgba = imageData.data;
        const maskData = resizedMask.data;
        const pixelCount = targetWidth * targetHeight;

        for (let i = 0; i < pixelCount; i += 1) {
          rgba[i * 4 + 3] = maskData[i] ?? 255;
        }

        ctx.putImageData(imageData, 0, 0);

        const pngBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Failed to encode transparent PNG image.'));
                return;
              }
              resolve(blob);
            },
            'image/png'
          );
        });

        assertNotAborted(signal);

        const outputFile = new File([pngBlob], buildOutputFilename(input), {
          type: 'image/png',
        });

        return {
          file: outputFile,
          width: targetWidth,
          height: targetHeight,
          elapsedMs: Math.round(performance.now() - startedAt),
        };
      } finally {
        processedInputs.pixel_values?.dispose?.();
        outputImageTensor?.dispose?.();
      }
    } finally {
      decoded.cleanup();
    }
  };

  const queued = inferenceChain.then(runTask, runTask);
  inferenceChain = queued.then(
    () => undefined,
    () => undefined
  );

  return queued;
}
