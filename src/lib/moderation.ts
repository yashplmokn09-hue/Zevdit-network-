import type { ModerationResult } from '../types';
import { checkTextSafetyLocal } from '../utils/safety';

export interface MediaFrameInput {
  mimeType: string;
  data: string;
  kind: 'image' | 'video_frame';
}

/**
 * Downscales an uploaded image file to a lightweight JPEG base64 frame for safety screening.
 */
export async function extractImageFrame(file: File): Promise<MediaFrameInput | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 512;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        const base64 = dataUrl.split(',')[1] ?? '';
        URL.revokeObjectURL(url);
        resolve(base64 ? { mimeType: 'image/jpeg', data: base64, kind: 'image' } : null);
      } catch {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

/**
 * Extracts up to 3 representative keyframes from an uploaded video file for safety moderation.
 */
export async function extractVideoFrames(file: File): Promise<MediaFrameInput[]> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      video.pause();
      video.removeAttribute('src');
      URL.revokeObjectURL(url);
    };

    const frames: MediaFrameInput[] = [];
    const timeoutId = window.setTimeout(() => {
      cleanup();
      resolve(frames);
    }, 6000);

    video.onloadedmetadata = async () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
      const points = [0.15, 0.5, 0.85].map((ratio) => Math.min(duration - 0.05, duration * ratio));
      const canvas = document.createElement('canvas');
      const maxDim = 480;
      const scale = Math.min(1, maxDim / Math.max(video.videoWidth || 480, video.videoHeight || 270));
      canvas.width = Math.max(1, Math.round((video.videoWidth || 480) * scale));
      canvas.height = Math.max(1, Math.round((video.videoHeight || 270) * scale));
      const ctx = canvas.getContext('2d');

      for (const t of points) {
        if (!ctx) break;
        await new Promise<void>((resSeek) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            try {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const base64 = canvas.toDataURL('image/jpeg', 0.65).split(',')[1] ?? '';
              if (base64) {
                frames.push({ mimeType: 'image/jpeg', data: base64, kind: 'video_frame' });
              }
            } catch {
              // ignore individual frame read failure
            }
            resSeek();
          };
          video.addEventListener('seeked', onSeeked);
          video.currentTime = Math.max(0, t);
        });
      }

      window.clearTimeout(timeoutId);
      cleanup();
      resolve(frames);
    };

    video.onerror = () => {
      window.clearTimeout(timeoutId);
      cleanup();
      resolve([]);
    };

    video.src = url;
  });
}

/**
 * Calls the server-side moderation API route to automatically block/remove sexual posts, images, and videos.
 */
export async function moderateSubmission(
  text: string,
  mediaFrames: MediaFrameInput[],
): Promise<ModerationResult> {
  // Fast local policy check first
  const local = checkTextSafetyLocal(text);
  if (!local.safe) {
    return local;
  }

  try {
    const response = await fetch('/api/moderate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, mediaFrames }),
    });
    if (!response.ok) {
      const errorData = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(errorData.error || 'Moderation service request failed.');
    }
    const result = (await response.json()) as ModerationResult;
    return result;
  } catch (error) {
    console.warn('Server moderation request failed, falling back to local policy guard:', error);
    return checkTextSafetyLocal(text);
  }
}
