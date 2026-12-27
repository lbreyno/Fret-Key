import { BassTone, DrumKit, DrumPadId, GuitarTone, PianoTone } from '../types';
import { midiToFrequency } from './music';

interface ActiveVoice {
  stop: (immediate?: boolean) => void;
  midi: number;
  createdAt: number;
}

class OfflineAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private driveCurve: Float32Array | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ksCache: { [key: string]: AudioBuffer } = {};
  private ksCacheOrder: string[] = [];
  private activePianoVoices: { [midi: number]: ActiveVoice } = {};
  private activePluckedVoices: ActiveVoice[] = [];
  private refOsc1: OscillatorNode | null = null;
  private refOsc2: OscillatorNode | null = null;
  private refGain: GainNode | null = null;
  private unlocked = false;
  private volume = 0.78;
  private muted = false;
  private reverbAmount = 0.22;
  private sustainMult = 1.0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      var AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch (err) {
        return null;
      }
      this.setupGraph(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      try {
        this.ctx.resume();
      } catch (err) {
        // Ignore resume rejection outside gesture
      }
    }
    return this.ctx;
  }

  private setupGraph(ctx: AudioContext): void {
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 18;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;

    var master = ctx.createGain();
    master.gain.value = this.muted ? 0 : this.volume;

    var dry = ctx.createGain();
    dry.gain.value = 1;

    var wet = ctx.createGain();
    wet.gain.value = this.reverbAmount;

    var reverb = ctx.createConvolver();
    reverb.buffer = this.createImpulseResponse(ctx, 2.0, 2.8);

    var analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.75;

    dry.connect(comp);
    reverb.connect(wet);
    wet.connect(comp);
    comp.connect(master);
    master.connect(analyser);
    analyser.connect(ctx.destination);

    this.compressor = comp;
    this.masterGain = master;
    this.dryGain = dry;
    this.wetGain = wet;
    this.reverbNode = reverb;
    this.analyser = analyser;
    this.noiseBuffer = this.createNoiseBuffer(ctx, 0.25);
    this.driveCurve = this.createDriveCurve(2.8);
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    var len = Math.floor(ctx.sampleRate * seconds);
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private createImpulseResponse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    var rate = ctx.sampleRate;
    var length = Math.floor(rate * seconds);
    var impulse = ctx.createBuffer(2, length, rate);
    for (var ch = 0; ch < 2; ch++) {
      var data = impulse.getChannelData(ch);
      var lp = 0;
      for (var i = 0; i < length; i++) {
        var env = Math.pow(1 - i / length, decay);
        var white = Math.random() * 2 - 1;
        // Gentle lowpass smoothing so reverb sounds warm, never fizzy
        lp = lp + 0.35 * (white - lp);
        data[i] = lp * env * 0.5;
      }
    }
    return impulse;
  }

  private createDriveCurve(amount: number): Float32Array {
    var samples = 512;
    var curve = new Float32Array(samples);
    for (var i = 0; i < samples; i++) {
      var x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  public unlock(): void {
    var ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        ctx.resume();
      } catch (err) {
        // Ignore
      }
    }
    if (!this.unlocked) {
      try {
        // Silent 1-sample buffer unlocks iOS 12 WebKit AudioContext reliably
        var silent = ctx.createBuffer(1, 1, 22050);
        var src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        if (src.start) src.start(0);
        this.unlocked = true;
      } catch (err) {
        // Ignore
      }
    }
  }

  public setVolume(vol: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      var target = muted ? 0 : this.volume;
      var now = this.ctx.currentTime;
      try {
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(target, now, 0.015);
      } catch (err) {
        this.masterGain.gain.value = target;
      }
    }
  }

  public setReverb(amount: number): void {
    this.reverbAmount = Math.max(0, Math.min(0.65, amount));
    if (this.ctx && this.wetGain) {
      try {
        this.wetGain.gain.setTargetAtTime(this.reverbAmount, this.ctx.currentTime, 0.02);
      } catch (err) {
        this.wetGain.gain.value = this.reverbAmount;
      }
    }
  }

  public setSustain(mult: number): void {
    this.sustainMult = Math.max(0.3, Math.min(2.0, mult));
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  private routeToOutput(node: AudioNode): void {
    if (this.dryGain) node.connect(this.dryGain);
    if (this.reverbNode) node.connect(this.reverbNode);
  }

  // ---- PIANO SYNTHESIS ----
  public playPianoNote(midi: number, tone: PianoTone, velocity?: number, holdMode?: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain) return;
    this.unlock();

    var vel = typeof velocity === 'number' ? Math.max(0.2, Math.min(1, velocity)) : 0.85;
    var existing = this.activePianoVoices[midi];
    if (existing) {
      existing.stop(true);
      delete this.activePianoVoices[midi];
    }

    // Keep max polyphony comfortable for iOS 12 hardware
    var keys = Object.keys(this.activePianoVoices);
    if (keys.length >= 12) {
      var oldestKey = keys[0];
      var oldestTime = this.activePianoVoices[Number(oldestKey)].createdAt;
      for (var k = 1; k < keys.length; k++) {
        var mk = Number(keys[k]);
        if (this.activePianoVoices[mk].createdAt < oldestTime) {
          oldestTime = this.activePianoVoices[mk].createdAt;
          oldestKey = keys[k];
        }
      }
      this.activePianoVoices[Number(oldestKey)].stop(true);
      delete this.activePianoVoices[Number(oldestKey)];
    }

    var now = ctx.currentTime;
    var freq = midiToFrequency(midi);
    var isHigh = midi > 72;
    var pitchScale = Math.max(0.38, 1 - (midi - 48) * 0.014);
    var baseDecay = (tone === 'electric' ? 2.4 : tone === 'felt' ? 1.85 : 2.8) * pitchScale * this.sustainMult;

    var env = ctx.createGain();
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';

    var osc1 = ctx.createOscillator();
    var osc2 = ctx.createOscillator();
    var osc3 = ctx.createOscillator();
    var g1 = ctx.createGain();
    var g2 = ctx.createGain();
    var g3 = ctx.createGain();

    if (tone === 'electric') {
      // Warm tine electric piano
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc3.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 2, now);
      osc3.frequency.setValueAtTime(freq * 3, now);
      g1.gain.value = 0.62;
      g2.gain.value = 0.16;
      g3.gain.value = isHigh ? 0.04 : 0.08;
      filter.frequency.setValueAtTime(Math.min(7200, freq * 6.5), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 2.1), now + baseDecay * 0.7);
      filter.Q.value = 0.9;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.55 * vel, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.24 * vel, now + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0008, now + baseDecay + 0.6);
    } else if (tone === 'felt') {
      // Soft intimate felt upright
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc3.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 1.0018, now);
      osc3.frequency.setValueAtTime(freq * 2, now);
      g1.gain.value = 0.56;
      g2.gain.value = 0.34;
      g3.gain.value = 0.08;
      filter.frequency.setValueAtTime(Math.min(3000, freq * 3.8), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(280, freq * 1.5), now + baseDecay * 0.8);
      filter.Q.value = 0.5;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.5 * vel, now + 0.014);
      env.gain.exponentialRampToValueAtTime(0.22 * vel, now + 0.25);
      env.gain.exponentialRampToValueAtTime(0.0008, now + baseDecay + 0.5);
    } else {
      // Acoustic Grand — bright attack, warm decaying harmonic body
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc3.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc2.frequency.setValueAtTime(freq * 1.0022, now);
      osc3.frequency.setValueAtTime(freq * 2.001, now);
      g1.gain.value = 0.52;
      g2.gain.value = 0.22;
      g3.gain.value = 0.14;
      filter.frequency.setValueAtTime(Math.min(8200, freq * 8.5), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(360, freq * 1.8), now + Math.min(1.8, baseDecay * 0.65));
      filter.Q.value = 0.8;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.62 * vel, now + 0.005);
      env.gain.exponentialRampToValueAtTime(0.28 * vel, now + 0.14);
      env.gain.exponentialRampToValueAtTime(0.0008, now + baseDecay + 0.8);
    }

    // Subtle hammer thump transient
    var noiseSrc: AudioBufferSourceNode | null = null;
    if (this.noiseBuffer) {
      noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = this.noiseBuffer;
      var nFilter = ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.value = Math.min(3600, Math.max(500, freq * 2.4));
      nFilter.Q.value = 1.6;
      var nGain = ctx.createGain();
      var thumpVol = tone === 'felt' ? 0.06 : tone === 'electric' ? 0.045 : 0.11;
      nGain.gain.setValueAtTime(thumpVol * vel, now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
      noiseSrc.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(env);
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.04);
    }

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(filter);
    g2.connect(filter);
    g3.connect(filter);
    filter.connect(env);
    this.routeToOutput(env);

    var stopAt = now + baseDecay + (holdMode ? 1.8 : 0.9);
    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
    osc3.stop(stopAt);

    var stopped = false;
    var stopFn = function (immediate?: boolean) {
      if (stopped) return;
      stopped = true;
      var t = ctx.currentTime;
      var release = immediate ? 0.05 : 0.24 * Math.max(0.6, Math.min(1.6, sustainRef));
      try {
        env.gain.cancelScheduledValues(t);
        env.gain.setValueAtTime(Math.max(0.0001, env.gain.value || 0.05), t);
        env.gain.exponentialRampToValueAtTime(0.0001, t + release);
        osc1.stop(t + release + 0.02);
        osc2.stop(t + release + 0.02);
        osc3.stop(t + release + 0.02);
      } catch (err) {
        // Node may have already stopped
      }
    };
    var sustainRef = this.sustainMult;

    this.activePianoVoices[midi] = {
      stop: stopFn,
      midi: midi,
      createdAt: Date.now(),
    };
  }

  public releasePianoNote(midi: number, holdMode?: boolean): void {
    if (holdMode) return;
    var voice = this.activePianoVoices[midi];
    if (voice) {
      voice.stop(false);
      delete this.activePianoVoices[midi];
    }
  }

  public releaseAllPiano(): void {
    var keys = Object.keys(this.activePianoVoices);
    for (var i = 0; i < keys.length; i++) {
      var m = Number(keys[i]);
      this.activePianoVoices[m].stop(false);
      delete this.activePianoVoices[m];
    }
  }

  // ---- KARPLUS-STRONG PLUCKED STRING BUFFER GENERATOR ----
  private getPluckedBuffer(
    ctx: AudioContext,
    cacheKey: string,
    freq: number,
    durationSec: number,
    damping: number,
    brightness: number
  ): AudioBuffer {
    var cached = this.ksCache[cacheKey];
    if (cached) return cached;

    var sr = ctx.sampleRate;
    var totalSamples = Math.floor(sr * durationSec);
    var buffer = ctx.createBuffer(1, totalSamples, sr);
    var output = buffer.getChannelData(0);

    var period = Math.max(2, Math.floor(sr / freq));
    var ring = new Float32Array(period);

    // Shaped excitation burst (pick / finger pluck position blend)
    var prev = 0;
    for (var i = 0; i < period; i++) {
      var white = Math.random() * 2 - 1;
      prev = prev + brightness * (white - prev);
      ring[i] = prev;
    }

    // Karplus-Strong feedback loop with fractional damping feel
    var idx = 0;
    var lastVal = ring[period - 1];
    for (var s = 0; s < totalSamples; s++) {
      var current = ring[idx];
      var nextVal = damping * 0.5 * (current + lastVal);
      // Slight gentle fade at very tail to guarantee zero click
      var env = s > totalSamples - 1200 ? (totalSamples - s) / 1200 : 1;
      output[s] = current * env;
      ring[idx] = nextVal;
      lastVal = current;
      idx += 1;
      if (idx >= period) idx = 0;
    }

    // Cache LRU limit (keep memory small on iOS 12 devices)
    if (this.ksCacheOrder.length >= 64) {
      var evict = this.ksCacheOrder.shift();
      if (evict) delete this.ksCache[evict];
    }
    this.ksCache[cacheKey] = buffer;
    this.ksCacheOrder.push(cacheKey);

    return buffer;
  }

  // ---- GUITAR SYNTHESIS ----
  public playGuitarNote(midi: number, tone: GuitarTone, velocity?: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain) return;
    this.unlock();

    var vel = typeof velocity === 'number' ? Math.max(0.25, Math.min(1, velocity)) : 0.88;
    var now = ctx.currentTime;
    var freq = midiToFrequency(midi);
    var dur = Math.min(3.8, (tone === 'drive' ? 2.8 : 2.3) * this.sustainMult);

    var damping = tone === 'acoustic' ? 0.9948 : tone === 'clean' ? 0.9962 : 0.9972;
    var brightness = tone === 'acoustic' ? 0.72 : tone === 'clean' ? 0.55 : 0.82;
    var key = 'g_' + tone + '_' + String(midi) + '_' + (this.sustainMult > 1.3 ? 'L' : 'N');

    var buffer = this.getPluckedBuffer(ctx, key, freq, dur, damping, brightness);
    var src = ctx.createBufferSource();
    src.buffer = buffer;

    var gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime((tone === 'drive' ? 0.52 : 0.78) * vel, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    var bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'peaking';
    bodyFilter.frequency.value = tone === 'acoustic' ? 210 : 320;
    bodyFilter.Q.value = 1.1;
    bodyFilter.gain.value = tone === 'acoustic' ? 4.5 : 2.0;

    var toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.value = tone === 'acoustic' ? 4800 : tone === 'clean' ? 3400 : 2800;

    src.connect(bodyFilter);
    if (tone === 'drive' && this.driveCurve) {
      var shaper = ctx.createWaveShaper();
      shaper.curve = this.driveCurve as Float32Array<ArrayBuffer>;
      shaper.oversample = '2x';
      bodyFilter.connect(shaper);
      shaper.connect(toneFilter);
    } else {
      bodyFilter.connect(toneFilter);
    }
    toneFilter.connect(gain);
    this.routeToOutput(gain);

    src.start(now);
    src.stop(now + dur + 0.05);

    this.trackPluckedVoice({
      midi: midi,
      createdAt: Date.now(),
      stop: function () {
        try {
          src.stop(ctx.currentTime + 0.04);
        } catch (err) {
          // Ignore
        }
      },
    });
  }

  // ---- BASS GUITAR SYNTHESIS ----
  public playBassNote(midi: number, tone: BassTone, velocity?: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain) return;
    this.unlock();

    var vel = typeof velocity === 'number' ? Math.max(0.3, Math.min(1, velocity)) : 0.92;
    var now = ctx.currentTime;
    var freq = midiToFrequency(midi);
    var dur = Math.min(3.4, 2.2 * this.sustainMult);

    var damping = tone === 'flat' ? 0.992 : tone === 'finger' ? 0.9945 : 0.996;
    var brightness = tone === 'pick' ? 0.65 : tone === 'finger' ? 0.28 : 0.16;
    var key = 'b_' + tone + '_' + String(midi) + '_' + (this.sustainMult > 1.3 ? 'L' : 'N');

    var buffer = this.getPluckedBuffer(ctx, key, freq, dur, damping, brightness);
    var src = ctx.createBufferSource();
    src.buffer = buffer;

    // Reinforce fundamental with warm sub sine so bass reads clearly on iPhone/iPad speakers
    var sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, now);
    var subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime((tone === 'flat' ? 0.52 : 0.42) * vel, now + 0.01);
    subGain.gain.exponentialRampToValueAtTime(0.0008, now + dur * 0.88);

    // Subtle harmonic warmth filter
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(tone === 'pick' ? 1850 : tone === 'finger' ? 980 : 620, now);
    lp.frequency.exponentialRampToValueAtTime(tone === 'pick' ? 520 : 280, now + dur * 0.6);
    lp.Q.value = tone === 'pick' ? 1.8 : 1.0;

    var mainGain = ctx.createGain();
    mainGain.gain.setValueAtTime(0.001, now);
    mainGain.gain.linearRampToValueAtTime(0.85 * vel, now + 0.006);
    mainGain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    src.connect(lp);
    lp.connect(mainGain);
    sub.connect(subGain);

    this.routeToOutput(mainGain);
    this.routeToOutput(subGain);

    src.start(now);
    sub.start(now);
    src.stop(now + dur + 0.05);
    sub.stop(now + dur + 0.05);

    this.trackPluckedVoice({
      midi: midi,
      createdAt: Date.now(),
      stop: function () {
        try {
          src.stop(ctx.currentTime + 0.04);
          sub.stop(ctx.currentTime + 0.04);
        } catch (err) {
          // Ignore
        }
      },
    });
  }

  private trackPluckedVoice(voice: ActiveVoice): void {
    this.activePluckedVoices.push(voice);
    if (this.activePluckedVoices.length > 14) {
      var oldest = this.activePluckedVoices.shift();
      if (oldest) oldest.stop(true);
    }
  }

  // ---- SYNTHESIZED DRUM KIT (8 voices × 3 kits) ----
  public playDrum(pad: DrumPadId, kit: DrumKit, velocity?: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain) return;
    this.unlock();

    var vel = typeof velocity === 'number' ? Math.max(0.2, Math.min(1, velocity)) : 0.9;
    var now = ctx.currentTime;

    if (pad === 'kick') {
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'sine';
      var startF = kit === 'electronic' ? 165 : kit === 'tight' ? 145 : 132;
      var endF = kit === 'electronic' ? 38 : kit === 'tight' ? 52 : 44;
      var dec = kit === 'electronic' ? 0.36 : kit === 'tight' ? 0.2 : 0.28;
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(endF, now + 0.085);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.95 * vel, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + dec);
      osc.connect(g);
      g.connect(this.dryGain);
      osc.start(now);
      osc.stop(now + dec + 0.02);
      return;
    }

    if (pad === 'snare') {
      // Body tone
      var sOsc = ctx.createOscillator();
      var sBodyG = ctx.createGain();
      sOsc.type = 'triangle';
      sOsc.frequency.setValueAtTime(kit === 'electronic' ? 210 : kit === 'tight' ? 235 : 190, now);
      sOsc.frequency.exponentialRampToValueAtTime(95, now + 0.07);
      sBodyG.gain.setValueAtTime(0.46 * vel, now);
      sBodyG.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      sOsc.connect(sBodyG);
      this.routeToOutput(sBodyG);
      sOsc.start(now);
      sOsc.stop(now + 0.13);

      // Noise snap
      if (this.noiseBuffer) {
        var nSrc = ctx.createBufferSource();
        nSrc.buffer = this.noiseBuffer;
        var bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = kit === 'tight' ? 2600 : kit === 'electronic' ? 1900 : 2100;
        bp.Q.value = 0.85;
        var nG = ctx.createGain();
        var sDec = kit === 'tight' ? 0.11 : kit === 'electronic' ? 0.22 : 0.17;
        nG.gain.setValueAtTime(0.62 * vel, now);
        nG.gain.exponentialRampToValueAtTime(0.001, now + sDec);
        nSrc.connect(bp);
        bp.connect(nG);
        this.routeToOutput(nG);
        nSrc.start(now);
        nSrc.stop(now + sDec + 0.02);
      }
      return;
    }

    if (pad === 'hihat' || pad === 'openhat') {
      if (!this.noiseBuffer) return;
      var hSrc = ctx.createBufferSource();
      hSrc.buffer = this.noiseBuffer;
      var hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = kit === 'electronic' ? 8400 : 7200;
      var hG = ctx.createGain();
      var hDec = pad === 'openhat' ? (kit === 'tight' ? 0.26 : 0.38) : kit === 'tight' ? 0.045 : 0.065;
      hG.gain.setValueAtTime((pad === 'openhat' ? 0.36 : 0.32) * vel, now);
      hG.gain.exponentialRampToValueAtTime(0.001, now + hDec);
      hSrc.connect(hp);
      hp.connect(hG);
      this.routeToOutput(hG);
      hSrc.start(now);
      hSrc.stop(now + hDec + 0.02);
      return;
    }

    if (pad === 'lowtom' || pad === 'hightom') {
      var tOsc = ctx.createOscillator();
      var tG = ctx.createGain();
      tOsc.type = 'sine';
      var tStart = pad === 'lowtom' ? (kit === 'electronic' ? 132 : 118) : kit === 'electronic' ? 210 : 185;
      var tEnd = pad === 'lowtom' ? 62 : 98;
      var tDec = kit === 'tight' ? 0.2 : 0.32;
      tOsc.frequency.setValueAtTime(tStart, now);
      tOsc.frequency.exponentialRampToValueAtTime(tEnd, now + 0.14);
      tG.gain.setValueAtTime(0.68 * vel, now);
      tG.gain.exponentialRampToValueAtTime(0.001, now + tDec);
      tOsc.connect(tG);
      this.routeToOutput(tG);
      tOsc.start(now);
      tOsc.stop(now + tDec + 0.02);
      return;
    }

    if (pad === 'clap') {
      if (!this.noiseBuffer) return;
      var offsets = [0, 0.011, 0.022];
      for (var ci = 0; ci < offsets.length; ci++) {
        var cSrc = ctx.createBufferSource();
        cSrc.buffer = this.noiseBuffer;
        var cFilter = ctx.createBiquadFilter();
        cFilter.type = 'bandpass';
        cFilter.frequency.value = kit === 'electronic' ? 1550 : 1320;
        cFilter.Q.value = 1.4;
        var cG = ctx.createGain();
        var t0 = now + offsets[ci];
        var isLast = ci === offsets.length - 1;
        cG.gain.setValueAtTime((isLast ? 0.48 : 0.28) * vel, t0);
        cG.gain.exponentialRampToValueAtTime(0.001, t0 + (isLast ? 0.18 : 0.025));
        cSrc.connect(cFilter);
        cFilter.connect(cG);
        this.routeToOutput(cG);
        cSrc.start(t0);
        cSrc.stop(t0 + (isLast ? 0.2 : 0.035));
      }
      return;
    }

    if (pad === 'crash') {
      if (!this.noiseBuffer) return;
      // Repeat short noise buffer through highpass + resonant mid peak for cymbal wash
      var crSrc = ctx.createBufferSource();
      crSrc.buffer = this.noiseBuffer;
      crSrc.loop = true;
      var crHp = ctx.createBiquadFilter();
      crHp.type = 'highpass';
      crHp.frequency.value = 4600;
      var crG = ctx.createGain();
      var crDec = kit === 'tight' ? 0.65 : 1.05;
      crG.gain.setValueAtTime(0.3 * vel, now);
      crG.gain.exponentialRampToValueAtTime(0.0008, now + crDec);
      crSrc.connect(crHp);
      crHp.connect(crG);
      this.routeToOutput(crG);
      crSrc.start(now);
      crSrc.stop(now + crDec + 0.05);
    }
  }

  // ---- REFERENCE PITCH TUNER TONE ----
  public startReferenceTone(midi: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.dryGain) return;
    this.unlock();
    this.stopReferenceTone();

    var freq = midiToFrequency(midi);
    var now = ctx.currentTime;
    var osc1 = ctx.createOscillator();
    var osc2 = ctx.createOscillator();
    var g1 = ctx.createGain();
    var g2 = ctx.createGain();
    var out = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);
    g1.gain.value = 0.72;
    g2.gain.value = 0.09;

    out.gain.setValueAtTime(0.0001, now);
    out.gain.linearRampToValueAtTime(0.34, now + 0.04);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(out);
    g2.connect(out);
    out.connect(this.dryGain);

    osc1.start(now);
    osc2.start(now);

    this.refOsc1 = osc1;
    this.refOsc2 = osc2;
    this.refGain = out;
  }

  public stopReferenceTone(): void {
    if (!this.ctx || !this.refGain) return;
    var now = this.ctx.currentTime;
    var o1 = this.refOsc1;
    var o2 = this.refOsc2;
    var g = this.refGain;
    this.refOsc1 = null;
    this.refOsc2 = null;
    this.refGain = null;
    try {
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value || 0.2), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      if (o1) o1.stop(now + 0.07);
      if (o2) o2.stop(now + 0.07);
    } catch (err) {
      // Ignore
    }
  }

  // ---- SYNTHESIZED METRONOME CLICK ----
  public playMetronomeClick(accent: boolean): void {
    var ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(accent ? 660 : 440, now + 0.04);
    gain.gain.setValueAtTime(accent ? 0.36 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}

export var audioEngine = new OfflineAudioEngine();
