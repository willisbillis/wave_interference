/* scene.js — Three.js scene, cameras, renderer, lights, OrbitControls */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class SceneManager {
    constructor(container) {
        this.container = container;

        // Renderer
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setClearColor(0x111118);
        container.appendChild(this.renderer.domElement);

        // Scene
        this.scene = new THREE.Scene();

        // Perspective camera (3D view)
        this.perspCam = new THREE.PerspectiveCamera(50, 1, 0.01, 100);
        this.perspCam.position.set(0.9, 0.7, 0.9);
        this.perspCam.lookAt(0, 0, 0);

        // Orthographic camera (2D top-down view)
        const half = 0.6;
        this.orthoCam = new THREE.OrthographicCamera(-half, half, half, -half, 0.01, 10);
        this.orthoCam.position.set(0, 2, 0);
        this.orthoCam.lookAt(0, 0, 0);

        this.activeCamera = this.perspCam;
        this.viewMode = '3d'; // '3d' | '2d'

        // OrbitControls (only for perspective)
        this.controls = new OrbitControls(this.perspCam, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.08;
        this.controls.minDistance = 0.3;
        this.controls.maxDistance = 4;

        // Lights
        const ambient = new THREE.AmbientLight(0x404060, 1.2);
        this.scene.add(ambient);

        const dir = new THREE.DirectionalLight(0xffffff, 1.4);
        dir.position.set(1, 2, 1.5);
        this.scene.add(dir);

        const dir2 = new THREE.DirectionalLight(0x6688cc, 0.5);
        dir2.position.set(-1, 1, -1);
        this.scene.add(dir2);

        // Subtle grid helper
        const grid = new THREE.GridHelper(1, 10, 0x222233, 0x1a1a28);
        grid.position.y = -0.001;
        this.scene.add(grid);

        this._onResize = this._handleResize.bind(this);
        window.addEventListener('resize', this._onResize);
        this._handleResize();
    }

    setView(mode) {
        this.viewMode = mode;
        if (mode === '3d') {
            this.activeCamera = this.perspCam;
            this.controls.enabled = true;
        } else {
            this.activeCamera = this.orthoCam;
            this.controls.enabled = false;
        }
    }

    render() {
        if (this.viewMode === '3d') this.controls.update();
        this.renderer.render(this.scene, this.activeCamera);
    }

    _handleResize() {
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        if (w === 0 || h === 0) return;

        this.renderer.setSize(w, h);

        // Perspective
        this.perspCam.aspect = w / h;
        this.perspCam.updateProjectionMatrix();

        // Ortho — keep plate centred
        const aspect = w / h;
        const half = 0.6;
        this.orthoCam.left   = -half * aspect;
        this.orthoCam.right  =  half * aspect;
        this.orthoCam.top    =  half;
        this.orthoCam.bottom = -half;
        this.orthoCam.updateProjectionMatrix();
    }

    dispose() {
        window.removeEventListener('resize', this._onResize);
        this.controls.dispose();
        this.renderer.dispose();
    }
}
