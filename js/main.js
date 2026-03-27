/* main.js — Entry point: init, animation loop, glue */

import { AudioController } from './audio.js';
import { SceneManager } from './scene.js';
import { SurfaceMesh } from './surface.js';
import { ChladniPattern } from './chladni.js';
import { Spectrogram } from './spectrogram.js';
import { Controls } from './controls.js';
import { buildFreqToModeMap, closestMode, modeFrequency } from './constants.js';

/* ── State ──────────────────────────────────────────── */
let sceneManager, surface, chladni, spectrogram, audio, controls;
let activeModes = []; // [{m, n, omega, amplitude}]
const modeMap = buildFreqToModeMap();

/* ── Initialise ──────────────────────────────────────── */
function init() {
    const viewport = document.getElementById('viewport');
    const spectroCanvas = document.getElementById('spectrogram');
    const spectroLabels = document.getElementById('spectrogram-labels');

    audio = new AudioController();
    sceneManager = new SceneManager(viewport);
    surface = new SurfaceMesh(sceneManager.scene);
    chladni = new ChladniPattern(sceneManager.scene);
    spectrogram = new Spectrogram(spectroCanvas, spectroLabels);

    controls = new Controls({
        audio,
        surface,
        chladni,
        sceneManager,
        onModesChanged(modes) {
            activeModes = modes;
        },
    });

    // Kick off animation
    requestAnimationFrame(animate);
}

/* ── Animation Loop ──────────────────────────────────── */
function animate() {
    requestAnimationFrame(animate);

    const t = audio.currentTime || performance.now() / 1000;

    if (audio.source === 'mic') {
        // Mic mode: derive modes from FFT peaks
        const peaks = audio.getDominantFrequencies();
        const mappedModes = peaks.map(p => {
            const mode = closestMode(p.freq, modeMap);
            return {
                m: mode.m,
                n: mode.n,
                omega: 2 * Math.PI * modeFrequency(mode.m, mode.n),
                amplitude: p.amplitude,
            };
        });
        surface.updateFromFFT(t, mappedModes);
        chladni.update(mappedModes.length > 0 ? mappedModes : [{ m: 1, n: 1, amplitude: 0 }]);
    } else {
        // Oscillator mode: use user-selected modes
        surface.update(t, activeModes);
        chladni.update(activeModes);
    }

    // Spectrogram always reads from shared analyser
    spectrogram.update(audio.getFFTData());

    // Render Three.js scene
    sceneManager.render();
}

/* ── Boot ─────────────────────────────────────────────── */
init();
