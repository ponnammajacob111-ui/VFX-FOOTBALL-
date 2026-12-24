import { useEffect, useState } from 'react';
import { Cpu, Gauge, Monitor, Sliders, Sparkles, SunMoon, X } from 'lucide-react';
import {
  getPresetSettings,
  type GraphicsPresetId,
  type GraphicsSettings,
  type LivePerfStats,
  type ShadowQuality,
  type TargetFpsCap,
} from '../game/graphicsSettings';

interface GameOptimiserModalProps {
  settings: GraphicsSettings;
  getPerfStats: () => LivePerfStats;
  onApply: (next: GraphicsSettings) => void;
  onClose: () => void;
}

const PRESETS: Array<{ id: GraphicsPresetId; label: string; desc: string }> = [
  { id: 'auto', label: 'Auto Adaptive', desc: 'Balances clarity & FPS automatically' },
  { id: 'mobile', label: 'Battery / Mobile', desc: 'Cool & smooth on phones' },
  { id: 'balanced', label: 'Balanced', desc: '1080p PBR + soft bloom' },
  { id: 'high', label: 'High Cinema', desc: '2048 shadows + enhanced sheen' },
  { id: 'ultra', label: 'Ultra 4K/8K', desc: '4096 shadows + full bloom & DoF' },
];

