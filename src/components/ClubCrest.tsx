import { useId } from 'react';
import type { Club } from '../game/types';

interface ClubCrestProps {
  club: Pick<Club, 'code' | 'primaryColor' | 'secondaryColor' | 'accentColor' | 'pattern'>;
  size?: number;
  className?: string;
}

const FLAG_STRIPES: Record<string, { dir: 'h' | 'v'; colors: string[]; emblem?: 'circle' | 'cross' | 'star' }> = {
  ARG: { dir: 'h', colors: ['#74acdf', '#ffffff', '#74acdf'], emblem: 'circle' },
  BRA: { dir: 'h', colors: ['#009c3b', '#ffdf00', '#009c3b'], emblem: 'circle' },
  POR: { dir: 'v', colors: ['#006600', '#da291c', '#da291c'], emblem: 'circle' },
  FRA: { dir: 'v', colors: ['#002395', '#ffffff', '#ed2939'] },
  ESP: { dir: 'h', colors: ['#aa151b', '#f1bf00', '#aa151b'], emblem: 'circle' },
  GER: { dir: 'h', colors: ['#111111', '#dd0000', '#ffce00'] },
  NED: { dir: 'h', colors: ['#ae1c28', '#ffffff', '#21468b'] },
  ITA: { dir: 'v', colors: ['#009246', '#ffffff', '#ce2b37'] },
  BEL: { dir: 'v', colors: ['#111111', '#fdda24', '#ef3340'] },
  ENG: { dir: 'h', colors: ['#ffffff', '#ce1124', '#ffffff'], emblem: 'cross' },
  CRO: { dir: 'h', colors: ['#ff0000', '#ffffff', '#171796'] },
  EGY: { dir: 'h', colors: ['#ce1126', '#ffffff', '#111111'], emblem: 'circle' },
  SEN: { dir: 'v', colors: ['#00853f', '#fdef42', '#e31b23'], emblem: 'star' },
  NGA: { dir: 'v', colors: ['#008751', '#ffffff', '#008751'] },
  CIV: { dir: 'v', colors: ['#f77f00', '#ffffff', '#009e60'] },
  URU: { dir: 'h', colors: ['#0038a8', '#ffffff', '#0038a8'], emblem: 'circle' },
  COL: { dir: 'h', colors: ['#fcd116', '#003893', '#ce1126'] },
  MEX: { dir: 'v', colors: ['#006847', '#ffffff', '#ce1126'], emblem: 'circle' },
  JPN: { dir: 'h', colors: ['#ffffff', '#ffffff', '#ffffff'], emblem: 'circle' },
  KOR: { dir: 'h', colors: ['#ffffff', '#cd2e3a', '#0047a0'] },
  IND: { dir: 'h', colors: ['#ff9933', '#ffffff', '#138808'], emblem: 'circle' },
  SWE: { dir: 'h', colors: ['#006aa7', '#fecc00', '#006aa7'], emblem: 'cross' },
  POL: { dir: 'h', colors: ['#ffffff', '#dc143c'] },
  CMR: { dir: 'v', colors: ['#007a5e', '#ce1126', '#fcd116'], emblem: 'star' },
  USA: { dir: 'h', colors: ['#3c3b6e', '#ffffff', '#b22234'], emblem: 'star' },
  CAN: { dir: 'v', colors: ['#ff0000', '#ffffff', '#ff0000'], emblem: 'star' },
  AUS: { dir: 'h', colors: ['#00008b', '#00008b', '#00008b'], emblem: 'star' },
  NOR: { dir: 'h', colors: ['#ba0c2f', '#00205b', '#ba0c2f'], emblem: 'cross' },
  MAR: { dir: 'h', colors: ['#c1272d', '#c1272d', '#c1272d'], emblem: 'star' },
};

