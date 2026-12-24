import { useEffect, useState } from 'react';
import { Check, Palette, RotateCcw, Shirt, Sparkles, X } from 'lucide-react';
import { DEFAULT_CUSTOM_KIT } from '../game/fc27Store';
import type { CustomKit, KitPattern } from '../game/types';

interface CustomKitModalProps {
  kit: CustomKit;
  teamName: string;
  onSave: (kit: CustomKit) => void;
  onClose: () => void;
}

const PATTERNS: Array<{ id: KitPattern; label: string }> = [
  { id: 'solid', label: 'Solid' },
  { id: 'stripes', label: 'Stripes' },
  { id: 'pinstripes', label: 'Pinstripes' },
  { id: 'sash', label: 'Sash' },
  { id: 'halves', label: 'Halves' },
  { id: 'hoops', label: 'Hoops' },
  { id: 'gradient', label: 'Gradient' },
  { id: 'chevron', label: 'Chevron' },
  { id: 'checkers', label: 'Checkers' },
];

const PRESETS: Array<{ name: string; kit: Partial<CustomKit> }> = [
  {
    name: 'Royal Gold',
    kit: { primaryColor: '#0f172a', secondaryColor: '#f59e0b', accentColor: '#fbbf24', shortsColor: '#090d12', socksColor: '#f59e0b', gkColor: '#10b981', pattern: 'sash', numberColor: '#fef3c7' },
  },
  {
    name: 'Crimson Fury',
    kit: { primaryColor: '#991b1b', secondaryColor: '#18181b', accentColor: '#facc15', shortsColor: '#18181b', socksColor: '#991b1b', gkColor: '#0ea5e9', pattern: 'gradient', numberColor: '#ffffff' },
  },
  {
    name: 'Cyber Ice',
    kit: { primaryColor: '#0c4a6e', secondaryColor: '#38bdf8', accentColor: '#e0f2fe', shortsColor: '#082f49', socksColor: '#38bdf8', gkColor: '#a855f7', pattern: 'chevron', numberColor: '#f8fafc' },
  },
  {
    name: 'Emerald City',
    kit: { primaryColor: '#065f46', secondaryColor: '#10b981', accentColor: '#fef08a', shortsColor: '#022c22', socksColor: '#10b981', gkColor: '#f97316', pattern: 'stripes', numberColor: '#ffffff' },
  },
  {
    name: 'Classic White',
    kit: { primaryColor: '#f8fafc', secondaryColor: '#cbd5e1', accentColor: '#d97706', shortsColor: '#f1f5f9', socksColor: '#f8fafc', gkColor: '#16a34a', pattern: 'pinstripes', numberColor: '#0f172a' },
  },
  {
    name: 'Retro Samba',
    kit: { primaryColor: '#facc15', secondaryColor: '#16a34a', accentColor: '#1d4ed8', shortsColor: '#1d4ed8', socksColor: '#f8fafc', gkColor: '#18181b', pattern: 'hoops', numberColor: '#14532d' },
  },
  {
    name: 'Midnight Neon',
    kit: { primaryColor: '#111827', secondaryColor: '#ec4899', accentColor: '#22d3ee', shortsColor: '#030712', socksColor: '#22d3ee', gkColor: '#eab308', pattern: 'halves', numberColor: '#f0fdf4' },
  },
  {
    name: 'Croat Check',
    kit: { primaryColor: '#dc2626', secondaryColor: '#f8fafc', accentColor: '#1e3a8a', shortsColor: '#f8fafc', socksColor: '#1e3a8a', gkColor: '#111827', pattern: 'checkers', numberColor: '#1e3a8a' },
  },
  {
    name: 'Santa Crimson',
    kit: { primaryColor: '#b91c1c', secondaryColor: '#f8fafc', accentColor: '#facc15', shortsColor: '#f8fafc', socksColor: '#b91c1c', gkColor: '#15803d', pattern: 'hoops', numberColor: '#fef08a', sponsorText: 'XMAS 26' },
  },
  {
    name: 'Frost Aurora',
    kit: { primaryColor: '#0e7490', secondaryColor: '#e0f2fe', accentColor: '#34d399', shortsColor: '#083344', socksColor: '#e0f2fe', gkColor: '#b91c1c', pattern: 'gradient', numberColor: '#ffffff', sponsorText: 'NORTH POLE' },
  },
];

