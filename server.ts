import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { PRESET_ICONS, STUDIO_MEDIA_ASSETS } from './src/engine/presets';
import type { MotionLayer, MotionProject, VoiceCue } from './src/engine/types';

const PORT = 3000;
const app = express();
app.use(express.json({ limit: '25mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 22 * 1024 * 1024 },
});

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function fetchIconifySvg(iconQuery: string): Promise<string | undefined> {
  try {
    const clean = iconQuery.trim();
    if (!clean) return undefined;

    // If formatted like "lucide:cpu" or "solar:bolt-bold"
    if (clean.includes(':')) {
      const [prefix, name] = clean.split(':');
      const res = await fetch(
        `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg?color=currentColor`,
        { signal: AbortSignal.timeout(2200) }
      );
      if (res.ok) {
        const svg = await res.text();
        if (svg.includes('<svg')) return svg;
      }
    }

    const searchRes = await fetch(
      `https://api.iconify.design/search?query=${encodeURIComponent(clean)}&limit=1`,
      { signal: AbortSignal.timeout(2200) }
    );
    if (!searchRes.ok) return undefined;
    const data = (await searchRes.json()) as { icons?: string[] };
    const first = data.icons?.[0];
    if (!first || !first.includes(':')) return undefined;
    const [prefix, name] = first.split(':');
    const svgRes = await fetch(
      `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg?color=currentColor`,
      { signal: AbortSignal.timeout(2200) }
    );
    if (!svgRes.ok) return undefined;
    const svgText = await svgRes.text();
    return svgText.includes('<svg') ? svgText : undefined;
  } catch {
    return undefined;
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/icons/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const localMatches = PRESET_ICONS.filter(
    (icon) =>
      !q ||
      icon.label.toLowerCase().includes(q.toLowerCase()) ||
      icon.category.toLowerCase().includes(q.toLowerCase()) ||
      icon.id.toLowerCase().includes(q.toLowerCase())
  ).map((icon) => ({
    id: `local:${icon.id}`,
    label: icon.label,
    category: icon.category,
    svg: icon.svg,
    source: 'studio',
  }));

  if (!q) {
    res.json({ icons: localMatches });
    return;
  }

  try {
    const searchRes = await fetch(
      `https://api.iconify.design/search?query=${encodeURIComponent(q)}&limit=12`,
      { signal: AbortSignal.timeout(3000) }
    );
    if (!searchRes.ok) {
      res.json({ icons: localMatches });
      return;
    }
    const payload = (await searchRes.json()) as { icons?: string[] };
    const remoteNames = (payload.icons || []).slice(0, 12);

    const remoteIcons = (
      await Promise.all(
        remoteNames.map(async (fullName) => {
          const [prefix, name] = fullName.split(':');
          if (!prefix || !name) return null;
          try {
            const svgRes = await fetch(
              `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg?color=currentColor`,
              { signal: AbortSignal.timeout(2200) }
            );
            if (!svgRes.ok) return null;
            const svg = await svgRes.text();
            if (!svg.includes('<svg')) return null;
            return {
              id: fullName,
              label: name.replace(/-/g, ' '),
              category: prefix,
              svg,
              source: 'iconify',
            };
          } catch {
            return null;
          }
        })
      )
    ).filter((item): item is NonNullable<typeof item> => item !== null);

    res.json({ icons: [...remoteIcons, ...localMatches] });
  } catch {
    res.json({ icons: localMatches });
  }
});

const motionSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    duration: { type: Type.NUMBER },
    background: { type: Type.STRING },
    voiceCues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          startTime: { type: Type.NUMBER },
          endTime: { type: Type.NUMBER },
          text: { type: Type.STRING },
          visualIntent: { type: Type.STRING },
          energy: { type: Type.NUMBER },
        },
        required: ['startTime', 'endTime', 'text', 'visualIntent', 'energy'],
      },
    },
    layers: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          type: {
            type: Type.STRING,
            description:
              'One of: visual-card, icon-node, metric-ring, bar-chart, flow-diagram, media-frame, html-custom',
          },
          startTime: { type: Type.NUMBER },
          endTime: { type: Type.NUMBER },
          zIndex: { type: Type.INTEGER },
          width: { type: Type.NUMBER },
          x: { type: Type.NUMBER },
          y: { type: Type.NUMBER },
          scale: { type: Type.NUMBER },
          rotation: { type: Type.NUMBER },
          opacity: { type: Type.NUMBER },
          cardEffect: { type: Type.STRING },
          hoverEffect: { type: Type.STRING },
          transitionEffect: { type: Type.STRING },
          tailwindClasses: { type: Type.STRING },
          accentColor: { type: Type.STRING },
          title: { type: Type.STRING },
          subtitle: { type: Type.STRING },
          iconName: {
            type: Type.STRING,
            description:
              'Iconify icon name like lucide:cpu, solar:bolt-bold, or studio icon id like sun, bolt, cpu, waveform, network, shield, globe, activity, database, layers',
          },
          metricValue: { type: Type.NUMBER },
          metricUnit: { type: Type.STRING },
          chartBars: {
            type: Type.ARRAY,
            items: { type: Type.NUMBER },
          },
          flowNodes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                icon: { type: Type.STRING },
              },
              required: ['label', 'icon'],
            },
          },
          htmlSnippet: { type: Type.STRING },
          keyframes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                property: {
                  type: Type.STRING,
                  description: 'One of: x, y, scale, rotation, opacity, blur',
                },
                time: { type: Type.NUMBER },
                value: { type: Type.NUMBER },
                easing: {
                  type: Type.STRING,
                  description:
                    'One of: linear, easeIn, easeOut, easeInOut, spring, stepped',
                },
              },
              required: ['property', 'time', 'value', 'easing'],
            },
          },
        },
        required: [
          'name',
          'type',
          'startTime',
          'endTime',
          'zIndex',
          'width',
          'x',
          'y',
          'scale',
          'opacity',
          'cardEffect',
          'hoverEffect',
          'accentColor',
          'title',
          'keyframes',
        ],
      },
    },
  },
  required: ['title', 'duration', 'background', 'voiceCues', 'layers'],
};

