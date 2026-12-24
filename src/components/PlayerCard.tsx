import type { CardTier, UTCard } from '../game/worldData';

interface PlayerCardProps {
  card: UTCard;
  ovr: number;
  positionLabel: string;
  rank: number;
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
  showSlotChip?: boolean;
  onClick?: () => void;
}

const TIER_VISUAL: Record<
  CardTier,
  {
    frame: string;
    inner: string;
    glow: string;
    ovrColor: string;
    badgeBg: string;
    rankBorder: string;
    accentHex: string;
    label: string;
  }
> = {
  icon: {
    frame: 'from-[#f8e7b9] via-[#b89242] to-[#3c7f67]',
    inner: 'from-[#2f3b31] via-[#1c2119] to-[#0e110d]',
    glow: 'shadow-[0_0_16px_rgba(251,191,36,0.45)]',
    ovrColor: 'text-[#fef3c7]',
    badgeBg: 'bg-[#f59e0b] text-[#1a1102]',
    rankBorder: 'border-amber-200 bg-gradient-to-b from-amber-500 to-amber-800 text-white',
    accentHex: '#fbbf24',
    label: 'ICON',
  },
  totw: {
    frame: 'from-[#f43f5e] via-[#a855f7] to-[#22d3ee]',
    inner: 'from-[#2b1035] via-[#141730] to-[#090d1a]',
    glow: 'shadow-[0_0_15px_rgba(168,85,247,0.45)]',
    ovrColor: 'text-white',
    badgeBg: 'bg-fuchsia-400 text-[#12041d]',
    rankBorder: 'border-fuchsia-200 bg-gradient-to-b from-fuchsia-500 to-indigo-800 text-white',
    accentHex: '#c084fc',
    label: 'STAR',
  },
  'isl-legend': {
    frame: 'from-[#34d399] via-[#06b6d4] to-[#1d4ed8]',
    inner: 'from-[#092f34] via-[#0b1f29] to-[#07111a]',
    glow: 'shadow-[0_0_13px_rgba(6,182,212,0.4)]',
    ovrColor: 'text-[#cffafe]',
    badgeBg: 'bg-cyan-400 text-[#031418]',
    rankBorder: 'border-cyan-200 bg-gradient-to-b from-cyan-500 to-blue-900 text-white',
    accentHex: '#22d3ee',
    label: 'ISL',
  },
  gold: {
    frame: 'from-[#fde047] via-[#10b981] to-[#ca8a04]',
    inner: 'from-[#163628] via-[#111e18] to-[#0a100d]',
    glow: 'shadow-[0_0_12px_rgba(16,185,129,0.38)]',
    ovrColor: 'text-[#fef08a]',
    badgeBg: 'bg-emerald-400 text-[#03180f]',
    rankBorder: 'border-emerald-200 bg-gradient-to-b from-emerald-500 to-emerald-900 text-white',
    accentHex: '#34d399',
    label: 'GOLD',
  },
  silver: {
    frame: 'from-[#e2e8f0] via-[#38bdf8] to-[#64748b]',
    inner: 'from-[#1e293b] via-[#141c27] to-[#0a0f16]',
    glow: 'shadow-[0_0_10px_rgba(56,189,248,0.28)]',
    ovrColor: 'text-slate-100',
    badgeBg: 'bg-sky-300 text-[#08131d]',
    rankBorder: 'border-slate-200 bg-gradient-to-b from-slate-400 to-slate-700 text-white',
    accentHex: '#7dd3fc',
    label: 'SLV',
  },
  bronze: {
    frame: 'from-[#fb923c] via-[#a16207] to-[#78350f]',
    inner: 'from-[#2c1a0e] via-[#1b120c] to-[#0f0a07]',
    glow: '',
    ovrColor: 'text-orange-100',
    badgeBg: 'bg-orange-400 text-[#190c03]',
    rankBorder: 'border-orange-200 bg-gradient-to-b from-orange-500 to-amber-900 text-white',
    accentHex: '#fb923c',
    label: 'BRZ',
  },
};

