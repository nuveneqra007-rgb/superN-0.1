// =============================================================
// SoundEffects.ts — Síntesis de audio procedimental (Web Audio API)
// Sin dependencias externas ni archivos pesados de audio
// =============================================================

class SoundEngine {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private sharedNoiseBuffer: AudioBuffer | null = null;
  private activeShellVoices: number = 0;
  private activeGunshotVoices: number = 0;
  private lastGunshotByType: Record<string, number> = {};

  private initContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public resumeAudio() {
    this.initContext();
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public playPunch() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.12);

    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.12);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.13);
  }

  public playHit() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.18);

    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.19);
  }

  public playHeavyCharge() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.linearRampToValueAtTime(380, t + 0.35);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.linearRampToValueAtTime(0.25, t + 0.35);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.36);
  }

  public playHeavySmash() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Sub-bass thump
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.28);
    oscGain.gain.setValueAtTime(0.7, t);
    oscGain.gain.exponentialRampToValueAtTime(0.01, t + 0.28);
    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.29);

    // Impact burst
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.18);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, t);
    filter.frequency.exponentialRampToValueAtTime(100, t + 0.18);
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.5, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.ctx.destination);
    noise.start(t);
    noise.stop(t + 0.18);
  }

  public playSlide() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.22);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, t);
    filter.frequency.exponentialRampToValueAtTime(220, t + 0.22);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.22);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(t);
    noise.stop(t + 0.23);
  }

  public playGrapple() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.12);
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.12);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  public playThrow() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.18);
    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  public playSwordSwing() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Silbido aerodinámico del filo cortando el aire
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.14);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, t);
    filter.frequency.exponentialRampToValueAtTime(450, t + 0.14);
    filter.Q.setValueAtTime(3.5, t);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.14);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(t);
    noise.stop(t + 0.14);

    // Resonancia metálica sutil
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(850, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.12);
    oscGain.gain.setValueAtTime(0.15, t);
    oscGain.gain.exponentialRampToValueAtTime(0.01, t + 0.12);
    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  public playBladeHit() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Resonancia aguda de impacto de acero / filo
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1250, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.16);
    oscGain.gain.setValueAtTime(0.5, t);
    oscGain.gain.exponentialRampToValueAtTime(0.01, t + 0.16);
    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);

    // Ruido de corte lacerante
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.15);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(400, t + 0.15);
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.4, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.ctx.destination);
    noise.start(t);
    noise.stop(t + 0.15);
  }

  public playHeavyBladeSlash() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;

    // Sonido demoledor de tajo pesado con resonancia armónica
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(450, t);
    osc1.frequency.exponentialRampToValueAtTime(60, t + 0.28);
    gain1.gain.setValueAtTime(0.45, t);
    gain1.gain.exponentialRampToValueAtTime(0.01, t + 0.28);
    osc1.connect(gain1);
    gain1.connect(this.ctx.destination);
    osc1.start(t);
    osc1.stop(t + 0.29);

    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1400, t);
    osc2.frequency.exponentialRampToValueAtTime(220, t + 0.22);
    gain2.gain.setValueAtTime(0.3, t);
    gain2.gain.exponentialRampToValueAtTime(0.01, t + 0.22);
    osc2.connect(gain2);
    gain2.connect(this.ctx.destination);
    osc2.start(t);
    osc2.stop(t + 0.23);
  }

  public playNinjaMacheteSlash() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.06);

    // Filo metálico rápido con estela ígnea
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(680 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(140 * jitter, t + 0.16);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.16);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);

    const noise = this.createNoiseSource(0.18);
    if (noise) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400 * jitter, t);
      filter.frequency.exponentialRampToValueAtTime(700 * jitter, t + 0.16);
      filter.Q.value = 1.6;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.35, t);
      nGain.gain.exponentialRampToValueAtTime(0.01, t + 0.17);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.ctx.destination);
      noise.start(t);
      noise.stop(t + 0.18);
    }
  }

  public playNinjaKnifeThrust() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.06);

    // Estocada quirúrgica ultrarrápida con chasquido metálico agudo
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1250 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(290 * jitter, t + 0.09);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);

    const noise = this.createNoiseSource(0.11);
    if (noise) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1800 * jitter, t);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.28, t);
      nGain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.ctx.destination);
      noise.start(t);
      noise.stop(t + 0.11);
    }
  }

  public playNinjaBatonStrike() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.06);

    // Latigazo descendente de porra táctica + golpe sordo seco
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(88 * jitter, t + 0.14);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);

    const noise = this.createNoiseSource(0.14);
    if (noise) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400 * jitter, t);
      filter.frequency.exponentialRampToValueAtTime(420 * jitter, t + 0.13);
      filter.Q.value = 1.9;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.3, t);
      nGain.gain.exponentialRampToValueAtTime(0.01, t + 0.14);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.ctx.destination);
      noise.start(t);
      noise.stop(t + 0.14);
    }
  }

  public playNinjaShockBatonThunderSlam() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.06);

    // Carga eléctrica inicial + trueno descendente del salto shinobi
    const arcOsc = this.ctx.createOscillator();
    const arcGain = this.ctx.createGain();
    arcOsc.type = 'sawtooth';
    arcOsc.frequency.setValueAtTime(1650 * jitter, t);
    arcOsc.frequency.exponentialRampToValueAtTime(420 * jitter, t + 0.06);
    arcOsc.frequency.exponentialRampToValueAtTime(1950 * jitter, t + 0.09);
    arcOsc.frequency.exponentialRampToValueAtTime(110 * jitter, t + 0.24);
    arcGain.gain.setValueAtTime(0.18, t);
    arcGain.gain.exponentialRampToValueAtTime(0.32, t + 0.065);
    arcGain.gain.exponentialRampToValueAtTime(0.008, t + 0.25);
    arcOsc.connect(arcGain);
    arcGain.connect(this.ctx.destination);
    arcOsc.start(t);
    arcOsc.stop(t + 0.26);

    // Pulso sub-grave del impacto eléctrico contra el suelo
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(220 * jitter, t + 0.045);
    subOsc.frequency.exponentialRampToValueAtTime(54 * jitter, t + 0.22);
    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.setValueAtTime(0.34, t + 0.045);
    subGain.gain.exponentialRampToValueAtTime(0.008, t + 0.23);
    subOsc.connect(subGain);
    subGain.connect(this.ctx.destination);
    subOsc.start(t + 0.04);
    subOsc.stop(t + 0.24);

    // Chisporroteo de arco voltaico
    const noise = this.createNoiseSource(0.2);
    if (noise) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2400 * jitter, t);
      filter.frequency.exponentialRampToValueAtTime(950 * jitter, t + 0.19);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.26, t + 0.04);
      nGain.gain.exponentialRampToValueAtTime(0.008, t + 0.2);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.ctx.destination);
      noise.start(t);
      noise.stop(t + 0.2);
    }
  }

  public playNinjaWhipCrack() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.06);

    // Silbido ascendente del látigo cortando el aire + chasquido supersónico explosivo
    const airNoise = this.createNoiseSource(0.11);
    if (airNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(680 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(3200 * jitter, t + 0.055);
      bp.Q.value = 2.4;
      const aGain = this.ctx.createGain();
      aGain.gain.setValueAtTime(0.16, t);
      aGain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
      airNoise.connect(bp);
      bp.connect(aGain);
      aGain.connect(this.ctx.destination);
      airNoise.start(t);
      airNoise.stop(t + 0.11);
    }

    // Chasquido supersónico agudo en el punto de impacto (t + 0.045s)
    const crackOsc = this.ctx.createOscillator();
    const crackGain = this.ctx.createGain();
    crackOsc.type = 'triangle';
    crackOsc.frequency.setValueAtTime(2200 * jitter, t + 0.045);
    crackOsc.frequency.exponentialRampToValueAtTime(240 * jitter, t + 0.12);
    crackGain.gain.setValueAtTime(0.001, t);
    crackGain.gain.setValueAtTime(0.36, t + 0.045);
    crackGain.gain.exponentialRampToValueAtTime(0.008, t + 0.13);
    crackOsc.connect(crackGain);
    crackGain.connect(this.ctx.destination);
    crackOsc.start(t + 0.04);
    crackOsc.stop(t + 0.14);

    const snapNoise = this.createNoiseSource(0.09);
    if (snapNoise) {
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2800 * jitter, t + 0.045);
      const sGain = this.ctx.createGain();
      sGain.gain.setValueAtTime(0.001, t);
      sGain.gain.setValueAtTime(0.34, t + 0.045);
      sGain.gain.exponentialRampToValueAtTime(0.008, t + 0.13);
      snapNoise.connect(hp);
      hp.connect(sGain);
      sGain.connect(this.ctx.destination);
      snapNoise.start(t + 0.04);
      snapNoise.stop(t + 0.13);
    }
  }

  public playNinjaCueStickBreak() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.06);

    // Silbido de estocada lineal veloz + golpe seco de taco de madera contra bola de billar
    const thrustNoise = this.createNoiseSource(0.11);
    if (thrustNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(920 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(2500 * jitter, t + 0.05);
      bp.Q.value = 2.0;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.2, t);
      nGain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
      thrustNoise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.ctx.destination);
      thrustNoise.start(t);
      thrustNoise.stop(t + 0.11);
    }

    // Chasquido seco de madera + impacto de tacada en frame 1 (t + 0.045s)
    const clackOsc = this.ctx.createOscillator();
    const clackGain = this.ctx.createGain();
    clackOsc.type = 'triangle';
    clackOsc.frequency.setValueAtTime(1480 * jitter, t + 0.045);
    clackOsc.frequency.exponentialRampToValueAtTime(160 * jitter, t + 0.125);
    clackGain.gain.setValueAtTime(0.001, t);
    clackGain.gain.setValueAtTime(0.36, t + 0.045);
    clackGain.gain.exponentialRampToValueAtTime(0.008, t + 0.13);
    clackOsc.connect(clackGain);
    clackGain.connect(this.ctx.destination);
    clackOsc.start(t + 0.04);
    clackOsc.stop(t + 0.14);

    // Armónico agudo cristalino tipo saque de billar ("break shot")
    const pingOsc = this.ctx.createOscillator();
    const pingGain = this.ctx.createGain();
    pingOsc.type = 'sine';
    pingOsc.frequency.setValueAtTime(2650 * jitter, t + 0.048);
    pingOsc.frequency.exponentialRampToValueAtTime(980 * jitter, t + 0.11);
    pingGain.gain.setValueAtTime(0.001, t);
    pingGain.gain.setValueAtTime(0.18, t + 0.048);
    pingGain.gain.exponentialRampToValueAtTime(0.005, t + 0.12);
    pingOsc.connect(pingGain);
    pingGain.connect(this.ctx.destination);
    pingOsc.start(t + 0.045);
    pingOsc.stop(t + 0.125);
  }

  public playNinjaUnarmedRush() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.06);

    // Salto ágil cortando el aire al despegar (t = 0.00s)
    const leapNoise = this.createNoiseSource(0.11);
    if (leapNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(750 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(2200 * jitter, t + 0.06);
      bp.Q.value = 1.8;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.22, t);
      nGain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
      leapNoise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.ctx.destination);
      leapNoise.start(t);
      leapNoise.stop(t + 0.11);
    }

    // Patada voladora (Frame 1 ~0.035s)
    const kickOsc = this.ctx.createOscillator();
    const kickGain = this.ctx.createGain();
    kickOsc.type = 'triangle';
    kickOsc.frequency.setValueAtTime(580 * jitter, t + 0.035);
    kickOsc.frequency.exponentialRampToValueAtTime(140 * jitter, t + 0.1);
    kickGain.gain.setValueAtTime(0.001, t);
    kickGain.gain.setValueAtTime(0.28, t + 0.035);
    kickGain.gain.exponentialRampToValueAtTime(0.008, t + 0.105);
    kickOsc.connect(kickGain);
    kickGain.connect(this.ctx.destination);
    kickOsc.start(t + 0.03);
    kickOsc.stop(t + 0.11);

    // Puño de onda expansiva (Frame 2 ~0.095s)
    const punchOsc = this.ctx.createOscillator();
    const punchGain = this.ctx.createGain();
    punchOsc.type = 'sawtooth';
    punchOsc.frequency.setValueAtTime(420 * jitter, t + 0.095);
    punchOsc.frequency.exponentialRampToValueAtTime(78 * jitter, t + 0.21);
    punchGain.gain.setValueAtTime(0.001, t);
    punchGain.gain.setValueAtTime(0.32, t + 0.095);
    punchGain.gain.exponentialRampToValueAtTime(0.008, t + 0.22);
    punchOsc.connect(punchGain);
    punchGain.connect(this.ctx.destination);
    punchOsc.start(t + 0.09);
    punchOsc.stop(t + 0.23);

    // Estallido seco de choque aéreo en Frame 2
    const burstNoise = this.createNoiseSource(0.11);
    if (burstNoise) {
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(1800 * jitter, t + 0.095);
      hp.Q.value = 1.4;
      const bGain = this.ctx.createGain();
      bGain.gain.setValueAtTime(0.001, t);
      bGain.gain.setValueAtTime(0.28, t + 0.095);
      bGain.gain.exponentialRampToValueAtTime(0.008, t + 0.2);
      burstNoise.connect(hp);
      hp.connect(bGain);
      bGain.connect(this.ctx.destination);
      burstNoise.start(t + 0.09);
      burstNoise.stop(t + 0.205);
    }
  }

  public playNinjaAxeCleave() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.04);

    // Elevación pesada del hacha (windup Frame 0) + rugido de arco ígneo (Frame 1)
    const whooshNoise = this.createNoiseSource(0.28);
    if (whooshNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(320 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(1650 * jitter, t + 0.09);
      bp.frequency.exponentialRampToValueAtTime(220 * jitter, t + 0.27);
      bp.Q.value = 1.6;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.08, t);
      nGain.gain.linearRampToValueAtTime(0.42, t + 0.085);
      nGain.gain.exponentialRampToValueAtTime(0.008, t + 0.27);
      whooshNoise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.ctx.destination);
      whooshNoise.start(t);
      whooshNoise.stop(t + 0.28);
    }

    // Filo metálico pesado cortando el aire en Frame 1 (~0.065s)
    const edgeOsc = this.ctx.createOscillator();
    const edgeGain = this.ctx.createGain();
    edgeOsc.type = 'sawtooth';
    edgeOsc.frequency.setValueAtTime(760 * jitter, t + 0.065);
    edgeOsc.frequency.exponentialRampToValueAtTime(145 * jitter, t + 0.21);
    edgeGain.gain.setValueAtTime(0.001, t);
    edgeGain.gain.setValueAtTime(0.26, t + 0.065);
    edgeGain.gain.exponentialRampToValueAtTime(0.006, t + 0.22);
    edgeOsc.connect(edgeGain);
    edgeGain.connect(this.ctx.destination);
    edgeOsc.start(t + 0.06);
    edgeOsc.stop(t + 0.225);

    // Impacto sordo de caída en cuclillas en Frame 2 (~0.145s)
    const slamOsc = this.ctx.createOscillator();
    const slamGain = this.ctx.createGain();
    slamOsc.type = 'triangle';
    slamOsc.frequency.setValueAtTime(160 * jitter, t + 0.145);
    slamOsc.frequency.exponentialRampToValueAtTime(42, t + 0.27);
    slamGain.gain.setValueAtTime(0.001, t);
    slamGain.gain.setValueAtTime(0.34, t + 0.145);
    slamGain.gain.exponentialRampToValueAtTime(0.008, t + 0.275);
    slamOsc.connect(slamGain);
    slamGain.connect(this.ctx.destination);
    slamOsc.start(t + 0.14);
    slamOsc.stop(t + 0.28);
  }

  public playNinjaBatHomeRun() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.04);

    // Zumbido rápido de swing horizontal (Frame 0 -> Frame 1)
    const swingNoise = this.createNoiseSource(0.2);
    if (swingNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(1950 * jitter, t + 0.065);
      bp.frequency.exponentialRampToValueAtTime(340 * jitter, t + 0.19);
      bp.Q.value = 1.9;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.08, t);
      nGain.gain.linearRampToValueAtTime(0.36, t + 0.06);
      nGain.gain.exponentialRampToValueAtTime(0.008, t + 0.19);
      swingNoise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.ctx.destination);
      swingNoise.start(t);
      swingNoise.stop(t + 0.2);
    }

    // Estallido seco de madera Home Run en Frame 1 (~0.055s)
    const crackOsc = this.ctx.createOscillator();
    const crackGain = this.ctx.createGain();
    crackOsc.type = 'triangle';
    crackOsc.frequency.setValueAtTime(520 * jitter, t + 0.055);
    crackOsc.frequency.exponentialRampToValueAtTime(95 * jitter, t + 0.17);
    crackGain.gain.setValueAtTime(0.001, t);
    crackGain.gain.setValueAtTime(0.38, t + 0.055);
    crackGain.gain.exponentialRampToValueAtTime(0.008, t + 0.18);
    crackOsc.connect(crackGain);
    crackGain.connect(this.ctx.destination);
    crackOsc.start(t + 0.05);
    crackOsc.stop(t + 0.185);
  }

  public playNinjaLeadPipeSlam() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.04);

    // Descenso pesado del tubo de plomo (Frame 0 -> Frame 1)
    const swingNoise = this.createNoiseSource(0.24);
    if (swingNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(1450 * jitter, t + 0.065);
      bp.frequency.exponentialRampToValueAtTime(220 * jitter, t + 0.23);
      bp.Q.value = 1.7;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.08, t);
      nGain.gain.linearRampToValueAtTime(0.38, t + 0.065);
      nGain.gain.exponentialRampToValueAtTime(0.008, t + 0.23);
      swingNoise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.ctx.destination);
      swingNoise.start(t);
      swingNoise.stop(t + 0.24);
    }

    // Impacto metálico hueco del tubo contra el suelo en Frame 1 (~0.065s)
    const pipeClangOsc = this.ctx.createOscillator();
    const pipeClangGain = this.ctx.createGain();
    pipeClangOsc.type = 'triangle';
    pipeClangOsc.frequency.setValueAtTime(640 * jitter, t + 0.065);
    pipeClangOsc.frequency.exponentialRampToValueAtTime(215 * jitter, t + 0.21);
    pipeClangGain.gain.setValueAtTime(0.001, t);
    pipeClangGain.gain.setValueAtTime(0.32, t + 0.065);
    pipeClangGain.gain.exponentialRampToValueAtTime(0.006, t + 0.22);
    pipeClangOsc.connect(pipeClangGain);
    pipeClangGain.connect(this.ctx.destination);
    pipeClangOsc.start(t + 0.06);
    pipeClangOsc.stop(t + 0.225);

    // Golpe sísmico grave de choque contra el piso
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(145 * jitter, t + 0.065);
    subOsc.frequency.exponentialRampToValueAtTime(42, t + 0.25);
    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.setValueAtTime(0.38, t + 0.065);
    subGain.gain.exponentialRampToValueAtTime(0.008, t + 0.26);
    subOsc.connect(subGain);
    subGain.connect(this.ctx.destination);
    subOsc.start(t + 0.06);
    subOsc.stop(t + 0.265);
  }

  public playNinjaHammerSlam() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.04);

    // Arco descendente pesado del mazo de obra (Frame 0 -> Frame 1)
    const swingNoise = this.createNoiseSource(0.28);
    if (swingNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(280 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(1280 * jitter, t + 0.075);
      bp.frequency.exponentialRampToValueAtTime(180 * jitter, t + 0.27);
      bp.Q.value = 1.5;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.08, t);
      nGain.gain.linearRampToValueAtTime(0.42, t + 0.07);
      nGain.gain.exponentialRampToValueAtTime(0.008, t + 0.27);
      swingNoise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.ctx.destination);
      swingNoise.start(t);
      swingNoise.stop(t + 0.28);
    }

    // Impacto macizo de acero de mazo contra concreto en Frame 1 (~0.07s)
    const anvilOsc = this.ctx.createOscillator();
    const anvilGain = this.ctx.createGain();
    anvilOsc.type = 'triangle';
    anvilOsc.frequency.setValueAtTime(420 * jitter, t + 0.07);
    anvilOsc.frequency.exponentialRampToValueAtTime(135 * jitter, t + 0.25);
    anvilGain.gain.setValueAtTime(0.001, t);
    anvilGain.gain.setValueAtTime(0.36, t + 0.07);
    anvilGain.gain.exponentialRampToValueAtTime(0.006, t + 0.26);
    anvilOsc.connect(anvilGain);
    anvilGain.connect(this.ctx.destination);
    anvilOsc.start(t + 0.065);
    anvilOsc.stop(t + 0.265);

    // Retumbo sísmico profundo del golpe contra el suelo
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(125 * jitter, t + 0.07);
    subOsc.frequency.exponentialRampToValueAtTime(34, t + 0.3);
    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.setValueAtTime(0.44, t + 0.07);
    subGain.gain.exponentialRampToValueAtTime(0.008, t + 0.31);
    subOsc.connect(subGain);
    subGain.connect(this.ctx.destination);
    subOsc.start(t + 0.065);
    subOsc.stop(t + 0.315);
  }

  public playNinjaChainSlam() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.05);

    // Choque metálico de eslabones de acero + latigazo al impactar contra el suelo en Frame 1 (~0.06s)
    const whipNoise = this.createNoiseSource(0.2);
    if (whipNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(2900 * jitter, t + 0.06);
      bp.frequency.exponentialRampToValueAtTime(420 * jitter, t + 0.19);
      bp.Q.value = 2.0;
      const wGain = this.ctx.createGain();
      wGain.gain.setValueAtTime(0.08, t);
      wGain.gain.linearRampToValueAtTime(0.36, t + 0.055);
      wGain.gain.exponentialRampToValueAtTime(0.008, t + 0.19);
      whipNoise.connect(bp);
      bp.connect(wGain);
      wGain.connect(this.ctx.destination);
      whipNoise.start(t);
      whipNoise.stop(t + 0.2);
    }

    // Dos resonancias metálicas breves simulando eslabones de acero golpeando el suelo
    [0.055, 0.082].forEach((offset, idx) => {
      if (!this.ctx) return;
      const clangOsc = this.ctx.createOscillator();
      const clangGain = this.ctx.createGain();
      clangOsc.type = 'triangle';
      clangOsc.frequency.setValueAtTime((idx === 0 ? 1580 : 1140) * jitter, t + offset);
      clangOsc.frequency.exponentialRampToValueAtTime(260 * jitter, t + offset + 0.11);
      clangGain.gain.setValueAtTime(0.001, t);
      clangGain.gain.setValueAtTime(idx === 0 ? 0.32 : 0.22, t + offset);
      clangGain.gain.exponentialRampToValueAtTime(0.006, t + offset + 0.12);
      clangOsc.connect(clangGain);
      clangGain.connect(this.ctx.destination);
      clangOsc.start(t + offset - 0.005);
      clangOsc.stop(t + offset + 0.125);
    });
  }

  public playNinjaFlagpoleThrust() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.05);

    // Chiflido de tela ondeando + estocada larga del asta metálica al frente en Frame 1 (~0.06s)
    const flutterNoise = this.createNoiseSource(0.2);
    if (flutterNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(620 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(2200 * jitter, t + 0.06);
      bp.frequency.exponentialRampToValueAtTime(480 * jitter, t + 0.18);
      bp.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.linearRampToValueAtTime(0.32, t + 0.055);
      gain.gain.exponentialRampToValueAtTime(0.008, t + 0.19);
      flutterNoise.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      flutterNoise.start(t);
      flutterNoise.stop(t + 0.2);
    }

    // Golpe seco del mástil metálico en el punto de impacto
    const poleOsc = this.ctx.createOscillator();
    const poleGain = this.ctx.createGain();
    poleOsc.type = 'triangle';
    poleOsc.frequency.setValueAtTime(520 * jitter, t + 0.055);
    poleOsc.frequency.exponentialRampToValueAtTime(145 * jitter, t + 0.18);
    poleGain.gain.setValueAtTime(0.001, t);
    poleGain.gain.setValueAtTime(0.34, t + 0.055);
    poleGain.gain.exponentialRampToValueAtTime(0.008, t + 0.19);
    poleOsc.connect(poleGain);
    poleGain.connect(this.ctx.destination);
    poleOsc.start(t + 0.05);
    poleOsc.stop(t + 0.2);
  }

  public playNinjaChairSlam() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.05);

    // Barrido pesado en arco al bajar la silla + estruendo de madera/acero contra el suelo en Frame 1 (~0.06s)
    const swingNoise = this.createNoiseSource(0.22);
    if (swingNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(460 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(1650 * jitter, t + 0.06);
      bp.frequency.exponentialRampToValueAtTime(320 * jitter, t + 0.21);
      bp.Q.value = 1.4;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.linearRampToValueAtTime(0.4, t + 0.058);
      gain.gain.exponentialRampToValueAtTime(0.008, t + 0.21);
      swingNoise.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      swingNoise.start(t);
      swingNoise.stop(t + 0.22);
    }

    // Crujido seco de silla + golpe grave de impacto contra el suelo
    const crackOsc = this.ctx.createOscillator();
    const crackGain = this.ctx.createGain();
    crackOsc.type = 'square';
    crackOsc.frequency.setValueAtTime(640 * jitter, t + 0.055);
    crackOsc.frequency.exponentialRampToValueAtTime(95 * jitter, t + 0.16);
    crackGain.gain.setValueAtTime(0.001, t);
    crackGain.gain.setValueAtTime(0.26, t + 0.055);
    crackGain.gain.exponentialRampToValueAtTime(0.006, t + 0.17);
    crackOsc.connect(crackGain);
    crackGain.connect(this.ctx.destination);
    crackOsc.start(t + 0.05);
    crackOsc.stop(t + 0.175);

    const thudOsc = this.ctx.createOscillator();
    const thudGain = this.ctx.createGain();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(210 * jitter, t + 0.055);
    thudOsc.frequency.exponentialRampToValueAtTime(52 * jitter, t + 0.23);
    thudGain.gain.setValueAtTime(0.001, t);
    thudGain.gain.setValueAtTime(0.42, t + 0.055);
    thudGain.gain.exponentialRampToValueAtTime(0.008, t + 0.24);
    thudOsc.connect(thudGain);
    thudGain.connect(this.ctx.destination);
    thudOsc.start(t + 0.05);
    thudOsc.stop(t + 0.245);
  }

  public playNinjaPipeSwing() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.05);

    // Barrido ascendente rápido con tubo metálico ardiente (Frame 0 -> Frame 1)
    const swingNoise = this.createNoiseSource(0.21);
    if (swingNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(380 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(2100 * jitter, t + 0.055);
      bp.frequency.exponentialRampToValueAtTime(360 * jitter, t + 0.19);
      bp.Q.value = 1.8;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.linearRampToValueAtTime(0.36, t + 0.055);
      gain.gain.exponentialRampToValueAtTime(0.008, t + 0.2);
      swingNoise.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      swingNoise.start(t);
      swingNoise.stop(t + 0.21);
    }

    // Resonancia metálica hueca ascendente del tubo al cortar el aire
    const pipeOsc = this.ctx.createOscillator();
    const pipeGain = this.ctx.createGain();
    pipeOsc.type = 'triangle';
    pipeOsc.frequency.setValueAtTime(480 * jitter, t + 0.045);
    pipeOsc.frequency.exponentialRampToValueAtTime(920 * jitter, t + 0.095);
    pipeOsc.frequency.exponentialRampToValueAtTime(260 * jitter, t + 0.2);
    pipeGain.gain.setValueAtTime(0.001, t);
    pipeGain.gain.setValueAtTime(0.28, t + 0.045);
    pipeGain.gain.exponentialRampToValueAtTime(0.006, t + 0.21);
    pipeOsc.connect(pipeGain);
    pipeGain.connect(this.ctx.destination);
    pipeOsc.start(t + 0.04);
    pipeOsc.stop(t + 0.215);
  }

  public playNinjaBottleSmash() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.05);

    // Barrido descendente rápido con la botella en la mano (Frame 0 -> Frame 1)
    const swingNoise = this.createNoiseSource(0.16);
    if (swingNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(1950 * jitter, t + 0.05);
      bp.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.linearRampToValueAtTime(0.28, t + 0.048);
      gain.gain.exponentialRampToValueAtTime(0.008, t + 0.15);
      swingNoise.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      swingNoise.start(t);
      swingNoise.stop(t + 0.16);
    }

    // Estallido cristalino agudo de vidrio verde rompiéndose en Frame 1 (~0.05s)
    const shatterNoise = this.createNoiseSource(0.19);
    if (shatterNoise) {
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3400 * jitter, t + 0.048);
      const sGain = this.ctx.createGain();
      sGain.gain.setValueAtTime(0.001, t);
      sGain.gain.setValueAtTime(0.38, t + 0.05);
      sGain.gain.exponentialRampToValueAtTime(0.006, t + 0.22);
      shatterNoise.connect(hp);
      hp.connect(sGain);
      sGain.connect(this.ctx.destination);
      shatterNoise.start(t + 0.045);
      shatterNoise.stop(t + 0.23);
    }

    // Destellos agudos de esquirlas de vidrio cayendo
    [0.052, 0.088].forEach((offset, idx) => {
      if (!this.ctx) return;
      const glintOsc = this.ctx.createOscillator();
      const glintGain = this.ctx.createGain();
      glintOsc.type = 'triangle';
      glintOsc.frequency.setValueAtTime((idx === 0 ? 2250 : 2850) * jitter, t + offset);
      glintOsc.frequency.exponentialRampToValueAtTime(1180 * jitter, t + offset + 0.08);
      glintGain.gain.setValueAtTime(0.001, t);
      glintGain.gain.setValueAtTime(idx === 0 ? 0.22 : 0.15, t + offset);
      glintGain.gain.exponentialRampToValueAtTime(0.005, t + offset + 0.09);
      glintOsc.connect(glintGain);
      glintGain.connect(this.ctx.destination);
      glintOsc.start(t + offset - 0.004);
      glintOsc.stop(t + offset + 0.095);
    });
  }

  public playNinjaTeapotSplash() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.05);

    // Barrido con la tetera/greca pesada seguido de salpicón caliente en Frame 1 (~0.05s)
    const splashNoise = this.createNoiseSource(0.24);
    if (splashNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(1750 * jitter, t + 0.05);
      bp.frequency.exponentialRampToValueAtTime(620 * jitter, t + 0.22);
      bp.Q.value = 1.2;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.linearRampToValueAtTime(0.34, t + 0.052);
      gain.gain.exponentialRampToValueAtTime(0.008, t + 0.23);
      splashNoise.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      splashNoise.start(t);
      splashNoise.stop(t + 0.24);
    }

    // Siseo agudo de vapor hirviendo saliendo del líquido derramado (Frame 1 -> Frame 2)
    const steamNoise = this.createNoiseSource(0.26);
    if (steamNoise) {
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2800 * jitter, t + 0.048);
      const sGain = this.ctx.createGain();
      sGain.gain.setValueAtTime(0.001, t);
      sGain.gain.setValueAtTime(0.26, t + 0.052);
      sGain.gain.exponentialRampToValueAtTime(0.006, t + 0.29);
      steamNoise.connect(hp);
      hp.connect(sGain);
      sGain.connect(this.ctx.destination);
      steamNoise.start(t + 0.045);
      steamNoise.stop(t + 0.3);
    }

    // Resonancia metálica breve de la greca de hierro fundido
    const kettleOsc = this.ctx.createOscillator();
    const kettleGain = this.ctx.createGain();
    kettleOsc.type = 'triangle';
    kettleOsc.frequency.setValueAtTime(680 * jitter, t + 0.048);
    kettleOsc.frequency.exponentialRampToValueAtTime(210 * jitter, t + 0.17);
    kettleGain.gain.setValueAtTime(0.001, t);
    kettleGain.gain.setValueAtTime(0.24, t + 0.048);
    kettleGain.gain.exponentialRampToValueAtTime(0.006, t + 0.18);
    kettleOsc.connect(kettleGain);
    kettleGain.connect(this.ctx.destination);
    kettleOsc.start(t + 0.045);
    kettleOsc.stop(t + 0.185);
  }

  public playNinjaPillowSmash() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.05);

    // Ráfaga acolchada de plumas y tela abriéndose en el aire (Frame 0 -> Frame 1)
    const poofNoise = this.createNoiseSource(0.24);
    if (poofNoise) {
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(340 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(1450 * jitter, t + 0.055);
      bp.frequency.exponentialRampToValueAtTime(420 * jitter, t + 0.23);
      bp.Q.value = 0.9;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.linearRampToValueAtTime(0.32, t + 0.052);
      gain.gain.exponentialRampToValueAtTime(0.008, t + 0.23);
      poofNoise.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      poofNoise.start(t);
      poofNoise.stop(t + 0.24);
    }

    // Impacto sordo y mullido pero con gran empuje en Frame 1 (~0.05s)
    const thumpOsc = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(175 * jitter, t + 0.048);
    thumpOsc.frequency.exponentialRampToValueAtTime(46, t + 0.21);
    thumpGain.gain.setValueAtTime(0.001, t);
    thumpGain.gain.setValueAtTime(0.38, t + 0.05);
    thumpGain.gain.exponentialRampToValueAtTime(0.008, t + 0.22);
    thumpOsc.connect(thumpGain);
    thumpGain.connect(this.ctx.destination);
    thumpOsc.start(t + 0.045);
    thumpOsc.stop(t + 0.225);
  }

  private pitchJitter(amount: number = 0.06): number {
    return 1 + (Math.random() * 2 - 1) * amount;
  }

  private getSharedNoiseBuffer(minDurationSec: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const neededSamples = Math.max(1, Math.floor(this.ctx.sampleRate * Math.max(1.5, minDurationSec)));
    if (!this.sharedNoiseBuffer || this.sharedNoiseBuffer.length < neededSamples) {
      const buffer = this.ctx.createBuffer(1, neededSamples, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < neededSamples; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.sharedNoiseBuffer = buffer;
    }
    return this.sharedNoiseBuffer;
  }

  private createNoiseSource(durationSec: number): AudioBufferSourceNode | null {
    if (!this.ctx) return null;
    const buffer = this.getSharedNoiseBuffer(durationSec);
    if (!buffer) return null;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    return source;
  }

  public playMeleeSwing(comboStep: number = 0) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.07);
    const noise = this.createNoiseSource(0.09);
    if (noise) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const baseFreq = comboStep >= 2 ? 420 : 620;
      filter.frequency.setValueAtTime(baseFreq * jitter, t);
      filter.frequency.exponentialRampToValueAtTime(190 * jitter, t + 0.08);
      filter.Q.value = 2.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(comboStep >= 2 ? 0.22 : 0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.005, t + 0.08);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(t);
      noise.stop(t + 0.09);
    }

    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((comboStep >= 2 ? 170 : 210) * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.09);
    oscGain.gain.setValueAtTime(0.18, t);
    oscGain.gain.exponentialRampToValueAtTime(0.005, t + 0.09);
    osc.connect(oscGain);
    oscGain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playMeleeHit(heavy: boolean = false) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.06);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime((heavy ? 130 : 175) * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + (heavy ? 0.16 : 0.1));

    gain.gain.setValueAtTime(heavy ? 0.45 : 0.34, t);
    gain.gain.exponentialRampToValueAtTime(0.008, t + (heavy ? 0.16 : 0.1));

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + (heavy ? 0.17 : 0.11));
  }

  public playKnifeSlash() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.06);
    const noise = this.createNoiseSource(0.08);
    if (noise) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2400 * jitter, t);
      filter.frequency.exponentialRampToValueAtTime(950, t + 0.07);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.005, t + 0.07);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(t);
      noise.stop(t + 0.08);
    }
  }

  public playSwordComboSlash(comboStep: number = 0) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.04);
    const stepMult = comboStep === 0 ? 1 : comboStep === 1 ? 1.15 : 0.85;
    const dur = comboStep >= 2 ? 0.18 : 0.12;

    const noise = this.createNoiseSource(dur);
    if (noise) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2600 * stepMult * jitter, t);
      filter.frequency.exponentialRampToValueAtTime(650 * stepMult, t + dur);
      filter.Q.value = 3.2;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(comboStep >= 2 ? 0.36 : 0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.005, t + dur);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(t);
      noise.stop(t + dur + 0.01);
    }

    // Destello metálico de acero
    const steel = this.ctx.createOscillator();
    const steelGain = this.ctx.createGain();
    steel.type = 'sine';
    steel.frequency.setValueAtTime(1450 * stepMult * jitter, t);
    steel.frequency.exponentialRampToValueAtTime(720 * stepMult, t + dur * 0.85);
    steelGain.gain.setValueAtTime(0.09, t);
    steelGain.gain.exponentialRampToValueAtTime(0.003, t + dur * 0.85);
    steel.connect(steelGain);
    steelGain.connect(this.ctx.destination);
    steel.start(t);
    steel.stop(t + dur);
  }

  public playBluntSwing() {
    this.playMeleeSwing(2);
  }

  public playBluntHit(material: 'wood' | 'metal' = 'wood') {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const jitter = this.pitchJitter(0.06);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (material === 'metal') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(480 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.16);
      gain.gain.setValueAtTime(0.24, t);
      gain.gain.exponentialRampToValueAtTime(0.005, t + 0.16);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(65, t + 0.12);
      gain.gain.setValueAtTime(0.38, t);
      gain.gain.exponentialRampToValueAtTime(0.006, t + 0.12);
    }

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playShockHit() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1100, t);
    osc.frequency.setValueAtTime(620, t + 0.03);
    osc.frequency.setValueAtTime(1380, t + 0.06);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.16);

    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.006, t + 0.16);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playChainsawAttack() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.linearRampToValueAtTime(175, t + 0.08);
    osc.frequency.linearRampToValueAtTime(125, t + 0.2);

    gain.gain.setValueAtTime(0.26, t);
    gain.gain.exponentialRampToValueAtTime(0.008, t + 0.2);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.21);
  }

  public playGlassBreak() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const noise = this.createNoiseSource(0.16);
    if (noise) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(3200, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.32, t);
      gain.gain.exponentialRampToValueAtTime(0.004, t + 0.16);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(t);
      noise.stop(t + 0.17);
    }
  }

  public playWhipCrack() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(1600, t + 0.04);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.09);
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.005, t + 0.09);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  public playFlareLaunch() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, t);
    osc.frequency.exponentialRampToValueAtTime(1150, t + 0.18);
    gain.gain.setValueAtTime(0.24, t);
    gain.gain.exponentialRampToValueAtTime(0.006, t + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.19);
  }

  public playBazookaLaunch() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    // Ignición de tubo + silbido de propulsión del cohete
    const noise = this.createNoiseSource(0.32);
    if (noise) {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(320, t);
      filter.frequency.exponentialRampToValueAtTime(1250, t + 0.16);
      filter.frequency.exponentialRampToValueAtTime(260, t + 0.32);
      filter.Q.value = 1.4;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.5, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + 0.32);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(t);
      noise.stop(t + 0.33);
    }

    const thump = this.ctx.createOscillator();
    const thumpGain = this.ctx.createGain();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(140, t);
    thump.frequency.exponentialRampToValueAtTime(35, t + 0.18);
    thumpGain.gain.setValueAtTime(0.45, t);
    thumpGain.gain.exponentialRampToValueAtTime(0.008, t + 0.18);
    thump.connect(thumpGain);
    thumpGain.connect(this.ctx.destination);
    thump.start(t);
    thump.stop(t + 0.19);
  }

  public playGunshot(type: string = 'pistol') {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const lastT = this.lastGunshotByType[type] ?? -1;
    if (t - lastT < 0.035) return; // Evita ráfagas solapadas idénticas en <35 ms
    if (this.activeGunshotVoices >= 6) return; // Tope de voces simultáneas en WebAudio
    this.lastGunshotByType[type] = t;

    if (type === 'bazooka') {
      this.playBazookaLaunch();
      return;
    }

    const trackGunshotNode = (node: AudioScheduledSourceNode, ...nodesToDisconnect: AudioNode[]) => {
      this.activeGunshotVoices++;
      node.onended = () => {
        this.activeGunshotVoices = Math.max(0, this.activeGunshotVoices - 1);
        for (let i = 0; i < nodesToDisconnect.length; i++) {
          try {
            nodesToDisconnect[i].disconnect();
          } catch {
            // ignore
          }
        }
      };
    };

    const jitter = this.pitchJitter(0.05);

    if (type === 'lazer') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1200 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(160, t + 0.14);
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.006, t + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      trackGunshotNode(osc, osc, gain);
      osc.start(t);
      osc.stop(t + 0.15);
      return;
    }

    if (type === 'bow') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(110, t + 0.1);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.005, t + 0.1);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      trackGunshotNode(osc, osc, gain);
      osc.start(t);
      osc.stop(t + 0.11);
      return;
    }

    if (type === 'glauncher') {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.14);
      gain.gain.setValueAtTime(0.45, t);
      gain.gain.exponentialRampToValueAtTime(0.008, t + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      trackGunshotNode(osc, osc, gain);
      osc.start(t);
      osc.stop(t + 0.15);
      return;
    }

    if (type === 'flamethrower') {
      const noise = this.createNoiseSource(0.14);
      if (noise) {
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(750 * jitter, t);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.14);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        trackGunshotNode(noise, noise, filter, gain);
        noise.start(t);
        noise.stop(t + 0.15);
      }
      return;
    }

    // Ruido blanco para explosión de pólvora según calibre
    const dur =
      type === 'shotgun'
        ? 0.22
        : type === 'sniper'
        ? 0.24
        : type === 'silenced'
        ? 0.06
        : type === 'rifle'
        ? 0.14
        : type === 'smg'
        ? 0.08
        : 0.12;

    const noise = this.createNoiseSource(dur + 0.02);
    if (noise) {
      const filter = this.ctx.createBiquadFilter();
      filter.type =
        type === 'sniper'
          ? 'highpass'
          : type === 'shotgun' || type === 'silenced'
          ? 'lowpass'
          : 'bandpass';
      const freq =
        type === 'shotgun'
          ? 850
          : type === 'silenced'
          ? 650
          : type === 'smg'
          ? 1850
          : type === 'rifle'
          ? 1350
          : 1500;
      filter.frequency.setValueAtTime(freq * jitter, t);

      const gain = this.ctx.createGain();
      const vol =
        type === 'shotgun'
          ? 0.58
          : type === 'silenced'
          ? 0.18
          : type === 'smg'
          ? 0.28
          : type === 'rifle'
          ? 0.42
          : 0.35;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.002, t + dur);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      trackGunshotNode(noise, noise, filter, gain);
      noise.start(t);
      noise.stop(t + dur + 0.01);
    }

    // Golpe grave adicional para calibres pesados (magnum, sniper, rifle, shotgun)
    if (type === 'magnum' || type === 'sniper' || type === 'rifle' || type === 'shotgun') {
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.frequency.setValueAtTime((type === 'sniper' ? 220 : 175) * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.15);
      oscGain.gain.setValueAtTime(type === 'rifle' ? 0.25 : 0.42, t);
      oscGain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
      osc.connect(oscGain);
      oscGain.connect(this.ctx.destination);
      osc.onended = () => {
        try {
          osc.disconnect();
          oscGain.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(t);
      osc.stop(t + 0.16);
    }
  }

  public playDryFire() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(800, t);
    osc.frequency.exponentialRampToValueAtTime(250, t + 0.05);
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.05);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playDryfire() {
    this.playDryFire();
  }

  public playExplosion() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const noise = this.createNoiseSource(0.45);
    if (!noise) return;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(450, t);
    filter.frequency.linearRampToValueAtTime(80, t + 0.45);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.7, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.45);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.onended = () => {
      try {
        noise.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };

    noise.start(t);
    noise.stop(t + 0.46);
  }

  public playRoll() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.2);

    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.2);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.21);
  }

  public playJump() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.12);

    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.12);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.13);
  }

  public playPickup() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(350, t);
    osc.frequency.setValueAtTime(520, t + 0.08);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.18);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.19);
  }

  public playRoundGong(victory: boolean) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(victory ? 440 : 220, t);
    osc.frequency.exponentialRampToValueAtTime(victory ? 880 : 110, t + 0.4);

    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.6);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + 0.65);
  }

  public playWeaponSound(soundType?: string, comboStep: number = 0) {
    if (this.isMuted) return;
    this.initContext();
    switch (soundType) {
      case undefined:
      case 'punch':
      case 'fist':
        this.playMeleeSwing(comboStep);
        break;
      case 'knife':
        this.playKnifeSlash();
        break;
      case 'blade_heavy':
        this.playSwordComboSlash(comboStep);
        break;
      case 'blunt_wood':
      case 'blunt_metal':
        this.playBluntSwing();
        break;
      case 'shock':
        this.playShockHit();
        break;
      case 'chainsaw':
        this.playChainsawAttack();
        break;
      case 'glass':
        this.playKnifeSlash();
        break;
      case 'whip':
        this.playWhipCrack();
        break;
      case 'flare':
        this.playFlareLaunch();
        break;
      case 'explosion':
        this.playExplosion();
        break;
      case 'throwable':
        this.playThrow();
        break;
      default:
        this.playGunshot(soundType);
        break;
    }
  }

  public playGrenadeBounce() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, t);
    osc.frequency.exponentialRampToValueAtTime(260, t + 0.05);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.05);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  // World mechanics SFX
  public playCrateBreak() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Wood snap (filtered noise + low pop)
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.15);
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playMedkit() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, t);
    osc.frequency.setValueAtTime(660, t + 0.08);
    osc.frequency.setValueAtTime(880, t + 0.16);
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  public playHydraulicSlam() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80, t);
    osc.frequency.exponentialRampToValueAtTime(25, t + 0.25);
    gain.gain.setValueAtTime(0.6, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.28);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  // World ambient loops
  private ambientGain: GainNode | null = null;
  private ambientOsc: OscillatorNode | null = null;

  public startWorldAmbient(type: 'warehouse' | 'desert' | 'industrial' = 'warehouse') {
    if (this.isMuted) return;
    this.stopWorldAmbient();
    this.initContext();
    if (!this.ctx) return;

    try {
      const t = this.ctx.currentTime;
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.setValueAtTime(0.03, t);

      this.ambientOsc = this.ctx.createOscillator();
      if (type === 'desert') {
        this.ambientOsc.type = 'sine';
        this.ambientOsc.frequency.setValueAtTime(95, t); // Howling desert wind drone
      } else if (type === 'industrial') {
        this.ambientOsc.type = 'triangle';
        this.ambientOsc.frequency.setValueAtTime(55, t); // Industrial machine hum
      } else {
        this.ambientOsc.type = 'sine';
        this.ambientOsc.frequency.setValueAtTime(70, t); // Warehouse atmospheric hum
      }

      this.ambientOsc.connect(this.ambientGain);
      this.ambientGain.connect(this.ctx.destination);
      this.ambientOsc.start(t);
    } catch {
      // Audio autoplay restriction fallback
    }
  }

  private lastShellClinkTime = 0;

  public playShellClink(isShotgun = false) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    // Cooldown de 55 ms y máximo 3 voces simultáneas para que ráfagas de casquillos jamás saturen WebAudio
    if (t - this.lastShellClinkTime < 0.055) return;
    if (this.activeShellVoices >= 3) return;
    this.lastShellClinkTime = t;

    try {
      const jitter = 0.92 + Math.random() * 0.16;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isShotgun ? 'triangle' : 'sine';
      const baseFreq = isShotgun ? 1450 : 3400;
      osc.frequency.setValueAtTime(baseFreq * jitter, t);
      osc.frequency.exponentialRampToValueAtTime((isShotgun ? 720 : 2100) * jitter, t + 0.045);

      gain.gain.setValueAtTime(isShotgun ? 0.055 : 0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      this.activeShellVoices++;
      osc.onended = () => {
        this.activeShellVoices = Math.max(0, this.activeShellVoices - 1);
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // ignore
        }
      };
      osc.start(t);
      osc.stop(t + 0.06);
    } catch {
      // ignore
    }
  }

  public playHeadshot() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    try {
      const t = this.ctx.currentTime;
      const jitter = this.pitchJitter(0.05);

      // Golpe seco agudo (cráneo/casco) + chasquido metálico breve (~95 ms)
      const snapOsc = this.ctx.createOscillator();
      const snapGain = this.ctx.createGain();
      snapOsc.type = 'triangle';
      snapOsc.frequency.setValueAtTime(1950 * jitter, t);
      snapOsc.frequency.exponentialRampToValueAtTime(260 * jitter, t + 0.065);
      snapGain.gain.setValueAtTime(0.32, t);
      snapGain.gain.exponentialRampToValueAtTime(0.008, t + 0.085);
      snapOsc.connect(snapGain);
      snapGain.connect(this.ctx.destination);
      snapOsc.start(t);
      snapOsc.stop(t + 0.09);

      const pingOsc = this.ctx.createOscillator();
      const pingGain = this.ctx.createGain();
      pingOsc.type = 'sine';
      pingOsc.frequency.setValueAtTime(3150 * jitter, t + 0.008);
      pingOsc.frequency.exponentialRampToValueAtTime(1420 * jitter, t + 0.09);
      pingGain.gain.setValueAtTime(0.001, t);
      pingGain.gain.setValueAtTime(0.18, t + 0.008);
      pingGain.gain.exponentialRampToValueAtTime(0.004, t + 0.095);
      pingOsc.connect(pingGain);
      pingGain.connect(this.ctx.destination);
      pingOsc.start(t + 0.006);
      pingOsc.stop(t + 0.098);

      const noise = this.createNoiseSource(0.06);
      if (noise) {
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(2600 * jitter, t);
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.22, t);
        nGain.gain.exponentialRampToValueAtTime(0.006, t + 0.055);
        noise.connect(hp);
        hp.connect(nGain);
        nGain.connect(this.ctx.destination);
        noise.start(t);
        noise.stop(t + 0.06);
      }
    } catch {
      // ignore
    }
  }

  public playParryClash(perfect: boolean) {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    try {
      const t = this.ctx.currentTime;
      const jitter = this.pitchJitter(0.04);

      // Choque metálico base (~160 ms)
      const baseOsc = this.ctx.createOscillator();
      const baseGain = this.ctx.createGain();
      baseOsc.type = perfect ? 'triangle' : 'sawtooth';
      baseOsc.frequency.setValueAtTime((perfect ? 1680 : 1220) * jitter, t);
      baseOsc.frequency.exponentialRampToValueAtTime((perfect ? 920 : 540) * jitter, t + 0.145);
      baseGain.gain.setValueAtTime(perfect ? 0.28 : 0.24, t);
      baseGain.gain.exponentialRampToValueAtTime(0.005, t + 0.155);
      baseOsc.connect(baseGain);
      baseGain.connect(this.ctx.destination);
      baseOsc.start(t);
      baseOsc.stop(t + 0.16);

      // Armónico resonante doble brillante para Parry Perfecto o acero seco para Clash
      const ringOsc = this.ctx.createOscillator();
      const ringGain = this.ctx.createGain();
      ringOsc.type = 'sine';
      ringOsc.frequency.setValueAtTime((perfect ? 2980 : 2100) * jitter, t);
      ringOsc.frequency.exponentialRampToValueAtTime((perfect ? 2240 : 1180) * jitter, t + 0.155);
      ringGain.gain.setValueAtTime(perfect ? 0.22 : 0.14, t);
      ringGain.gain.exponentialRampToValueAtTime(0.003, t + 0.16);
      ringOsc.connect(ringGain);
      ringGain.connect(this.ctx.destination);
      ringOsc.start(t);
      ringOsc.stop(t + 0.165);

      if (perfect) {
        const chimeOsc = this.ctx.createOscillator();
        const chimeGain = this.ctx.createGain();
        chimeOsc.type = 'sine';
        chimeOsc.frequency.setValueAtTime(4120 * jitter, t + 0.015);
        chimeOsc.frequency.exponentialRampToValueAtTime(3280 * jitter, t + 0.16);
        chimeGain.gain.setValueAtTime(0.001, t);
        chimeGain.gain.setValueAtTime(0.14, t + 0.015);
        chimeGain.gain.exponentialRampToValueAtTime(0.003, t + 0.165);
        chimeOsc.connect(chimeGain);
        chimeGain.connect(this.ctx.destination);
        chimeOsc.start(t + 0.012);
        chimeOsc.stop(t + 0.17);
      }

      const clangNoise = this.createNoiseSource(0.07);
      if (clangNoise) {
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime((perfect ? 3400 : 2400) * jitter, t);
        bp.Q.value = 3.2;
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.18, t);
        nGain.gain.exponentialRampToValueAtTime(0.005, t + 0.065);
        clangNoise.connect(bp);
        bp.connect(nGain);
        nGain.connect(this.ctx.destination);
        clangNoise.start(t);
        clangNoise.stop(t + 0.07);
      }
    } catch {
      // ignore
    }
  }

  public playRollDodge() {
    if (this.isMuted) return;
    this.initContext();
    if (!this.ctx) return;

    try {
      const t = this.ctx.currentTime;
      const jitter = this.pitchJitter(0.06);

      // Swoosh aéreo limpio y corto (~85 ms, distinto a playRoll)
      const airNoise = this.createNoiseSource(0.085);
      if (airNoise) {
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(900 * jitter, t);
        bp.frequency.exponentialRampToValueAtTime(2800 * jitter, t + 0.045);
        bp.frequency.exponentialRampToValueAtTime(1100 * jitter, t + 0.085);
        bp.Q.value = 2.6;
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(0.18, t);
        nGain.gain.exponentialRampToValueAtTime(0.005, t + 0.082);
        airNoise.connect(bp);
        bp.connect(nGain);
        nGain.connect(this.ctx.destination);
        airNoise.start(t);
        airNoise.stop(t + 0.085);
      }

      const zipOsc = this.ctx.createOscillator();
      const zipGain = this.ctx.createGain();
      zipOsc.type = 'sine';
      zipOsc.frequency.setValueAtTime(620 * jitter, t);
      zipOsc.frequency.exponentialRampToValueAtTime(1320 * jitter, t + 0.075);
      zipGain.gain.setValueAtTime(0.08, t);
      zipGain.gain.exponentialRampToValueAtTime(0.003, t + 0.08);
      zipOsc.connect(zipGain);
      zipGain.connect(this.ctx.destination);
      zipOsc.start(t);
      zipOsc.stop(t + 0.085);
    } catch {
      // ignore
    }
  }

  public stopWorldAmbient() {
    try {
      if (this.ambientOsc) {
        this.ambientOsc.stop();
        this.ambientOsc.disconnect();
        this.ambientOsc = null;
      }
      if (this.ambientGain) {
        this.ambientGain.disconnect();
        this.ambientGain = null;
      }
    } catch {
      // ignore
    }
  }
}

export const sounds = new SoundEngine();