app.post('/api/generate-motion', upload.single('media'), async (req, res) => {
  try {
    const ai = getAiClient();
    const promptText = String(req.body?.prompt || '').trim();
    const visualStyle = String(req.body?.style || 'Architectural Dark').trim();
    const aspectRatio = (String(req.body?.aspectRatio || '16:9').trim() as
      | '16:9'
      | '9:16'
      | '1:1');
    const requestedDuration = Number(req.body?.duration || 12);
    const file = req.file;

    if (!file && !promptText) {
      res
        .status(400)
        .json({ error: 'Provide an audio/video file or a voice script prompt.' });
      return;
    }

    let transcriptText = promptText;
    const parts: Array<
      { inlineData: { mimeType: string; data: string } } | { text: string }
    > = [];

    if (file) {
      const mimeType = file.mimetype || 'audio/webm';
      const base64Data = file.buffer.toString('base64');

      // If audio file, first transcribe accurately using gemini-3.5-transcribe
      if (mimeType.startsWith('audio/')) {
        try {
          const transcribeRes = await ai.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: {
              parts: [
                { inlineData: { mimeType, data: base64Data } },
                {
                  text: 'Transcribe the spoken audio faithfully, preserving natural phrases and language.',
                },
              ],
            },
          });
          if (transcribeRes.text?.trim()) {
            transcriptText = transcribeRes.text.trim();
          }
        } catch (err) {
          console.warn('Transcription step fallback to multimodal hydrogen:', err);
        }
      }

      parts.push({
        inlineData: {
          mimeType,
          data: base64Data,
        },
      });
    }

    const designDirective = `You are a senior Motion Graphics Director and Creative Frontend Architect.
Your job is to convert the provided voice/video narration (or concept) into a visual-first Motion Graphics Composition made of HTML, CSS, Tailwind CSS cards, vector icons, animated metric rings, bar charts, and flow diagrams.

CRITICAL VISUAL RULE:
- Explain concepts using GRAPHICS, ICONS, FLOW DIAGRAMS, METRIC RINGS, CHARTS, and VISUAL CARDS — NOT paragraphs of text!
- Keep every title to 1–4 words max and subtitles to 2–5 words max.
- Generate 4 to 6 layered visual elements distributed cleanly across the ${aspectRatio} stage (x from 18 to 82, y from 20 to 80, avoiding overlap).
- Use diverse layer types: 'flow-diagram', 'metric-ring', 'bar-chart', 'icon-node', 'visual-card', and optionally 'html-custom' with rich Tailwind CSS card styling, hover effects ('lift-glow', 'tilt-3d', 'shimmer-sweep', 'magnetic-scale', 'border-pulse'), and card effects ('glass-frost', 'obsidian-edge', 'bento-slate', 'editorial-wire', 'amber-halo').
- Synchronize layer startTime, endTime, and keyframe animations (x, y, scale, rotation, opacity, blur) with the voice cues!
- Aesthetic style requested: ${visualStyle}. Target duration around ${Math.max(6, Math.min(30, requestedDuration))} seconds.
${transcriptText ? `\nDetected Narration / Script:\n"${transcriptText}"` : ''}`;

    parts.push({ text: designDirective });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        responseMimeType: 'application/json',
        responseSchema: motionSchema,
      },
    });

    const rawText = (response.text || '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty response.' });
      return;
    }

    const parsed = JSON.parse(rawText) as {
      title: string;
      duration: number;
      background: string;
      voiceCues: Array<{
        startTime: number;
        endTime: number;
        text: string;
        visualIntent: string;
        energy: number;
      }>;
      layers: Array<{
        name: string;
        type: MotionLayer['type'];
        startTime: number;
        endTime: number;
        zIndex: number;
        width: number;
        x: number;
        y: number;
        scale: number;
        rotation?: number;
        opacity: number;
        cardEffect: MotionLayer['style']['cardEffect'];
        hoverEffect: MotionLayer['style']['hoverEffect'];
        transitionEffect?: MotionLayer['style']['transitionEffect'];
        tailwindClasses?: string;
        accentColor: string;
        title: string;
        subtitle?: string;
        iconName?: string;
        metricValue?: number;
        metricUnit?: string;
        chartBars?: number[];
        flowNodes?: Array<{ label: string; icon: string }>;
        htmlSnippet?: string;
        keyframes: Array<{
          property: 'x' | 'y' | 'scale' | 'rotation' | 'opacity' | 'blur';
          time: number;
          value: number;
          easing: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'spring' | 'stepped';
        }>;
      }>;
    };

    const trackColors = ['#F59E0B', '#38BDF8', '#10B981', '#A78BFA', '#F43F5E'];
    const duration = Math.max(6, Math.min(45, Number(parsed.duration) || 12));

    const validTypes = new Set([
      'visual-card',
      'icon-node',
      'metric-ring',
      'bar-chart',
      'flow-diagram',
      'media-frame',
      'html-custom',
    ]);

    const resolvedLayers: MotionLayer[] = await Promise.all(
      (parsed.layers || []).slice(0, 8).map(async (raw, idx) => {
        const layerType = validTypes.has(raw.type) ? raw.type : 'visual-card';
        const id = `ai_layer_${Date.now().toString(36)}_${idx}`;
        const groupedKeyframes: MotionLayer['keyframes'] = {};

        for (const kf of raw.keyframes || []) {
          const prop = kf.property;
          if (!['x', 'y', 'scale', 'rotation', 'opacity', 'blur'].includes(prop)) {
            continue;
          }
          if (!groupedKeyframes[prop]) groupedKeyframes[prop] = [];
          groupedKeyframes[prop]!.push({
            id: `${id}_${prop}_${groupedKeyframes[prop]!.length}`,
            time: Math.max(0, Math.min(duration, Number(kf.time) || 0)),
            value: Number(kf.value) || 0,
            easing: kf.easing || 'easeInOut',
          });
        }

        const iconSvg = raw.iconName
          ? await fetchIconifySvg(raw.iconName)
          : undefined;

        return {
          id,
          name: raw.name || `Layer ${idx + 1}`,
          type: layerType,
          visible: true,
          locked: false,
          trackColor: trackColors[idx % trackColors.length],
          startTime: Math.max(0, Math.min(duration - 0.5, Number(raw.startTime) || 0)),
          endTime: Math.max(1, Math.min(duration, Number(raw.endTime) || duration)),
          zIndex: Number(raw.zIndex) || idx + 2,
          baseTransform: {
            x: Math.max(10, Math.min(90, Number(raw.x) || 50)),
            y: Math.max(10, Math.min(90, Number(raw.y) || 50)),
            scale: Math.max(0.4, Math.min(2, Number(raw.scale) || 1)),
            rotation: Number(raw.rotation) || 0,
            opacity: Math.max(0, Math.min(100, Number(raw.opacity) ?? 100)),
            blur: 0,
          },
          keyframes: groupedKeyframes,
          style: {
            cardEffect: raw.cardEffect || 'glass-frost',
            hoverEffect: raw.hoverEffect || 'lift-glow',
            transitionEffect: raw.transitionEffect || 'spring-pop',
            tailwindClasses:
              raw.tailwindClasses || 'rounded-2xl p-4 border border-white/15',
            accentColor: raw.accentColor || trackColors[idx % trackColors.length],
            width: Math.max(180, Math.min(540, Number(raw.width) || 260)),
          },
          content: {
            title: raw.title || raw.name,
            subtitle: raw.subtitle || '',
            iconName: raw.iconName || 'cpu',
            iconSvg,
            imageUrl:
              layerType === 'media-frame'
                ? STUDIO_MEDIA_ASSETS[idx % STUDIO_MEDIA_ASSETS.length].url
                : undefined,
            metricValue: raw.metricValue,
            metricUnit: raw.metricUnit || '%',
            chartBars: raw.chartBars,
            flowNodes: raw.flowNodes,
            htmlSnippet: raw.htmlSnippet,
          },
        };
      })
    );

    const voiceCues: VoiceCue[] = (parsed.voiceCues || []).map((c, idx) => ({
      id: `cue_${idx}_${Date.now().toString(36)}`,
      startTime: Number(c.startTime) || 0,
      endTime: Number(c.endTime) || duration,
      text: c.text || '',
      visualIntent: c.visualIntent || 'Visual Motion Scene',
      energy: Math.max(0.2, Math.min(1, Number(c.energy) || 0.7)),
    }));

    const waveform = Array.from({ length: 48 }, (_, i) => {
      const t = (i / 48) * duration;
      const activeCue = voiceCues.find((c) => t >= c.startTime && t <= c.endTime);
      const base = activeCue?.energy ?? 0.25;
      return Number(
        Math.max(0.15, Math.min(0.98, base * (0.65 + 0.35 * Math.sin(i * 1.4)))).toFixed(2)
      );
    });

    const project: MotionProject = {
      id: `proj_${Date.now().toString(36)}`,
      title: parsed.title || 'AI Motion Composition',
      duration,
      aspectRatio,
      background:
        parsed.background ||
        'radial-gradient(circle at 25% 20%, #172033 0%, #090C12 70%, #05070B 100%)',
      layers: resolvedLayers,
      voiceCues,
      waveform,
      audioName: file?.originalname || 'Voice Prompt Synthesis',
      mediaKind: file
        ? file.mimetype.startsWith('video/')
          ? 'video'
          : 'audio'
        : 'prompt',
    };

    res.json({ project, transcript: transcriptText });
  } catch (err) {
    console.error('Error in /api/generate-motion:', err);
    const message =
      err instanceof Error ? err.message : 'Failed to generate motion graphics.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kinetix Motion Studio running on http://localhost:${PORT}`);
  });
}

startServer();
