import { MAX_ATTACHMENT_DATAURL_LENGTH } from './validation';

export interface CompressedImage {
  dataUrl: string;
  mimeType: 'image/jpeg' | 'image/webp' | 'image/png';
  width: number;
  height: number;
}

export async function compressImageForChat(file: File): Promise<CompressedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file.');
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = bitmapUrl;
    });

    const maxDim = 960;
    let targetW = img.naturalWidth || 800;
    let targetH = img.naturalHeight || 600;

    if (targetW > maxDim || targetH > maxDim) {
      if (targetW >= targetH) {
        targetH = Math.max(1, Math.round((targetH * maxDim) / targetW));
        targetW = maxDim;
      } else {
        targetW = Math.max(1, Math.round((targetW * maxDim) / targetH));
        targetH = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is unavailable on this browser.');
    }

    // Try progressive scales & qualities until under Firestore attachment limit
    const attempts: Array<{ scale: number; quality: number; mime: 'image/webp' | 'image/jpeg' }> = [
      { scale: 1, quality: 0.78, mime: 'image/webp' },
      { scale: 1, quality: 0.6, mime: 'image/webp' },
      { scale: 1, quality: 0.72, mime: 'image/jpeg' },
      { scale: 0.75, quality: 0.62, mime: 'image/jpeg' },
      { scale: 0.55, quality: 0.55, mime: 'image/jpeg' },
    ];

    for (const attempt of attempts) {
      const w = Math.max(1, Math.round(targetW * attempt.scale));
      const h = Math.max(1, Math.round(targetH * attempt.scale));
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      const dataUrl = canvas.toDataURL(attempt.mime, attempt.quality);
      const actualMime: 'image/webp' | 'image/jpeg' | 'image/png' = dataUrl.startsWith(
        'data:image/webp'
      )
        ? 'image/webp'
        : dataUrl.startsWith('data:image/png')
          ? 'image/png'
          : 'image/jpeg';

      if (dataUrl.length <= MAX_ATTACHMENT_DATAURL_LENGTH - 5000) {
        return {
          dataUrl,
          mimeType: actualMime,
          width: w,
          height: h,
        };
      }
    }

    throw new Error('Image is too large even after compression. Please pick a smaller photo.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}
