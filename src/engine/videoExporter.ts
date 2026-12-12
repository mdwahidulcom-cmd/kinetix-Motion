import type { LayerMask, MotionLayer, MotionProject } from './types';
import { evaluateLayerTransform } from './interpolation';

export type VideoTheme = 'kinetic-grid' | 'radial-pulse' | 'spectrum-wave';

function pickSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  for (const type of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return 'video/webm';
}

export async function synthesizeMotionVideoClip(
  theme: VideoTheme,
  title: string,
  durationSec = 4,
  onProgress?: (pct: number) => void
): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const stream = canvas.captureStream(30);
  const mimeType = pickSupportedMimeType();
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: Blob[] = [];

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<string>((resolve, reject) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      resolve(URL.createObjectURL(blob));
    };
    recorder.onerror = () => reject(new Error('Video recording failed.'));
  });

  recorder.start(100);

  const totalFrames = Math.max(30, Math.round(durationSec * 30));
  for (let frame = 0; frame < totalFrames; frame++) {
    const t = frame / 30;
    const p = frame / totalFrames;

    // Background
    const grad = ctx.createRadialGradient(300, 160, 40, 480, 270, 560);
    grad.addColorStop(0, '#162033');
    grad.addColorStop(1, '#080B11');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= canvas.width; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= canvas.height; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    if (theme === 'kinetic-grid') {
      for (let i = 0; i < 6; i++) {
        const bx = 140 + i * 135;
        const bh = 90 + Math.sin(t * 3 + i * 0.9) * 65 + 70;
        const by = 370 - bh;
        const barGrad = ctx.createLinearGradient(bx, by, bx, 370);
        barGrad.addColorStop(0, '#F59E0B');
        barGrad.addColorStop(1, 'rgba(245,158,11,0.18)');
        ctx.fillStyle = barGrad;
        ctx.beginPath();
        ctx.roundRect(bx, by, 72, bh, 12);
        ctx.fill();
      }
    } else if (theme === 'radial-pulse') {
      for (let r = 1; r <= 4; r++) {
        const radius = ((p * 240 + r * 55) % 240) + 30;
        ctx.strokeStyle =
          r % 2 === 0
            ? `rgba(56,189,248,${1 - radius / 270})`
            : `rgba(245,158,11,${1 - radius / 270})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(480, 260, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let x = 80; x <= 880; x += 8) {
        const y =
          270 +
          Math.sin(x * 0.02 + t * 5) * 60 * Math.sin((x - 80) / 800 * Math.PI);
        if (x === 80) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Minimal visual label pill-free
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(title || 'Motion Clip', 60, 74);

    onProgress?.(Math.round(((frame + 1) / totalFrames) * 100));
    await new Promise((r) => setTimeout(r, 22));
  }

  recorder.stop();
  return donePromise;
}

function applyCanvasMask(
  ctx: CanvasRenderingContext2D,
  mask: LayerMask | undefined,
  w: number,
  h: number
) {
  if (!mask || !mask.enabled) return;
  const mw = (Math.max(5, Math.min(100, mask.width)) / 100) * w;
  const mh = (Math.max(5, Math.min(100, mask.height)) / 100) * h;
  const mx = (mask.x / 100) * w - w / 2;
  const my = (mask.y / 100) * h - h / 2;

  ctx.beginPath();
  if (mask.shape === 'circle') {
    ctx.ellipse(mx, my, mw / 2, mh / 2, 0, 0, Math.PI * 2);
  } else if (mask.shape === 'diagonal') {
    const skew = Math.min(32, mw * 0.2);
    ctx.moveTo(mx - mw / 2 + skew, my - mh / 2);
    ctx.lineTo(mx + mw / 2, my - mh / 2);
    ctx.lineTo(mx + mw / 2 - skew, my + mh / 2);
    ctx.lineTo(mx - mw / 2, my + mh / 2);
    ctx.closePath();
  } else if (mask.shape === 'rounded') {
    const r = (mask.radius / 100) * Math.min(mw, mh);
    ctx.roundRect(mx - mw / 2, my - mh / 2, mw, mh, r);
  } else {
    ctx.rect(mx - mw / 2, my - mh / 2, mw, mh);
  }
  ctx.clip();
}

export async function exportProjectToWebmVideo(
  project: MotionProject,
  onProgress?: (pct: number) => void
): Promise<Blob> {
  const width =
    project.aspectRatio === '9:16'
      ? 540
      : project.aspectRatio === '1:1'
        ? 720
        : 1280;
  const height =
    project.aspectRatio === '9:16'
      ? 960
      : project.aspectRatio === '1:1'
        ? 720
        : 720;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable.');

  // Preload images and videos
  const imageMap = new Map<string, HTMLImageElement>();
  const videoMap = new Map<string, HTMLVideoElement>();

  await Promise.all(
    project.layers.map(async (layer) => {
      if (layer.content.imageUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = layer.content.imageUrl;
        await new Promise((res) => {
          img.onload = res;
          img.onerror = res;
        });
        imageMap.set(layer.id, img);
      }
      if (layer.content.videoUrl) {
        const vid = document.createElement('video');
        vid.src = layer.content.videoUrl;
        vid.muted = true;
        vid.playsInline = true;
        await new Promise((res) => {
          vid.onloadeddata = res;
          vid.onerror = res;
        });
        videoMap.set(layer.id, vid);
      }
    })
  );

  const stream = canvas.captureStream(24);
  const recorder = new MediaRecorder(stream, {
    mimeType: pickSupportedMimeType(),
  });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const stopPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
  });

  recorder.start(100);
  const fps = 24;
  const totalFrames = Math.max(24, Math.round(project.duration * fps));
  const sortedLayers = [...project.layers].sort((a, b) => a.zIndex - b.zIndex);

  for (let frame = 0; frame < totalFrames; frame++) {
    const t = (frame / totalFrames) * project.duration;

    const bgGrad = ctx.createRadialGradient(
      width * 0.25,
      height * 0.2,
      40,
      width * 0.5,
      height * 0.5,
      width * 0.9
    );
    bgGrad.addColorStop(0, '#172033');
    bgGrad.addColorStop(1, '#06080D');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    for (const layer of sortedLayers) {
      const state = evaluateLayerTransform(layer, t);
      if (!state.active) continue;

      const lw = layer.style.width * (width / 780);
      const lh = (layer.style.height ?? 140) * (width / 780);

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, state.opacity / 100));
      ctx.translate((state.x / 100) * width, (state.y / 100) * height);
      ctx.rotate((state.rotation * Math.PI) / 180);
      ctx.scale(state.scale, state.scale);

      applyCanvasMask(ctx, layer.mask, lw, lh);

      const vid = videoMap.get(layer.id);
      const img = imageMap.get(layer.id);

      if (layer.type === 'video-clip' && vid && vid.readyState >= 2) {
        const localT =
          Math.max(0, t - layer.startTime) + (layer.content.videoTrimStart ?? 0);
        if (Math.abs(vid.currentTime - localT) > 0.08 && vid.duration) {
          vid.currentTime = localT % vid.duration;
        }
        ctx.drawImage(vid, -lw / 2, -lh / 2, lw, lh);
      } else if (layer.type === 'media-frame' && img && img.complete) {
        ctx.drawImage(img, -lw / 2, -lh / 2, lw, lh);
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.strokeStyle = layer.style.accentColor || '#F59E0B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-lw / 2, -lh / 2, lw, lh, 18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = '600 18px system-ui, sans-serif';
        ctx.fillText(layer.content.title || layer.name, -lw / 2 + 20, -lh / 2 + 38);

        if (layer.type === 'metric-ring') {
          const val = layer.content.metricValue ?? 90;
          ctx.fillStyle = layer.style.accentColor || '#10B981';
          ctx.font = '700 28px monospace';
          ctx.fillText(`${val}${layer.content.metricUnit ?? '%'}`, -lw / 2 + 20, 18);
        }
      }

      ctx.restore();
    }

    onProgress?.(Math.round(((frame + 1) / totalFrames) * 100));
    await new Promise((r) => setTimeout(r, 18));
  }

  recorder.stop();
  return stopPromise;
}
