/* audio.js — Web Audio: oscillator + microphone, shared analyser */

import { FFT_SIZE, SMOOTHING, NOISE_FLOOR, MIC_PEAK_COUNT } from './constants.js';

export class AudioController {
    constructor() {
        this.ctx = null;           // AudioContext — created on first user gesture
        this.analyser = null;
        this.gainNode = null;
        this.oscillator = null;
        this.micStream = null;
        this.micSource = null;

        this.source = 'oscillator'; // 'oscillator' | 'mic'
        this.playing = false;
        this.frequency = 110;
        this.waveform = 'sine';
        this.volume = 0.5;
        this.micSensitivity = 1.0;

        this._freqData = null;     // reusable Uint8Array
        this._floatData = null;    // reusable Float32Array
    }

    /* ── Lazy init (must be called from a user-gesture handler) ─── */
    _ensureContext() {
        if (this.ctx) return;
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = FFT_SIZE;
        this.analyser.smoothingTimeConstant = SMOOTHING;

        this.gainNode = this.ctx.createGain();
        this.gainNode.gain.value = this.volume;
        this.gainNode.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);

        this._freqData  = new Uint8Array(this.analyser.frequencyBinCount);
        this._floatData = new Float32Array(this.analyser.frequencyBinCount);
    }

    /* ── Oscillator ────────────────────────────────────────────── */
    play(freq) {
        this._ensureContext();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        this.stop();

        this.frequency = freq ?? this.frequency;
        this.oscillator = this.ctx.createOscillator();
        this.oscillator.type = this.waveform;
        this.oscillator.frequency.setValueAtTime(this.frequency, this.ctx.currentTime);
        this.oscillator.connect(this.gainNode);
        this.oscillator.start();
        this.playing = true;
    }

    stop() {
        if (this.oscillator) {
            try { this.oscillator.stop(); } catch (_) { /* already stopped */ }
            this.oscillator.disconnect();
            this.oscillator = null;
        }
        this.playing = false;
    }

    setFrequency(f) {
        this.frequency = f;
        if (this.oscillator) {
            this.oscillator.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.03);
        }
    }

    setWaveform(type) {
        this.waveform = type;
        if (this.oscillator) this.oscillator.type = type;
    }

    setVolume(v) {
        this.volume = v;
        if (this.gainNode) this.gainNode.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
    }

    /* ── Microphone ────────────────────────────────────────────── */
    async startMic() {
        this._ensureContext();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        this.stopMic();

        try {
            this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err) {
            throw new Error(err.name === 'NotAllowedError'
                ? 'Microphone permission denied.'
                : `Microphone error: ${err.message}`);
        }

        this.micSource = this.ctx.createMediaStreamSource(this.micStream);
        // Connect to analyser only — NOT to destination (prevents feedback).
        this.micSource.connect(this.analyser);
        // Disconnect oscillator path from speakers while mic is active
        this.analyser.disconnect();
        // Analyser no longer routes to speakers in mic mode.
        this.source = 'mic';
    }

    stopMic() {
        if (this.micSource) {
            this.micSource.disconnect();
            this.micSource = null;
        }
        if (this.micStream) {
            this.micStream.getTracks().forEach(t => t.stop());
            this.micStream = null;
        }
        // Re-connect analyser to speakers for oscillator mode
        if (this.analyser && this.ctx) {
            try { this.analyser.disconnect(); } catch (_) {}
            this.analyser.connect(this.ctx.destination);
        }
        this.source = 'oscillator';
    }

    /* ── FFT Data ──────────────────────────────────────────────── */
    getFFTData() {
        if (!this.analyser) return this._freqData ?? new Uint8Array(0);
        this.analyser.getByteFrequencyData(this._freqData);
        return this._freqData;
    }

    /**
     * Return the top `count` dominant frequency peaks from the current FFT.
     * Each entry: { freq: Hz, amplitude: 0..1 }
     */
    getDominantFrequencies(count = MIC_PEAK_COUNT) {
        if (!this.analyser) return [];
        this.analyser.getByteFrequencyData(this._freqData);

        const binHz = this.ctx.sampleRate / this.analyser.fftSize;
        const data = this._freqData;
        const peaks = [];
        const threshold = NOISE_FLOOR;

        // Simple local-maximum peak detection
        for (let i = 2; i < data.length - 2; i++) {
            const v = data[i];
            if (v < threshold) continue;
            if (v >= data[i - 1] && v >= data[i + 1] && v >= data[i - 2] && v >= data[i + 2]) {
                peaks.push({ freq: i * binHz, amplitude: (v / 255) * this.micSensitivity });
            }
        }

        peaks.sort((a, b) => b.amplitude - a.amplitude);
        return peaks.slice(0, count);
    }

    get currentTime() {
        return this.ctx ? this.ctx.currentTime : 0;
    }
}