function getKitColors(clubLabel: string, nation: string): { primary: string; secondary: string; code: string } {
  const c = clubLabel.toLowerCase();
  if (c.includes('real madrid')) return { primary: '#f8fafc', secondary: '#d4af37', code: 'RMA' };
  if (c.includes('barcelona')) return { primary: '#004d98', secondary: '#a50044', code: 'BAR' };
  if (c.includes('liverpool')) return { primary: '#c8102e', secondary: '#f6eb61', code: 'LIV' };
  if (c.includes('man city')) return { primary: '#6cabdd', secondary: '#ffffff', code: 'MCI' };
  if (c.includes('chelsea')) return { primary: '#034694', secondary: '#ffffff', code: 'CHE' };
  if (c.includes('arsenal')) return { primary: '#ef0107', secondary: '#ffffff', code: 'ARS' };
  if (c.includes('man united')) return { primary: '#da291c', secondary: '#111827', code: 'MUN' };
  if (c.includes('tottenham') || c.includes('spurs')) return { primary: '#f8fafc', secondary: '#132257', code: 'TOT' };
  if (c.includes('atl')) return { primary: '#cb3524', secondary: '#ffffff', code: 'ATM' };
  if (c.includes('bayern')) return { primary: '#dc052d', secondary: '#ffffff', code: 'FCB' };
  if (c.includes('dortmund')) return { primary: '#fde100', secondary: '#111827', code: 'BVB' };
  if (c.includes('psg') || c.includes('paris')) return { primary: '#004170', secondary: '#da291c', code: 'PSG' };
  if (c.includes('inter miami')) return { primary: '#f7b5cd', secondary: '#111827', code: 'MIA' };
  if (c.includes('al-nassr') || c.includes('nassr')) return { primary: '#facc15', secondary: '#1d4ed8', code: 'ALN' };
  if (c.includes('al-hilal') || c.includes('hilal')) return { primary: '#1d4ed8', secondary: '#ffffff', code: 'ALH' };
  if (c.includes('al-ittihad') || c.includes('ittihad')) return { primary: '#facc15', secondary: '#111827', code: 'ITT' };
  if (c.includes('inter')) return { primary: '#0068a8', secondary: '#111827', code: 'INT' };
  if (c.includes('milan')) return { primary: '#fb090b', secondary: '#111827', code: 'ACM' };
  if (c.includes('juventus')) return { primary: '#f8fafc', secondary: '#111827', code: 'JUV' };
  if (c.includes('napoli')) return { primary: '#0072ce', secondary: '#ffffff', code: 'NAP' };
  if (c.includes('santos')) return { primary: '#f8fafc', secondary: '#111827', code: 'SAN' };
  if (c.includes('mumbai')) return { primary: '#00a3e0', secondary: '#004e98', code: 'MCF' };
  if (c.includes('mohun bagan')) return { primary: '#7a1628', secondary: '#0b5d3b', code: 'MBG' };
  if (c.includes('fc goa')) return { primary: '#f97316', secondary: '#004e98', code: 'FCG' };
  if (c.includes('bengaluru')) return { primary: '#1d4ed8', secondary: '#dc2626', code: 'BFC' };
  if (c.includes('icon')) return { primary: '#e9d8a6', secondary: '#b89242', code: 'ICN' };
  if (nation === 'Argentina') return { primary: '#74acdf', secondary: '#ffffff', code: 'ARG' };
  if (nation === 'Portugal') return { primary: '#da291c', secondary: '#006600', code: 'POR' };
  if (nation === 'Brazil') return { primary: '#facc15', secondary: '#15803d', code: 'BRA' };
  if (nation === 'France') return { primary: '#1e3a8a', secondary: '#ef4444', code: 'FRA' };
  if (nation === 'Spain') return { primary: '#dc2626', secondary: '#facc15', code: 'ESP' };
  if (nation === 'England') return { primary: '#f8fafc', secondary: '#1e3a8a', code: 'ENG' };
  if (nation === 'Germany') return { primary: '#f8fafc', secondary: '#111827', code: 'GER' };
  if (nation === 'Netherlands') return { primary: '#f97316', secondary: '#111827', code: 'NED' };
  if (nation === 'Italy') return { primary: '#0066cc', secondary: '#ffffff', code: 'ITA' };
  if (nation === 'India') return { primary: '#0284c7', secondary: '#f97316', code: 'IND' };
  return { primary: '#334155', secondary: '#f59e0b', code: nation.slice(0, 3).toUpperCase() };
}

