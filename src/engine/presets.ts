import type { MotionProject, MotionLayer } from './types';
import {
  createCircleMesh2D,
  createDefaultMesh2D,
  createStarMesh2D,
} from './meshTopology';

export interface PresetIconItem {
  id: string;
  label: string;
  category: string;
  svg: string;
}

export const PRESET_ICONS: PresetIconItem[] = [
  {
    id: 'cpu',
    label: 'Processor Core',
    category: 'System',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>`,
  },
  {
    id: 'bolt',
    label: 'Energy Pulse',
    category: 'Energy',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  },
  {
    id: 'sun',
    label: 'Solar Array',
    category: 'Energy',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
  },
  {
    id: 'battery',
    label: 'Storage Cell',
    category: 'Energy',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 11v2"/><path d="M7 10v4M11 10v4"/></svg>`,
  },
  {
    id: 'waveform',
    label: 'Audio Wave',
    category: 'Media',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12h2M6 8v8M10 4v16M14 7v10M18 10v4M22 12h-2"/></svg>`,
  },
  {
    id: 'network',
    label: 'Mesh Node',
    category: 'System',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M10.5 7.2L6.5 16.8M13.5 7.2l4 9.6M7.5 19h9"/></svg>`,
  },
  {
    id: 'shield',
    label: 'Vault Guard',
    category: 'Security',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>`,
  },
  {
    id: 'globe',
    label: 'Global Edge',
    category: 'Network',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  },
  {
    id: 'layers',
    label: 'Stack Layer',
    category: 'Design',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>`,
  },
  {
    id: 'activity',
    label: 'Signal Flow',
    category: 'Analytics',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>`,
  },
  {
    id: 'database',
    label: 'Data Cluster',
    category: 'System',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>`,
  },
  {
    id: 'compass',
    label: 'Vector Nav',
    category: 'Design',
    svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>`,
  },
];

export const STUDIO_MEDIA_ASSETS = [
  {
    id: 'solar-grid',
    label: 'Solar Microgrid Isometric',
    url: '/src/assets/images/graphic_solar_grid_isometric_1796694258353.jpg',
  },
  {
    id: 'neural-wave',
    label: 'Acoustic Ribbon Sculpture',
    url: '/src/assets/images/graphic_neural_wave_sculpture_1796694258612.jpg',
  },
  {
    id: 'kinetic-core',
    label: 'Kinetic Prism Emblem',
    url: '/src/assets/images/graphic_kinetic_core_emblem_1796694259361.jpg',
  },
];

export function getIconSvg(iconName?: string): string {
  if (!iconName) return PRESET_ICONS[0].svg;
  const normalized = iconName.toLowerCase();
  const match = PRESET_ICONS.find(
    (item) =>
      item.id === normalized ||
      normalized.includes(item.id) ||
      item.label.toLowerCase().includes(normalized)
  );
  return match ? match.svg : PRESET_ICONS[0].svg;
}

export const DEMO_PROJECTS: MotionProject[] = [
  {
    id: 'proj_solar_microgrid',
    title: 'Solar Microgrid Visual Flow',
    duration: 12,
    aspectRatio: '16:9',
    background: 'radial-gradient(circle at 25% 20%, #172033 0%, #090C12 65%, #06080D 100%)',
    mediaKind: 'audio',
    audioName: 'microgrid_narration_demo.wav',
    waveform: [
      0.18, 0.35, 0.62, 0.78, 0.45, 0.3, 0.55, 0.84, 0.91, 0.64, 0.42, 0.25,
      0.52, 0.74, 0.88, 0.68, 0.39, 0.61, 0.82, 0.95, 0.72, 0.48, 0.31, 0.58,
      0.79, 0.64, 0.44, 0.69, 0.85, 0.53, 0.37, 0.24, 0.66, 0.81, 0.73, 0.49,
      0.34, 0.57, 0.76, 0.51, 0.29, 0.45, 0.68, 0.41, 0.22, 0.38, 0.54, 0.28,
    ],
    voiceCues: [
      {
        id: 'cue_1',
        startTime: 0.2,
        endTime: 3.4,
        text: 'Photovoltaic arrays capture clean irradiance across distributed rooftops.',
        visualIntent: 'Isometric Architecture Reveal',
        energy: 0.78,
      },
      {
        id: 'cue_2',
        startTime: 3.5,
        endTime: 7.4,
        text: 'Energy routes dynamically through solid-state storage into local mesh nodes.',
        visualIntent: 'Icon Flow Diagram + Efficiency Gauge',
        energy: 0.91,
      },
      {
        id: 'cue_3',
        startTime: 7.5,
        endTime: 11.6,
        text: 'Real-time balancing achieves ninety-four percent self-consumption.',
        visualIntent: 'Load Distribution Bar Chart',
        energy: 0.84,
      },
    ],
    layers: [
      {
        id: 'layer_backdrop_grid',
        name: 'Isometric Grid Scene',
        type: 'media-frame',
        visible: true,
        locked: false,
        trackColor: '#38BDF8',
        startTime: 0,
        endTime: 12,
        zIndex: 1,
        baseTransform: {
          x: 50,
          y: 50,
          scale: 1,
          rotation: 0,
          opacity: 92,
          blur: 0,
        },
        keyframes: {
          scale: [
            { id: 'kf_bg_s1', time: 0, value: 1.14, easing: 'easeOut' },
            { id: 'kf_bg_s2', time: 4.5, value: 1.0, easing: 'easeInOut' },
            { id: 'kf_bg_s3', time: 11.5, value: 1.04, easing: 'linear' },
          ],
          opacity: [
            { id: 'kf_bg_o1', time: 0, value: 0, easing: 'easeOut' },
            { id: 'kf_bg_o2', time: 0.9, value: 90, easing: 'linear' },
            { id: 'kf_bg_o3', time: 11.8, value: 78, easing: 'easeIn' },
          ],
          blur: [
            { id: 'kf_bg_b1', time: 0, value: 10, easing: 'easeOut' },
            { id: 'kf_bg_b2', time: 1.2, value: 0, easing: 'linear' },
          ],
        },
        style: {
          cardEffect: 'obsidian-edge',
          hoverEffect: 'none',
          transitionEffect: 'blur-resolve',
          tailwindClasses: 'rounded-2xl overflow-hidden border border-white/10 shadow-2xl',
          accentColor: '#38BDF8',
          width: 780,
          height: 440,
        },
        content: {
          title: 'Microgrid Topology',
          imageUrl: '/src/assets/images/graphic_solar_grid_isometric_1796694258353.jpg',
        },
      },
      {
        id: 'layer_flow_card',
        name: 'Energy Routing Flow',
        type: 'flow-diagram',
        visible: true,
        locked: false,
        trackColor: '#F59E0B',
        startTime: 1.2,
        endTime: 9.8,
        zIndex: 3,
        baseTransform: {
          x: 34,
          y: 26,
          scale: 1,
          rotation: 0,
          opacity: 100,
          blur: 0,
        },
        keyframes: {
          x: [
            { id: 'kf_fl_x1', time: 1.2, value: 24, easing: 'spring' },
            { id: 'kf_fl_x2', time: 2.2, value: 34, easing: 'easeInOut' },
            { id: 'kf_fl_x3', time: 8.8, value: 32, easing: 'easeIn' },
          ],
          y: [
            { id: 'kf_fl_y1', time: 1.2, value: 38, easing: 'easeOut' },
            { id: 'kf_fl_y2', time: 2.1, value: 25, easing: 'easeInOut' },
          ],
          opacity: [
            { id: 'kf_fl_o1', time: 1.2, value: 0, easing: 'easeOut' },
            { id: 'kf_fl_o2', time: 1.8, value: 100, easing: 'linear' },
            { id: 'kf_fl_o3', time: 9.2, value: 100, easing: 'easeIn' },
            { id: 'kf_fl_o4', time: 9.8, value: 0, easing: 'linear' },
          ],
          scale: [
            { id: 'kf_fl_s1', time: 1.2, value: 0.85, easing: 'spring' },
            { id: 'kf_fl_s2', time: 2.1, value: 1, easing: 'linear' },
          ],
        },
        style: {
          cardEffect: 'glass-frost',
          hoverEffect: 'tilt-3d',
          transitionEffect: 'spring-pop',
          tailwindClasses: 'rounded-2xl p-4 border border-white/15 backdrop-blur-xl',
          accentColor: '#F59E0B',
          width: 390,
        },
        content: {
          title: 'Active Power Path',
          flowNodes: [
            { label: 'Solar', icon: 'sun' },
            { label: 'Storage', icon: 'battery' },
            { label: 'Mesh', icon: 'network' },
          ],
        },
      },
      {
        id: 'layer_efficiency_ring',
        name: '94% Efficiency Ring',
        type: 'metric-ring',
        visible: true,
        locked: false,
        trackColor: '#10B981',
        startTime: 2.8,
        endTime: 11.8,
        zIndex: 4,
        baseTransform: {
          x: 78,
          y: 30,
          scale: 1,
          rotation: 0,
          opacity: 100,
          blur: 0,
        },
        keyframes: {
          x: [
            { id: 'kf_mr_x1', time: 2.8, value: 88, easing: 'spring' },
            { id: 'kf_mr_x2', time: 3.7, value: 78, easing: 'easeInOut' },
          ],
          scale: [
            { id: 'kf_mr_s1', time: 2.8, value: 0.72, easing: 'spring' },
            { id: 'kf_mr_s2', time: 3.6, value: 1.02, easing: 'easeOut' },
            { id: 'kf_mr_s3', time: 6.2, value: 1.0, easing: 'linear' },
          ],
          opacity: [
            { id: 'kf_mr_o1', time: 2.8, value: 0, easing: 'easeOut' },
            { id: 'kf_mr_o2', time: 3.3, value: 100, easing: 'linear' },
          ],
        },
        style: {
          cardEffect: 'amber-halo',
          hoverEffect: 'lift-glow',
          transitionEffect: 'spring-pop',
          tailwindClasses: 'rounded-2xl p-5 border border-amber-400/25',
          accentColor: '#10B981',
          width: 220,
        },
        content: {
          title: 'Grid Yield',
          metricValue: 94,
          metricUnit: '%',
          iconName: 'bolt',
        },
      },
      {
        id: 'layer_load_bars',
        name: 'Load Balance Chart',
        type: 'bar-chart',
        visible: true,
        locked: false,
        trackColor: '#A78BFA',
        startTime: 5.0,
        endTime: 12,
        zIndex: 5,
        baseTransform: {
          x: 72,
          y: 65,
          scale: 1,
          rotation: 0,
          opacity: 100,
          blur: 0,
        },
        keyframes: {
          y: [
            { id: 'kf_bc_y1', time: 5.0, value: 80, easing: 'easeOut' },
            { id: 'kf_bc_y2', time: 5.8, value: 65, easing: 'linear' },
          ],
          opacity: [
            { id: 'kf_bc_o1', time: 5.0, value: 0, easing: 'easeOut' },
            { id: 'kf_bc_o2', time: 5.6, value: 100, easing: 'linear' },
          ],
        },
        style: {
          cardEffect: 'bento-slate',
          hoverEffect: 'shimmer-sweep',
          transitionEffect: 'slide-up',
          tailwindClasses: 'rounded-2xl p-4 border border-white/10',
          accentColor: '#F59E0B',
          width: 290,
        },
        content: {
          title: 'Hourly Dispatch',
          chartBars: [38, 62, 79, 94, 86, 68, 91],
          iconName: 'activity',
        },
      },
      {
        id: 'layer_node_badge',
        name: 'Core Sync Node',
        type: 'icon-node',
        visible: true,
        locked: false,
        trackColor: '#F43F5E',
        startTime: 0.6,
        endTime: 11.4,
        zIndex: 6,
        baseTransform: {
          x: 22,
          y: 67,
          scale: 1,
          rotation: 0,
          opacity: 100,
          blur: 0,
        },
        keyframes: {
          rotation: [
            { id: 'kf_nb_r1', time: 0.6, value: -14, easing: 'spring' },
            { id: 'kf_nb_r2', time: 1.5, value: 0, easing: 'easeInOut' },
            { id: 'kf_nb_r3', time: 7.2, value: 4, easing: 'easeInOut' },
            { id: 'kf_nb_r4', time: 9.0, value: 0, easing: 'linear' },
          ],
          opacity: [
            { id: 'kf_nb_o1', time: 0.6, value: 0, easing: 'easeOut' },
            { id: 'kf_nb_o2', time: 1.2, value: 100, easing: 'linear' },
          ],
        },
        style: {
          cardEffect: 'glass-frost',
          hoverEffect: 'magnetic-scale',
          transitionEffect: 'spring-pop',
          tailwindClasses: 'rounded-2xl p-4 border border-white/15',
          accentColor: '#38BDF8',
          width: 245,
        },
        content: {
          title: 'Zero-Latency Sync',
          subtitle: '1.2 ms cycle',
          iconName: 'cpu',
        },
      },
    ],
  },
  {
    id: 'proj_acoustic_synthesis',
    title: 'Acoustic Neural Synthesis',
    duration: 10,
    aspectRatio: '16:9',
    background: 'radial-gradient(circle at 70% 30%, #162135 0%, #0A0D14 70%, #05070B 100%)',
    mediaKind: 'audio',
    audioName: 'acoustic_engine_brief.wav',
    waveform: [
      0.24, 0.48, 0.72, 0.56, 0.89, 0.94, 0.63, 0.41, 0.59, 0.78, 0.65, 0.33,
      0.47, 0.76, 0.85, 0.62, 0.39, 0.71, 0.88, 0.52, 0.36, 0.64, 0.79, 0.44,
      0.28, 0.55, 0.73, 0.49, 0.31, 0.61, 0.82, 0.58, 0.37, 0.22, 0.46, 0.69,
    ],
    voiceCues: [
      {
        id: 'ac_cue_1',
        startTime: 0.3,
        endTime: 4.8,
        text: 'Harmonic wave tensors morph acoustic frequencies into spatial geometry.',
        visualIntent: 'Acoustic Ribbon Sculpture + Prism Core',
        energy: 0.86,
      },
      {
        id: 'ac_cue_2',
        startTime: 5.0,
        endTime: 9.6,
        text: 'Sub-millisecond spectral routing drives tactile interface transitions.',
        visualIntent: 'Spectral Cards + Signal Flow',
        energy: 0.79,
      },
    ],
    layers: [
      {
        id: 'ac_wave_frame',
        name: 'Acoustic Sculpture',
        type: 'media-frame',
        visible: true,
        locked: false,
        trackColor: '#38BDF8',
        startTime: 0,
        endTime: 10,
        zIndex: 1,
        baseTransform: { x: 50, y: 50, scale: 1, rotation: 0, opacity: 90, blur: 0 },
        keyframes: {
          scale: [
            { id: 'ac_wf_s1', time: 0, value: 1.12, easing: 'easeOut' },
            { id: 'ac_wf_s2', time: 5, value: 1.0, easing: 'easeInOut' },
          ],
          opacity: [
            { id: 'ac_wf_o1', time: 0, value: 0, easing: 'easeOut' },
            { id: 'ac_wf_o2', time: 0.8, value: 88, easing: 'linear' },
          ],
        },
        style: {
          cardEffect: 'obsidian-edge',
          hoverEffect: 'none',
          transitionEffect: 'blur-resolve',
          tailwindClasses: 'rounded-2xl overflow-hidden border border-white/10',
          accentColor: '#38BDF8',
          width: 760,
          height: 430,
        },
        content: {
          title: 'Harmonic Field',
          imageUrl: '/src/assets/images/graphic_neural_wave_sculpture_1796694258612.jpg',
        },
      },
      {
        id: 'ac_prism_card',
        name: 'Kinetic Prism Core',
        type: 'visual-card',
        visible: true,
        locked: false,
        trackColor: '#F59E0B',
        startTime: 1.0,
        endTime: 9.8,
        zIndex: 3,
        baseTransform: { x: 30, y: 48, scale: 1, rotation: 0, opacity: 100, blur: 0 },
        keyframes: {
          x: [
            { id: 'ac_pr_x1', time: 1.0, value: 18, easing: 'spring' },
            { id: 'ac_pr_x2', time: 2.0, value: 30, easing: 'easeInOut' },
          ],
          opacity: [
            { id: 'ac_pr_o1', time: 1.0, value: 0, easing: 'easeOut' },
            { id: 'ac_pr_o2', time: 1.6, value: 100, easing: 'linear' },
          ],
        },
        style: {
          cardEffect: 'glass-frost',
          hoverEffect: 'tilt-3d',
          transitionEffect: 'spring-pop',
          tailwindClasses: 'rounded-2xl p-4 border border-white/15',
          accentColor: '#F59E0B',
          width: 260,
        },
        content: {
          title: 'Tensor Core',
          subtitle: '48 kHz spatial lock',
          imageUrl: '/src/assets/images/graphic_kinetic_core_emblem_1796694259361.jpg',
          iconName: 'waveform',
        },
      },
      {
        id: 'ac_metric',
        name: 'Clarity Index Ring',
        type: 'metric-ring',
        visible: true,
        locked: false,
        trackColor: '#10B981',
        startTime: 2.4,
        endTime: 9.8,
        zIndex: 4,
        baseTransform: { x: 74, y: 42, scale: 1, rotation: 0, opacity: 100, blur: 0 },
        keyframes: {
          scale: [
            { id: 'ac_m_s1', time: 2.4, value: 0.75, easing: 'spring' },
            { id: 'ac_m_s2', time: 3.3, value: 1, easing: 'linear' },
          ],
          opacity: [
            { id: 'ac_m_o1', time: 2.4, value: 0, easing: 'easeOut' },
            { id: 'ac_m_o2', time: 3.0, value: 100, easing: 'linear' },
          ],
        },
        style: {
          cardEffect: 'amber-halo',
          hoverEffect: 'lift-glow',
          transitionEffect: 'spring-pop',
          tailwindClasses: 'rounded-2xl p-5 border border-amber-400/25',
          accentColor: '#38BDF8',
          width: 230,
        },
        content: {
          title: 'Spectral Fidelity',
          metricValue: 98,
          metricUnit: '%',
          iconName: 'activity',
        },
      },
    ],
  },
  {
    id: 'proj_motion_studio_pro',
    title: 'Motion Studio Pro Scene',
    duration: 11,
    fps: 60,
    aspectRatio: '16:9',
    background: 'radial-gradient(circle at 50% 42%, #131D30 0%, #0D1320 62%, #080C15 100%)',
    mediaKind: 'audio',
    audioName: 'Audio',
    waveform: [
      0.32, 0.54, 0.72, 0.45, 0.88, 0.62, 0.35, 0.76, 0.94, 0.58, 0.41, 0.69,
      0.83, 0.48, 0.36, 0.74, 0.91, 0.65, 0.44, 0.79, 0.86, 0.51, 0.38, 0.67,
      0.92, 0.71, 0.49, 0.63, 0.84, 0.56, 0.33, 0.77, 0.89, 0.61, 0.42, 0.68,
      0.85, 0.52, 0.39, 0.73, 0.9, 0.59, 0.46, 0.75, 0.82, 0.53, 0.37, 0.64,
    ],
    voiceCues: [
      {
        id: 'ms_cue_1',
        startTime: 0.4,
        endTime: 4.0,
        text: 'Camera orbit sweep with 3D Cube keyframe motion.',
        visualIntent: '3D Object Keyframe Focus',
        energy: 0.82,
      },
      {
        id: 'ms_cue_2',
        startTime: 4.2,
        endTime: 8.5,
        text: 'Array and Bevel modifier stack with Bezier acceleration.',
        visualIntent: 'Modifier Stack + Graph Ease',
        energy: 0.91,
      },
    ],
    layers: [
      {
        id: 'ms_layer_camera',
        name: 'Camera',
        type: 'camera-3d',
        visible: true,
        locked: false,
        trackColor: '#2E6BE6',
        startTime: 0,
        endTime: 10.6,
        zIndex: 60,
        baseTransform: { x: 50, y: 50, scale: 1, rotation: 0, opacity: 100, blur: 0 },
        spatial3D: { z: 0, rotateX: 0, rotateY: 0, fov: 950 },
        keyframes: {
          x: [
            { id: 'ms_cam_x1', time: 1.2, value: 48, easing: 'easeInOut' },
            { id: 'ms_cam_x2', time: 9.5, value: 52, easing: 'easeOut' },
          ],
        },
        style: {
          cardEffect: 'none',
          hoverEffect: 'none',
          transitionEffect: 'none',
          tailwindClasses: '',
          accentColor: '#2E6BE6',
          width: 120,
          height: 80,
        },
        content: { title: 'Camera' },
      },
      {
        id: 'ms_layer_text',
        name: 'Text',
        type: 'visual-card',
        visible: false,
        locked: false,
        trackColor: '#8B5CF6',
        startTime: 0,
        endTime: 7.2,
        zIndex: 50,
        baseTransform: { x: 24, y: 24, scale: 1, rotation: 0, opacity: 100, blur: 0 },
        spatial3D: { z: 0, rotateX: 0, rotateY: 0, fov: 950 },
        keyframes: {
          x: [
            { id: 'ms_txt_x1', time: 1.2, value: 20, easing: 'easeOut' },
            { id: 'ms_txt_x2', time: 3.7, value: 24, easing: 'easeInOut' },
          ],
          opacity: [
            { id: 'ms_txt_o1', time: 1.2, value: 100, easing: 'linear' },
            { id: 'ms_txt_o2', time: 6.5, value: 100, easing: 'linear' },
          ],
        },
        style: {
          cardEffect: 'glass-frost',
          hoverEffect: 'lift-glow',
          transitionEffect: 'spring-pop',
          tailwindClasses: 'rounded-xl p-4 border border-white/15',
          accentColor: '#8B5CF6',
          width: 240,
        },
        content: {
          title: 'Motion Headline',
          subtitle: 'Kinetic typography layer',
          iconName: 'layers',
        },
      },
      {
        id: 'ms_layer_image',
        name: 'Image',
        type: 'media-frame',
        visible: false,
        locked: false,
        trackColor: '#22A861',
        startTime: 0,
        endTime: 11,
        zIndex: 40,
        baseTransform: { x: 74, y: 30, scale: 1, rotation: 0, opacity: 100, blur: 0 },
        spatial3D: { z: 0, rotateX: 0, rotateY: 0, fov: 950 },
        keyframes: {
          scale: [
            { id: 'ms_img_s1', time: 1.2, value: 0.92, easing: 'easeOut' },
            { id: 'ms_img_s2', time: 4.1, value: 1.0, easing: 'easeInOut' },
            { id: 'ms_img_s3', time: 7.1, value: 1.03, easing: 'linear' },
            { id: 'ms_img_s4', time: 10.0, value: 1.0, easing: 'easeIn' },
          ],
        },
        style: {
          cardEffect: 'obsidian-edge',
          hoverEffect: 'none',
          transitionEffect: 'blur-resolve',
          tailwindClasses: 'rounded-xl overflow-hidden border border-white/10',
          accentColor: '#22A861',
          width: 320,
          height: 200,
        },
        content: {
          title: 'Scene Backdrop',
          imageUrl: '/src/assets/images/graphic_kinetic_core_emblem_1796694259361.jpg',
        },
      },
      {
        id: 'ms_layer_cube',
        name: 'Cube.001',
        type: 'mesh-3d',
        visible: true,
        locked: false,
        trackColor: '#D99326',
        startTime: 0,
        endTime: 9.2,
        zIndex: 30,
        baseTransform: { x: 50, y: 50, scale: 1, rotation: 0, opacity: 100, blur: 0 },
        spatial3D: { z: 0, rotateX: 0, rotateY: 0, fov: 950 },
        keyframes: {
          x: [
            { id: 'ms_cube_x1', time: 1.2, value: 40, easing: 'easeOut' },
            { id: 'ms_cube_x2', time: 4.8, value: 50, easing: 'custom', bezier: { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1.0 } },
            { id: 'ms_cube_x3', time: 8.1, value: 58, easing: 'easeInOut' },
          ],
          scale: [
            { id: 'ms_cube_s1', time: 1.2, value: 0.85, easing: 'easeOut' },
            { id: 'ms_cube_s2', time: 5.5, value: 1.0, easing: 'easeInOut' },
          ],
          rotation: [
            { id: 'ms_cube_r1', time: 1.2, value: -15, easing: 'easeOut' },
            { id: 'ms_cube_r2', time: 8.1, value: 25, easing: 'easeInOut' },
          ],
        },
        style: {
          cardEffect: 'none',
          hoverEffect: 'none',
          transitionEffect: 'none',
          tailwindClasses: '',
          accentColor: '#D99326',
          width: 420,
          height: 360,
          fillColor: '#CBD5E1',
        },
        modifiers: [
          { id: 'ms_mod_arr', type: 'array', enabled: false, count: 3, offsetX: 16, offsetY: 0, offsetZ: 0 },
          { id: 'ms_mod_bev', type: 'bevel', enabled: false, amount: 0.14, segments: 2 },
        ],
        content: { title: 'Cube.001', meshPrimitive: 'cube' },
      },
      {
        id: 'ms_layer_effects',
        name: 'Effects',
        type: 'shape-ring',
        visible: false,
        locked: false,
        trackColor: '#9353D3',
        startTime: 0,
        endTime: 11,
        zIndex: 20,
        baseTransform: { x: 50, y: 50, scale: 1, rotation: 0, opacity: 90, blur: 0 },
        spatial3D: { z: 0, rotateX: 0, rotateY: 0, fov: 950 },
        keyframes: {
          rotation: [
            { id: 'ms_fx_r1', time: 1.2, value: 0, easing: 'linear' },
            { id: 'ms_fx_r2', time: 5.6, value: 180, easing: 'easeInOut' },
            { id: 'ms_fx_r3', time: 10.0, value: 360, easing: 'linear' },
          ],
        },
        style: {
          cardEffect: 'none',
          hoverEffect: 'none',
          transitionEffect: 'none',
          tailwindClasses: '',
          accentColor: '#9353D3',
          fillColor: '#9353D3',
          glowColor: '#9353D3',
          glowIntensity: 70,
          glowSpread: 28,
          strokeWidth: 5,
          width: 200,
          height: 200,
        },
        mesh: createCircleMesh2D(12),
        content: { title: 'Glow FX Ring' },
      },
      {
        id: 'ms_layer_audio',
        name: 'Audio',
        type: 'icon-node',
        visible: false,
        locked: false,
        trackColor: '#1CA5A8',
        startTime: 0,
        endTime: 11,
        zIndex: 10,
        baseTransform: { x: 24, y: 78, scale: 1, rotation: 0, opacity: 100, blur: 0 },
        spatial3D: { z: 0, rotateX: 0, rotateY: 0, fov: 950 },
        keyframes: {
          opacity: [
            { id: 'ms_aud_o1', time: 1.2, value: 100, easing: 'linear' },
            { id: 'ms_aud_o2', time: 4.1, value: 100, easing: 'linear' },
            { id: 'ms_aud_o3', time: 7.1, value: 100, easing: 'linear' },
            { id: 'ms_aud_o4', time: 10.0, value: 100, easing: 'linear' },
          ],
        },
        style: {
          cardEffect: 'glass-frost',
          hoverEffect: 'none',
          transitionEffect: 'none',
          tailwindClasses: 'rounded-xl p-3 border border-white/10',
          accentColor: '#1CA5A8',
          width: 220,
        },
        content: { title: 'Audio Track', subtitle: '48kHz Stereo', iconName: 'waveform' },
      },
    ],
  },
];

export function createBlankLayer(type: MotionLayer['type'], index: number): MotionLayer {
  const colors = ['#F59E0B', '#38BDF8', '#10B981', '#A78BFA', '#F43F5E'];
  const trackColor = colors[index % colors.length];
  const id = `layer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;

  const base: MotionLayer = {
    id,
    name: `Visual ${type.replace('-', ' ')}`,
    type,
    visible: true,
    locked: false,
    parentId: null,
    trackColor,
    startTime: 0.5,
    endTime: 8.5,
    zIndex: index + 2,
    baseTransform: {
      x: 50,
      y: 50,
      scale: 1,
      rotation: 0,
      opacity: 100,
      blur: 0,
    },
    spatial3D: {
      z: 0,
      rotateX: 0,
      rotateY: 0,
      fov: 950,
    },
    keyframes: {
      scale: [
        { id: `${id}_s1`, time: 0.5, value: 0.85, easing: 'spring' },
        { id: `${id}_s2`, time: 1.3, value: 1.0, easing: 'easeOut' },
      ],
      opacity: [
        { id: `${id}_o1`, time: 0.5, value: 0, easing: 'easeOut' },
        { id: `${id}_o2`, time: 1.0, value: 100, easing: 'linear' },
      ],
    },
    style: {
      cardEffect: 'glass-frost',
      hoverEffect: 'lift-glow',
      transitionEffect: 'spring-pop',
      tailwindClasses: 'rounded-2xl p-4 border border-white/15',
      accentColor: trackColor,
      width: 260,
      fillColor: trackColor,
      glowColor: trackColor,
      glowIntensity: 0,
      glowSpread: 24,
      strokeColor: '#FFFFFF',
      strokeWidth: 2,
      cornerRadius: 16,
    },
    mesh: createDefaultMesh2D(),
    content: {
      title: 'Visual Module',
      subtitle: 'Interactive layer',
      iconName: 'layers',
      metricValue: 86,
      metricUnit: '%',
      chartBars: [42, 68, 91, 74, 88],
      flowNodes: [
        { label: 'Input', icon: 'waveform' },
        { label: 'Core', icon: 'cpu' },
        { label: 'Output', icon: 'globe' },
      ],
      htmlSnippet: `<div class="flex items-center gap-3 p-4 rounded-2xl bg-slate-900/80 border border-white/15 hover:border-amber-400/50 transition-all duration-300 hover:-translate-y-1 shadow-xl">\n  <div class="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 font-bold">K</div>\n  <div>\n    <div class="text-sm font-semibold text-white">Custom Tailwind Block</div>\n    <div class="text-xs text-slate-400">Hover-ready CSS card</div>\n  </div>\n</div>`,
    },
  };

  if (type === 'shape-circle') {
    base.name = 'Glow Circle';
    base.baseTransform.x = 34;
    base.baseTransform.y = 48;
    base.style.width = 160;
    base.style.height = 160;
    base.style.cardEffect = 'none';
    base.style.glowIntensity = 75;
    base.style.glowSpread = 34;
    base.style.fillColor = trackColor;
    base.style.glowColor = trackColor;
    base.mesh = createCircleMesh2D(12);
    base.content.title = 'Circle';
  } else if (type === 'shape-rect') {
    base.name = 'Shape Rect';
    base.baseTransform.x = 42;
    base.baseTransform.y = 54;
    base.style.width = 190;
    base.style.height = 140;
    base.style.cardEffect = 'none';
    base.style.glowIntensity = 45;
    base.style.glowSpread = 24;
    base.style.cornerRadius = 22;
    base.content.title = 'Rectangle';
  } else if (type === 'shape-star') {
    base.name = 'Star Burst';
    base.baseTransform.x = 58;
    base.baseTransform.y = 44;
    base.style.width = 170;
    base.style.height = 170;
    base.style.cardEffect = 'none';
    base.style.glowIntensity = 70;
    base.style.glowSpread = 30;
    base.mesh = createStarMesh2D(5);
    base.content.title = 'Star';
  } else if (type === 'shape-ring') {
    base.name = 'Neon Ring';
    base.baseTransform.x = 50;
    base.baseTransform.y = 50;
    base.style.width = 180;
    base.style.height = 180;
    base.style.cardEffect = 'none';
    base.style.glowIntensity = 80;
    base.style.glowSpread = 36;
    base.style.strokeWidth = 6;
    base.mesh = createCircleMesh2D(12);
    base.content.title = 'Ring';
  } else if (type === 'camera-3d') {
    base.name = '3D Camera';
    base.baseTransform.x = 50;
    base.baseTransform.y = 50;
    base.startTime = 0;
    base.endTime = 12;
    base.trackColor = '#38BDF8';
    base.zIndex = 30;
    base.keyframes = {};
    base.spatial3D = { z: 18, rotateX: -4, rotateY: 5, fov: 950 };
    base.style.width = 120;
    base.style.height = 80;
    base.style.cardEffect = 'none';
    base.content.title = '3D Camera';
  } else if (type === 'null-3d') {
    base.name = 'Null Object';
    base.baseTransform.x = 44;
    base.baseTransform.y = 56;
    base.startTime = 0;
    base.endTime = 12;
    base.trackColor = '#A78BFA';
    base.zIndex = 28;
    base.keyframes = {};
    base.style.width = 110;
    base.style.height = 110;
    base.style.cardEffect = 'none';
    base.content.title = 'Null';
  } else if (type === 'mesh-3d') {
    base.name = '3D Mesh';
    base.baseTransform.x = 68;
    base.baseTransform.y = 50;
    base.startTime = 0;
    base.endTime = 12;
    base.trackColor = '#F59E0B';
    base.zIndex = 6;
    base.keyframes = {};
    base.style.width = 280;
    base.style.height = 280;
    base.style.cardEffect = 'none';
    base.content.meshPrimitive = 'cube';
    base.content.title = '3D Cube';
  } else if (type === 'media-frame') {
    base.content.imageUrl = STUDIO_MEDIA_ASSETS[2].url;
    base.style.width = 360;
    base.style.height = 240;
  } else if (type === 'video-clip') {
    base.name = 'Video Clip';
    base.startTime = 0;
    base.keyframes = {
      opacity: [
        { id: `${id}_o1`, time: 0, value: 100, easing: 'linear' },
      ],
    };
    base.content.title = 'Video Clip';
    base.content.muted = true;
    base.content.videoTrimStart = 0;
    base.style.width = 480;
    base.style.height = 270;
    base.style.tailwindClasses = 'rounded-2xl overflow-hidden border border-white/15';
  }

  return base;
}
