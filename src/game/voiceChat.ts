// Real peer-to-peer WebRTC voice call controller signaled via MultiplayerClient (/ws)

import type { NetRole, RtcSignalPayload } from './netTypes';

export type VoiceStatus = 'off' | 'connecting' | 'connected' | 'error';

export interface VoiceStateSnapshot {
  status: VoiceStatus;
  micMuted: boolean;
  remoteJoined: boolean;
  remoteMuted: boolean;
  localSpeaking: boolean;
  remoteSpeaking: boolean;
  errorMsg: string | null;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export class VoiceChatManager {
  private pc: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteAudio: HTMLAudioElement | null = null;
  private sendSignal: (signal: RtcSignalPayload) => void;
  private onState: (snap: VoiceStateSnapshot) => void;
  private role: NetRole = 'home';

  private status: VoiceStatus = 'off';
  private micMuted = false;
  private remoteJoined = false;
  private remoteMuted = false;
  private localSpeaking = false;
  private remoteSpeaking = false;
  private errorMsg: string | null = null;

  private audioCtx: AudioContext | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private remoteAnalyser: AnalyserNode | null = null;
  private meterTimer: number | null = null;
  private pendingCandidates: RTCIceCandidateInit[] = [];

  constructor(
    sendSignal: (signal: RtcSignalPayload) => void,
    onState: (snap: VoiceStateSnapshot) => void,
  ) {
    this.sendSignal = sendSignal;
    this.onState = onState;
  }

  public setRole(role: NetRole) {
    this.role = role;
  }

  public setSendSignal(fn: (signal: RtcSignalPayload) => void) {
    this.sendSignal = fn;
  }

  private emit() {
    this.onState({
      status: this.status,
      micMuted: this.micMuted,
      remoteJoined: this.remoteJoined,
      remoteMuted: this.remoteMuted,
      localSpeaking: this.localSpeaking,
      remoteSpeaking: this.remoteSpeaking,
      errorMsg: this.errorMsg,
    });
  }

  private ensureAudioElement() {
    if (this.remoteAudio || typeof document === 'undefined') return;
    const el = document.createElement('audio');
    el.autoplay = true;
    el.setAttribute('playsinline', 'true');
    el.volume = 1.0;
    document.body.appendChild(el);
    this.remoteAudio = el;
  }

  private startMeters(localStream: MediaStream | null, remoteStream: MediaStream | null) {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      if (localStream && !this.localAnalyser) {
        const src = this.audioCtx.createMediaStreamSource(localStream);
        const an = this.audioCtx.createAnalyser();
        an.fftSize = 256;
        src.connect(an);
        this.localAnalyser = an;
      }
      if (remoteStream && !this.remoteAnalyser) {
        const src = this.audioCtx.createMediaStreamSource(remoteStream);
        const an = this.audioCtx.createAnalyser();
        an.fftSize = 256;
        src.connect(an);
        this.remoteAnalyser = an;
      }
      if (this.meterTimer === null) {
        const buf = new Uint8Array(128);
        this.meterTimer = window.setInterval(() => {
          let ls = false;
          let rs = false;
          if (this.localAnalyser && !this.micMuted) {
            this.localAnalyser.getByteTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) {
              const v = (buf[i] - 128) / 128;
              sum += v * v;
            }
            ls = Math.sqrt(sum / buf.length) > 0.03;
          }
          if (this.remoteAnalyser && !this.remoteMuted) {
            this.remoteAnalyser.getByteTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) {
              const v = (buf[i] - 128) / 128;
              sum += v * v;
            }
            rs = Math.sqrt(sum / buf.length) > 0.03;
          }
          if (ls !== this.localSpeaking || rs !== this.remoteSpeaking) {
            this.localSpeaking = ls;
            this.remoteSpeaking = rs;
            this.emit();
          }
        }, 120);
      }
    } catch {
      // Speaking indicator optional
    }
  }

  private createPeerConnection(): RTCPeerConnection {
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.pc = pc;
    this.pendingCandidates = [];

    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => {
        pc.addTrack(track, this.localStream!);
      });
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.sendSignal({ kind: 'ice', candidate: e.candidate.toJSON() });
      }
    };

    pc.ontrack = (e) => {
      this.ensureAudioElement();
      const [stream] = e.streams;
      if (stream && this.remoteAudio) {
        this.remoteAudio.srcObject = stream;
        void this.remoteAudio.play().catch(() => {});
        this.startMeters(this.localStream, stream);
      }
    };

    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === 'connected') {
        this.status = 'connected';
        this.errorMsg = null;
        this.emit();
      } else if (st === 'failed' || st === 'disconnected') {
        if (this.status === 'connected') {
          this.status = 'connecting';
          this.emit();
        }
      } else if (st === 'closed') {
        if (this.status !== 'off') {
          this.status = 'off';
          this.emit();
        }
      }
    };

    return pc;
  }

  private async flushIceCandidates() {
    if (!this.pc || !this.pc.remoteDescription) return;
    while (this.pendingCandidates.length > 0) {
      const c = this.pendingCandidates.shift()!;
      try {
        await this.pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // ignore stale ICE
      }
    }
  }

  public async joinCall(role: NetRole) {
    this.role = role;
    this.errorMsg = null;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.status = 'error';
      this.errorMsg = 'Microphone API unavailable in this browser.';
      this.emit();
      return;
    }

    this.status = 'connecting';
    this.emit();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.localStream = stream;
      this.micMuted = false;
      this.startMeters(stream, null);
      this.createPeerConnection();
      this.sendSignal({ kind: 'join_voice' });
      this.sendSignal({ kind: 'mic_state', muted: false });

      // Deterministic offerer to avoid glare: host creates offer if peer already joined
      if (this.role === 'home' && this.remoteJoined) {
        await this.sendOffer();
      }
      this.emit();
    } catch {
      this.status = 'error';
      this.errorMsg = 'Microphone permission denied.';
      this.emit();
    }
  }

  private async sendOffer() {
    if (!this.pc) return;
    try {
      const offer = await this.pc.createOffer({ offerToReceiveAudio: true });
      await this.pc.setLocalDescription(offer);
      if (offer.sdp) {
        this.sendSignal({ kind: 'offer', sdp: offer.sdp });
      }
    } catch {
      this.status = 'error';
      this.errorMsg = 'Could not start voice connection.';
      this.emit();
    }
  }

  public async handleSignal(_from: NetRole, signal: RtcSignalPayload) {
    if (signal.kind === 'join_voice') {
      this.remoteJoined = true;
      // If we are already in the call, host sends the offer
      if (this.localStream && this.role === 'home') {
        this.createPeerConnection();
        await this.sendOffer();
      }
      this.emit();
      return;
    }

    if (signal.kind === 'mic_state') {
      this.remoteMuted = signal.muted;
      this.emit();
      return;
    }

    if (signal.kind === 'hangup') {
      this.remoteJoined = false;
      this.remoteSpeaking = false;
      if (this.pc) {
        this.pc.close();
        this.pc = null;
      }
      if (this.localStream) {
        this.status = 'connecting';
      }
      this.emit();
      return;
    }

    if (signal.kind === 'offer') {
      this.remoteJoined = true;
      if (!this.localStream) {
        // Wait for local user to click Join Voice
        this.emit();
        return;
      }
      const pc = this.createPeerConnection();
      try {
        await pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: signal.sdp }));
        await this.flushIceCandidates();
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        if (answer.sdp) {
          this.sendSignal({ kind: 'answer', sdp: answer.sdp });
        }
      } catch {
        this.status = 'error';
        this.errorMsg = 'Voice offer failed.';
        this.emit();
      }
      return;
    }

    if (signal.kind === 'answer' && this.pc) {
      try {
        await this.pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp: signal.sdp }));
        await this.flushIceCandidates();
      } catch {
        // ignore stale answer
      }
      return;
    }

    if (signal.kind === 'ice') {
      if (this.pc && this.pc.remoteDescription) {
        try {
          await this.pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
        } catch {
          // ignore stale candidate
        }
      } else {
        this.pendingCandidates.push(signal.candidate);
      }
    }
  }

  public toggleMute() {
    this.micMuted = !this.micMuted;
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach((t) => {
        t.enabled = !this.micMuted;
      });
    }
    this.sendSignal({ kind: 'mic_state', muted: this.micMuted });
    this.emit();
  }

  public leaveCall(notifyPeer = true) {
    if (notifyPeer && this.status !== 'off') {
      this.sendSignal({ kind: 'hangup' });
    }
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    if (this.remoteAudio) {
      this.remoteAudio.srcObject = null;
    }
    if (this.meterTimer !== null) {
      window.clearInterval(this.meterTimer);
      this.meterTimer = null;
    }
    this.localAnalyser = null;
    this.remoteAnalyser = null;
    this.pendingCandidates = [];
    this.status = 'off';
    this.micMuted = false;
    this.localSpeaking = false;
    this.remoteSpeaking = false;
    this.errorMsg = null;
    this.emit();
  }

  public resetRoom(notifyPeer = true) {
    this.leaveCall(notifyPeer);
    this.remoteJoined = false;
    this.remoteMuted = false;
    this.emit();
  }

  public dispose() {
    this.leaveCall(false);
    if (this.remoteAudio && this.remoteAudio.parentElement) {
      this.remoteAudio.parentElement.removeChild(this.remoteAudio);
      this.remoteAudio = null;
    }
    try {
      this.audioCtx?.close();
    } catch {
      // ignore
    }
    this.audioCtx = null;
  }
}
