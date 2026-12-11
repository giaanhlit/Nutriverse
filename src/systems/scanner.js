import * as THREE from 'three';
import { getResolvedInstance, isProductSafe } from '../data/products.js';
import { recordProductInspection } from './missions.js';
import { store } from './state.js';
import { createProductMesh } from '../world/productFactory.js';

export class NutriScanner360 {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1.35, 0.05, 20);
    this.camera.position.set(0, 0.05, 0.57);
    this.camera.lookAt(0, -0.028, 0);

    // Glare-free balanced 3-point studio lighting so labels & 3D defects stay crisp
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xcbe4f5, 1.35));
    const key = new THREE.DirectionalLight(0xfffaf0, 1.35);
    key.position.set(1.4, 2.1, 2.2);
    const fill = new THREE.DirectionalLight(0xe6f5ff, 0.95);
    fill.position.set(-1.6, 0.6, 1.5);
    const rim = new THREE.DirectionalLight(0xffffff, 0.95);
    rim.position.set(0, 1.2, -2.2);
    this.scene.add(key, fill, rim);

    // Soft pastel studio turntable pad
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.175, 0.016, 36),
      new THREE.MeshStandardMaterial({ color: 0xe8f6ff, roughness: 0.55 })
    );
    disc.position.y = -0.145;
    this.scene.add(disc);
    const discRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.168, 0.005, 8, 36),
      new THREE.MeshStandardMaterial({ color: 0x3ba3ff, roughness: 0.35 })
    );
    discRim.rotation.x = Math.PI / 2;
    discRim.position.y = -0.137;
    this.scene.add(discRim);

    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);

    this.activeProduct = null;
    this.readOnly = false;
    this.isOpen = false;
    this.dragging = false;
    this.lastPos = { x: 0, y: 0 };
    this.targetRotY = 0;
    this.targetRotX = 0.08;
    this.accumulatedYaw = 0;
    this.inspectedMarked = false;
    this.visitedFaces = new Set(['front']);

    this.onInspectedChange = null;

    this._bindDragEvents();
  }

  _getCurrentFace() {
    const twoPi = Math.PI * 2;
    const deg = ((((this.targetRotY % twoPi) + twoPi) % twoPi) * 180) / Math.PI;
    if (deg >= 45 && deg < 135) return 'left';
    if (deg >= 135 && deg < 225) return 'back';
    if (deg >= 225 && deg < 315) return 'right';
    return 'front';
  }

  _bindDragEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.isOpen) return;
      this.dragging = true;
      this.lastPos.x = e.clientX;
      this.lastPos.y = e.clientY;
      this.canvas.setPointerCapture?.(e.pointerId);
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isOpen || !this.dragging) return;
      const dx = e.clientX - this.lastPos.x;
      const dy = e.clientY - this.lastPos.y;
      this.lastPos.x = e.clientX;
      this.lastPos.y = e.clientY;

      const dYaw = dx * 0.013;
      const dPitch = dy * 0.01;
      this.targetRotY += dYaw;
      this.targetRotX = THREE.MathUtils.clamp(this.targetRotX + dPitch, -0.75, 0.75);

      if (!this.readOnly) {
        this.accumulatedYaw += Math.abs(dYaw) + Math.abs(dPitch) * 0.45;
        this._checkInspectionProgress();
      }
    });

    const endDrag = () => {
      this.dragging = false;
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }

  _checkInspectionProgress() {
    const threshold = THREE.MathUtils.degToRad(200);
    const pct = Math.min(100, Math.round((this.accumulatedYaw / threshold) * 100));
    const currentFace = this._getCurrentFace();
    this.visitedFaces.add(currentFace);
    const justCompleted = !this.inspectedMarked && this.accumulatedYaw >= threshold;

    if (justCompleted) {
      this.inspectedMarked = true;
      if (this.activeProduct) {
        recordProductInspection(this.activeProduct.instanceId || this.activeProduct.id);
      }
    }
    this.onInspectedChange?.({
      pct,
      done: this.inspectedMarked,
      justCompleted,
      currentFace,
      visitedFaces: Array.from(this.visitedFaces)
    });
  }

  open(productOrInstanceId, { readOnly = false } = {}) {
    const product = getResolvedInstance(productOrInstanceId, store.run.instances);
    if (!product) return null;

    this.activeProduct = product;
    this.readOnly = readOnly;
    this.isOpen = true;
    this.accumulatedYaw = 0;
    this.inspectedMarked = false;
    this.visitedFaces = new Set(['front']);
    this.resetView();

    // Clear previous model
    while (this.pivot.children.length > 0) {
      this.pivot.remove(this.pivot.children[0]);
    }

    const model = createProductMesh(product, this.maxAniso);
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.01);
    const normScale = 0.27 / maxDim;

    model.scale.setScalar(normScale);
    model.position.copy(center).multiplyScalar(-normScale);
    this.pivot.add(model);

    this.resize();
    this.onInspectedChange?.({
      pct: readOnly ? 100 : 0,
      done: readOnly,
      justCompleted: false,
      currentFace: 'front',
      visitedFaces: ['front']
    });
    return { product, safe: isProductSafe(product) };
  }

  // Helper for automated QA testing / keyboard accessibility if needed
  simulateInspectTurn(radians = Math.PI * 1.3) {
    if (!this.isOpen || this.readOnly) return;
    this.targetRotY += radians;
    this.accumulatedYaw += Math.abs(radians);
    this._checkInspectionProgress();
  }

  resetView() {
    this.targetRotY = 0;
    this.targetRotX = 0.08;
    this.pivot.rotation.set(this.targetRotX, this.targetRotY, 0);
    if (this.isOpen) {
      const pct = this.readOnly
        ? 100
        : Math.min(100, Math.round((this.accumulatedYaw / THREE.MathUtils.degToRad(200)) * 100));
      this.onInspectedChange?.({
        pct,
        done: this.readOnly || this.inspectedMarked,
        justCompleted: false,
        currentFace: 'front',
        visitedFaces: Array.from(this.visitedFaces)
      });
    }
  }

  close() {
    this.isOpen = false;
    this.dragging = false;
  }

  resize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    const w = Math.max(260, Math.floor(rect?.width || 480));
    const h = Math.max(250, Math.floor(rect?.height || 360));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (h < 310) {
      this.camera.position.set(0, 0.04, 0.61);
      this.camera.lookAt(0, -0.048, 0);
    } else {
      this.camera.position.set(0, 0.05, 0.57);
      this.camera.lookAt(0, -0.028, 0);
    }
    this.camera.updateProjectionMatrix();
  }

  render(delta) {
    if (!this.isOpen) return;
    this.pivot.rotation.y = THREE.MathUtils.damp(this.pivot.rotation.y, this.targetRotY, 12, delta);
    this.pivot.rotation.x = THREE.MathUtils.damp(this.pivot.rotation.x, this.targetRotX, 12, delta);
    this.renderer.render(this.scene, this.camera);
  }
}
