import { useEffect, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';
import {
  enterFullscreenAndLandscape,
  isFullscreenActive,
  isFullscreenSupported,
  isLandscapeViewport,
} from '../utils/displayMode';

interface LandscapeFullscreenGateProps {
  /** Strictly enforce landscape + fullscreen while true (e.g. during active play). */
  enforceFullscreen: boolean;
  /** Called whenever play becomes blocked or unblocked by orientation/fullscreen state. */
  onBlockedChange?: (blocked: boolean) => void;
  /** Allow returning to menu from the gate overlay when blocked during a match. */
  onExitToMenu?: () => void;
}

export function LandscapeFullscreenGate({
  enforceFullscreen,
  onBlockedChange,
  onExitToMenu,
}: LandscapeFullscreenGateProps) {
  const [isLandscape, setIsLandscape] = useState<boolean>(() => isLandscapeViewport());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isFullscreenActive());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fsSupported] = useState<boolean>(() => isFullscreenSupported());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sync = () => {
      setIsLandscape(isLandscapeViewport());
      setIsFullscreen(isFullscreenActive());
    };
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    return () => {
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
    };
  }, []);

  const needsLandscape = !isLandscape;
  const needsFullscreen = enforceFullscreen && !isFullscreen;
  const blocked = needsLandscape || needsFullscreen;

  useEffect(() => {
    onBlockedChange?.(blocked);
  }, [blocked, onBlockedChange]);

  if (!blocked) return null;

  const handleEnter = async () => {
    setBusy(true);
    setErrorMsg(null);
    const res = await enterFullscreenAndLandscape();
    setIsFullscreen(res.fullscreenOk || isFullscreenActive());
    setIsLandscape(isLandscapeViewport());
    if (!res.fullscreenOk && res.error) {
      setErrorMsg(res.error);
    }
    setBusy(false);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-y-auto bg-[#06090d] px-5 py-4 text-center select-none"
      role="dialog"
      aria-modal="true"
      aria-label={needsLandscape ? 'Rotate device to landscape mode' : 'Enter fullscreen mode to play'}
    >
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(16,185,129,0.12),transparent_60%)]" />

      <div className="relative z-10 flex max-w-md flex-col items-center">
        <div className="mb-3 sm:mb-5 flex h-14 w-14 sm:h-20 sm:w-20 items-center justify-center rounded-2xl border border-emerald-400/35 bg-[#0c1614]">
          {needsLandscape ? (
            <Smartphone className="h-7 w-7 sm:h-10 sm:w-10 text-emerald-400 animate-rotate-landscape" />
          ) : (
            <Maximize2 className="h-7 w-7 sm:h-10 sm:w-10 text-emerald-400" />
          )}
        </div>

        <img
          src="/assets/aistudio/download_710d65f3.jpeg"
          alt="VFX Football Logo"
          referrerPolicy="no-referrer"
          className="mb-2 h-12 w-12 sm:h-14 sm:w-14 rounded-xl object-cover border border-white/15 shadow-lg"
        />

        <div className="font-mono text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-400">
          VFX FOOTBALL
        </div>

        <h2 className="mt-1.5 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
          {needsLandscape ? 'Landscape Mode Required' : 'Fullscreen Required'}
        </h2>

        <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
          {needsLandscape
            ? 'Please rotate your device sideways to play. VFX Football is designed exclusively for fullscreen landscape gameplay.'
            : 'VFX Football can only be played in fullscreen landscape mode. Tap below to lock fullscreen and return to the pitch.'}
        </p>

        <div className="mt-4 sm:mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            onClick={handleEnter}
            disabled={busy}
            className="flex items-center gap-2 rounded-sm bg-emerald-500 px-6 py-3 text-sm font-bold text-[#04120c] hover:bg-emerald-400 disabled:opacity-60 transition-colors"
          >
            <Maximize2 className="h-4 w-4" />
            <span>
              {busy
                ? 'Entering Fullscreen…'
                : needsLandscape
                  ? 'Enable Fullscreen & Landscape'
                  : 'Enter Fullscreen'}
            </span>
          </button>

          {onExitToMenu && (
            <button
              onClick={onExitToMenu}
              className="rounded-sm border border-white/20 bg-[#10161f] px-5 py-3 text-sm font-medium text-slate-200 hover:bg-[#192330] transition-colors"
            >
              Back to Menu
            </button>
          )}
        </div>

        {errorMsg && (
          <p className="mt-4 max-w-sm rounded-sm border border-amber-400/35 bg-[#1e1608] px-3.5 py-2 text-xs text-amber-200">
            {errorMsg}
          </p>
        )}

        {!fsSupported && !errorMsg && (
          <p className="mt-4 text-xs text-slate-400">
            If your device does not support web fullscreen, open this app directly in a mobile browser and rotate horizontally.
          </p>
        )}
      </div>
    </div>
  );
}