function getNationColor(nation: string): string {
  switch (nation) {
    case 'Argentina': return '#38bdf8';
    case 'France': return '#2563eb';
    case 'England': return '#ef4444';
    case 'Spain': return '#f59e0b';
    case 'Brazil': return '#16a34a';
    case 'India': return '#f97316';
    case 'Portugal': return '#dc2626';
    case 'Germany': return '#1f2937';
    case 'Egypt': return '#b91c1c';
    case 'Norway': return '#e11d48';
    case 'Belgium': return '#facc15';
    case 'Netherlands': return '#ea580c';
    case 'Italy': return '#0284c7';
    case 'Sweden': return '#eab308';
    case 'Croatia': return '#e11d48';
    case 'Uruguay': return '#0284c7';
    case 'Colombia': return '#eab308';
    case 'Mexico': return '#15803d';
    case 'Japan': return '#1e40af';
    case 'South Korea': return '#e11d48';
    case 'Nigeria': return '#16a34a';
    case 'Senegal': return '#15803d';
    case 'Ivory Coast': return '#f97316';
    case 'Cameroon': return '#15803d';
    case 'Poland': return '#dc2626';
    case 'USA': return '#1d4ed8';
    case 'Canada': return '#dc2626';
    case 'Australia': return '#eab308';
    case 'Morocco': return '#15803d';
    default: return '#64748b';
  }
}

type FacialHairType = 'none' | 'stubble' | 'beard' | 'fullbeard' | 'mustache' | 'goatee';

function getFacialHair(card: UTCard): FacialHairType {
  const id = card.id;
  if (id.includes('salah') || id.includes('pirlo') || id.includes('ramos') || id.includes('benzema') || id.includes('alisson') || id.includes('giroud') || id.includes('pulisic') || id.includes('suarez')) {
    return 'fullbeard';
  }
  if (id.includes('messi') || id.includes('kane') || id.includes('carvajal') || id.includes('bruno') || id.includes('beckham') || id.includes('gerrard') || id.includes('xavi') || id.includes('vandijk') || id.includes('courtois')) {
    return 'beard';
  }
  if (id.includes('zlatan') || id.includes('totti') || id.includes('henry') || id.includes('drogba') || id.includes('chhetri') || id.includes('gurpreet')) {
    return 'goatee';
  }
  if (id.includes('gullit') || id.includes('valderrama') || id.includes('best') || id.includes('rijkaard')) {
    return 'mustache';
  }
  if (id.includes('ronaldo') || id.includes('neymar') || id.includes('mbappe') || id.includes('bellingham') || id.includes('lewandowski') || id.includes('de-bruyne') || id.includes('kdb')) {
    return 'stubble';
  }
  return 'none';
}

function getEffectiveHairStyle(card: UTCard): 'short' | 'fade' | 'curly' | 'afro' | 'headband' | 'long' | 'bald' {
  const id = card.id;
  if (id.includes('zidane') || id.includes('r9') || id.includes('rcarlos') || id.includes('robben') || id.includes('pep') || id.includes('yashin')) return 'bald';
  if (id.includes('ronaldinho') || id.includes('maldini') || id.includes('zlatan') || id.includes('pirlo') || id.includes('haaland') || id.includes('modric') || id.includes('forlan') || id.includes('batistuta')) return 'long';
  if (id.includes('maradona') || id.includes('gullit') || id.includes('valderrama') || id.includes('marcelo') || id.includes('salah')) return 'afro';
  if (id.includes('yamal') || id.includes('bellingham') || id.includes('kaka') || id.includes('foden') || id.includes('totti')) return 'curly';
  return card.player.hairStyle ?? 'short';
}