function JerseySvgPreview({ kit, isGk = false, showBack = false }: { kit: CustomKit; isGk?: boolean; showBack?: boolean }) {
  const primary = isGk ? kit.gkColor : kit.primaryColor;
  const secondary = isGk ? '#111827' : kit.secondaryColor;
  const accent = isGk ? '#f8fafc' : kit.accentColor;
  const shorts = isGk ? '#11161d' : kit.shortsColor;
  const socks = isGk ? kit.gkColor : kit.socksColor;
  const numColor = isGk ? '#f8fafc' : kit.numberColor;
  const idSuffix = `${isGk ? 'gk' : 'out'}-${showBack ? 'b' : 'f'}`;

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 180 230" className="h-44 sm:h-48 w-auto drop-shadow-2xl">
        <defs>
          <clipPath id={`shirt-clip-${idSuffix}`}>
            <path d="M55 24 L20 46 L10 88 L36 96 L46 72 L46 142 L134 142 L134 72 L144 96 L170 88 L160 46 L125 24 L106 16 Q90 28 74 16 Z" />
          </clipPath>
          <linearGradient id={`grad-${idSuffix}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={primary} />
            <stop offset="100%" stopColor={secondary} />
          </linearGradient>
        </defs>

        {/* Jersey base */}
        <g clipPath={`url(#shirt-clip-${idSuffix})`}>
          <rect x="0" y="0" width="180" height="160" fill={kit.pattern === 'gradient' && !isGk ? `url(#grad-${idSuffix})` : primary} />
          {!isGk && kit.pattern === 'stripes' && (
            <>
              <rect x="44" y="0" width="16" height="160" fill={secondary} />
              <rect x="82" y="0" width="16" height="160" fill={secondary} />
              <rect x="120" y="0" width="16" height="160" fill={secondary} />
            </>
          )}
          {!isGk && kit.pattern === 'pinstripes' &&
            [48, 60, 72, 84, 96, 108, 120, 132].map((x) => (
              <rect key={x} x={x} y="0" width="2.2" height="160" fill={secondary} />
            ))}
          {!isGk && kit.pattern === 'sash' && (
            <polygon points="35,12 68,12 152,148 118,148" fill={secondary} />
          )}
          {!isGk && kit.pattern === 'halves' && (
            <rect x="90" y="0" width="90" height="160" fill={secondary} />
          )}
          {!isGk && kit.pattern === 'hoops' &&
            [36, 70, 104].map((y) => (
              <rect key={y} x="0" y={y} width="180" height="16" fill={secondary} />
            ))}
          {!isGk && kit.pattern === 'chevron' && (
            <>
              <polygon points="10,48 90,82 170,48 170,74 90,108 10,74" fill={secondary} />
              <polygon points="10,42 90,76 170,42 170,48 90,82 10,48" fill={accent} />
            </>
          )}
          {!isGk && kit.pattern === 'checkers' &&
            [0, 1, 2, 3, 4, 5, 6].map((r) =>
              [0, 1, 2, 3, 4, 5, 6, 7].map((c) =>
                (r + c) % 2 === 0 ? (
                  <rect key={`${r}-${c}`} x={c * 24} y={r * 24} width="24" height="24" fill={secondary} />
                ) : null,
              ),
            )}
          {isGk && (
            <g opacity="0.2">
              {[34, 60, 86, 112].map((y) => (
                <polygon key={y} points={`10,${y} 90,${y + 12} 170,${y} 170,${y + 6} 90,${y + 18} 10,${y + 6}`} fill="#fff" />
              ))}
            </g>
          )}
          {/* Sleeve & bottom trim */}
          <rect x="44" y="135" width="92" height="8" fill={accent} />
          <path d="M12 80 L40 89 L38 96 L10 88 Z" fill={accent} />
          <path d="M168 80 L140 89 L142 96 L170 88 Z" fill={accent} />
        </g>

        {/* Outline & collar */}
        <path
          d="M55 24 L20 46 L10 88 L36 96 L46 72 L46 142 L134 142 L134 72 L144 96 L170 88 L160 46 L125 24 L106 16 Q90 28 74 16 Z"
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.5"
        />
        {kit.collarStyle === 'vneck' && !isGk ? (
          <polygon points="72,18 90,46 108,18" fill={accent} stroke="rgba(0,0,0,0.3)" strokeWidth="1" />
        ) : (
          <path d="M72 18 Q90 32 108 18" fill="none" stroke={accent} strokeWidth="6" strokeLinecap="round" />
        )}

        {/* Crest + sponsor OR back number */}
        {!showBack ? (
          <>
            {!isGk && (
              <g transform="translate(105, 48)">
                <circle cx="0" cy="0" r="9" fill={accent} stroke="rgba(0,0,0,0.45)" strokeWidth="1.5" />
                <text x="0" y="3" textAnchor="middle" fontSize="7" fontWeight="900" fill="#0f172a">★</text>
              </g>
            )}
            <text
              x="90"
              y="96"
              textAnchor="middle"
              fontFamily="Barlow Condensed, sans-serif"
              fontSize="26"
              fontWeight="900"
              fill={numColor}
              stroke="rgba(0,0,0,0.55)"
              strokeWidth="1"
            >
              {isGk ? '1' : '10'}
            </text>
            {!isGk && kit.sponsorText.trim() && (
              <text
                x="90"
                y="120"
                textAnchor="middle"
                fontFamily="Barlow Condensed, sans-serif"
                fontSize="13"
                fontWeight="800"
                letterSpacing="1.2"
                fill={numColor}
                stroke="rgba(0,0,0,0.5)"
                strokeWidth="0.6"
              >
                {kit.sponsorText.trim().slice(0, 12).toUpperCase()}
              </text>
            )}
          </>
        ) : (
          <>
            <text
              x="90"
              y="54"
              textAnchor="middle"
              fontFamily="Barlow Condensed, sans-serif"
              fontSize="11"
              fontWeight="800"
              letterSpacing="1.4"
              fill={numColor}
              stroke="rgba(0,0,0,0.45)"
              strokeWidth="0.5"
            >
              {isGk ? 'KEEPER' : 'CAPTAIN'}
            </text>
            <text
              x="90"
              y="108"
              textAnchor="middle"
              fontFamily="Barlow Condensed, sans-serif"
              fontSize="52"
              fontWeight="900"
              fill={numColor}
              stroke="rgba(0,0,0,0.55)"
              strokeWidth="1.4"
            >
              {isGk ? '1' : '10'}
            </text>
          </>
        )}

        {/* Shorts */}
        <path d="M50 148 L130 148 L134 190 L96 190 L90 172 L84 190 L46 190 Z" fill={shorts} stroke="rgba(255,255,255,0.18)" strokeWidth="1.2" />
        <rect x="46" y="185" width="38" height="4" fill={accent} />
        <rect x="96" y="185" width="38" height="4" fill={accent} />

        {/* Socks */}
        <rect x="57" y="196" width="16" height="28" rx="3" fill={socks} stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
        <rect x="57" y="200" width="16" height="4" fill={accent} />
        <rect x="107" y="196" width="16" height="28" rx="3" fill={socks} stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
        <rect x="107" y="200" width="16" height="4" fill={accent} />
      </svg>
    </div>
  );
}

export function CustomKitModal({ kit, teamName, onSave, onClose }: CustomKitModalProps) {
  const [draft, setDraft] = useState<CustomKit>({ ...DEFAULT_CUSTOM_KIT, ...kit });
  const [viewMode, setViewMode] = useState<'front' | 'back' | 'gk'>('front');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const setField = <K extends keyof CustomKit>(key: K, value: CustomKit[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = () => {
    onSave({ ...draft, enabled: true, sponsorText: draft.sponsorText.trim().slice(0, 12) });
    onClose();
  };

  const colorFields: Array<{ key: keyof CustomKit; label: string }> = [
    { key: 'primaryColor', label: 'Primary' },
    { key: 'secondaryColor', label: 'Pattern' },
    { key: 'accentColor', label: 'Trim / Collar' },
    { key: 'shortsColor', label: 'Shorts' },
    { key: 'socksColor', label: 'Socks' },
    { key: 'numberColor', label: 'Number / Text' },
    { key: 'gkColor', label: 'GK Shirt' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/84 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Custom Jersey Maker"
        className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-md border border-emerald-400/50 bg-[#0b1311] shadow-2xl"
      >
        {/* Pinned Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0b1311] px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Shirt className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white leading-none">
                Custom Jersey Maker
              </h2>
              <p className="text-[10px] font-mono text-emerald-300 mt-0.5">
                {teamName} · Live 3D Match Kit Designer
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-sm border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/12 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Live Preview Column */}
            <div className="md:col-span-5 flex flex-col items-center justify-between rounded-sm border border-white/10 bg-gradient-to-b from-[#11221c] to-[#0a1014] p-4">
              <div className="flex items-center gap-1 rounded-sm border border-white/10 bg-black/30 p-0.5">
                {(['front', 'back', 'gk'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`rounded-[2px] px-3 py-1 text-[11px] font-semibold transition-colors ${
                      viewMode === mode
                        ? 'bg-emerald-500 text-[#04120c]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {mode === 'front' ? 'Front' : mode === 'back' ? 'Back' : 'GK Kit'}
                  </button>
                ))}
              </div>

              <div className="my-3">
                <JerseySvgPreview
                  kit={draft}
                  isGk={viewMode === 'gk'}
                  showBack={viewMode === 'back'}
                />
              </div>

              <div className="w-full space-y-2 border-t border-white/10 pt-3">
                <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
                  <span>Use custom kit in matches</span>
                  <input
                    type="checkbox"
                    checked={draft.enabled}
                    onChange={(e) => setField('enabled', e.target.checked)}
                    className="h-4 w-4 accent-emerald-400"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 text-xs text-slate-300 cursor-pointer">
                  <span>Apply to all clubs I play as</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.applyToAllModes)}
                    onChange={(e) => setField('applyToAllModes', e.target.checked)}
                    className="h-4 w-4 accent-emerald-400"
                  />
                </label>
              </div>
            </div>

            {/* Editor Column */}
            <div className="md:col-span-7 space-y-4">
              {/* Presets */}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 mb-2">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Quick Pro Presets</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, ...p.kit, enabled: true }))}
                      className="flex items-center gap-2 rounded-sm border border-white/12 bg-[#10181d] px-2 py-1.5 text-left hover:border-emerald-400/60 transition-colors"
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-sm border border-white/25"
                        style={{ background: `linear-gradient(135deg, ${p.kit.primaryColor} 50%, ${p.kit.secondaryColor} 50%)` }}
                      />
                      <span className="text-[11px] font-medium text-slate-200 truncate">{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Patterns */}
              <div>
                <div className="text-xs font-semibold text-slate-300 mb-2">Kit Pattern (9 Designs)</div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {PATTERNS.map((pat) => {
                    const active = draft.pattern === pat.id;
                    return (
                      <button
                        key={pat.id}
                        type="button"
                        onClick={() => setField('pattern', pat.id)}
                        className={`rounded-sm border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                          active
                            ? 'border-emerald-400 bg-emerald-500/18 text-white'
                            : 'border-white/12 bg-[#10181d] text-slate-300 hover:border-white/30'
                        }`}
                      >
                        {pat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Colors */}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-2">
                  <Palette className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Kit Colors</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {colorFields.map(({ key, label }) => (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-2 rounded-sm border border-white/12 bg-[#10181d] px-2.5 py-2 cursor-pointer"
                    >
                      <span className="text-[11px] text-slate-200 truncate">{label}</span>
                      <input
                        type="color"
                        value={String(draft[key] ?? '#ffffff')}
                        onChange={(e) => setField(key, e.target.value as CustomKit[typeof key])}
                        className="h-6 w-8 cursor-pointer rounded-sm border-0 bg-transparent p-0"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Collar + Chest Sponsor */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-1.5">Collar Style</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['trim', 'crew', 'vneck'] as const).map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => setField('collarStyle', style)}
                        className={`rounded-sm border px-2 py-1.5 text-[11px] font-semibold uppercase ${
                          draft.collarStyle === style
                            ? 'border-emerald-400 bg-emerald-500/18 text-white'
                            : 'border-white/12 bg-[#10181d] text-slate-300'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-300 mb-1.5">Chest Sponsor Text</div>
                  <input
                    type="text"
                    maxLength={12}
                    value={draft.sponsorText}
                    onChange={(e) => setField('sponsorText', e.target.value.toUpperCase())}
                    placeholder="VFX 27"
                    className="w-full rounded-sm border border-white/15 bg-[#10181d] px-3 py-1.5 font-mono text-xs font-bold tracking-widest text-white uppercase focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Pinned Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-[#0b1311] px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setDraft({ ...DEFAULT_CUSTOM_KIT, enabled: true })}
            className="flex items-center gap-1.5 rounded-sm border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/12 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-sm border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/12 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 rounded-sm bg-emerald-500 px-5 py-2 text-xs font-bold text-[#04120c] hover:bg-emerald-400 transition-colors"
            >
              <Check className="h-4 w-4" />
              <span>Save &amp; Equip Kit</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
