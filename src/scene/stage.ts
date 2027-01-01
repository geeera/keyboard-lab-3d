import {
  ACESFilmicToneMapping, Color, DirectionalLight, type Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Mesh, Raycaster, Scene, ShadowMaterial, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const MAX_PIXEL_RATIO = 2;
/** Half-width of the keyboard with some air around it. */
const FIT_RADIUS = 9.6;
const ASSEMBLED_VIEW = { height: 0.4, zoom: 1 } as const;
const APART_VIEW = { height: 3.7, zoom: 0.74 } as const;

export interface StageHooks {
  /** Advances animations; returns true while another frame is needed. */
  readonly onFrame: (deltaSeconds: number) => boolean;
  readonly onRendered: () => void;
}

/** Owns the renderer and draws only when something has changed, so an idle page uses no GPU time. */
export class Stage {
  readonly scene = new Scene();
  private readonly renderer: WebGLRenderer;
  private readonly camera = new PerspectiveCamera(30, 1, 0.1, 200);
  private readonly controls: OrbitControls;
  private readonly raycaster = new Raycaster();
  private readonly room = new Color();
  private readonly targetRoom = new Color();
  private rightInset = 0;
  private frame = 0;
  private lastTime = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly hooks: StageHooks,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;

    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.55;
    pmrem.dispose();

    const sun = new DirectionalLight('#fff4e2', 2.6);
    sun.position.set(-7, 17, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 });
    sun.shadow.radius = 5;
    sun.shadow.normalBias = 0.06;
    this.scene.add(sun);

    const floor = new Mesh(new PlaneGeometry(200, 200), new ShadowMaterial({ opacity: 0.22 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.06;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.enablePan = false;
    this.controls.minPolarAngle = 0.15;
    this.controls.maxPolarAngle = 1.45;
    this.controls.target.set(0, APART_VIEW.height, 0);
    this.controls.addEventListener('change', () => this.invalidate());
    this.camera.position.set(-7, 15, 24);

    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  setRoomColor(color: string, isInstant = false): void {
    this.targetRoom.set(color);
    if (isInstant) this.room.copy(this.targetRoom);
    this.scene.background = this.room;
    this.invalidate();
  }

  /** Keeps the scene centred in the area that the side panel leaves free. */
  setRightInset(pixels: number): void {
    this.rightInset = pixels;
    this.resize();
  }

  /** The exploded keyboard is taller, so the camera steps back and looks higher. */
  setAssembly(progress: number): void {
    const height = APART_VIEW.height + (ASSEMBLED_VIEW.height - APART_VIEW.height) * progress;
    const shift = height - this.controls.target.y;
    this.controls.target.y += shift;
    this.camera.position.y += shift;
    this.camera.zoom = APART_VIEW.zoom + (ASSEMBLED_VIEW.zoom - APART_VIEW.zoom) * progress;
    this.camera.updateProjectionMatrix();
  }

  invalidate(): void {
    this.frame ||= requestAnimationFrame((time) => this.render(time));
  }

  /** First object under the pointer, or null. */
  pick(event: PointerEvent, objects: readonly Object3D[]): Object3D | null {
    const { left, top, width, height } = this.canvas.getBoundingClientRect();
    const point = new Vector2(((event.clientX - left) / width) * 2 - 1, 1 - ((event.clientY - top) / height) * 2);
    this.raycaster.setFromCamera(point, this.camera);
    return this.raycaster.intersectObjects([...objects], false)[0]?.object ?? null;
  }

  /** Position of a world point in CSS pixels inside the canvas. */
  project(point: Vector3): { x: number; y: number } {
    const projected = point.project(this.camera);
    return {
      x: ((projected.x + 1) / 2) * this.canvas.clientWidth,
      y: ((1 - projected.y) / 2) * this.canvas.clientHeight,
    };
  }

  private resize(): void {
    const { clientWidth, clientHeight } = this.canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.setSize(clientWidth, clientHeight, false);
    const freeWidth = clientWidth - this.rightInset;
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.setViewOffset(clientWidth, clientHeight, this.rightInset / 2, 0, clientWidth, clientHeight);
    const halfAngle = Math.atan(Math.tan((this.camera.fov * Math.PI) / 360) * Math.min(freeWidth / clientHeight, 1.55));
    const distance = FIT_RADIUS / Math.tan(halfAngle);
    const direction = this.camera.position.clone().sub(this.controls.target).setLength(distance);
    this.camera.position.copy(this.controls.target).add(direction);
    this.controls.minDistance = distance * 0.45;
    this.controls.maxDistance = distance * 1.25;
    this.invalidate();
  }

  private render(time: number): void {
    this.frame = 0;
    // A long pause between frames must not turn into one huge animation step.
    const delta = Math.min((time - this.lastTime) / 1000, 0.05);
    this.lastTime = time;
    const isAnimating = this.hooks.onFrame(delta);
    this.controls.update();
    this.room.lerp(this.targetRoom, 1 - Math.exp(-7 * delta));
    const isRoomChanging = Math.abs(this.room.r - this.targetRoom.r) + Math.abs(this.room.g - this.targetRoom.g) + Math.abs(this.room.b - this.targetRoom.b) > 0.004;
    this.renderer.render(this.scene, this.camera);
    this.hooks.onRendered();
    if (isAnimating || isRoomChanging) this.invalidate();
  }
}
