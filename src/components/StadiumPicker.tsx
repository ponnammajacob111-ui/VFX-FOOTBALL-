import { MapPin, RefreshCw } from 'lucide-react';
import { WORLD_STADIUMS } from '../game/stadiums';

interface StadiumPickerProps {
  value: string;
  onChange: (stadiumId: string) => void;
  label?: string;
  autoStadium?: boolean;
  onToggleAuto?: (enabled: boolean) => void;
}

export function StadiumPicker({
  value,
  onChange,
  label = 'Stadium (18 Iconic Arenas)',
  autoStadium = false,
  onToggleAuto,
}: StadiumPickerProps) {
  const selected = WORLD_STADIUMS.find((s) => s.id === value) ?? WORLD_STADIUMS[0];

  const handleCycleNext = () => {
    const idx = WORLD_STADIUMS.findIndex((s) => s.id === selected.id);
    const next = WORLD_STADIUMS[(idx + 1) % WORLD_STADIUMS.length];
    onChange(next.id);
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
          <MapPin className="h-3.5 w-3.5 text-emerald-400" />
          <span>{label}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCycleNext}
            className="flex items-center gap-1 rounded-sm border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-slate-200 hover:bg-white/12 transition-colors"
          >
            <RefreshCw className="h-3 w-3 text-emerald-300" />
            <span>Next Arena</span>
          </button>
          {onToggleAuto && (
            <button
              type="button"
              onClick={() => onToggleAuto(!autoStadium)}
              className={`flex items-center gap-1 rounded-sm border px-2 py-0.5 font-mono text-[10px] font-bold transition-colors ${
                autoStadium
                  ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                  : 'border-white/15 bg-[#121922] text-slate-400 hover:text-white'
              }`}
            >
              <span>AUTO: {autoStadium ? 'ON' : 'OFF'}</span>
            </button>
          )}
          <span className="hidden sm:inline font-mono text-[10px] text-slate-400">
            {selected.city}, {selected.country} · {selected.capacity.toLocaleString()} seats
          </span>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-40 overflow-y-auto pr-1">
        {WORLD_STADIUMS.map((st) => {
          const active = st.id === selected.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onChange(st.id)}
              className={`flex items-center gap-2 rounded-sm border px-2 py-1.5 text-left transition-colors ${
                active
                  ? 'border-emerald-400 bg-emerald-500/15 text-white'
                  : 'border-white/12 bg-[#121922] text-slate-300 hover:border-white/25 hover:text-white'
              }`}
            >
              <span
                className="h-4 w-2 shrink-0 rounded-[2px]"
                style={{
                  background: `linear-gradient(180deg, ${st.seatPrimary} 0%, ${st.ledColor} 100%)`,
                }}
              />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold truncate">{st.name}</div>
                <div className="text-[9px] font-mono text-slate-400 truncate">
                  {st.city} · {(st.capacity / 1000).toFixed(0)}k
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
