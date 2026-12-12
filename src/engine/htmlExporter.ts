import type { MotionLayer, MotionProject } from './types';
import { computeMaskClipPath } from './interpolation';
import { getIconSvg } from './presets';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getCardEffectClasses(effect: MotionLayer['style']['cardEffect']): string {
  switch (effect) {
    case 'glass-frost':
      return 'bg-slate-900/65 backdrop-blur-xl border border-white/15 shadow-[0_24px_60px_-15px_rgba(0,0,0,0.65)]';
    case 'obsidian-edge':
      return 'bg-[#0B0F17]/95 border border-white/10 shadow-2xl';
    case 'bento-slate':
      return 'bg-slate-900/90 border border-slate-700/60 shadow-xl';
    case 'editorial-wire':
      return 'bg-slate-950/75 border border-white/20';
    case 'amber-halo':
      return 'bg-slate-900/80 border border-amber-400/30 shadow-[0_0_40px_-12px_rgba(245,158,11,0.35)]';
    case 'none':
      return '';
  }
}

function getHoverEffectClass(effect: MotionLayer['style']['hoverEffect']): string {
  switch (effect) {
    case 'lift-glow':
      return 'kinetix-hover-lift';
    case 'tilt-3d':
      return 'kinetix-hover-tilt';
    case 'shimmer-sweep':
      return 'kinetix-hover-shimmer';
    case 'magnetic-scale':
      return 'kinetix-hover-scale';
    case 'border-pulse':
      return 'kinetix-hover-border';
    case 'none':
      return '';
  }
}

