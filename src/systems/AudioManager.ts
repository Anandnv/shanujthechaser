type Coordinates = { x: number; y?: number; z: number };

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
export const CHANT_RANGE = 24;
export const TAUNT_RANGE = 4.25;
const TAUNT_MAX_DURATION_MS = 2000;
const CHANT_ECHO_DELAYS_MS = [180, 370, 600, 860] as const;
const CHANT_ECHO_LEVELS = [0.4, 0.26, 0.16, 0.09] as const;
const CHANT_REPEAT_FAR_SECONDS = 0.65;
const CHANT_REPEAT_NEAR_SECONDS = 0.12;

export function getChantGain(distance: number) {
  const approach = clamp(1 - distance / CHANT_RANGE, 0, 1);
  return 0.18 + Math.pow(approach, 1.45) * 0.82;
}

export function getChantRepeatDelay(distance: number) {
  const approach = clamp(1 - distance / CHANT_RANGE, 0, 1);
  return CHANT_REPEAT_FAR_SECONDS - approach * (CHANT_REPEAT_FAR_SECONDS - CHANT_REPEAT_NEAR_SECONDS);
}

function getTauntGain(distance: number) {
  const approach = clamp(1 - distance / TAUNT_RANGE, 0, 1);
  return 0.78 + approach * 0.22;
}

/** Procedural horror soundscape with optional, resilient Malayalam chaser voice cues. */
export class AudioManager {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private breathGain: GainNode | null = null;
  private droneOscillator: OscillatorNode | null = null;
  private dronePanner: PannerNode | null = null;
  private breathPanner: PannerNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private isMuted = false;
  private isPaused = true;
  private volume = 0.72;
  private stepClock = 0;
  private sparkClock = 8;
  private lastProximity = 0;
  private started = false;
  private tauntAudio: HTMLAudioElement | null = null;
  private tauntStopTimer: number | null = null;
  private tauntPlayed = false;
  private tauntPending = false;
  private tauntRequest = 0;
  private tauntFailed = false;
  private tauntGain = 1;
  private chantAudio: HTMLAudioElement | null = null;
  private chantEchoAudios: HTMLAudioElement[] = [];
  private chantEchoTimers: number[] = [];
  private chantRepeatTimer: number | null = null;
  private chantActive = false;
  private chantPlaying = false;
  private chantPending = false;
  private chantRequest = 0;
  private chantFailed = false;
  private chantGain = 0.18;
  private lastChantDistance = CHANT_RANGE;
  private readonly handleChantEnded = () => {
    this.chantPlaying = false;
    this.chantPending = false;
    if (!this.chantActive || this.isPaused || this.isMuted || this.chantFailed || this.lastChantDistance <= TAUNT_RANGE) return;
    this.scheduleNextChant(getChantRepeatDelay(this.lastChantDistance));
  };
  private readonly handleChantError = () => this.failChant();

