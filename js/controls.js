/* controls.js — Wire HTML controls to audio engine & visualization */

import { MAX_M, MAX_N, modeFrequency } from './constants.js';

export class Controls {
    /**
     * @param {object} opts
     * @param {import('./audio.js').AudioController} opts.audio
     * @param {import('./surface.js').SurfaceMesh} opts.surface
     * @param {import('./chladni.js').ChladniPattern} opts.chladni
     * @param {import('./scene.js').SceneManager} opts.sceneManager
     * @param {Function} opts.onModesChanged - callback(modes[])
     */
    constructor({ audio, surface, chladni, sceneManager, onModesChanged }) {
        this.audio = audio;
        this.surface = surface;
        this.chladni = chladni;
        this.scene = sceneManager;
        this.onModesChanged = onModesChanged;

        /** Currently active modes: Map<'m,n', {m,n}> */
        this.activeModes = new Map();
        // Start with mode (1,1)
        this.activeModes.set('1,1', { m: 1, n: 1 });

        this._buildModeGrid();
        this._bindSourceToggle();
        this._bindPlayStop();
        this._bindOscControls();
        this._bindMicControls();
        this._bindViewToggle();
        this._bindPresets();

        // Initial state
        this._syncModeGridUI();
        this._emitModes();
    }

    /* ── Mode Grid ─────────────────────────────────────────────── */
    _buildModeGrid() {
        const grid = document.getElementById('mode-grid');
        for (let m = 1; m <= MAX_M; m++) {
            for (let n = 1; n <= MAX_N; n++) {
                const btn = document.createElement('button');
                btn.textContent = `${m},${n}`;
                btn.dataset.m = m;
                btn.dataset.n = n;
                btn.addEventListener('click', () => this._toggleMode(m, n, btn));
                grid.appendChild(btn);
            }
        }
    }

    _toggleMode(m, n, btn) {
        const key = `${m},${n}`;
        if (this.activeModes.has(key)) {
            this.activeModes.delete(key);
            btn.classList.remove('active');
        } else {
            this.activeModes.set(key, { m, n });
            btn.classList.add('active');
        }
        this._emitModes();
        this._updateOscFrequency();
    }

    _syncModeGridUI() {
        const buttons = document.querySelectorAll('#mode-grid button');
        buttons.forEach(btn => {
            const key = `${btn.dataset.m},${btn.dataset.n}`;
            btn.classList.toggle('active', this.activeModes.has(key));
        });
    }

    _emitModes() {
        const modes = [...this.activeModes.values()].map(({ m, n }) => ({
            m, n,
            omega: 2 * Math.PI * modeFrequency(m, n),
            amplitude: 1 / this.activeModes.size, // normalise so total ≈ 1
        }));
        this.onModesChanged(modes);
    }

    _updateOscFrequency() {
        // Set oscillator to the frequency of the most recently toggled mode
        // or the average across active modes
        if (this.activeModes.size === 0) return;
        const modes = [...this.activeModes.values()];
        const avgFreq = modes.reduce((s, { m, n }) => s + modeFrequency(m, n), 0) / modes.length;

        document.getElementById('freq-slider').value = Math.round(avgFreq);
        document.getElementById('freq-val').textContent = `${Math.round(avgFreq)} Hz`;
        this.audio.setFrequency(avgFreq);
    }

