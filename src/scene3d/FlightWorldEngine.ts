import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { CameraMode, ChapterId, FlightTelemetry } from '../types/journey';
import {
  computeRoadTripTelemetry,
  DRIVE_LOOP_SECONDS,
  DriveCameraMode,
  RoadTripSpeakerRole,
  RoadTripTelemetry,
} from '../data/roadTrip';
import { AirportWorld, buildAllWorlds, WorldBundle } from './airports';
import { buildSkyDome, CinematicGradeShader, SkyDomeRig, SkyMoodParams } from './shaders';
import { createTextures3D, TextureBundle3D } from './textures';

interface FireworkBurst {
  points: THREE.Points;
  velocities: Float32Array;
  life: number;
  maxLife: number;
  material: THREE.PointsMaterial;
}

interface SmokePuff {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

type ChapterMood = SkyMoodParams & {
  fog: number;
  fogDensity: number;
  keyColor: number;
  keyInt: number;
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
};

const MOOD: Record<ChapterId, ChapterMood> = {
  // Real Google Street View opening in Kathmandu (keeps WebGL warm for instant transition)
  'ktm-street': {
    zenithColor: 0x2663b8,
    horizonColor: 0x8bb6df,
    groundColor: 0x3b4d2e,
    sunColor: 0xfff0d4,
    sunDir: [-0.48, 0.42, -0.77],
    sunSize: 0.9958,
    starIntensity: 0.0,
    fog: 0x8cb0d4,
    fogDensity: 0.00055,
    keyColor: 0xfff3dc,
    keyInt: 1.72,
    hemiSky: 0x82b2e0,
    hemiGround: 0x455436,
    hemiInt: 0.82,
  },
  // Natural balanced daylight over Kathmandu Valley & Himalayas (zero overexposure)
  'ktm-airport': {
    zenithColor: 0x2663b8,
    horizonColor: 0x8bb6df,
    groundColor: 0x3b4d2e,
    sunColor: 0xfff0d4,
    sunDir: [-0.48, 0.42, -0.77],
    sunSize: 0.9958,
    starIntensity: 0.0,
    fog: 0x8cb0d4,
    fogDensity: 0.00055,
    keyColor: 0xfff3dc,
    keyInt: 1.72,
    hemiSky: 0x82b2e0,
    hemiGround: 0x455436,
    hemiInt: 0.82,
  },
  // Balanced golden-hour sunset over Himalayan peaks & clouds
  'flight-1': {
    zenithColor: 0x245299,
    horizonColor: 0xc98a5c,
    groundColor: 0x3b2e26,
    sunColor: 0xffd89e,
    sunDir: [0.42, 0.28, -0.86],
    sunSize: 0.995,
    starIntensity: 0.02,
    fog: 0x9e7c66,
    fogDensity: 0.0006,
    keyColor: 0xffcf94,
    keyInt: 1.82,
    hemiSky: 0x8c9ac4,
    hemiGround: 0x523c2e,
    hemiInt: 0.8,
  },
  // Clear realistic twilight & controlled night lighting at Dubai International
  dubai: {
    zenithColor: 0x0b1f42,
    horizonColor: 0x2d5488,
    groundColor: 0x1e1a15,
    sunColor: 0xeac98e,
    sunDir: [0.24, 0.16, -0.96],
    sunSize: 0.9968,
    starIntensity: 0.65,
    fog: 0x223b60,
    fogDensity: 0.0008,
    keyColor: 0xffdba4,
    keyInt: 1.55,
    hemiSky: 0x6c92c8,
    hemiGround: 0x383026,
    hemiInt: 0.78,
  },
  // Clear moonlit polar night crossing with crisp aircraft visibility
  'flight-2': {
    zenithColor: 0x071430,
    horizonColor: 0x1b375e,
    groundColor: 0x0c1424,
    sunColor: 0xd0e2fa,
    sunDir: [-0.3, 0.34, -0.89],
    sunSize: 0.9972,
    starIntensity: 0.95,
    fog: 0x142642,
    fogDensity: 0.0007,
    keyColor: 0xcce0fc,
    keyInt: 1.48,
    hemiSky: 0x5478b5,
    hemiGround: 0x1c2536,
    hemiInt: 0.76,
  },
  // Crisp natural winter daylight at Chicago O'Hare (never washed-out white)
  chicago: {
    zenithColor: 0x2e60a3,
    horizonColor: 0x9cb9d6,
    groundColor: 0x6f8298,
    sunColor: 0xf2f7fc,
    sunDir: [-0.46, 0.38, -0.8],
    sunSize: 0.9962,
    starIntensity: 0.0,
    fog: 0x8eaac7,
    fogDensity: 0.00068,
    keyColor: 0xf0f5fb,
    keyInt: 1.58,
    hemiSky: 0x92b4d6,
    hemiGround: 0x5a6b7e,
    hemiInt: 0.82,
  },
  // Natural golden-blue winter dusk approach into Sioux Falls
  'flight-3': {
    zenithColor: 0x1d3f72,
    horizonColor: 0x7394b8,
    groundColor: 0x425268,
    sunColor: 0xf8dfc0,
    sunDir: [0.34, 0.24, -0.91],
    sunSize: 0.9962,
    starIntensity: 0.18,
    fog: 0x5c7696,
    fogDensity: 0.00078,
    keyColor: 0xf5e0c4,
    keyInt: 1.55,
    hemiSky: 0x7fa2c8,
    hemiGround: 0x3e4d62,
    hemiInt: 0.78,
  },
  // Realistic moonlit winter night drive from Sioux Falls Airport to Vermillion
  'road-trip': {
    zenithColor: 0x0b1c3a,
    horizonColor: 0x2c4b75,
    groundColor: 0x1a2638,
    sunColor: 0xd8e4f5,
    sunDir: [0.18, 0.32, -0.93],
    sunSize: 0.9968,
    starIntensity: 0.85,
    fog: 0x1f3352,
    fogDensity: 0.0042,
    keyColor: 0xc8daf0,
    keyInt: 1.48,
    hemiSky: 0x6282b2,
    hemiGround: 0x2c3648,
    hemiInt: 0.84,
  },
  // Realistic moonlit winter night drive to Vermillion (Google Street View layer)
  drive: {
    zenithColor: 0x08152e,
    horizonColor: 0x213b61,
    groundColor: 0x162030,
    sunColor: 0xd8e4f5,
    sunDir: [0.18, 0.32, -0.93],
    sunSize: 0.9968,
    starIntensity: 0.88,
    fog: 0x1a2c48,
    fogDensity: 0.0046,
    keyColor: 0xc2d4ed,
    keyInt: 1.28,
    hemiSky: 0x5876a4,
    hemiGround: 0x283242,
    hemiInt: 0.74,
  },
  // Warm realistic porch lighting under clear winter night sky
  door: {
    zenithColor: 0x081429,
    horizonColor: 0x1d3050,
    groundColor: 0x141c28,
    sunColor: 0xf0d6a4,
    sunDir: [-0.25, 0.28, -0.92],
    sunSize: 0.997,
    starIntensity: 0.82,
    fog: 0x162238,
    fogDensity: 0.009,
    keyColor: 0xf2d294,
    keyInt: 1.45,
    hemiSky: 0x58749e,
    hemiGround: 0x2c2622,
    hemiInt: 0.78,
  },
  // Clear night celebration sky with crisp fireworks & controlled glow
  celebration: {
    zenithColor: 0x060f22,
    horizonColor: 0x1f3258,
    groundColor: 0x141d2e,
    sunColor: 0xf2d9a4,
    sunDir: [0.0, 0.26, -0.96],
    sunSize: 0.997,
    starIntensity: 0.95,
    fog: 0x142038,
    fogDensity: 0.0042,
    keyColor: 0xf2d394,
    keyInt: 1.42,
    hemiSky: 0x5874a4,
    hemiGround: 0x2e2822,
    hemiInt: 0.82,
  },
};

export interface FlightEngineCallbacks {
  onTelemetry?: (t: FlightTelemetry) => void;
  onDriveTelemetry?: (t: RoadTripTelemetry) => void;
  onFireworkBurst?: () => void;
  onDoorOpened?: () => void;
}

export class FlightWorldEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private gradePass: ShaderPass | null = null;
  private scene: THREE.Scene;
  private skyDome: SkyDomeRig;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private textures: TextureBundle3D;
  private worlds: WorldBundle;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private isSoftwareGl: boolean;
  private callbacks: FlightEngineCallbacks;

