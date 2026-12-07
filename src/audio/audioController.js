/**
 * Manages playback & real-time Web Audio frequency analysis of "Self Aware.mp3".
 * Automatically loads from the local Vite middleware endpoint (/local-audio/self-aware.mp3),
 * and provides a seamless file-selection fallback when the browser cannot access the file directly.
 */

const DEFAULT_AUDIO_URL = './audio/self-aware.mp3';
const START_OFFSET_SECONDS = 45;

export class AudioController {
  constructor({ onStatusChange, onNeedFallback } = {}) {
    this.onStatusChange = onStatusChange || (() => {});
    this.onNeedFallback = onNeedFallback || (() => {});

    this.audioEl = new Audio();
    this.audioEl.loop = false;
    this.audioEl.preload = 'auto';
    this.audioEl.crossOrigin = 'anonymous';

    this.ctx = null;
    this.source = null;
    this.analyser = null;
    this.gainNode = null;
    this.freqData = null;

    this.objectUrl = null;
    this.targetVolume = 0.56;
    this.startOffsetSeconds = START_OFFSET_SECONDS;
    this._hasAppliedInitialOffset = false;
    this.isPlaying = false;
    this.hasSourceError = false;
    this.usingFallbackFile = false;

    // Live audio reactive features
    this.bass = 0;
    this.mid = 0;
    this.treble = 0;
    this.energy = 0;
    this.beatPulse = 0;
    this._prevEnergy = 0;

    this.audioEl.src = DEFAULT_AUDIO_URL;

    this.audioEl.addEventListener('error', () => {
      this.hasSourceError = true;
      this.isPlaying = false;
      this.onNeedFallback(
        'Direct access to C:\\Users\\fatih\\Music\\Unstoppable Power Packed Anthems\\Self Aware.mp3 was unavailable. Select the audio file below to synchronize music.'
      );
      this.onStatusChange({ isPlaying: false, hasError: true });
    });

    this.audioEl.addEventListener('play', () => {
      this.isPlaying = true;
      this.onStatusChange({ isPlaying: true, hasError: this.hasSourceError });
    });

    this.audioEl.addEventListener('pause', () => {
      this.isPlaying = false;
      this.onStatusChange({ isPlaying: false, hasError: this.hasSourceError });
    });

    this.audioEl.addEventListener('ended', () => {
      this._seekToStartOffset();
      this.audioEl.play().catch(() => {});
    });
  }

  _seekToStartOffset() {
    const applyOffset = () => {
      const target =
        Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0
          ? Math.min(this.startOffsetSeconds, Math.max(0, this.audioEl.duration - 1))
          : this.startOffsetSeconds;
      this.audioEl.currentTime = target;
      this._hasAppliedInitialOffset = true;
    };

    if (this.audioEl.readyState >= 1) {
      applyOffset();
    } else {
      this.audioEl.addEventListener('loadedmetadata', applyOffset, { once: true });
    }
  }

  _ensureAudioGraph() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.source = this.ctx.createMediaElementSource(this.audioEl);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.82;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.setValueAtTime(0.0001, this.ctx.currentTime);

    this.source.connect(this.analyser);
    this.analyser.connect(this.gainNode);
    this.gainNode.connect(this.ctx.destination);
  }

  async start() {
    this._ensureAudioGraph();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (this.hasSourceError && !this.usingFallbackFile) {
      this.onNeedFallback(
        'Audio track could not be loaded automatically. You can select an MP3 file manually.'
      );
      return false;
    }

    try {
      if (!this._hasAppliedInitialOffset) {
        this._seekToStartOffset();
      }
      const playPromise = this.audioEl.play();
      await playPromise;
      if (this.gainNode && this.ctx) {
        const now = this.ctx.currentTime;
        this.gainNode.gain.cancelScheduledValues(now);
        this.gainNode.gain.setValueAtTime(Math.max(0.0001, this.gainNode.gain.value), now);
        this.gainNode.gain.exponentialRampToValueAtTime(this.targetVolume, now + 1.8);
      } else {
        this.audioEl.volume = this.targetVolume;
      }
      return true;
    } catch {
      this.hasSourceError = true;
      this.onNeedFallback(
        'Browser blocked automatic audio or file was not found. Please select "Self Aware.mp3" manually.'
      );
      return false;
    }
  }

  async loadUserFile(file) {
    if (!file) return false;
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
    }
    this.objectUrl = URL.createObjectURL(file);
    this.hasSourceError = false;
    this.usingFallbackFile = true;
    this._hasAppliedInitialOffset = false;
    this.audioEl.src = this.objectUrl;
    this.audioEl.load();
    return this.start();
  }

  async togglePlayPause() {
    if (!this.ctx && !this.isPlaying) {
      return this.start();
    }
    if (this.audioEl.paused) {
      return this.start();
    }
    this.audioEl.pause();
    return false;
  }

  restart() {
    try {
      this._seekToStartOffset();
      if (this.audioEl.paused && (!this.hasSourceError || this.usingFallbackFile)) {
        this.start();
      }
    } catch {
      // Safe ignore if unready
    }
  }

  update(dt) {
    if (!this.analyser || !this.isPlaying) {
      this.bass *= Math.max(0, 1 - dt * 5);
      this.mid *= Math.max(0, 1 - dt * 5);
      this.treble *= Math.max(0, 1 - dt * 5);
      this.energy *= Math.max(0, 1 - dt * 5);
      this.beatPulse = Math.max(0, this.beatPulse - dt * 3.5);
      return this.getSnapshot();
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const len = this.freqData.length; // 128 bins

    let bassSum = 0;
    let midSum = 0;
    let trebleSum = 0;

    // Approximate bands at 44.1/48kHz (~180Hz per bin)
    const bassEnd = Math.min(len, 4);
    const midEnd = Math.min(len, 24);
    const trebleEnd = Math.min(len, 72);

    for (let i = 0; i < bassEnd; i++) bassSum += this.freqData[i];
    for (let i = bassEnd; i < midEnd; i++) midSum += this.freqData[i];
    for (let i = midEnd; i < trebleEnd; i++) trebleSum += this.freqData[i];

    this.bass = bassSum / (bassEnd * 255);
    this.mid = midSum / ((midEnd - bassEnd) * 255);
    this.treble = trebleSum / ((trebleEnd - midEnd) * 255);
    this.energy = this.bass * 0.48 + this.mid * 0.34 + this.treble * 0.18;

    // Gentle onset beat detection
    const delta = this.energy - this._prevEnergy;
    if (delta > 0.045) {
      this.beatPulse = Math.min(1.0, this.beatPulse + delta * 4.5);
    } else {
      this.beatPulse = Math.max(0, this.beatPulse - dt * 2.8);
    }
    this._prevEnergy = this._prevEnergy * 0.85 + this.energy * 0.15;

    return this.getSnapshot();
  }

  getSnapshot() {
    return {
      bass: this.bass,
      mid: this.mid,
      treble: this.treble,
      energy: this.energy,
      beatPulse: this.beatPulse,
      isPlaying: this.isPlaying,
    };
  }
}
