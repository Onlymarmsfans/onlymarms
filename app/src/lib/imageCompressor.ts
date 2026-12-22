import { MAX_MEDIA_BYTES } from "./constants";

export interface CompressedImageResult {
  bytes: Uint8Array;
  mimeType: string;
  dataUrl: string;
  width: number;
  height: number;
  originalBytes: number;
}

/**
 * Compresses any browser-supported image into a crisp WebP (targeting <= targetKb)
 * so it can be stored 100% on-chain inside a Solana MediaAccount PDA for minimal rent.
 */
export async function compressImageForSolana(
  file: File,
  targetKb = 22,
  maxDimension = 640
): Promise<CompressedImageResult> {
  // Pass through tiny SVGs directly
  if (file.type === "image/svg+xml" && file.size <= MAX_MEDIA_BYTES) {
    const buf = new Uint8Array(await file.arrayBuffer());
    const blob = new Blob([buf], { type: "image/svg+xml" });
    return {
      bytes: buf,
      mimeType: "image/svg+xml",
      dataUrl: URL.createObjectURL(blob),
      width: 640,
      height: 640,
      originalBytes: file.size,
    };
  }

  const img = await loadImage(file);
  let scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  let width = Math.max(1, Math.round(img.width * scale));
  let height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  const targetBytes = Math.min(targetKb * 1024, MAX_MEDIA_BYTES);
  let bestBlob: Blob | null = null;

  // Iteratively tune quality and dimensions until under targetBytes
  for (let pass = 0; pass < 4; pass++) {
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of [0.82, 0.68, 0.54, 0.42, 0.3]) {
      const blob = await canvasToBlob(canvas, "image/webp", quality);
      if (!blob) continue;
      bestBlob = blob;
      if (blob.size <= targetBytes) {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        return {
          bytes,
          mimeType: blob.type || "image/webp",
          dataUrl: URL.createObjectURL(blob),
          width,
          height,
          originalBytes: file.size,
        };
      }
    }

    // Still over target: shrink dimensions by 20% and retry
    width = Math.max(120, Math.round(width * 0.8));
    height = Math.max(120, Math.round(height * 0.8));
  }

  if (!bestBlob || bestBlob.size > MAX_MEDIA_BYTES) {
    throw new Error(
      `Could not compress image under ${Math.round(MAX_MEDIA_BYTES / 1024)} KB on-chain cap.`
    );
  }

  const bytes = new Uint8Array(await bestBlob.arrayBuffer());
  return {
    bytes,
    mimeType: bestBlob.type || "image/webp",
    dataUrl: URL.createObjectURL(bestBlob),
    width,
    height,
    originalBytes: file.size,
  };
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}
