# Chladni Plate — Standing Wave Simulator

A browser-based simulation of standing waves on a vibrating plate (cymatics), built with **Three.js** and the **Web Audio API**.

## Features

- **3D vibrating surface** — a 128×128 mesh deforms in real-time showing standing wave modes
- **2D Chladni pattern** — top-down view showing nodal lines where sand would accumulate
- **Scrolling spectrogram** — real-time FFT waterfall display with a magma-style colormap
- **Tone generator** — play sine, square, triangle, or sawtooth waveforms at any frequency
- **Mode selector** — pick plate modes (m, n) from 1–5; combine multiple for superposition
- **Microphone input** — visualise your own voice or music driving the plate in real-time
- **Preset patterns** — one-click access to interesting mode combinations

## Getting Started

No build tools needed. Serve the files with any static HTTP server:

```bash
cd wave_interference
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000) in a modern browser (Chrome, Firefox, Edge, Safari).

> **Note:** A local server is required because the app uses ES module imports. Opening `index.html` directly via `file://` will not work.

## Usage

1. **Click Play** to hear a tone and see the plate vibrate
2. **Select modes** in the (m, n) grid — each button toggles a standing wave mode
3. **Adjust frequency** using the slider, or click a **Preset** button
4. **Toggle between 3D and 2D** views to see the vibrating surface or the Chladni nodal pattern
5. **Switch to Microphone** to visualise live audio — speak, sing, or play music near your mic
6. The **spectrogram** at the bottom shows the frequency content scrolling in real-time

## Physics

The simulation models a square plate with fixed edges. The displacement at each point is:

$$z(x, y, t) = \sum_k A_k \sin\!\left(\frac{m_k \pi x}{L}\right) \sin\!\left(\frac{n_k \pi y}{L}\right) \cos(\omega_k t)$$

where mode numbers $(m, n)$ determine the spatial pattern and frequency. Resonant frequencies scale as $f_{m,n} \propto m^2 + n^2$.

In **microphone mode**, dominant frequency peaks from the FFT are mapped to the nearest plate modes, creating patterns that respond to the audio in real-time.

## Tech Stack

- [Three.js](https://threejs.org/) r160 (via CDN importmap)
- Web Audio API (OscillatorNode, AnalyserNode, getUserMedia)
- Vanilla ES modules — no bundler, no frameworks

## Browser Support

Requires a modern browser with:
- ES module `<script type="module">` support
- Import maps
- Web Audio API
- `getUserMedia` (for microphone feature)

Chrome 89+, Firefox 108+, Edge 89+, Safari 16.4+

## License

MIT