function renderLayerInnerHtml(layer: MotionLayer): string {
  const accent = escapeHtml(layer.style.accentColor || '#F59E0B');
  const title = escapeHtml(layer.content.title || layer.name);
  const subtitle = escapeHtml(layer.content.subtitle || '');
  const iconSvg = layer.content.iconSvg || getIconSvg(layer.content.iconName);

  switch (layer.type) {
    case 'html-custom':
      return (
        layer.content.htmlSnippet ||
        `<div class="p-4 text-sm text-white font-medium">${title}</div>`
      );

    case 'video-clip': {
      const vid = layer.content.videoUrl
        ? `<video src="${escapeHtml(layer.content.videoUrl)}" muted loop playsinline autoplay class="w-full h-full object-cover"></video>`
        : `<div class="w-full h-full flex items-center justify-center bg-slate-900 text-slate-400">${iconSvg}</div>`;
      return `<div class="relative w-full h-full overflow-hidden rounded-2xl">${vid}<div class="absolute bottom-3 left-4 text-xs font-semibold tracking-wide text-white/90">${title}</div></div>`;
    }

    case 'media-frame': {
      const img = layer.content.imageUrl
        ? `<img src="${escapeHtml(layer.content.imageUrl)}" alt="${title}" class="w-full h-full object-cover" />`
        : `<div class="w-full h-full flex items-center justify-center bg-slate-900 text-slate-400">${iconSvg}</div>`;
      return `<div class="relative w-full h-full overflow-hidden rounded-2xl">${img}<div class="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent pointer-events-none"></div><div class="absolute bottom-3 left-4 text-xs font-semibold tracking-wide text-white/90">${title}</div></div>`;
    }

    case 'icon-node':
      return `<div class="flex items-center gap-3.5">
        <div class="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style="background:${accent}22;color:${accent};border:1px solid ${accent}44">
          <div class="w-5 h-5">${iconSvg}</div>
        </div>
        <div class="min-w-0">
          <div class="text-sm font-semibold text-white truncate">${title}</div>
          ${subtitle ? `<div class="text-xs text-slate-400 truncate">${subtitle}</div>` : ''}
        </div>
      </div>`;

    case 'metric-ring': {
      const val = Math.max(0, Math.min(100, layer.content.metricValue ?? 88));
      const unit = escapeHtml(layer.content.metricUnit ?? '%');
      const r = 34;
      const c = 2 * Math.PI * r;
      const offset = c * (1 - val / 100);
      return `<div class="flex items-center gap-4">
        <div class="relative w-20 h-20 shrink-0 flex items-center justify-center">
          <svg class="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
            <circle cx="40" cy="40" r="${r}" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="6"></circle>
            <circle cx="40" cy="40" r="${r}" fill="none" stroke="${accent}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle>
          </svg>
          <span class="absolute text-base font-bold text-white tabular-nums">${val}${unit}</span>
        </div>
        <div class="min-w-0">
          <div class="text-sm font-semibold text-white">${title}</div>
          ${subtitle ? `<div class="text-xs text-slate-400 mt-0.5">${subtitle}</div>` : ''}
        </div>
      </div>`;
    }

    case 'bar-chart': {
      const bars = layer.content.chartBars?.length
        ? layer.content.chartBars
        : [45, 72, 90, 64, 83];
      const maxVal = Math.max(1, ...bars);
      const barsHtml = bars
        .map((v) => {
          const h = Math.max(14, Math.round((v / maxVal) * 64));
          return `<div class="flex-1 flex flex-col items-center justify-end gap-1 h-16">
            <div class="w-full rounded-t-md transition-all duration-300" style="height:${h}px;background:linear-gradient(180deg, ${accent}, ${accent}44)"></div>
          </div>`;
        })
        .join('');
      return `<div>
        <div class="flex items-center justify-between mb-3">
          <span class="text-xs font-semibold text-white/90">${title}</span>
          <div class="w-4 h-4" style="color:${accent}">${iconSvg}</div>
        </div>
        <div class="flex items-end gap-2">${barsHtml}</div>
      </div>`;
    }

    case 'flow-diagram': {
      const nodes = layer.content.flowNodes?.length
        ? layer.content.flowNodes
        : [
            { label: 'Source', icon: 'sun' },
            { label: 'Core', icon: 'cpu' },
            { label: 'Grid', icon: 'globe' },
          ];
      const nodesHtml = nodes
        .map((n, idx) => {
          const nSvg = getIconSvg(n.icon);
          const arrow =
            idx < nodes.length - 1
              ? `<div class="w-6 h-px bg-gradient-to-r from-white/40 to-amber-400/70 shrink-0"></div>`
              : '';
          return `<div class="flex items-center gap-2 min-w-0">
            <div class="flex flex-col items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/5 border border-white/10">
              <div class="w-4 h-4" style="color:${accent}">${nSvg}</div>
              <span class="text-[11px] font-medium text-slate-200 whitespace-nowrap">${escapeHtml(n.label)}</span>
            </div>
            ${arrow}
          </div>`;
        })
        .join('');
      return `<div>
        <div class="text-xs font-semibold text-white/85 mb-2.5">${title}</div>
        <div class="flex items-center justify-between gap-1">${nodesHtml}</div>
      </div>`;
    }

    case 'shape-circle': {
      const fill = escapeHtml(layer.style.fillColor || accent);
      const glow = escapeHtml(layer.style.glowColor || fill);
      const spread = layer.style.glowSpread ?? 24;
      const gInt = layer.style.glowIntensity ?? 0;
      const shadow = gInt > 0 ? `box-shadow:0 0 ${spread}px ${glow};` : '';
      return `<div class="w-full h-full rounded-full" style="background:radial-gradient(circle at 35% 30%, #ffffff40, ${fill});${shadow}"></div>`;
    }

    case 'shape-ring': {
      const fill = escapeHtml(layer.style.fillColor || accent);
      const glow = escapeHtml(layer.style.glowColor || fill);
      const spread = layer.style.glowSpread ?? 24;
      const gInt = layer.style.glowIntensity ?? 0;
      const sw = Math.max(4, layer.style.strokeWidth ?? 6);
      const shadow = gInt > 0 ? `box-shadow:0 0 ${spread}px ${glow};` : '';
      return `<div class="w-full h-full rounded-full" style="border:${sw}px solid ${fill};${shadow}"></div>`;
    }

    case 'shape-rect': {
      const fill = escapeHtml(layer.style.fillColor || accent);
      const glow = escapeHtml(layer.style.glowColor || fill);
      const spread = layer.style.glowSpread ?? 24;
      const gInt = layer.style.glowIntensity ?? 0;
      const rad = layer.style.cornerRadius ?? 18;
      const shadow = gInt > 0 ? `box-shadow:0 0 ${spread}px ${glow};` : '';
      return `<div class="w-full h-full" style="background:${fill};border-radius:${rad}px;${shadow}"></div>`;
    }

    case 'shape-star': {
      const fill = escapeHtml(layer.style.fillColor || accent);
      const glow = escapeHtml(layer.style.glowColor || fill);
      const spread = layer.style.glowSpread ?? 24;
      const gInt = layer.style.glowIntensity ?? 0;
      const filt = gInt > 0 ? `filter:drop-shadow(0 0 ${Math.round(spread * 0.6)}px ${glow});` : '';
      return `<svg viewBox="0 0 100 100" class="w-full h-full" style="${filt}"><polygon points="50,4 63,34 96,38 71,60 78,94 50,77 22,94 29,60 4,38 37,34" fill="${fill}"/></svg>`;
    }

    case 'visual-card':
    default: {
      const thumb = layer.content.imageUrl
        ? `<img src="${escapeHtml(layer.content.imageUrl)}" alt="${title}" class="w-full h-28 object-cover rounded-xl mb-3 border border-white/10" />`
        : '';
      return `<div>
        ${thumb}
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style="background:${accent}22;color:${accent}">
            <div class="w-4 h-4">${iconSvg}</div>
          </div>
          <div class="min-w-0">
            <div class="text-sm font-semibold text-white truncate">${title}</div>
            ${subtitle ? `<div class="text-xs text-slate-400 truncate">${subtitle}</div>` : ''}
          </div>
        </div>
      </div>`;
    }
  }
}

