import { useEffect, useRef, useState } from 'react';
import { Bot, Lock, Send, Sparkles, X } from 'lucide-react';
import { apiUrl } from '../utils/apiBase';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  restricted?: boolean;
  error?: boolean;
}

interface GameAiModalProps {
  onClose: () => void;
}

const QUICK_PROMPTS = [
  'Tell me about Christmas Era 2026!',
  'Explain all 18 stadiums',
  'Best tactics to win matches?',
  'How does Custom Jersey Maker work?',
  'How do I rank up players?',
];

export function GameAiModal({ onClose }: GameAiModalProps) {
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Welcome! I am the VFX Football AI Coach. Ask me anything about controls, tactics, formations, Ultimate Team cards, custom jerseys, stadiums, live events, Career Mode, or online multiplayer.',
    },
  ]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, loading]);

  const sendQuestion = async (raw: string) => {
    const text = raw.trim();
    if (!text || loading) return;
    setDraft('');
    const userMsg: ChatMsg = { id: `u-${Date.now()}`, role: 'user', text };
    const historyPayload = messages
      .filter((m) => !m.error)
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/ai-coach'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, history: historyPayload }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        reply?: string;
        restricted?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            error: true,
            text: data.error || 'AI Coach could not answer right now. Please try again.',
          },
        ]);
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          restricted: Boolean(data.restricted),
          text: data.reply || 'No response received.',
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          error: true,
          text: 'Could not reach the AI Coach server. Check your connection and try again.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="VFX Football AI Coach"
        className="flex h-[84dvh] max-h-[650px] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-emerald-400/50 bg-[#081210] shadow-2xl"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0b1a16] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-sm border border-emerald-400/50 bg-emerald-500/15">
              <Bot className="h-4 w-4 text-emerald-300" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white leading-none">
                VFX AI Coach
              </h2>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-mono text-emerald-300">
                <Sparkles className="h-3 w-3" />
                <span>Full Game Knowledge</span>
                <span className="text-white/25">·</span>
                <span className="flex items-center gap-1 text-amber-300">
                  <Lock className="h-2.5 w-2.5" />
                  Promo Codes Restricted
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 rounded-sm border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/12"
            aria-label="Close AI Coach"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Quick Ask Chips */}
        <div className="flex shrink-0 flex-wrap gap-1.5 border-b border-white/10 bg-[#091512] px-4 py-2">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void sendQuestion(q)}
              className="rounded-sm border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-45"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
          {messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
              <div className="mb-0.5 text-[10px] font-mono text-slate-400">
                {m.role === 'user' ? 'YOU' : m.restricted ? 'AI COACH · RESTRICTED' : 'AI COACH'}
              </div>
              <div
                className={`max-w-[85%] rounded-sm px-3.5 py-2 text-xs leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'border border-emerald-400/45 bg-emerald-500/20 text-white'
                    : m.error
                      ? 'border border-rose-400/45 bg-rose-500/15 text-rose-200'
                      : m.restricted
                        ? 'border border-amber-400/45 bg-amber-500/15 text-amber-100'
                        : 'border border-white/12 bg-[#10201c] text-slate-100'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-start">
              <div className="rounded-sm border border-emerald-400/30 bg-[#10201c] px-3.5 py-2 text-xs text-emerald-300">
                Thinking...
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(draft);
          }}
          className="flex shrink-0 gap-2 border-t border-white/10 bg-[#0b1a16] p-3"
        >
          <input
            type="text"
            maxLength={600}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask about tactics, controls, squads, jerseys, stadiums, or events..."
            className="flex-1 rounded-sm border border-white/18 bg-[#0f221d] px-3.5 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim() || loading}
            className="flex items-center gap-1.5 rounded-sm bg-emerald-500 px-4 py-2 text-xs font-bold text-[#04120c] hover:bg-emerald-400 disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
}