export function GameOptimiserModal({
  settings,
  getPerfStats,
  onApply,
  onClose,
}: GameOptimiserModalProps) {
  const [draft, setDraft] = useState<GraphicsSettings>(settings);
  const [perf, setPerf] = useState<LivePerfStats>(() => getPerfStats());

  useEffect(() => {
    const id = window.setInterval(() => setPerf(getPerfStats()), 600);
    return () => window.clearInterval(id);
  }, [getPerfStats]);

  const commit = (next: GraphicsSettings) => {
    setDraft(next);
    onApply(next);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-sm border border-emerald-400/35 bg-[#0a1016] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Gauge className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-2xl font-bold text-white leading-none">
                Game Optimiser &amp; Graphics
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Real-time adaptive scaling, PBR lighting, shadows, post-processing &amp; Day/Night cycle
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-sm border border-white/10 bg-[#121922] text-slate-300 hover:text-white"
            aria-label="Close optimiser"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Telemetry Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 border-b border-white/10 bg-[#0d141c] px-6 py-3 font-mono text-xs">
          <div className="rounded-sm border border-white/10 bg-[#121a24] px-3 py-2">
            <div className="text-[10px] text-slate-400">LIVE FPS</div>
            <div className={`text-base font-bold ${perf.fps >= 50 ? 'text-emerald-400' : perf.fps >= 30 ? 'text-amber-400' : 'text-rose-400'}`}>
              {perf.fps} FPS
            </div>
          </div>
          <div className="rounded-sm border border-white/10 bg-[#121a24] px-3 py-2">
            <div className="text-[10px] text-slate-400">FRAME TIME</div>
            <div className="text-base font-bold text-white">{perf.frameMs} ms</div>
          </div>
          <div className="rounded-sm border border-white/10 bg-[#121a24] px-3 py-2">
            <div className="text-[10px] text-slate-400">PIXEL RATIO</div>
            <div className="text-base font-bold text-sky-300">{perf.effectivePixelRatio.toFixed(2)}x</div>
          </div>
          <div className="rounded-sm border border-white/10 bg-[#121a24] px-3 py-2">
            <div className="text-[10px] text-slate-400">RENDERER</div>
            <div className="text-sm font-bold text-white">{perf.isSoftwareGl ? 'Software' : 'GPU WebGL2'}</div>
          </div>
        </div>

        <div className="space-y-5 p-6">
          {/* Quick Presets */}
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              <span>Graphics Preset</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {PRESETS.map((p) => {
                const active = draft.preset === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => commit(getPresetSettings(p.id))}
                    className={`rounded-sm border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/15 text-white'
                        : 'border-white/10 bg-[#111821] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-xs font-semibold leading-tight">{p.label}</div>
                    <div className="mt-1 text-[10px] text-slate-400 leading-snug">{p.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Core Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-sm border border-white/10 bg-[#101720] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Monitor className="h-3.5 w-3.5 text-sky-400" />
                  Resolution Scale
                </span>
                <span className="font-mono text-white">{draft.resolutionScale.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.65}
                max={2.0}
                step={0.05}
                value={draft.resolutionScale}
                onChange={(e) => commit({ ...draft, resolutionScale: Number(e.target.value) })}
                className="w-full accent-emerald-400"
              />
            </div>

            <div className="rounded-sm border border-white/10 bg-[#101720] p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Sliders className="h-3.5 w-3.5 text-amber-400" />
                  Atmosphere Density (Clouds / Rain)
                </span>
                <span className="font-mono text-white">{Math.round(draft.atmosphereDetail * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={1.0}
                step={0.05}
                value={draft.atmosphereDetail}
                onChange={(e) => commit({ ...draft, atmosphereDetail: Number(e.target.value) })}
                className="w-full accent-emerald-400"
              />
            </div>
          </div>

          {/* Detailed Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-[11px] text-slate-400">Shadow Resolution</label>
              <select
                value={draft.shadowQuality}
                onChange={(e) => commit({ ...draft, shadowQuality: e.target.value as ShadowQuality })}
                className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-xs text-white"
              >
                <option value="off">Off (Fastest)</option>
                <option value="1024">1024px (Soft)</option>
                <option value="2048">2048px (Crisp)</option>
                <option value="4096">4096px (Ultra)</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] text-slate-400">Target FPS Cap</label>
              <select
                value={draft.targetFps}
                onChange={(e) => commit({ ...draft, targetFps: Number(e.target.value) as TargetFpsCap })}
                className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-xs text-white"
              >
                <option value={30}>30 FPS (Battery Saver)</option>
                <option value={60}>60 FPS (Smooth)</option>
                <option value={120}>120 FPS (Uncapped)</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] text-slate-400">Bloom Glow Strength</label>
              <input
                type="range"
                min={0}
                max={0.65}
                step={0.05}
                value={draft.bloomStrength}
                onChange={(e) => commit({ ...draft, bloomStrength: Number(e.target.value), postProcessing: Number(e.target.value) > 0 })}
                className="mt-2 w-full accent-emerald-400"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              onClick={() => commit({ ...draft, adaptiveResolution: !draft.adaptiveResolution })}
              className={`flex items-center justify-between rounded-sm border px-3.5 py-2.5 text-xs ${
                draft.adaptiveResolution
                  ? 'border-emerald-400/50 bg-emerald-500/12 text-emerald-200'
                  : 'border-white/12 bg-[#111821] text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Cpu className="h-3.5 w-3.5" />
                Adaptive Res
              </span>
              <span className="font-mono font-bold">{draft.adaptiveResolution ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={() => commit({ ...draft, postProcessing: !draft.postProcessing })}
              className={`flex items-center justify-between rounded-sm border px-3.5 py-2.5 text-xs ${
                draft.postProcessing
                  ? 'border-sky-400/50 bg-sky-500/12 text-sky-200'
                  : 'border-white/12 bg-[#111821] text-slate-400'
              }`}
            >
              <span>Post-Processing</span>
              <span className="font-mono font-bold">{draft.postProcessing ? 'ON' : 'OFF'}</span>
            </button>

            <button
              onClick={() => commit({ ...draft, autoDayNightCycle: !draft.autoDayNightCycle })}
              className={`flex items-center justify-between rounded-sm border px-3.5 py-2.5 text-xs ${
                draft.autoDayNightCycle
                  ? 'border-amber-400/50 bg-amber-500/12 text-amber-200'
                  : 'border-white/12 bg-[#111821] text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <SunMoon className="h-3.5 w-3.5" />
                Day/Night Cycle
              </span>
              <span className="font-mono font-bold">{draft.autoDayNightCycle ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-white/10 px-6 py-3.5">
          <button
            onClick={onClose}
            className="rounded-sm bg-emerald-500 px-6 py-2 text-xs font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors"
          >
            Done &amp; Return
          </button>
        </div>
      </div>
    </div>
  );
}