  private chapter: ChapterId = 'ktm-airport';
  private cameraMode: CameraMode = 'auto';
  private driveCameraMode: DriveCameraMode = 'backseat';
  private driveProgress = 0;
  private driveSpeaker: RoadTripSpeakerRole | null = null;
  private driveMusicOn = true;
  private lastDriveTelemetryTime = 0;
  private userDragging = false;
  private userIdleTimer = 0;
  private flightProgress = 0;
  private isPaused = false;
  private totalTime = 0;
  private chapterTime = 0;
  private lastTime = performance.now();
  private lastTelemetryTime = 0;
  private frameId = 0;
  private disposed = false;
  private doorState: 'closed' | 'knocked' | 'opening' | 'open' = 'closed';
  private touchdownEmitted = false;
  private speedBlurAmt = 0;

  private fireworks: FireworkBurst[] = [];
  private fireworkTimer = 0.5;
  private smokePuffs: SmokePuff[] = [];

  private readonly _fog = new THREE.Color();
  private readonly _zenith = new THREE.Color();
  private readonly _horizon = new THREE.Color();
  private readonly _ground = new THREE.Color();
  private readonly _sunCol = new THREE.Color();
  private readonly _sunDir = new THREE.Vector3();
  private readonly _desiredCam = new THREE.Vector3();
  private readonly _desiredTarget = new THREE.Vector3();
  private readonly _planePos = new THREE.Vector3();

  constructor(container: HTMLElement, callbacks: FlightEngineCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const w = Math.max(container.clientWidth, 1);
    const h = Math.max(container.clientHeight, 1);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(MOOD['ktm-airport'].fog, MOOD['ktm-airport'].fogDensity);

    // Physical Rayleigh/Mie sky dome
    this.skyDome = buildSkyDome();
    this.scene.add(this.skyDome.mesh);

    // Controlled PBR environment map (prevents harsh glare & blown-out white aircraft!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.3, 1400);
    this.camera.position.set(42, 20, 52);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 260;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.target.set(0, 4, -4);
    this.controls.addEventListener('start', () => {
      this.userDragging = true;
      this.userIdleTimer = 8;
    });
    this.controls.addEventListener('end', () => {
      this.userDragging = false;
    });

    // Cinema 3-point lighting with 2048px soft shadows on hardware GPUs
    this.keyLight = new THREE.DirectionalLight(0xffc482, 2.5);
    this.keyLight.position.set(-55, 42, 48);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    const d = 105;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 280;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.hemiLight = new THREE.HemisphereLight(0x82b2e0, 0x455436, 0.82);
    this.scene.add(this.hemiLight);

    this.rimLight = new THREE.DirectionalLight(0xc2d8f0, 0.42);
    this.rimLight.position.set(65, 30, -65);
    this.scene.add(this.rimLight);

    this.textures = createTextures3D(this.renderer);
    this.worlds = buildAllWorlds(this.textures);
    Object.values(this.worlds).forEach((wObj) => {
      this.scene.add(wObj.group);
    });

    // Subtle cinema post-processing (high threshold so white planes, snow & clouds NEVER glow or blur!)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.035, 0.14, 1.55);
      this.composer.addPass(bloom);
      this.gradePass = new ShaderPass(CinematicGradeShader);
      this.composer.addPass(this.gradePass);
      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }

    this.setChapter('ktm-airport');
    window.addEventListener('resize', this.handleResize);
    this.tick();
  }

  public setChapter(chapter: ChapterId): void {
    this.chapter = chapter;
    this.chapterTime = 0;
    this.flightProgress = 0;
    this.touchdownEmitted = false;
    this.userIdleTimer = 0;
    this.clearSmoke();

    this.worlds.ktm.group.visible =
      chapter === 'ktm-street' || chapter === 'ktm-airport' || chapter === 'flight-1';
    this.worlds.dubai.group.visible = chapter === 'dubai' || chapter === 'flight-2';
    this.worlds.chicago.group.visible = chapter === 'chicago';
    this.worlds.siouxFalls.group.visible = chapter === 'flight-3';
    this.worlds.drive.group.visible = chapter === 'road-trip';
    this.worlds.door.group.visible = chapter === 'door';
    this.worlds.celebration.group.visible = chapter === 'celebration';

    if (this.worlds.dubai.aurora) {
      this.worlds.dubai.aurora.visible = chapter === 'flight-2';
    }

    const mood = MOOD[chapter];
    this.keyLight.color.setHex(mood.keyColor);
    this.keyLight.intensity = mood.keyInt;
    this.hemiLight.color.setHex(mood.hemiSky);
    this.hemiLight.groundColor.setHex(mood.hemiGround);
    this.hemiLight.intensity = mood.hemiInt;

    if (chapter === 'door') {
      this.resetDoor();
      this.camera.position.set(0.8, 2.5, 8.2);
      this.controls.target.set(0, 2.4, 0);
    } else if (chapter === 'celebration') {
      this.clearFireworks();
      this.fireworkTimer = 0.25;
      this.spawnFirework();
      this.spawnFirework();
      this.camera.position.set(6, 6.2, 24);
      this.controls.target.set(0, 7.8, -14);
    } else if (chapter === 'road-trip') {
      this.clearFireworks();
      this.driveProgress = 0;
      this.userIdleTimer = 0;
      const cx = this.worlds.drive.car.position.x;
      // Start smoothly in the back-seat perspective showing driver, passengers, nav screen & road ahead
      this.camera.position.set(cx + 0.02, 1.36, 1.48);
      this.controls.target.set(cx - 0.02, 1.06, -1.2);
      this.driveCameraMode = 'backseat';
    } else if (chapter === 'drive') {
      this.clearFireworks();
      this.camera.position.set(4.6, 3.8, -10.2);
      this.controls.target.set(1.2, 1.4, 18);
    } else {
      this.clearFireworks();
      const aw = this.getActiveAirport();
      if (aw) {
        this.resetHeroPlane(aw);
        this.camera.position.set(42, 20, 52);
        this.controls.target.set(0, 4, -4);
      }
    }
    this.controls.update();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.userIdleTimer = 0;
  }

  public setDriveCameraMode(mode: DriveCameraMode): void {
    this.driveCameraMode = mode;
    this.userIdleTimer = 0;
  }

  public setDriveSpeaker(role: RoadTripSpeakerRole | null): void {
    this.driveSpeaker = role;
  }

  public setDriveMusicOn(on: boolean): void {
    this.driveMusicOn = on;
  }

  public restartRoadTrip(): void {
    this.driveProgress = 0;
    this.userIdleTimer = 0;
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  public restartFlight(): void {
    this.flightProgress = 0;
    this.touchdownEmitted = false;
    this.userIdleTimer = 0;
    this.clearSmoke();
  }

  public jumpToFlightPhase(phase: 'takeoff' | 'cruise' | 'landing'): void {
    this.flightProgress = phase === 'takeoff' ? 0.28 : phase === 'cruise' ? 0.56 : 0.72;
    this.touchdownEmitted = false;
    this.userIdleTimer = 0;
    this.clearSmoke();
  }

  public triggerKnock(): void {
    this.doorState = 'knocked';
    const knocker = this.worlds.door.knocker;
    const tl = gsap.timeline();
    [0, 0.24, 0.52].forEach((offset) => {
      tl.to(knocker.rotation, { x: -0.65, duration: 0.08, ease: 'power2.out' }, offset);
      tl.to(knocker.rotation, { x: 0, duration: 0.09, ease: 'bounce.out' }, offset + 0.08);
    });
  }

  public openDoorAndReveal(): void {
    if (this.doorState === 'opening' || this.doorState === 'open') return;
    this.doorState = 'opening';
    const raysMat = this.worlds.door.goldenRays.material as THREE.MeshBasicMaterial;
    gsap.timeline({
      onComplete: () => {
        this.doorState = 'open';
        this.callbacks.onDoorOpened?.();
      },
    })
      .to(this.worlds.door.doorPivot.rotation, { y: -Math.PI * 0.58, duration: 2.0, ease: 'power3.inOut' })
      .to(this.worlds.door.portalLight, { intensity: 9.0, duration: 1.8 }, 0.15)
      .to(raysMat, { opacity: 0.45, duration: 1.8 }, 0.2);
  }

  public resetDoor(): void {
    this.doorState = 'closed';
    gsap.killTweensOf(this.worlds.door.doorPivot.rotation);
    gsap.killTweensOf(this.worlds.door.portalLight);
    this.worlds.door.doorPivot.rotation.y = 0;
    this.worlds.door.knocker.rotation.x = 0;
    this.worlds.door.portalLight.intensity = 0.5;
    (this.worlds.door.goldenRays.material as THREE.MeshBasicMaterial).opacity = 0;
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    gsap.killTweensOf(this.worlds.door.knocker.rotation);
    gsap.killTweensOf(this.worlds.door.doorPivot.rotation);
    gsap.killTweensOf(this.worlds.door.portalLight);
    gsap.killTweensOf(this.worlds.door.goldenRays.material);
    this.controls.dispose();
    this.clearFireworks();
    this.clearSmoke();
    this.composer?.dispose();
    this.textures.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private getActiveAirport(): AirportWorld | null {
    switch (this.chapter) {
      case 'ktm-airport':
      case 'flight-1':
        return this.worlds.ktm;
      case 'dubai':
      case 'flight-2':
        return this.worlds.dubai;
      case 'chicago':
        return this.worlds.chicago;
      case 'flight-3':
        return this.worlds.siouxFalls;
      default:
        return null;
    }
  }

  private isFlightChapter(): boolean {
    return this.chapter === 'flight-1' || this.chapter === 'flight-2' || this.chapter === 'flight-3';
  }

  private resetHeroPlane(aw: AirportWorld): void {
    const p = aw.heroPlane;
    p.group.position.set(0, 0, -5);
    p.group.rotation.set(0, 0, 0);
    p.noseGear.rotation.set(0, 0, 0);
    p.mainGearLeft.rotation.set(0, 0, 0);
    p.mainGearRight.rotation.set(0, 0, 0);
    p.noseGear.visible = true;
    p.mainGearLeft.visible = true;
    p.mainGearRight.visible = true;
    (p.contrailLeft.material as THREE.MeshBasicMaterial).opacity = 0;
    (p.contrailRight.material as THREE.MeshBasicMaterial).opacity = 0;
    (p.reverserGlowLeft.material as THREE.MeshBasicMaterial).opacity = 0;
    (p.reverserGlowRight.material as THREE.MeshBasicMaterial).opacity = 0;
  }

  private handleResize = (): void => {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    if (!this.isPaused) {
      this.totalTime += dt;
      this.chapterTime += dt;
    }
    if (this.userIdleTimer > 0 && !this.userDragging) {
      this.userIdleTimer = Math.max(0, this.userIdleTimer - dt);
    }

    // Smooth sky dome & fog atmospheric transitions
    const mood = MOOD[this.chapter];
    const lerpAmt = 1 - Math.exp(-3 * dt);
    this._zenith.setHex(mood.zenithColor);
    this._horizon.setHex(mood.horizonColor);
    this._ground.setHex(mood.groundColor);
    this._sunCol.setHex(mood.sunColor);
    this._sunDir.set(mood.sunDir[0], mood.sunDir[1], mood.sunDir[2]).normalize();
    this._fog.setHex(mood.fog);

    this.skyDome.uniforms.uZenith.value.lerp(this._zenith, lerpAmt);
    this.skyDome.uniforms.uHorizon.value.lerp(this._horizon, lerpAmt);
    this.skyDome.uniforms.uGround.value.lerp(this._ground, lerpAmt);
    this.skyDome.uniforms.uSunColor.value.lerp(this._sunCol, lerpAmt);
    this.skyDome.uniforms.uSunDir.value.lerp(this._sunDir, lerpAmt).normalize();
    this.skyDome.uniforms.uSunSize.value = THREE.MathUtils.damp(this.skyDome.uniforms.uSunSize.value, mood.sunSize, 2.5, dt);
    this.skyDome.uniforms.uStarIntensity.value = THREE.MathUtils.damp(this.skyDome.uniforms.uStarIntensity.value, mood.starIntensity, 2.5, dt);
    this.skyDome.uniforms.uTime.value = this.totalTime;
    this.skyDome.mesh.position.copy(this.camera.position);

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(this._fog, lerpAmt);
      this.scene.fog.density = THREE.MathUtils.damp(this.scene.fog.density, mood.fogDensity, 2.5, dt);
    }

    const aw = this.getActiveAirport();
    if (aw) {
      this.updateAirportOperations(aw, dt);
      if (this.isFlightChapter()) {
        this.updateFlightTrajectory(aw, dt);
      } else {
        this.spinEngines(aw, dt, 10);
        this.updateAirportCamera(aw, dt);
      }
      this.updateSmoke(dt);
    } else if (this.chapter === 'road-trip' || this.chapter === 'drive') {
      this.updateDrive(dt);
    } else if (this.chapter === 'door') {
      this.updateSnow(this.worlds.door.snow, dt, 1.5, 15);
    } else if (this.chapter === 'celebration') {
      this.updateCelebration(dt);
    }

    this.speedBlurAmt = 0; // Keep aircraft & details razor-sharp at every speed
    if (this.gradePass) {
      this.gradePass.uniforms.uTime.value = this.totalTime;
      this.gradePass.uniforms.uSpeedBlur.value = 0;
    }

    this.controls.update();
    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = window.requestAnimationFrame(this.tick);
  };

  private updateAirportOperations(aw: AirportWorld, dt: number): void {
    const t = this.totalTime;
    aw.radarArm.rotation.y += dt * 1.4;

    // Animated fluttering windsock rippling in the breeze
    aw.windsock.rotation.y = Math.sin(t * 2.4) * 0.14;
    aw.windsock.rotation.z = -Math.PI / 2 + Math.sin(t * 4.8) * 0.06;

    // Moving perimeter access road traffic behind the terminal (360° living world)
    aw.roadCars.forEach((c) => {
      let x = c.obj.position.x + c.speed * dt;
      if (x > c.x1) x = c.x0;
      if (x < c.x0) x = c.x1;
      c.obj.position.set(x, 0, c.z);
    });

    // Gentle volumetric cloud drift across sky
    aw.clouds.position.x = Math.sin(t * 0.018) * 28;

    // Animated Fresnel water ripples
    if (aw.water) {
      aw.water.uniforms.uTime.value = t;
    }

    // Skyscraper aviation red warning beacons
    if (aw.warningLights) {
      const on = Math.sin(t * 2.8) > 0.25;
      aw.warningLights.forEach((wl) => {
        wl.visible = on;
      });
    }

    // Moving airport shuttle buses
    aw.buses.forEach((b) => {
      const span = b.x1 - b.x0;
      const pos = (t * b.speed + b.phase * span) % (span * 2);
      const x = pos < span ? b.x0 + pos : b.x1 - (pos - span);
      b.obj.position.set(x, 0, b.z);
      b.obj.rotation.y = pos < span ? Math.PI / 2 : -Math.PI / 2;
      const beacon = b.obj.getObjectByName('beacon');
      if (beacon) beacon.visible = Math.sin(t * 7 + b.phase * 10) > 0.25;
    });

    // Moving baggage tugs towing luggage carts
    aw.baggageTrains.forEach((tr) => {
      const span = tr.x1 - tr.x0;
      const pos = (t * tr.speed + tr.phase * span) % (span * 2);
      const x = pos < span ? tr.x0 + pos : tr.x1 - (pos - span);
      tr.obj.position.set(x, 0, tr.z);
      tr.obj.rotation.y = pos < span ? Math.PI / 2 : -Math.PI / 2;
      const beacon = tr.obj.getObjectByName('beacon');
      if (beacon) beacon.visible = Math.sin(t * 8.5 + tr.phase * 9) > 0.2;
    });

    // Naturally walking passengers with arm/leg stride & subtle vertical gait bob
    aw.walkers.forEach((w) => {
      const dir = Math.sign(w.speed);
      let x = w.obj.position.x + w.speed * dt;
      if (x > w.x1) x = w.x0;
      if (x < w.x0) x = w.x1;
      const phase = t * 4.4 + w.phase;
      const bob = Math.abs(Math.sin(phase)) * 0.045;
      w.obj.position.set(x, bob, w.z);
      w.obj.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      w.obj.rotation.z = Math.sin(phase) * 0.025;
      const lL = w.obj.getObjectByName('legL');
      const lR = w.obj.getObjectByName('legR');
      const aL = w.obj.getObjectByName('armL');
      const aR = w.obj.getObjectByName('armR');
      if (lL && lR) {
        lL.rotation.x = Math.sin(phase) * 0.44;
        lR.rotation.x = -Math.sin(phase) * 0.44;
      }
      if (aL && aR) {
        aL.rotation.x = -Math.sin(phase) * 0.3;
        aR.rotation.x = Math.sin(phase) * 0.3;
      }
    });

    // Hi-vis ground staff waving glowing marshaling wands
    aw.staff.forEach((s, i) => {
      const aL = s.getObjectByName('armL');
      const aR = s.getObjectByName('armR');
      const wave = Math.sin(t * 4.5 + i) * 0.56 - 2.35;
      if (aL && aR) {
        aL.rotation.x = wave;
        aR.rotation.x = wave + 0.18;
        aL.rotation.z = Math.sin(t * 4.5 + i) * 0.25;
        aR.rotation.z = -Math.sin(t * 4.5 + i) * 0.25;
      }
    });

    if (aw.skytrain) {
      aw.skytrain.position.x = -85 + ((t * 15) % 170);
    }
    if (aw.trafficStreaks) {
      aw.trafficStreaks.forEach((m, idx) => {
        const d = idx % 2 === 0 ? 1 : -1;
        m.position.x += d * dt * 30;
        if (m.position.x > 140) m.position.x = -140;
        if (m.position.x < -140) m.position.x = 140;
      });
    }
    if (aw.snow) {
      this.updateSnow(aw.snow, dt, 3.2, 48);
    }
    if (aw.aurora && aw.aurora.visible) {
      (aw.aurora.material as THREE.ShaderMaterial).uniforms.time.value = t;
    }
  }

  private spinEngines(aw: AirportWorld, dt: number, speed: number): void {
    const p = aw.heroPlane;
    p.fanLeft.rotation.z += dt * speed;
    p.fanRight.rotation.z += dt * speed;
    // Calm, realistic aviation anti-collision beacon pulse (no harsh torch flashing)
    p.beaconTop.visible = Math.sin(this.totalTime * 2.2) > 0.72;
    p.strobeTail.visible = Math.sin(this.totalTime * 2.8 + 1.2) > 0.88;
  }

  /**
   * Full realistic ~52-second commercial flight sequence:
   * Pushback → Taxi Alpha → Lineup → Takeoff Roll → V1 Rotate → Liftoff & Gear Retract
   * → Climb & Cruise Above Clouds → Approach & Descent → Flare & Touchdown (smoke!) → Braking Rollout
   */
  private updateFlightTrajectory(aw: AirportWorld, dt: number): number {
    if (!this.isPaused) {
      const prev = this.flightProgress;
      this.flightProgress = (this.flightProgress + dt * 0.019) % 1;
      if (this.flightProgress < prev) this.touchdownEmitted = false;
    }

    const u = this.flightProgress;
    const rig = aw.heroPlane;

    let x = 0;
    let y = 0;
    let z = -5;
    let yaw = 0;
    let pitch = 0;
    let roll = 0;
    let gearRetract = 0;
    let speedKt = 0;
    let fanSpeed = 12;
    let contrailOp = 0;
    let reverserOp = 0;
    let speedBlur = 0;
    let phase = 'Pushback & Engine Start';

    if (u < 0.09) {
      // 1. Pushback straight out from Stand 2
      const k = u / 0.09;
      x = 0;
      z = THREE.MathUtils.lerp(-5, 24, k);
      yaw = 0;
      speedKt = Math.round(k * 12);
      fanSpeed = 14 + k * 8;
      phase = 'Stand Departure · Engine Spool';
    } else if (u < 0.18) {
      // 2. Taxi on Taxiway Alpha
      const k = (u - 0.09) / 0.09;
      const turn = THREE.MathUtils.smoothstep(k, 0, 0.25);
      x = THREE.MathUtils.lerp(0, -36, THREE.MathUtils.smoothstep(k, 0.1, 1));
      z = 24;
      yaw = THREE.MathUtils.lerp(0, -Math.PI / 2, turn);
      speedKt = 16;
      fanSpeed = 20;
      phase = 'Taxiing on Taxiway Alpha';
    } else if (u < 0.27) {
      // 3. Turn onto Active Runway
      const k = (u - 0.18) / 0.09;
      const kMove = THREE.MathUtils.smoothstep(k, 0, 0.72);
      x = -36 + THREE.MathUtils.smoothstep(k, 0.55, 1) * 8;
      z = THREE.MathUtils.lerp(24, 58, kMove);
      yaw = k < 0.5 ? THREE.MathUtils.lerp(-Math.PI / 2, 0, k / 0.5) : THREE.MathUtils.lerp(0, Math.PI / 2, (k - 0.5) / 0.5);
      speedKt = 14;
      fanSpeed = 22;
      phase = 'Lining Up on Active Runway';
    } else if (u < 0.4) {
      // 4. High-Thrust Runway Takeoff Roll & V1 Rotate
      const k = (u - 0.27) / 0.13;
      const accel = k * k;
      x = THREE.MathUtils.lerp(-28, 175, accel);
      z = 58;
      y = 0;
      yaw = Math.PI / 2;
      pitch = k > 0.78 ? THREE.MathUtils.lerp(0, -0.15, (k - 0.78) / 0.22) : 0;
      speedKt = Math.round(14 + accel * 158);
      fanSpeed = 26 + accel * 36;
      speedBlur = accel * 0.55;
      phase = k < 0.72 ? 'Runway Takeoff Roll' : 'V1 · Rotate';
    } else if (u < 0.51) {
      // 5. Liftoff & Landing Gear Retraction
      const k = (u - 0.4) / 0.11;
      x = THREE.MathUtils.lerp(175, 315, k);
      y = THREE.MathUtils.lerp(0, 44, Math.pow(k, 1.15));
      z = 58;
      yaw = Math.PI / 2;
      pitch = -0.22;
      gearRetract = THREE.MathUtils.smoothstep(k, 0.18, 0.82);
      speedKt = Math.round(172 + k * 70);
      fanSpeed = 60;
      contrailOp = THREE.MathUtils.smoothstep(k, 0.5, 1) * 0.3;
      speedBlur = 0.4;
      phase = gearRetract > 0.1 && gearRetract < 0.95 ? 'Liftoff · Gear Retracting' : 'Initial Climb';
    } else if (u < 0.7) {
      // 6. Sweeping Banked Cruise High Above Clouds & Mountains
      const k = (u - 0.51) / 0.19;
      const angle = k * Math.PI;
      x = 315 + Math.sin(angle) * 145;
      z = 58 - (1 - Math.cos(angle)) * 90;
      y = 44 + Math.sin(k * Math.PI) * 52;
      yaw = Math.PI / 2 + angle;
      pitch = -Math.cos(k * Math.PI) * 0.08;
      roll = -0.24 * Math.sin(k * Math.PI);
      gearRetract = 1;
      speedKt = Math.round(242 + Math.sin(k * Math.PI) * 185);
      fanSpeed = 58;
      contrailOp = 0.38;
      speedBlur = 0.28;
      phase = 'Cruising Above Clouds';
    } else if (u < 0.87) {
      // 7. Final Approach & Glide Slope Descent onto Runway (heading West -> -X -> touching down!)
      const k = (u - 0.7) / 0.17;
      x = THREE.MathUtils.lerp(315, 32, k);
      z = 58;
      y = Math.max(0, THREE.MathUtils.lerp(42, 0, Math.pow(k, 0.92)));
      yaw = -Math.PI / 2;
      pitch = k > 0.82 ? -0.14 : 0.055; // realistic nose-up flare just before touchdown!
      gearRetract = 1 - THREE.MathUtils.smoothstep(k, 0.12, 0.48);
      speedKt = Math.round(215 - k * 78);
      fanSpeed = 40;
      contrailOp = (1 - k) * 0.16;
      phase = k < 0.82 ? 'Final Approach · Gear Down' : 'Landing Flare';
    } else {
      // 8. Touchdown, Tire Smoke Puffs, Thrust Reversers & Braking Rollout
      const k = (u - 0.87) / 0.13;
      const decel = 1 - Math.pow(1 - k, 2);
      x = THREE.MathUtils.lerp(32, -155, decel);
      z = 58;
      y = 0;
      yaw = -Math.PI / 2;
      pitch = k < 0.18 ? THREE.MathUtils.lerp(-0.14, 0, k / 0.18) : 0;
      gearRetract = 0;
      speedKt = Math.round(THREE.MathUtils.lerp(136, 12, decel));
      fanSpeed = THREE.MathUtils.lerp(54, 16, decel);
      reverserOp = k < 0.65 ? 0.16 * (1 - k) : 0;
      speedBlur = (1 - decel) * 0.36;
      phase = k < 0.65 ? 'Touchdown · Thrust Reversers Active' : 'Rollout & Braking';

      if (!this.touchdownEmitted) {
        this.touchdownEmitted = true;
        this.emitTouchdownSmoke(x, z);
      }
    }

    rig.group.position.set(x, y, z);
    rig.group.rotation.order = 'YXZ';
    rig.group.rotation.set(pitch, yaw, roll);

    // Articulated landing gear retraction / extension
    const retractAngle = gearRetract * (Math.PI * 0.5);
    rig.noseGear.rotation.x = -retractAngle;
    rig.mainGearLeft.rotation.z = retractAngle;
    rig.mainGearRight.rotation.z = -retractAngle;
    const hideGear = gearRetract > 0.92;
    rig.noseGear.visible = !hideGear;
    rig.mainGearLeft.visible = !hideGear;
    rig.mainGearRight.visible = !hideGear;

    // Wheel spin on ground
    if (y < 0.35 && speedKt > 2) {
      const spin = dt * speedKt * 0.12;
      rig.wheelMeshes.forEach((wm) => {
        wm.rotation.x += spin;
      });
    }

    // Subtle realistic turbofan heat shimmer (no orange torch flame)
    const exOp = THREE.MathUtils.clamp(0.02 + (speedKt / 260) * 0.05, 0.015, 0.07);
    (rig.exhaustLeft.material as THREE.MeshBasicMaterial).opacity = exOp;
    (rig.exhaustRight.material as THREE.MeshBasicMaterial).opacity = exOp;
    (rig.reverserGlowLeft.material as THREE.MeshBasicMaterial).opacity = reverserOp;
    (rig.reverserGlowRight.material as THREE.MeshBasicMaterial).opacity = reverserOp;
    (rig.contrailLeft.material as THREE.MeshBasicMaterial).opacity = contrailOp;
    (rig.contrailRight.material as THREE.MeshBasicMaterial).opacity = contrailOp;
    this.spinEngines(aw, dt, fanSpeed);

    // Interactive camera follow (yields automatically to manual OrbitControls drag)
    this._planePos.copy(rig.group.position);
    const activeMode: CameraMode =
      this.cameraMode === 'auto'
        ? u < 0.18
          ? 'tower'
          : u < 0.44 || u >= 0.84
            ? 'runway'
            : 'chase'
        : this.cameraMode;

    if (this.userIdleTimer <= 0 && !this.userDragging) {
      const fwdX = Math.sin(yaw);
      const fwdZ = Math.cos(yaw);
      const sideX = Math.cos(yaw);
      const sideZ = -Math.sin(yaw);

      if (activeMode === 'chase') {
        this._desiredCam.set(
          this._planePos.x - fwdX * 26 + sideX * 10,
          this._planePos.y + 8.5,
          this._planePos.z - fwdZ * 26 + sideZ * 10,
        );
        this._desiredTarget.set(this._planePos.x + fwdX * 8, this._planePos.y + 2.5, this._planePos.z + fwdZ * 8);
      } else if (activeMode === 'runway') {
        this._desiredCam.set(THREE.MathUtils.clamp(this._planePos.x + 28, -110, 125), 5.5, 96);
        this._desiredTarget.copy(this._planePos).add(new THREE.Vector3(0, 2.5, 0));
      } else if (activeMode === 'wing') {
        this._desiredCam.set(
          this._planePos.x - fwdX * 3 + sideX * 13.5,
          this._planePos.y + 4.2,
          this._planePos.z - fwdZ * 3 + sideZ * 13.5,
        );
        this._desiredTarget.set(this._planePos.x + fwdX * 10, this._planePos.y + 1.8, this._planePos.z + fwdZ * 10);
      } else {
        this._desiredCam.set(this._planePos.x * 0.45 + 32, Math.max(24, this._planePos.y * 0.6 + 22), 78);
        this._desiredTarget.copy(this._planePos);
      }

      const lambda = 1 - Math.exp(-3.2 * dt);
      this.camera.position.lerp(this._desiredCam, lambda);
      this.controls.target.lerp(this._desiredTarget, lambda);
    }

    // Throttled telemetry emission (~6 Hz)
    if (performance.now() - this.lastTelemetryTime > 160) {
      this.lastTelemetryTime = performance.now();
      const altFt = Math.round(y * 195);
      const headingDeg = ((Math.round((yaw * 180) / Math.PI) % 360) + 360) % 360;
      this.callbacks.onTelemetry?.({
        phase,
        speedKt,
        altitudeFt: altFt,
        headingDeg,
        gearDown: !hideGear,
        progress: u,
      });
    }
    return speedBlur;
  }

  private emitTouchdownSmoke(x: number, z: number): void {
    const aw = this.getActiveAirport();
    if (!aw) return;
    [-2.0, 2.0].forEach((side) => {
      for (let i = 0; i < 6; i++) {
        const mat = new THREE.SpriteMaterial({
          map: this.textures.smokePuff,
          color: 0xeef2f8,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        });
        const sp = new THREE.Sprite(mat);
        sp.position.set(x + (Math.random() - 0.5) * 3, 0.55, z + side + (Math.random() - 0.5) * 0.6);
        sp.scale.set(2.2, 1.4, 1);
        aw.group.add(sp);
        this.smokePuffs.push({
          sprite: sp,
          vel: new THREE.Vector3(2.8 + Math.random() * 2.5, 1.2 + Math.random() * 1.4, side * 0.7),
          life: 0,
          maxLife: 1.8 + Math.random() * 0.7,
        });
      }
    });
  }

  private updateSmoke(dt: number): void {
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.life += dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      const k = p.life / p.maxLife;
      const sc = 2.2 + k * 5.8;
      p.sprite.scale.set(sc, sc * 0.65, 1);
      (p.sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, 0.72 * (1 - k));
      if (p.life >= p.maxLife) {
        p.sprite.parent?.remove(p.sprite);
        p.sprite.material.dispose();
        this.smokePuffs.splice(i, 1);
      }
    }
  }

  private clearSmoke(): void {
    this.smokePuffs.forEach((p) => {
      p.sprite.parent?.remove(p.sprite);
      p.sprite.material.dispose();
    });
    this.smokePuffs = [];
  }

  private updateAirportCamera(aw: AirportWorld, dt: number): void {
    if (this.userIdleTimer > 0 || this.userDragging) return;
    if (this.cameraMode === 'tower') return;

    const ct = this.chapterTime;
    const planePos = aw.heroPlane.group.position;
    if (this.cameraMode === 'chase') {
      this._desiredCam.set(16, 8, 22);
      this._desiredTarget.copy(planePos).add(new THREE.Vector3(0, 2.2, 0));
    } else if (this.cameraMode === 'runway') {
      this._desiredCam.set(-34, 6, 74);
      this._desiredTarget.set(22, 4, 52);
    } else if (this.cameraMode === 'wing') {
      this._desiredCam.set(14, 5, -2);
      this._desiredTarget.copy(planePos).add(new THREE.Vector3(0, 2.6, 0));
    } else {
      const ang = Math.sin(ct * 0.14) * 0.56;
      this._desiredCam.set(Math.sin(ang) * 64 + 12, 18 + Math.sin(ct * 0.2) * 3, Math.cos(ang) * 52 + 12);
      this._desiredTarget.set(0, 5.5, -16);
    }
    const lambda = 1 - Math.exp(-2.2 * dt);
    this.camera.position.lerp(this._desiredCam, lambda);
    this.controls.target.lerp(this._desiredTarget, lambda);
  }

  private updateDrive(dt: number): void {
    const s = this.worlds.drive;
    this.driveProgress = (this.driveProgress + dt / DRIVE_LOOP_SECONDS) % 1;

    const telemetry = computeRoadTripTelemetry(
      this.driveProgress,
      this.driveCameraMode,
      this.driveSpeaker,
      this.totalTime,
    );

    const speedFactor = telemetry.speedMph / 55;
    s.roadTex.offset.y -= dt * (1.2 + speedFactor * 1.4);
    s.roadRoughTex.offset.y -= dt * (1.2 + speedFactor * 1.4);
    s.sceneryScroll.position.z += dt * (10 + speedFactor * 16);
    if (s.sceneryScroll.position.z > 44) s.sceneryScroll.position.z = 0;

    // Gentle oncoming traffic passing on opposing left lane (-X)
    s.opposingCars.forEach((opp) => {
      opp.obj.position.z += dt * opp.speed;
      if (opp.obj.position.z > 42) {
        opp.obj.position.z = -158;
      }
    });

    // Update detailed SUV interior, live cluster/nav screens, steering, blinkers & 4 human occupants
    s.carRig.update(dt, this.totalTime, telemetry, this.driveMusicOn);
    this.updateSnow(s.snow, dt, 4.2, 24);

    // Smooth cinematic camera transitions across all 5 car perspectives
    if (this.chapter === 'road-trip' && !this.userDragging && this.userIdleTimer <= 0) {
      const cx = s.car.position.x;
      if (this.driveCameraMode === 'exterior') {
        const sway = Math.sin(this.totalTime * 0.25) * 0.45;
        this._desiredCam.set(cx + 3.25 + sway, 2.25, 5.5);
        this._desiredTarget.set(cx - 0.12, 1.05, -0.7);
      } else if (this.driveCameraMode === 'dashboard') {
        this._desiredCam.set(cx + 0.08, 1.19, -0.46);
        this._desiredTarget.set(cx - 0.06, 1.12, 0.72);
      } else if (this.driveCameraMode === 'sidewindow') {
        this._desiredCam.set(cx - 0.18, 1.24, 0.96);
        this._desiredTarget.set(cx + 9.2, 1.04, -4.6);
      } else if (this.driveCameraMode === 'windshield') {
        this._desiredCam.set(cx - 0.34, 1.22, -0.18);
        this._desiredTarget.set(cx - 0.18, 1.02, -16.0);
      } else {
        // 'backseat' — shows driver steering, front passenger, nav screen & road ahead!
        this._desiredCam.set(cx + 0.02, 1.36, 1.48);
        this._desiredTarget.set(cx - 0.02, 1.06, -1.25);
      }
      const lambda = 1 - Math.exp(-3.4 * dt);
      this.camera.position.lerp(this._desiredCam, lambda);
      this.controls.target.lerp(this._desiredTarget, lambda);
    }

    // Emit road trip telemetry ~12 fps for audio, GPS cues & HUD
    if (this.chapter === 'road-trip' && this.totalTime - this.lastDriveTelemetryTime > 0.08) {
      this.lastDriveTelemetryTime = this.totalTime;
      this.callbacks.onDriveTelemetry?.(telemetry);
    }
  }

  private updateCelebration(dt: number): void {
    const s = this.worlds.celebration;
    this.updateSnow(s.snow, dt, 1.85, 34);
    const pos = s.magicParticles.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) + dt * (0.65 + (i % 5) * 0.16);
      if (y > 26) y = 0.5;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;

    s.titleMesh.position.y = 12.2 + Math.sin(this.totalTime * 1.05) * 0.22;
    s.stringLights.forEach((b, i) => {
      const m = b.material as THREE.MeshBasicMaterial;
      const p = 0.72 + Math.sin(this.totalTime * 3 + i * 0.9) * 0.28;
      m.color.setRGB(1.0 * p, 0.85 * p, 0.5 * p);
    });

    this.fireworkTimer -= dt;
    if (this.fireworkTimer <= 0) {
      this.spawnFirework();
      this.fireworkTimer = 0.95 + Math.random() * 0.95;
    }
    this.updateFireworks(dt);
  }

  private updateSnow(points: THREE.Points, dt: number, fallSpeed: number, maxH: number): void {
    const pos = points.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - dt * fallSpeed;
      const x = pos.getX(i) + Math.sin(this.totalTime + i) * dt * 0.35;
      if (y < 0) y = maxH;
      pos.setY(i, y);
      pos.setX(i, x);
    }
    pos.needsUpdate = true;
  }

  private spawnFirework(): void {
    const count = 110;
    const ox = (Math.random() - 0.5) * 32;
    const oy = 11 + Math.random() * 11;
    const oz = -20 - Math.random() * 14;
    const palette = [0xffd87a, 0xffb347, 0xfff0c4, 0xff926b, 0xf2c252];
    const color = palette[Math.floor(Math.random() * palette.length)];

    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = ox;
      positions[i * 3 + 1] = oy;
      positions[i * 3 + 2] = oz;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 3.2 + Math.random() * 6.8;
      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.cos(phi) * speed;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color,
      size: 1.05,
      map: this.textures.glowSprite,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, material);
    this.worlds.celebration.group.add(points);
    this.fireworks.push({ points, velocities, life: 0, maxLife: 2.2 + Math.random() * 0.7, material });
    this.callbacks.onFireworkBurst?.();
  }

  private updateFireworks(dt: number): void {
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      fw.life += dt;
      const pos = fw.points.geometry.attributes.position as THREE.BufferAttribute;
      for (let j = 0; j < pos.count; j++) {
        fw.velocities[j * 3] *= 0.975;
        fw.velocities[j * 3 + 1] = fw.velocities[j * 3 + 1] * 0.975 - dt * 3.1;
        fw.velocities[j * 3 + 2] *= 0.975;
        pos.setXYZ(
          j,
          pos.getX(j) + fw.velocities[j * 3] * dt,
          pos.getY(j) + fw.velocities[j * 3 + 1] * dt,
          pos.getZ(j) + fw.velocities[j * 3 + 2] * dt,
        );
      }
      pos.needsUpdate = true;
      fw.material.opacity = Math.max(0, 1 - fw.life / fw.maxLife);
      if (fw.life >= fw.maxLife) {
        this.worlds.celebration.group.remove(fw.points);
        fw.points.geometry.dispose();
        fw.material.dispose();
        this.fireworks.splice(i, 1);
      }
    }
  }

  private clearFireworks(): void {
    this.fireworks.forEach((fw) => {
      this.worlds.celebration.group.remove(fw.points);
      fw.points.geometry.dispose();
      fw.material.dispose();
    });
    this.fireworks = [];
  }
}
