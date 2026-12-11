import * as THREE from 'three';

const EYE_STAND = 1.56;
const EYE_CROUCH = 1.02;
const PLAYER_RADIUS = 0.34;
const ROOM_BOUNDS = {
  minX: -4.58,
  maxX: 4.58,
  minZ: -7.05,
  maxZ: 6.95
};

export class FirstPersonController {
  constructor(camera, domElement, store) {
    this.camera = camera;
    this.domElement = domElement;
    this.store = store;

    this.enabled = false;
    const coarseOnly =
      window.matchMedia('(pointer: coarse)').matches &&
      window.matchMedia('(hover: none)').matches;
    const narrowTouch =
      window.innerWidth <= 1024 &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    this.isMobile = coarseOnly || narrowTouch;

    this.yaw = 0;
    this.pitch = 0;
    this.crouching = false;
    this.eyeHeight = EYE_STAND;

    this.keys = {
      forward: false,
      backward: false,
      left: false,
      right: false
    };
    this.joyInput = { x: 0, y: 0 };

    this.velocity = new THREE.Vector3();
    this.colliders = []; // { minX, maxX, minZ, maxZ }

    this.isPointerLocked = false;
    this.isDraggingLook = false;
    this.lastPointer = { x: 0, y: 0 };
    this.touchLookId = null;
    this.touchLookLast = { x: 0, y: 0 };
    this.joyTouchId = null;

    this.onInteract = null;
    this.onEscape = null;
    this.onPostureChange = null;
    this.onPointerLockChange = null;
    this.onStep = null;
    this.stepAccum = 0;

    this._forwardVec = new THREE.Vector3();
    this._rightVec = new THREE.Vector3();
    this._moveVec = new THREE.Vector3();

    this._bindEvents();
  }

  setColliders(boxes) {
    this.colliders = boxes;
  }

  setPose(x, z, yaw = 0) {
    this.camera.position.set(x, this.crouching ? EYE_CROUCH : EYE_STAND, z);
    this.yaw = yaw;
    this.pitch = 0;
    this.velocity.set(0, 0, 0);
    this._applyCameraRotation();
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (!flag) {
      this.keys.forward = false;
      this.keys.backward = false;
      this.keys.left = false;
      this.keys.right = false;
      this.joyInput.x = 0;
      this.joyInput.y = 0;
      this.isDraggingLook = false;
      if (document.pointerLockElement === this.domElement) {
        document.exitPointerLock();
      }
    }
  }

  toggleCrouch() {
    this.crouching = !this.crouching;
    this.onPostureChange?.(this.crouching);
  }

  requestPointerLock() {
    if (this.isMobile || !this.enabled) return;
    try {
      Promise.resolve(this.domElement.requestPointerLock?.()).catch(() => {});
    } catch {
      // Fallback drag-look stays active
    }
  }

