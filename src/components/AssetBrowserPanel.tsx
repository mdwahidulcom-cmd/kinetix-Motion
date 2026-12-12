import React, { useEffect, useState } from 'react';
import {
  Box,
  Folder,
  Globe,
  Image as ImageIcon,
  Layers,
  Music,
  Search,
  Sparkles,
  Video,
} from 'lucide-react';
import type { LayerType, MotionLayer } from '../engine/types';
import { STUDIO_MEDIA_ASSETS } from '../engine/presets';

interface AssetBrowserPanelProps {
  onAddLayer: (type: LayerType, overrides?: Partial<MotionLayer>) => void;
  onOpenVideoCreator: () => void;
  onOpenAiModal: () => void;
}

type AssetTab = 'Assets' | 'Library' | 'Elements' | 'Sounds';
type FilterChip = 'All' | 'Images' | 'Icons' | 'Videos' | '3D' | 'More';

interface AssetTile {
  id: string;
  label: string;
  category: FilterChip;
  renderGlyph: () => React.ReactNode;
  onClick: () => void;
}

export const AssetBrowserPanel: React.FC<AssetBrowserPanelProps> = ({
  onAddLayer,
  onOpenVideoCreator,
  onOpenAiModal,
}) => {
  const [tab, setTab] = useState<AssetTab>('Assets');
  const [filter, setFilter] = useState<FilterChip>('All');
  const [query, setQuery] = useState('');
  const [apiIcons, setApiIcons] = useState<
    Array<{ id: string; label: string; svg: string }>
  >([]);

  useEffect(() => {
    const q = query.trim();
    if (!q && filter !== 'Icons') return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/icons/search?q=${encodeURIComponent(q)}`);
        if (res.ok && !cancelled) {
          const data = (await res.json()) as {
            icons?: Array<{ id: string; label: string; svg: string }>;
          };
          if (data.icons) setApiIcons(data.icons.slice(0, 12));
        }
      } catch {
        // Fallback to built-in tiles
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, filter]);

  const tiles: AssetTile[] = [
    {
      id: 'mountain-frame',
      label: 'Landscape Frame',
      category: 'Images',
      renderGlyph: () => (
        <svg viewBox="0 0 40 40" className="w-10 h-10 rounded-[6px]" fill="none">
          <rect width="40" height="40" rx="6" fill="#2A4D7A" />
          <path d="M0 32 L12 14 L22 28 L30 18 L40 32 V40 H0 Z" fill="#1E3A5F" />
          <path d="M0 34 L14 16 L24 30 L40 24 V40 H0 Z" fill="#67B7D1" fillOpacity="0.88" />
          <circle cx="29" cy="11" r="3" fill="#93C5FD" fillOpacity="0.6" />
        </svg>
      ),
      onClick: () =>
        onAddLayer('media-frame', {
          name: 'Image Backdrop',
          content: {
            title: 'Landscape Frame',
            imageUrl: STUDIO_MEDIA_ASSETS[0].url,
          },
        }),
    },
    {
      id: 'neon-ring',
      label: 'Neon Ring',
      category: 'Icons',
      renderGlyph: () => (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <circle
            cx="20"
            cy="20"
            r="13"
            stroke="url(#ringGrad)"
            strokeWidth="3.5"
          />
          <defs>
            <linearGradient id="ringGrad" x1="6" y1="6" x2="34" y2="34">
              <stop offset="0%" stopColor="#EC4899" />
              <stop offset="100%" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
        </svg>
      ),
      onClick: () => onAddLayer('shape-ring'),
    },
    {
      id: 'golden-star',
      label: 'Star Shape',
      category: 'Icons',
      renderGlyph: () => (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <polygon
            points="20,4 24.8,14 35.8,15.5 27.8,23.2 29.7,34.2 20,29 10.3,34.2 12.2,23.2 4.2,15.5 15.2,14"
            fill="#FBBF24"
          />
        </svg>
      ),
      onClick: () => onAddLayer('shape-star'),
    },
    {
      id: 'video-play',
      label: 'Video Clip',
      category: 'Videos',
      renderGlyph: () => (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <rect x="4" y="9" width="32" height="22" rx="6" fill="#E11D48" />
          <polygon points="17,15 26,20 17,25" fill="#FFFFFF" />
        </svg>
      ),
      onClick: onOpenVideoCreator,
    },
    {
      id: 'cube-3d',
      label: '3D Cube',
      category: '3D',
      renderGlyph: () => (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <polygon
            points="20,6 32,13 32,27 20,34 8,27 8,13"
            fill="#1E293B"
            stroke="#94A3B8"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <polyline
            points="8,13 20,20 32,13"
            stroke="#CBD5E1"
            strokeWidth="1.6"
          />
          <line x1="20" y1="20" x2="20" y2="34" stroke="#CBD5E1" strokeWidth="1.6" />
        </svg>
      ),
      onClick: () =>
        onAddLayer('mesh-3d', {
          name: 'Cube.002',
          content: { title: 'Cube.002', meshPrimitive: 'cube' },
        }),
    },
    {
      id: 'globe-3d',
      label: 'Wire Sphere',
      category: '3D',
      renderGlyph: () => (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <circle cx="20" cy="20" r="13" stroke="#94A3B8" strokeWidth="1.6" />
          <ellipse cx="20" cy="20" rx="6.5" ry="13" stroke="#94A3B8" strokeWidth="1.4" />
          <line x1="7" y1="20" x2="33" y2="20" stroke="#94A3B8" strokeWidth="1.4" />
          <path d="M9 14 H31 M9 26 H31" stroke="#94A3B8" strokeWidth="1.1" strokeOpacity="0.7" />
        </svg>
      ),
      onClick: () =>
        onAddLayer('mesh-3d', {
          name: 'Prism.001',
          content: { title: 'Prism.001', meshPrimitive: 'prism' },
        }),
    },
    {
      id: 'green-tree',
      label: 'Tree Element',
      category: 'Images',
      renderGlyph: () => (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <rect x="18" y="24" width="4" height="10" rx="1" fill="#785233" />
          <circle cx="20" cy="17" r="9.5" fill="#22C55E" />
          <circle cx="16.5" cy="14" r="3" fill="#4ADE80" fillOpacity="0.5" />
        </svg>
      ),
      onClick: () =>
        onAddLayer('visual-card', {
          name: 'Nature Badge',
          content: { title: 'Botanical Card', subtitle: 'Vector Graphic' },
        }),
    },
    {
      id: 'purple-curve',
      label: 'Curve Ribbon',
      category: 'More',
      renderGlyph: () => (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <path
            d="M20 20 C14 10, 5 14, 9 23 C12 29, 19 25, 20 20 C21 25, 28 29, 31 23 C35 14, 26 10, 20 20 Z"
            fill="#A855F7"
          />
          <line x1="20" y1="14" x2="20" y2="28" stroke="#E9D5FF" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      ),
      onClick: () => onAddLayer('flow-diagram'),
    },
    {
      id: 'sparkle-fx',
      label: 'Sparkle FX',
      category: 'More',
      renderGlyph: () => (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <path
            d="M20 5 L23.2 16.8 L35 20 L23.2 23.2 L20 35 L16.8 23.2 L5 20 L16.8 16.8 Z"
            fill="#F472B6"
          />
        </svg>
      ),
      onClick: () =>
        onAddLayer('shape-circle', {
          name: 'Sparkle Glow',
          style: {
            cardEffect: 'none',
            hoverEffect: 'lift-glow',
            transitionEffect: 'spring-pop',
            tailwindClasses: '',
            accentColor: '#F472B6',
            fillColor: '#F472B6',
            glowColor: '#F472B6',
            glowIntensity: 85,
            glowSpread: 36,
            width: 150,
            height: 150,
          },
        }),
    },
    {
      id: 'film-slate',
      label: 'Clapperboard',
      category: 'Videos',
      renderGlyph: () => (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <rect x="6" y="15" width="28" height="17" rx="3" fill="#1D4ED8" />
          <path d="M6 15 L34 15 L32 9 L8 9 Z" fill="#93C5FD" />
          <path d="M11 9 L15 15 M19 9 L23 15 M27 9 L31 15" stroke="#1E3A8A" strokeWidth="2.5" />
        </svg>
      ),
      onClick: onOpenVideoCreator,
    },
    {
      id: 'music-note',
      label: 'Sound & Voice',
      category: 'More',
      renderGlyph: () => (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <path
            d="M15 27 V11 L30 8 V24"
            stroke="#38BDF8"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="28" r="3.8" fill="#2563EB" stroke="#60A5FA" strokeWidth="1.5" />
          <circle cx="27" cy="25" r="3.8" fill="#2563EB" stroke="#60A5FA" strokeWidth="1.5" />
        </svg>
      ),
      onClick: onOpenAiModal,
    },
    {
      id: 'html-folder',
      label: 'HTML Module',
      category: 'More',
      renderGlyph: () => (
        <svg viewBox="0 0 40 40" className="w-10 h-10" fill="none">
          <path
            d="M7 12 C7 10.3 8.3 9 10 9 H16 L19 12 H30 C31.7 12 33 13.3 33 15 V28 C33 29.7 31.7 31 30 31 H10 C8.3 31 7 29.7 7 28 V12 Z"
            fill="#1D4ED8"
            fillOpacity="0.35"
            stroke="#60A5FA"
            strokeWidth="1.8"
          />
        </svg>
      ),
      onClick: () => onAddLayer('html-custom'),
    },
  ];

  const filteredTiles = tiles.filter((t) => {
    const matchesCat = filter === 'All' || t.category === filter;
    const matchesQ =
      !query.trim() ||
      t.label.toLowerCase().includes(query.trim().toLowerCase());
    return matchesCat && matchesQ;
  });

  const statsRows: Array<{
    label: string;
    count: string;
    filterKey: FilterChip;
    icon: React.ReactNode;
  }> = [
    {
      label: 'My Assets',
      count: '12',
      filterKey: 'All',
      icon: <Folder className="w-3.5 h-3.5 text-slate-400" />,
    },
    {
      label: 'Saved Elements',
      count: '8',
      filterKey: 'More',
      icon: <Layers className="w-3.5 h-3.5 text-slate-400" />,
    },
    {
      label: 'Online Assets',
      count: '8M+',
      filterKey: 'All',
      icon: <Globe className="w-3.5 h-3.5 text-slate-400" />,
    },
    {
      label: '3D Models',
      count: '5K+',
      filterKey: '3D',
      icon: <Box className="w-3.5 h-3.5 text-slate-400" />,
    },
    {
      label: 'Images & Icons',
      count: '200K+',
      filterKey: 'Icons',
      icon: <Sparkles className="w-3.5 h-3.5 text-slate-400" />,
    },
    {
      label: 'Stock Photos',
      count: '1M+',
      filterKey: 'Images',
      icon: <ImageIcon className="w-3.5 h-3.5 text-slate-400" />,
    },
    {
      label: 'Videos',
      count: '2M+',
      filterKey: 'Videos',
      icon: <Video className="w-3.5 h-3.5 text-slate-400" />,
    },
    {
      label: 'Sounds & Music',
      count: '800K+',
      filterKey: 'More',
      icon: <Music className="w-3.5 h-3.5 text-slate-400" />,
    },
  ];

  return (
    <aside
      aria-label="Assets Browser Panel"
      className="hidden lg:flex w-[256px] shrink-0 bg-[#141B29] border border-[#243047] rounded-[8px] flex-col overflow-hidden"
    >
      {/* Top Tabs */}
      <div className="h-[32px] shrink-0 px-3 border-b border-[#243047] flex items-center justify-between text-[11px]">
        {(['Assets', 'Library', 'Elements', 'Sounds'] as AssetTab[]).map(
          (t) => {
            const active = tab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTab(t);
                  if (t === 'Sounds') setFilter('More');
                  else if (t === 'Elements') setFilter('3D');
                  else setFilter('All');
                }}
                className={`h-full px-1 font-medium border-b-2 transition-colors ${
                  active
                    ? 'border-[#2D7FF9] text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {t}
              </button>
            );
          }
        )}
      </div>

      {/* Search & Filter Bar */}
      <div className="px-2.5 py-2 space-y-1.5 shrink-0 border-b border-[#1E293D]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search assets..."
            aria-label="Search assets"
            className="w-full pl-8 pr-2.5 py-1 text-[11px] rounded-[6px] bg-[#0B0F17] border border-[#243047] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#2D7FF9]"
          />
        </div>

        <div className="flex items-center justify-between gap-0.5 text-[10px]">
          {(['All', 'Images', 'Icons', 'Videos', '3D', 'More'] as FilterChip[]).map(
            (chip) => {
              const active = filter === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setFilter(chip)}
                  className={`px-1.5 py-0.5 rounded-[5px] transition-colors ${
                    active
                      ? 'bg-[#2563EB] text-white font-semibold'
                      : 'text-slate-400 hover:text-white hover:bg-[#1C263B]'
                  }`}
                >
                  {chip}
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* 3x4 Graphic Grid */}
      <div className="p-2 flex-1 min-h-0 overflow-y-auto">
        {filter === 'Icons' && apiIcons.length > 0 ? (
          <div className="grid grid-cols-3 gap-1.5">
            {apiIcons.map((icon) => (
              <button
                key={icon.id}
                type="button"
                title={icon.label}
                onClick={() =>
                  onAddLayer('icon-node', {
                    name: icon.label,
                    content: {
                      title: icon.label,
                      subtitle: 'Online Icon',
                      iconName: icon.id,
                      iconSvg: icon.svg,
                    },
                  })
                }
                className="h-[46px] rounded-[7px] bg-[#101622] hover:bg-[#192338] border border-[#243047] hover:border-[#2D7FF9] flex items-center justify-center text-sky-300 transition-colors"
              >
                <span
                  className="w-6 h-6 block [&>svg]:w-full [&>svg]:h-full"
                  dangerouslySetInnerHTML={{ __html: icon.svg }}
                />
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {filteredTiles.map((tile) => (
              <button
                key={tile.id}
                type="button"
                title={`Add ${tile.label}`}
                aria-label={`Add ${tile.label}`}
                data-testid={`asset-tile-${tile.id}`}
                onClick={tile.onClick}
                className="h-[46px] rounded-[7px] bg-[#101622] hover:bg-[#1A2438] border border-[#243047] hover:border-[#2D7FF9] flex items-center justify-center transition-all hover:scale-[1.03] cursor-pointer [&>svg]:w-8 [&>svg]:h-8"
              >
                {tile.renderGlyph()}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bottom 8-row Asset Stats Breakdown */}
      <div className="px-2.5 py-1.5 shrink-0 border-t border-[#243047] bg-[#111724] space-y-[1px] text-[10.5px]">
        {statsRows.map((row) => (
          <button
            key={row.label}
            type="button"
            onClick={() => setFilter(row.filterKey)}
            className="w-full flex items-center justify-between py-[1px] px-1 rounded hover:bg-[#1B2436] transition-colors text-left"
          >
            <span className="flex items-center gap-2 text-slate-300 truncate">
              {row.icon}
              <span className="truncate">{row.label}</span>
            </span>
            <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
              {row.count}
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
};
