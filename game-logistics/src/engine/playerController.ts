import { Scene, UniversalCamera, Vector3 } from '@babylonjs/core';
import { SPAWN_POINT, WAREHOUSE_DEPTH, WAREHOUSE_WIDTH } from '../world/layoutData';

export interface PlayerSettings {
  sensitivity: number; // 0.5 .. 2.0
  reducedMotion: boolean;
}

export class PlayerController {
  public camera: UniversalCamera;
  private canvas: HTMLCanvasElement;
  private scene: Scene;
  private paused = true;
  private pointerLocked = false;
  private settings: PlayerSettings = { sensitivity: 1.0, reducedMotion: false };
  private mobileMove = { x: 0, y: 0 };

  constructor(scene: Scene, canvas: HTMLCanvasElement) {
    this.scene = scene;
    this.canvas = canvas;

    scene.collisionsEnabled = true;
    scene.gravity = new Vector3(0, -0.35, 0);

    this.camera = new UniversalCamera(
      'fppCamera',
      new Vector3(SPAWN_POINT.x, SPAWN_POINT.y, SPAWN_POINT.z),
      scene
    );
    this.camera.setTarget(new Vector3(5.2, 1.5, 2.5));
    this.camera.minZ = 0.1;
    this.camera.maxZ = 80;
    this.camera.speed = 0.28;
    this.camera.inertia = 0.25;
    this.camera.angularSensibility = 2400;

    this.camera.checkCollisions = true;
    this.camera.applyGravity = true;
    this.camera.ellipsoid = new Vector3(0.42, 0.85, 0.42);
    this.camera.ellipsoidOffset = new Vector3(0, 0.05, 0);

    // WASD + Arrow keys
    this.camera.keysUp = [87, 38];
    this.camera.keysDown = [83, 40];
    this.camera.keysLeft = [65, 37];
    this.camera.keysRight = [68, 39];

    this.camera.attachControl(canvas, true);

    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    scene.onBeforeRenderObservable.add(this.updateFrame);
  }

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  };

  private updateFrame = (): void => {
    if (this.paused) return;

    // Mobile virtual joystick movement
    if (Math.abs(this.mobileMove.x) > 0.05 || Math.abs(this.mobileMove.y) > 0.05) {
      const forward = this.camera.getDirection(Vector3.Forward());
      forward.y = 0;
      forward.normalize();
      const right = this.camera.getDirection(Vector3.Right());
      right.y = 0;
      right.normalize();
      const move = forward.scale(-this.mobileMove.y * 0.09).add(right.scale(this.mobileMove.x * 0.09));
      this.camera.cameraDirection.addInPlace(move);
    }

    // Clamp to warehouse safety bounds & prevent falling out of world
    const p = this.camera.position;
    if (p.y < 1.0 || p.y > 4.2 || p.x < 0.4 || p.x > WAREHOUSE_WIDTH - 0.4 || p.z < 0.4 || p.z > WAREHOUSE_DEPTH - 0.4) {
      p.x = Math.min(WAREHOUSE_WIDTH - 0.5, Math.max(0.5, p.x));
      p.z = Math.min(WAREHOUSE_DEPTH - 0.5, Math.max(0.5, p.z));
      if (p.y < 1.0 || p.y > 4.2) p.y = SPAWN_POINT.y;
    }
  };

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.camera.detachControl();
      this.exitPointerLock();
    } else {
      this.camera.attachControl(this.canvas, true);
    }
  }

  requestPointerLock(): void {
    if (this.paused) return;
    if (document.pointerLockElement !== this.canvas && this.canvas.requestPointerLock) {
      try {
        this.canvas.requestPointerLock();
      } catch {
        // Ignore on mobile / unsupported browsers
      }
    }
  }

  exitPointerLock(): void {
    if (document.pointerLockElement && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
  }

  isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  setMobileMove(x: number, y: number): void {
    this.mobileMove.x = x;
    this.mobileMove.y = y;
  }

  rotateByDelta(dx: number, dy: number): void {
    if (this.paused) return;
    const factor = 0.0025 * this.settings.sensitivity;
    this.camera.rotation.y += dx * factor;
    this.camera.rotation.x = Math.max(-1.25, Math.min(1.25, this.camera.rotation.x + dy * factor));
  }

  applySettings(settings: Partial<PlayerSettings>): void {
    this.settings = { ...this.settings, ...settings };
    this.camera.angularSensibility = Math.round(2400 / this.settings.sensitivity);
    this.camera.inertia = this.settings.reducedMotion ? 0.05 : 0.25;
  }

  resetPosition(): void {
    this.camera.position.set(SPAWN_POINT.x, SPAWN_POINT.y, SPAWN_POINT.z);
    this.camera.setTarget(new Vector3(5.2, 1.5, 2.5));
  }

  dispose(): void {
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.scene.onBeforeRenderObservable.removeCallback(this.updateFrame);
    this.exitPointerLock();
  }
}