function hashSeed(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function PlayerCard({
  card,
  ovr,
  positionLabel,
  rank,
  size = 'md',
  selected = false,
  showSlotChip = false,
  onClick,
}: PlayerCardProps) {
  const visual = TIER_VISUAL[card.tier];
  const kit = getKitColors(card.clubLabel, card.nation);
  const nationBg = getNationColor(card.nation);

  const dims =
    size === 'sm'
      ? { box: 'w-[74px] sm:w-[86px] h-[94px] sm:h-[110px]', ovr: 'text-base sm:text-xl', pos: 'text-[8px] sm:text-[9px]', name: 'text-[8px] sm:text-[9px]', avatar: 40, rank: 'text-[8px] px-1.5 py-[1px] -bottom-2', chip: 'text-[8px] px-2 py-[1px] mt-2.5' }
      : size === 'lg'
        ? { box: 'w-[148px] h-[196px]', ovr: 'text-4xl', pos: 'text-xs', name: 'text-sm', avatar: 88, rank: 'text-[11px] px-2.5 py-0.5 -bottom-2.5', chip: 'text-[11px] px-3 py-0.5 mt-3.5' }
        : { box: 'w-[116px] h-[152px]', ovr: 'text-2xl', pos: 'text-[10px]', name: 'text-[11px]', avatar: 64, rank: 'text-[9px] px-2 py-[1px] -bottom-2', chip: 'text-[10px] px-2.5 py-0.5 mt-3' };

  const skin = card.player.skinTone ?? '#d49d75';
  const hair = card.player.hairColor ?? '#181310';
  const beardColor = card.id.includes('messi') ? '#4a3222' : hair;
  const facialHair = getFacialHair(card);
  const hairStyle = getEffectiveHairStyle(card);
  const seed = hashSeed(card.id);
  const smile = seed % 2 === 0;
  const isLightKit =
    kit.primary === '#f8fafc' || kit.primary === '#facc15' || kit.primary === '#e9d8a6' || kit.primary === '#fde100' || kit.primary === '#f7b5cd';
  const clipStyle = { clipPath: 'polygon(12% 0%, 88% 0%, 100% 10%, 100% 82%, 50% 100%, 0% 82%, 0% 10%)' };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex flex-col items-center focus:outline-none transition-transform duration-150 ${
        onClick ? 'cursor-pointer hover:-translate-y-1 hover:scale-[1.04]' : 'cursor-default'
      } ${selected ? 'scale-[1.06] -translate-y-1' : ''}`}
    >
      {/* Card Outer Metallic Shield */}
      <div
        className={`relative p-[2px] bg-gradient-to-br ${visual.frame} ${visual.glow} ${dims.box} ${
          selected ? 'ring-2 ring-amber-300 ring-offset-1 ring-offset-transparent' : ''
        }`}
        style={clipStyle}
      >
        {/* Inner Shield Canvas */}
        <div
          className={`relative h-full w-full overflow-hidden bg-gradient-to-b ${visual.inner} flex flex-col justify-between`}
          style={clipStyle}
        >
          {/* Metallic Diagonal Foil Sheen */}
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              background:
                'linear-gradient(130deg, transparent 22%, rgba(255,255,255,0.75) 38%, transparent 50%)',
            }}
          />

          {/* Top-Left OVR + Position */}
          <div className="relative z-10 flex items-start justify-between px-1.5 pt-1.5 leading-none">
            <div className="flex flex-col items-start">
              <span className={`font-display font-extrabold leading-none drop-shadow ${visual.ovrColor} ${dims.ovr}`}>
                {ovr}
              </span>
              <span className={`font-mono font-bold tracking-tight text-white/90 ${dims.pos}`}>
                {positionLabel}
              </span>
            </div>
            <span className={`rounded-[2px] px-1 py-[1px] font-mono text-[7px] font-bold tracking-wide ${visual.badgeBg}`}>
              {visual.label}
            </span>
          </div>

          {/* Expressive Illustrated Player Likeness Portrait + Jersey */}
          <div className="pointer-events-none absolute inset-x-0 top-[11%] flex items-center justify-center">
            <svg
              width={dims.avatar}
              height={dims.avatar}
              viewBox="0 0 80 80"
              aria-hidden="true"
              className="drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)]"
            >
              {/* Soft Aura Circle */}
              <circle cx="40" cy="36" r="29" fill={visual.accentHex} fillOpacity="0.16" />

              {/* Hair back layer for long/afro */}
              {hairStyle === 'long' && (
                <path d="M25 22 Q24 41 27 48 L53 48 Q56 41 55 22 Q50 8 40 8 Q30 8 25 22 Z" fill={hair} />
              )}
              {hairStyle === 'afro' && (
                <circle cx="40" cy="21" r="16.5" fill={hair} />
              )}

              {/* Shoulders / Jersey Torso */}
              <path
                d="M14 76 L20 50 Q28 43 40 43 Q52 43 60 50 L66 76 Z"
                fill={kit.primary}
                stroke={kit.secondary}
                strokeWidth="2.2"
              />
              {/* Subtle jersey shoulder panels */}
              <path d="M20 50 Q25 46 31 44 L29 56 L17 58 Z" fill={kit.secondary} opacity="0.22" />
              <path d="M60 50 Q55 46 49 44 L51 56 L63 58 Z" fill={kit.secondary} opacity="0.22" />
              {/* V-Collar */}
              <path d="M29 44 L40 53 L51 44" fill="none" stroke={kit.secondary} strokeWidth="2.8" />
              {/* Mini club crest dot on left chest */}
              <circle cx="51" cy="56" r="2.6" fill={kit.secondary} stroke="#ffffff" strokeWidth="0.6" />
              {/* Jersey Number */}
              <text
                x="40"
                y="67"
                textAnchor="middle"
                fontSize="14.5"
                fontWeight="900"
                fill={isLightKit ? '#111827' : '#ffffff'}
                fontFamily="sans-serif"
              >
                {card.player.number}
              </text>

              {/* Neck + collar shadow */}
              <rect x="34.5" y="34" width="11" height="12" rx="2" fill={skin} />
              <ellipse cx="40" cy="39" rx="5.5" ry="3" fill="#000000" opacity="0.18" />

              {/* Ears */}
              <ellipse cx="27.2" cy="26.5" rx="2.3" ry="3.6" fill={skin} />
              <ellipse cx="52.8" cy="26.5" rx="2.3" ry="3.6" fill={skin} />

              {/* Head base */}
              <ellipse cx="40" cy="26" rx="12.2" ry="14" fill={skin} />
              {/* Cheek & jaw shading */}
              <path d="M28.5 29 Q32 39 40 39.8 Q48 39 51.5 29 Q48 36 40 37 Q32 36 28.5 29 Z" fill="#000000" opacity="0.1" />

              {/* Facial hair styles */}
              {facialHair === 'stubble' && (
                <path d="M30 30 Q32 39.5 40 40.2 Q48 39.5 50 30 Q47 36.2 40 36.8 Q33 36.2 30 30 Z" fill={beardColor} opacity="0.28" />
              )}
              {facialHair === 'beard' && (
                <path d="M29.2 29.5 Q31 40.2 40 41 Q49 40.2 50.8 29.5 Q47 36 40 36.5 Q33 36 29.2 29.5 Z" fill={beardColor} opacity="0.72" />
              )}
              {facialHair === 'fullbeard' && (
                <path d="M28.5 28.5 Q29.5 42.2 40 43.2 Q50.5 42.2 51.5 28.5 Q48 36 40 36.5 Q32 36 28.5 28.5 Z" fill={beardColor} opacity="0.92" />
              )}
              {facialHair === 'goatee' && (
                <>
                  <path d="M36 35.5 Q40 41.2 44 35.5 L42.8 39 Q40 41.2 37.2 39 Z" fill={beardColor} opacity="0.88" />
                  <path d="M35 31.8 Q40 30.2 45 31.8" stroke={beardColor} strokeWidth="1.6" fill="none" opacity="0.85" />
                </>
              )}
              {facialHair === 'mustache' && (
                <path d="M33.5 32.3 Q40 29.8 46.5 32.3 Q40 34 33.5 32.3 Z" fill={beardColor} opacity="0.92" />
              )}

              {/* Eyebrows */}
              <path d="M31.5 21.8 Q34.5 20.5 37.5 21.6" stroke={hair} strokeWidth="1.4" strokeLinecap="round" fill="none" opacity={hairStyle === 'bald' ? 0.55 : 0.9} />
              <path d="M42.5 21.6 Q45.5 20.5 48.5 21.8" stroke={hair} strokeWidth="1.4" strokeLinecap="round" fill="none" opacity={hairStyle === 'bald' ? 0.55 : 0.9} />

              {/* Eyes (sclera + dark iris + bright specular dot) */}
              <ellipse cx="34.8" cy="24.5" rx="2.3" ry="1.45" fill="#f8fafc" />
              <circle cx="34.8" cy="24.5" r="1.15" fill="#1e1b18" />
              <circle cx="35.3" cy="24.1" r="0.38" fill="#ffffff" />

              <ellipse cx="45.2" cy="24.5" rx="2.3" ry="1.45" fill="#f8fafc" />
              <circle cx="45.2" cy="24.5" r="1.15" fill="#1e1b18" />
              <circle cx="45.7" cy="24.1" r="0.38" fill="#ffffff" />

              {/* Nose bridge + tip */}
              <path d="M40 24.5 L39.2 29.2 Q40 30 41.2 29.2" stroke="#000000" strokeOpacity="0.24" strokeWidth="1.1" fill="none" strokeLinecap="round" />

              {/* Mouth / expression */}
              {smile ? (
                <path d="M35.8 33.2 Q40 35.8 44.2 33.2" stroke="#6b2d26" strokeWidth="1.2" fill="none" strokeLinecap="round" />
              ) : (
                <path d="M36.3 33.8 Q40 34.8 43.7 33.8" stroke="#6b2d26" strokeWidth="1.2" fill="none" strokeLinecap="round" />
              )}

              {/* Hair Top Layer */}
              {hairStyle === 'short' && (
                <path d="M27.6 22.5 Q28 9.8 40 9.6 Q52 9.8 52.4 22.5 Q47 14.8 40 15.6 Q33 14.8 27.6 22.5 Z" fill={hair} />
              )}
              {hairStyle === 'fade' && (
                <path d="M28.5 19.8 Q29 10 40 9.8 Q51 10 51.5 19.8 Q46 13.5 40 14 Q34 13.5 28.5 19.8 Z" fill={hair} />
              )}
              {hairStyle === 'curly' && (
                <path d="M27 21 Q25 14 31 12 Q34 7 40 9 Q46 7 49 12 Q55 14 53 21 Q47 14.5 40 15.5 Q33 14.5 27 21 Z" fill={hair} />
              )}
              {hairStyle === 'headband' && (
                <>
                  <path d="M27.6 22 Q28 10 40 9.6 Q52 10 52.4 22 Z" fill={hair} />
                  <rect x="27.5" y="16.5" width="25" height="3.2" rx="1.4" fill={kit.secondary} />
                </>
              )}
              {hairStyle === 'long' && (
                <path d="M27.6 22 Q29 10.5 40 10.5 Q51 10.5 52.4 22 Q45 14 40 15 Q35 14 27.6 22 Z" fill={hair} />
              )}
              {hairStyle === 'afro' && (
                <path d="M27 23 Q28 12.5 40 12.5 Q52 12.5 53 23 Q46 15.5 40 16 Q34 15.5 27 23 Z" fill={hair} />
              )}
              {hairStyle === 'bald' && (
                <ellipse cx="37" cy="14.5" rx="5.5" ry="2.2" fill="#ffffff" opacity="0.2" />
              )}
            </svg>
          </div>

          {/* Bottom Name Plate + Nation/Club Badges */}
          <div className="relative z-10 mt-auto pb-3.5 px-1 text-center bg-gradient-to-t from-black/92 via-black/68 to-transparent pt-2.5">
            <div className={`font-display font-extrabold uppercase tracking-tight text-white truncate drop-shadow ${dims.name}`}>
              {card.player.shortName}
            </div>
            <div className="mt-0.5 flex items-center justify-center gap-1">
              <span
                className="inline-flex h-2.5 w-3.5 items-center justify-center rounded-[1px] text-[6px] font-bold text-white border border-white/30"
                style={{ backgroundColor: nationBg }}
                title={card.nation}
              >
                {card.nation.slice(0, 2).toUpperCase()}
              </span>
              <span
                className="inline-flex h-2.5 px-1 items-center justify-center rounded-[1px] text-[6px] font-mono font-bold border border-white/30"
                style={{
                  backgroundColor: kit.primary,
                  color: isLightKit ? '#0f172a' : '#fff',
                }}
              >
                {kit.code}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Rank Hexagon/Shield Badge */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 z-20 rounded-sm border font-mono font-extrabold leading-none shadow-md ${visual.rankBorder} ${dims.rank}`}
      >
        {rank}
      </div>

      {/* Optional Formation Position Slot Label below card */}
      {showSlotChip && (
        <span
          className={`rounded-[3px] border border-white/15 bg-[#080d0b]/92 font-mono font-bold tracking-wider text-emerald-200 ${dims.chip}`}
        >
          {positionLabel}
        </span>
      )}
    </button>
  );
}
