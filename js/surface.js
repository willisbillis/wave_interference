/* surface.js — 3D vibrating plate mesh with per-vertex displacement */

import * as THREE from 'three';
import { GRID_RES, PLATE_SIZE, SURFACE_AMPLITUDE, MAX_M, MAX_N } from './constants.js';

export class SurfaceMesh {
    constructor(scene) {
        const segs = GRID_RES;
        this.geometry = new THREE.PlaneGeometry(PLATE_SIZE, PLATE_SIZE, segs, segs);
        this.geometry.rotateX(-Math.PI / 2); // lie flat in XZ plane

        this.vertexCount = this.geometry.attributes.position.count;

        // Store rest positions (y = 0 for all after rotation)
        this.restPos = new Float32Array(this.vertexCount * 3);
        this.restPos.set(this.geometry.attributes.position.array);

        // Precompute normalised x,z coords [0..1] for each vertex
        this.normX = new Float32Array(this.vertexCount);
        this.normZ = new Float32Array(this.vertexCount);
        const pos = this.restPos;
        const half = PLATE_SIZE / 2;
        for (let i = 0; i < this.vertexCount; i++) {
            this.normX[i] = (pos[i * 3]     + half) / PLATE_SIZE; // 0..1
            this.normZ[i] = (pos[i * 3 + 2] + half) / PLATE_SIZE; // 0..1
        }

        // Precompute sin tables:  sinTable[m][i] = sin(m * π * normCoord_i)
        this.sinTableX = this._buildSinTable(this.normX);
        this.sinTableZ = this._buildSinTable(this.normZ);

        // Displacement-mapped material (vertex colors)
        this.material = new THREE.MeshPhongMaterial({
            vertexColors: true,
            side: THREE.DoubleSide,
            shininess: 60,
            flatShading: false,
        });

        // Initialise vertex colors
        const colors = new Float32Array(this.vertexCount * 3);
        colors.fill(1); // white
        this.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        this.mesh = new THREE.Mesh(this.geometry, this.material);
        scene.add(this.mesh);

        // Temp color for interpolation
        this._cNeg = new THREE.Color(0x2266dd); // blue (negative displacement)
        this._cZer = new THREE.Color(0xeeeeff); // near-white (zero)
        this._cPos = new THREE.Color(0xdd3322); // red (positive displacement)
    }

    /**
     * Build sin lookup: sinTable[m][vertexIndex] for m = 1..MAX_M (or MAX_N)
     */
    _buildSinTable(normCoords) {
        const maxMode = Math.max(MAX_M, MAX_N);
        const table = new Array(maxMode + 1);
        for (let m = 1; m <= maxMode; m++) {
            const arr = new Float32Array(this.vertexCount);
            for (let i = 0; i < this.vertexCount; i++) {
                arr[i] = Math.sin(m * Math.PI * normCoords[i]);
            }
            table[m] = arr;
        }
        return table;
    }

    /**
     * Update surface from user-selected modes (oscillator mode).
     * @param {number} t - time in seconds (audioContext.currentTime)
     * @param {Array<{m,n,amplitude?,omega?}>} modes - active modes
     */
    update(t, modes) {
        const posAttr = this.geometry.attributes.position;
        const colAttr = this.geometry.attributes.color;
        const pos = posAttr.array;
        const col = colAttr.array;
        const amp = SURFACE_AMPLITUDE;
        let maxDisp = 0;

        for (let i = 0; i < this.vertexCount; i++) {
            let z = 0;
            for (let k = 0; k < modes.length; k++) {
                const { m, n, omega } = modes[k];
                const modeAmp = modes[k].amplitude ?? 1;
                z += modeAmp * this.sinTableX[m][i] * this.sinTableZ[n][i] * Math.cos(omega * t);
            }
            z *= amp;
            pos[i * 3 + 1] = z;  // y-axis is up after rotation

            // Track max for color normalisation
            const absZ = Math.abs(z);
            if (absZ > maxDisp) maxDisp = absZ;
        }

        // Color map: blue (-max) → white (0) → red (+max)
        const invMax = maxDisp > 0.0001 ? 1 / maxDisp : 0;
        for (let i = 0; i < this.vertexCount; i++) {
            const z = pos[i * 3 + 1];
            const nt = z * invMax; // -1..1
            let r, g, b;
            if (nt < 0) {
                const s = -nt;
                r = this._cZer.r * (1 - s) + this._cNeg.r * s;
                g = this._cZer.g * (1 - s) + this._cNeg.g * s;
                b = this._cZer.b * (1 - s) + this._cNeg.b * s;
            } else {
                const s = nt;
                r = this._cZer.r * (1 - s) + this._cPos.r * s;
                g = this._cZer.g * (1 - s) + this._cPos.g * s;
                b = this._cZer.b * (1 - s) + this._cPos.b * s;
            }
            col[i * 3]     = r;
            col[i * 3 + 1] = g;
            col[i * 3 + 2] = b;
        }

        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
        this.geometry.computeVertexNormals();
    }

    /**
     * Update surface from mic FFT dominant frequencies.
     * @param {number} t - time in seconds
     * @param {Array<{m,n,amplitude}>} mappedModes - modes derived from FFT peaks
     */
    updateFromFFT(t, mappedModes) {
        // Reuse the same update path — mappedModes have amplitude from FFT
        this.update(t, mappedModes);
    }

    dispose() {
        this.geometry.dispose();
        this.material.dispose();
    }
}