export function ClubCrest({ club, size = 36, className = '' }: ClubCrestProps) {
  const reactId = useId();
  const clipId = `crest-${reactId.replace(/:/g, '')}-${club.code}`;
  const code = club.code.toUpperCase();

  // Bespoke authentic-inspired vector emblems for major clubs
  if (code === 'RMA') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 72" aria-label="Real Madrid crest" className={`shrink-0 ${className}`}>
        {/* Royal crown */}
        <path d="M18 16L14 8L24 12L32 4L40 12L50 8L46 16Z" fill="#eab308" stroke="#fef08a" strokeWidth="1.2" />
        <circle cx="32" cy="4" r="2" fill="#dc2626" />
        <rect x="19" y="15" width="26" height="4" rx="1.5" fill="#ca8a04" />
        {/* Iconic round shield */}
        <circle cx="32" cy="42" r="23" fill="#f8fafc" stroke="#d4af37" strokeWidth="4" />
        <circle cx="32" cy="42" r="19" fill="none" stroke="#1e3a8a" strokeWidth="1.5" />
        {/* Diagonal royal purple/blue sash */}
        <clipPath id={clipId}><circle cx="32" cy="42" r="19" /></clipPath>
        <g clipPath={`url(#${clipId})`}>
          <path d="M10 22L24 22L54 62L40 62Z" fill="#312e81" />
        </g>
        <text x="32" y="48" textAnchor="middle" fill="#ca8a04" fontSize="15" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" stroke="#ffffff" strokeWidth="0.6">
          MCF
        </text>
      </svg>
    );
  }

  if (code === 'BAR') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 72" aria-label="Barcelona crest" className={`shrink-0 ${className}`}>
        <defs>
          <clipPath id={clipId}>
            <path d="M8 10L24 14L32 8L40 14L56 10L56 34C56 50 42 62 32 67C22 62 8 50 8 34Z" />
          </clipPath>
        </defs>
        <path d="M6 8L24 12L32 6L40 12L58 8L58 34C58 52 43 64 32 69C21 64 6 52 6 34Z" fill="#eab308" stroke="#ca8a04" strokeWidth="1.5" />
        <g clipPath={`url(#${clipId})`}>
          {/* Top-left St George cross */}
          <rect x="8" y="8" width="24" height="26" fill="#ffffff" />
          <rect x="17" y="8" width="6" height="26" fill="#dc2626" />
          <rect x="8" y="18" width="24" height="6" fill="#dc2626" />
          {/* Top-right Catalan stripes */}
          <rect x="32" y="8" width="24" height="26" fill="#facc15" />
          <rect x="36" y="8" width="3.5" height="26" fill="#dc2626" />
          <rect x="43" y="8" width="3.5" height="26" fill="#dc2626" />
          <rect x="50" y="8" width="3.5" height="26" fill="#dc2626" />
          {/* Bottom blaugrana stripes */}
          <rect x="8" y="39" width="48" height="30" fill="#004d98" />
          <rect x="16" y="39" width="8" height="30" fill="#a50044" />
          <rect x="32" y="39" width="8" height="30" fill="#a50044" />
          <rect x="48" y="39" width="8" height="30" fill="#a50044" />
          {/* Gold band */}
          <rect x="8" y="32" width="48" height="8" fill="#eab308" />
          {/* Classic football center */}
          <circle cx="32" cy="52" r="7" fill="#d97706" stroke="#fef08a" strokeWidth="1.2" />
        </g>
        <text x="32" y="39" textAnchor="middle" fill="#111827" fontSize="9" fontWeight="900" fontFamily="Barlow Condensed, sans-serif">
          FCB
        </text>
      </svg>
    );
  }

  if (code === 'MCI') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 72" aria-label="Man City crest" className={`shrink-0 ${className}`}>
        <circle cx="32" cy="36" r="28" fill="#6cabdd" stroke="#1c2c5b" strokeWidth="2.5" />
        <circle cx="32" cy="36" r="21" fill="#ffffff" stroke="#d4af37" strokeWidth="1.5" />
        {/* Inner shield */}
        <path d="M21 24H43V39C43 46 37 51 32 53C27 51 21 46 21 39Z" fill="#6cabdd" stroke="#d4af37" strokeWidth="1.5" />
        {/* Ship sail */}
        <path d="M26 35H38L36 39H28Z" fill="#d4af37" />
        <path d="M32 27L37 34H27Z" fill="#eab308" />
        {/* Red rose */}
        <circle cx="32" cy="46" r="3.5" fill="#dc2626" stroke="#166534" strokeWidth="1" />
        <text x="32" y="13.5" textAnchor="middle" fill="#1c2c5b" fontSize="6.5" fontWeight="900" fontFamily="Barlow Condensed, sans-serif">MAN CITY</text>
        <text x="32" y="61" textAnchor="middle" fill="#1c2c5b" fontSize="6.5" fontWeight="900" fontFamily="Barlow Condensed, sans-serif">1894</text>
      </svg>
    );
  }

  if (code === 'LIV') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 72" aria-label="Liverpool crest" className={`shrink-0 ${className}`}>
        <path d="M8 6H56V36C56 52 42 63 32 68C22 63 8 52 8 36Z" fill="#c8102e" stroke="#f6eb61" strokeWidth="2.5" />
        {/* Stylized phoenix/liver bird silhouette */}
        <path d="M32 18 C27 18 24 22 25 26 C21 24 18 26 19 31 C22 31 24 33 26 37 L24 46 L30 43 L32 50 L34 43 L40 46 L38 37 C40 33 42 31 45 31 C46 26 43 24 39 26 C40 22 37 18 32 18Z" fill="#f6eb61" />
        <text x="32" y="60" textAnchor="middle" fill="#fef08a" fontSize="9.5" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="1">
          LFC
        </text>
      </svg>
    );
  }

  if (code === 'ARS') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 72" aria-label="Arsenal crest" className={`shrink-0 ${className}`}>
        <path d="M7 10C18 6 46 6 57 10V36C57 52 43 63 32 68C21 63 7 52 7 36Z" fill="#ef0107" stroke="#d4af37" strokeWidth="3" />
        <path d="M32 10H54V36C54 49 42 60 32 64Z" fill="#9c0b12" />
        {/* Stylized cannon */}
        <rect x="18" y="37" width="28" height="7" rx="3" transform="rotate(-6 32 40)" fill="#d4af37" />
        <circle cx="26" cy="46" r="5" fill="none" stroke="#d4af37" strokeWidth="2.4" />
        <circle cx="26" cy="46" r="1.5" fill="#d4af37" />
        <text x="32" y="25" textAnchor="middle" fill="#ffffff" fontSize="11.5" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.8">
          ARS
        </text>
      </svg>
    );
  }

  if (code === 'MUN') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 72" aria-label="Man United crest" className={`shrink-0 ${className}`}>
        <path d="M7 9H57V36C57 51 43 62 32 68C21 62 7 51 7 36Z" fill="#da291c" stroke="#fbe122" strokeWidth="3" />
        <circle cx="32" cy="36" r="17" fill="#fbe122" stroke="#111827" strokeWidth="1.5" />
        {/* Ship */}
        <path d="M23 32H41L38 37H26Z" fill="#111827" />
        <path d="M28 24H36L38 31H26Z" fill="#da291c" />
        {/* Football */}
        <circle cx="32" cy="45" r="4" fill="#da291c" stroke="#111827" strokeWidth="1" />
        <text x="32" y="18" textAnchor="middle" fill="#fbe122" fontSize="8" fontWeight="900" fontFamily="Barlow Condensed, sans-serif">MAN UTD</text>
      </svg>
    );
  }

  if (code === 'CHE') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 72" aria-label="Chelsea crest" className={`shrink-0 ${className}`}>
        <circle cx="32" cy="36" r="28" fill="#034694" stroke="#d4af37" strokeWidth="2.5" />
        <circle cx="32" cy="36" r="20" fill="#034694" stroke="#ffffff" strokeWidth="2.5" />
        {/* Golden lion silhouette */}
        <path d="M25 25 C28 21 35 22 36 27 L41 25 L39 32 L35 34 L38 45 L33 43 L30 49 L27 42 L23 44 L26 34 C23 32 22 28 25 25Z" fill="#facc15" />
        <circle cx="21" cy="37" r="2" fill="#dc2626" />
        <circle cx="43" cy="37" r="2" fill="#dc2626" />
        <text x="32" y="14" textAnchor="middle" fill="#ffffff" fontSize="6.5" fontWeight="900" fontFamily="Barlow Condensed, sans-serif">CHELSEA</text>
        <text x="32" y="61" textAnchor="middle" fill="#ffffff" fontSize="6.5" fontWeight="900" fontFamily="Barlow Condensed, sans-serif">FC</text>
      </svg>
    );
  }

  if (code === 'ATM') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 72" aria-label="Atletico crest" className={`shrink-0 ${className}`}>
        <defs>
          <clipPath id={clipId}><path d="M8 8H56V36C56 51 42 62 32 67C22 62 8 51 8 36Z" /></clipPath>
        </defs>
        <path d="M6 6H58V36C58 53 43 64 32 69C21 64 6 53 6 36Z" fill="#272e61" stroke="#ffffff" strokeWidth="1.5" />
        <g clipPath={`url(#${clipId})`}>
          <rect x="8" y="8" width="48" height="60" fill="#ffffff" />
          <rect x="13" y="8" width="7" height="60" fill="#cb3524" />
          <rect x="28" y="8" width="7" height="60" fill="#cb3524" />
          <rect x="43" y="8" width="7" height="60" fill="#cb3524" />
          <polygon points="8,8 36,8 8,38" fill="#272e61" />
          <circle cx="15" cy="15" r="1.4" fill="#ffffff" />
          <circle cx="22" cy="14" r="1.4" fill="#ffffff" />
          <circle cx="14" cy="22" r="1.4" fill="#ffffff" />
          <circle cx="21" cy="21" r="1.4" fill="#ffffff" />
        </g>
        <text x="32" y="53" textAnchor="middle" fill="#1e293b" fontSize="9.5" fontWeight="900" fontFamily="Barlow Condensed, sans-serif">ATM</text>
      </svg>
    );
  }

  if (code === 'TOT') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 72" aria-label="Tottenham crest" className={`shrink-0 ${className}`}>
        <circle cx="32" cy="52" r="12" fill="#f8fafc" stroke="#132257" strokeWidth="2.5" />
        <path d="M24 48L32 45L40 48M24 55L32 58L40 55" stroke="#132257" strokeWidth="1.2" fill="none" />
        <path d="M32 11 C36 11 39 14 38 19 L42 22 L38 25 L36 39 L30 39 L26 29 C23 27 23 22 28 21 L29 14Z" fill="#132257" />
        <text x="32" y="69" textAnchor="middle" fill="#e2e8f0" fontSize="7" fontWeight="900" fontFamily="Barlow Condensed, sans-serif">THFC</text>
      </svg>
    );
  }

  if (code === 'MCFC' || code === 'MBSG' || code === 'FCG' || code === 'BFC') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 72" aria-label={`${code} crest`} className={`shrink-0 ${className}`}>
        <defs>
          <clipPath id={clipId}>
            <circle cx="32" cy="36" r="24" />
          </clipPath>
        </defs>
        <circle cx="32" cy="36" r="27" fill="#0d1117" stroke={club.accentColor} strokeWidth="3" />
        <g clipPath={`url(#${clipId})`}>
          <rect x="8" y="10" width="48" height="52" fill={club.primaryColor} />
          {club.pattern === 'halves' && <rect x="32" y="10" width="24" height="52" fill={club.secondaryColor} />}
          {club.pattern === 'sash' && <path d="M10 10L26 10L56 58L40 58Z" fill={club.secondaryColor} />}
          <rect x="8" y="27" width="48" height="18" fill="rgba(8,12,18,0.82)" />
          <rect x="8" y="27" width="48" height="1.5" fill={club.accentColor} />
          <rect x="8" y="43.5" width="48" height="1.5" fill={club.accentColor} />
        </g>
        <text x="32" y="41" textAnchor="middle" fill="#ffffff" fontSize="13.5" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.8">
          {code}
        </text>
      </svg>
    );
  }

  // Flag-inspired National Team shield
  const flag = FLAG_STRIPES[code];
  if (flag) {
    return (
      <svg width={size} height={size} viewBox="0 0 64 72" aria-label={`${code} shield`} className={`shrink-0 ${className}`}>
        <defs>
          <clipPath id={clipId}>
            <path d="M8 8H56V34C56 50 42 61 32 66C22 61 8 50 8 34V8Z" />
          </clipPath>
        </defs>
        <path d="M5 5H59V34C59 52 44 64 32 70C20 64 5 52 5 34V5Z" fill="#0d1117" stroke={club.accentColor} strokeWidth="2.5" />
        <g clipPath={`url(#${clipId})`}>
          {flag.dir === 'h'
            ? flag.colors.map((c, i) => (
                <rect key={i} x="8" y={8 + (i * 58) / flag.colors.length} width="48" height={58 / flag.colors.length + 1} fill={c} />
              ))
            : flag.colors.map((c, i) => (
                <rect key={i} x={8 + (i * 48) / flag.colors.length} y="8" width={48 / flag.colors.length + 1} height="58" fill={c} />
              ))}
          {flag.emblem === 'cross' && (
            <>
              <rect x="27" y="8" width="10" height="58" fill={code === 'ENG' ? '#ce1124' : '#fecc00'} />
              <rect x="8" y="29" width="48" height="10" fill={code === 'ENG' ? '#ce1124' : '#fecc00'} />
            </>
          )}
          {flag.emblem === 'circle' && (
            <circle cx="32" cy="34" r="9" fill={code === 'JPN' ? '#bc002d' : code === 'IND' ? '#000080' : '#f59e0b'} fillOpacity={code === 'IND' ? 0.35 : 0.9} stroke="#fef08a" strokeWidth="1" />
          )}
          {flag.emblem === 'star' && (
            <polygon points="32,20 35,28 43,28 36.5,33 39,41 32,36 25,41 27.5,33 21,28 29,28" fill="#facc15" opacity="0.92" />
          )}
          <rect x="8" y="38" width="48" height="17" fill="rgba(7,10,15,0.8)" />
          <rect x="8" y="38" width="48" height="1.2" fill={club.accentColor} />
        </g>
        <text x="32" y="51" textAnchor="middle" fill="#f8fafc" fontSize="13.5" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="1">
          {code}
        </text>
      </svg>
    );
  }

  // Default bespoke geometric shield with unique clipPath ID
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 72"
      fill="none"
      aria-label={`${club.code} crest`}
      className={`shrink-0 ${className}`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M8 8H56V34C56 50 42 61 32 66C22 61 8 50 8 34V8Z" />
        </clipPath>
      </defs>
      <path
        d="M5 5H59V34C59 52 44 64 32 70C20 64 5 52 5 34V5Z"
        fill="#0d1117"
        stroke={club.accentColor}
        strokeWidth="2.5"
      />
      <g clipPath={`url(#${clipId})`}>
        <rect x="8" y="8" width="48" height="58" fill={club.primaryColor} />
        {club.pattern === 'stripes' && (
          <>
            <rect x="18" y="8" width="9" height="58" fill={club.secondaryColor} opacity="0.88" />
            <rect x="37" y="8" width="9" height="58" fill={club.secondaryColor} opacity="0.88" />
          </>
        )}
        {club.pattern === 'sash' && (
          <path d="M8 8H24L56 48V66H40L8 26V8Z" fill={club.secondaryColor} opacity="0.85" />
        )}
        {club.pattern === 'halves' && (
          <rect x="32" y="8" width="24" height="58" fill={club.secondaryColor} opacity="0.9" />
        )}
        {club.pattern === 'hoops' && (
          <>
            <rect x="8" y="20" width="48" height="9" fill={club.secondaryColor} opacity="0.88" />
            <rect x="8" y="38" width="48" height="9" fill={club.secondaryColor} opacity="0.88" />
          </>
        )}
        <rect x="8" y="26" width="48" height="20" fill="rgba(8,11,14,0.82)" />
        <rect x="8" y="26" width="48" height="1.5" fill={club.accentColor} />
        <rect x="8" y="44.5" width="48" height="1.5" fill={club.accentColor} />
      </g>
      <text
        x="32"
        y="41.5"
        textAnchor="middle"
        fill="#f8fafc"
        fontSize="16"
        fontWeight="800"
        fontFamily="Barlow Condensed, sans-serif"
        letterSpacing="1"
      >
        {club.code}
      </text>
    </svg>
  );
}
