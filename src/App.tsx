import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Bot, CloudRain, Coins, CreditCard, Crown, Dumbbell, Gauge, Gift, Globe, Maximize2, Minimize2, Moon, Play, RotateCcw, Star, Sun, Sunset, Swords, Trophy, Users, Volume2, VolumeX, X } from 'lucide-react';
import {
  applyRoundResults,
  clearCareer,
  createNewCareer,
  loadCareer,
} from './career/careerStore';
import { AccountCloudModal } from './components/AccountCloudModal';
import { AdminCommandModal } from './components/AdminCommandModal';
import { CareerHub } from './components/CareerHub';
import { ClubCrest } from './components/ClubCrest';
import { CustomKitModal } from './components/CustomKitModal';
import { GameAiModal } from './components/GameAiModal';
import { GameLobby } from './components/GameLobby';
import { GameOptimiserModal } from './components/GameOptimiserModal';
import { LandscapeFullscreenGate } from './components/LandscapeFullscreenGate';
import { LegendsEventModal } from './components/LegendsEventModal';
import { LiveModesHub } from './components/LiveModesHub';
import { MatchHud } from './components/MatchHud';
import { MultiplayerLobby } from './components/MultiplayerLobby';
import { ObjectivesModal } from './components/ObjectivesModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlayerShop } from './components/PlayerShop';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { PromoCodeModal } from './components/PromoCodeModal';
import { SocialChatPanel } from './components/SocialChatPanel';
import { StadiumPicker } from './components/StadiumPicker';
import { SurpriseCodePopup } from './components/SurpriseCodePopup';
import { UltimateTeamHub } from './components/UltimateTeamHub';
import { WorldClubPicker } from './components/WorldClubPicker';
import { WorldsGameHub } from './components/WorldsGameHub';
import { apiUrl } from './utils/apiBase';
import {
  enterFullscreenAndLandscape,
  isFullscreenActive,
  toggleFullscreenAndLandscape,
} from './utils/displayMode';
import { createLeagueClubs, getClubRating } from './game/data';
import { MatchEngine } from './game/engine';
import {
  ensureUserProfileAndCode,
  loadProgressFromCloud,
  saveProgressToCloud,
  sendResetPasswordEmail,
  signInWithEmail,
  signInWithGooglePopup,
  signOutFirebase,
  signUpWithEmail,
  subscribeAuth,
  testFirestoreConnection,
  type CloudUserProfile,
} from './game/firebase';
import {
  applyCustomKitToClub,
  applyMatchRewardsToFC27,
  canShowSurprisePopupThisWeek,
  DEFAULT_CUSTOM_KIT,
  getNextAutoStadiumId,
  getOwnedUTCards,
  getTeamRatingFromCards,
  hydrateFC27FromCloud,
  loadFC27State,
  markSurprisePopupShown,
  progressChatQuest,
  PROMO_CODE_HINTS,
  saveFC27State,
  serializeFC27ForCloud,
  type FC27State,
} from './game/fc27Store';
import {
  ALL_EVENT_STAGES,
  type EventMilestoneDef,
  type EventStageDef,
} from './game/events';
import { getDefaultStadiumForClub, WORLD_STADIUMS } from './game/stadiums';
import { loadGraphicsSettings, type GraphicsSettings } from './game/graphicsSettings';
import { MultiplayerClient } from './game/netClient';
import type { NetChatMessage, NetRoomInfo, NetRoomSummary } from './game/netTypes';
import { VoiceChatManager, type VoiceStateSnapshot } from './game/voiceChat';
import { ALL_WORLD_TEAMS, buildUltimateTeamClub, WORLD_CLUBS, type WorldClub } from './game/worldData';
import type {
  AppScreen,
  CameraPreset,
  CareerState,
  DifficultyLevel,
  Fixture,
  MatchConfig,
  MatchHudSnapshot,
  MatchStats,
  PlayStyleId,
  TrainingDrillId,
  WeatherMode,
} from './game/types';

const DEFAULT_HUD: MatchHudSnapshot = {
  phase: 'kickoff',
  matchClock: 0,
  stoppageTime: 2,
  half: 1,
  homeScore: 0,
  awayScore: 0,
  homePossession: 50,
  controlledName: '—',
  controlledNumber: 0,
  controlledStamina: 100,
  hasBall: false,
  shotCharge: 0,
  bannerTitle: null,
  bannerSubtitle: null,
  bannerTone: null,
  cameraPreset: 'broadcast',
  weather: 'night',
  muted: false,
  fpsSpeedHint: 'GPU',
  isBotVsBot: false,
  botSpeed: 1,
  botActionLabel: null,
  homeStyle: 'balanced',
  awayStyle: 'balanced',
  radar: [],
};

const DEFAULT_VOICE_STATE: VoiceStateSnapshot = {
  status: 'off',
  micMuted: false,
  remoteJoined: false,
  remoteMuted: false,
  localSpeaking: false,
  remoteSpeaking: false,
  errorMsg: null,
};