export function exportProjectToHtml(project: MotionProject): string {
  const aspectStyle =
    project.aspectRatio === '9:16'
      ? 'max-width:420px;aspect-ratio:9/16;'
      : project.aspectRatio === '1:1'
        ? 'max-width:640px;aspect-ratio:1/1;'
        : 'max-width:1120px;aspect-ratio:16/9;';

  const layersMarkup = project.layers
    .filter((l) => l.visible && l.type !== 'camera-3d' && l.type !== 'null-3d')
    .sort((a, b) => a.zIndex - b.zIndex)
    .map((layer) => {
      const cardClasses = getCardEffectClasses(layer.style.cardEffect);
      const hoverClasses = getHoverEffectClass(layer.style.hoverEffect);
      const customClasses = escapeHtml(layer.style.tailwindClasses || '');
      const widthStyle = `width:${layer.style.width}px;${layer.style.height ? `height:${layer.style.height}px;` : ''}`;
      const clipPath = computeMaskClipPath(layer.mask);
      const maskStyle = clipPath ? `clip-path:${clipPath};` : '';
      return `<div id="k-layer-${escapeHtml(layer.id)}" class="kinetix-layer absolute -translate-x-1/2 -translate-y-1/2 select-none ${cardClasses} ${hoverClasses} ${customClasses}" style="left:${layer.baseTransform.x}%;top:${layer.baseTransform.y}%;z-index:${layer.zIndex};${widthStyle}${maskStyle}">${renderLayerInnerHtml(layer)}</div>`;
    })
    .join('\n      ');

  const serializedProject = JSON.stringify({
    duration: project.duration,
    voiceCues: project.voiceCues,
    layers: project.layers.map((l) => ({
      id: l.id,
      visible: l.visible,
      startTime: l.startTime,
      endTime: l.endTime,
      baseTransform: l.baseTransform,
      keyframes: l.keyframes,
    })),
  });

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(project.title)} — Motion Graphics Export</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { font-family: 'Plus Jakarta Sans', ui-sans-serif, system-ui, -apple-system, sans-serif; background: #07090e; color: #f8fafc; margin: 0; }
    .kinetix-layer { transition: box-shadow 220ms cubic-bezier(0.16, 1, 0.3, 1), border-color 220ms ease; will-change: transform, opacity, filter; }
    .kinetix-hover-lift:hover { transform: translate(-50%, -50%) translateY(-6px) scale(1.03) !important; box-shadow: 0 28px 65px -12px rgba(245, 158, 11, 0.35); }
    .kinetix-hover-tilt:hover { transform: translate(-50%, -50%) perspective(900px) rotateX(4deg) rotateY(-5deg) scale(1.02) !important; }
    .kinetix-hover-scale:hover { transform: translate(-50%, -50%) scale(1.06) !important; }
    .kinetix-hover-border:hover { border-color: rgba(245, 158, 11, 0.75) !important; }
    .kinetix-hover-shimmer { position: relative; overflow: hidden; }
    .kinetix-hover-shimmer::after { content: ''; position: absolute; inset: 0; background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,0.14) 50%, transparent 70%); transform: translateX(-100%); transition: transform 650ms ease; pointer-events: none; }
    .kinetix-hover-shimmer:hover::after { transform: translateX(100%); }
  </style>
