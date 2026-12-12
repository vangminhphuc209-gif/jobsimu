import '@babylonjs/core/Collisions/collisionCoordinator';
import { FreeCameraMouseInput } from '@babylonjs/core/Cameras/Inputs/freeCameraMouseInput';
import { Scene } from '@babylonjs/core/scene';
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { SPAWN_POINT, WAREHOUSE_DEPTH, WAREHOUSE_WIDTH } from '../world/layoutData';
import type { PlayerPose } from '../persistence/localSave';

export interface PlayerSettings {
  sensitivity: number; // 0.5 .. 2.0
  reducedMotion: boolean;
}

export class PlayerController {
  public camera: UniversalCamera;
  private canvas: HTMLCanvasElement;
  private scene: Scene;
  private paused = true;
  private driving = false;
  private snapDriveView = true;
  private lookKeys = new Set<string>();
  private keyDown = (e: KeyboardEvent) => { if (!this.paused && !this.driving) this.lookKeys.add(e.code); };
  private keyUp = (e: KeyboardEvent) => this.lookKeys.delete(e.code);
  private clearKeys = () => this.lookKeys.clear();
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
    // Babylon subtracts ellipsoid.y before adding offset: 1.65 - .85 + .05 - .85 = 0.
    this.camera.ellipsoidOffset = new Vector3(0, 0.05, 0);

    // One time-based walking input for keys and touch.
    this.camera.inputs.removeByType('FreeCameraKeyboardMoveInput');

    this.camera.inputs.removeByType('FreeCameraTouchInput');
    const mouse = this.camera.inputs.attached.mouse;
    if (mouse instanceof FreeCameraMouseInput) mouse.touchEnabled = false;
    this.camera.attachControl(canvas, true);

    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('keydown', this.keyDown); window.addEventListener('keyup', this.keyUp); window.addEventListener('blur', this.clearKeys);
    scene.onBeforeRenderObservable.add(this.updateFrame);
  }

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  };

  private updateFrame = (): void => {
    if (this.paused || this.driving) return;

    const dt = Math.min(this.scene.getEngine().getDeltaTime()/1000, .1);
    this.camera.rotation.y += (Number(this.lookKeys.has('KeyC')) - Number(this.lookKeys.has('KeyQ'))) * dt * 1.6;
    this.camera.rotation.x = Math.max(-1.25, Math.min(1.25, this.camera.rotation.x + (Number(this.lookKeys.has('KeyK')) - Number(this.lookKeys.has('KeyI'))) * dt));
    const key = (...codes: string[]) => Number(codes.some(code => this.lookKeys.has(code)));
    const lateral = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft') || this.mobileMove.x;
    const longitudinal = key('KeyW', 'ArrowUp') - key('KeyS', 'ArrowDown') || -this.mobileMove.y;
    const magnitude = Math.hypot(lateral, longitudinal);
    if (magnitude > .05) {
      const yaw = this.camera.rotation.y;
      const speed = 2.75 * dt * (1 - this.camera.inertia) / Math.max(1, magnitude);
      this.camera.cameraDirection.x += (Math.cos(yaw) * lateral + Math.sin(yaw) * longitudinal) * speed;
      this.camera.cameraDirection.z += (Math.cos(yaw) * longitudinal - Math.sin(yaw) * lateral) * speed;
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
    if (paused || this.driving) {
      this.camera.cameraDirection.setAll(0);
      this.camera.cameraRotation.setAll(0);
      this.mobileMove = {x:0,y:0};
      this.lookKeys.clear();
      this.camera.detachControl();
      this.exitPointerLock();
    } else {
      this.camera.attachControl(this.canvas, true);
    }
  }

  setDriving(driving: boolean): void {
    this.driving = driving;
    this.snapDriveView = true;
    this.camera.applyGravity = !driving;
    this.camera.checkCollisions = !driving;
    this.setPaused(this.paused);
  }

  followForklift(x: number, z: number, yaw: number, dt: number): void {
    const amount = this.snapDriveView || this.settings.reducedMotion ? 1 : 1 - Math.exp(-dt * 18);
    const pose = this.camera.position;
    pose.set(pose.x + (x - pose.x) * amount, 1.65, pose.z + (z - pose.z) * amount);
    const target = yaw + Math.PI;
    const delta = target - this.camera.rotation.y;
    this.camera.rotation.set(.08, this.snapDriveView ? target : this.camera.rotation.y + Math.atan2(Math.sin(delta), Math.cos(delta)) * amount, 0);
    this.camera.cameraDirection.setAll(0);
    this.camera.cameraRotation.setAll(0);
    this.snapDriveView = false;
  }

  requestPointerLock(): void {
    if (this.paused || this.driving) return;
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
    if (this.paused || this.driving) return;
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

  getPose(): PlayerPose {
    const { x, y, z } = this.camera.position;
    return { x, y, z, yaw: this.camera.rotation.y, pitch: this.camera.rotation.x };
  }

  restorePose(pose: PlayerPose): void {
    this.camera.position.set(pose.x, pose.y, pose.z);
    this.camera.rotation.set(pose.pitch, pose.yaw, 0);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.keyDown); window.removeEventListener('keyup', this.keyUp); window.removeEventListener('blur', this.clearKeys);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    this.scene.onBeforeRenderObservable.removeCallback(this.updateFrame);
    this.exitPointerLock();
  }
}
