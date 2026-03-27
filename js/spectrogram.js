/* spectrogram.js — Scrolling FFT spectrogram on a standalone <canvas> */

import { SPECTRO_WIDTH, SPECTRO_HEIGHT, COLORMAP } from './constants.js';

export class Spectrogram {
    constructor(canvasEl, labelsEl) {
        this.canvas = canvasEl;
        this.labelsEl = labelsEl;
        this.ctx = canvasEl.getContext('2d', { willReadFrequently: true });

        // Set logical size
        canvasEl.width  = SPECTRO_WIDTH;
        canvasEl.height = SPECTRO_HEIGHT;

        // Clear to black
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, SPECTRO_WIDTH, SPECTRO_HEIGHT);

        this._imageData = this.ctx.getImageData(0, 0, SPECTRO_WIDTH, SPECTRO_HEIGHT);
        this._data = this._imageData.data;

        this._buildLabels();
    }

    /**
     * Each call shifts the spectrogram left by 1 column
     * and paints a new FFT column on the right edge.
     * @param {Uint8Array} fftData - byte frequency data (0–255)
     */
    update(fftData) {
        if (!fftData || fftData.length === 0) return;

        const W = SPECTRO_WIDTH;
        const H = SPECTRO_HEIGHT;
        const d = this._data;

        // Shift every row left by 1 pixel (4 bytes)
        for (let y = 0; y < H; y++) {
            const rowStart = y * W * 4;
            // Use copyWithin for efficiency (shift row left by 4 bytes)
            d.copyWithin(rowStart, rowStart + 4, rowStart + W * 4);
        }

        // Paint new column on right edge
        // Map fftData (usually 1024 bins for fftSize=2048) onto H pixels.
        const binCount = fftData.length;
        const binsPerPixel = binCount / H;

        for (let y = 0; y < H; y++) {
            // y=0 is top of canvas → highest frequency; y=H-1 → lowest
            const freqY = H - 1 - y;
            const binStart = Math.floor(freqY * binsPerPixel);
            const binEnd   = Math.min(Math.floor((freqY + 1) * binsPerPixel), binCount);

            // Average the bins that map to this pixel row
            let sum = 0;
            let count = 0;
            for (let b = binStart; b < binEnd; b++) {
                sum += fftData[b];
                count++;
            }
            const val = count > 0 ? Math.round(sum / count) : 0;

            const color = COLORMAP[val];
            const idx = (y * W + (W - 1)) * 4;
            d[idx]     = color[0];
            d[idx + 1] = color[1];
            d[idx + 2] = color[2];
            d[idx + 3] = 255;
        }

        this.ctx.putImageData(this._imageData, 0, 0);
    }

    _buildLabels() {
        if (!this.labelsEl) return;
        // Show a few frequency markers (assuming 48 kHz sample rate, fftSize 2048)
        // Max displayed freq ≈ sampleRate / 2 = 24 kHz, but most energy is < 4 kHz
        const freqs = ['20 kHz', '10 kHz', '5 kHz', '1 kHz', '0 Hz'];
        this.labelsEl.innerHTML = freqs.map(f => `<span>${f}</span>`).join('');
    }

    dispose() { /* nothing to clean up */ }
}
