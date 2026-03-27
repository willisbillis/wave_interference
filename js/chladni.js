/* chladni.js — 2D Chladni nodal-line pattern rendered to a canvas texture */

import * as THREE from 'three';
import { PLATE_SIZE } from './constants.js';

const CANVAS_RES = 512;

export class ChladniPattern {
    constructor(scene) {
        this.canvas = document.createElement('canvas');
        this.canvas.width  = CANVAS_RES;
        this.canvas.height = CANVAS_RES;
        this.ctx = this.canvas.getContext('2d');

        this.texture = new THREE.CanvasTexture(this.canvas);
        this.texture.magFilter = THREE.NearestFilter;
        this.texture.minFilter = THREE.LinearFilter;

        const geo = new THREE.PlaneGeometry(PLATE_SIZE, PLATE_SIZE);
        geo.rotateX(-Math.PI / 2);
        this.material = new THREE.MeshBasicMaterial({
            map: this.texture,
            transparent: true,
            opacity: 1,
        });
        this.mesh = new THREE.Mesh(geo, this.material);
        this.mesh.position.y = 0.001; // just above the grid
        this.mesh.visible = false;     // hidden in 3D view
        scene.add(this.mesh);

        this._lastKey = '';
    }

    /**
     * Redraw the Chladni pattern for the given modes.
     * Only redraws when modes actually change.
     * @param {Array<{m,n,amplitude?}>} modes
     */
    update(modes) {
        // Build a cache key from modes
        const key = modes.map(md => `${md.m},${md.n},${(md.amplitude ?? 1).toFixed(2)}`).join('|');
        if (key === this._lastKey) return;
        this._lastKey = key;

        const ctx = this.ctx;
        const res = CANVAS_RES;
        const imgData = ctx.createImageData(res, res);
        const data = imgData.data;

        // For each pixel, compute superposition | Σ A_k sin(m_k π x) sin(n_k π y) |
        // and threshold: near-zero → white (sand), else black
        const threshold = 0.08;

        for (let py = 0; py < res; py++) {
            const ny = py / (res - 1); // 0..1
            for (let px = 0; px < res; px++) {
                const nx = px / (res - 1); // 0..1
                let val = 0;
                for (let k = 0; k < modes.length; k++) {
                    const { m, n } = modes[k];
                    const a = modes[k].amplitude ?? 1;
                    val += a * Math.sin(m * Math.PI * nx) * Math.sin(n * Math.PI * ny);
                }
                const absVal = Math.abs(val);
                const idx = (py * res + px) * 4;
                if (absVal < threshold) {
                    // Sand (nodal line) — bright
                    data[idx]     = 220;
                    data[idx + 1] = 210;
                    data[idx + 2] = 180;
                    data[idx + 3] = 255;
                } else {
                    // Not on a nodal line — dark, with slight tint by displacement sign
                    const intensity = Math.min(absVal * 0.3, 0.15);
                    data[idx]     = Math.round(intensity * 60);
                    data[idx + 1] = Math.round(intensity * 50);
                    data[idx + 2] = Math.round(intensity * 80);
                    data[idx + 3] = 255;
                }
            }
        }

        ctx.putImageData(imgData, 0, 0);
        this.texture.needsUpdate = true;
    }

    show() { this.mesh.visible = true; }
    hide() { this.mesh.visible = false; }

    dispose() {
        this.texture.dispose();
        this.material.dispose();
        this.mesh.geometry.dispose();
    }
}
