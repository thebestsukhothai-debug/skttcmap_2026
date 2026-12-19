import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAMPUS_BUILDINGS,
  CAMPUS_OVERVIEW_CAMERA,
  CAMPUS_TRUE_NORTH_OFFSET_DEG,
  CampusBuilding,
} from '../data/campusData';
import { buildAllCampusBuildings, BuiltCampusAssets } from './buildingBuilder';
import {
  createHighwaySignTexture,
  createHighwayTexture,
  createLightPoolTexture,
  createRicePaddyTexture,
} from './textures';
import {
  buildStudentCharacter,
  FishingPose,
  PenaltyActionPose,
  STUDENT_CHARACTER_PRESETS,
  StudentCharacterRig,
  StudentGender,
} from './studentCharacter';
import type { WeatherCondition } from '../services/weatherService';

export type { StudentCharacterPreset, StudentGender } from './studentCharacter';
export { STUDENT_CHARACTER_PRESETS } from './studentCharacter';
export type { WeatherCondition } from '../services/weatherService';

export type FishingStatus = 'idle' | 'waiting' | 'biting' | 'reeling' | 'caught';

export type PenaltyGoalSide = 'north' | 'south';
export type PenaltyStatus = 'idle' | 'ready' | 'windup' | 'flight' | 'goal' | 'saved' | 'missed';

export interface PenaltyState {
  nearGoal: PenaltyGoalSide | null;
  isPlaying: boolean;
  goalSide: PenaltyGoalSide;
  status: PenaltyStatus;
  aimNormalized: number;
  goalsScored: number;
  attempts: number;
  streak: number;
  lastOutcomeMessage: string | null;
}

export interface CaughtFishInfo {
  nameTh: string;
  sizeCm: number;
  rarity: 'common' | 'rare' | 'legendary';
  colorHex: number;
}

export interface FishingState {
  nearLagoon: boolean;
  isSitting: boolean;
  status: FishingStatus;
  caughtCount: number;
  lastCatch: CaughtFishInfo | null;
  missedMessage: string | null;
}

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
  distance: number;
}

export interface CampusSceneCallbacks {
  onSelectBuilding: (id: string | null) => void;
  onHoverBuilding: (id: string | null) => void;
  onUpdateLabels: (labels: ProjectedLabel[]) => void;
  onCompassChange?: (headingDeg: number) => void;
  onContextLost?: (lost: boolean) => void;
  onThunderFlash?: () => void;
  onFishingChange?: (state: FishingState) => void;
  onPenaltyChange?: (state: PenaltyState) => void;
}

interface HighwayCar {
  group: THREE.Group;
  speed: number;
  dir: 1 | -1;
}

interface PondFish {
  group: THREE.Group;
  tailPivot: THREE.Group;
  ripple: THREE.Mesh;
  rippleMat: THREE.MeshBasicMaterial;
  pondCenterX: number;
  pondCenterZ: number;
  halfW: number;
  halfD: number;
  state: 'hidden' | 'swimming';
  timer: number;
  duration: number;
  x: number;
  z: number;
  angle: number;
  turnRate: number;
  speed: number;
  phase: number;
  rippleProgress: number;
}

interface FootballPlayer {
  group: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  team: 'red' | 'blue';
  role: 'gk' | 'outfield';
  x: number;
  z: number;
  vx: number;
  vz: number;
  homeX: number;
  homeZ: number;
  angle: number;
  stridePhase: number;
}

interface WalkCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  isEastGate?: boolean;
}

// Reusable scratch math objects (zero GC in render loop)
const _vec3 = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _walkCamIdealPos = new THREE.Vector3();
const _walkCamIdealLook = new THREE.Vector3();
const _skyColorDay = new THREE.Color('#87ceeb');
const _skyColorSunset = new THREE.Color('#fb923c');
const _skyColorNight = new THREE.Color('#0b132b');
const _skyColorCurrent = new THREE.Color();
const _sunColorDay = new THREE.Color('#fffbeb');
const _sunColorSunset = new THREE.Color('#ff7b54');
const _sunColorNight = new THREE.Color('#93c5fd');
const _sunColorCurrent = new THREE.Color();
const _hemiSkyDay = new THREE.Color('#bae6fd');
const _hemiSkyNight = new THREE.Color('#1e293b');
const _hemiSkyCurrent = new THREE.Color();
const _hemiGroundDay = new THREE.Color('#4d7c0f');
const _hemiGroundNight = new THREE.Color('#0f172a');
const _hemiGroundCurrent = new THREE.Color();
const _weatherDummy = new THREE.Object3D();
const _skyColorOvercast = new THREE.Color('#64748b');
const _skyColorStorm = new THREE.Color('#334155');
const _skyColorStormNight = new THREE.Color('#060c1a');
const _skyColorFlash = new THREE.Color('#dbeafe');
const _cloudColorWhite = new THREE.Color('#ffffff');
const _cloudColorRain = new THREE.Color('#94a3b8');
const _cloudColorStorm = new THREE.Color('#475569');
const _sunColorBright = new THREE.Color('#fff5cc');
const _skyColorHaze = new THREE.Color('#cfc0aa');
const _rodTipVec = new THREE.Vector3();
const _confettiDummy = new THREE.Object3D();
const _confettiColor = new THREE.Color();

const LAGOON_CURB = {
  minX: -15.7,
  maxX: 17.7,
  minZ: -96.2,
  maxZ: -52.8,
  waterMinX: -14.2,
  waterMaxX: 16.2,
  waterMinZ: -94.6,
  waterMaxZ: -54.4,
};

const FISH_SPECIES_POOL: Array<{
  nameTh: string;
  minCm: number;
  maxCm: number;
  rarity: 'common' | 'rare' | 'legendary';
  colorHex: number;
  weight: number;
}> = [
  { nameTh: 'ปลานิลสุโขทัย', minCm: 22, maxCm: 34, rarity: 'common', colorHex: 0x38bdf8, weight: 32 },
  { nameTh: 'ปลาตะเพียนขาว', minCm: 18, maxCm: 28, rarity: 'common', colorHex: 0xe2e8f0, weight: 28 },
  { nameTh: 'ปลาดุกบิ๊กอุย', minCm: 28, maxCm: 42, rarity: 'common', colorHex: 0x475569, weight: 18 },
  { nameTh: 'ปลาคาร์ฟสีทอง', minCm: 34, maxCm: 50, rarity: 'rare', colorHex: 0xfacc15, weight: 12 },
  { nameTh: 'ปลาแรดชมพู', minCm: 38, maxCm: 54, rarity: 'rare', colorHex: 0xfb7185, weight: 7 },
  { nameTh: 'ปลากระโห้ยักษ์เทคนิค', minCm: 62, maxCm: 88, rarity: 'legendary', colorHex: 0xf97316, weight: 3 },
];

export class CampusScene {
  private container: HTMLElement;
  private callbacks: CampusSceneCallbacks;
  private isSoftwareGl = false;
  private hasWebGL = false;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private clock = new THREE.Clock();

  private sunLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private nightPointLights: THREE.PointLight[] = [];
  private lampBulbMat!: THREE.MeshStandardMaterial;
  private lightPoolMat!: THREE.MeshBasicMaterial;
  private roadRects: Array<{ x: number; z: number; w: number; d: number }> = [];
  private starsPoints!: THREE.Points;
  private starMat!: THREE.PointsMaterial;
  private moonMesh!: THREE.Mesh;
  private sunDiscMesh!: THREE.Mesh;
  private sunDiscMat!: THREE.MeshBasicMaterial;
  private cloudsGroup!: THREE.Group;
  private cloudMat!: THREE.MeshStandardMaterial;
  private cloudItems: Array<{ group: THREE.Group; speed: number; baseY: number }> = [];
  private campusPadMat!: THREE.MeshStandardMaterial;
  private roadMat!: THREE.MeshStandardMaterial;

  // 3D Weather System (Rain, Lightning/Thunder, Sunshine, Clouds)
  private weatherEnabled = true;
  private weatherCondition: WeatherCondition = 'sunny';
  private weatherRainFactor = 0;
  private weatherStormFactor = 0;
  private weatherCloudFactor = 0.25;
  private weatherSunFactor = 0;
  private weatherHazeFactor = 0;
  private targetPm25Haze = 0;
  private lightningLight!: THREE.DirectionalLight;
  private lightningBolts: THREE.Line[] = [];
  private lightningTimer = 3.2;
  private lightningFlash = 0;
  private activeBoltIdx = -1;
  private rainInst!: THREE.InstancedMesh;
  private rainMat!: THREE.MeshBasicMaterial;
  private rainData!: Float32Array;
  private splashInst!: THREE.InstancedMesh;
  private splashMat!: THREE.MeshBasicMaterial;
  private splashData!: Float32Array;

  private builtAssets!: BuiltCampusAssets;
  private cars: HighwayCar[] = [];
  private pondFish: PondFish[] = [];
  private footballPlayers: FootballPlayer[] = [];
  private soccerBall!: THREE.Mesh;
  private ballPos = new THREE.Vector3(32, 0.6, 29);
  private ballVel = new THREE.Vector3(2.8, 2.2, -3.5);
  private ballKickCooldown = 0;
  private frontPondMesh!: THREE.Mesh;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  private isFlying = false;
  private eastGateOpen = false;
  private targetTimeOfDay = 10.5;
  private currentTimeOfDay = 10.5;
  private lastHeadingDeg = -999;
  private frameId = 0;
  private disposed = false;

  // Third-person walking student state
  private walkMode = false;
  private studentGender: StudentGender = 'male';
  private characterPresetId = 'male_1';
  private studentRig!: StudentCharacterRig;
  private walkPos = new THREE.Vector3(-2, 0.08, 102);
  private walkVel = new THREE.Vector2(0, 0);
  private walkJumpHeight = 0;
  private walkVelY = 0;
  private walkGrounded = true;
  private walkCharYaw = Math.PI; // Facing North (-Z) into campus
  private walkCamYaw = 0; // Chase camera behind student (+Z looking -Z)
  private walkCamPitch = 0.28;
  private walkCamDist = 6.8;
  private walkKeys: Record<string, boolean> = {};
  private walkJoystick = { x: 0, y: 0 };
  private walkSprinting = false;
  private walkDragPointerId: number | null = null;
  private walkLastDrag = { x: 0, y: 0 };
  private walkColliders: WalkCollider[] = [];

  // Lakeside sitting & fishing system around Central Lagoon
  private isFishing = false;
  private fishingStatus: FishingStatus = 'idle';
  private fishingTimer = 0;
  private nearLagoonCached = false;
  private fishingCaughtCount = 0;
  private fishingLastCatch: CaughtFishInfo | null = null;
  private fishingPendingCatch: CaughtFishInfo | null = null;
  private fishingMissedMessage: string | null = null;
  private fishingExitPos = new THREE.Vector2(18.6, -73.0);
  private fishingBobberBase = new THREE.Vector3(13.5, 0.38, -73.0);
  private fishingBucketGroup!: THREE.Group;
  private fishingBobberGroup!: THREE.Group;
  private fishingLine!: THREE.Line;
  private fishingLineAttr!: THREE.BufferAttribute;
  private fishingRippleRing!: THREE.Mesh;
  private fishingRippleMat!: THREE.MeshBasicMaterial;
  private caughtFishGroup!: THREE.Group;
  private caughtFishTailPivot!: THREE.Group;
  private caughtFishMat!: THREE.MeshStandardMaterial;

  // Football penalty shootout mini-game at Field R goalposts
  private nearGoalCached: PenaltyGoalSide | null = null;
  private isPenaltyPlaying = false;
  private penaltyGoalSide: PenaltyGoalSide = 'north';
  private penaltyStatus: PenaltyStatus = 'idle';
  private penaltyAimNormalized = 0;
  private penaltyGoalsScored = 0;
  private penaltyAttempts = 0;
  private penaltyStreak = 0;
  private penaltyLastOutcomeMessage: string | null = null;
  private penaltyTimer = 0;
  private penaltyGkDiveSide: -1 | 0 | 1 = 0;
  private penaltyGkX = 32;
  private penaltyTargetGroup!: THREE.Group;
  private penaltySpotRing!: THREE.Mesh;
  private goalConfettiInst!: THREE.InstancedMesh;
  private confettiPos = new Float32Array(56 * 3);
  private confettiVel = new Float32Array(56 * 3);
  private confettiRot = new Float32Array(56 * 3);
  private confettiActive = false;
  private confettiAge = 0;
  private penaltyExitPos = new THREE.Vector2(32, 20.5);

  private labelSnapshots: ProjectedLabel[] = CAMPUS_BUILDINGS.map((b) => ({
    id: b.id,
    x: 0,
    y: 0,
    visible: false,
    distance: 100,
  }));

  private disposables: Array<{ dispose: () => void }> = [];
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;