</head>
<body class="min-h-screen flex flex-col items-center justify-center p-6 gap-4">
  <div id="stage" class="relative w-full overflow-hidden rounded-2xl border border-white/10 shadow-2xl" style="${aspectStyle}background:${escapeHtml(project.background)};">
      ${layersMarkup}
      <div id="voice-cue" class="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl bg-black/70 backdrop-blur-md border border-white/10 text-xs text-slate-200 max-w-lg text-center opacity-0 transition-opacity duration-300"></div>
  </div>

  <div class="w-full max-w-3xl flex items-center gap-4 px-4 py-3 rounded-xl bg-slate-900/90 border border-white/10">
    <button id="toggle-play" class="px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 transition-colors">Pause</button>
    <input id="scrubber" type="range" min="0" max="${project.duration}" step="0.02" value="0" class="flex-1 accent-amber-500" />
    <span id="timecode" class="text-xs font-mono text-slate-300 tabular-nums">00:00.00 / ${project.duration.toFixed(2)}s</span>
  </div>

  <script>
    const PROJECT = ${serializedProject};
    let currentTime = 0;
    let playing = true;
    let lastTs = performance.now();

    function cubicAxis(t, p1, p2) {
      const u = 1 - t;
      return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t;
    }

    function solveBezier(x, x1, y1, x2, y2) {
      let lo = 0, hi = 1, t = x;
      for (let i = 0; i < 16; i++) {
        const cx = cubicAxis(t, x1, x2);
        if (Math.abs(cx - x) < 1e-4) break;
        if (x > cx) lo = t; else hi = t;
        t = 0.5 * (lo + hi);
      }
      return cubicAxis(t, y1, y2);
    }

    function evalEase(p, easing, bezier) {
      const t = Math.max(0, Math.min(1, p));
      if (easing === 'linear') return t;
      if (easing === 'easeIn') return solveBezier(t, 0.42, 0, 1, 1);
      if (easing === 'easeOut') return solveBezier(t, 0, 0, 0.2, 1);
      if (easing === 'easeInOut') return solveBezier(t, 0.42, 0, 0.58, 1);
      if (easing === 'spring') return 1 - Math.exp(-6.5 * t) * Math.cos(10.5 * t);
      if (easing === 'stepped') return t >= 1 ? 1 : Math.floor(t * 4) / 4;
      const b = bezier || { x1: 0.42, y1: 0, x2: 0.58, y2: 1 };
      return solveBezier(t, b.x1, b.y1, b.x2, b.y2);
    }

    function interp(kfs, base, time) {
      if (!kfs || !kfs.length) return base;
      const s = [...kfs].sort((a, b) => a.time - b.time);
      if (time <= s[0].time) return s[0].value;
      if (time >= s[s.length - 1].time) return s[s.length - 1].value;
      for (let i = 0; i < s.length - 1; i++) {
        if (time >= s[i].time && time <= s[i + 1].time) {
          const span = s[i + 1].time - s[i].time;
          if (span <= 1e-6) return s[i + 1].value;
          const e = evalEase((time - s[i].time) / span, s[i].easing, s[i].bezier);
          return s[i].value + (s[i + 1].value - s[i].value) * e;
        }
      }
      return base;
    }

    function renderFrame(t) {
      PROJECT.layers.forEach((layer) => {
        const el = document.getElementById('k-layer-' + layer.id);
        if (!el) return;
        const active = layer.visible && t >= layer.startTime && t <= layer.endTime;
        if (!active) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          return;
        }
        el.style.pointerEvents = 'auto';
        const x = interp(layer.keyframes.x, layer.baseTransform.x, t);
        const y = interp(layer.keyframes.y, layer.baseTransform.y, t);
        const sc = interp(layer.keyframes.scale, layer.baseTransform.scale, t);
        const rot = interp(layer.keyframes.rotation, layer.baseTransform.rotation, t);
        const op = interp(layer.keyframes.opacity, layer.baseTransform.opacity, t);
        const bl = interp(layer.keyframes.blur, layer.baseTransform.blur, t);
        el.style.left = x + '%';
        el.style.top = y + '%';
        el.style.opacity = String(op / 100);
        el.style.filter = bl > 0.1 ? 'blur(' + bl.toFixed(1) + 'px)' : 'none';
        el.style.transform = 'translate(-50%, -50%) scale(' + sc.toFixed(3) + ') rotate(' + rot.toFixed(1) + 'deg)';
      });

      const cueEl = document.getElementById('voice-cue');
      const cue = PROJECT.voiceCues.find((c) => t >= c.startTime && t <= c.endTime);
      if (cue) {
        cueEl.textContent = cue.text;
        cueEl.style.opacity = '1';
      } else {
        cueEl.style.opacity = '0';
      }

      document.getElementById('scrubber').value = String(t);
      document.getElementById('timecode').textContent = t.toFixed(2) + 's / ' + PROJECT.duration.toFixed(2) + 's';
    }

    function tick(now) {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      if (playing) {
        currentTime = (currentTime + dt) % PROJECT.duration;
        renderFrame(currentTime);
      }
      requestAnimationFrame(tick);
    }

    document.getElementById('toggle-play').addEventListener('click', (e) => {
      playing = !playing;
      e.target.textContent = playing ? 'Pause' : 'Play';
    });

    document.getElementById('scrubber').addEventListener('input', (e) => {
      currentTime = parseFloat(e.target.value);
      renderFrame(currentTime);
    });

    renderFrame(0);
    requestAnimationFrame(tick);
  </script>
</body>
</html>`;
}
