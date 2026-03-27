/* constants.js — Configuration, mode tables, color LUT */

// Grid resolution for the 3D surface mesh
export const GRID_RES = 128;

// Plate dimension (normalised to 1.0)
export const PLATE_SIZE = 1.0;

// Base frequency for mode (1,1).  All other modes scale from this.
// f(m,n) = BASE_FREQ * (m² + n²) / 2
export const BASE_FREQ = 110;  // Hz

// Maximum mode indices
export const MAX_M = 5;
export const MAX_N = 5;

// Amplitude scaling for 3D surface displacement
export const SURFACE_AMPLITUDE = 0.12;

// Number of dominant peaks to extract from mic FFT
export const MIC_PEAK_COUNT = 4;

// Noise floor (0-255 byte scale) — FFT values below this are ignored
export const NOISE_FLOOR = 30;

// Spectrogram dimensions (logical pixels)
export const SPECTRO_WIDTH  = 512;
export const SPECTRO_HEIGHT = 256;

// FFT config
export const FFT_SIZE = 2048;
export const SMOOTHING = 0.8;

/**
 * Compute the frequency for a given mode (m, n).
 */
export function modeFrequency(m, n) {
    return BASE_FREQ * (m * m + n * n) / 2;
}

/**
 * Build a lookup table:  for a range of frequencies,
 * find the closest (m, n) mode.
 */
export function buildFreqToModeMap() {
    const map = [];
    for (let m = 1; m <= MAX_M; m++) {
        for (let n = 1; n <= MAX_N; n++) {
            map.push({ m, n, freq: modeFrequency(m, n) });
        }
    }
    map.sort((a, b) => a.freq - b.freq);
    return map;
}

/**
 * Given a frequency, return the closest (m, n) mode from the map.
 */
export function closestMode(freq, modeMap) {
    let best = modeMap[0];
    let bestDist = Math.abs(freq - best.freq);
    for (let i = 1; i < modeMap.length; i++) {
        const d = Math.abs(freq - modeMap[i].freq);
        if (d < bestDist) { bestDist = d; best = modeMap[i]; }
    }
    return best;
}

/**
 * Magma-inspired colormap LUT (256 entries, each [r, g, b]).
 * Attempt 0-255 mapping from black → purple → orange → yellow.
 */
export const COLORMAP = buildColormap();

function buildColormap() {
    const lut = new Array(256);
    for (let i = 0; i < 256; i++) {
        const t = i / 255;
        // Piecewise linear approximation of magma
        let r, g, b;
        if (t < 0.25) {
            const s = t / 0.25;
            r = Math.round(  2 + s * 50);
            g = Math.round(  2 + s * 10);
            b = Math.round( 20 + s * 80);
        } else if (t < 0.5) {
            const s = (t - 0.25) / 0.25;
            r = Math.round( 52 + s * 120);
            g = Math.round( 12 + s * 20);
            b = Math.round(100 + s * 30);
        } else if (t < 0.75) {
            const s = (t - 0.5) / 0.25;
            r = Math.round(172 + s * 60);
            g = Math.round( 32 + s * 100);
            b = Math.round(130 - s * 80);
        } else {
            const s = (t - 0.75) / 0.25;
            r = Math.round(232 + s * 23);
            g = Math.round(132 + s * 110);
            b = Math.round( 50 - s * 20);
        }
        lut[i] = [Math.min(255, r), Math.min(255, g), Math.max(0, b)];
    }
    return lut;
}
