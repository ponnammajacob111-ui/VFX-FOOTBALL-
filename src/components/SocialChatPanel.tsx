import { useEffect, useRef, useState } from 'react';
import { Globe, MessageSquare, Send, Swords, Trash2, UserPlus, Users, X } from 'lucide-react';
import {
  addFriendByCode,
  listFriends,
  removeFriend,
  sendFriendMessage,
  sendGlobalMessage,
  subscribeFriendMessages,
  subscribeGlobalChat,
  type CloudChatMessage,
  type CloudUserProfile,
  type FriendEntry,
} from '../game/firebase';
import type { NetChatMessage } from '../game/netTypes';

interface SocialChatPanelProps {
  initialTab?: 'global' | 'room' | 'friends';
  cloudProfile: CloudUserProfile | null;
  guestName: string;
  clubCode: string;
  roomCode: string | null;
  wsGlobalMsgs: NetChatMessage[];
  wsRoomMsgs: NetChatMessage[];
  onSendWsChat: (scope: 'global' | 'room', text: string, senderName: string) => void;
  onMessageSent: () => void;
  onOpenAccount: () => void;
  onClose: () => void;
}

export function SocialChatPanel({
  initialTab = 'global',
  cloudProfile,
  guestName,
  clubCode,
  roomCode,
  wsGlobalMsgs,
  wsRoomMsgs,
  onSendWsChat,
  onMessageSent,
  onOpenAccount,
  onClose,
}: SocialChatPanelProps) {
  const [tab, setTab] = useState<'global' | 'room' | 'friends'>(
    initialTab === 'room' && !roomCode ? 'global' : initialTab,
  );
  const [draft, setDraft] = useState('');
  const [cloudGlobalMsgs, setCloudGlobalMsgs] = useState<CloudChatMessage[]>([]);
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [selectedFriend, setSelectedFriend] = useState<FriendEntry | null>(null);
  const [friendMsgs, setFriendMsgs] = useState<CloudChatMessage[]>([]);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [friendNotice, setFriendNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const displayName = cloudProfile?.displayName || guestName || 'Player';

  // Subscribe to Firestore global chat when signed in with Firebase
  useEffect(() => {
    if (!cloudProfile) {
      setCloudGlobalMsgs([]);
      return;
    }
    const unsub = subscribeGlobalChat((msgs) => {
      setCloudGlobalMsgs(msgs);
    });
    return () => unsub();
  }, [cloudProfile]);

  // Load friend list when signed in
  useEffect(() => {
    if (!cloudProfile) {
      setFriends([]);
      setSelectedFriend(null);
      return;
    }
    let alive = true;
    listFriends(cloudProfile.userId)
      .then((rows) => {
        if (alive) setFriends(rows);
      })
      .catch(() => {
        if (alive) setFriendNotice({ ok: false, text: 'Could not load friends list.' });
      });
    return () => {
      alive = false;
    };
  }, [cloudProfile]);

  // Subscribe to active 1-to-1 friend DM thread
  useEffect(() => {
    if (!cloudProfile || !selectedFriend) {
      setFriendMsgs([]);
      return;
    }
    const unsub = subscribeFriendMessages(cloudProfile.userId, selectedFriend.friendId, (msgs) => {
      setFriendMsgs(msgs);
    });
    return () => unsub();
  }, [cloudProfile, selectedFriend]);

  // Scroll to bottom on new messages
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [tab, cloudGlobalMsgs.length, wsGlobalMsgs.length, wsRoomMsgs.length, friendMsgs.length]);

  const activeMessages =
    tab === 'room'
      ? wsRoomMsgs.map((m) => ({
          id: m.id,
          senderName: m.senderName,
          text: m.text,
          isSelf: m.senderName === displayName,
          isAdmin: m.senderRole === 'admin',
          timeMs: m.ts,
          badge: m.senderRole === 'global' ? m.clubCode : m.senderRole.toUpperCase(),
        }))
      : tab === 'friends'
        ? friendMsgs.map((m) => ({
            id: m.id,
            senderName: m.senderName,
            text: m.text,
            isSelf: m.senderId === cloudProfile?.userId,
            isAdmin: false,
            timeMs: m.createdAtMs,
            badge: m.clubCode,
          }))
        : cloudProfile
          ? cloudGlobalMsgs.map((m) => ({
              id: m.id,
              senderName: m.senderName,
              text: m.text,
              isSelf: m.senderId === cloudProfile.userId,
              isAdmin: false,
              timeMs: m.createdAtMs,
              badge: m.clubCode,
            }))
          : wsGlobalMsgs.map((m) => ({
              id: m.id,
              senderName: m.senderName,
              text: m.text,
              isSelf: m.senderName === displayName,
              isAdmin: m.senderRole === 'admin',
              timeMs: m.ts,
              badge: m.senderRole === 'admin' ? 'ADMIN' : undefined,
            }));

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setDraft('');
    setSending(true);
    try {
      if (tab === 'room' && roomCode) {
        onSendWsChat('room', text, displayName);
        onMessageSent();
      } else if (tab === 'global') {
        if (cloudProfile) {
          await sendGlobalMessage(cloudProfile.userId, displayName, text, clubCode);
        } else {
          onSendWsChat('global', text, displayName);
        }
        onMessageSent();
      } else if (tab === 'friends' && cloudProfile && selectedFriend) {
        await sendFriendMessage(cloudProfile.userId, displayName, selectedFriend.friendId, text, clubCode);
        onMessageSent();
      }
    } catch {
      setFriendNotice({ ok: false, text: 'Failed to send message.' });
    } finally {
      setSending(false);
    }
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloudProfile) return;
    setFriendNotice(null);
    try {
      const res = await addFriendByCode(cloudProfile.userId, friendCodeInput);
      setFriendNotice({ ok: res.ok, text: res.message });
      if (res.ok && res.friend) {
        setFriendCodeInput('');
        setFriends((prev) =>
          prev.some((f) => f.friendId === res.friend!.friendId) ? prev : [...prev, res.friend!],
        );
        setSelectedFriend(res.friend);
      }
    } catch {
      setFriendNotice({ ok: false, text: 'Could not look up friend code.' });
    }
  };

  const handleRemoveFriend = async (friendId: string) => {
    if (!cloudProfile) return;
    try {
      await removeFriend(cloudProfile.userId, friendId);
      setFriends((prev) => prev.filter((f) => f.friendId !== friendId));
      if (selectedFriend?.friendId === friendId) setSelectedFriend(null);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-3 sm:p-5">
      <div className="flex h-[84dvh] max-h-[640px] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-cyan-400/40 bg-[#0a1116] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0d161d] px-4 py-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-cyan-300" />
            <h2 className="font-display text-2xl font-extrabold text-white leading-none">
              Social &amp; Chat
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-sm p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close chat panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 border-b border-white/10 bg-[#0b1318] px-3 py-2">
          <button
            onClick={() => setTab('global')}
            className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'global'
                ? 'bg-emerald-500 text-[#04120c]'
                : 'bg-[#121e26] text-slate-300 hover:text-white'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Global Lobby</span>
          </button>
          <button
            disabled={!roomCode}
            onClick={() => setTab('room')}
            className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 ${
              tab === 'room'
                ? 'bg-amber-400 text-[#181002]'
                : 'bg-[#121e26] text-slate-300 hover:text-white'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            <span>Match {roomCode ? `(${roomCode})` : ''}</span>
          </button>
          <button
            onClick={() => setTab('friends')}
            className={`flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'friends'
                ? 'bg-cyan-400 text-[#041016]'
                : 'bg-[#121e26] text-slate-300 hover:text-white'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Friends ({friends.length})</span>
          </button>
        </div>

        {/* Main Content */}
        {tab === 'friends' && !cloudProfile ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center space-y-3">
            <Users className="h-10 w-10 text-cyan-400/70" />
            <div className="font-display text-2xl font-bold text-white">Sign In for Friend Chat</div>
            <p className="max-w-sm text-xs text-slate-400">
              Sign in with your VFX Football account or Google to get your personal Friend Code, add friends, and send private messages that persist across devices.
            </p>
            <button
              onClick={onOpenAccount}
              className="rounded-sm bg-emerald-500 px-5 py-2 text-xs font-bold text-[#04120c] hover:bg-emerald-400"
            >
              Open Account Sign-In
            </button>
          </div>
        ) : tab === 'friends' ? (
          <div className="flex flex-1 overflow-hidden">
            {/* Left Friend Sidebar */}
            <div className="w-48 sm:w-56 shrink-0 flex flex-col border-r border-white/10 bg-[#080e12]">
              <form onSubmit={(e) => void handleAddFriend(e)} className="border-b border-white/10 p-2.5 space-y-1.5">
                <div className="text-[10px] font-mono text-slate-400">ADD BY FRIEND CODE</div>
                <div className="flex gap-1">
                  <input
                    type="text"
                    maxLength={8}
                    value={friendCodeInput}
                    onChange={(e) => setFriendCodeInput(e.target.value.toUpperCase())}
                    placeholder="ABC123"
                    className="min-w-0 flex-1 rounded-sm border border-white/15 bg-[#0f181f] px-2 py-1 font-mono text-xs text-white uppercase focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="flex items-center justify-center rounded-sm bg-cyan-400 px-2 py-1 text-[#041016] hover:bg-cyan-300"
                    title="Add Friend"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                  </button>
                </div>
                {friendNotice && (
                  <div className={`text-[10px] ${friendNotice.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {friendNotice.text}
                  </div>
                )}
              </form>

              <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
                {friends.length === 0 ? (
                  <div className="p-3 text-center text-[11px] text-slate-500">
                    Share your code <span className="font-mono text-amber-300">{cloudProfile?.friendCode}</span> or enter a friend&apos;s code above.
                  </div>
                ) : (
                  friends.map((f) => {
                    const active = selectedFriend?.friendId === f.friendId;
                    return (
                      <div
                        key={f.friendId}
                        className={`group flex items-center justify-between rounded-sm px-2.5 py-2 cursor-pointer transition-colors ${
                          active ? 'bg-cyan-500/20 border border-cyan-400/50' : 'hover:bg-white/5 border border-transparent'
                        }`}
                        onClick={() => setSelectedFriend(f)}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{f.displayName}</div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            {f.teamName} · {f.ovr} OVR
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            void handleRemoveFriend(f.friendId);
                          }}
                          className="hidden group-hover:flex p-1 text-slate-500 hover:text-rose-400"
                          title="Remove Friend"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right DM Messages */}
            <div className="flex flex-1 flex-col overflow-hidden">
              {selectedFriend ? (
                <>
                  <div className="border-b border-white/10 bg-[#0d161d] px-3 py-2 text-xs font-semibold text-white">
                    Chat with <span className="text-cyan-300">{selectedFriend.displayName}</span>
                    <span className="ml-2 font-mono text-[10px] text-slate-400">{selectedFriend.teamName}</span>
                  </div>
                  <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2">
                    {activeMessages.length === 0 ? (
                      <div className="py-10 text-center text-xs text-slate-500">
                        Say hi to {selectedFriend.displayName} to start the conversation!
                      </div>
                    ) : (
                      activeMessages.map((m) => (
                        <div key={m.id} className={`flex flex-col ${m.isSelf ? 'items-end' : 'items-start'}`}>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-0.5">
                            <span className="font-semibold text-slate-300">{m.senderName}</span>
                            {m.badge && <span className="font-mono text-[9px] text-cyan-300">[{m.badge}]</span>}
                          </div>
                          <div
                            className={`max-w-[82%] rounded-sm px-3 py-1.5 text-xs ${
                              m.isSelf
                                ? 'bg-cyan-500/25 border border-cyan-400/40 text-white'
                                : 'bg-[#141f28] border border-white/10 text-slate-200'
                            }`}
                          >
                            {m.text}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <form onSubmit={(e) => void handleSend(e)} className="flex gap-2 border-t border-white/10 bg-[#0b1318] p-2.5">
                    <input
                      type="text"
                      maxLength={350}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={`Message ${selectedFriend.displayName}...`}
                      className="flex-1 rounded-sm border border-white/15 bg-[#101a21] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim() || sending}
                      className="flex items-center gap-1 rounded-sm bg-cyan-400 px-3.5 py-2 text-xs font-bold text-[#041016] hover:bg-cyan-300 disabled:opacity-40"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send</span>
                    </button>
                  </form>
                </>
              ) : (
                <div className="flex flex-1 items-center justify-center p-6 text-center text-xs text-slate-500">
                  Select a friend or add one by Friend Code to start chatting.
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Global or Match Room Chat */
          <>
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
              {activeMessages.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  {tab === 'room'
                    ? 'No messages in this match room yet. Say GG or call a rematch!'
                    : 'No messages yet. Say hello to the VFX Football lobby!'}
                </div>
              ) : (
                activeMessages.map((m) => (
                  <div key={m.id} className={`flex flex-col ${m.isSelf && !m.isAdmin ? 'items-end' : 'items-start'}`}>
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-0.5">
                      <span className={`font-semibold ${m.isAdmin ? 'text-amber-300' : 'text-slate-300'}`}>
                        {m.senderName}
                      </span>
                      {m.badge && (
                        <span
                          className={`font-mono text-[9px] font-bold ${
                            m.isAdmin ? 'rounded-sm bg-amber-400/20 px-1 text-amber-300' : 'text-amber-300'
                          }`}
                        >
                          [{m.badge}]
                        </span>
                      )}
                    </div>
                    <div
                      className={`max-w-[82%] rounded-sm px-3 py-1.5 text-xs ${
                        m.isAdmin
                          ? 'bg-gradient-to-r from-rose-500/22 to-amber-500/22 border border-amber-400/55 text-amber-100 font-medium'
                          : m.isSelf
                            ? 'bg-emerald-500/22 border border-emerald-400/40 text-white'
                            : 'bg-[#141f28] border border-white/10 text-slate-200'
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={(e) => void handleSend(e)} className="flex gap-2 border-t border-white/10 bg-[#0b1318] p-2.5">
              <input
                type="text"
                maxLength={280}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={tab === 'room' ? 'Send a message to opponent...' : 'Message the global lobby...'}
                className="flex-1 rounded-sm border border-white/15 bg-[#101a21] px-3 py-2 text-xs text-white focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                className="flex items-center gap-1 rounded-sm bg-emerald-500 px-3.5 py-2 text-xs font-bold text-[#04120c] hover:bg-emerald-400 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