    /* ── Source Toggle ──────────────────────────────────────────── */
    _bindSourceToggle() {
        const radios = document.querySelectorAll('input[name="source"]');
        const oscCtrl = document.getElementById('osc-controls');
        const micCtrl = document.getElementById('mic-controls');
        const micStatus = document.getElementById('mic-status');
        const modeGrid = document.getElementById('mode-grid');

        radios.forEach(r => r.addEventListener('change', async (e) => {
            const source = e.target.value;
            if (source === 'mic') {
                try {
                    await this.audio.startMic();
                    oscCtrl.classList.add('hidden');
                    micCtrl.classList.remove('hidden');
                    modeGrid.classList.add('hidden');
                    micStatus.textContent = 'Microphone active';
                    micStatus.className = 'status-msg ok';
                    micStatus.classList.remove('hidden');
                    // Stop oscillator if playing
                    this.audio.stop();
                    document.getElementById('btn-play').disabled = true;
                    document.getElementById('btn-stop').disabled = true;
                } catch (err) {
                    micStatus.textContent = err.message;
                    micStatus.className = 'status-msg error';
                    micStatus.classList.remove('hidden');
                    // Revert to oscillator
                    document.querySelector('input[name="source"][value="oscillator"]').checked = true;
                }
            } else {
                this.audio.stopMic();
                oscCtrl.classList.remove('hidden');
                micCtrl.classList.add('hidden');
                modeGrid.classList.remove('hidden');
                micStatus.classList.add('hidden');
                document.getElementById('btn-play').disabled = false;
            }
        }));
    }

    /* ── Play / Stop ───────────────────────────────────────────── */
    _bindPlayStop() {
        const btnPlay = document.getElementById('btn-play');
        const btnStop = document.getElementById('btn-stop');

        btnPlay.addEventListener('click', () => {
            const freq = parseFloat(document.getElementById('freq-slider').value);
            this.audio.play(freq);
            btnPlay.disabled = true;
            btnStop.disabled = false;
        });

        btnStop.addEventListener('click', () => {
            this.audio.stop();
            btnPlay.disabled = false;
            btnStop.disabled = true;
        });
    }

    /* ── Oscillator Controls ───────────────────────────────────── */
    _bindOscControls() {
        const freqSlider = document.getElementById('freq-slider');
        const freqVal    = document.getElementById('freq-val');
        const volSlider  = document.getElementById('vol-slider');
        const volVal     = document.getElementById('vol-val');
        const waveform   = document.getElementById('waveform');

        freqSlider.addEventListener('input', () => {
            const f = parseFloat(freqSlider.value);
            freqVal.textContent = `${f} Hz`;
            this.audio.setFrequency(f);
        });

        volSlider.addEventListener('input', () => {
            const v = parseInt(volSlider.value, 10);
            volVal.textContent = `${v}%`;
            this.audio.setVolume(v / 100);
        });

        waveform.addEventListener('change', () => {
            this.audio.setWaveform(waveform.value);
        });
    }

    /* ── Mic Controls ──────────────────────────────────────────── */
    _bindMicControls() {
        const sensSlider = document.getElementById('mic-sens-slider');
        const sensVal    = document.getElementById('mic-sens-val');

        sensSlider.addEventListener('input', () => {
            const v = parseInt(sensSlider.value, 10);
            sensVal.textContent = `${v}%`;
            this.audio.micSensitivity = v / 100;
        });
    }

    /* ── View Toggle ───────────────────────────────────────────── */
    _bindViewToggle() {
        const radios = document.querySelectorAll('input[name="view"]');
        radios.forEach(r => r.addEventListener('change', (e) => {
            const mode = e.target.value;
            this.scene.setView(mode);
            if (mode === '2d') {
                this.surface.mesh.visible = false;
                this.chladni.show();
            } else {
                this.surface.mesh.visible = true;
                this.chladni.hide();
            }
        }));
    }

    /* ── Presets ────────────────────────────────────────────────── */
    _bindPresets() {
        const container = document.getElementById('presets');
        container.querySelectorAll('button').forEach(btn => {
            btn.addEventListener('click', () => {
                const m = parseInt(btn.dataset.m, 10);
                const n = parseInt(btn.dataset.n, 10);
                // Clear current modes and set only this one
                this.activeModes.clear();
                this.activeModes.set(`${m},${n}`, { m, n });
                this._syncModeGridUI();
                this._emitModes();
                this._updateOscFrequency();
            });
        });
    }
}