  _bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        if (this.enabled) {
          this.onEscape?.();
        }
        return;
      }

      if (!this.enabled) return;

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.keys.forward = true;
          break;
        case 'KeyS':
        case 'ArrowDown':
          this.keys.backward = true;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          this.keys.left = true;
          break;
        case 'KeyD':
        case 'ArrowRight':
          this.keys.right = true;
          break;
        case 'KeyV':
          if (!e.repeat) this.toggleCrouch();
          break;
        case 'KeyE':
          if (!e.repeat) this.onInteract?.();
          break;
      }
    });

    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.keys.forward = false;
          break;
        case 'KeyS':
        case 'ArrowDown':
          this.keys.backward = false;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          this.keys.left = false;
          break;
        case 'KeyD':
        case 'ArrowRight':
          this.keys.right = false;
          break;
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.domElement;
      this.onPointerLockChange?.(this.isPointerLocked);
    });

    this.domElement.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.isMobile) return;
      if (!this.isPointerLocked) {
        this.isDraggingLook = true;
        this.lastPointer.x = e.clientX;
        this.lastPointer.y = e.clientY;
        this.requestPointerLock();
      }
    });

    window.addEventListener('mouseup', () => {
      this.isDraggingLook = false;
    });

    window.addEventListener('blur', () => {
      this.keys.forward = false;
      this.keys.backward = false;
      this.keys.left = false;
      this.keys.right = false;
      this.isDraggingLook = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.enabled || this.isMobile) return;
      const sens = 0.0022 * (this.store.settings.sensitivity || 1);
      if (this.isPointerLocked) {
        this.yaw -= e.movementX * sens;
        this.pitch -= e.movementY * sens;
        this._clampPitch();
        this._applyCameraRotation();
      } else if (this.isDraggingLook) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.lastPointer.x = e.clientX;
        this.lastPointer.y = e.clientY;
        this.yaw -= dx * sens * 1.4;
        this.pitch -= dy * sens * 1.4;
        this._clampPitch();
        this._applyCameraRotation();
      }
    });
  }

  bindMobileControls({ joystickZone, joystickKnob, touchLookZone, crouchBtn, interactBtn }) {
    if (!joystickZone || !touchLookZone) return;

    const maxDist = 36;
    const resetJoy = (e) => {
      if (this.joyTouchId === null) return;
      if (e?.changedTouches) {
        const endedMine = Array.from(e.changedTouches).some((t) => t.identifier === this.joyTouchId);
        if (!endedMine) return;
      }
      this.joyTouchId = null;
      this.joyInput.x = 0;
      this.joyInput.y = 0;
      joystickKnob.style.transform = 'translate(0px, 0px)';
    };

    joystickZone.addEventListener(
      'touchstart',
      (e) => {
        if (!this.enabled) return;
        const touch = e.changedTouches[0];
        this.joyTouchId = touch.identifier;
        this._updateJoystick(touch, joystickZone, joystickKnob, maxDist);
      },
      { passive: true }
    );

    joystickZone.addEventListener(
      'touchmove',
      (e) => {
        if (!this.enabled) return;
        for (const touch of e.changedTouches) {
          if (touch.identifier === this.joyTouchId) {
            this._updateJoystick(touch, joystickZone, joystickKnob, maxDist);
          }
        }
      },
      { passive: true }
    );

    joystickZone.addEventListener('touchend', resetJoy, { passive: true });
    joystickZone.addEventListener('touchcancel', resetJoy, { passive: true });

    touchLookZone.addEventListener(
      'touchstart',
      (e) => {
        if (!this.enabled) return;
        const touch = e.changedTouches[0];
        this.touchLookId = touch.identifier;
        this.touchLookLast.x = touch.clientX;
        this.touchLookLast.y = touch.clientY;
      },
      { passive: true }
    );

    touchLookZone.addEventListener(
      'touchmove',
      (e) => {
        if (!this.enabled) return;
        const sens = 0.0045 * (this.store.settings.sensitivity || 1);
        for (const touch of e.changedTouches) {
          if (touch.identifier === this.touchLookId) {
            const dx = touch.clientX - this.touchLookLast.x;
            const dy = touch.clientY - this.touchLookLast.y;
            this.touchLookLast.x = touch.clientX;
            this.touchLookLast.y = touch.clientY;
            this.yaw -= dx * sens;
            this.pitch -= dy * sens;
            this._clampPitch();
            this._applyCameraRotation();
          }
        }
      },
      { passive: true }
    );

    const endLook = (e) => {
      if (this.touchLookId === null) return;
      if (e?.changedTouches) {
        const endedMine = Array.from(e.changedTouches).some((t) => t.identifier === this.touchLookId);
        if (!endedMine) return;
      }
      this.touchLookId = null;
    };
    touchLookZone.addEventListener('touchend', endLook, { passive: true });
    touchLookZone.addEventListener('touchcancel', endLook, { passive: true });

    crouchBtn?.addEventListener('click', () => {
      if (this.enabled) this.toggleCrouch();
    });
    interactBtn?.addEventListener('click', () => {
      if (this.enabled) this.onInteract?.();
    });
  }

  _updateJoystick(touch, zone, knob, maxDist) {
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = touch.clientX - cx;
    let dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) {
      dx = (dx / dist) * maxDist;
      dy = (dy / dist) * maxDist;
    }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    this.joyInput.x = dx / maxDist;
    this.joyInput.y = -dy / maxDist;
  }

  _clampPitch() {
    const limit = Math.PI * 0.42;
    this.pitch = Math.max(-limit, Math.min(limit, this.pitch));
  }

  _applyCameraRotation() {
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = 0;
  }

  update(delta) {
    // Smooth crouch height interpolation even when standing still
    const targetHeight = this.crouching ? EYE_CROUCH : EYE_STAND;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetHeight, 12, delta);
    this.camera.position.y = this.eyeHeight;

    if (!this.enabled) {
      this.velocity.set(0, 0, 0);
      return;
    }

    const forwardInput =
      (this.keys.forward ? 1 : 0) - (this.keys.backward ? 1 : 0) + this.joyInput.y;
    const strafeInput =
      (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0) + this.joyInput.x;

    this._forwardVec.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._rightVec.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    this._moveVec
      .set(0, 0, 0)
      .addScaledVector(this._forwardVec, forwardInput)
      .addScaledVector(this._rightVec, strafeInput);

    if (this._moveVec.lengthSq() > 1) {
      this._moveVec.normalize();
    }

    const maxSpeed = this.crouching ? 2.4 : 3.9;
    const accel = this._moveVec.lengthSq() > 0.001 ? 14 : 11;

    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, this._moveVec.x * maxSpeed, accel, delta);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, this._moveVec.z * maxSpeed, accel, delta);

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed > 0.01) {
      const nextX = this.camera.position.x + this.velocity.x * delta;
      if (!this._collides(nextX, this.camera.position.z)) {
        this.camera.position.x = nextX;
      } else {
        this.velocity.x = 0;
      }

      const nextZ = this.camera.position.z + this.velocity.z * delta;
      if (!this._collides(this.camera.position.x, nextZ)) {
        this.camera.position.z = nextZ;
      } else {
        this.velocity.z = 0;
      }

      if (speed > 0.6) {
        this.stepAccum += speed * delta;
        if (this.stepAccum >= 1.45) {
          this.stepAccum = 0;
          this.onStep?.();
        }
      }
    }
  }

  _collides(x, z) {
    if (
      x < ROOM_BOUNDS.minX ||
      x > ROOM_BOUNDS.maxX ||
      z < ROOM_BOUNDS.minZ ||
      z > ROOM_BOUNDS.maxZ
    ) {
      return true;
    }

    for (const b of this.colliders) {
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < PLAYER_RADIUS * PLAYER_RADIUS) {
        return true;
      }
    }
    return false;
  }
}
