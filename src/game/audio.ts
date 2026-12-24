// Procedural Web Audio API stadium sound synthesizer + real MP3 music & goal/victory audio tracks

const GOAL_SONG_URL = '/assets/aistudio/GOAL_SONG_CHAMPIONS_LEAGUE_437fc7b7.mp3';
const BG_MUSIC_URL =
  '/assets/aistudio/No_Copyright_Football_Background_Music_FIFA_World_Cup_Royalty_Free_Music_for_Football_Videos_31146201.mp3';
const VICTORY_SONG_URL =
  '/assets/aistudio/Winner_Awards_Champion_Background_Music_No_Copyright_0cc0df42.mp3';

export type MusicMode = 'menu' | 'match' | 'victory';

export class FootballAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private initialized = false;
  private gestureUnlocked = false;

  private bgMusic: HTMLAudioElement | null = null;
  private goalSong: HTMLAudioElement | null = null;
  private victorySong: HTMLAudioElement | null = null;
  private musicMode: MusicMode = 'menu';
  private goalSongActive = false;
  private goalDuckTimer: number | null = null;
  private bgFadeTimer: number | null = null;

  public muted = false;

  private ensureTracks() {
    if (typeof window === 'undefined' || this.bgMusic) return;
    try {
      this.bgMusic = new Audio(BG_MUSIC_URL);
      this.bgMusic.loop = true;
      this.bgMusic.preload = 'auto';
      this.bgMusic.volume = 0.22;

      this.goalSong = new Audio(GOAL_SONG_URL);
      this.goalSong.loop = false;
      this.goalSong.preload = 'auto';
      this.goalSong.volume = 0.85;
      this.goalSong.addEventListener('ended', () => {
        this.goalSongActive = false;
        this.syncMusicPlayback();
      });

      this.victorySong = new Audio(VICTORY_SONG_URL);
      this.victorySong.loop = true;
      this.victorySong.preload = 'auto';
      this.victorySong.volume = 0.78;
    } catch {
      // HTML5 audio unavailable
    }
  }

  public unlock() {
    this.gestureUnlocked = true;
    this.ensureTracks();

    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.syncMusicPlayback();
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);

      // Generate pink-ish noise buffer (4 seconds looping)
      const sr = this.ctx.sampleRate;
      const len = sr * 4;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0,
        b1 = 0,
        b2 = 0,
        b3 = 0,
        b4 = 0,
        b5 = 0,
        b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.09;
        b6 = white * 0.115926;
      }

      // Ambient stadium crowd bed
      const crowdSrc = this.ctx.createBufferSource();
      crowdSrc.buffer = this.noiseBuffer;
      crowdSrc.loop = true;

      this.crowdFilter = this.ctx.createBiquadFilter();
      this.crowdFilter.type = 'bandpass';
      this.crowdFilter.frequency.value = 540;
      this.crowdFilter.Q.value = 0.65;

      this.crowdGain = this.ctx.createGain();
      this.crowdGain.gain.value = 0.0;

      crowdSrc.connect(this.crowdFilter);
      this.crowdFilter.connect(this.crowdGain);
      this.crowdGain.connect(this.masterGain);
      crowdSrc.start();

      // Subtle rain hiss channel
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = this.noiseBuffer;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1800;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      rainSrc.start();

      this.initialized = true;
    } catch {
      // Web Audio unavailable
    }

    this.syncMusicPlayback();
  }

  private getTargetBgVolume(): number {
    if (this.muted) return 0;
    if (this.musicMode === 'victory') return 0;
    if (this.goalSongActive) return 0.03;
    return this.musicMode === 'match' ? 0.14 : 0.24;
  }

  private fadeBgVolume(target: number) {
    if (!this.bgMusic) return;
    if (this.bgFadeTimer !== null) {
      window.clearInterval(this.bgFadeTimer);
      this.bgFadeTimer = null;
    }
    const clamped = Math.max(0, Math.min(1, target));
    const step = () => {
      if (!this.bgMusic) return;
      const cur = this.bgMusic.volume;
      const diff = clamped - cur;
      if (Math.abs(diff) <= 0.015) {
        this.bgMusic.volume = clamped;
        if (this.bgFadeTimer !== null) {
          window.clearInterval(this.bgFadeTimer);
          this.bgFadeTimer = null;
        }
        if (clamped === 0 && (this.muted || this.musicMode === 'victory')) {
          this.bgMusic.pause();
        }
      } else {
        this.bgMusic.volume = Math.max(0, Math.min(1, cur + diff * 0.22));
      }
    };
    this.bgFadeTimer = window.setInterval(step, 50);
  }

  private syncMusicPlayback() {
    this.ensureTracks();
    if (!this.gestureUnlocked) return;

    if (this.muted) {
      this.bgMusic?.pause();
      this.goalSong?.pause();
      this.victorySong?.pause();
      return;
    }

    if (this.musicMode === 'victory') {
      this.stopGoalSongInternal();
      this.fadeBgVolume(0);
      if (this.victorySong && this.victorySong.paused) {
        this.victorySong.volume = 0.78;
        void this.victorySong.play().catch(() => {});
      }
      return;
    }

    // Stop victory song when leaving victory screen
    if (this.victorySong && !this.victorySong.paused) {
      this.victorySong.pause();
      this.victorySong.currentTime = 0;
    }

    if (this.bgMusic) {
      const targetVol = this.getTargetBgVolume();
      if (this.bgMusic.paused && targetVol > 0) {
        this.bgMusic.volume = Math.min(this.bgMusic.volume, targetVol);
        void this.bgMusic.play().catch(() => {});
      }
      this.fadeBgVolume(targetVol);
    }
  }

  private stopGoalSongInternal() {
    if (this.goalDuckTimer !== null) {
      window.clearTimeout(this.goalDuckTimer);
      this.goalDuckTimer = null;
    }
    this.goalSongActive = false;
    if (this.goalSong && !this.goalSong.paused) {
      this.goalSong.pause();
      this.goalSong.currentTime = 0;
    }
  }

  public setMusicMode(mode: MusicMode) {
    if (this.musicMode === mode) {
      this.syncMusicPlayback();
      return;
    }
    this.musicMode = mode;
    if (mode !== 'match') {
      this.stopGoalSongInternal();
    }
    this.syncMusicPlayback();
  }

  public startBackgroundMusic() {
    this.setMusicMode(this.musicMode === 'victory' ? 'menu' : this.musicMode);
  }

  public playGoalSong() {
    this.ensureTracks();
    if (this.muted || !this.goalSong) return;
    if (this.goalDuckTimer !== null) {
      window.clearTimeout(this.goalDuckTimer);
      this.goalDuckTimer = null;
    }
    this.goalSongActive = true;
    this.fadeBgVolume(0.03);
    try {
      this.goalSong.currentTime = 0;
      this.goalSong.volume = 0.85;
      void this.goalSong.play().catch(() => {});
    } catch {
      // ignore playback block
    }
    // Auto-restore BG music after 14s in case audio is long
    this.goalDuckTimer = window.setTimeout(() => {
      this.goalSongActive = false;
      this.syncMusicPlayback();
    }, 14000);
  }

  public stopGoalSong() {
    this.stopGoalSongInternal();
    this.syncMusicPlayback();
  }

  public playVictorySong() {
    this.ensureTracks();
    this.musicMode = 'victory';
    this.stopGoalSongInternal();
    if (this.bgMusic && !this.bgMusic.paused) {
      this.bgMusic.pause();
    }
    if (!this.muted && this.victorySong) {
      try {
        this.victorySong.currentTime = 0;
        this.victorySong.volume = 0.78;
        void this.victorySong.play().catch(() => {});
      } catch {
        // ignore playback block
      }
    }
  }

  public stopVictorySong() {
    if (this.victorySong) {
      this.victorySong.pause();
      this.victorySong.currentTime = 0;
    }
    if (this.musicMode === 'victory') {
      this.musicMode = 'menu';
    }
    this.syncMusicPlayback();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.08);
    }
    this.syncMusicPlayback();
  }

  public setAmbience(crowdIntensity: number, isRain: boolean) {
    if (!this.initialized || !this.ctx || !this.crowdGain || !this.crowdFilter || !this.rainGain) return;
    const now = this.ctx.currentTime;
    this.crowdGain.gain.setTargetAtTime(0.11 + crowdIntensity * 0.24, now, 0.35);
    this.crowdFilter.frequency.setTargetAtTime(480 + crowdIntensity * 520, now, 0.35);
    this.rainGain.gain.setTargetAtTime(isRain ? 0.09 : 0, now, 0.4);
  }

  public playKick(power = 0.6) {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const startFreq = 125 + power * 70;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.11);
    g.gain.setValueAtTime(0.32 + power * 0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1100 + power * 600;
      f.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.22 + power * 0.25, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      n.connect(f);
      f.connect(ng);
      ng.connect(this.masterGain);
      n.start(now);
      n.stop(now + 0.06);
    }
  }

  public playPostHit() {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [320, 488, 790].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.55);
      g.gain.setValueAtTime(0.2 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.62);
    });
  }

  public playWhistle(pattern: 'short' | 'double' | 'long' = 'short') {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const blow = (offset: number, dur: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 2850;
      lfo.frequency.value = 34;
      lfoGain.gain.value = 110;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.18, now + offset + 0.02);
      g.gain.setValueAtTime(0.16, now + offset + dur - 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + offset);
      lfo.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
      lfo.stop(now + offset + dur + 0.02);
    };

    if (pattern === 'short') blow(0, 0.24);
    else if (pattern === 'double') {
      blow(0, 0.2);
      blow(0.3, 0.22);
    } else {
      blow(0, 0.2);
      blow(0.28, 0.2);
      blow(0.56, 0.58);
    }
  }

  // Multi-layered stadium audience cheering swell + vocal cheer waves + rhythmic clapping
  public playAudienceCheer(intensity = 1.0, duration = 4.5) {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.15, Math.min(1.0, intensity));

    // Layer 1: Deep crowd roar body
    const roar = this.ctx.createBufferSource();
    roar.buffer = this.noiseBuffer;
    roar.loop = true;
    const roarFilter = this.ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.setValueAtTime(520, now);
    roarFilter.frequency.exponentialRampToValueAtTime(980, now + 0.35);
    roarFilter.frequency.exponentialRampToValueAtTime(640, now + duration);
    roarFilter.Q.value = 0.52;
    const roarGain = this.ctx.createGain();
    roarGain.gain.setValueAtTime(0.01, now);
    roarGain.gain.linearRampToValueAtTime(0.85 * vol, now + 0.22);
    roarGain.gain.setValueAtTime(0.75 * vol, now + duration * 0.45);
    roarGain.gain.exponentialRampToValueAtTime(0.008, now + duration);
    roar.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(this.masterGain);
    roar.start(now);
    roar.stop(now + duration + 0.1);

    // Layer 2: Upper vocal "YEAH / OLE" cheer shimmer with gentle wave LFO
    const vocal = this.ctx.createBufferSource();
    vocal.buffer = this.noiseBuffer;
    vocal.loop = true;
    const vocalFilter = this.ctx.createBiquadFilter();
    vocalFilter.type = 'bandpass';
    vocalFilter.frequency.setValueAtTime(1450, now);
    vocalFilter.Q.value = 1.6;
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 2.1;
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(vocalFilter.frequency);
    const vocalGain = this.ctx.createGain();
    vocalGain.gain.setValueAtTime(0.005, now);
    vocalGain.gain.linearRampToValueAtTime(0.42 * vol, now + 0.28);
    vocalGain.gain.exponentialRampToValueAtTime(0.006, now + duration * 0.92);
    vocal.connect(vocalFilter);
    vocalFilter.connect(vocalGain);
    vocalGain.connect(this.masterGain);
    vocal.start(now);
    lfo.start(now);
    vocal.stop(now + duration);
    lfo.stop(now + duration);

    // Layer 3: Rhythmic crowd applause bursts
    const clapCount = Math.min(10, Math.floor(duration * 2.2));
    for (let i = 0; i < clapCount; i++) {
      const t = now + 0.15 + i * 0.36 + (Math.random() * 0.08);
      if (t >= now + duration - 0.1) break;
      const clap = this.ctx.createBufferSource();
      clap.buffer = this.noiseBuffer;
      const cf = this.ctx.createBiquadFilter();
      cf.type = 'highpass';
      cf.frequency.value = 1950 + Math.random() * 450;
      const cg = this.ctx.createGain();
      const env = (1 - i / (clapCount + 2)) * 0.22 * vol;
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(env, t + 0.015);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      clap.connect(cf);
      cf.connect(cg);
      cg.connect(this.masterGain);
      clap.start(t);
      clap.stop(t + 0.16);
    }
  }

  public playGoalRoar() {
    this.playAudienceCheer(1.0, 5.2);
    this.playGoalSong();

    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Celebratory stadium brass horn stinger layered beneath the song
    [220, 277.18, 329.63].forEach((freq) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const hg = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 920;
      hg.gain.setValueAtTime(0.001, now);
      hg.gain.linearRampToValueAtTime(0.045, now + 0.08);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.connect(f);
      f.connect(hg);
      hg.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.2);
    });
  }

  public playNetSwish() {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.25);
  }

  public playTackle() {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(750, now);
    f.frequency.exponentialRampToValueAtTime(320, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.22);
  }

  public dispose() {
    if (this.goalDuckTimer !== null) {
      window.clearTimeout(this.goalDuckTimer);
      this.goalDuckTimer = null;
    }
    if (this.bgFadeTimer !== null) {
      window.clearInterval(this.bgFadeTimer);
      this.bgFadeTimer = null;
    }
    this.bgMusic?.pause();
    this.goalSong?.pause();
    this.victorySong?.pause();
    this.bgMusic = null;
    this.goalSong = null;
    this.victorySong = null;
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.initialized = false;
  }
}
