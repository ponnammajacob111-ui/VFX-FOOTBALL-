import { useEffect } from 'react';
import { Copyright, ShieldCheck, X } from 'lucide-react';

interface PrivacyPolicyModalProps {
  onClose: () => void;
}

export function PrivacyPolicyModal({ onClose }: PrivacyPolicyModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Privacy Policy and Copyright"
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-white/20 bg-[#0b1116] shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0b1116] px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 className="font-display text-2xl font-extrabold text-white leading-none">
              Privacy Policy &amp; Legal
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-sm border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-white/30 hover:bg-white/12 hover:text-white transition-colors"
            aria-label="Close privacy policy"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 space-y-4 text-xs leading-relaxed text-slate-300">
          <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
            Last Updated: December 23, 2026
          </div>

          <section className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-white">1. Information We Collect</h3>
            <p>
              VFX Football is playable without signing in. If you choose to create a VFX Football account (email and password) or sign in with Google, we store your display name, email address (kept private to your account), generated Friend Code, squad &amp; currency progress, friends list, and chat messages using Firebase Authentication and Cloud Firestore.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-white">2. Local Device Storage</h3>
            <p>
              Your offline squad progress, redeemed promo codes, objectives, career data, and graphics preferences are saved directly inside your browser&apos;s <span className="font-mono text-slate-200">localStorage</span> so you can keep playing immediately without an account.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-white">3. Online Matches &amp; Voice Chat</h3>
            <p>
              Online 1v1 matches synchronize gameplay state through a live WebSocket server. Optional voice chat uses peer-to-peer WebRTC audio and only requests microphone access when you explicitly join a voice call during a match. Voice audio is never recorded or stored.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-white">4. Chat &amp; Community Safety</h3>
            <p>
              Messages sent in the Global Lobby chat are visible to signed-in players. Direct messages are restricted strictly to the two participating accounts. Please keep chats respectful and do not share sensitive personal information.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-display text-lg font-bold text-white">5. Your Controls &amp; Choices</h3>
            <p>
              You can sign out at any time from the Account &amp; Cloud Saving menu, remove friends from your list, and export or import your own local save backups. To clear offline data, clear site storage in your browser settings. We do not sell your personal information to third parties.
            </p>
          </section>

          <section className="rounded-sm border border-white/10 bg-[#080d11] p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-white">
              <Copyright className="h-4 w-4 text-amber-300" />
              <span>Copyright &amp; Notice</span>
            </div>
            <p className="text-slate-300">
              © 2026 VFX Football. All rights reserved. Original game engine, visuals, interface, and audio design are protected by copyright. Any real-world player names, club names, or national references are used for fan gameplay illustration only and remain the property of their respective owners.
            </p>
          </section>
        </div>

        <div className="shrink-0 border-t border-white/10 bg-[#091014] px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-sm border border-white/15 bg-[#152026] py-2 text-xs font-bold text-slate-100 hover:border-white/30 hover:bg-[#1e2d36] transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