  private ensureContext() {
    if (this.context) return this.context;
    const AudioContextConstructor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextConstructor) return null;
    try {
      const context = new AudioContextConstructor();
      const master = context.createGain();
      master.gain.value = this.isMuted ? 0 : this.volume;
      master.connect(context.destination);
      this.context = context;
      this.master = master;
      this.noiseBuffer = this.createNoiseBuffer(context, 2.4);
      this.createAmbience(context, master);
      this.createChaseDrone(context, master);
      return context;
    } catch {
      this.context = null;
      return null;
    }
  }

  private createNoiseBuffer(context: AudioContext, seconds: number) {
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * seconds), context.sampleRate);
    const samples = buffer.getChannelData(0);
    let seed = 918273;
    for (let i = 0; i < samples.length; i += 1) {
      seed = (seed * 16807) % 2147483647;
      samples[i] = (seed / 1073741823.5 - 1) * 0.45;
    }
    return buffer;
  }

  private createAmbience(context: AudioContext, master: GainNode) {
    if (!this.noiseBuffer) return;
    const source = context.createBufferSource();
    const lowPass = context.createBiquadFilter();
    const hum = context.createOscillator();
    const humGain = context.createGain();
    const ambience = context.createGain();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    lowPass.type = 'lowpass';
    lowPass.frequency.value = 240;
    ambience.gain.value = 0.14;
    source.connect(lowPass);
    lowPass.connect(ambience);
    ambience.connect(master);
    hum.type = 'sine';
    hum.frequency.value = 58;
    humGain.gain.value = 0.018;
    hum.connect(humGain);
    humGain.connect(master);
    source.start();
    hum.start();
    this.ambienceGain = ambience;
  }

  private createChaseDrone(context: AudioContext, master: GainNode) {
    const oscillator = context.createOscillator();
    const filter = context.createBiquadFilter();
    const panner = context.createPanner();
    const gain = context.createGain();
    oscillator.type = 'sawtooth';
    oscillator.frequency.value = 52;
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 3;
    panner.maxDistance = 38;
    panner.rolloffFactor = 1.4;
    gain.gain.value = 0.001;
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(master);
    oscillator.start();

    let breathGain: GainNode | null = null;
    let breathPanner: PannerNode | null = null;
    if (this.noiseBuffer) {
      const breath = context.createBufferSource();
      const breathFilter = context.createBiquadFilter();
      breathGain = context.createGain();
      breathPanner = context.createPanner();
      breath.buffer = this.noiseBuffer;
      breath.loop = true;
      breathFilter.type = 'bandpass';
      breathFilter.frequency.value = 430;
      breathFilter.Q.value = 0.45;
      breathGain.gain.value = 0;
      breathPanner.panningModel = 'HRTF';
      breathPanner.distanceModel = 'inverse';
      breathPanner.refDistance = 2;
      breathPanner.maxDistance = 26;
      breathPanner.rolloffFactor = 1.3;
      breath.connect(breathFilter);
      breathFilter.connect(breathGain);
      breathGain.connect(breathPanner);
      breathPanner.connect(master);
      breath.start();
    }

    this.droneOscillator = oscillator;
    this.droneGain = gain;
    this.dronePanner = panner;
    this.breathGain = breathGain;
    this.breathPanner = breathPanner;
  }

  private ensureTauntAudio() {
    if (this.tauntAudio) return this.tauntAudio;
    if (typeof Audio === 'undefined') return null;
    try {
      const taunt = new Audio('/assets/audio/chaser-taunt.mp3');
      taunt.preload = 'auto';
      taunt.volume = this.isMuted ? 0 : this.volume * this.tauntGain;
      this.tauntAudio = taunt;
      return taunt;
    } catch {
      return null;
    }
  }

  private ensureChantAudio() {
    if (this.chantAudio) return this.chantAudio;
    if (typeof Audio === 'undefined') return null;
    try {
      const chant = new Audio('/assets/audio/photo-ayakku.mp3');
      chant.preload = 'auto';
      chant.volume = this.currentChantVolume();
      chant.onended = this.handleChantEnded;
      chant.onerror = this.handleChantError;
      this.chantAudio = chant;
      return chant;
    } catch {
      return null;
    }
  }

  private ensureChantEchoAudio(index: number) {
    if (this.chantEchoAudios[index]) return this.chantEchoAudios[index];
    if (typeof Audio === 'undefined') return null;
    try {
      const echo = new Audio('/assets/audio/photo-ayakku.mp3');
      echo.preload = 'auto';
      echo.volume = 0;
      this.chantEchoAudios[index] = echo;
      return echo;
    } catch {
      return null;
    }
  }

  private currentChantVolume() {
    return this.isMuted ? 0 : clamp(this.volume * this.chantGain, 0, 1);
  }

  private updateChantVolume(distance: number) {
    this.lastChantDistance = distance;
    this.chantGain = getChantGain(distance);
    if (this.chantAudio) this.chantAudio.volume = this.currentChantVolume();
    this.chantEchoAudios.forEach((echo, index) => {
      echo.volume = this.isMuted ? 0 : clamp(this.volume * this.chantGain * (CHANT_ECHO_LEVELS[index] ?? 0), 0, 1);
    });
  }

  private updateTauntVolume(distance: number) {
    this.tauntGain = getTauntGain(distance);
    if (this.tauntAudio) this.tauntAudio.volume = this.isMuted ? 0 : clamp(this.volume * this.tauntGain, 0, 1);
  }

  private preloadTaunt() {
    const taunt = this.ensureTauntAudio();
    if (!taunt) return;
    try {
      taunt.load();
    } catch {
      // The generated voice is optional; the procedural soundscape remains available.
    }
  }

  private preloadChant() {
    const chant = this.ensureChantAudio();
    if (!chant) return;
    try {
      chant.load();
    } catch {
      // Voice playback is optional; the procedural soundscape remains available.
    }
    CHANT_ECHO_DELAYS_MS.forEach((_, index) => {
      const echo = this.ensureChantEchoAudio(index);
      if (!echo) return;
      try {
        echo.load();
      } catch {
        // An unavailable echo layer should not affect the main chant or gameplay.
      }
    });
  }

  private stopTaunt() {
    this.tauntRequest += 1;
    if (this.tauntStopTimer !== null) {
      window.clearTimeout(this.tauntStopTimer);
      this.tauntStopTimer = null;
    }
    if (this.tauntAudio) {
      this.tauntAudio.pause();
      try {
        this.tauntAudio.currentTime = 0;
      } catch {
        // The media may not have loaded far enough to seek yet.
      }
    }
    this.tauntPending = false;
  }

  private stopEchoAudio(echo: HTMLAudioElement) {
    echo.pause();
    try {
      echo.currentTime = 0;
    } catch {
      // Seeking is best-effort when the short asset is still buffering.
    }
  }

  private clearChantEchoTimers() {
    this.chantEchoTimers.forEach((timer) => window.clearTimeout(timer));
    this.chantEchoTimers = [];
  }

  private clearChantRepeatTimer() {
    if (this.chantRepeatTimer === null) return;
    window.clearTimeout(this.chantRepeatTimer);
    this.chantRepeatTimer = null;
  }

  private stopChant() {
    const hasActiveChant = this.chantActive || this.chantPending || this.chantPlaying
      || this.chantRepeatTimer !== null || this.chantEchoTimers.length > 0;
    this.chantActive = false;
    if (!hasActiveChant) return;

    this.chantRequest += 1;
    this.clearChantRepeatTimer();
    this.clearChantEchoTimers();
    this.chantPending = false;
    this.chantPlaying = false;
    if (this.chantAudio) this.stopEchoAudio(this.chantAudio);
    this.chantEchoAudios.forEach((echo) => this.stopEchoAudio(echo));
  }

  private failChant() {
    this.chantRequest += 1;
    this.chantFailed = true;
    this.chantPending = false;
    this.chantPlaying = false;
    this.clearChantRepeatTimer();
    this.clearChantEchoTimers();
    if (this.chantAudio) this.stopEchoAudio(this.chantAudio);
    this.chantEchoAudios.forEach((echo) => this.stopEchoAudio(echo));
  }

  private scheduleChantEchoes(request: number) {
    this.clearChantEchoTimers();
    CHANT_ECHO_DELAYS_MS.forEach((delay, index) => {
      const timer = window.setTimeout(() => {
        this.chantEchoTimers = this.chantEchoTimers.filter((scheduled) => scheduled !== timer);
        if (request !== this.chantRequest || !this.chantActive || this.isPaused || this.isMuted
          || this.chantFailed || this.lastChantDistance <= TAUNT_RANGE || this.lastChantDistance > CHANT_RANGE) return;
        const echo = this.ensureChantEchoAudio(index);
        if (!echo) return;
        this.stopEchoAudio(echo);
        echo.volume = clamp(this.volume * this.chantGain * CHANT_ECHO_LEVELS[index], 0, 1);
        try {
          const playback = echo.play();
          if (playback && typeof playback.then === 'function') void playback.catch(() => undefined);
        } catch {
          // An unavailable echo layer should not affect the primary voice or gameplay.
        }
      }, delay);
      this.chantEchoTimers.push(timer);
    });
  }

  private scheduleNextChant(delaySeconds: number) {
    this.clearChantRepeatTimer();
    this.chantRepeatTimer = window.setTimeout(() => {
      this.chantRepeatTimer = null;
      if (!this.chantActive || this.isPaused || this.isMuted || this.chantFailed
        || this.lastChantDistance <= TAUNT_RANGE || this.lastChantDistance > CHANT_RANGE) return;
      this.playChant();
    }, delaySeconds * 1000);
  }

  private playChant() {
    if (this.isPaused || this.isMuted || !this.chantActive || this.chantPlaying || this.chantPending
      || this.chantFailed || this.lastChantDistance <= TAUNT_RANGE || this.lastChantDistance > CHANT_RANGE) return;
    const chant = this.ensureChantAudio();
    if (!chant) {
      this.failChant();
      return;
    }

    try {
      chant.pause();
      try {
        chant.currentTime = 0;
      } catch {
        // Starting from zero is best-effort until the small file is ready.
      }
      this.updateChantVolume(this.lastChantDistance);
      this.chantPending = true;
      const request = ++this.chantRequest;
      this.scheduleChantEchoes(request);
      const playback = chant.play();
      if (playback && typeof playback.then === 'function') {
        void playback.then(() => {
          if (request !== this.chantRequest) return;
          this.chantPending = false;
          if (this.isPaused || !this.chantActive || this.lastChantDistance <= TAUNT_RANGE) {
            this.stopChant();
            return;
          }
          this.chantPlaying = !chant.ended;
        }).catch(() => {
          if (request !== this.chantRequest) return;
          this.failChant();
        });
      } else {
        this.chantPending = false;
        this.chantPlaying = !chant.ended;
      }
    } catch {
      this.failChant();
    }
  }

  private updateVoiceCues(distance: number) {
    this.updateTauntVolume(distance);
    if (this.isPaused) {
      this.stopChant();
      return;
    }
    if (distance <= TAUNT_RANGE) {
      this.stopChant();
      this.playTaunt();
      return;
    }
    if (this.tauntAudio && !this.tauntAudio.paused && !this.tauntAudio.ended) {
      this.stopChant();
      return;
    }
    if (distance > CHANT_RANGE) {
      this.stopChant();
      return;
    }

    this.chantActive = true;
    this.updateChantVolume(distance);
    if (this.isMuted || this.chantFailed) return;
    if (!this.chantPlaying && !this.chantPending && this.chantRepeatTimer === null) this.playChant();
  }

  private limitTauntPlayback(taunt: HTMLAudioElement) {
    this.tauntStopTimer = window.setTimeout(() => {
      if (this.tauntAudio === taunt) {
        taunt.pause();
        try {
          taunt.currentTime = 0;
        } catch {
          // Seeking is best-effort when the browser is still buffering.
        }
      }
      this.tauntStopTimer = null;
    }, TAUNT_MAX_DURATION_MS);
  }

  private playTaunt() {
    if (this.isPaused || this.isMuted || this.tauntPlayed || this.tauntPending || this.tauntFailed) return;
    const taunt = this.ensureTauntAudio();
    if (!taunt) {
      this.tauntFailed = true;
      return;
    }

    try {
      taunt.pause();
      try {
        taunt.currentTime = 0;
      } catch {
        // Starting from zero is best-effort until the small file is ready.
      }
      taunt.volume = this.isMuted ? 0 : clamp(this.volume * this.tauntGain, 0, 1);
      this.tauntPending = true;
      const request = ++this.tauntRequest;
      const playback = taunt.play();
      if (playback && typeof playback.then === 'function') {
        void playback.then(() => {
          if (request !== this.tauntRequest) return;
          this.tauntPending = false;
          if (this.isPaused) {
            this.stopTaunt();
            return;
          }
          this.tauntPlayed = true;
          this.limitTauntPlayback(taunt);
        }).catch(() => {
          if (request !== this.tauntRequest) return;
          this.tauntPending = false;
          if (!this.isPaused) this.tauntFailed = true;
        });
      } else {
        this.tauntPending = false;
        this.tauntPlayed = true;
        this.limitTauntPlayback(taunt);
      }
    } catch {
      this.tauntPending = false;
      this.tauntFailed = true;
    }
  }

  begin() {
    this.stopTaunt();
    this.stopChant();
    this.tauntPlayed = false;
    this.tauntFailed = false;
    this.chantFailed = false;
    this.lastChantDistance = CHANT_RANGE;
    this.isPaused = false;
    const context = this.ensureContext();
    this.preloadTaunt();
    this.preloadChant();
    if (!context) return;
    this.updateMasterGain();
    void context.resume().catch(() => undefined);
    if (!this.started) {
      this.started = true;
      this.door();
      this.playTone(135, 68, 0.38, 'sine', 0.13);
    }
  }

  setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.tauntAudio) this.tauntAudio.volume = muted ? 0 : clamp(this.volume * this.tauntGain, 0, 1);
    this.updateChantVolume(this.lastChantDistance);
    this.updateMasterGain();
  }

  toggleMuted() {
    this.setMuted(!this.isMuted);
    return this.isMuted;
  }

  setPaused(paused: boolean) {
    this.isPaused = paused;
    if (paused) {
      this.stopTaunt();
      this.stopChant();
    }
    this.updateMasterGain();
  }

  get muted() {
    return this.isMuted;
  }

  setVolume(volume: number) {
    this.volume = clamp(volume, 0, 1);
    if (this.tauntAudio) this.tauntAudio.volume = this.isMuted ? 0 : clamp(this.volume * this.tauntGain, 0, 1);
    this.updateChantVolume(this.lastChantDistance);
    this.updateMasterGain();
  }

  private updateMasterGain() {
    if (!this.master || !this.context) return;
    const target = this.isMuted ? 0 : this.volume * (this.isPaused ? 0.08 : 1);
    this.master.gain.setTargetAtTime(target, this.context.currentTime, 0.08);
  }

  private setPosition(panner: PannerNode | null, position: Coordinates) {
    if (!panner || !this.context) return;
    const now = this.context.currentTime;
    const set = (param: AudioParam, value: number) => param.setTargetAtTime(value, now, 0.08);
    if (panner.positionX) {
      set(panner.positionX, position.x);
      set(panner.positionY, position.y ?? 1.4);
      set(panner.positionZ, position.z);
    } else {
      panner.setPosition(position.x, position.y ?? 1.4, position.z);
    }
  }

  update(player: Coordinates & { yaw: number }, enemy: Coordinates, distance: number, delta: number) {
    this.updateVoiceCues(distance);
    if (!this.context) return;
    const context = this.context;
    const listener = context.listener;
    const now = context.currentTime;
    const set = (param: AudioParam, value: number) => param.setTargetAtTime(value, now, 0.12);
    if (listener.positionX) {
      set(listener.positionX, player.x);
      set(listener.positionY, player.y ?? 1.6);
      set(listener.positionZ, player.z);
      set(listener.forwardX, Math.sin(player.yaw));
      set(listener.forwardY, 0);
      set(listener.forwardZ, -Math.cos(player.yaw));
      set(listener.upX, 0);
      set(listener.upY, 1);
      set(listener.upZ, 0);
    } else {
      listener.setPosition(player.x, player.y ?? 1.6, player.z);
      listener.setOrientation(Math.sin(player.yaw), 0, -Math.cos(player.yaw), 0, 1, 0);
    }

    const proximity = clamp(1 - distance / 28, 0, 1);
    this.setPosition(this.dronePanner, { x: enemy.x, y: 1.55, z: enemy.z });
    this.setPosition(this.breathPanner, { x: enemy.x, y: 1.45, z: enemy.z });
    if (this.droneGain) set(this.droneGain.gain, 0.002 + proximity * proximity * 0.075);
    if (this.droneOscillator) set(this.droneOscillator.frequency, 48 + proximity * 76);
    if (this.breathGain) {
      const breathPulse = 0.48 + Math.sin(now * (2.6 + proximity * 1.7)) * 0.34;
      set(this.breathGain.gain, proximity * proximity * breathPulse * 0.11);
    }
    if (this.ambienceGain) set(this.ambienceGain.gain, 0.12 + proximity * 0.08);

    this.stepClock -= delta;
    if (distance < 42 && this.stepClock <= 0) {
      this.stepClock = 1.18 - proximity * 0.58;
      this.enemyFootstep(proximity);
    }
    this.sparkClock -= delta;
    if (this.sparkClock <= 0) {
      this.sparkClock = 8 + Math.random() * 13;
      if (Math.random() < 0.72) this.electricalTick();
    }
    if (this.lastProximity < 0.66 && proximity >= 0.66) this.stinger();
    this.lastProximity = proximity;
  }

  private playTone(startFrequency: number, endFrequency: number, duration: number, type: OscillatorType, gainAmount: number) {
    const context = this.ensureContext();
    if (!context || !this.master) return;
    try {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime;
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(Math.max(1, startFrequency), now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), now + duration);
      gain.gain.setValueAtTime(Math.max(0.0001, gainAmount), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(gain);
      gain.connect(this.master);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.02);
    } catch {
      // Audio is an enhancement; browser policy or a device without Web Audio should never stop play.
    }
  }

  private enemyFootstep(proximity: number) {
    this.playTone(78 + proximity * 34, 42, 0.18, 'triangle', 0.045 + proximity * 0.05);
    this.playNoiseThump(0.12, 0.025 + proximity * 0.04);
  }

  private playNoiseThump(duration: number, amount: number) {
    const context = this.context;
    if (!context || !this.noiseBuffer || !this.master) return;
    try {
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const gain = context.createGain();
      source.buffer = this.noiseBuffer;
      filter.type = 'lowpass';
      filter.frequency.value = 190;
      const now = context.currentTime;
      gain.gain.setValueAtTime(amount, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(now, Math.random() * 0.7, duration);
    } catch {
      // Ignore a transient audio-node failure.
    }
  }

  private electricalTick() {
    this.playTone(780 + Math.random() * 200, 230, 0.08, 'square', 0.012);
  }

  stinger() {
    this.playTone(160, 1040, 0.42, 'sawtooth', 0.13);
    this.playTone(690, 110, 0.52, 'triangle', 0.09);
    this.playNoiseThump(0.38, 0.12);
  }

  jumpscare() {
    this.playTone(74, 1220, 0.68, 'sawtooth', 0.28);
    this.playTone(1180, 95, 0.62, 'square', 0.12);
    this.playNoiseThump(0.58, 0.23);
  }

  door() {
    this.playTone(115, 48, 0.28, 'triangle', 0.11);
    this.playTone(480, 150, 0.18, 'square', 0.025);
  }

  jump() {
    this.playTone(210, 420, 0.12, 'triangle', 0.045);
  }

  playerFootstep() {
    this.playTone(84, 54, 0.09, 'triangle', 0.018);
  }

  dispose() {
    this.stopTaunt();
    this.stopChant();
    if (this.chantAudio) {
      this.stopEchoAudio(this.chantAudio);
      this.chantAudio.onended = null;
      this.chantAudio.onerror = null;
    }
    this.chantEchoAudios.forEach((echo) => this.stopEchoAudio(echo));
    if (!this.context) return;
    try {
      void this.context.close().catch(() => undefined);
    } catch {
      // Browsers may already have closed the AudioContext.
    }
    this.context = null;
    this.started = false;
  }
}