const DIFFICULTIES: Array<{ id: DifficultyLevel; label: string }> = [
  { id: 'amateur', label: 'Amateur' },
  { id: 'semi-pro', label: 'Semi-Pro' },
  { id: 'professional', label: 'Professional' },
  { id: 'world-class', label: 'World Class' },
  { id: 'legendary', label: 'Legendary' },
];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MatchEngine | null>(null);
  const activeMatchRef = useRef<MatchConfig | null>(null);
  const careerRef = useRef<CareerState | null>(null);
  const fc27Ref = useRef<FC27State | null>(null);

  const [screen, setScreen] = useState<AppScreen>('title');
  const [career, setCareer] = useState<CareerState | null>(() => loadCareer());
  const [fc27, setFc27] = useState<FC27State>(() => loadFC27State());
  const [lastRewardBanner, setLastRewardBanner] = useState<{ coins: number; credits: number; ratingDelta: number } | null>(null);
  const [hud, setHud] = useState<MatchHudSnapshot>(DEFAULT_HUD);
  const [lastStats, setLastStats] = useState<MatchStats | null>(null);
  const [lastMatchConfig, setLastMatchConfig] = useState<MatchConfig | null>(null);
  const [showcaseWeather, setShowcaseWeather] = useState<WeatherMode>('snow');
  const [webglLost, setWebglLost] = useState(false);
  const [optimiserOpen, setOptimiserOpen] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [eventOpen, setEventOpen] = useState(false);
  const [kitModalOpen, setKitModalOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [adminSetupOpen, setAdminSetupOpen] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminNeedsSetup, setAdminNeedsSetup] = useState(false);
  const [adminRooms, setAdminRooms] = useState<NetRoomSummary[]>([]);
  const [adminNotice, setAdminNotice] = useState<string | null>(null);
  const adminNoticeTimerRef = useRef<number>(0);
  const adminTokenRef = useRef<string | null>(null);
  const [lobbyStadiumId, setLobbyStadiumId] = useState<string>(() => {
    const initial = loadFC27State();
    const idx = initial.stadiumCycleIndex ?? 0;
    if (idx === 0) return 'north-pole-arena';
    return WORLD_STADIUMS[idx % WORLD_STADIUMS.length]?.id ?? 'north-pole-arena';
  });
  const [surpriseDrop, setSurpriseDrop] = useState<{ code: string; label: string } | null>(null);
  const [objectivesOpen, setObjectivesOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [cloudProfile, setCloudProfile] = useState<CloudUserProfile | null>(null);
  const [cloudStatus, setCloudStatus] = useState<'idle' | 'saving' | 'saved' | 'loading' | 'error'>('idle');
  const [lastCloudSyncMs, setLastCloudSyncMs] = useState<number | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [wsGlobalMsgs, setWsGlobalMsgs] = useState<NetChatMessage[]>([]);
  const [wsRoomMsgs, setWsRoomMsgs] = useState<NetChatMessage[]>([]);
  const authProviderHintRef = useRef<'email' | 'google'>('email');
  const authDisplayNameHintRef = useRef<string | undefined>(undefined);
  const skipNextAutoSaveRef = useRef(false);
  const autoSaveTimerRef = useRef<number>(0);
  const [gfxSettings, setGfxSettings] = useState<GraphicsSettings>(() => loadGraphicsSettings());
  const [trainClubId, setTrainClubId] = useState('ll-realmadrid');
  const [trainDrill, setTrainDrill] = useState<TrainingDrillId>('finishing');
  const [trainWeather, setTrainWeather] = useState<WeatherMode>('day');
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isFullscreenActive());

  useEffect(() => {
    const syncFs = () => setIsFullscreen(isFullscreenActive());
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
    };
  }, []);

  // Clubs & Ultimate Team XI
  const baseClubs = useMemo(() => createLeagueClubs(), []);
  const worldClubs = useMemo(() => ALL_WORLD_TEAMS, []);
  const utClub = useMemo(
    () =>
      applyCustomKitToClub(
        buildUltimateTeamClub(getOwnedUTCards(fc27), fc27.lineupCardIds, fc27.teamName),
        fc27.customKit,
      ),
    [fc27],
  );
  const allMatchClubs = useMemo<WorldClub[]>(() => [utClub, ...worldClubs], [utClub, worldClubs]);

  // Quick match setup state (default: Real Madrid vs Liverpool!)
  const [qmHomeId, setQmHomeId] = useState('ll-realmadrid');
  const [qmAwayId, setQmAwayId] = useState('pl-liverpool');
  const [qmWeather, setQmWeather] = useState<WeatherMode>('night');
  const [qmDifficulty, setQmDifficulty] = useState<DifficultyLevel>('professional');
  const [qmMinutes, setQmMinutes] = useState(6);
  const [qmStadiumId, setQmStadiumId] = useState('bernabeu');
  const [qmCamera, setQmCamera] = useState<CameraPreset>('broadcast');
  const [qmFormation, setQmFormation] = useState<'4-3-3' | 'club'>('4-3-3');

  // Bot Mode setup state
  const [botFlavor, setBotFlavor] = useState<'ai-vs-ai' | 'user-vs-bot'>('ai-vs-ai');
  const [botHomeId, setBotHomeId] = useState(baseClubs[0].id);
  const [botAwayId, setBotAwayId] = useState(baseClubs[1].id);
  const [botHomeStyle, setBotHomeStyle] = useState<PlayStyleId>('possession');
  const [botAwayStyle, setBotAwayStyle] = useState<PlayStyleId>('counter');
  const [botDifficulty, setBotDifficulty] = useState<DifficultyLevel>('world-class');
  const [botSpeed, setBotSpeed] = useState<1 | 1.5 | 2>(1);
  const [botWeather, setBotWeather] = useState<WeatherMode>('night');
  const [botMinutes, setBotMinutes] = useState(6);
  const [botStadiumId, setBotStadiumId] = useState('wembley');
  const [trainStadiumId, setTrainStadiumId] = useState('anfield');

  // Career creation state
  const [newManagerName, setNewManagerName] = useState('Alex Mercer');
  const [newClubId, setNewClubId] = useState(baseClubs[0].id);
  const [newDifficulty, setNewDifficulty] = useState<DifficultyLevel>('professional');
  const [newMatchMins, setNewMatchMins] = useState(6);

  // Multiplayer WebSocket & WebRTC Voice state
  const netClientRef = useRef<MultiplayerClient | null>(null);
  const netRoomRef = useRef<NetRoomInfo | null>(null);
  const voiceRef = useRef<VoiceChatManager | null>(null);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected'>('disconnected');
  const [netRoom, setNetRoom] = useState<NetRoomInfo | null>(null);
  const [openRooms, setOpenRooms] = useState<NetRoomSummary[]>([]);
  const [netError, setNetError] = useState<string | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceStateSnapshot>(DEFAULT_VOICE_STATE);

  useEffect(() => {
    careerRef.current = career;
  }, [career]);

  useEffect(() => {
    fc27Ref.current = fc27;
  }, [fc27]);

  useEffect(() => {
    netRoomRef.current = netRoom;
  }, [netRoom]);

  useEffect(() => {
    adminTokenRef.current = adminToken;
  }, [adminToken]);

  // Verify Firestore connectivity & check server-side admin setup status on mount
  useEffect(() => {
    void testFirestoreConnection();
    fetch(apiUrl('/api/admin/status'))
      .then((r) => r.json())
      .then((d: { configured?: boolean; claimed?: boolean }) => {
        setAdminNeedsSetup(!d.configured && !d.claimed);
      })
      .catch(() => {
        // leave default
      });
  }, []);

  const showAdminNotice = useCallback((msg: string) => {
    setAdminNotice(msg);
    window.clearTimeout(adminNoticeTimerRef.current);
    adminNoticeTimerRef.current = window.setTimeout(() => {
      setAdminNotice(null);
    }, 6500);
  }, []);

  const handleToggleAutoStadium = useCallback((enabled?: boolean) => {
    const cur = fc27Ref.current;
    if (!cur) return;
    const nextVal = typeof enabled === 'boolean' ? enabled : !cur.autoStadium;
    const next: FC27State = {
      ...cur,
      autoStadium: nextVal,
      updatedAtMs: Date.now(),
    };
    saveFC27State(next);
    setFc27(next);
    fc27Ref.current = next;
  }, []);

  const handleNextLobbyStadium = useCallback(() => {
    const cur = fc27Ref.current;
    const curIdx = cur?.stadiumCycleIndex ?? 0;
    const { stadiumId, nextIndex } = getNextAutoStadiumId(curIdx);
    setLobbyStadiumId(stadiumId);
    engineRef.current?.setShowcaseStadium(stadiumId);
    if (cur) {
      const next: FC27State = {
        ...cur,
        stadiumCycleIndex: nextIndex,
        updatedAtMs: Date.now(),
      };
      saveFC27State(next);
      setFc27(next);
      fc27Ref.current = next;
    }
  }, []);

  const handleSwitchLobbyStadium = useCallback((stadiumId: string) => {
    setLobbyStadiumId(stadiumId);
    engineRef.current?.setShowcaseStadium(stadiumId);
    const idx = WORLD_STADIUMS.findIndex((s) => s.id === stadiumId);
    const cur = fc27Ref.current;
    if (cur && idx >= 0) {
      const next: FC27State = {
        ...cur,
        stadiumCycleIndex: idx,
        updatedAtMs: Date.now(),
      };
      saveFC27State(next);
      setFc27(next);
      fc27Ref.current = next;
    }
  }, []);

  const pickMatchStadium = useCallback((fallbackId: string) => {
    const cur = fc27Ref.current;
    if (!cur?.autoStadium) return fallbackId;
    const { stadiumId, nextIndex } = getNextAutoStadiumId(cur.stadiumCycleIndex ?? 0);
    setLobbyStadiumId(stadiumId);
    const next: FC27State = {
      ...cur,
      stadiumCycleIndex: nextIndex,
      updatedAtMs: Date.now(),
    };
    saveFC27State(next);
    setFc27(next);
    fc27Ref.current = next;
    return stadiumId;
  }, []);

  // Auto Stadium Changer interval while on the main lobby screen
  useEffect(() => {
    if (screen !== 'title' || !fc27.autoStadium) return;
    const id = window.setInterval(() => {
      handleNextLobbyStadium();
    }, 35000);
    return () => window.clearInterval(id);
  }, [screen, fc27.autoStadium, handleNextLobbyStadium]);

  // Surprise Promo Code Drop scheduler (STRICT 1 time per week!)
  const triggerSurpriseDrop = useCallback(() => {
    const cur = fc27Ref.current;
    if (!cur) return false;
    if (!canShowSurprisePopupThisWeek(cur)) return false;
    const redeemed = cur.redeemedPromoCodes ?? [];
    const remaining = PROMO_CODE_HINTS.filter((p) => !redeemed.includes(p.code));
    if (remaining.length === 0) return false;
    const chosen = remaining[Math.floor(Math.random() * remaining.length)];
    const updated = markSurprisePopupShown(cur);
    setFc27(updated);
    fc27Ref.current = updated;
    setSurpriseDrop(chosen);
    return true;
  }, []);

  const anyOverlayOpen =
    optimiserOpen ||
    promoOpen ||
    privacyOpen ||
    eventOpen ||
    kitModalOpen ||
    aiModalOpen ||
    adminModalOpen ||
    adminSetupOpen ||
    objectivesOpen ||
    chatOpen ||
    accountOpen;
  const surpriseTimerRef = useRef<number>(0);

  const isInMatch = screen === 'match';

  useEffect(() => {
    if (surpriseDrop || anyOverlayOpen || isInMatch) {
      return;
    }
    if (fc27Ref.current && !canShowSurprisePopupThisWeek(fc27Ref.current)) {
      return;
    }
    const delay = 40000 + Math.random() * 50000;
    window.clearTimeout(surpriseTimerRef.current);
    surpriseTimerRef.current = window.setTimeout(() => {
      triggerSurpriseDrop();
    }, delay);

    return () => window.clearTimeout(surpriseTimerRef.current);
  }, [isInMatch, anyOverlayOpen, surpriseDrop, triggerSurpriseDrop]);

  // Bonus post-match chance (still strictly capped at 1 time per week!)
  useEffect(() => {
    if (screen !== 'post-match' || surpriseDrop || anyOverlayOpen) return;
    if (fc27Ref.current && !canShowSurprisePopupThisWeek(fc27Ref.current)) return;
    if (Math.random() > 0.5) return;
    const t = window.setTimeout(() => {
      triggerSurpriseDrop();
    }, 1800);
    return () => window.clearTimeout(t);
  }, [screen, surpriseDrop, anyOverlayOpen, triggerSurpriseDrop]);

  // Subscribe to Firebase Auth & hydrate profile + cloud save
  useEffect(() => {
    const unsub = subscribeAuth((user) => {
      if (!user) {
        setCloudProfile(null);
        return;
      }
      const providerId = user.providerData[0]?.providerId ?? '';
      const provider: 'email' | 'google' =
        providerId.includes('google') ? 'google' : providerId === 'password' ? 'email' : authProviderHintRef.current;

      const cur = fc27Ref.current ?? loadFC27State();
      const cards = getOwnedUTCards(cur);
      const ovr = getTeamRatingFromCards(cards, cur.lineupCardIds, cur.cardRanks);
      const nameHint = authDisplayNameHintRef.current;
      authDisplayNameHintRef.current = undefined;

      ensureUserProfileAndCode(user, provider, cur.teamName, ovr, nameHint)
        .then(async (profile) => {
          setCloudProfile(profile);
          setCloudError(null);
          setCloudStatus('loading');
          try {
            const cloudDoc = await loadProgressFromCloud(user.uid);
            if (cloudDoc) {
              const hydrated = hydrateFC27FromCloud(cloudDoc);
              const localState = fc27Ref.current;
              const cloudTime = hydrated?.updatedAtMs ?? 0;
              const localTime = localState?.updatedAtMs ?? 0;
              const cloudRicher = hydrated && localState && hydrated.ownedCardIds.length > localState.ownedCardIds.length;
              if (hydrated && (cloudTime > localTime || cloudRicher)) {
                skipNextAutoSaveRef.current = true;
                saveFC27State(hydrated);
                setFc27(hydrated);
                fc27Ref.current = hydrated;
                setLastCloudSyncMs(Date.now());
              }
            } else if (localStorage.getItem('vfx_football_fc27_v1') && fc27Ref.current) {
              await saveProgressToCloud(user.uid, serializeFC27ForCloud(fc27Ref.current));
              setLastCloudSyncMs(Date.now());
            }
            setCloudStatus('saved');
          } catch {
            setCloudStatus('error');
          }
        })
        .catch(() => {
          setCloudError('Could not initialize your cloud profile.');
        });
    });
    return () => unsub();
  }, []);

  // Debounced auto cloud save whenever progress updates while signed in
  useEffect(() => {
    if (!cloudProfile) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }
    window.clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = window.setTimeout(() => {
      setCloudStatus('saving');
      saveProgressToCloud(cloudProfile.userId, serializeFC27ForCloud(fc27))
        .then(() => {
          setCloudStatus('saved');
          setLastCloudSyncMs(Date.now());
          setCloudError(null);
        })
        .catch(() => {
          setCloudStatus('error');
          setCloudError('Auto-save failed. Check connection.');
        });
    }, 2500);
    return () => window.clearTimeout(autoSaveTimerRef.current);
  }, [fc27, cloudProfile]);

  const handleSignInEmail = useCallback(async (email: string, password: string) => {
    authProviderHintRef.current = 'email';
    authDisplayNameHintRef.current = undefined;
    await signInWithEmail(email, password);
  }, []);

  const handleSignUpEmail = useCallback(async (displayName: string, email: string, password: string) => {
    authProviderHintRef.current = 'email';
    authDisplayNameHintRef.current = displayName;
    await signUpWithEmail(displayName, email, password);
  }, []);

  const handleResetPassword = useCallback(async (email: string) => {
    await sendResetPasswordEmail(email);
  }, []);

  const handleSignInGoogle = useCallback(async () => {
    authProviderHintRef.current = 'google';
    authDisplayNameHintRef.current = undefined;
    await signInWithGooglePopup();
  }, []);

  const handleSignOutAll = useCallback(async () => {
    try {
      await signOutFirebase();
    } catch {
      // ignore
    }
    setCloudProfile(null);
    setCloudStatus('idle');
    setCloudError(null);
  }, []);

  const handleManualCloudSave = useCallback(async () => {
    if (!cloudProfile) return;
    setCloudStatus('saving');
    setCloudError(null);
    try {
      await saveProgressToCloud(cloudProfile.userId, serializeFC27ForCloud(fc27Ref.current ?? fc27));
      setLastCloudSyncMs(Date.now());
      setCloudStatus('saved');
    } catch {
      setCloudStatus('error');
      setCloudError('Could not save progress to cloud.');
    }
  }, [cloudProfile, fc27]);

  const handleManualCloudLoad = useCallback(async () => {
    if (!cloudProfile) return;
    setCloudStatus('loading');
    setCloudError(null);
    try {
      const docData = await loadProgressFromCloud(cloudProfile.userId);
      if (!docData) {
        setCloudStatus('idle');
        setCloudError('No cloud save found yet. Tap Save to Cloud first!');
        return;
      }
      const hydrated = hydrateFC27FromCloud(docData);
      if (!hydrated) {
        setCloudStatus('error');
        setCloudError('Cloud save could not be parsed.');
        return;
      }
      skipNextAutoSaveRef.current = true;
      saveFC27State(hydrated);
      setFc27(hydrated);
      fc27Ref.current = hydrated;
      setLastCloudSyncMs(Date.now());
      setCloudStatus('saved');
    } catch {
      setCloudStatus('error');
      setCloudError('Could not restore cloud save.');
    }
  }, [cloudProfile]);

  const handleMessageSentQuest = useCallback(() => {
    if (!fc27Ref.current) return;
    const next = progressChatQuest(fc27Ref.current);
    if (next !== fc27Ref.current) {
      setFc27(next);
      fc27Ref.current = next;
    }
  }, []);

  // Initialize Three.js WebGL Engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new MatchEngine(
      mount,
      (snap) => setHud(snap),
      (stats) => {
        setLastStats(stats);
        const cfg = activeMatchRef.current;
        if (cfg?.isCareerMatch && cfg.fixtureId && careerRef.current) {
          const updated = applyRoundResults(careerRef.current, cfg.fixtureId, stats);
          setCareer(updated);
          careerRef.current = updated;
        }
        if (fc27Ref.current && cfg) {
          const userScored = cfg.isUserHome ? stats.homeScore : stats.awayScore;
          const oppScored = cfg.isUserHome ? stats.awayScore : stats.homeScore;
          const reward = applyMatchRewardsToFC27(fc27Ref.current, {
            userScored,
            oppScored,
            mode: cfg.fc27Mode ?? 'quick',
            tournamentMatchId: cfg.tournamentMatchId,
            isUserHome: cfg.isUserHome,
          });
          let finalState = reward.next;
          let bonusCoins = 0;
          let bonusCredits = 0;

          if (cfg.fc27Mode === 'event' && cfg.eventStageId && userScored > oppScored) {
            const stage = ALL_EVENT_STAGES.find((s) => s.id === cfg.eventStageId);
            if (stage) {
              const prevWins = finalState.eventWins ?? [];
              const firstClear = !prevWins.includes(stage.id);
              const ownedSet = new Set(finalState.ownedCardIds);
              if (firstClear && stage.bonusCardId) ownedSet.add(stage.bonusCardId);
              bonusCoins = firstClear ? stage.rewardCoins : Math.round(stage.rewardCoins * 0.25);
              bonusCredits = firstClear ? stage.rewardCredits : Math.round(stage.rewardCredits * 0.25);
              const bonusGems = firstClear ? stage.rewardGems : 15;
              finalState = {
                ...finalState,
                coins: finalState.coins + bonusCoins,
                credits: finalState.credits + bonusCredits,
                gems: finalState.gems + bonusGems,
                ownedCardIds: [...ownedSet],
                eventWins: firstClear ? [...prevWins, stage.id] : prevWins,
                updatedAtMs: Date.now(),
              };
              saveFC27State(finalState);
            }
          }

          setFc27(finalState);
          fc27Ref.current = finalState;
          setLastRewardBanner({
            coins: reward.coinsEarned + bonusCoins,
            credits: reward.creditsEarned + bonusCredits,
            ratingDelta: reward.ratingDelta,
          });
        }
        window.setTimeout(() => {
          setScreen('post-match');
        }, 1600);
      },
      () => setWebglLost(true),
    );
    engineRef.current = engine;
    engine.startShowcase('snow', lobbyStadiumId);

    const unlockOnGesture = () => {
      engine.unlockAndStartMusic();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { once: true });
    window.addEventListener('keydown', unlockOnGesture, { once: true });

    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
      voiceRef.current?.dispose();
      voiceRef.current = null;
      netClientRef.current?.dispose();
      netClientRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Trigger Victory Song & Audience Cheering when post-match screen opens with a winner
  useEffect(() => {
    if (screen === 'post-match' && lastStats && lastStats.homeScore !== lastStats.awayScore) {
      engineRef.current?.playVictoryAudio();
    } else if (screen !== 'post-match' && screen !== 'match') {
      engineRef.current?.stopVictoryAudio();
    }
  }, [screen, lastStats]);

  const launchMatch = useCallback((config: MatchConfig) => {
    // Request fullscreen + landscape lock inside the user's click gesture.
    void enterFullscreenAndLandscape();
    const kit = fc27Ref.current?.customKit;
    const decoratedConfig: MatchConfig =
      kit?.enabled && kit.applyToAllModes && !config.isOnline
        ? {
            ...config,
            homeClub: applyCustomKitToClub(config.homeClub, kit, true),
          }
        : config;
    activeMatchRef.current = decoratedConfig;
    setLastMatchConfig(decoratedConfig);
    setLastStats(null);
    setScreen('match');
    engineRef.current?.startMatch(decoratedConfig);
  }, []);

  const gatePausedRef = useRef(false);
  const gateTimerRef = useRef<number>(0);

  const handleGateBlockedChange = useCallback((blocked: boolean) => {
    window.clearTimeout(gateTimerRef.current);
    const cfg = activeMatchRef.current;
    if (!cfg || cfg.isOnline) {
      gatePausedRef.current = false;
      return;
    }
    if (blocked) {
      gateTimerRef.current = window.setTimeout(() => {
        if (activeMatchRef.current && !activeMatchRef.current.isOnline) {
          gatePausedRef.current = true;
          engineRef.current?.setPaused(true);
        }
      }, 350);
    } else if (gatePausedRef.current) {
      gatePausedRef.current = false;
      engineRef.current?.setPaused(false);
    }
  }, []);

  const ensureVoiceManager = useCallback(() => {
    if (voiceRef.current) {
      voiceRef.current.setSendSignal((sig) => {
        netClientRef.current?.sendRtcSignal(sig);
      });
      return voiceRef.current;
    }
    const vm = new VoiceChatManager(
      (sig) => {
        netClientRef.current?.sendRtcSignal(sig);
      },
      (snap) => setVoiceState(snap),
    );
    voiceRef.current = vm;
    return vm;
  }, []);

  const handleJoinVoice = useCallback(() => {
    const role = netRoomRef.current?.role ?? activeMatchRef.current?.onlineRole ?? 'home';
    if (role === 'spectator') return;
    void ensureVoiceManager().joinCall(role);
  }, [ensureVoiceManager]);

  const handleToggleVoiceMute = useCallback(() => {
    voiceRef.current?.toggleMute();
  }, []);

  const handleLeaveVoice = useCallback(() => {
    voiceRef.current?.leaveCall(true);
  }, []);

  const ensureNetClient = useCallback(() => {
    if (netClientRef.current) return netClientRef.current;
    const client = new MultiplayerClient({
      onStatus: (st) => setWsStatus(st),
      onRoomJoined: (room) => {
        setNetError(null);
        setNetRoom(room);
        netRoomRef.current = room;
        setWsRoomMsgs([]);
        if (room.role !== 'spectator') {
          ensureVoiceManager().setRole(room.role);
        }
        client.requestChatHistory('room');
      },
      onRoomUpdate: (room) => {
        setNetRoom(room);
        netRoomRef.current = room;
        if (room.role !== 'spectator') {
          ensureVoiceManager().setRole(room.role);
        }
      },
      onRoomError: (msg) => {
        setNetError(msg);
      },
      onRoomsList: (rooms) => {
        setOpenRooms(rooms);
      },
      onAdminRoomsList: (rooms) => {
        setAdminRooms(rooms);
      },
      onAdminNotice: (msg) => {
        showAdminNotice(msg);
      },
      onChat: (scope, msg) => {
        if (scope === 'room') {
          setWsRoomMsgs((prev) => [...prev.slice(-49), msg]);
        } else {
          setWsGlobalMsgs((prev) => [...prev.slice(-49), msg]);
        }
      },
      onChatHistory: (scope, messages) => {
        if (scope === 'room') {
          setWsRoomMsgs(messages.slice(-50));
        } else {
          setWsGlobalMsgs(messages.slice(-50));
        }
      },
      onMatchStart: (room, initial) => {
        setNetRoom(room);
        netRoomRef.current = room;
        if (room.role !== 'spectator') {
          ensureVoiceManager().setRole(room.role);
        }
        setNetError(null);
        setAdminModalOpen(false);
        const rawHome = allMatchClubs.find((c) => c.id === room.homeClubId) ?? baseClubs.find((c) => c.id === room.homeClubId) ?? WORLD_CLUBS[0];
        const rawAway = allMatchClubs.find((c) => c.id === room.awayClubId && c.id !== rawHome.id) ?? baseClubs.find((c) => c.id === room.awayClubId) ?? WORLD_CLUBS[6];
        const homeClub = { ...rawHome, formation: room.formation };
        const awayClub = { ...rawAway, formation: room.formation };
        engineRef.current?.attachNetClient(client);
        launchMatch({
          homeClub,
          awayClub,
          weather: room.weather,
          difficulty: 'professional',
          durationSeconds: room.durationSeconds,
          isCareerMatch: false,
          cameraPreset: 'broadcast',
          isUserHome: room.role === 'home',
          isOnline: true,
          onlineRole: room.role,
          isAdminSpectator: room.role === 'spectator',
          roomCode: room.code,
          fc27Mode: 'online',
        });
        engineRef.current?.applyServerSnapshot(initial);
      },
      onState: (snap) => {
        engineRef.current?.applyServerSnapshot(snap);
      },
      onFx: (ev) => {
        engineRef.current?.applyServerFx(ev);
      },
      onMatchEnd: (stats) => {
        setLastStats(stats);
        if (fc27Ref.current && activeMatchRef.current && !activeMatchRef.current.isAdminSpectator) {
          const cfg = activeMatchRef.current;
          const reward = applyMatchRewardsToFC27(fc27Ref.current, {
            userScored: cfg.isUserHome ? stats.homeScore : stats.awayScore,
            oppScored: cfg.isUserHome ? stats.awayScore : stats.homeScore,
            mode: 'online',
          });
          setFc27(reward.next);
          fc27Ref.current = reward.next;
          setLastRewardBanner({ coins: reward.coinsEarned, credits: reward.creditsEarned, ratingDelta: reward.ratingDelta });
        }
        window.setTimeout(() => {
          setScreen('post-match');
        }, 1200);
      },
      onRtcSignal: (from, signal) => {
        void ensureVoiceManager().handleSignal(from, signal);
      },
      onOpponentLeft: (msg) => {
        setNetError(msg);
        setNetRoom(null);
        netRoomRef.current = null;
        setWsRoomMsgs([]);
        voiceRef.current?.resetRoom(false);
        engineRef.current?.attachNetClient(null);
        setScreen(adminTokenRef.current ? 'title' : 'multiplayer');
        engineRef.current?.startShowcase('night', lobbyStadiumId);
      },
    });
    netClientRef.current = client;
    return client;
  }, [allMatchClubs, baseClubs, ensureVoiceManager, launchMatch, lobbyStadiumId, showAdminNotice]);

  const handleRefreshAdminRooms = useCallback(() => {
    const token = adminTokenRef.current;
    if (!token) return;
    ensureNetClient().adminListRooms(token);
  }, [ensureNetClient]);

  const handleAdminActivated = useCallback(
    (token: string) => {
      setAdminToken(token);
      adminTokenRef.current = token;
      setAdminNeedsSetup(false);
      setAdminSetupOpen(false);
      setPromoOpen(false);
      setAdminModalOpen(true);
      showAdminNotice('Admin Command Mode active — full lobby & live match controls unlocked!');
      ensureNetClient().adminListRooms(token);
    },
    [ensureNetClient, showAdminNotice],
  );

  const handleAdminLogout = useCallback(async () => {
    const token = adminTokenRef.current;
    if (token) {
      try {
        await fetch(apiUrl('/api/admin/logout'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // ignore network error
      }
    }
    setAdminToken(null);
    adminTokenRef.current = null;
    setAdminRooms([]);
    setAdminModalOpen(false);
    showAdminNotice('Exited Admin Command Mode.');
  }, [showAdminNotice]);

  // Keep admin rooms list reasonably fresh while admin mode is active
  useEffect(() => {
    if (!adminToken) return;
    handleRefreshAdminRooms();
    const t = window.setInterval(() => {
      handleRefreshAdminRooms();
    }, 6000);
    return () => window.clearInterval(t);
  }, [adminToken, handleRefreshAdminRooms]);

  const handleOpenChat = useCallback(() => {
    const client = ensureNetClient();
    client.requestChatHistory('global');
    if (netRoomRef.current) {
      client.requestChatHistory('room');
    }
    setChatOpen(true);
  }, [ensureNetClient]);

  const handleSendWsChat = useCallback(
    (scope: 'global' | 'room', text: string, senderName: string) => {
      ensureNetClient().sendChat(scope, text, senderName);
    },
    [ensureNetClient],
  );

  const handleOpenMultiplayer = () => {
    setNetError(null);
    const client = ensureNetClient();
    client.listRooms();
    setScreen('multiplayer');
  };

  const handleRefreshRooms = useCallback(() => {
    netClientRef.current?.listRooms();
  }, []);

  const handleStartLocal2P = (
    homeClubId: string,
    awayClubId: string,
    formation: '4-3-3' | '2-3-1',
    weather: WeatherMode,
    durationSeconds: number,
  ) => {
    const rawHome = allMatchClubs.find((c) => c.id === homeClubId) ?? WORLD_CLUBS[0];
    const rawAway = allMatchClubs.find((c) => c.id === awayClubId && c.id !== rawHome.id) ?? WORLD_CLUBS[6];
    launchMatch({
      homeClub: { ...rawHome, formation },
      awayClub: { ...rawAway, formation },
      weather,
      difficulty: 'professional',
      durationSeconds,
      isCareerMatch: false,
      cameraPreset: 'broadcast',
      isUserHome: true,
      isLocal2P: true,
      fc27Mode: 'quick',
    });
  };

  const handleQuickKickoff = () => {
    const baseHome = allMatchClubs.find((c) => c.id === qmHomeId) ?? WORLD_CLUBS[6];
    const baseAway = allMatchClubs.find((c) => c.id === qmAwayId && c.id !== baseHome.id) ?? WORLD_CLUBS[0];
    const homeClub = qmFormation === '4-3-3' ? { ...baseHome, formation: '4-3-3' as const } : baseHome;
    const awayClub = qmFormation === '4-3-3' ? { ...baseAway, formation: '4-3-3' as const } : baseAway;
    launchMatch({
      homeClub,
      awayClub,
      weather: qmWeather,
      difficulty: qmDifficulty,
      durationSeconds: qmMinutes * 60,
      isCareerMatch: false,
      cameraPreset: qmCamera,
      isUserHome: true,
      isBotVsBot: false,
      stadiumId: pickMatchStadium(qmStadiumId),
      fc27Mode: 'quick',
    });
  };

  const handleLaunchRivals = (flavor: 'h2h' | 'vs-attack' | 'manager') => {
    const oppPool = WORLD_CLUBS.filter((c) => c.category !== 'isl');
    const opp = oppPool[Math.floor(Math.random() * oppPool.length)];
    launchMatch({
      homeClub: { ...utClub, formation: '4-3-3' },
      awayClub: { ...opp, formation: '4-3-3' },
      weather: flavor === 'vs-attack' ? 'golden' : 'night',
      difficulty: flavor === 'manager' ? 'world-class' : 'professional',
      durationSeconds: flavor === 'vs-attack' ? 180 : 300,
      isCareerMatch: false,
      cameraPreset: 'broadcast',
      isUserHome: true,
      isBotVsBot: flavor === 'manager',
      botSpeed: flavor === 'manager' ? 1.5 : 1,
      isVSAttack: flavor === 'vs-attack',
      stadiumId: pickMatchStadium(getDefaultStadiumForClub(opp.id).id),
      fc27Mode: flavor === 'vs-attack' ? 'vs-attack' : flavor === 'manager' ? 'manager' : 'rivals',
    });
  };

  const handlePlayEventStage = (stage: EventStageDef) => {
    const opp = allMatchClubs.find((c) => c.id === stage.opponentClubId) ?? WORLD_CLUBS[0];
    setEventOpen(false);
    launchMatch({
      homeClub: { ...utClub, formation: '4-3-3' },
      awayClub: { ...opp, formation: '4-3-3' },
      weather: stage.weather,
      difficulty: stage.difficulty,
      durationSeconds: stage.durationSeconds,
      isCareerMatch: false,
      cameraPreset: 'broadcast',
      isUserHome: true,
      stadiumId: stage.stadiumId,
      fc27Mode: 'event',
      eventStageId: stage.id,
    });
  };

  const handleClaimEventMilestone = (milestone: EventMilestoneDef) => {
    const cur = fc27Ref.current ?? fc27;
    const wins = cur.eventWins ?? [];
    const claimed = cur.eventClaimed ?? [];
    if (claimed.includes(milestone.id) || wins.length < milestone.winsRequired) return;
    const ownedSet = new Set(cur.ownedCardIds);
    if (milestone.cardId) ownedSet.add(milestone.cardId);
    const next: FC27State = {
      ...cur,
      coins: cur.coins + milestone.coins,
      credits: cur.credits + milestone.credits,
      gems: cur.gems + milestone.gems,
      ownedCardIds: [...ownedSet],
      eventClaimed: [...claimed, milestone.id],
      updatedAtMs: Date.now(),
    };
    saveFC27State(next);
    setFc27(next);
    fc27Ref.current = next;
  };

  const handleStartBotMode = () => {
    const homeClub = baseClubs.find((c) => c.id === botHomeId) ?? baseClubs[0];
    const awayClub = baseClubs.find((c) => c.id === botAwayId && c.id !== homeClub.id) ?? baseClubs[1];
    launchMatch({
      homeClub,
      awayClub,
      weather: botWeather,
      difficulty: botDifficulty,
      durationSeconds: botMinutes * 60,
      isCareerMatch: false,
      cameraPreset: 'broadcast',
      isUserHome: true,
      isBotVsBot: botFlavor === 'ai-vs-ai',
      botSpeed,
      homeBotStyle: botHomeStyle,
      awayBotStyle: botAwayStyle,
      stadiumId: pickMatchStadium(botStadiumId),
    });
  };

  const handleCreateCareer = () => {
    const created = createNewCareer(newManagerName, newClubId, newDifficulty, newMatchMins);
    setCareer(created);
    setScreen('career-hub');
  };

  const handlePlayCareerFixture = (fixture: Fixture) => {
    if (!career) return;
    const homeClub = career.clubs.find((c) => c.id === fixture.homeId)!;
    const awayClub = career.clubs.find((c) => c.id === fixture.awayId)!;
    launchMatch({
      homeClub,
      awayClub,
      weather: fixture.weather,
      difficulty: career.difficulty,
      durationSeconds: career.matchLengthMins * 60,
      isCareerMatch: true,
      fixtureId: fixture.id,
      cameraPreset: 'broadcast',
      isUserHome: homeClub.id === career.clubId,
      stadiumId: getDefaultStadiumForClub(homeClub.id).id,
    });
  };

  const handleSimulateCareerFixture = (fixture: Fixture) => {
    if (!career) return;
    const updated = applyRoundResults(career, fixture.id);
    setCareer(updated);
  };

  const handleExitToTitle = () => {
    setScreen('title');
    engineRef.current?.startShowcase(showcaseWeather, lobbyStadiumId);
  };

  const handleShowcaseWeather = (w: WeatherMode) => {
    setShowcaseWeather(w);
    engineRef.current?.setWeather(w);
  };

  const handleApplyGfx = (next: GraphicsSettings) => {
    setGfxSettings(next);
    engineRef.current?.applyGraphicsSettings(next);
  };

  const handleStartTraining = () => {
    const club = allMatchClubs.find((c) => c.id === trainClubId) ?? WORLD_CLUBS[6];
    const opp = WORLD_CLUBS.find((c) => c.id !== club.id) ?? WORLD_CLUBS[0];
    launchMatch({
      homeClub: { ...club, formation: '4-3-3' },
      awayClub: { ...opp, formation: '2-3-1' },
      weather: trainWeather,
      difficulty: 'semi-pro',
      durationSeconds: 480,
      isCareerMatch: false,
      cameraPreset: 'broadcast',
      isUserHome: true,
      isTraining: true,
      trainingDrill: trainDrill,
      stadiumId: pickMatchStadium(trainStadiumId),
      fc27Mode: 'training',
    });
  };

  const showCanvas = screen === 'title' || screen === 'match';

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#080b0e] text-[#f2f5f7]">
      {/* Dedicated Persistent WebGL Mount (never nested inside HUD trees) */}
      <div
        ref={canvasMountRef}
        className={`absolute inset-0 h-full w-full ${showCanvas ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
      />

      {webglLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#080b0e] p-6 text-center">
          <div>
            <h1 className="font-display text-4xl font-bold text-white">Graphics Context Interrupted</h1>
            <p className="mt-2 text-sm text-slate-400">Reload the page to reinitialize the 3D stadium engine.</p>
          </div>
        </div>
      )}

      {/* 1. GAME LOBBY OVER LIVE 3D STADIUM */}
      {screen === 'title' && (
        <GameLobby
          fc27={fc27}
          hasCareer={Boolean(career)}
          muted={hud.muted}
          isFullscreen={isFullscreen}
          weather={showcaseWeather}
          isAdmin={Boolean(adminToken)}
          liveRoomCount={adminRooms.length}
          currentStadiumId={lobbyStadiumId}
          autoStadium={Boolean(fc27.autoStadium)}
          onToggleAutoStadium={() => handleToggleAutoStadium()}
          onNextStadium={handleNextLobbyStadium}
          onChangeWeather={handleShowcaseWeather}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onToggleFullscreen={() => void toggleFullscreenAndLandscape()}
          onOpenPromo={() => setPromoOpen(true)}
          onOpenObjectives={() => setObjectivesOpen(true)}
          onOpenChat={handleOpenChat}
          onOpenAccount={() => setAccountOpen(true)}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          onOpenEvent={() => setEventOpen(true)}
          onOpenKitMaker={() => setKitModalOpen(true)}
          onOpenGameAi={() => setAiModalOpen(true)}
          onOpenAdminConsole={() => {
            handleRefreshAdminRooms();
            setAdminModalOpen(true);
          }}
          onExitAdmin={() => void handleAdminLogout()}
          isSignedIn={Boolean(cloudProfile)}
          onOpenOptimiser={() => setOptimiserOpen(true)}
          onQuickMatch={() => setScreen('quick-setup')}
          onOpenShop={() => setScreen('player-shop')}
          onOpenSquad={() => setScreen('ultimate-team')}
          onOpenWorlds={() => setScreen('worlds-game')}
          onOpenLiveHub={() => setScreen('live-hub')}
          onOpenMultiplayer={handleOpenMultiplayer}
          onOpenCareer={() => setScreen(career ? 'career-hub' : 'career-create')}
          onOpenBotMode={() => setScreen('bot-setup')}
          onOpenTraining={() => setScreen('training-setup')}
        />
      )}

      {/* 2. QUICK KICKOFF SETUP */}
      {screen === 'quick-setup' && (
        <div className="fixed inset-0 z-30 overflow-y-auto bg-[#080b0e] px-6 py-8">
          <div className="mx-auto max-w-4xl">
            <button
              onClick={handleExitToTitle}
              className="flex items-center gap-2 text-sm text-slate-400 hover:text-white mb-6"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Menu</span>
            </button>

            <h1 className="font-display text-5xl font-extrabold text-white">Quick Match</h1>
            <p className="mt-1 text-sm text-slate-400">
              Pick from Premier League, LALIGA EA SPORTS, Indian Super League (Mumbai City FC), 44 National Teams, or your Ultimate Team.
            </p>

            <div className="mt-7 grid grid-cols-1 md:grid-cols-2 gap-5">
              <WorldClubPicker
                title="Home Team (You)"
                accent="emerald"
                clubs={worldClubs}
                ultimateTeam={utClub}
                selectedId={qmHomeId}
                disabledId={qmAwayId}
                onSelect={(c) => {
                  setQmHomeId(c.id);
                  if (qmAwayId === c.id) setQmAwayId(worldClubs.find((x) => x.id !== c.id)!.id);
                }}
              />
              <WorldClubPicker
                title="Away Opponent"
                accent="amber"
                clubs={worldClubs}
                ultimateTeam={utClub}
                selectedId={qmAwayId}
                disabledId={qmHomeId}
                onSelect={(c) => setQmAwayId(c.id)}
              />
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 rounded-sm border border-white/10 bg-[#0d1218] p-5">
              <div>
                <div className="text-xs text-slate-400 mb-2">Formation</div>
                <select
                  value={qmFormation}
                  onChange={(e) => setQmFormation(e.target.value as '4-3-3' | 'club')}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  <option value="4-3-3">4-3-3 (11v11)</option>
                  <option value="club">Club Default (7v7)</option>
                </select>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-2">Lighting &amp; Weather</div>
                <select
                  value={qmWeather}
                  onChange={(e) => setQmWeather(e.target.value as WeatherMode)}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  <option value="day">Daylight (Coastal Sun)</option>
                  <option value="golden">Golden Sunset</option>
                  <option value="night">Night Floodlights</option>
                  <option value="rain">Rainy Storm</option>
                  <option value="snow">Christmas Snow (Aurora)</option>
                </select>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-2">Difficulty</div>
                <select
                  value={qmDifficulty}
                  onChange={(e) => setQmDifficulty(e.target.value as DifficultyLevel)}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d.id} value={d.id}>{d.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-2">Match Length</div>
                <select
                  value={qmMinutes}
                  onChange={(e) => setQmMinutes(Number(e.target.value))}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  <option value={4}>4 Minutes</option>
                  <option value={6}>6 Minutes (Standard)</option>
                  <option value={8}>8 Minutes</option>
                  <option value={10}>10 Minutes</option>
                  <option value={12}>12 Minutes (Full)</option>
                </select>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-2">Camera View</div>
                <select
                  value={qmCamera}
                  onChange={(e) => setQmCamera(e.target.value as CameraPreset)}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  <option value="broadcast">Broadcast TV</option>
                  <option value="pro">Pro Action</option>
                  <option value="dynamic">Dynamic Follow</option>
                  <option value="tactical">Tactical Top</option>
                </select>
              </div>
            </div>

            <div className="mt-5 rounded-sm border border-white/10 bg-[#0d1218] p-5">
              <StadiumPicker
                value={qmStadiumId}
                onChange={setQmStadiumId}
                autoStadium={Boolean(fc27.autoStadium)}
                onToggleAuto={handleToggleAutoStadium}
              />
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-end gap-3">
              <button
                onClick={handleOpenMultiplayer}
                className="flex items-center gap-2 rounded-sm border border-sky-400/40 bg-[#0c1a27] px-6 py-3 text-sm font-medium text-sky-200 hover:bg-[#13293d]"
              >
                <Users className="h-4 w-4" />
                <span>Invite Friend Online</span>
              </button>
              <button
                onClick={handleQuickKickoff}
                className="flex items-center gap-2 rounded-sm bg-emerald-500 px-8 py-3 text-sm font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Kick Off Match</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2B. REALISTIC BOT MODE SETUP */}
      {screen === 'bot-setup' && (
        <div className="fixed inset-0 z-30 overflow-y-auto bg-[#080b0e] px-6 py-8">
          <div className="mx-auto max-w-4xl">
            <button
              onClick={handleExitToTitle}
              className="flex items-center gap-2 text-sm text-slate-400 hover:text-white mb-6"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Menu</span>
            </button>

            <h1 className="font-display text-5xl font-extrabold text-white">Tactical Bot Mode</h1>
            <p className="mt-1 text-sm text-slate-400">
              Watch two smart AI clubs battle with lane-aware passing, finesse curls, and live tactics—or test yourself directly against World Class / Legendary bots.
            </p>

            {/* Mode Switch */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={() => setBotFlavor('ai-vs-ai')}
                className={`rounded-sm border p-4 text-left transition-colors ${
                  botFlavor === 'ai-vs-ai'
                    ? 'border-sky-400 bg-sky-500/12 text-white'
                    : 'border-white/10 bg-[#0d1218] text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="font-display text-2xl font-bold leading-none">Bot vs Bot (AI Broadcast)</div>
                <div className="mt-1.5 text-xs text-slate-400">
                  Direct both clubs live, adjust match speed up to 2x, switch cameras, or jump in at any second.
                </div>
              </button>
              <button
                onClick={() => setBotFlavor('user-vs-bot')}
                className={`rounded-sm border p-4 text-left transition-colors ${
                  botFlavor === 'user-vs-bot'
                    ? 'border-emerald-400 bg-emerald-500/12 text-white'
                    : 'border-white/10 bg-[#0d1218] text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="font-display text-2xl font-bold leading-none">You vs Smart Bot</div>
                <div className="mt-1.5 text-xs text-slate-400">
                  Challenge an opponent AI running custom Possession, Counter, or High Press tactics.
                </div>
              </button>
            </div>

            {/* Club & Tactics Selection */}
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-sm border border-white/10 bg-[#0d1218] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-emerald-400">
                    {botFlavor === 'ai-vs-ai' ? 'Home Bot Club' : 'Your Club'}
                  </span>
                  <select
                    value={botHomeStyle}
                    onChange={(e) => setBotHomeStyle(e.target.value as PlayStyleId)}
                    className="rounded-sm border border-white/15 bg-[#121922] px-2.5 py-1 text-xs text-white"
                  >
                    <option value="possession">Possession</option>
                    <option value="counter">Counter-Attack</option>
                    <option value="press">High Press</option>
                    <option value="balanced">Balanced</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {baseClubs.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setBotHomeId(c.id);
                        if (botAwayId === c.id) setBotAwayId(baseClubs.find((x) => x.id !== c.id)!.id);
                      }}
                      className={`flex items-center gap-2 p-2 rounded-sm border text-left transition-colors ${
                        botHomeId === c.id
                          ? 'border-emerald-500 bg-emerald-500/12 text-white'
                          : 'border-white/10 bg-[#121821] text-slate-300'
                      }`}
                    >
                      <ClubCrest club={c} size={26} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{c.shortName}</div>
                        <div className="text-[10px] font-mono text-slate-400">OVR {getClubRating(c)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-sm border border-white/10 bg-[#0d1218] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-sky-400">Away Bot Club</span>
                  <select
                    value={botAwayStyle}
                    onChange={(e) => setBotAwayStyle(e.target.value as PlayStyleId)}
                    className="rounded-sm border border-white/15 bg-[#121922] px-2.5 py-1 text-xs text-white"
                  >
                    <option value="counter">Counter-Attack</option>
                    <option value="possession">Possession</option>
                    <option value="press">High Press</option>
                    <option value="balanced">Balanced</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {baseClubs.map((c) => (
                    <button
                      key={c.id}
                      disabled={c.id === botHomeId}
                      onClick={() => setBotAwayId(c.id)}
                      className={`flex items-center gap-2 p-2 rounded-sm border text-left transition-colors disabled:opacity-30 ${
                        botAwayId === c.id
                          ? 'border-sky-400 bg-sky-500/12 text-white'
                          : 'border-white/10 bg-[#121821] text-slate-300'
                      }`}
                    >
                      <ClubCrest club={c} size={26} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{c.shortName}</div>
                        <div className="text-[10px] font-mono text-slate-400">OVR {getClubRating(c)}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-4 gap-4 rounded-sm border border-white/10 bg-[#0d1218] p-5">
              <div>
                <div className="text-xs text-slate-400 mb-2">Bot Intelligence Level</div>
                <select
                  value={botDifficulty}
                  onChange={(e) => setBotDifficulty(e.target.value as DifficultyLevel)}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d.id} value={d.id}>{d.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-2">Weather &amp; Lighting</div>
                <select
                  value={botWeather}
                  onChange={(e) => setBotWeather(e.target.value as WeatherMode)}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  <option value="day">Daylight (Coastal Sun)</option>
                  <option value="golden">Golden Sunset</option>
                  <option value="night">Night Floodlights</option>
                  <option value="rain">Rainy Storm</option>
                  <option value="snow">Christmas Snow (Aurora)</option>
                </select>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-2">Match Length</div>
                <select
                  value={botMinutes}
                  onChange={(e) => setBotMinutes(Number(e.target.value))}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  <option value={4}>4 Minutes</option>
                  <option value={6}>6 Minutes (Standard)</option>
                  <option value={8}>8 Minutes</option>
                  <option value={10}>10 Minutes</option>
                  <option value={12}>12 Minutes (Full)</option>
                </select>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-2">Sim Speed (AI Broadcast)</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {([1, 1.5, 2] as const).map((sp) => (
                    <button
                      key={sp}
                      onClick={() => setBotSpeed(sp)}
                      className={`py-2 rounded-sm text-xs font-mono font-semibold border ${
                        botSpeed === sp
                          ? 'bg-sky-500 border-sky-400 text-[#041016]'
                          : 'bg-[#121922] border-white/15 text-slate-300'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-sm border border-white/10 bg-[#0d1218] p-5">
              <StadiumPicker
                value={botStadiumId}
                onChange={setBotStadiumId}
                autoStadium={Boolean(fc27.autoStadium)}
                onToggleAuto={handleToggleAutoStadium}
              />
            </div>

            <div className="mt-7 flex justify-end">
              <button
                onClick={handleStartBotMode}
                className="flex items-center gap-2 rounded-sm bg-emerald-500 px-8 py-3 text-sm font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors"
              >
                <Bot className="h-4 w-4" />
                <span>{botFlavor === 'ai-vs-ai' ? 'Launch AI Broadcast Match' : 'Kick Off vs Smart Bot'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2C. MULTIPLAYER LOBBY (Online 1v1 WebSocket + Local 2-Player) */}
      {screen === 'multiplayer' && (
        <MultiplayerLobby
          clubs={allMatchClubs}
          wsStatus={wsStatus}
          room={netRoom}
          openRooms={openRooms}
          errorMsg={netError}
          onClearError={() => setNetError(null)}
          onRefreshRooms={handleRefreshRooms}
          onCreateRoom={(name, clubId, form, weather, dur) => {
            setNetError(null);
            ensureNetClient().createRoom(name, clubId, form, weather, dur);
          }}
          onJoinRoom={(code, name, awayClubId) => {
            setNetError(null);
            ensureNetClient().joinRoom(code, name, awayClubId);
          }}
          onUpdateRoom={(patch) => netClientRef.current?.updateRoom(patch)}
          onStartOnlineMatch={() => netClientRef.current?.startMatch()}
          onLeaveRoom={() => {
            voiceRef.current?.resetRoom(true);
            netClientRef.current?.leaveRoom();
            setNetRoom(null);
            netRoomRef.current = null;
            setWsRoomMsgs([]);
            engineRef.current?.attachNetClient(null);
          }}
          onStartLocal2P={handleStartLocal2P}
          voiceState={voiceState}
          onJoinVoice={handleJoinVoice}
          onToggleVoiceMute={handleToggleVoiceMute}
          onLeaveVoice={handleLeaveVoice}
          roomMsgs={wsRoomMsgs}
          onSendRoomChat={(text, senderName) => {
            handleSendWsChat('room', text, cloudProfile?.displayName || senderName);
            handleMessageSentQuest();
          }}
          onBack={handleExitToTitle}
        />
      )}

      {/* 3. CAREER CREATION */}
      {screen === 'career-create' && (
        <div className="fixed inset-0 z-30 overflow-y-auto bg-[#080b0e] px-6 py-8">
          <div className="mx-auto max-w-5xl">
            <button
              onClick={handleExitToTitle}
              className="flex items-center gap-2 text-sm text-slate-400 hover:text-white mb-6"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Menu</span>
            </button>

            <h1 className="font-display text-5xl font-extrabold text-white">New Manager Career</h1>
            <p className="mt-1 text-sm text-slate-400">
              Lead your club across a 22-round league season with transfers, training, youth prospects, and silverware.
            </p>

            <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-4 rounded-sm border border-white/10 bg-[#0d1218] p-5">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Manager Name</label>
                <input
                  type="text"
                  value={newManagerName}
                  onChange={(e) => setNewManagerName(e.target.value)}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">AI Difficulty</label>
                <select
                  value={newDifficulty}
                  onChange={(e) => setNewDifficulty(e.target.value as DifficultyLevel)}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  {DIFFICULTIES.map((d) => (
                    <option key={d.id} value={d.id}>{d.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">Match Length</label>
                <select
                  value={newMatchMins}
                  onChange={(e) => setNewMatchMins(Number(e.target.value))}
                  className="w-full rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  <option value={4}>4 Minutes</option>
                  <option value={6}>6 Minutes (Standard)</option>
                  <option value={8}>8 Minutes</option>
                  <option value={10}>10 Minutes</option>
                  <option value={12}>12 Minutes (Full)</option>
                </select>
              </div>
            </div>

            <div className="mt-7">
              <div className="text-sm font-medium text-white mb-3">Select Your Club</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {baseClubs.map((c) => {
                  const active = newClubId === c.id;
                  return (
                    <button
                      key={c.id}
                      onClick={() => setNewClubId(c.id)}
                      className={`flex items-start gap-3.5 rounded-sm border p-4 text-left transition-colors ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/12'
                          : 'border-white/10 bg-[#0d1218] hover:border-white/25'
                      }`}
                    >
                      <ClubCrest club={c} size={42} />
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-xl font-bold text-white leading-tight truncate">
                          {c.name}
                        </div>
                        <div className="mt-1 text-xs text-slate-400 tabular-nums">
                          OVR {getClubRating(c)} · €{c.budget}M · {c.city}
                        </div>
                        <div className="mt-1.5 text-[11px] text-emerald-400">{c.objective}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-8 flex justify-end">
              <button
                onClick={handleCreateCareer}
                className="flex items-center gap-2 rounded-sm bg-emerald-500 px-8 py-3 text-sm font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors"
              >
                <Trophy className="h-4 w-4" />
                <span>Sign Contract &amp; Enter Hub</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. CAREER HUB */}
      {screen === 'career-hub' && career && (
        <div className="fixed inset-0 z-30 overflow-y-auto bg-[#080b0e]">
          <CareerHub
            career={career}
            onUpdateCareer={setCareer}
            onPlayFixture={handlePlayCareerFixture}
            onSimulateFixture={handleSimulateCareerFixture}
            onExitToTitle={handleExitToTitle}
            onResetCareer={() => {
              clearCareer();
              setCareer(null);
              setScreen('career-create');
            }}
          />
        </div>
      )}

      {/* 4B. FOOTBALL ULTIMATE TEAM™ HUB */}
      {screen === 'ultimate-team' && (
        <UltimateTeamHub
          state={fc27}
          onUpdate={(next) => {
            setFc27(next);
            fc27Ref.current = next;
          }}
          onPlayWithUT={(club) => {
            const opp = WORLD_CLUBS.find((c) => c.id === 'll-realmadrid') ?? WORLD_CLUBS[0];
            launchMatch({
              homeClub: { ...club, formation: '4-3-3' },
              awayClub: { ...opp, formation: '4-3-3' },
              weather: 'night',
              difficulty: 'professional',
              durationSeconds: 300,
              isCareerMatch: false,
              cameraPreset: 'broadcast',
              isUserHome: true,
              stadiumId: getDefaultStadiumForClub(club.id).id,
              fc27Mode: 'quick',
            });
          }}
          onBack={handleExitToTitle}
        />
      )}

      {/* 4B-2. DEDICATED PLAYER SHOP */}
      {screen === 'player-shop' && (
        <PlayerShop
          state={fc27}
          onUpdate={(next) => {
            setFc27(next);
            fc27Ref.current = next;
          }}
          onOpenSquad={() => setScreen('ultimate-team')}
          onOpenPromo={() => setPromoOpen(true)}
          onBack={handleExitToTitle}
        />
      )}

      {/* 4C. THE WORLD'S GAME TOURNAMENT (44 NATIONS) */}
      {screen === 'worlds-game' && (
        <WorldsGameHub
          state={fc27}
          onUpdate={(next) => {
            setFc27(next);
            fc27Ref.current = next;
          }}
          onPlayMatch={(home, away, matchId, isUserHome) => {
            launchMatch({
              homeClub: { ...home, formation: '4-3-3' },
              awayClub: { ...away, formation: '4-3-3' },
              weather: 'night',
              difficulty: 'professional',
              durationSeconds: 300,
              isCareerMatch: false,
              cameraPreset: 'broadcast',
              isUserHome,
              stadiumId: getDefaultStadiumForClub(home.id).id,
              fc27Mode: 'tournament',
              tournamentMatchId: matchId,
            });
          }}
          onBack={handleExitToTitle}
        />
      )}

      {/* 4D. 2027 LIVE HUB (Rivals, Leagues, Daily Training, Quests, Extra Time) */}
      {screen === 'live-hub' && (
        <LiveModesHub
          state={fc27}
          onUpdate={(next) => {
            setFc27(next);
            fc27Ref.current = next;
          }}
          onLaunchRivals={handleLaunchRivals}
          onOpenOnlinePvP={handleOpenMultiplayer}
          onBack={handleExitToTitle}
        />
      )}

      {/* 4E. INTERACTIVE 3D TRAINING SESSION SETUP */}
      {screen === 'training-setup' && (
        <div className="fixed inset-0 z-30 overflow-y-auto bg-[#080b0e] px-6 py-8">
          <div className="mx-auto max-w-4xl">
            <button
              onClick={handleExitToTitle}
              className="flex items-center gap-2 text-sm text-slate-400 hover:text-white mb-6"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Menu</span>
            </button>

            <h1 className="font-display text-5xl font-extrabold text-white">Training Session</h1>
            <p className="mt-1 text-sm text-slate-400">
              Master curling shots, target corners, precision passing, and dribbling slalom under any sky condition.
            </p>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {([
                { id: 'finishing', title: 'Finishing Targets', desc: 'Hit glowing corner bullseyes with curl & power' },
                { id: 'passing', title: 'Passing Rings', desc: 'Thread pinpoint ground & lofted balls into zones' },
                { id: 'slalom', title: 'Dribble Slalom', desc: 'Weave through glowing gates at sprint speed' },
                { id: 'free', title: 'Free Practice', desc: 'Open pitch with instant ball reset (R)' },
              ] as const).map((d) => (
                <button
                  key={d.id}
                  onClick={() => setTrainDrill(d.id)}
                  className={`rounded-sm border p-4 text-left transition-colors ${
                    trainDrill === d.id
                      ? 'border-sky-400 bg-sky-500/12 text-white'
                      : 'border-white/10 bg-[#0d1218] text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="font-display text-xl font-bold leading-tight">{d.title}</div>
                  <div className="mt-1 text-xs text-slate-400">{d.desc}</div>
                </button>
              ))}
            </div>

            <div className="mt-6">
              <WorldClubPicker
                title="Training Squad"
                accent="emerald"
                clubs={worldClubs}
                ultimateTeam={utClub}
                selectedId={trainClubId}
                onSelect={(c) => setTrainClubId(c.id)}
              />
            </div>

            <div className="mt-5 rounded-sm border border-white/10 bg-[#0d1218] p-5">
              <StadiumPicker
                value={trainStadiumId}
                onChange={setTrainStadiumId}
                autoStadium={Boolean(fc27.autoStadium)}
                onToggleAuto={handleToggleAutoStadium}
              />
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-sm border border-white/10 bg-[#0d1218] p-5">
              <div>
                <div className="text-xs text-slate-400 mb-1.5">Lighting &amp; Weather</div>
                <select
                  value={trainWeather}
                  onChange={(e) => setTrainWeather(e.target.value as WeatherMode)}
                  className="rounded-sm border border-white/15 bg-[#121922] px-3 py-2 text-sm text-white"
                >
                  <option value="day">Daylight (Coastal Sun)</option>
                  <option value="golden">Golden Sunset</option>
                  <option value="night">Night Floodlights</option>
                  <option value="rain">Rainy Storm</option>
                  <option value="snow">Christmas Snow (Aurora)</option>
                </select>
              </div>

              <button
                onClick={handleStartTraining}
                className="flex items-center gap-2 rounded-sm bg-sky-400 px-8 py-3 text-sm font-bold text-[#041016] hover:bg-sky-300 transition-colors"
              >
                <Dumbbell className="h-4 w-4" />
                <span>Enter Training Pitch</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. ACTIVE 3D MATCH HUD */}
      {screen === 'match' && lastMatchConfig && (
        <MatchHud
          hud={hud}
          homeClub={lastMatchConfig.homeClub}
          awayClub={lastMatchConfig.awayClub}
          onPause={() => engineRef.current?.setPaused(true)}
          onResume={() => engineRef.current?.setPaused(false)}
          onCycleCamera={() => engineRef.current?.cycleCamera()}
          onChangeWeather={(w) => engineRef.current?.setWeather(w)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onMoveStick={(sx, sy) => engineRef.current?.setVirtualStick(sx, sy)}
          onDash={(active) => engineRef.current?.setDash(active)}
          onPassStart={() => engineRef.current?.triggerPassStart()}
          onPassRelease={(lob) => engineRef.current?.triggerPassRelease(lob)}
          onThrough={(lob) => engineRef.current?.triggerThrough(lob)}
          onClear={() => engineRef.current?.triggerClear()}
          onShotStart={() => engineRef.current?.triggerShotStart()}
          onShotRelease={() => engineRef.current?.triggerShotRelease()}
          onSwitch={() => engineRef.current?.triggerSwitch()}
          onTackle={() => engineRef.current?.triggerTackle()}
          onSkillMove={() => engineRef.current?.triggerSkillMove()}
          onSetBotSpeed={(spd) => engineRef.current?.setBotSpeed(spd)}
          onSetTeamStyle={(side, st) => engineRef.current?.setTeamStyle(side, st)}
          onToggleTakeControl={() => engineRef.current?.toggleTakeControl()}
          onOpenOptimiser={() => setOptimiserOpen(true)}
          onSetTrainingDrill={(d) => engineRef.current?.setTrainingDrill(d)}
          onResetTrainingBall={() => engineRef.current?.resetTrainingBall()}
          voiceState={voiceState}
          onJoinVoice={handleJoinVoice}
          onToggleVoiceMute={handleToggleVoiceMute}
          onLeaveVoice={handleLeaveVoice}
          roomMsgs={wsRoomMsgs}
          adminToken={adminToken}
          onAdminMatchAction={(action) => {
            if (!adminToken || !lastMatchConfig.roomCode) return;
            ensureNetClient().adminMatchAction(adminToken, lastMatchConfig.roomCode, action);
          }}
          onSendRoomChat={(text) => {
            const sender =
              cloudProfile?.displayName ||
              (netRoom?.role === 'home' ? netRoom.homePlayer?.name : netRoom?.awayPlayer?.name) ||
              fc27.teamName ||
              'Player';
            handleSendWsChat('room', text, sender);
            handleMessageSentQuest();
          }}
          onExitMatch={() => {
            if (lastMatchConfig.isOnline) {
              voiceRef.current?.resetRoom(true);
              netClientRef.current?.leaveRoom();
              setNetRoom(null);
              netRoomRef.current = null;
              engineRef.current?.attachNetClient(null);
              setScreen(lastMatchConfig.isAdminSpectator ? 'title' : 'multiplayer');
              engineRef.current?.startShowcase(showcaseWeather, lobbyStadiumId);
            } else if (lastMatchConfig.fc27Mode === 'tournament') {
              setScreen('worlds-game');
            } else if (lastMatchConfig.fc27Mode === 'rivals' || lastMatchConfig.fc27Mode === 'vs-attack' || lastMatchConfig.fc27Mode === 'manager') {
              setScreen('live-hub');
            } else if (lastMatchConfig.isCareerMatch && career) {
              setScreen('career-hub');
            } else {
              handleExitToTitle();
            }
          }}
        />
      )}

      {/* 6. POST-MATCH BROADCAST REPORT */}
      {screen === 'post-match' && lastStats && lastMatchConfig && (
        <div className="fixed inset-0 z-30 overflow-y-auto bg-[#080b0e] px-6 py-10">
          <div className="mx-auto max-w-3xl">
            <div className="text-center text-xs font-mono text-emerald-400 tracking-wider">
              FULL TIME · {lastMatchConfig.homeClub.stadium.toUpperCase()}
            </div>

            <div className="mt-5 flex items-center justify-center gap-8 rounded-sm border border-white/10 bg-[#0d1218] p-8">
              <div className="flex flex-col items-center gap-2 text-center">
                <ClubCrest club={lastMatchConfig.homeClub} size={56} />
                <div className="font-display text-2xl font-bold text-white">
                  {lastMatchConfig.homeClub.shortName}
                </div>
              </div>

              <div className="font-display text-6xl font-extrabold text-white tabular-nums">
                {lastStats.homeScore} <span className="text-slate-500">–</span> {lastStats.awayScore}
              </div>

              <div className="flex flex-col items-center gap-2 text-center">
                <ClubCrest club={lastMatchConfig.awayClub} size={56} />
                <div className="font-display text-2xl font-bold text-white">
                  {lastMatchConfig.awayClub.shortName}
                </div>
              </div>
            </div>

            {/* Rewards Strip */}
            {lastRewardBanner && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-4 rounded-sm border border-amber-400/40 bg-[#1a150b] px-5 py-2.5 text-xs font-mono">
                <span className="text-amber-300 font-bold">+{lastRewardBanner.coins.toLocaleString()} Coins</span>
                <span className="text-cyan-300 font-bold">+{lastRewardBanner.credits.toLocaleString()} Credits</span>
                {lastRewardBanner.ratingDelta !== 0 && (
                  <span className={lastRewardBanner.ratingDelta > 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                    Rivals Rating {lastRewardBanner.ratingDelta > 0 ? `+${lastRewardBanner.ratingDelta}` : lastRewardBanner.ratingDelta}
                  </span>
                )}
              </div>
            )}

            {/* Scorers + MOTM */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-white/10 bg-[#0d1218] px-5 py-3 text-xs">
              <span className="text-slate-400">
                Man of the Match: <strong className="text-amber-400">{lastStats.manOfTheMatch}</strong>
              </span>
              <span className="text-slate-300">
                {lastStats.scorers.length > 0
                  ? lastStats.scorers.map((s) => `${s.playerName} ${s.minute}'`).join(' · ')
                  : 'Goalless draw'}
              </span>
            </div>

            {/* Broadcast Stats Comparison Bars */}
            <div className="mt-6 rounded-sm border border-white/10 bg-[#0d1218] p-6 space-y-4">
              <h2 className="font-display text-2xl font-bold text-white">Match Statistics</h2>
              {[
                { label: 'Possession %', h: lastStats.homePossession, a: lastStats.awayPossession },
                { label: 'Shots', h: lastStats.homeShots, a: lastStats.awayShots },
                { label: 'Shots on Target', h: lastStats.homeOnTarget, a: lastStats.awayOnTarget },
                { label: 'Expected Goals (xG)', h: lastStats.homeXG, a: lastStats.awayXG },
                { label: 'Passes Completed', h: lastStats.homePasses, a: lastStats.awayPasses },
                { label: 'Tackles Won', h: lastStats.homeTackles, a: lastStats.awayTackles },
                { label: 'Yellow Cards', h: lastStats.homeYellows, a: lastStats.awayYellows },
              ].map((st) => {
                const total = Math.max(0.01, st.h + st.a);
                const hPct = Math.round((st.h / total) * 100);
                return (
                  <div key={st.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-mono font-semibold text-white w-12">{st.h}</span>
                      <span className="text-slate-400">{st.label}</span>
                      <span className="font-mono font-semibold text-white w-12 text-right">{st.a}</span>
                    </div>
                    <div className="flex h-1.5 w-full overflow-hidden bg-white/10">
                      <div className="h-full bg-emerald-400" style={{ width: `${hPct}%` }} />
                      <div className="h-full bg-sky-400/80 flex-1" />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              {lastMatchConfig.isOnline ? (
                <>
                  {netRoom?.role === 'home' && (
                    <button
                      onClick={() => netClientRef.current?.rematch()}
                      className="flex items-center gap-2 rounded-sm bg-emerald-500 px-7 py-3 text-sm font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Online Rematch</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      voiceRef.current?.resetRoom(true);
                      netClientRef.current?.leaveRoom();
                      setNetRoom(null);
                      netRoomRef.current = null;
                      engineRef.current?.attachNetClient(null);
                      setScreen('multiplayer');
                      engineRef.current?.startShowcase(showcaseWeather, lobbyStadiumId);
                    }}
                    className="rounded-sm border border-white/15 bg-[#141b24] px-6 py-3 text-sm font-medium text-white hover:bg-[#1d2734] transition-colors"
                  >
                    Back to Lobby
                  </button>
                </>
              ) : lastMatchConfig.fc27Mode === 'tournament' ? (
                <button
                  onClick={() => setScreen('worlds-game')}
                  className="rounded-sm bg-sky-400 px-8 py-3 text-sm font-bold text-[#041016] hover:bg-sky-300"
                >
                  Return to World Bracket
                </button>
              ) : lastMatchConfig.fc27Mode === 'rivals' || lastMatchConfig.fc27Mode === 'vs-attack' || lastMatchConfig.fc27Mode === 'manager' ? (
                <button
                  onClick={() => setScreen('live-hub')}
                  className="rounded-sm bg-emerald-500 px-8 py-3 text-sm font-bold text-[#04120c] hover:bg-emerald-400"
                >
                  Return to Live Hub
                </button>
              ) : lastMatchConfig.isCareerMatch && career ? (
                <button
                  onClick={() => setScreen('career-hub')}
                  className="rounded-sm bg-emerald-500 px-8 py-3 text-sm font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors"
                >
                  Return to Career Hub
                </button>
              ) : (
                <>
                  <button
                    onClick={() => launchMatch(lastMatchConfig)}
                    className="flex items-center gap-2 rounded-sm bg-emerald-500 px-7 py-3 text-sm font-semibold text-[#04120c] hover:bg-emerald-400 transition-colors"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Rematch</span>
                  </button>
                  <button
                    onClick={handleExitToTitle}
                    className="rounded-sm border border-white/15 bg-[#141b24] px-6 py-3 text-sm font-medium text-white hover:bg-[#1d2734] transition-colors"
                  >
                    Main Menu
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Global Game Optimiser & Graphics Modal */}
      {optimiserOpen && (
        <GameOptimiserModal
          settings={gfxSettings}
          getPerfStats={() =>
            engineRef.current?.getLivePerfStats() ?? {
              fps: 60,
              frameMs: 16.6,
              effectivePixelRatio: 1,
              isSoftwareGl: false,
              drawCalls: 0,
              triangles: 0,
            }
          }
          onApply={handleApplyGfx}
          onClose={() => setOptimiserOpen(false)}
        />
      )}

      {/* Promo Code Redemption Modal */}
      {promoOpen && (
        <PromoCodeModal
          state={fc27}
          adminNeedsSetup={adminNeedsSetup}
          onUpdate={(next) => {
            setFc27(next);
            fc27Ref.current = next;
          }}
          onAdminActivated={handleAdminActivated}
          onAdminSetupNeeded={() => {
            setPromoOpen(false);
            setAdminSetupOpen(true);
          }}
          onClose={() => setPromoOpen(false)}
        />
      )}

      {/* Daily / Weekly / Monthly Objectives Modal */}
      {objectivesOpen && (
        <ObjectivesModal
          state={fc27}
          onUpdate={(next) => {
            setFc27(next);
            fc27Ref.current = next;
          }}
          onClose={() => setObjectivesOpen(false)}
        />
      )}

      {/* Global Lobby, Match Room & Persistent Friend Chat */}
      {chatOpen && (
        <SocialChatPanel
          initialTab={netRoom ? 'room' : 'global'}
          cloudProfile={cloudProfile}
          guestName={fc27.teamName || 'Player'}
          clubCode={utClub.code}
          roomCode={netRoom?.code ?? null}
          wsGlobalMsgs={wsGlobalMsgs}
          wsRoomMsgs={wsRoomMsgs}
          onSendWsChat={handleSendWsChat}
          onMessageSent={handleMessageSentQuest}
          onOpenAccount={() => {
            setChatOpen(false);
            setAccountOpen(true);
          }}
          onClose={() => setChatOpen(false)}
        />
      )}

      {/* VFX Football Account & Cloud Save Modal */}
      {accountOpen && (
        <AccountCloudModal
          fc27={fc27}
          cloudProfile={cloudProfile}
          cloudStatus={cloudStatus}
          lastCloudSyncMs={lastCloudSyncMs}
          cloudError={cloudError}
          onSignInEmail={handleSignInEmail}
          onSignUpEmail={handleSignUpEmail}
          onResetPassword={handleResetPassword}
          onSignInGoogle={handleSignInGoogle}
          onSignOutAll={handleSignOutAll}
          onSaveToCloud={handleManualCloudSave}
          onLoadFromCloud={handleManualCloudLoad}
          onImportState={(next) => {
            setFc27(next);
            fc27Ref.current = next;
          }}
          onClose={() => setAccountOpen(false)}
        />
      )}

      {/* Privacy Policy & Copyright Modal */}
      {privacyOpen && (
        <PrivacyPolicyModal onClose={() => setPrivacyOpen(false)} />
      )}

      {/* Global Legends Cup 2027 Live Event Modal */}
      {eventOpen && (
        <LegendsEventModal
          fc27={fc27}
          onPlayStage={handlePlayEventStage}
          onClaimMilestone={handleClaimEventMilestone}
          onClose={() => setEventOpen(false)}
        />
      )}

      {/* Random Surprise Promo Code Drop Popup */}
      {surpriseDrop && (
        <SurpriseCodePopup
          drop={surpriseDrop}
          state={fc27}
          onUpdate={(next) => {
            setFc27(next);
            fc27Ref.current = next;
          }}
          onClose={() => setSurpriseDrop(null)}
        />
      )}

      {/* Custom Jersey Maker Modal */}
      {kitModalOpen && (
        <CustomKitModal
          kit={fc27.customKit ?? DEFAULT_CUSTOM_KIT}
          teamName={fc27.teamName}
          onSave={(customKit) => {
            const next: FC27State = {
              ...fc27,
              customKit,
              updatedAtMs: Date.now(),
            };
            saveFC27State(next);
            setFc27(next);
            fc27Ref.current = next;
            setKitModalOpen(false);
            showAdminNotice(customKit.enabled ? 'Custom kit saved & equipped!' : 'Custom kit saved (default club kit active).');
          }}
          onClose={() => setKitModalOpen(false)}
        />
      )}

      {/* In-Game AI Coach Modal (promo codes strictly restricted) */}
      {aiModalOpen && (
        <GameAiModal onClose={() => setAiModalOpen(false)} />
      )}

      {/* Admin Command Console / One-Time Setup Modal */}
      {(adminModalOpen || adminSetupOpen) && (
        <AdminCommandModal
          adminToken={adminToken}
          setupMode={adminSetupOpen && !adminToken}
          fc27={fc27}
          rooms={adminRooms}
          currentStadiumId={lobbyStadiumId}
          onRefreshRooms={handleRefreshAdminRooms}
          onConnectRoom={(code, mode) => {
            if (!adminToken) return;
            ensureNetClient().adminConnectRoom(
              adminToken,
              code,
              mode,
              cloudProfile?.displayName || 'ADMIN',
            );
          }}
          onMatchAction={(code, action) => {
            if (!adminToken) return;
            ensureNetClient().adminMatchAction(adminToken, code, action);
          }}
          onBroadcast={(text) => {
            if (!adminToken) return;
            ensureNetClient().adminBroadcast(adminToken, text);
          }}
          onUpdateFc27={(next) => {
            setFc27(next);
            fc27Ref.current = next;
          }}
          onTriggerSurprise={() => {
            triggerSurpriseDrop();
          }}
          onSwitchLobbyStadium={handleSwitchLobbyStadium}
          onAdminActivated={handleAdminActivated}
          onLogout={() => void handleAdminLogout()}
          onClose={() => {
            setAdminModalOpen(false);
            setAdminSetupOpen(false);
          }}
        />
      )}

      {/* Global Admin / Kit / Broadcast Toast Banner */}
      {adminNotice && (
        <div className="fixed left-1/2 top-4 z-[60] -translate-x-1/2 flex items-center gap-2 rounded-sm border border-amber-300/75 bg-gradient-to-r from-[#290b13]/96 to-[#241a06]/96 px-4 py-2 text-xs font-semibold text-amber-100 shadow-2xl max-w-[92vw]">
          <Crown className="h-4 w-4 shrink-0 text-amber-300" />
          <span className="truncate">{adminNotice}</span>
          <button
            type="button"
            onClick={() => setAdminNotice(null)}
            className="ml-1 text-amber-200/70 hover:text-white"
            aria-label="Dismiss notice"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Landscape-only & Fullscreen Enforcement Gate */}
      <LandscapeFullscreenGate
        enforceFullscreen={screen === 'match'}
        onBlockedChange={handleGateBlockedChange}
        onExitToMenu={
          screen === 'match'
            ? () => {
                if (lastMatchConfig?.isOnline) {
                  voiceRef.current?.resetRoom(true);
                  netClientRef.current?.leaveRoom();
                  setNetRoom(null);
                  netRoomRef.current = null;
                  engineRef.current?.attachNetClient(null);
                  setScreen('multiplayer');
                  engineRef.current?.startShowcase(showcaseWeather, lobbyStadiumId);
                } else {
                  handleExitToTitle();
                }
              }
            : undefined
        }
      />
      {/* Offline mode indicator for installed app */}
      <OfflineIndicator />
    </div>
  );
}
