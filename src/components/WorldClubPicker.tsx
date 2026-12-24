import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { getClubRating } from '../game/data';
import type { TeamCategory, WorldClub } from '../game/worldData';
import { ClubCrest } from './ClubCrest';

interface WorldClubPickerProps {
  title: string;
  accent?: 'emerald' | 'amber' | 'sky';
  clubs: WorldClub[];
  ultimateTeam: WorldClub;
  selectedId: string;
  disabledId?: string;
  onSelect: (club: WorldClub) => void;
}

const TABS: Array<{ id: TeamCategory; label: string }> = [
  { id: 'premier-league', label: 'Premier League' },
  { id: 'laliga', label: 'LALIGA' },
  { id: 'isl', label: 'ISL India' },
  { id: 'national', label: 'National (44)' },
  { id: 'ultimate', label: 'Ultimate XI' },
];

export function WorldClubPicker({
  title,
  accent = 'emerald',
  clubs,
  ultimateTeam,
  selectedId,
  disabledId,
  onSelect,
}: WorldClubPickerProps) {
  const [cat, setCat] = useState<TeamCategory>(() => {
    if (selectedId === ultimateTeam.id) return 'ultimate';
    const found = clubs.find((c) => c.id === selectedId);
    return found?.category ?? 'premier-league';
  });
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    if (cat === 'ultimate') return [ultimateTeam];
    const q = query.trim().toLowerCase();
    return clubs.filter((c) => {
      if (c.category !== cat) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q) || c.shortName.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
    });
  }, [cat, clubs, query, ultimateTeam]);

  const activeBorder =
    accent === 'amber'
      ? 'border-amber-400 bg-amber-400/12 text-white'
      : accent === 'sky'
        ? 'border-sky-400 bg-sky-500/12 text-white'
        : 'border-emerald-400 bg-emerald-500/12 text-white';

  const headingColor =
    accent === 'amber' ? 'text-amber-400' : accent === 'sky' ? 'text-sky-400' : 'text-emerald-400';

  return (
    <div className="rounded-sm border border-white/12 bg-[#0d1218] p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className={`text-xs font-semibold ${headingColor}`}>{title}</span>
        {cat === 'national' && (
          <div className="relative w-36">
            <Search className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search nation"
              className="w-full rounded-sm border border-white/12 bg-[#121821] pl-6 pr-2 py-1 text-[11px] text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setCat(t.id);
              setQuery('');
            }}
            className={`rounded-sm px-2 py-1 text-[10px] font-semibold tracking-wide transition-colors ${
              cat === t.id
                ? 'bg-emerald-500 text-[#04120c]'
                : 'bg-[#131a23] text-slate-300 hover:bg-[#1b2430]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Team Grid */}
      <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
        {visible.map((c) => {
          const isSelected = c.id === selectedId;
          const isDisabled = c.id === disabledId;
          return (
            <button
              key={c.id}
              disabled={isDisabled}
              onClick={() => onSelect(c)}
              className={`flex items-center gap-2.5 p-2 rounded-sm border text-left transition-colors disabled:opacity-30 ${
                isSelected
                  ? activeBorder
                  : 'border-white/10 bg-[#121821] text-slate-300 hover:border-white/25'
              }`}
            >
              <ClubCrest club={c} size={28} />
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate">{c.shortName}</div>
                <div className="text-[10px] font-mono text-slate-400">
                  OVR {getClubRating(c)} · {c.code}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