  constructor(container: HTMLElement, callbacks: CampusSceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // Create a single WebGLRenderer (never create a probe canvas or call loseContext())
    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        });
      } catch {
        renderer = null;
      }
    }

    if (!renderer) {
      this.hasWebGL = false;
      this.callbacks.onContextLost?.(true);
      return;
    }

    this.hasWebGL = true;
    this.renderer = renderer;

    // Detect software WebGL on the active context without extra contexts or loseContext()
    this.isSoftwareGl = (() => {
      try {
        const gl = renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#87ceeb');
    this.scene.fog = new THREE.FogExp2('#87ceeb', 0.0018);

    // Studio environment reflection
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.65;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(45, width / height, 1, 1600);
    this.camera.position.set(...CAMPUS_OVERVIEW_CAMERA.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(...CAMPUS_OVERVIEW_CAMERA.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.minDistance = 18;
    this.controls.maxDistance = 300;
    this.controls.maxPolarAngle = Math.PI * 0.455;
    this.controls.minPolarAngle = 0.15;

    this.controls.addEventListener('start', () => {
      this.isFlying = false;
    });

    this.raycaster.layers.set(1);

    this.setupLightsAndSky();
    this.buildTerrainAndRoads();
    this.buildBuildings();
    this.buildTrees();
    this.buildStreetLamps();
    this.buildHighwayCars();
    this.buildPondFish();
    this.buildFootballMatch();
    this.buildWalkCharacterAndColliders();
    this.buildFishingSystem();
    this.buildPenaltySystem();

    this.applyAtmosphere(this.currentTimeOfDay);
    this.updateCompassHeading();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.tick();
  }

  private updateCompassHeading() {
    const dx = this.controls.target.x - this.camera.position.x;
    const dz = this.controls.target.z - this.camera.position.z;
    if (dx * dx + dz * dz <= 1e-4) return;
    // Calibrated to True Geographic North matching site plan (น. ~ -10° relative to campus -Z axis)
    const deg =
      ((Math.atan2(dx, -dz) * 180) / Math.PI - CAMPUS_TRUE_NORTH_OFFSET_DEG + 360) % 360;
    const rounded = Math.round(deg) % 360;
    if (rounded !== this.lastHeadingDeg) {
      this.lastHeadingDeg = rounded;
      this.callbacks.onCompassChange?.(deg);
    }
  }

  private track<T extends { dispose: () => void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private setupLightsAndSky() {
    this.hemiLight = new THREE.HemisphereLight('#bae6fd', '#4d7c0f', 0.85);
    this.hemiLight.position.set(0, 120, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fffbeb', 1.85);
    this.sunLight.position.set(90, 140, 80);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 420;
    const d = 145;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight('#93c5fd', 0.45);
    this.fillLight.position.set(-90, 60, -80);
    this.scene.add(this.fillLight);

    // Night sky starfield
    const starCount = 450;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42;
      const r = 340 + Math.random() * 40;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 25;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = this.track(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = this.track(
      new THREE.PointsMaterial({
        color: 0xfef9c3,
        size: 2.2,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.starsPoints = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.starsPoints);

    // Low-poly moon
    const moonMat = this.track(
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0 }),
    );
    this.moonMesh = new THREE.Mesh(this.track(new THREE.IcosahedronGeometry(9, 1)), moonMat);
    this.moonMesh.position.set(-140, 160, -180);
    this.scene.add(this.moonMesh);

    // Daytime glowing sun disc matching sun trajectory
    this.sunDiscMat = this.track(
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85 }),
    );
    this.sunDiscMesh = new THREE.Mesh(this.track(new THREE.IcosahedronGeometry(11, 2)), this.sunDiscMat);
    this.sunDiscMesh.position.set(160, 180, 90);
    this.scene.add(this.sunDiscMesh);

    // Drifting low-poly clouds (reacts to sunny / cloudy / rain / thunderstorm)
    this.cloudsGroup = new THREE.Group();
    this.cloudMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.92,
        flatShading: true,
        transparent: true,
        opacity: 0.9,
      }),
    );
    const puffGeo = this.track(new THREE.DodecahedronGeometry(6.5, 0));
    const cloudSpecs: Array<[number, number, number, number, number]> = [
      [-115, 84, -120, 1.25, 2.4],
      [-45, 92, -75, 1.35, 1.9],
      [45, 88, -105, 1.45, 2.2],
      [115, 85, -35, 1.3, 1.7],
      [-75, 90, 25, 1.15, 2.6],
      [15, 96, 15, 1.4, 2.0],
      [95, 84, 75, 1.25, 2.3],
      [-25, 86, 95, 1.3, 1.8],
      [-145, 89, 70, 1.2, 2.1],
    ];
    cloudSpecs.forEach(([cx, cy, cz, sc, speed]) => {
      const c = new THREE.Group();
      const p1 = new THREE.Mesh(puffGeo, this.cloudMat);
      const p2 = new THREE.Mesh(puffGeo, this.cloudMat);
      p2.position.set(6.5, -1.2, 1.2);
      p2.scale.setScalar(0.82);
      const p3 = new THREE.Mesh(puffGeo, this.cloudMat);
      p3.position.set(-6.5, -1.4, -1.2);
      p3.scale.setScalar(0.76);
      const p4 = new THREE.Mesh(puffGeo, this.cloudMat);
      p4.position.set(0.5, 2.1, 0.5);
      p4.scale.setScalar(0.68);
      c.add(p1, p2, p3, p4);
      c.position.set(cx, cy, cz);
      c.scale.setScalar(sc);
      this.cloudsGroup.add(c);
      this.cloudItems.push({ group: c, speed, baseY: cy });
    });
    this.scene.add(this.cloudsGroup);

    // Thunderstorm Lightning Light & 3D Forked Lightning Bolts
    this.lightningLight = new THREE.DirectionalLight('#e0f2fe', 0);
    this.lightningLight.position.set(-40, 130, -35);
    this.scene.add(this.lightningLight);

    const boltConfigs: Array<[number, number, number]> = [
      [-65, -75, 0.15],
      [75, -55, -0.25],
      [15, -125, 0.08],
    ];
    boltConfigs.forEach(([bx, bz, rotY]) => {
      const pts: number[] = [];
      let curX = 0;
      let curZ = 0;
      const topY = 92;
      const botY = 14;
      const segs = 9;
      for (let s = 0; s < segs; s++) {
        const y0 = THREE.MathUtils.lerp(topY, botY, s / segs);
        const y1 = THREE.MathUtils.lerp(topY, botY, (s + 1) / segs);
        const nextX = curX + (Math.sin(s * 7.3 + bx) * 5.2);
        const nextZ = curZ + (Math.cos(s * 5.1 + bz) * 3.8);
        pts.push(curX, y0, curZ, nextX, y1, nextZ);
        if (s === 2 || s === 5) {
          pts.push(
            nextX,
            y1,
            nextZ,
            nextX + (s === 2 ? 9 : -8),
            y1 - 12,
            nextZ + 4,
          );
        }
        curX = nextX;
        curZ = nextZ;
      }
      const boltGeo = this.track(new THREE.BufferGeometry());
      boltGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const boltMat = this.track(
        new THREE.LineBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0,
        }),
      );
      const boltLine = new THREE.Line(boltGeo, boltMat);
      boltLine.position.set(bx, 0, bz);
      boltLine.rotation.y = rotY;
      boltLine.visible = false;
      this.scene.add(boltLine);
      this.lightningBolts.push(boltLine);
    });

    // Instanced Falling 3D Rain Streaks (1000 drops around camera target)
    const rainCount = 1000;
    const rainGeo = this.track(new THREE.BoxGeometry(0.06, 1.55, 0.06));
    this.rainMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.rainInst = new THREE.InstancedMesh(rainGeo, this.rainMat, rainCount);
    this.rainInst.frustumCulled = false;
    this.rainInst.visible = false;
    this.rainData = new Float32Array(rainCount * 4);
    for (let i = 0; i < rainCount; i++) {
      this.rainData[i * 4] = (Math.random() - 0.5) * 180;
      this.rainData[i * 4 + 1] = Math.random() * 64;
      this.rainData[i * 4 + 2] = (Math.random() - 0.5) * 180;
      this.rainData[i * 4 + 3] = 34 + Math.random() * 14;
      _weatherDummy.position.set(
        this.rainData[i * 4],
        this.rainData[i * 4 + 1],
        this.rainData[i * 4 + 2],
      );
      _weatherDummy.updateMatrix();
      this.rainInst.setMatrixAt(i, _weatherDummy.matrix);
    }
    this.rainInst.instanceMatrix.needsUpdate = true;
    this.scene.add(this.rainInst);

    // Ground Rain Splash Rings (64 rings across campus)
    const splashCount = 64;
    const splashGeo = this.track(new THREE.RingGeometry(0.18, 0.34, 10));
    splashGeo.rotateX(-Math.PI / 2);
    this.splashMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.splashInst = new THREE.InstancedMesh(splashGeo, this.splashMat, splashCount);
    this.splashInst.frustumCulled = false;
    this.splashInst.visible = false;
    this.splashData = new Float32Array(splashCount * 4);
    for (let i = 0; i < splashCount; i++) {
      this.splashData[i * 4] = (Math.random() - 0.5) * 130;
      this.splashData[i * 4 + 1] = (Math.random() - 0.5) * 210;
      this.splashData[i * 4 + 2] = Math.random();
      this.splashData[i * 4 + 3] = 1.8 + Math.random() * 1.4;
    }
    this.scene.add(this.splashInst);
  }

  private buildTerrainAndRoads() {
    const maxAniso = this.renderer ? this.renderer.capabilities.getMaxAnisotropy() : 1;

    // Extended Sukhothai soft green rice-paddy plain (ทุ่งนาขจีรอบวิทยาลัย)
    const ricePaddyTex = this.track(createRicePaddyTexture(maxAniso));
    const outerPlain = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(1600, 1600)),
      this.track(
        new THREE.MeshStandardMaterial({
          map: ricePaddyTex,
          color: 0xf8fafc,
          roughness: 0.94,
          metalness: 0.0,
        }),
      ),
    );
    outerPlain.rotation.x = -Math.PI / 2;
    outerPlain.position.y = -0.18;
    outerPlain.receiveShadow = true;
    this.scene.add(outerPlain);

    // Sparse low-poly Sugar Palm trees (ต้นตาลโตนด) scattered in surrounding rice paddies
    const palmCoords: Array<[number, number]> = [
      [-115, 75],
      [-135, 32],
      [-122, -28],
      [-150, -85],
      [-98, -155],
      [105, 82],
      [125, 22],
      [112, -45],
      [142, -110],
      [-175, 105],
      [165, -165],
      [-15, -185],
    ];
    const palmTrunkGeo = this.track(new THREE.CylinderGeometry(0.24, 0.42, 11.5, 5));
    palmTrunkGeo.translate(0, 5.75, 0);
    const palmTrunkMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9, flatShading: true }),
    );
    const palmCrownGeo = this.track(new THREE.DodecahedronGeometry(2.2, 0));
    palmCrownGeo.scale(1.15, 0.72, 1.15);
    palmCrownGeo.translate(0, 11.6, 0);
    const palmCrownMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.85, flatShading: true }),
    );
    const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmCoords.length);
    const palmCrownInst = new THREE.InstancedMesh(palmCrownGeo, palmCrownMat, palmCoords.length);
    const palmDummy = new THREE.Object3D();
    palmCoords.forEach(([px, pz], i) => {
      const sc = 0.88 + (i % 4) * 0.1;
      palmDummy.position.set(px, -0.18, pz);
      palmDummy.rotation.set(0, i * 1.1, 0);
      palmDummy.scale.setScalar(sc);
      palmDummy.updateMatrix();
      palmTrunkInst.setMatrixAt(i, palmDummy.matrix);
      palmCrownInst.setMatrixAt(i, palmDummy.matrix);
    });
    palmTrunkInst.instanceMatrix.needsUpdate = true;
    palmCrownInst.instanceMatrix.needsUpdate = true;
    this.scene.add(palmTrunkInst, palmCrownInst);

    // Distant Khao Luang Sukhothai Mountain Range (เขาหลวงสุโขทัย) far on the W / NW / N horizon
    const mainMountainMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x6f9e8e, roughness: 0.92, flatShading: true }),
    );
    const foothillMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x88b39a, roughness: 0.92, flatShading: true }),
    );
    const peakGeo = this.track(new THREE.ConeGeometry(1, 1, 7));

    // Iconic 4-peak Khao Luang Sukhothai Massif & layered ridges far to the West/Northwest
    const khaoLuangRidges: Array<[number, number, number, number, number, number, boolean]> = [
      // [x, z, radiusX, height, radiusZ, rotY, isFoothill]
      [-460, -20, 125, 92, 155, 0.25, false], // Khao Phra Mae Ya / Main central dome
      [-480, -135, 115, 106, 130, 0.55, false], // Khao Narai / Highest Khao Luang crest
      [-455, -245, 110, 86, 125, 0.15, false], // Khao Phu Kha
      [-440, 95, 105, 76, 120, 0.4, false], // Khao Chedi southern shoulder
      [-405, -355, 115, 72, 120, 0.7, false], // NW spur connecting north
      // Closer misty foothills in front of Khao Luang for depth
      [-375, -75, 90, 48, 120, 0.35, true],
      [-385, -195, 95, 52, 115, 0.12, true],
      [-365, 50, 85, 40, 105, 0.6, true],
      // Soft distant northern backdrop ridges continuing the Sukhothai skyline
      [-260, -455, 130, 62, 95, 0.2, false],
      [-95, -485, 145, 56, 95, 0.45, true],
      [90, -490, 150, 64, 100, 0.1, false],
      [285, -460, 135, 54, 95, 0.35, true],
      [425, -345, 120, 48, 110, 0.5, true],
    ];

    khaoLuangRidges.forEach(([mx, mz, rx, hy, rz, ry, isFoothill]) => {
      const m = new THREE.Mesh(peakGeo, isFoothill ? foothillMat : mainMountainMat);
      m.position.set(mx, hy / 2 - 2, mz);
      m.scale.set(rx, hy, rz);
      m.rotation.y = ry;
      this.scene.add(m);
    });

    // Main Campus paved courtyard base (widened East to X=+74 to accommodate East houses, Moto Parking & FIXit Car Care)
    this.campusPadMat = this.track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 }));
    const campusPad = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(144, 0.2, 244)),
      this.campusPadMat,
    );
    campusPad.position.set(2.0, -0.05, -8);
    campusPad.receiveShadow = true;
    this.scene.add(campusPad);

    // Road material
    this.roadMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );

    const addRoad = (x: number, z: number, w: number, d: number) => {
      this.roadRects.push({ x, z, w, d });
      const mesh = new THREE.Mesh(this.track(new THREE.PlaneGeometry(w, d)), this.roadMat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, 0.08, z);
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    // Internal Road Network
    addRoad(-2, 34.5, 7.5, 163); // Central Main Avenue (Gate Z=116 up to T-junction Z=-47)
    addRoad(-20.5, -72.45, 4.5, 58.3); // West Lagoon road (stops at road in front of F, no road on F's left)
    addRoad(22.5, -72.45, 4.5, 58.3); // East Lagoon road (stops at road in front of F, no road on F's right)
    addRoad(-51, -6.5, 4.8, 235); // Full-length West side road (Z=-124 to +111, meets rear road behind F)
    addRoad(-54.6, 94.5, 3.0, 33); // Service apron connecting West road to Maintenance Warehouse & Rover Den (flush to front)
    addRoad(59, -1.0, 4.8, 246); // Full-length East side road (Z=-124 to +122, meets rear road behind F)

    // East-West Cross Roads
    addRoad(-28, 72, 52, 4.5); // Between Q and L
    addRoad(31, 80, 58, 4.5); // Between Front Pond and M
    addRoad(31, 59.0, 58, 4.5); // Between M Rear Carport and Football Field R
    addRoad(-28, 20, 52, 4.5); // Between K/N and J/S
    addRoad(-28, -13, 52, 4.5); // Between I/S and H/Supply
    addRoad(0, -45.5, 118, 4.6); // Main E-W Cross Road south of Lagoon & Shrine
    addRoad(1, -101.6, 47.5, 4.5); // Cross Road directly in front of Building F (Electrical Power)
    addRoad(4, -121.8, 114.8, 4.4); // Long rear road behind Building F connecting West (-51) to East (+59) side roads

    // Road Center Traffic Divider Lines (เส้นจราจรแบ่งครึ่งถนนภายในวิทยาลัย)
    const centerLineTransforms: Array<{ x: number; z: number; sx: number; sz: number }> = [];
    const pushDashedLine = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      width = 0.22,
      dashLen = 2.6,
      gapLen = 2.0,
    ) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const total = Math.hypot(dx, dz);
      if (total < 0.5) return;
      const step = dashLen + gapLen;
      const isX = Math.abs(dx) >= Math.abs(dz);
      for (let d = dashLen * 0.5; d < total; d += step) {
        const t = d / total;
        centerLineTransforms.push({
          x: x1 + dx * t,
          z: z1 + dz * t,
          sx: isX ? dashLen : width,
          sz: isX ? width : dashLen,
        });
      }
    };

    // Main N-S & Perimeter avenues (double-dashed/single-dashed yellow center dividers)
    pushDashedLine(-2, -43, -2, 111.5, 0.24, 3.0, 2.0); // Central Main Avenue
    pushDashedLine(-51, -119.5, -51, 109.5, 0.2, 2.8, 2.2); // Full-length West road behind Q
    pushDashedLine(59, -119.5, 59, 110, 0.2, 2.8, 2.2); // Full-length East road
    pushDashedLine(-20.5, -99, -20.5, -48.5, 0.18, 2.5, 2.0); // West Lagoon road
    pushDashedLine(22.5, -99, 22.5, -48.5, 0.18, 2.5, 2.0); // East Lagoon road

    // Major E-W cross roads center dividers
    pushDashedLine(-48.5, -45.5, 56.5, -45.5, 0.2, 2.8, 2.1); // Main E-W Cross Road south of Lagoon
    pushDashedLine(-18, -101.6, 20, -101.6, 0.18, 2.5, 2.0); // Road in front of Building F
    pushDashedLine(-48.5, -121.8, 56.5, -121.8, 0.2, 2.8, 2.2); // Long rear road behind Building F
    pushDashedLine(-48.5, 72, -5.5, 72, 0.18, 2.4, 2.0); // Q - L road
    pushDashedLine(2.5, 80, 56.5, 80, 0.18, 2.4, 2.0); // Front Pond - M road
    pushDashedLine(2.5, 59.0, 56.5, 59.0, 0.18, 2.4, 2.0); // M Rear Carport - Football R road
    pushDashedLine(-48.5, 20, -5.5, 20, 0.18, 2.4, 2.0); // K/N - J/S road
    pushDashedLine(-48.5, -13, -5.5, -13, 0.18, 2.4, 2.0); // I/S - H/Supply road

    const roadLineGeo = this.track(new THREE.PlaneGeometry(1, 1));
    roadLineGeo.rotateX(-Math.PI / 2);
    const roadLineMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.55,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    const roadLineInst = new THREE.InstancedMesh(roadLineGeo, roadLineMat, centerLineTransforms.length);
    const lineDummy = new THREE.Object3D();
    centerLineTransforms.forEach((item, i) => {
      lineDummy.position.set(item.x, 0.092, item.z);
      lineDummy.rotation.set(0, 0, 0);
      lineDummy.scale.set(item.sx, 1, item.sz);
      lineDummy.updateMatrix();
      roadLineInst.setMatrixAt(i, lineDummy.matrix);
    });
    roadLineInst.instanceMatrix.needsUpdate = true;
    roadLineInst.computeBoundingSphere();
    this.scene.add(roadLineInst);

    // Pedestrian crosswalk stripes at Main Entrance and T-junction before Lagoon Shrine
    const crosswalkCoords: Array<{ x: number; z: number; sx: number; sz: number }> = [];
    for (let cx = -4.8; cx <= 0.8; cx += 0.95) {
      crosswalkCoords.push({ x: cx, z: 109.5, sx: 0.45, sz: 2.2 });
      crosswalkCoords.push({ x: cx, z: -42.5, sx: 0.45, sz: 1.9 });
    }
    const crosswalkMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.55,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    const crosswalkInst = new THREE.InstancedMesh(roadLineGeo, crosswalkMat, crosswalkCoords.length);
    crosswalkCoords.forEach((item, i) => {
      lineDummy.position.set(item.x, 0.092, item.z);
      lineDummy.rotation.set(0, 0, 0);
      lineDummy.scale.set(item.sx, 1, item.sz);
      lineDummy.updateMatrix();
      crosswalkInst.setMatrixAt(i, lineDummy.matrix);
    });
    crosswalkInst.instanceMatrix.needsUpdate = true;
    crosswalkInst.computeBoundingSphere();
    this.scene.add(crosswalkInst);

    // Campus Perimeter Boundary Wall (White concrete wall + royal-blue coping cap & pillars around all 4 sides)
    const wallMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }),
    );
    const wallCapMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 }),
    );
    // South Front Walls (Z=113, main gate at center, event-only sliding gate at X=59)
    const wallW = new THREE.Mesh(this.track(new THREE.BoxGeometry(58, 2.0, 0.7)), wallMat);
    wallW.position.set(-39, 1.0, 113);
    wallW.castShadow = true;
    const wallWCap = new THREE.Mesh(this.track(new THREE.BoxGeometry(58.4, 0.35, 0.9)), wallCapMat);
    wallWCap.position.set(-39, 2.1, 113);

    const wallE = new THREE.Mesh(this.track(new THREE.BoxGeometry(49, 2.0, 0.7)), wallMat);
    wallE.position.set(30.5, 1.0, 113);
    wallE.castShadow = true;
    const wallECap = new THREE.Mesh(this.track(new THREE.BoxGeometry(49.4, 0.35, 0.9)), wallCapMat);
    wallECap.position.set(30.5, 2.1, 113);

    const wallECorner = new THREE.Mesh(this.track(new THREE.BoxGeometry(9.5, 2.0, 0.7)), wallMat);
    wallECorner.position.set(67.75, 1.0, 113);
    wallECorner.castShadow = true;
    const wallECornerCap = new THREE.Mesh(this.track(new THREE.BoxGeometry(9.9, 0.35, 0.9)), wallCapMat);
    wallECornerCap.position.set(67.75, 2.1, 113);

    // West Perimeter Wall (X = -68.0, Z = -126.5 to +113)
    const wallWest = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.7, 2.0, 240.2)), wallMat);
    wallWest.position.set(-68.0, 1.0, -6.75);
    wallWest.castShadow = true;
    wallWest.receiveShadow = true;
    const wallWestCap = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.9, 0.35, 240.4)), wallCapMat);
    wallWestCap.position.set(-68.0, 2.1, -6.75);

    // East Perimeter Wall (X = +72.5, Z = -126.5 to +113)
    const wallEast = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.7, 2.0, 240.2)), wallMat);
    wallEast.position.set(72.5, 1.0, -6.75);
    wallEast.castShadow = true;
    wallEast.receiveShadow = true;
    const wallEastCap = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.9, 0.35, 240.4)), wallCapMat);
    wallEastCap.position.set(72.5, 2.1, -6.75);

    // North Perimeter Wall (Z = -126.5, X = -68.0 to +72.5)
    const wallNorth = new THREE.Mesh(this.track(new THREE.BoxGeometry(141.2, 2.0, 0.7)), wallMat);
    wallNorth.position.set(2.25, 1.0, -126.5);
    wallNorth.castShadow = true;
    wallNorth.receiveShadow = true;
    const wallNorthCap = new THREE.Mesh(this.track(new THREE.BoxGeometry(141.4, 0.35, 0.9)), wallCapMat);
    wallNorthCap.position.set(2.25, 2.1, -126.5);

    this.scene.add(
      wallW,
      wallWCap,
      wallE,
      wallECap,
      wallECorner,
      wallECornerCap,
      wallWest,
      wallWestCap,
      wallEast,
      wallEastCap,
      wallNorth,
      wallNorthCap,
    );

    // Architectural Fence Pillars & Caps around all 4 sides (InstancedMesh)
    const pillarCoords: Array<[number, number]> = [];
    // South pillars along West & East front segments (clear of gates)
    for (let px = -68; px <= -14; px += 13.5) pillarCoords.push([px, 113]);
    for (let px = 18; px <= 52; px += 11.3) pillarCoords.push([px, 113]);
    pillarCoords.push([72.5, 113]);
    // West & East side pillars
    for (let pz = -114; pz <= 100; pz += 14) {
      pillarCoords.push([-68.0, pz]);
      pillarCoords.push([72.5, pz]);
    }
    // North corner & rear pillars
    for (let px = -68.0; px <= 72.6; px += 14.05) {
      pillarCoords.push([px, -126.5]);
    }

    const fencePostGeo = this.track(new THREE.BoxGeometry(0.98, 2.25, 0.98));
    fencePostGeo.translate(0, 1.125, 0);
    const fencePostCapGeo = this.track(new THREE.BoxGeometry(1.16, 0.3, 1.16));
    fencePostCapGeo.translate(0, 2.38, 0);

    const fencePostInst = new THREE.InstancedMesh(fencePostGeo, wallMat, pillarCoords.length);
    const fencePostCapInst = new THREE.InstancedMesh(fencePostCapGeo, wallCapMat, pillarCoords.length);
    fencePostInst.castShadow = !this.isSoftwareGl;
    fencePostInst.receiveShadow = true;

    const pDummy = new THREE.Object3D();
    pillarCoords.forEach(([px, pz], i) => {
      pDummy.position.set(px, 0, pz);
      pDummy.rotation.set(0, 0, 0);
      pDummy.scale.set(1, 1, 1);
      pDummy.updateMatrix();
      fencePostInst.setMatrixAt(i, pDummy.matrix);
      fencePostCapInst.setMatrixAt(i, pDummy.matrix);
    });
    fencePostInst.instanceMatrix.needsUpdate = true;
    fencePostCapInst.instanceMatrix.needsUpdate = true;
    fencePostInst.computeBoundingSphere();
    fencePostCapInst.computeBoundingSphere();
    this.scene.add(fencePostInst, fencePostCapInst);

    // Front South-East Pond (to the right of main entrance, matching Image 1)
    const pondCurb = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(48, 0.35, 22)),
      this.track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85 })),
    );
    pondCurb.position.set(32, 0.16, 95);
    pondCurb.receiveShadow = true;

    const frontWater = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(45.5, 19.5, 10, 6)),
      this.track(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          roughness: 0.18,
          metalness: 0.25,
          flatShading: true,
        }),
      ),
    );
    frontWater.rotation.x = -Math.PI / 2;
    frontWater.position.set(32, 0.38, 95);
    frontWater.receiveShadow = true;
    this.frontPondMesh = frontWater;
    this.scene.add(pondCurb, frontWater);

    // Main Highway at South (Z = 125)
    const highwayTex = this.track(createHighwayTexture(maxAniso));
    const highway = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(360, 15)),
      this.track(
        new THREE.MeshStandardMaterial({
          map: highwayTex,
          roughness: 0.85,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      ),
    );
    highway.rotation.x = -Math.PI / 2;
    highway.position.set(0, 0.1, 125);
    highway.receiveShadow = true;
    this.scene.add(highway);

    // Entrance apron connecting highway to main gate
    addRoad(-2, 116, 12, 8);

    // Highway directional signs ("ไป อุทยานประวัติศาสตร์สุโขทัย" / "เข้า เมืองสุโขทัย")
    const signPostMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.3 }),
    );
    const signBackMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x166534, metalness: 0.25, roughness: 0.55 }),
    );
    const makeRoadSign = (text: string, dir: 'left' | 'right', x: number, z: number) => {
      const g = new THREE.Group();
      const post = new THREE.Mesh(this.track(new THREE.CylinderGeometry(0.2, 0.22, 4.5, 6)), signPostMat);
      post.position.y = 2.25;
      const tex = this.track(createHighwaySignTexture(text, dir, maxAniso));
      const frame = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(10.2, 2.65, 0.24)),
        signBackMat,
      );
      frame.position.y = 4.5;
      frame.castShadow = true;

      const frontFace = new THREE.Mesh(
        this.track(new THREE.PlaneGeometry(10.0, 2.5)),
        this.track(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4 })),
      );
      frontFace.position.set(0, 4.5, 0.13);

      g.add(post, frame, frontFace);
      g.position.set(x, 0, z);
      this.scene.add(g);
    };
    makeRoadSign('ไป อุทยานประวัติศาสตร์สุโขทัย', 'left', -45, 134);
    makeRoadSign('เข้า เมืองสุโขทัย', 'right', 45, 134);

    // Ground 3D North Compass Rose (สัญลักษณ์ทิศเหนือ น.) in NW corner pointing toward True North (-10° from -Z)
    const compassGroup = new THREE.Group();
    compassGroup.position.set(-60.5, 0.11, -111.5);
    compassGroup.rotation.y = (-CAMPUS_TRUE_NORTH_OFFSET_DEG * Math.PI) / 180;

    const cCanvas = document.createElement('canvas');
    cCanvas.width = 256;
    cCanvas.height = 256;
    const cctx = cCanvas.getContext('2d')!;
    cctx.fillStyle = '#f8fafc';
    cctx.beginPath();
    cctx.arc(128, 128, 122, 0, Math.PI * 2);
    cctx.fill();
    cctx.strokeStyle = '#1e3a8a';
    cctx.lineWidth = 10;
    cctx.stroke();

    // Red North arrowhead + South gray tail
    cctx.fillStyle = '#dc2626';
    cctx.beginPath();
    cctx.moveTo(128, 34);
    cctx.lineTo(156, 128);
    cctx.lineTo(100, 128);
    cctx.closePath();
    cctx.fill();

    cctx.fillStyle = '#94a3b8';
    cctx.beginPath();
    cctx.moveTo(128, 222);
    cctx.lineTo(156, 128);
    cctx.lineTo(100, 128);
    cctx.closePath();
    cctx.fill();

    cctx.fillStyle = '#0f172a';
    cctx.font = 'bold 34px sans-serif';
    cctx.textAlign = 'center';
    cctx.textBaseline = 'middle';
    cctx.fillText('น.', 128, 22);

    const compassTex = this.track(new THREE.CanvasTexture(cCanvas));
    compassTex.colorSpace = THREE.SRGBColorSpace;
    compassTex.anisotropy = maxAniso;

    const compassRing = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(4.4, 4.6, 0.16, 24)),
      this.track(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.55 })),
    );
    const compassDisc = new THREE.Mesh(
      this.track(new THREE.CircleGeometry(4.15, 24)),
      this.track(new THREE.MeshStandardMaterial({ map: compassTex, roughness: 0.6 })),
    );
    compassDisc.rotation.x = -Math.PI / 2;
    compassDisc.position.y = 0.09;
    compassGroup.add(compassRing, compassDisc);
    this.scene.add(compassGroup);
  }

  private buildBuildings() {
    const maxAniso = this.renderer ? this.renderer.capabilities.getMaxAnisotropy() : 1;
    this.builtAssets = buildAllCampusBuildings(CAMPUS_BUILDINGS, maxAniso);
    this.builtAssets.disposables.forEach((d) => this.disposables.push(d));
    this.builtAssets.groups.forEach((g) => this.scene.add(g));
  }

  private buildTrees() {
    // Tree locations matching Image 1: around Central Lagoon, Front Pond, R, Q, roads, and perimeter
    const treeCoords: Array<[number, number]> = [];

    // Around Central Lagoon (keep West rim at z=-52 clear for unobstructed view of CONSTRUCTION sign)
    for (let z = -94; z <= -52; z += 6) {
      if (z !== -52) treeCoords.push([-17.3, z]);
      treeCoords.push([19.3, z]);
    }
    // North & South banks of Lagoon (keeping clear of LAGOON_SHRINE at X=-2, Z=-51.2)
    for (let x = -12; x <= 14; x += 6.5) {
      treeCoords.push([x, -97.6]);
      if (x < -5.5 || x > 2.5) treeCoords.push([x, -51.1]);
    }

    // Front Pond North tree line (South bank stays clear for South curved carport aisle)
    for (let x = 11; x <= 53; x += 6) {
      treeCoords.push([x, 83]);
    }

    // Around Football Field R
    for (let z = 6; z <= 52; z += 7.5) {
      treeCoords.push([12, z]);
      treeCoords.push([52.5, z]);
    }
    for (let x = 16; x <= 48; x += 8) {
      treeCoords.push([x, 55.5]);
    }

    // Plaza Q trees (pulled inward clear of extended West road X=-51)
    treeCoords.push([-46.2, 78], [-46.2, 102], [-10, 78], [-10, 96]);

    // Between B/C, D/E, F, L/K, G/H
    for (let x = -46; x <= -28; x += 5.5) {
      treeCoords.push([x, -68]);
      treeCoords.push([x, -90]);
      treeCoords.push([x, 42]);
    }
    for (let x = 30; x <= 48; x += 5.5) {
      treeCoords.push([x, -68]);
      treeCoords.push([x, -90]);
    }
    treeCoords.push([-25, -108], [-19, -108], [21, -108], [27, -108]);
    treeCoords.push([-42, -31], [-28, -31]); // Removed [-14,-18] and [-14,-38] embedded near Supply
    treeCoords.push([-25, 10], [-23.5, -3], [-22.5, 53]);

    // Outer perimeter natural tree groves
    for (let z = -124; z <= 105; z += 14) {
      treeCoords.push([-76, z]);
      treeCoords.push([78.5, z]);
    }
    for (let x = -70; x <= 70; x += 14) {
      treeCoords.push([x, -131]);
    }

    // Filter out any candidate tree overlapping a building footprint, Lagoon footpath, or roads
    const openAreas = new Set(['R', 'T', 'S', 'O', 'Q', 'GATE', 'EAST_GATE', 'FLAGPOLE', 'LAGOON']);
    const safeTreeCoords = treeCoords.filter(([tx, tz]) => {
      // Keep clear of Central Lagoon water & stone bank curb (trees sit cleanly along the outer footpath rim)
      if (tx >= -16.1 && tx <= 18.1 && tz >= -96.5 && tz <= -52.5) return false;
      // Keep clear of Supply garden (World [-20..-9, -40..-28]) which already has its own 2 bespoke trees
      if (tx >= -21.0 && tx <= -8.0 && tz >= -41.0 && tz <= -27.0) return false;
      // Keep clear of solid buildings
      for (const b of CAMPUS_BUILDINGS) {
        if (openAreas.has(b.id)) continue;
        const [bx, , bz] = b.position;
        const [bw, , bd] = b.size;
        const pad = 1.6;
        if (Math.abs(tx - bx) < bw / 2 + pad && Math.abs(tz - bz) < bd / 2 + pad) {
          return false;
        }
      }
      return true;
    });

    const count = safeTreeCoords.length;
    const trunkGeo = this.track(new THREE.CylinderGeometry(0.32, 0.48, 2.2, 6));
    trunkGeo.translate(0, 1.1, 0);
    const trunkMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9, flatShading: true }),
    );

    const crownGeo = this.track(new THREE.DodecahedronGeometry(2.0, 0));
    crownGeo.translate(0, 3.6, 0);
    const crownMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, flatShading: true }),
    );

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, count);
    trunkInst.castShadow = !this.isSoftwareGl;
    crownInst.castShadow = !this.isSoftwareGl;
    crownInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const palette = [
      new THREE.Color('#22c55e'),
      new THREE.Color('#16a34a'),
      new THREE.Color('#4ade80'),
      new THREE.Color('#15803d'),
      new THREE.Color('#65a30d'),
    ];

    safeTreeCoords.forEach(([tx, tz], i) => {
      const isLagoonRim = tx >= -18.2 && tx <= 20.2 && tz >= -98.6 && tz <= -50.4;
      const jitterScale = isLagoonRim ? 0.16 : 0.6;
      const jitterX = Math.sin(i * 12.9898) * jitterScale;
      const jitterZ = Math.cos(i * 78.233) * jitterScale;
      const scale = 0.85 + ((i * 17) % 10) * 0.032;
      const baseY = isLagoonRim ? 0.2 : 0;

      dummy.position.set(tx + jitterX, baseY, tz + jitterZ);
      dummy.rotation.set(0, (i * 1.37) % (Math.PI * 2), 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();

      trunkInst.setMatrixAt(i, dummy.matrix);
      crownInst.setMatrixAt(i, dummy.matrix);
      crownInst.setColorAt(i, palette[i % palette.length]);
    });

    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();

    this.scene.add(trunkInst, crownInst);
  }

  private buildStreetLamps() {
    const rawLampCoords: Array<[number, number]> = [
      [-6.5, 110.5],
      [2.5, 110.5],
      [-6.5, 92],
      [2.5, 92],
      [-6.5, 69.0],
      [2.5, 72],
      [-6.5, 52],
      [2.5, 52],
      [-6.5, 32],
      [2.5, 32],
      [-6.5, 12],
      [2.5, 12],
      [-6.5, -8],
      [2.5, -8],
      [-6.5, -28],
      [2.5, -28],
      [-6.5, -42.5],
      [2.5, -42.5],
      [-23.4, -42.5],
      [25.4, -42.5],
      [-23.4, -64],
      [-23.4, -84],
      [25.4, -64],
      [25.4, -84],
      [-11, -104.6],
      [13, -104.6],
      [-25, -124.8],
      [27, -124.8],
      [-32, 69.0],
      [24, 77.0],
      [43, 77.0],
      [-32, 17.0],
      [-32, -16.0],
      [-47.9, 60],
      [-47.9, 78],
      [-47.9, 96],
      [-47.9, 105.5],
      [62.0, -84],
      [62.0, -38],
      [62.0, 12],
      [62.0, 58],
      [62.0, 99],
    ];

    // Enforce zero street lamps inside any road surface
    const lampCoords = rawLampCoords.filter(([lx, lz]) => {
      const pad = 0.45;
      for (const r of this.roadRects) {
        if (Math.abs(lx - r.x) < r.w / 2 + pad && Math.abs(lz - r.z) < r.d / 2 + pad) {
          return false;
        }
      }
      return true;
    });

    const count = lampCoords.length;
    const poleGeo = this.track(new THREE.CylinderGeometry(0.12, 0.18, 4.6, 6));
    poleGeo.translate(0, 2.3, 0);
    const poleMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 }),
    );

    const bulbGeo = this.track(new THREE.SphereGeometry(0.42, 8, 8));
    bulbGeo.translate(0, 4.8, 0);
    this.lampBulbMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: new THREE.Color(0xffb703),
        emissiveIntensity: 0,
        roughness: 0.2,
      }),
    );

    const poolGeo = this.track(new THREE.PlaneGeometry(9.5, 9.5));
    poolGeo.rotateX(-Math.PI / 2);
    const poolTex = this.track(createLightPoolTexture());
    this.lightPoolMat = this.track(
      new THREE.MeshBasicMaterial({
        map: poolTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );

    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, count);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, this.lampBulbMat, count);
    const poolInst = new THREE.InstancedMesh(poolGeo, this.lightPoolMat, count);

    const dummy = new THREE.Object3D();
    lampCoords.forEach(([lx, lz], i) => {
      dummy.position.set(lx, 0.14, lz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      bulbInst.setMatrixAt(i, dummy.matrix);
      poolInst.setMatrixAt(i, dummy.matrix);
    });

    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    poolInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    poolInst.computeBoundingSphere();

    this.scene.add(poleInst, bulbInst, poolInst);

    const lightHubs: Array<[number, number, number]> = [
      [-2, 108, 66], // Main Gate, Guardhouse & South Arched Carports
      [-42, 92, 65], // Plaza Q, Maintenance Warehouse & Rover Den
      [30, 70, 58], // Admin M Twin & SOJ
      [32, 29, 56], // Football Field R floodlight
      [-35, 50, 50], // Hall L
      [32, -16, 55], // Dome O
      [-35, -32, 48], // Workshops G/H
      [1, -74, 62], // Central Lagoon & Shrine
      [1, -108, 52], // North F & Front Road
      [64, -45, 65], // East Teacher Houses 15–25
      [64, 74, 68], // East Motorcycle Parking & FIXit Car Care
    ];

    lightHubs.forEach(([px, pz, dist]) => {
      const pt = new THREE.PointLight('#ffbe55', 0, dist, 1.5);
      pt.position.set(px, 10, pz);
      this.scene.add(pt);
      this.nightPointLights.push(pt);
    });
  }

  private buildHighwayCars() {
    const bodyGeo = this.track(new THREE.BoxGeometry(3.2, 1.0, 1.6));
    const cabinGeo = this.track(new THREE.BoxGeometry(1.7, 0.75, 1.4));
    const wheelGeo = this.track(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 8));
    wheelGeo.rotateX(Math.PI / 2);

    const cabinMat = this.track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2 }));
    const wheelMat = this.track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }));
    const colors = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0xf8fafc, 0x8b5cf6];

    for (let i = 0; i < 6; i++) {
      const car = new THREE.Group();
      const bodyMat = this.track(
        new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.35 }),
      );
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.65;
      body.castShadow = true;

      const cabin = new THREE.Mesh(cabinGeo, cabinMat);
      cabin.position.set(-0.2, 1.45, 0);

      for (const wx of [-0.95, 0.95]) {
        for (const wz of [-0.82, 0.82]) {
          const w = new THREE.Mesh(wheelGeo, wheelMat);
          w.position.set(wx, 0.35, wz);
          car.add(w);
        }
      }
      car.add(body, cabin);

      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      // Thai left-hand traffic: Eastbound (+X) uses North lane (121.8), Westbound (-X) uses South lane (128.2)
      const laneZ = dir === 1 ? 121.8 : 128.2;
      car.position.set(-140 + i * 52, 0.1, laneZ);
      if (dir === -1) car.rotation.y = Math.PI;
      this.scene.add(car);

      this.cars.push({
        group: car,
        speed: 14 + (i % 3) * 4,
        dir,
      });
    }
  }

  private buildPondFish() {
    const bodyGeo = this.track(new THREE.OctahedronGeometry(0.45, 0));
    bodyGeo.scale(0.62, 0.72, 1.55);

    const dorsalGeo = this.track(new THREE.ConeGeometry(0.18, 0.35, 4));
    const tailGeo = this.track(new THREE.ConeGeometry(0.28, 0.45, 4));
    tailGeo.rotateX(Math.PI / 2);
    tailGeo.scale(0.38, 1.0, 1.0);
    tailGeo.translate(0, 0, -0.22);

    const rippleGeo = this.track(new THREE.RingGeometry(0.32, 0.48, 14));
    rippleGeo.rotateX(-Math.PI / 2);

    const fishColors = [0xfb923c, 0xef4444, 0xfacc15, 0xf8fafc, 0x38bdf8];

    const ponds = [
      // Central Lagoon (X=1, Z=-74.5, W=32, D=42)
      { centerX: 1, centerZ: -74.5, halfW: 12.5, halfD: 17.5, count: 9 },
      // Front Pond (X=32, Z=95, W=45.5, D=19.5)
      { centerX: 32, centerZ: 95, halfW: 19.0, halfD: 7.2, count: 6 },
    ];

    let idx = 0;
    for (const pond of ponds) {
      for (let i = 0; i < pond.count; i++) {
        const fishMat = this.track(
          new THREE.MeshStandardMaterial({
            color: fishColors[idx % fishColors.length],
            roughness: 0.35,
            metalness: 0.1,
            flatShading: true,
          }),
        );

        const group = new THREE.Group();
        const body = new THREE.Mesh(bodyGeo, fishMat);
        const dorsal = new THREE.Mesh(dorsalGeo, fishMat);
        dorsal.position.set(0, 0.34, -0.05);

        const tailPivot = new THREE.Group();
        tailPivot.position.set(0, 0, -0.58);
        const tail = new THREE.Mesh(tailGeo, fishMat);
        tailPivot.add(tail);

        group.add(body, dorsal, tailPivot);
        group.visible = false;
        this.scene.add(group);

        const rippleMat = this.track(
          new THREE.MeshBasicMaterial({
            color: 0xe0f2fe,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
        );
        const ripple = new THREE.Mesh(rippleGeo, rippleMat);
        ripple.visible = false;
        this.scene.add(ripple);

        const startSwimming = idx % 3 === 0;
        const duration = 3.5 + Math.random() * 4.5;
        const x = pond.centerX + (Math.random() * 2 - 1) * pond.halfW;
        const z = pond.centerZ + (Math.random() * 2 - 1) * pond.halfD;

        this.pondFish.push({
          group,
          tailPivot,
          ripple,
          rippleMat,
          pondCenterX: pond.centerX,
          pondCenterZ: pond.centerZ,
          halfW: pond.halfW,
          halfD: pond.halfD,
          state: startSwimming ? 'swimming' : 'hidden',
          timer: startSwimming ? duration * Math.random() : 1.0 + Math.random() * 5.5,
          duration,
          x,
          z,
          angle: Math.random() * Math.PI * 2,
          turnRate: (Math.random() - 0.5) * 0.9,
          speed: 2.2 + Math.random() * 1.8,
          phase: Math.random() * Math.PI * 2,
          rippleProgress: Math.random(),
        });

        idx++;
      }
    }
  }

  private buildFootballMatch() {
    // Low-poly 5v5 football match on Field R (center [32, 0, 29], pitch Y = 0.28)
    const pitchY = 0.28;
    const redJerseyMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6, flatShading: true }),
    );
    const blueJerseyMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6, flatShading: true }),
    );
    const redGkMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55, flatShading: true }),
    );
    const blueGkMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.55, flatShading: true }),
    );
    const shortsWhiteMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7, flatShading: true }),
    );
    const skinMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.7, flatShading: true }),
    );
    const hairMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, flatShading: true }),
    );

    const torsoGeo = this.track(new THREE.BoxGeometry(0.46, 0.56, 0.26));
    const shortsGeo = this.track(new THREE.BoxGeometry(0.42, 0.24, 0.25));
    const headGeo = this.track(new THREE.SphereGeometry(0.18, 8, 8));
    const hairGeo = this.track(new THREE.SphereGeometry(0.19, 8, 6));
    const limbGeo = this.track(new THREE.BoxGeometry(0.14, 0.52, 0.14));
    const legGeo = this.track(new THREE.BoxGeometry(0.16, 0.62, 0.16));

    const playerConfigs: Array<{
      team: 'red' | 'blue';
      role: 'gk' | 'outfield';
      homeX: number;
      homeZ: number;
    }> = [
      // Red team (defending South goal Z=50, attacking North Z=8)
      { team: 'red', role: 'gk', homeX: 32, homeZ: 49.4 },
      { team: 'red', role: 'outfield', homeX: 24, homeZ: 39 },
      { team: 'red', role: 'outfield', homeX: 40, homeZ: 39 },
      { team: 'red', role: 'outfield', homeX: 27, homeZ: 28 },
      { team: 'red', role: 'outfield', homeX: 37, homeZ: 24 },
      // Blue team (defending North goal Z=8, attacking South Z=50)
      { team: 'blue', role: 'gk', homeX: 32, homeZ: 8.6 },
      { team: 'blue', role: 'outfield', homeX: 24, homeZ: 19 },
      { team: 'blue', role: 'outfield', homeX: 40, homeZ: 19 },
      { team: 'blue', role: 'outfield', homeX: 27, homeZ: 31 },
      { team: 'blue', role: 'outfield', homeX: 37, homeZ: 35 },
    ];

    playerConfigs.forEach((cfg, i) => {
      const group = new THREE.Group();
      const jerseyMat =
        cfg.role === 'gk'
          ? cfg.team === 'red'
            ? redGkMat
            : blueGkMat
          : cfg.team === 'red'
            ? redJerseyMat
            : blueJerseyMat;

      const torso = new THREE.Mesh(torsoGeo, jerseyMat);
      torso.position.y = 1.02;
      torso.castShadow = true;

      const shorts = new THREE.Mesh(shortsGeo, shortsWhiteMat);
      shorts.position.y = 0.68;

      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.y = 1.48;
      head.castShadow = true;

      const hair = new THREE.Mesh(hairGeo, hairMat);
      hair.position.set(0, 1.52, -0.02);
      hair.scale.set(1, 0.8, 1);

      const legL = new THREE.Group();
      legL.position.set(-0.11, 0.62, 0);
      const legLMesh = new THREE.Mesh(legGeo, skinMat);
      legLMesh.position.y = -0.31;
      legLMesh.castShadow = true;
      legL.add(legLMesh);

      const legR = new THREE.Group();
      legR.position.set(0.11, 0.62, 0);
      const legRMesh = new THREE.Mesh(legGeo, skinMat);
      legRMesh.position.y = -0.31;
      legRMesh.castShadow = true;
      legR.add(legRMesh);

      const armL = new THREE.Group();
      armL.position.set(-0.31, 1.24, 0);
      const armLMesh = new THREE.Mesh(limbGeo, jerseyMat);
      armLMesh.position.y = -0.24;
      armL.add(armLMesh);

      const armR = new THREE.Group();
      armR.position.set(0.31, 1.24, 0);
      const armRMesh = new THREE.Mesh(limbGeo, jerseyMat);
      armRMesh.position.y = -0.24;
      armR.add(armRMesh);

      group.add(torso, shorts, head, hair, legL, legR, armL, armR);
      group.position.set(cfg.homeX, pitchY, cfg.homeZ);
      this.scene.add(group);

      this.footballPlayers.push({
        group,
        legL,
        legR,
        armL,
        armR,
        team: cfg.team,
        role: cfg.role,
        x: cfg.homeX,
        z: cfg.homeZ,
        vx: 0,
        vz: 0,
        homeX: cfg.homeX,
        homeZ: cfg.homeZ,
        angle: cfg.team === 'red' ? Math.PI : 0,
        stridePhase: i * 1.3,
      });
    });

    // Low-poly white & black-accent soccer ball
    const ballGeo = this.track(new THREE.IcosahedronGeometry(0.32, 1));
    const ballMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.35,
        metalness: 0.05,
        flatShading: true,
      }),
    );
    this.soccerBall = new THREE.Mesh(ballGeo, ballMat);
    this.soccerBall.position.copy(this.ballPos);
    this.soccerBall.castShadow = true;
    this.scene.add(this.soccerBall);
  }

  private buildWalkCharacterAndColliders() {
    this.studentRig = buildStudentCharacter(this.characterPresetId);
    this.studentRig.root.position.copy(this.walkPos);
    this.studentRig.root.rotation.y = this.walkCharYaw;
    this.studentRig.root.visible = false;
    this.scene.add(this.studentRig.root);
    this.disposables.push(this.studentRig);

    const walkableIds = new Set(['R', 'T', 'S', 'O', 'Q', 'FLAGPOLE', 'GATE', 'EAST_GATE', 'BUDDHA', 'LAGOON']);
    for (const b of CAMPUS_BUILDINGS) {
      if (walkableIds.has(b.id)) continue;
      const [bx, , bz] = b.position;
      const [bw, , bd] = b.size;
      const pad = 0.35;
      this.walkColliders.push({
        minX: bx - bw / 2 - pad,
        maxX: bx + bw / 2 + pad,
        minZ: bz - bd / 2 - pad,
        maxZ: bz + bd / 2 + pad,
      });
    }

    // Small pedestal colliders for open landmarks so player can walk around them naturally
    this.walkColliders.push(
      { minX: -32.2, maxX: -27.8, minZ: 88.8, maxZ: 93.2 }, // Q: Phra Witsanukam statue pedestal
      { minX: -15.8, maxX: -12.2, minZ: 51.2, maxZ: 54.8 }, // BUDDHA pedestal
      { minX: 30.2, maxX: 33.8, minZ: -3.2, maxZ: -0.8 }, // FLAGPOLE base
      // Front entrance pillars & signboard plinth
      { minX: -10.3, maxX: -8.1, minZ: 111.9, maxZ: 114.1 }, // Gate West Pillar
      { minX: 4.1, maxX: 6.3, minZ: 111.9, maxZ: 114.1 }, // Gate East Pillar
      { minX: 6.5, maxX: 18.5, minZ: 113.3, maxZ: 114.8 }, // College Signboard plinth
      // Front boundary walls (Z = 113)
      { minX: -68.5, maxX: -9.8, minZ: 112.4, maxZ: 113.6 },
      { minX: 5.8, maxX: 55.2, minZ: 112.4, maxZ: 113.6 },
      { minX: 62.8, maxX: 73.1, minZ: 112.4, maxZ: 113.6 },
      // West, East & North perimeter walls
      { minX: -68.6, maxX: -67.4, minZ: -127.0, maxZ: 113.6 },
      { minX: 72.0, maxX: 73.1, minZ: -127.0, maxZ: 113.6 },
      { minX: -68.6, maxX: 73.1, minZ: -127.1, maxZ: -125.9 },
      // East sliding gate (blocks only when closed)
      { minX: 55.2, maxX: 62.8, minZ: 112.4, maxZ: 113.6, isEastGate: true },
      // Small center tables in C's 2 seating pavilions (leaving their decks walkable)
      { minX: -44.2, maxX: -43.0, minZ: -49.5, maxZ: -48.5 },
      { minX: -33.0, maxX: -31.8, minZ: -49.5, maxZ: -48.5 },
      // C's cast-concrete CONSTRUCTION monument sign plinth along West Lagoon Road edge
      { minX: -24.15, maxX: -22.95, minZ: -57.8, maxZ: -48.0 },
      // Water ponds (Lagoon perimeter footpath around [-17.9..19.9, -98.4..-50.6] stays walkable!)
      { minX: -15.7, maxX: 17.7, minZ: -96.2, maxZ: -52.8 }, // Central Lagoon water
      { minX: 8.2, maxX: 55.8, minZ: 84.2, maxZ: 105.8 }, // Front SE Pond
    );
  }

  private buildFishingSystem() {
    // Two cozy wooden lakeside fishing decks on East & West banks of Central Lagoon (LAGOON)
    const deckWoodMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x9a5b25, roughness: 0.78, metalness: 0.04 }),
    );
    const deckTrimMat = this.track(
      new THREE.MeshStandardMaterial({ color: 0x5c3412, roughness: 0.82, metalness: 0.04 }),
    );
    const buildLakesideDeck = (x: number, z: number) => {
      const deck = new THREE.Group();
      const base = new THREE.Mesh(this.track(new THREE.BoxGeometry(1.35, 0.09, 2.8)), deckTrimMat);
      base.position.y = 0.36;
      base.castShadow = true;
      base.receiveShadow = true;
      deck.add(base);

      // Individual teak slats
      const slatGeo = this.track(new THREE.BoxGeometry(1.28, 0.035, 0.34));
      for (let i = -3; i <= 3; i++) {
        const slat = new THREE.Mesh(slatGeo, deckWoodMat);
        slat.position.set(0, 0.415, i * 0.38);
        slat.receiveShadow = true;
        deck.add(slat);
      }

      // Corner bollards
      const postGeo = this.track(new THREE.CylinderGeometry(0.06, 0.07, 0.38, 8));
      for (const pz of [-1.25, 1.25]) {
        const post = new THREE.Mesh(postGeo, deckTrimMat);
        post.position.set(x > 0 ? 0.56 : -0.56, 0.52, pz);
        post.castShadow = true;
        deck.add(post);
      }

      deck.position.set(x, 0, z);
      this.scene.add(deck);
    };
    buildLakesideDeck(17.35, -73.0);
    buildLakesideDeck(-15.35, -73.0);

    // Tackle bucket beside seated angler
    this.fishingBucketGroup = new THREE.Group();
    const bucketBody = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.22, 0.17, 0.36, 12)),
      this.track(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45, metalness: 0.08 })),
    );
    bucketBody.position.y = 0.18;
    bucketBody.castShadow = true;
    const bucketRim = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.24, 0.23, 0.05, 12)),
      this.track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.05 })),
    );
    bucketRim.position.y = 0.36;
    const bucketWater = new THREE.Mesh(
      this.track(new THREE.CircleGeometry(0.19, 12)),
      this.track(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.25 })),
    );
    bucketWater.rotation.x = -Math.PI / 2;
    bucketWater.position.y = 0.34;
    this.fishingBucketGroup.add(bucketBody, bucketRim, bucketWater);
    this.fishingBucketGroup.visible = false;
    this.scene.add(this.fishingBucketGroup);

    // Classic red-and-white Roblox fishing bobber
    this.fishingBobberGroup = new THREE.Group();
    const bobberTop = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)),
      this.track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.28, metalness: 0.1 })),
    );
    const bobberBot = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)),
      this.track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.08 })),
    );
    const bobberStem = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 6)),
      this.track(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 })),
    );
    bobberStem.position.y = 0.11;
    this.fishingBobberGroup.add(bobberTop, bobberBot, bobberStem);
    this.fishingBobberGroup.visible = false;
    this.scene.add(this.fishingBobberGroup);

    // 3D Fishing line connecting rod tip to bobber
    const linePositions = new Float32Array(6);
    const lineGeo = this.track(new THREE.BufferGeometry());
    this.fishingLineAttr = new THREE.BufferAttribute(linePositions, 3);
    lineGeo.setAttribute('position', this.fishingLineAttr);
    const lineMat = this.track(
      new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.85 }),
    );
    this.fishingLine = new THREE.Line(lineGeo, lineMat);
    this.fishingLine.frustumCulled = false;
    this.fishingLine.visible = false;
    this.scene.add(this.fishingLine);

    // Water ripple ring around bobber
    const rippleGeo = this.track(new THREE.RingGeometry(0.2, 0.36, 18));
    rippleGeo.rotateX(-Math.PI / 2);
    this.fishingRippleMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xf0f9ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.fishingRippleRing = new THREE.Mesh(rippleGeo, this.fishingRippleMat);
    this.fishingRippleRing.visible = false;
    this.scene.add(this.fishingRippleRing);

    // Leaping caught fish mesh (shown during reeling arc!)
    this.caughtFishMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.32,
        metalness: 0.12,
        flatShading: true,
      }),
    );
    this.caughtFishGroup = new THREE.Group();
    const cBodyGeo = this.track(new THREE.ConeGeometry(0.24, 0.72, 7));
    cBodyGeo.rotateX(Math.PI / 2);
    cBodyGeo.scale(0.65, 1.0, 1.0);
    const cBody = new THREE.Mesh(cBodyGeo, this.caughtFishMat);

    const cDorsal = new THREE.Mesh(this.track(new THREE.BoxGeometry(0.04, 0.22, 0.24)), this.caughtFishMat);
    cDorsal.position.set(0, 0.2, -0.04);

    this.caughtFishTailPivot = new THREE.Group();
    this.caughtFishTailPivot.position.set(0, 0, -0.36);
    const cTailGeo = this.track(new THREE.ConeGeometry(0.18, 0.28, 4));
    cTailGeo.rotateX(-Math.PI / 2);
    cTailGeo.scale(0.35, 1.0, 1.0);
    cTailGeo.translate(0, 0, -0.14);
    const cTail = new THREE.Mesh(cTailGeo, this.caughtFishMat);
    this.caughtFishTailPivot.add(cTail);

    this.caughtFishGroup.add(cBody, cDorsal, this.caughtFishTailPivot);
    this.caughtFishGroup.visible = false;
    this.scene.add(this.caughtFishGroup);
  }

  private buildPenaltySystem() {
    // 1. 3D Aim Reticle in goalmouth
    this.penaltyTargetGroup = new THREE.Group();
    const outerRingMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthTest: false,
      }),
    );
    const innerDotMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthTest: false,
      }),
    );
    const outerRing = new THREE.Mesh(this.track(new THREE.RingGeometry(0.3, 0.43, 24)), outerRingMat);
    const innerDot = new THREE.Mesh(this.track(new THREE.CircleGeometry(0.14, 18)), innerDotMat);
    const topArrow = new THREE.Mesh(this.track(new THREE.ConeGeometry(0.14, 0.28, 3)), outerRingMat);
    topArrow.rotation.z = Math.PI;
    topArrow.position.y = 0.62;
    this.penaltyTargetGroup.add(outerRing, innerDot, topArrow);
    this.penaltyTargetGroup.renderOrder = 20;
    this.penaltyTargetGroup.visible = false;
    this.scene.add(this.penaltyTargetGroup);

    // 2. Penalty spot marker ring on grass
    const spotRingGeo = this.track(new THREE.RingGeometry(0.42, 0.56, 24));
    spotRingGeo.rotateX(-Math.PI / 2);
    this.penaltySpotRing = new THREE.Mesh(
      spotRingGeo,
      this.track(
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        }),
      ),
    );
    this.penaltySpotRing.visible = false;
    this.scene.add(this.penaltySpotRing);

    // 3. Celebratory 3D Confetti Burst InstancedMesh (zero GC)
    const confettiGeo = this.track(new THREE.BoxGeometry(0.2, 0.04, 0.14));
    const confettiMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
      }),
    );
    this.goalConfettiInst = new THREE.InstancedMesh(confettiGeo, confettiMat, 56);
    this.goalConfettiInst.frustumCulled = false;
    this.goalConfettiInst.visible = false;
    const palette = [0xfacc15, 0x22c55e, 0x38bdf8, 0xf43f5e, 0xa855f7, 0xffffff];
    for (let i = 0; i < 56; i++) {
      _confettiColor.setHex(palette[i % palette.length]);
      this.goalConfettiInst.setColorAt(i, _confettiColor);
    }
    if (this.goalConfettiInst.instanceColor) {
      this.goalConfettiInst.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.goalConfettiInst);
  }

  private getGroundHeightAt(x: number, z: number): number {
    if (x >= 14 && x <= 50 && z >= 5 && z <= 53) return 0.28; // Football pitch R
    if (x >= 31 && x <= 49 && z >= -112 && z <= -88) return 0.24; // Futsal T
    if (x >= -19.5 && x <= -8.5 && z >= -7 && z <= 15) return 0.2; // Takraw S
    if (x >= -49 && x <= -11 && z >= 79 && z <= 103) return 0.2; // Plaza Q
    if (x >= -17.9 && x <= 19.9 && z >= -98.4 && z <= -50.6) return 0.22; // Lagoon perimeter footpath
    if (
      z >= -50.4 &&
      z <= -47.6 &&
      ((x >= -46.0 && x <= -41.2) || (x >= -34.8 && x <= -30.0))
    ) {
      return 0.22; // C modern seating pavilion decks
    }
    return 0.08;
  }

  private resolveWalkCollisions(x: number, z: number, radius = 0.48): { x: number; z: number } {
    let rx = THREE.MathUtils.clamp(x, -67.2, 71.5);
    let rz = THREE.MathUtils.clamp(z, -125.7, 136);

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.walkColliders.length; i++) {
        const c = this.walkColliders[i];
        if (c.isEastGate && this.eastGateOpen) continue;

        const closestX = THREE.MathUtils.clamp(rx, c.minX, c.maxX);
        const closestZ = THREE.MathUtils.clamp(rz, c.minZ, c.maxZ);
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            // Inside AABB fallback: push out along nearest edge
            const dLeft = Math.abs(rx - c.minX);
            const dRight = Math.abs(c.maxX - rx);
            const dTop = Math.abs(rz - c.minZ);
            const dBot = Math.abs(c.maxZ - rz);
            const m = Math.min(dLeft, dRight, dTop, dBot);
            if (m === dLeft) rx = c.minX - radius;
            else if (m === dRight) rx = c.maxX + radius;
            else if (m === dTop) rz = c.minZ - radius;
            else rz = c.maxZ + radius;
          }
        }
      }
    }

    return { x: rx, z: rz };
  }

  public setWalkMode(enabled: boolean) {
    if (!this.hasWebGL) return;
    if (this.walkMode === enabled) return;

    this.walkMode = enabled;
    this.studentRig.root.visible = enabled;
    this.controls.enabled = !enabled;
    this.walkVel.set(0, 0);
    this.walkJumpHeight = 0;
    this.walkVelY = 0;
    this.walkGrounded = true;
    this.walkJoystick.x = 0;
    this.walkJoystick.y = 0;
    this.walkDragPointerId = null;

    if (!enabled && this.isFishing) {
      this.stopFishing();
    }
    if (!enabled && this.isPenaltyPlaying) {
      this.stopPenaltyGame();
    }

    if (enabled) {
      this.isFlying = false;
      this.builtAssets.adminCutaway?.setFloor(null);
      this.builtAssets.adminCutaway?.setHighlightedRoom(null);

      const safe = this.resolveWalkCollisions(this.walkPos.x, this.walkPos.z);
      this.walkPos.set(safe.x, this.getGroundHeightAt(safe.x, safe.z), safe.z);
      this.studentRig.root.position.copy(this.walkPos);
      this.studentRig.root.rotation.y = this.walkCharYaw;
      this.controls.target.set(this.walkPos.x, this.walkPos.y + 1.55, this.walkPos.z);
      this.nearLagoonCached = this.computeNearLagoon(this.walkPos.x, this.walkPos.z);
      this.emitFishingState();
      this.nearGoalCached = this.computeNearGoal(this.walkPos.x, this.walkPos.z);
      this.emitPenaltyState();
    } else {
      this.nearLagoonCached = false;
      this.emitFishingState();
      this.nearGoalCached = null;
      this.emitPenaltyState();
      this.focusBuilding(null);
    }
  }

  private computeNearLagoon(x: number, z: number): boolean {
    const cx = THREE.MathUtils.clamp(x, LAGOON_CURB.minX, LAGOON_CURB.maxX);
    const cz = THREE.MathUtils.clamp(z, LAGOON_CURB.minZ, LAGOON_CURB.maxZ);
    return Math.hypot(x - cx, z - cz) <= 3.2;
  }

  private emitFishingState() {
    this.callbacks.onFishingChange?.({
      nearLagoon: this.nearLagoonCached,
      isSitting: this.isFishing,
      status: this.fishingStatus,
      caughtCount: this.fishingCaughtCount,
      lastCatch: this.fishingLastCatch,
      missedMessage: this.fishingMissedMessage,
    });
  }

  public startFishing(teleportIfFar = true) {
    if (!this.hasWebGL) return;
    if (!this.walkMode) {
      this.setWalkMode(true);
    }

    const px = this.walkPos.x;
    const pz = this.walkPos.z;
    const cx = THREE.MathUtils.clamp(px, LAGOON_CURB.minX, LAGOON_CURB.maxX);
    const cz = THREE.MathUtils.clamp(pz, LAGOON_CURB.minZ, LAGOON_CURB.maxZ);
    const dist = Math.hypot(px - cx, pz - cz);

    let seatX = 17.35;
    let seatZ = -73.0;
    let exitX = 18.7;
    let exitZ = -73.0;
    let forwardX = -1;
    let forwardZ = 0;

    if (dist <= 3.6) {
      // Find closest curb edge point to current character position
      const dWest = Math.abs(px - LAGOON_CURB.minX);
      const dEast = Math.abs(px - LAGOON_CURB.maxX);
      const dNorth = Math.abs(pz - LAGOON_CURB.minZ);
      const dSouth = Math.abs(pz - LAGOON_CURB.maxZ);
      const minD = Math.min(dWest, dEast, dNorth, dSouth);

      if (minD === dWest) {
        seatX = LAGOON_CURB.minX + 0.35;
        seatZ = THREE.MathUtils.clamp(pz, LAGOON_CURB.minZ + 1.8, LAGOON_CURB.maxZ - 1.8);
        exitX = LAGOON_CURB.minX - 0.85;
        exitZ = seatZ;
        forwardX = 1;
        forwardZ = 0;
      } else if (minD === dEast) {
        seatX = LAGOON_CURB.maxX - 0.35;
        seatZ = THREE.MathUtils.clamp(pz, LAGOON_CURB.minZ + 1.8, LAGOON_CURB.maxZ - 1.8);
        exitX = LAGOON_CURB.maxX + 0.85;
        exitZ = seatZ;
        forwardX = -1;
        forwardZ = 0;
      } else if (minD === dNorth) {
        seatX = THREE.MathUtils.clamp(px, LAGOON_CURB.minX + 1.8, LAGOON_CURB.maxX - 1.8);
        seatZ = LAGOON_CURB.minZ + 0.35;
        exitX = seatX;
        exitZ = LAGOON_CURB.minZ - 0.85;
        forwardX = 0;
        forwardZ = 1;
      } else {
        // South bank: keep clear of LAGOON_SHRINE around X = -2
        let sx = THREE.MathUtils.clamp(px, LAGOON_CURB.minX + 1.8, LAGOON_CURB.maxX - 1.8);
        if (sx >= -5.2 && sx <= 1.2) {
          sx = sx < -2 ? -5.6 : 1.6;
        }
        seatX = sx;
        seatZ = LAGOON_CURB.maxZ - 0.35;
        exitX = sx;
        exitZ = LAGOON_CURB.maxZ + 0.85;
        forwardX = 0;
        forwardZ = -1;
      }
    } else if (!teleportIfFar) {
      return;
    }

    this.isFishing = true;
    this.fishingStatus = 'waiting';
    this.fishingTimer = 2.2 + Math.random() * 2.5;
    this.fishingMissedMessage = null;
    this.nearLagoonCached = true;

    this.walkJumpHeight = 0;
    this.walkVelY = 0;
    this.walkGrounded = true;
    this.walkVel.set(0, 0);
    this.walkPos.set(seatX, 0.38, seatZ);
    this.fishingExitPos.set(exitX, exitZ);

    this.walkCharYaw = Math.atan2(forwardX, forwardZ);
    // Position camera behind & slightly angled to show both sitting angler and water bobber
    this.walkCamYaw = Math.atan2(-forwardX, -forwardZ) + 0.42;
    this.walkCamPitch = 0.3;

    // Place tackle bucket beside the character along the curb tangent
    const sideX = -forwardZ;
    const sideZ = forwardX;
    this.fishingBucketGroup.position.set(seatX + sideX * 0.78, 0.34, seatZ + sideZ * 0.78);
    this.fishingBucketGroup.visible = true;

    // Place bobber out on the pond water surface
    const bx = THREE.MathUtils.clamp(
      seatX + forwardX * 4.1,
      LAGOON_CURB.waterMinX,
      LAGOON_CURB.waterMaxX,
    );
    const bz = THREE.MathUtils.clamp(
      seatZ + forwardZ * 4.1,
      LAGOON_CURB.waterMinZ,
      LAGOON_CURB.waterMaxZ,
    );
    this.fishingBobberBase.set(bx, 0.38, bz);
    this.fishingBobberGroup.position.copy(this.fishingBobberBase);
    this.fishingBobberGroup.visible = true;
    this.fishingLine.visible = true;
    this.fishingRippleRing.visible = true;
    this.caughtFishGroup.visible = false;

    this.studentRig.root.position.copy(this.walkPos);
    this.studentRig.root.rotation.y = this.walkCharYaw;
    this.emitFishingState();
  }

  public stopFishing() {
    if (!this.isFishing) return;
    this.isFishing = false;
    this.fishingStatus = 'idle';
    this.fishingMissedMessage = null;
    this.fishingBucketGroup.visible = false;
    this.fishingBobberGroup.visible = false;
    this.fishingLine.visible = false;
    this.fishingRippleRing.visible = false;
    this.caughtFishGroup.visible = false;

    const safe = this.resolveWalkCollisions(this.fishingExitPos.x, this.fishingExitPos.y);
    this.walkPos.set(safe.x, this.getGroundHeightAt(safe.x, safe.z), safe.z);
    this.walkVel.set(0, 0);
    this.studentRig.root.position.copy(this.walkPos);
    this.nearLagoonCached = this.computeNearLagoon(safe.x, safe.z);
    this.emitFishingState();
  }

  public reelFishing() {
    if (!this.hasWebGL || !this.walkMode || !this.isFishing) return;
    if (this.fishingStatus === 'biting') {
      // Pick weighted random fish from Sukhothai pond pool
      let totalWeight = 0;
      for (const sp of FISH_SPECIES_POOL) totalWeight += sp.weight;
      let roll = Math.random() * totalWeight;
      let picked = FISH_SPECIES_POOL[0];
      for (const sp of FISH_SPECIES_POOL) {
        roll -= sp.weight;
        if (roll <= 0) {
          picked = sp;
          break;
        }
      }
      const sizeCm = Math.round(
        picked.minCm + Math.random() * (picked.maxCm - picked.minCm),
      );
      this.fishingPendingCatch = {
        nameTh: picked.nameTh,
        sizeCm,
        rarity: picked.rarity,
        colorHex: picked.colorHex,
      };
      this.fishingCaughtCount += 1;
      this.fishingMissedMessage = null;
      this.fishingStatus = 'reeling';
      this.fishingTimer = 0.72;
      this.caughtFishMat.color.setHex(picked.colorHex);
      const scaleSize = THREE.MathUtils.clamp(0.65 + (sizeCm - 18) / 65, 0.65, 1.55);
      this.caughtFishGroup.scale.setScalar(scaleSize);
      this.caughtFishGroup.visible = true;
      this.emitFishingState();
    } else if (this.fishingStatus === 'waiting') {
      this.fishingMissedMessage = 'ยังไม่มีปลากินเบ็ด รอให้ทุ่นกระตุกก่อนนะ';
      this.fishingTimer = 2.0 + Math.random() * 2.2;
      this.emitFishingState();
    }
  }

  public setStudentGender(gender: StudentGender) {
    this.studentGender = gender;
    const match = STUDENT_CHARACTER_PRESETS.find((p) => p.id === this.characterPresetId);
    if (!match || match.gender !== gender) {
      this.characterPresetId = gender === 'female' ? 'female_1' : 'male_1';
    }
    this.studentRig?.setPresetId(this.characterPresetId);
  }

  public setStudentCharacter(presetId: string) {
    const preset = STUDENT_CHARACTER_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      this.characterPresetId = preset.id;
      this.studentGender = preset.gender;
      this.studentRig?.setPresetId(preset.id);
    }
  }

  private computeNearGoal(x: number, z: number): PenaltyGoalSide | null {
    if (x >= 21 && x <= 43 && z >= 4.5 && z <= 21.0) return 'north';
    if (x >= 21 && x <= 43 && z >= 37.0 && z <= 53.5) return 'south';
    return null;
  }

  private emitPenaltyState() {
    this.callbacks.onPenaltyChange?.({
      nearGoal: this.nearGoalCached,
      isPlaying: this.isPenaltyPlaying,
      goalSide: this.penaltyGoalSide,
      status: this.penaltyStatus,
      aimNormalized: this.penaltyAimNormalized,
      goalsScored: this.penaltyGoalsScored,
      attempts: this.penaltyAttempts,
      streak: this.penaltyStreak,
      lastOutcomeMessage: this.penaltyLastOutcomeMessage,
    });
  }

  private resetPenaltyRound() {
    const isNorth = this.penaltyGoalSide === 'north';
    const spotZ = isNorth ? 16.0 : 42.0;
    const kickerZ = isNorth ? 17.6 : 40.4;
    const gkZ = isNorth ? 8.2 : 49.8;
    const goalLineZ = isNorth ? 7.2 : 50.8;

    this.penaltyStatus = 'ready';
    this.penaltyTimer = 0;
    this.penaltyGkX = 32;
    this.penaltyGkDiveSide = 0;

    this.ballPos.set(32, 0.6, spotZ);
    this.ballVel.set(0, 0, 0);
    if (this.soccerBall) {
      this.soccerBall.position.copy(this.ballPos);
      this.soccerBall.rotation.set(0, 0, 0);
    }

    this.walkJumpHeight = 0;
    this.walkVelY = 0;
    this.walkGrounded = true;
    this.walkVel.set(0, 0);
    this.walkPos.set(32, 0.28, kickerZ);
    this.walkCharYaw = isNorth ? Math.PI : 0;
    this.walkCamYaw = isNorth ? 0 : Math.PI;
    this.walkCamPitch = 0.22;

    if (this.studentRig) {
      this.studentRig.root.position.copy(this.walkPos);
      this.studentRig.root.rotation.y = this.walkCharYaw;
    }

    const defendingTeam = isNorth ? 'blue' : 'red';
    for (const p of this.footballPlayers) {
      if (p.role === 'gk' && p.team === defendingTeam) {
        p.group.visible = true;
        p.x = 32;
        p.z = gkZ;
        p.angle = isNorth ? 0 : Math.PI;
        p.group.position.set(32, 0.28, gkZ);
        p.group.rotation.set(0, p.angle, 0);
      } else {
        p.group.visible = false;
      }
    }

    this.penaltySpotRing.position.set(32, 0.295, spotZ);
    this.penaltySpotRing.visible = true;

    const dirSign = isNorth ? 1 : -1;
    const targetX = 32 + dirSign * this.penaltyAimNormalized * 2.85;
    const targetY = 1.0 + Math.abs(this.penaltyAimNormalized) * 0.48;
    this.penaltyTargetGroup.position.set(targetX, targetY, goalLineZ + (isNorth ? 0.12 : -0.12));
    this.penaltyTargetGroup.visible = true;

    this.emitPenaltyState();
  }

  public startPenaltyGame(goalSide?: PenaltyGoalSide) {
    if (!this.hasWebGL) return;
    if (this.isFishing) {
      this.stopFishing();
    }
    if (!this.walkMode) {
      this.setWalkMode(true);
    }

    const chosenSide: PenaltyGoalSide =
      goalSide ?? this.nearGoalCached ?? (this.walkPos.z > 29 ? 'south' : 'north');

    this.isPenaltyPlaying = true;
    this.penaltyGoalSide = chosenSide;
    this.penaltyLastOutcomeMessage = null;
    this.penaltyExitPos.set(32, chosenSide === 'north' ? 20.5 : 37.5);
    this.nearGoalCached = chosenSide;
    this.resetPenaltyRound();
  }

  public stopPenaltyGame() {
    if (!this.isPenaltyPlaying) return;
    this.isPenaltyPlaying = false;
    this.penaltyStatus = 'idle';
    this.penaltyLastOutcomeMessage = null;
    this.penaltyTargetGroup.visible = false;
    this.penaltySpotRing.visible = false;

    for (const p of this.footballPlayers) {
      p.group.visible = true;
      p.x = p.homeX;
      p.z = p.homeZ;
      p.vx = 0;
      p.vz = 0;
      p.group.position.set(p.homeX, 0.28, p.homeZ);
      p.group.rotation.set(0, p.angle, 0);
      p.armL.rotation.set(0, 0, 0);
      p.armR.rotation.set(0, 0, 0);
      p.legL.rotation.set(0, 0, 0);
      p.legR.rotation.set(0, 0, 0);
    }

    this.ballPos.set(32, 0.6, 29);
    this.ballVel.set(2.5, 2.0, -3.2);
    if (this.soccerBall) {
      this.soccerBall.position.copy(this.ballPos);
    }

    const safe = this.resolveWalkCollisions(this.penaltyExitPos.x, this.penaltyExitPos.y);
    this.walkPos.set(safe.x, this.getGroundHeightAt(safe.x, safe.z), safe.z);
    this.walkVel.set(0, 0);
    this.studentRig?.root.position.copy(this.walkPos);
    this.nearGoalCached = this.computeNearGoal(safe.x, safe.z);
    this.emitPenaltyState();
  }

  public setPenaltyAim(aim: number) {
    this.penaltyAimNormalized = THREE.MathUtils.clamp(aim, -1, 1);
    if (this.isPenaltyPlaying && this.penaltyStatus === 'ready') {
      const isNorth = this.penaltyGoalSide === 'north';
      const dirSign = isNorth ? 1 : -1;
      const goalLineZ = isNorth ? 7.2 : 50.8;
      const targetX = 32 + dirSign * this.penaltyAimNormalized * 2.85;
      const targetY = 1.0 + Math.abs(this.penaltyAimNormalized) * 0.48;
      this.penaltyTargetGroup.position.set(targetX, targetY, goalLineZ + (isNorth ? 0.12 : -0.12));
    }
    this.emitPenaltyState();
  }

  public shootPenalty() {
    if (!this.hasWebGL || !this.walkMode || !this.isPenaltyPlaying) return;
    if (
      this.penaltyStatus === 'goal' ||
      this.penaltyStatus === 'saved' ||
      this.penaltyStatus === 'missed'
    ) {
      this.penaltyLastOutcomeMessage = null;
      this.resetPenaltyRound();
      return;
    }
    if (this.penaltyStatus !== 'ready') return;

    this.penaltyStatus = 'windup';
    this.penaltyTimer = 0.16;
    this.penaltyLastOutcomeMessage = null;
    this.penaltyTargetGroup.visible = false;
    this.emitPenaltyState();
  }

  private launchPenaltyBall() {
    const isNorth = this.penaltyGoalSide === 'north';
    const dirSign = isNorth ? 1 : -1;
    const targetX = 32 + dirSign * this.penaltyAimNormalized * 2.85;
    const targetY = 1.0 + Math.abs(this.penaltyAimNormalized) * 0.48;
    const goalLineZ = isNorth ? 7.2 : 50.8;

    const flightT = 0.56;
    this.ballVel.x = (targetX - this.ballPos.x) / flightT;
    this.ballVel.z = (goalLineZ - this.ballPos.z) / flightT;
    this.ballVel.y = (targetY - this.ballPos.y + 0.5 * 14.0 * flightT * flightT) / flightT;

    // Goalkeeper dives with realistic balance: corner shots reward good aim!
    const aimZone: -1 | 0 | 1 =
      this.penaltyAimNormalized < -0.32 ? -1 : this.penaltyAimNormalized > 0.32 ? 1 : 0;
    const aimWorldSide = (aimZone * dirSign) as -1 | 0 | 1;
    const r = Math.random();
    if (aimWorldSide === 0) {
      this.penaltyGkDiveSide = r < 0.48 ? 0 : r < 0.74 ? -1 : 1;
    } else {
      this.penaltyGkDiveSide = r < 0.28 ? aimWorldSide : r < 0.6 ? 0 : (-aimWorldSide as -1 | 1);
    }

    this.penaltyStatus = 'flight';
    this.penaltyTimer = 0;
    this.emitPenaltyState();
  }

  private spawnGoalConfetti(cx: number, cy: number, cz: number) {
    this.confettiActive = true;
    this.confettiAge = 0;
    this.goalConfettiInst.visible = true;
    for (let i = 0; i < 56; i++) {
      const idx = i * 3;
      this.confettiPos[idx] = cx + (Math.random() - 0.5) * 4.8;
      this.confettiPos[idx + 1] = cy + (Math.random() - 0.2) * 1.4;
      this.confettiPos[idx + 2] = cz + (Math.random() - 0.5) * 2.2;

      const angle = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 5.2;
      this.confettiVel[idx] = Math.cos(angle) * spd;
      this.confettiVel[idx + 1] = 4.5 + Math.random() * 5.5;
      this.confettiVel[idx + 2] = Math.sin(angle) * spd;

      this.confettiRot[idx] = Math.random() * Math.PI * 2;
      this.confettiRot[idx + 1] = Math.random() * Math.PI * 2;
      this.confettiRot[idx + 2] = Math.random() * Math.PI * 2;
    }
  }

  public triggerWalkJump() {
    if (!this.hasWebGL || !this.walkMode) return;
    if (this.isPenaltyPlaying) {
      this.shootPenalty();
      return;
    }
    if (this.isFishing) {
      if (this.fishingStatus === 'biting') this.reelFishing();
      return;
    }
    if (this.walkGrounded) {
      this.walkVelY = 10.2;
      this.walkGrounded = false;
    }
  }

  public setWalkJoystick(x: number, y: number) {
    this.walkJoystick.x = THREE.MathUtils.clamp(x, -1, 1);
    this.walkJoystick.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setWalkSprinting(sprinting: boolean) {
    this.walkSprinting = sprinting;
  }

  public teleportStudentNearBuilding(id: string | null) {
    if (!this.hasWebGL) return;
    if (this.isFishing) {
      this.stopFishing();
    }
    if (this.isPenaltyPlaying) {
      this.stopPenaltyGame();
    }
    let tx = -2;
    let tz = 102;
    let faceTargetX = -2;
    let faceTargetZ = 70;

    if (id) {
      const b = CAMPUS_BUILDINGS.find((item) => item.id === id);
      if (b) {
        faceTargetX = b.position[0];
        faceTargetZ = b.position[2];

        if (b.id === 'GATE') {
          tx = -2;
          tz = 120;
          faceTargetX = 4;
          faceTargetZ = 113;
        } else if (b.id === 'EAST_GATE') {
          tx = 59;
          tz = 118;
        } else if (b.id === 'LAGOON') {
          tx = 5.5;
          tz = -51.7;
        } else if (b.id === 'LAGOON_SHRINE') {
          tx = -2;
          tz = -46.0;
        } else if (
          b.id === 'BUILDING_MAINT' ||
          b.id === 'ROVER_DEN' ||
          (b.id.startsWith('HOUSE_') && b.position[0] < 0) ||
          b.id === 'TOILET_F' ||
          b.id === 'TOILET_M' ||
          b.id === 'GARAGE_9'
        ) {
          tx = -51.5;
          tz = b.position[2];
        } else if (
          (b.id.startsWith('HOUSE_') && b.position[0] > 0) ||
          b.id === 'MOTO_PARKING' ||
          b.id === 'CAR_CARE'
        ) {
          tx = 59.0;
          tz = b.position[2];
        } else if (b.id === 'SUPPLY') {
          tx = -7.2;
          tz = -22.5;
        } else if (b.id === 'F') {
          tx = 1;
          tz = -101.6;
        } else if (b.id === 'C') {
          // Stand on the West edge of the Central Lagoon looking straight at the CONSTRUCTION sign & pavilions
          tx = -18.8;
          tz = -52.9;
          faceTargetX = -25.0;
          faceTargetZ = -52.9;
        } else if (b.id === 'M_REAR_CARPORT') {
          tx = 34;
          tz = 59.0;
        } else if (b.id === 'Q' || b.id === 'R' || b.id === 'T' || b.id === 'S' || b.id === 'O') {
          tx = b.position[0];
          tz = b.position[2] + Math.min(8, b.size[2] * 0.3);
        } else {
          // Place neatly outside front (+Z) or side toward nearest campus avenue
          const candidateZ = b.position[2] + b.size[2] / 2 + 3.2;
          tx = b.position[0];
          tz = candidateZ > 110 ? b.position[2] - b.size[2] / 2 - 3.2 : candidateZ;
        }
      }
    }

    const safe = this.resolveWalkCollisions(tx, tz);
    this.walkPos.set(safe.x, this.getGroundHeightAt(safe.x, safe.z), safe.z);
    this.walkVel.set(0, 0);
    this.walkJumpHeight = 0;
    this.walkVelY = 0;
    this.walkGrounded = true;

    const lookDx = faceTargetX - this.walkPos.x;
    const lookDz = faceTargetZ - this.walkPos.z;
    if (lookDx * lookDx + lookDz * lookDz > 0.25) {
      this.walkCharYaw = Math.atan2(lookDx, lookDz);
      this.walkCamYaw = Math.atan2(-lookDx, -lookDz);
    } else {
      this.walkCharYaw = Math.PI;
      this.walkCamYaw = 0;
    }

    this.studentRig.root.position.copy(this.walkPos);
    this.studentRig.root.rotation.y = this.walkCharYaw;
  }

  public setTimeOfDay(hours: number) {
    this.targetTimeOfDay = THREE.MathUtils.clamp(hours, 0, 24);
  }

  public setWeather(condition: WeatherCondition, enabled: boolean) {
    this.weatherCondition = condition;
    this.weatherEnabled = enabled;
    if (!enabled || condition !== 'thunderstorm') {
      this.lightningFlash = 0;
      if (this.lightningLight) this.lightningLight.intensity = 0;
      this.lightningBolts.forEach((b) => {
        b.visible = false;
      });
    } else {
      // Trigger an introductory flash soon after switching to thunderstorm
      this.lightningTimer = Math.min(this.lightningTimer, 0.65);
    }
  }

  public setAirQualityPm25(pm25: number) {
    // Clean air <= 25 µg/m³ has zero haze; 25..110 µg/m³ smoothly adds atmospheric dust haze
    this.targetPm25Haze = THREE.MathUtils.clamp((pm25 - 25) / 85, 0, 1);
  }

  public setEastGateOpen(open: boolean) {
    this.eastGateOpen = open;
  }

  public setAdminFloorView(floor: null | 1 | 2 | 3) {
    if (!this.hasWebGL) return;
    this.builtAssets.adminCutaway?.setFloor(floor);

    if (floor !== null) {
      if (this.walkMode) {
        if (this.isFishing) this.stopFishing();
        if (this.isPenaltyPlaying) this.stopPenaltyGame();
        this.walkMode = false;
        this.studentRig.root.visible = false;
        this.controls.enabled = true;
      }
      const b = CAMPUS_BUILDINGS.find((item) => item.id === 'M');
      if (b) {
        const floorLookY = 1.6 + (floor - 1) * 3.3;
        _camTargetLook.set(b.position[0], floorLookY, b.position[2]);
        // Front-facing elevated view (+Z looking -Z) so screen Left-to-Right matches building Left-to-Right
        _camTargetPos.set(b.position[0], 24 + floor * 2.5, b.position[2] + 34);
        this.isFlying = true;
      }
    }
  }

  public setAdminHighlightedRoom(roomId: string | null) {
    if (!this.hasWebGL) return;
    this.builtAssets.adminCutaway?.setHighlightedRoom(roomId);
  }

  public focusBuilding(id: string | null) {
    if (!this.hasWebGL) return;
    if (id !== 'M') {
      this.builtAssets.adminCutaway?.setFloor(null);
      this.builtAssets.adminCutaway?.setHighlightedRoom(null);
    }

    if (this.walkMode) {
      if (id === null) {
        if (this.isFishing) this.stopFishing();
        if (this.isPenaltyPlaying) this.stopPenaltyGame();
        this.walkMode = false;
        this.studentRig.root.visible = false;
        this.controls.enabled = true;
      } else {
        return;
      }
    }

    if (!id) {
      _camTargetPos.set(...CAMPUS_OVERVIEW_CAMERA.position);
      _camTargetLook.set(...CAMPUS_OVERVIEW_CAMERA.target);
      this.isFlying = true;
      return;
    }

    const b: CampusBuilding | undefined = CAMPUS_BUILDINGS.find((item) => item.id === id);
    if (!b) return;

    _camTargetLook.set(b.position[0], 3.5, b.position[2]);
    _camTargetPos.set(
      b.position[0] + b.cameraOffset[0],
      b.position[1] + b.cameraOffset[1],
      b.position[2] + b.cameraOffset[2],
    );
    this.isFlying = true;
  }

  private applyAtmosphere(hours: number) {
    // Compute daylight curve: 6am sunrise -> 12pm noon -> 18pm sunset -> night
    // Map hours to sun angle
    const sunProgress = (hours - 6) / 12; // 0 at 6am, 0.5 at noon, 1 at 6pm
    const sunAngle = sunProgress * Math.PI;
    const elevation = Math.sin(sunAngle); // > 0 during day, <= 0 at night

    // Night factor: 0 in bright day, smoothly ramps to 1 during twilight/night
    const nightFactor = THREE.MathUtils.smoothstep(-elevation, -0.15, 0.25);
    // Sunset warmth factor peaks near elevation ~ 0.15
    const sunsetFactor =
      Math.exp(-Math.pow((elevation - 0.12) / 0.22, 2)) * (1 - nightFactor * 0.65);

    // Sun orbital position
    const sunDist = 170;
    const sunX = Math.cos(sunAngle) * sunDist * 0.85;
    const sunY = Math.max(25, Math.sin(sunAngle) * sunDist);
    const sunZ = 75;
    this.sunLight.position.set(sunX, sunY, sunZ);
    if (this.sunDiscMesh) {
      this.sunDiscMesh.position.set(sunX * 1.85, Math.max(18, Math.sin(sunAngle) * 260), sunZ * 1.4 - 90);
      this.sunDiscMat.opacity =
        (1 - nightFactor) * (1 - this.weatherRainFactor * 0.95) * (0.45 + this.weatherSunFactor * 0.55);
      this.sunDiscMesh.visible = this.sunDiscMat.opacity > 0.03;
    }

    // Sky & Fog color interpolation (blended with overcast / rain / storm / lightning flash)
    _skyColorCurrent.copy(_skyColorDay).lerp(_skyColorSunset, sunsetFactor).lerp(_skyColorNight, nightFactor);
    if (this.weatherRainFactor > 0.01) {
      const overcastTarget =
        nightFactor > 0.55
          ? _skyColorStormNight
          : this.weatherStormFactor > 0.35
            ? _skyColorStorm
            : _skyColorOvercast;
      _skyColorCurrent.lerp(overcastTarget, this.weatherRainFactor * 0.78);
    } else if (this.weatherCloudFactor > 0.5) {
      _skyColorCurrent.lerp(_skyColorOvercast, (this.weatherCloudFactor - 0.5) * 0.25 * (1 - nightFactor));
    }
    if (this.weatherHazeFactor > 0.01 && this.weatherRainFactor < 0.5) {
      _skyColorCurrent.lerp(_skyColorHaze, this.weatherHazeFactor * 0.42 * (1 - nightFactor * 0.6));
    }
    if (this.lightningFlash > 0.01) {
      _skyColorCurrent.lerp(_skyColorFlash, Math.min(0.65, this.lightningFlash * 0.65));
    }

    (this.scene.background as THREE.Color).copy(_skyColorCurrent);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_skyColorCurrent);
      const baseFog = THREE.MathUtils.lerp(0.00108, 0.00185, nightFactor);
      const rainFogBoost = this.weatherRainFactor * 0.0022 + this.weatherStormFactor * 0.0011;
      const hazeFogBoost = this.weatherHazeFactor * 0.00165 * (1 - this.weatherRainFactor * 0.6);
      const sunnyClear = this.weatherSunFactor * 0.00022;
      this.scene.fog.density = Math.max(0.00075, baseFog + rainFogBoost + hazeFogBoost - sunnyClear);
    }

    // Light colors & intensities
    _sunColorCurrent.copy(_sunColorDay).lerp(_sunColorSunset, sunsetFactor).lerp(_sunColorNight, nightFactor);
    if (this.weatherSunFactor > 0.05 && nightFactor < 0.5) {
      _sunColorCurrent.lerp(_sunColorBright, this.weatherSunFactor * 0.45);
    }
    this.sunLight.color.copy(_sunColorCurrent);
    const baseSunIntensity = THREE.MathUtils.lerp(1.9, 0.35, nightFactor);
    const rainDim = 1 - this.weatherRainFactor * 0.56 - this.weatherStormFactor * 0.14;
    const sunBoost = 1 + this.weatherSunFactor * 0.24 * (1 - nightFactor);
    this.sunLight.intensity = baseSunIntensity * rainDim * sunBoost;

    _hemiSkyCurrent.copy(_hemiSkyDay).lerp(_hemiSkyNight, nightFactor);
    if (this.weatherRainFactor > 0.01) {
      _hemiSkyCurrent.lerp(_skyColorOvercast, this.weatherRainFactor * 0.55);
    }
    _hemiGroundCurrent.copy(_hemiGroundDay).lerp(_hemiGroundNight, nightFactor);
    this.hemiLight.color.copy(_hemiSkyCurrent);
    this.hemiLight.groundColor.copy(_hemiGroundCurrent);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.88, 0.28, nightFactor) * (1 - this.weatherRainFactor * 0.2);
    this.fillLight.intensity = THREE.MathUtils.lerp(0.45, 0.2, nightFactor);
    this.scene.environmentIntensity =
      THREE.MathUtils.lerp(0.68, 0.2, nightFactor) * (1 - this.weatherRainFactor * 0.25) +
      this.lightningFlash * 0.35;

    // Wet road / courtyard pavement specular response during rain
    if (this.roadMat) {
      this.roadMat.roughness = THREE.MathUtils.lerp(0.85, 0.24, this.weatherRainFactor);
      this.roadMat.metalness = THREE.MathUtils.lerp(0.0, 0.28, this.weatherRainFactor);
    }
    if (this.campusPadMat) {
      this.campusPadMat.roughness = THREE.MathUtils.lerp(0.9, 0.42, this.weatherRainFactor);
      this.campusPadMat.metalness = THREE.MathUtils.lerp(0.0, 0.14, this.weatherRainFactor);
    }

    // Stars, Moon & Weather Clouds
    const starVis = (1 - this.weatherRainFactor * 0.95) * THREE.MathUtils.clamp((nightFactor - 0.3) * 1.4, 0, 1);
    this.starMat.opacity = starVis;
    (this.moonMesh.material as THREE.MeshBasicMaterial).opacity =
      (1 - this.weatherRainFactor * 0.9) * THREE.MathUtils.clamp((nightFactor - 0.25) * 1.3, 0, 1);

    if (this.cloudMat) {
      this.cloudMat.color
        .copy(_cloudColorWhite)
        .lerp(_cloudColorRain, this.weatherRainFactor * 0.85)
        .lerp(_cloudColorStorm, this.weatherStormFactor * 0.85);
      if (this.lightningFlash > 0.05) {
        this.cloudMat.color.lerp(_skyColorFlash, this.lightningFlash * 0.55);
      }
      const cloudDayOpacity = THREE.MathUtils.clamp(0.18 + this.weatherCloudFactor * 0.8, 0.15, 0.97);
      const cloudNightVis = Math.max(1 - nightFactor * 0.88, this.weatherRainFactor * 0.85);
      this.cloudMat.opacity = cloudDayOpacity * cloudNightVis;
      this.cloudsGroup.visible = this.cloudMat.opacity > 0.04;
    }

    // Building Windows, Street Lamps, Entrance Sign & PointLights glow at night (or in dark storms!)
    const stormDarkness = this.weatherStormFactor * 0.5 + this.weatherRainFactor * 0.2;
    const lampGlow = Math.max(
      THREE.MathUtils.smoothstep(nightFactor, 0.25, 0.75),
      stormDarkness * 0.85,
    );

    this.builtAssets.windowMaterials.forEach((mat) => {
      mat.emissiveIntensity = lampGlow * 1.35;
    });
    this.builtAssets.signMaterials.forEach((mat) => {
      mat.emissiveIntensity = 0.06 + lampGlow * 0.9;
    });

    this.lampBulbMat.emissiveIntensity = lampGlow * 2.4;
    this.lightPoolMat.opacity = lampGlow * 0.65;

    const ptIntensity = lampGlow * 42;
    this.nightPointLights.forEach((pt) => {
      pt.intensity = ptIntensity;
    });
  }

  private updateProjectedLabels() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    for (let i = 0; i < CAMPUS_BUILDINGS.length; i++) {
      const b = CAMPUS_BUILDINGS[i];
      const snap = this.labelSnapshots[i];

      _vec3.set(b.position[0], b.position[1] + b.labelOffsetY, b.position[2]);
      const dist = _vec3.distanceTo(this.camera.position);
      _vec3.project(this.camera);

      const inFront = _vec3.z < 1 && _vec3.z > -1;
      const sx = ((_vec3.x + 1) / 2) * width;
      const sy = ((-_vec3.y + 1) / 2) * height;
      const inBounds = sx > -80 && sx < width + 80 && sy > -40 && sy < height + 40;

      snap.x = sx;
      snap.y = sy;
      snap.visible = inFront && inBounds;
      snap.distance = dist;
    }

    this.callbacks.onUpdateLabels(this.labelSnapshots);
  }

  private bindEvents() {
    if (!this.renderer) return;
    const canvas = this.renderer.domElement;

    const onResize = () => {
      if (this.disposed || !this.renderer) return;
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    const updatePointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (this.walkMode && this.walkDragPointerId === e.pointerId) {
        const dx = e.clientX - this.walkLastDrag.x;
        const dy = e.clientY - this.walkLastDrag.y;
        this.walkLastDrag = { x: e.clientX, y: e.clientY };
        this.walkCamYaw -= dx * 0.0065;
        this.walkCamPitch = THREE.MathUtils.clamp(this.walkCamPitch + dy * 0.005, 0.06, 0.85);
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;

      updatePointer(e);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.builtAssets.hitMeshes, false);
      if (hits.length > 0) {
        const id = hits[0].object.userData.buildingId as string;
        canvas.style.cursor = 'pointer';
        this.callbacks.onHoverBuilding(id);
      } else {
        canvas.style.cursor = 'grab';
        this.callbacks.onHoverBuilding(null);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      if (this.walkMode && this.walkDragPointerId === null) {
        this.walkDragPointerId = e.pointerId;
        this.walkLastDrag = { x: e.clientX, y: e.clientY };
        canvas.style.cursor = 'grabbing';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (this.walkDragPointerId === e.pointerId) {
        this.walkDragPointerId = null;
        canvas.style.cursor = 'grab';
      }

      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (dx * dx + dy * dy > 25) return; // Dragged, not clicked

      updatePointer(e);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.builtAssets.hitMeshes, false);
      if (hits.length > 0) {
        const id = hits[0].object.userData.buildingId as string;
        this.callbacks.onSelectBuilding(id);
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (this.walkDragPointerId === e.pointerId) {
        this.walkDragPointerId = null;
        canvas.style.cursor = 'grab';
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!this.walkMode) return;
      this.walkCamDist = THREE.MathUtils.clamp(this.walkCamDist + e.deltaY * 0.006, 3.8, 14.0);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (
        this.walkMode &&
        (e.code === 'Space' ||
          e.code === 'ArrowUp' ||
          e.code === 'ArrowDown' ||
          e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight')
      ) {
        e.preventDefault();
      }
      if (this.walkMode && e.code === 'Space' && !e.repeat) {
        if (this.isPenaltyPlaying) {
          this.shootPenalty();
        } else if (this.isFishing) {
          this.reelFishing();
        } else {
          this.triggerWalkJump();
        }
      }
      if (this.walkMode && e.code === 'KeyF' && !e.repeat && !this.isPenaltyPlaying) {
        if (this.isFishing) {
          if (this.fishingStatus === 'biting') {
            this.reelFishing();
          } else {
            this.stopFishing();
          }
        } else if (this.nearLagoonCached) {
          this.startFishing(false);
        }
      }
      if (this.walkMode && e.code === 'KeyE' && !e.repeat && !this.isFishing) {
        if (this.isPenaltyPlaying) {
          this.stopPenaltyGame();
        } else if (this.nearGoalCached) {
          this.startPenaltyGame(this.nearGoalCached);
        }
      }
      this.walkKeys[e.code] = true;
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.walkKeys[e.code] = false;
    };

    const onBlur = () => {
      this.walkKeys = {};
      this.walkDragPointerId = null;
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.callbacks.onContextLost?.(true);
    };
    const onContextRestored = () => {
      this.callbacks.onContextLost?.(false);
    };

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            onResize();
          })
        : null;
    ro?.observe(this.container);

    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('wheel', onWheel, { passive: true });
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    this.disposables.push({
      dispose: () => {
        ro?.disconnect();
        window.removeEventListener('resize', onResize);
        document.removeEventListener('fullscreenchange', onResize);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', onBlur);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerCancel);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('webglcontextlost', onContextLost);
        canvas.removeEventListener('webglcontextrestored', onContextRestored);
      },
    });
  }

  private afterDraw(cb: () => void) {
    if (!this.renderer) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.disposed) return;
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed || !this.renderer) return;

    const delta = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.getElapsedTime();

    // Smoothly interpolate time of day & 3D weather atmosphere
    let atmosphereDirty = false;
    if (Math.abs(this.currentTimeOfDay - this.targetTimeOfDay) > 0.005) {
      this.currentTimeOfDay = THREE.MathUtils.damp(
        this.currentTimeOfDay,
        this.targetTimeOfDay,
        7,
        delta,
      );
      atmosphereDirty = true;
    }

    const targetRain =
      this.weatherEnabled && (this.weatherCondition === 'rain' || this.weatherCondition === 'thunderstorm')
        ? 1
        : 0;
    const targetStorm =
      this.weatherEnabled && this.weatherCondition === 'thunderstorm' ? 1 : 0;
    const targetCloud = !this.weatherEnabled
      ? 0.25
      : this.weatherCondition === 'sunny'
        ? 0.14
        : this.weatherCondition === 'partly-cloudy'
          ? 0.72
          : 1.0;
    const targetSunBoost = this.weatherEnabled && this.weatherCondition === 'sunny' ? 1 : 0;
    const targetHaze = this.weatherEnabled ? this.targetPm25Haze : 0;

    if (
      Math.abs(this.weatherRainFactor - targetRain) > 0.003 ||
      Math.abs(this.weatherStormFactor - targetStorm) > 0.003 ||
      Math.abs(this.weatherCloudFactor - targetCloud) > 0.003 ||
      Math.abs(this.weatherSunFactor - targetSunBoost) > 0.003 ||
      Math.abs(this.weatherHazeFactor - targetHaze) > 0.003
    ) {
      this.weatherRainFactor = THREE.MathUtils.damp(this.weatherRainFactor, targetRain, 4.5, delta);
      this.weatherStormFactor = THREE.MathUtils.damp(this.weatherStormFactor, targetStorm, 4.0, delta);
      this.weatherCloudFactor = THREE.MathUtils.damp(this.weatherCloudFactor, targetCloud, 3.8, delta);
      this.weatherSunFactor = THREE.MathUtils.damp(this.weatherSunFactor, targetSunBoost, 4.5, delta);
      this.weatherHazeFactor = THREE.MathUtils.damp(this.weatherHazeFactor, targetHaze, 3.5, delta);
      atmosphereDirty = true;
    }

    // Drift sky clouds
    const windSpeedMult = 1 + this.weatherRainFactor * 1.4 + this.weatherStormFactor * 1.5;
    for (let i = 0; i < this.cloudItems.length; i++) {
      const cl = this.cloudItems[i];
      cl.group.position.x += cl.speed * windSpeedMult * delta;
      cl.group.position.y = cl.baseY + Math.sin(elapsed * 0.4 + i) * 1.1;
      if (cl.group.position.x > 220) cl.group.position.x = -220;
    }

    // Thunderstorm lightning flashes & 3D bolt strikes
    if (this.weatherStormFactor > 0.45 && this.weatherEnabled) {
      this.lightningTimer -= delta;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 3.2 + Math.random() * 4.8;
        this.lightningFlash = 1.0;
        this.activeBoltIdx = Math.floor(Math.random() * this.lightningBolts.length);
        this.callbacks.onThunderFlash?.();
      }
    }
    if (this.lightningFlash > 0.003) {
      this.lightningFlash = Math.max(0, this.lightningFlash - delta * 3.4);
      const flicker =
        this.lightningFlash > 0.65
          ? 1.0
          : this.lightningFlash > 0.45
            ? 0.25
            : this.lightningFlash > 0.25
              ? 0.85
              : this.lightningFlash * 1.8;
      this.lightningLight.intensity = flicker * 4.5;
      this.lightningBolts.forEach((bolt, idx) => {
        const show = idx === this.activeBoltIdx && this.lightningFlash > 0.35;
        bolt.visible = show;
        (bolt.material as THREE.LineBasicMaterial).opacity = show ? flicker : 0;
      });
      atmosphereDirty = true;
    } else if (this.lightningLight.intensity > 0) {
      this.lightningLight.intensity = 0;
      this.lightningBolts.forEach((b) => {
        b.visible = false;
      });
      atmosphereDirty = true;
    }

    // Animate 3D falling rain & ground splash rings
    if (this.weatherRainFactor > 0.01) {
      this.rainInst.visible = true;
      this.splashInst.visible = true;
      const activeCount = Math.floor(
        THREE.MathUtils.lerp(600, 1000, this.weatherStormFactor) * this.weatherRainFactor,
      );
      this.rainInst.count = activeCount;
      this.rainMat.opacity = 0.48 * this.weatherRainFactor;

      const windTilt = 0.08 + this.weatherStormFactor * 0.14;
      const windPushX = (3.5 + this.weatherStormFactor * 6.5) * delta;
      const cx = this.controls.target.x;
      const cz = this.controls.target.z;

      for (let i = 0; i < activeCount; i++) {
        const idx = i * 4;
        let rx = this.rainData[idx] + windPushX;
        let ry = this.rainData[idx + 1] - this.rainData[idx + 3] * (1 + this.weatherStormFactor * 0.28) * delta;
        let rz = this.rainData[idx + 2];

        if (ry < 0.2) {
          ry = 56 + Math.random() * 10;
          rx = cx + (Math.random() - 0.5) * 170;
          rz = cz + (Math.random() - 0.5) * 170;
        }
        if (rx - cx > 90) rx -= 180;
        if (rx - cx < -90) rx += 180;
        if (rz - cz > 90) rz -= 180;
        if (rz - cz < -90) rz += 180;

        this.rainData[idx] = rx;
        this.rainData[idx + 1] = ry;
        this.rainData[idx + 2] = rz;

        _weatherDummy.position.set(rx, ry, rz);
        _weatherDummy.rotation.set(0, 0, windTilt);
        _weatherDummy.scale.set(1, 1 + this.weatherStormFactor * 0.3, 1);
        _weatherDummy.updateMatrix();
        this.rainInst.setMatrixAt(i, _weatherDummy.matrix);
      }
      this.rainInst.instanceMatrix.needsUpdate = true;

      // Splash rings on ground
      const splashCount = Math.floor(64 * this.weatherRainFactor);
      this.splashInst.count = splashCount;
      this.splashMat.opacity = 0.42 * this.weatherRainFactor;
      for (let i = 0; i < splashCount; i++) {
        const idx = i * 4;
        let age = this.splashData[idx + 2] + this.splashData[idx + 3] * delta;
        if (age >= 1) {
          age -= 1;
          this.splashData[idx] = cx + (Math.random() - 0.5) * 110;
          this.splashData[idx + 1] = cz + (Math.random() - 0.5) * 110;
        }
        this.splashData[idx + 2] = age;
        const sc = 0.4 + age * 2.1;
        _weatherDummy.position.set(this.splashData[idx], 0.25, this.splashData[idx + 1]);
        _weatherDummy.rotation.set(0, 0, 0);
        _weatherDummy.scale.set(sc, 1, sc);
        _weatherDummy.updateMatrix();
        this.splashInst.setMatrixAt(i, _weatherDummy.matrix);
      }
      this.splashInst.instanceMatrix.needsUpdate = true;
    } else {
      if (this.rainInst.visible) this.rainInst.visible = false;
      if (this.splashInst.visible) this.splashInst.visible = false;
    }

    if (atmosphereDirty) {
      this.applyAtmosphere(this.currentTimeOfDay);
    }

    // Smooth camera flight
    if (this.isFlying) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.5, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.5, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.5, delta);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _camTargetLook.x, 5.2, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _camTargetLook.y, 5.2, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _camTargetLook.z, 5.2, delta);

      if (
        this.camera.position.distanceTo(_camTargetPos) < 0.35 &&
        this.controls.target.distanceTo(_camTargetLook) < 0.25
      ) {
        this.isFlying = false;
      }
    }

    // Animate highway cars
    for (const c of this.cars) {
      c.group.position.x += c.speed * c.dir * delta;
      if (c.dir === 1 && c.group.position.x > 165) c.group.position.x = -165;
      if (c.dir === -1 && c.group.position.x < -165) c.group.position.x = 165;
    }

    // Gentle flag wave
    if (this.builtAssets.flagMesh) {
      this.builtAssets.flagMesh.rotation.y = Math.sin(elapsed * 4.5) * 0.16;
    }

    // Smoothly slide the right-side emergency/event steel gate along its rail
    if (this.builtAssets.slidingGateLeaf) {
      const targetGateX = this.eastGateOpen ? -6.6 : 0;
      this.builtAssets.slidingGateLeaf.position.x = THREE.MathUtils.damp(
        this.builtAssets.slidingGateLeaf.position.x,
        targetGateX,
        5,
        delta,
      );
    }

    // Gentle water shimmer
    if (this.frontPondMesh) {
      this.frontPondMesh.position.y = 0.38 + Math.sin(elapsed * 1.8) * 0.03;
    }
    this.builtAssets.waterMeshes.forEach((wm) => {
      wm.position.y = 0.38 + Math.cos(elapsed * 1.6) * 0.03;
    });

    // Intermittent random swimming fish in both ponds
    for (const f of this.pondFish) {
      f.timer -= delta;
      if (f.state === 'hidden') {
        if (f.timer <= 0) {
          f.state = 'swimming';
          f.duration = 3.5 + Math.random() * 5.0;
          f.timer = f.duration;
          f.x = f.pondCenterX + (Math.random() * 2 - 1) * (f.halfW * 0.8);
          f.z = f.pondCenterZ + (Math.random() * 2 - 1) * (f.halfD * 0.8);
          f.angle = Math.random() * Math.PI * 2;
          f.turnRate = (Math.random() - 0.5) * 1.1;
          f.speed = 2.1 + Math.random() * 1.9;
          f.rippleProgress = 0;
          f.group.visible = true;
          f.ripple.visible = true;
        }
      } else {
        if (f.timer <= 0) {
          f.state = 'hidden';
          f.timer = 2.0 + Math.random() * 6.5;
          f.group.visible = false;
          f.ripple.visible = false;
        } else {
          // Random slight meander & gentle boundary steering inside pond
          f.angle += f.turnRate * delta;
          if (Math.random() < delta * 0.6) {
            f.turnRate = (Math.random() - 0.5) * 1.2;
          }
          f.x += Math.sin(f.angle) * f.speed * delta;
          f.z += Math.cos(f.angle) * f.speed * delta;

          const dx = f.x - f.pondCenterX;
          const dz = f.z - f.pondCenterZ;
          if (Math.abs(dx) > f.halfW || Math.abs(dz) > f.halfD) {
            const backAngle = Math.atan2(-dx, -dz);
            f.angle = backAngle + (Math.random() - 0.5) * 0.5;
            f.x = THREE.MathUtils.clamp(f.x, f.pondCenterX - f.halfW, f.pondCenterX + f.halfW);
            f.z = THREE.MathUtils.clamp(f.z, f.pondCenterZ - f.halfD, f.pondCenterZ + f.halfD);
          }

          // Smooth surface rise & dive envelope
          const progress = 1 - f.timer / f.duration;
          const envelope = Math.min(1, Math.min(progress * 5, (1 - progress) * 5));
          const y = 0.08 + envelope * 0.36 + Math.sin(elapsed * 5 + f.phase) * 0.03;

          f.group.position.set(f.x, y, f.z);
          f.group.rotation.y = f.angle;
          f.tailPivot.rotation.y = Math.sin(elapsed * 14 + f.phase) * 0.45;

          // Expanding surface ripple ring
          f.rippleProgress = (f.rippleProgress + delta * 0.85) % 1;
          const rScale = 0.8 + f.rippleProgress * 2.2;
          f.ripple.position.set(f.x, 0.42, f.z);
          f.ripple.scale.setScalar(rScale);
          f.rippleMat.opacity = (1 - f.rippleProgress) * 0.55 * envelope;
        }
      }
    }

    // Animate 3D celebratory confetti particles when active
    if (this.confettiActive) {
      this.confettiAge += delta;
      if (this.confettiAge >= 2.25) {
        this.confettiActive = false;
        this.goalConfettiInst.visible = false;
      } else {
        for (let i = 0; i < 56; i++) {
          const idx = i * 3;
          this.confettiVel[idx + 1] -= 11.5 * delta;
          this.confettiPos[idx] += this.confettiVel[idx] * delta;
          this.confettiPos[idx + 1] = Math.max(
            0.32,
            this.confettiPos[idx + 1] + this.confettiVel[idx + 1] * delta,
          );
          this.confettiPos[idx + 2] += this.confettiVel[idx + 2] * delta;
          this.confettiRot[idx] += delta * 6.5;
          this.confettiRot[idx + 1] += delta * 5.2;

          const fadeScale = this.confettiAge > 1.7 ? Math.max(0.05, (2.25 - this.confettiAge) / 0.55) : 1;
          _confettiDummy.position.set(
            this.confettiPos[idx],
            this.confettiPos[idx + 1],
            this.confettiPos[idx + 2],
          );
          _confettiDummy.rotation.set(
            this.confettiRot[idx],
            this.confettiRot[idx + 1],
            this.confettiRot[idx + 2],
          );
          _confettiDummy.scale.setScalar(fadeScale);
          _confettiDummy.updateMatrix();
          this.goalConfettiInst.setMatrixAt(i, _confettiDummy.matrix);
        }
        this.goalConfettiInst.instanceMatrix.needsUpdate = true;
      }
    }

    // Animate Football: either Penalty Shootout Mini-Game OR 5v5 Match
    if (this.isPenaltyPlaying && this.soccerBall) {
      const isNorth = this.penaltyGoalSide === 'north';
      const defendingTeam = isNorth ? 'blue' : 'red';
      const gk = this.footballPlayers.find((p) => p.role === 'gk' && p.team === defendingTeam);
      const gkZ = isNorth ? 8.2 : 49.8;
      const goalLineZ = isNorth ? 7.2 : 50.8;
      const pitchY = 0.28;

      if (this.penaltyStatus === 'ready') {
        const dirSign = isNorth ? 1 : -1;
        const targetX = 32 + dirSign * this.penaltyAimNormalized * 2.85;
        const targetY = 1.0 + Math.abs(this.penaltyAimNormalized) * 0.48;
        this.penaltyTargetGroup.position.set(targetX, targetY, goalLineZ + (isNorth ? 0.12 : -0.12));
        this.penaltyTargetGroup.scale.setScalar(1 + Math.sin(elapsed * 5.5) * 0.08);
        this.penaltyTargetGroup.visible = true;

        if (gk) {
          this.penaltyGkX = 32 + Math.sin(elapsed * 2.6) * 0.65;
          gk.group.position.set(this.penaltyGkX, pitchY + Math.abs(Math.sin(elapsed * 5.2)) * 0.04, gkZ);
          gk.group.rotation.set(0, isNorth ? 0 : Math.PI, 0);
          gk.armL.rotation.set(-0.35, 0, -0.75);
          gk.armR.rotation.set(-0.35, 0, 0.75);
          gk.legL.rotation.set(0, 0, 0);
          gk.legR.rotation.set(0, 0, 0);
        }
      } else if (this.penaltyStatus === 'windup') {
        this.penaltyTimer -= delta;
        if (this.penaltyTimer <= 0) {
          this.launchPenaltyBall();
        }
      } else if (this.penaltyStatus === 'flight') {
        this.penaltyTimer += delta;
        this.ballPos.x += this.ballVel.x * delta;
        this.ballPos.z += this.ballVel.z * delta;
        this.ballVel.y -= 14.0 * delta;
        this.ballPos.y += this.ballVel.y * delta;
        if (this.ballPos.y < pitchY + 0.32) {
          this.ballPos.y = pitchY + 0.32;
          this.ballVel.y = Math.abs(this.ballVel.y) * 0.4;
        }
        this.soccerBall.position.copy(this.ballPos);
        this.soccerBall.rotation.x += this.ballVel.z * delta * 2.0;
        this.soccerBall.rotation.z -= this.ballVel.x * delta * 2.0;

        if (gk) {
          const gkTargetX = 32 + this.penaltyGkDiveSide * 2.18;
          this.penaltyGkX = THREE.MathUtils.damp(this.penaltyGkX, gkTargetX, 8.5, delta);
          const diveLean = this.penaltyGkDiveSide !== 0 ? (isNorth ? -1 : 1) * this.penaltyGkDiveSide * 0.85 : 0;
          const diveHop =
            this.penaltyGkDiveSide !== 0 ? Math.sin(Math.min(1, this.penaltyTimer / 0.55) * Math.PI) * 0.42 : 0;
          gk.group.position.set(this.penaltyGkX, pitchY + diveHop, gkZ);
          gk.group.rotation.z = THREE.MathUtils.damp(gk.group.rotation.z, diveLean, 12, delta);
          gk.armL.rotation.set(-1.35, 0, -0.55);
          gk.armR.rotation.set(-1.35, 0, 0.55);
        }

        const crossedGoalLine = isNorth ? this.ballPos.z <= goalLineZ + 0.18 : this.ballPos.z >= goalLineZ - 0.18;
        if (crossedGoalLine || this.penaltyTimer > 1.35) {
          const savedByGk =
            Math.abs(this.ballPos.x - this.penaltyGkX) < 0.94 && this.ballPos.y < 1.96;
          const insideGoal = Math.abs(this.ballPos.x - 32) < 3.05 && this.ballPos.y < 2.3;

          if (savedByGk) {
            this.penaltyStatus = 'saved';
            this.penaltyAttempts += 1;
            this.penaltyStreak = 0;
            this.penaltyLastOutcomeMessage = 'ผู้รักษาประตูเซฟไว้ได้! ลองเลือกมุมยิงใหม่ดูนะ';
            this.ballVel.z = -this.ballVel.z * 0.42;
            this.ballVel.x += (this.ballPos.x - this.penaltyGkX) * 4.5;
            this.ballVel.y = 3.2;
          } else if (insideGoal) {
            this.penaltyStatus = 'goal';
            this.penaltyGoalsScored += 1;
            this.penaltyAttempts += 1;
            this.penaltyStreak += 1;
            this.penaltyLastOutcomeMessage =
              this.penaltyStreak >= 2
                ? `ยิงเข้าประตู! ยินดีด้วย! (ยิงเข้าติดกัน ${this.penaltyStreak} ลูก)`
                : 'ยิงเข้าประตู! ยินดีด้วย!';
            this.ballVel.z *= 0.12;
            this.ballVel.x *= 0.22;
            this.ballVel.y = -1.2;
            this.spawnGoalConfetti(32, 2.35, goalLineZ);
          } else {
            this.penaltyStatus = 'missed';
            this.penaltyAttempts += 1;
            this.penaltyStreak = 0;
            this.penaltyLastOutcomeMessage = 'ลูกเฉียดเสาออกข้าง! เล็งมุมใหม่แล้วลองยิงอีกครั้ง';
            this.ballVel.z = -this.ballVel.z * 0.35;
          }
          this.penaltyTimer = 2.25;
          this.emitPenaltyState();
        }
      } else if (
        this.penaltyStatus === 'goal' ||
        this.penaltyStatus === 'saved' ||
        this.penaltyStatus === 'missed'
      ) {
        // Post-shot ball settle & GK recovery
        this.ballPos.x += this.ballVel.x * delta;
        this.ballPos.z += this.ballVel.z * delta;
        this.ballVel.y -= 16.0 * delta;
        this.ballPos.y += this.ballVel.y * delta;
        if (this.ballPos.y < pitchY + 0.32) {
          this.ballPos.y = pitchY + 0.32;
          this.ballVel.y = Math.abs(this.ballVel.y) > 0.8 ? -this.ballVel.y * 0.42 : 0;
        }
        const dampGrass = Math.pow(0.25, delta);
        this.ballVel.x *= dampGrass;
        this.ballVel.z *= dampGrass;
        this.ballPos.x = THREE.MathUtils.clamp(this.ballPos.x, 18, 46);
        this.ballPos.z = THREE.MathUtils.clamp(this.ballPos.z, 5.7, 52.3);
        this.soccerBall.position.copy(this.ballPos);

        if (gk) {
          gk.group.position.y = THREE.MathUtils.damp(gk.group.position.y, pitchY, 8, delta);
          gk.group.rotation.z = THREE.MathUtils.damp(gk.group.rotation.z, 0, 7, delta);
        }

        this.penaltyTimer -= delta;
        if (this.penaltyTimer <= 0) {
          this.resetPenaltyRound();
        }
      }
    } else if (this.footballPlayers.length > 0 && this.soccerBall) {
      // Normal 5v5 Football Match on Field R (center [32, 0, 29])
      const pitchY = 0.28;
      const minX = 16.5;
      const maxX = 47.5;
      const minZ = 8.4;
      const maxZ = 49.6;

      this.ballKickCooldown = Math.max(0, this.ballKickCooldown - delta);

      // Update soccer ball physics (ground friction + gravity bounce)
      this.ballPos.x += this.ballVel.x * delta;
      this.ballPos.z += this.ballVel.z * delta;
      this.ballVel.y -= 18.0 * delta;
      this.ballPos.y += this.ballVel.y * delta;

      if (this.ballPos.y < pitchY + 0.32) {
        this.ballPos.y = pitchY + 0.32;
        this.ballVel.y = Math.abs(this.ballVel.y) > 1.2 ? -this.ballVel.y * 0.52 : 0;
      }

      const grassDrag = Math.pow(0.42, delta);
      this.ballVel.x *= grassDrag;
      this.ballVel.z *= grassDrag;

      // Keep ball strictly inside touchlines & goal lines
      if (this.ballPos.x < minX) {
        this.ballPos.x = minX;
        this.ballVel.x = Math.abs(this.ballVel.x) * 0.75 + 1.5;
      } else if (this.ballPos.x > maxX) {
        this.ballPos.x = maxX;
        this.ballVel.x = -Math.abs(this.ballVel.x) * 0.75 - 1.5;
      }
      if (this.ballPos.z < minZ) {
        this.ballPos.z = minZ;
        this.ballVel.z = Math.abs(this.ballVel.z) * 0.75 + 2.0;
      } else if (this.ballPos.z > maxZ) {
        this.ballPos.z = maxZ;
        this.ballVel.z = -Math.abs(this.ballVel.z) * 0.75 - 2.0;
      }

      this.soccerBall.position.copy(this.ballPos);
      this.soccerBall.rotation.x += this.ballVel.z * delta * 1.4;
      this.soccerBall.rotation.z -= this.ballVel.x * delta * 1.4;

      // Pick 1 closest outfield chaser per team
      let redChaser: FootballPlayer | null = null;
      let blueChaser: FootballPlayer | null = null;
      let bestRedDist = Infinity;
      let bestBlueDist = Infinity;

      for (const p of this.footballPlayers) {
        if (p.role === 'gk') continue;
        const d2 = (p.x - this.ballPos.x) ** 2 + (p.z - this.ballPos.z) ** 2;
        if (p.team === 'red' && d2 < bestRedDist) {
          bestRedDist = d2;
          redChaser = p;
        } else if (p.team === 'blue' && d2 < bestBlueDist) {
          bestBlueDist = d2;
          blueChaser = p;
        }
      }

      for (let i = 0; i < this.footballPlayers.length; i++) {
        const p = this.footballPlayers[i];
        let targetX = p.homeX;
        let targetZ = p.homeZ;
        let maxSpeed = 4.6;

        if (p.role === 'gk') {
          targetX = THREE.MathUtils.clamp(this.ballPos.x, 29.0, 35.0);
          targetZ = p.homeZ;
          maxSpeed = 5.2;
        } else if (p === redChaser || p === blueChaser) {
          targetX = this.ballPos.x;
          targetZ = this.ballPos.z;
          maxSpeed = 7.6;
        } else {
          // Support teammates jog around tactical formation shifted toward ball
          targetX = THREE.MathUtils.clamp(
            p.homeX + (this.ballPos.x - 32) * 0.35 + Math.sin(elapsed * 0.9 + p.stridePhase) * 2.2,
            minX + 1.5,
            maxX - 1.5,
          );
          targetZ = THREE.MathUtils.clamp(
            p.homeZ + (this.ballPos.z - 29) * 0.32 + Math.cos(elapsed * 0.8 + p.stridePhase) * 2.5,
            minZ + 2.5,
            maxZ - 2.5,
          );
        }

        const dx = targetX - p.x;
        const dz = targetZ - p.z;
        const dist = Math.hypot(dx, dz);

        const desiredVx = dist > 0.25 ? (dx / dist) * Math.min(maxSpeed, dist * 3.5) : 0;
        const desiredVz = dist > 0.25 ? (dz / dist) * Math.min(maxSpeed, dist * 3.5) : 0;
        p.vx = THREE.MathUtils.damp(p.vx, desiredVx, 6.5, delta);
        p.vz = THREE.MathUtils.damp(p.vz, desiredVz, 6.5, delta);

        p.x = THREE.MathUtils.clamp(p.x + p.vx * delta, minX, maxX);
        p.z = THREE.MathUtils.clamp(p.z + p.vz * delta, minZ, maxZ);

        const speed = Math.hypot(p.vx, p.vz);
        if (speed > 0.3) {
          const targetAngle = Math.atan2(p.vx, p.vz);
          const diff = Math.atan2(Math.sin(targetAngle - p.angle), Math.cos(targetAngle - p.angle));
          p.angle += diff * Math.min(1, delta * 9);
        } else if (p.role === 'gk') {
          const lookBall = Math.atan2(this.ballPos.x - p.x, this.ballPos.z - p.z);
          p.angle = lookBall;
        }

        // Kick / pass logic when player reaches the ball
        const distToBall = Math.hypot(this.ballPos.x - p.x, this.ballPos.z - p.z);
        if (this.ballKickCooldown <= 0 && distToBall < (p.role === 'gk' ? 2.1 : 1.35)) {
          this.ballKickCooldown = 0.42;
          let kickTargetX = 32 + (Math.random() - 0.5) * 14;
          let kickTargetZ = p.team === 'red' ? 9.5 + Math.random() * 14 : 48.5 - Math.random() * 14;

          if (p.role === 'outfield' && Math.random() < 0.6) {
            const mates = this.footballPlayers.filter(
              (m) => m !== p && m.team === p.team && m.role === 'outfield',
            );
            const mate = mates[Math.floor(Math.random() * mates.length)];
            if (mate) {
              kickTargetX = mate.x + (Math.random() - 0.5) * 3;
              kickTargetZ = mate.z + (p.team === 'red' ? -4 : 4);
            }
          } else if (p.role === 'outfield') {
            // Shoot toward opponent goal!
            kickTargetX = 32 + (Math.random() - 0.5) * 5.2;
            kickTargetZ = p.team === 'red' ? 8.4 : 49.6;
          }

          const kx = kickTargetX - this.ballPos.x;
          const kz = kickTargetZ - this.ballPos.z;
          const kLen = Math.max(0.1, Math.hypot(kx, kz));
          const kickPower = p.role === 'gk' ? 14.5 : 10.5 + Math.random() * 4.5;
          this.ballVel.x = (kx / kLen) * kickPower;
          this.ballVel.z = (kz / kLen) * kickPower;
          this.ballVel.y = 3.2 + Math.random() * 2.8;
        }

        // Stride leg/arm swing & vertical run bounce
        p.stridePhase += delta * (2.5 + speed * 2.2);
        const swing = Math.min(1, speed / 4.5) * 0.72 * Math.sin(p.stridePhase);
        p.legL.rotation.x = swing;
        p.legR.rotation.x = -swing;
        p.armL.rotation.x = -swing * 0.85;
        p.armR.rotation.x = swing * 0.85;

        const bounce = Math.min(1, speed / 5.0) * Math.abs(Math.sin(p.stridePhase)) * 0.09;
        p.group.position.set(p.x, pitchY + bounce, p.z);
        p.group.rotation.y = p.angle;
      }
    }

    // Third-person walking student movement & smooth chase camera
    if (this.walkMode && this.studentRig) {
      const keyForward =
        (this.walkKeys['KeyW'] || this.walkKeys['ArrowUp'] ? 1 : 0) -
        (this.walkKeys['KeyS'] || this.walkKeys['ArrowDown'] ? 1 : 0);
      const keyRight =
        (this.walkKeys['KeyD'] || this.walkKeys['ArrowRight'] ? 1 : 0) -
        (this.walkKeys['KeyA'] || this.walkKeys['ArrowLeft'] ? 1 : 0);

      let inputX = keyRight + this.walkJoystick.x;
      let inputY = keyForward + this.walkJoystick.y;
      const mag = Math.hypot(inputX, inputY);
      if (mag > 1) {
        inputX /= mag;
        inputY /= mag;
      }

      const sinCam = Math.sin(this.walkCamYaw);
      const cosCam = Math.cos(this.walkCamYaw);

      if (this.isFishing) {
        // Pressing any directional key or moving joystick stands the angler back up smoothly
        if (mag > 0.25) {
          this.stopFishing();
        } else {
          this.fishingTimer -= delta;

          if (this.fishingStatus === 'waiting') {
            if (this.fishingTimer <= 0) {
              this.fishingStatus = 'biting';
              this.fishingTimer = 2.8;
              this.fishingMissedMessage = null;
              this.emitFishingState();
            }
          } else if (this.fishingStatus === 'biting') {
            if (this.fishingTimer <= 0) {
              this.fishingStatus = 'waiting';
              this.fishingTimer = 2.2 + Math.random() * 2.4;
              this.fishingMissedMessage = 'ปลาหลุดไปแล้ว! รอจังหวะถัดไปนะ';
              this.emitFishingState();
            }
          } else if (this.fishingStatus === 'reeling') {
            if (this.fishingTimer <= 0) {
              this.fishingStatus = 'caught';
              this.fishingLastCatch = this.fishingPendingCatch;
              this.fishingPendingCatch = null;
              this.fishingTimer = 2.4;
              this.caughtFishGroup.visible = false;
              this.emitFishingState();
            }
          } else if (this.fishingStatus === 'caught') {
            if (this.fishingTimer <= 0) {
              this.fishingStatus = 'waiting';
              this.fishingTimer = 2.4 + Math.random() * 2.6;
              this.emitFishingState();
            }
          }

          // Animate 3D bobber & water ripple
          if (this.fishingStatus === 'biting') {
            const plunge = Math.abs(Math.sin(elapsed * 22)) * 0.1;
            this.fishingBobberGroup.position.set(
              this.fishingBobberBase.x + Math.sin(elapsed * 30) * 0.09,
              0.27 + plunge,
              this.fishingBobberBase.z + Math.cos(elapsed * 26) * 0.09,
            );
            const rp = (elapsed * 2.4) % 1;
            this.fishingRippleRing.position.set(
              this.fishingBobberBase.x,
              0.4,
              this.fishingBobberBase.z,
            );
            this.fishingRippleRing.scale.setScalar(0.9 + rp * 2.4);
            this.fishingRippleMat.opacity = (1 - rp) * 0.72;
          } else if (this.fishingStatus === 'reeling') {
            const prog = THREE.MathUtils.clamp(1 - this.fishingTimer / 0.72, 0, 1);
            const arcY = Math.sin(prog * Math.PI) * 2.2;
            const fx = THREE.MathUtils.lerp(this.fishingBobberBase.x, this.walkPos.x, prog);
            const fz = THREE.MathUtils.lerp(this.fishingBobberBase.z, this.walkPos.z, prog);
            const fy = THREE.MathUtils.lerp(0.35, 1.35, prog) + arcY;
            this.caughtFishGroup.position.set(fx, fy, fz);
            this.caughtFishGroup.rotation.y = Math.atan2(
              this.walkPos.x - this.fishingBobberBase.x,
              this.walkPos.z - this.fishingBobberBase.z,
            );
            this.caughtFishGroup.rotation.x = Math.cos(prog * Math.PI) * -0.7;
            this.caughtFishTailPivot.rotation.y = Math.sin(elapsed * 28) * 0.5;
            this.fishingBobberGroup.position.set(fx, fy + 0.25, fz);
            this.fishingRippleMat.opacity = 0;
          } else {
            this.fishingBobberGroup.position.set(
              this.fishingBobberBase.x,
              0.38 + Math.sin(elapsed * 2.8) * 0.024,
              this.fishingBobberBase.z,
            );
            const rp = (elapsed * 0.65) % 1;
            this.fishingRippleRing.position.set(
              this.fishingBobberBase.x,
              0.395,
              this.fishingBobberBase.z,
            );
            this.fishingRippleRing.scale.setScalar(0.6 + rp * 1.3);
            this.fishingRippleMat.opacity = (1 - rp) * 0.36;
          }

          const pose: FishingPose =
            this.fishingStatus === 'reeling' || this.fishingStatus === 'caught'
              ? 'reeling'
              : this.fishingStatus === 'biting'
                ? 'biting'
                : 'waiting';

          this.studentRig.root.position.copy(this.walkPos);
          this.studentRig.root.rotation.y = this.walkCharYaw;
          this.studentRig.animate(elapsed, 0, 10.6, false, 0, 0, pose);

          // Update fishing line from live rod tip to bobber
          this.studentRig.getFishingRodTipWorldPos(_rodTipVec);
          this.fishingLineAttr.setXYZ(0, _rodTipVec.x, _rodTipVec.y, _rodTipVec.z);
          this.fishingLineAttr.setXYZ(
            1,
            this.fishingBobberGroup.position.x,
            this.fishingBobberGroup.position.y + 0.16,
            this.fishingBobberGroup.position.z,
          );
          this.fishingLineAttr.needsUpdate = true;

          // Smooth camera around seated lakeside angler
          const horizDist = Math.cos(this.walkCamPitch) * this.walkCamDist;
          const vertDist = Math.sin(this.walkCamPitch) * this.walkCamDist;
          _walkCamIdealLook.set(this.walkPos.x, this.walkPos.y + 0.95, this.walkPos.z);
          _walkCamIdealPos.set(
            this.walkPos.x + sinCam * horizDist,
            Math.max(this.walkPos.y + 0.7, this.walkPos.y + 1.0 + vertDist),
            this.walkPos.z + cosCam * horizDist,
          );

          this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _walkCamIdealPos.x, 7.5, delta);
          this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _walkCamIdealPos.y, 7.5, delta);
          this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _walkCamIdealPos.z, 7.5, delta);
          this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _walkCamIdealLook.x, 10, delta);
          this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _walkCamIdealLook.y, 10, delta);
          this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _walkCamIdealLook.z, 10, delta);
          this.camera.lookAt(this.controls.target);
        }
      }

      if (this.isPenaltyPlaying) {
        if (this.penaltyStatus === 'ready') {
          const aimInput = keyRight + this.walkJoystick.x;
          if (Math.abs(aimInput) > 0.05) {
            this.setPenaltyAim(this.penaltyAimNormalized + aimInput * 1.45 * delta);
          }
        }

        const isNorth = this.penaltyGoalSide === 'north';
        const goalLineZ = isNorth ? 7.2 : 50.8;
        const penaltyPose: PenaltyActionPose =
          this.penaltyStatus === 'windup'
            ? 'windup'
            : this.penaltyStatus === 'flight'
              ? 'followthrough'
              : this.penaltyStatus === 'goal'
                ? 'celebrate'
                : 'ready';

        this.studentRig.root.position.copy(this.walkPos);
        this.studentRig.root.rotation.y = this.walkCharYaw;
        this.studentRig.animate(elapsed, 0, 10.6, false, 0, 0, 'none', penaltyPose);

        // Elevated behind-the-kicker penalty shootout camera looking cleanly at ball, GK, and goal
        const camBackZ = isNorth ? this.walkPos.z + 6.4 : this.walkPos.z - 6.4;
        _walkCamIdealPos.set(
          this.walkPos.x + Math.sin(this.walkCamYaw) * 1.8,
          3.35 + (this.walkCamPitch - 0.22) * 2.5,
          camBackZ,
        );
        _walkCamIdealLook.set(32, 1.45, goalLineZ);

        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _walkCamIdealPos.x, 7.5, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _walkCamIdealPos.y, 7.5, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _walkCamIdealPos.z, 7.5, delta);
        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _walkCamIdealLook.x, 9, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _walkCamIdealLook.y, 9, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _walkCamIdealLook.z, 9, delta);
        this.camera.lookAt(this.controls.target);
      } else if (!this.isFishing) {
        const isSprinting =
          this.walkSprinting ||
          Boolean(this.walkKeys['ShiftLeft'] || this.walkKeys['ShiftRight']) ||
          mag > 0.88;
        const topSpeed = isSprinting ? 10.6 : 5.8;

        // Camera forward horizontal vector = (-sinCam, -cosCam); right vector = (cosCam, -sinCam)
        const moveX = inputY * -sinCam + inputX * cosCam;
        const moveZ = inputY * -cosCam + inputX * -sinCam;

        const desiredVx = moveX * topSpeed;
        const desiredVz = moveZ * topSpeed;
        this.walkVel.x = THREE.MathUtils.damp(this.walkVel.x, desiredVx, 11, delta);
        this.walkVel.y = THREE.MathUtils.damp(this.walkVel.y, desiredVz, 11, delta);

        const nextX = this.walkPos.x + this.walkVel.x * delta;
        const nextZ = this.walkPos.z + this.walkVel.y * delta;
        const resolved = this.resolveWalkCollisions(nextX, nextZ);

        // Jump physics (Spacebar / touch jump button)
        if (this.walkKeys['Space'] && this.walkGrounded) {
          this.walkVelY = 10.2;
          this.walkGrounded = false;
        }
        if (!this.walkGrounded || this.walkJumpHeight > 0) {
          this.walkVelY -= 26.0 * delta;
          this.walkJumpHeight += this.walkVelY * delta;
          if (this.walkJumpHeight <= 0) {
            this.walkJumpHeight = 0;
            this.walkVelY = 0;
            this.walkGrounded = true;
          }
        }

        const groundY = this.getGroundHeightAt(resolved.x, resolved.z);
        this.walkPos.x = resolved.x;
        this.walkPos.z = resolved.z;
        this.walkPos.y = groundY + this.walkJumpHeight;

        const moveSpeed = Math.hypot(this.walkVel.x, this.walkVel.y);
        if (moveSpeed > 0.22) {
          const targetCharYaw = Math.atan2(this.walkVel.x, this.walkVel.y);
          const yawDiff = Math.atan2(
            Math.sin(targetCharYaw - this.walkCharYaw),
            Math.cos(targetCharYaw - this.walkCharYaw),
          );
          this.walkCharYaw += yawDiff * Math.min(1, delta * 12);
        }

        const nearNow = this.computeNearLagoon(resolved.x, resolved.z);
        if (nearNow !== this.nearLagoonCached) {
          this.nearLagoonCached = nearNow;
          this.emitFishingState();
        }

        const nearGoalNow = this.computeNearGoal(resolved.x, resolved.z);
        if (nearGoalNow !== this.nearGoalCached) {
          this.nearGoalCached = nearGoalNow;
          this.emitPenaltyState();
        }

        this.studentRig.root.position.copy(this.walkPos);
        this.studentRig.root.rotation.y = this.walkCharYaw;
        this.studentRig.animate(
          elapsed,
          moveSpeed,
          10.6,
          !this.walkGrounded,
          this.walkVelY,
          this.walkJumpHeight,
          'none',
        );

        // Update 3rd-person follow camera smoothly (tracks jump softly without jarring bobbing)
        const horizDist = Math.cos(this.walkCamPitch) * this.walkCamDist;
        const vertDist = Math.sin(this.walkCamPitch) * this.walkCamDist;
        const camFollowY = groundY + this.walkJumpHeight * 0.65;

        _walkCamIdealLook.set(this.walkPos.x, camFollowY + 1.55, this.walkPos.z);
        _walkCamIdealPos.set(
          this.walkPos.x + sinCam * horizDist,
          Math.max(camFollowY + 0.65, camFollowY + 1.4 + vertDist),
          this.walkPos.z + cosCam * horizDist,
        );

        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _walkCamIdealPos.x, 8.5, delta);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _walkCamIdealPos.y, 8.5, delta);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _walkCamIdealPos.z, 8.5, delta);

        this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _walkCamIdealLook.x, 12, delta);
        this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _walkCamIdealLook.y, 12, delta);
        this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _walkCamIdealLook.z, 12, delta);
        this.camera.lookAt(this.controls.target);
      }
    } else {
      this.controls.update();
    }

    this.updateCompassHeading();
    this.renderer.render(this.scene, this.camera);
    this.updateProjectedLabels();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    if (!this.hasWebGL) return;

    this.controls?.dispose();
    this.envRenderTarget?.dispose();

    for (const item of this.disposables) {
      item.dispose();
    }
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentNode === this.container) {
        this.container.removeChild(this.renderer.domElement);
      }
      this.renderer = null;
    }
  }
}
