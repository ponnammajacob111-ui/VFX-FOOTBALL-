import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        title="Install VFX Football as a standalone offline app"
        className="flex h-7 items-center gap-1 rounded-sm border border-cyan-400/55 bg-[#08202a]/92 px-2 text-[11px] font-semibold text-cyan-200 hover:bg-[#0d3342] transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5 text-cyan-300" />
        <span className="hidden lg:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title="Install VFX Football on iPhone or iPad"
          className="flex h-7 items-center gap-1 rounded-sm border border-cyan-400/55 bg-[#08202a]/92 px-2 text-[11px] font-semibold text-cyan-200 hover:bg-[#0d3342] transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-3.5 w-3.5 text-cyan-300" />
          <span className="hidden lg:inline">Install App</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4">
            <div className="w-full max-w-sm rounded-md border border-cyan-400/40 bg-[#0b1218] p-5 text-slate-100 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/aistudio/download_710d65f3.jpeg"
                    alt="VFX Football Logo"
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 rounded-lg object-cover border border-white/20"
                  />
                  <div>
                    <h3 className="font-display text-xl font-bold leading-none text-white">
                      Install VFX Football
                    </h3>
                    <p className="mt-1 text-[11px] text-cyan-300">
                      Fullscreen standalone app with offline caching
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-7 w-7 items-center justify-center rounded-sm border border-white/15 bg-white/5 text-slate-300 hover:text-white"
                  aria-label="Close install guide"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <ol className="mt-4 space-y-2.5 text-xs text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 font-mono text-[10px] font-bold text-cyan-300">
                    1
                  </span>
                  <span>
                    Tap the <strong className="text-white">Share</strong> button{' '}
                    <Share className="inline h-3.5 w-3.5 text-cyan-300 align-text-bottom" /> in Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500/20 font-mono text-[10px] font-bold text-cyan-300">
                    2
                  </span>
                  <span>
                    Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 font-mono text-[10px] font-bold text-emerald-300">
                    3
                  </span>
                  <span>
                    Launch from your home screen — game files stay cached locally so offline matches, Career Mode, and Training work without a browser bar.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-sm bg-cyan-500 py-2 text-xs font-bold text-[#041218] hover:bg-cyan-400 transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
