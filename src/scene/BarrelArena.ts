import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import RAPIER from '@dimforge/rapier3d-compat';
import { CharacterPresetId, HoleState, SwordId } from '../types/game';
import { SWORD_MAP } from '../data/swords';
import { createSwordMesh } from './swordFactory';
import { createSurrealCharacter, SurrealCharacterRig } from './characterFactory';
import {
  createForgedIronBump,
  createSkyDomeTexture,
  createStageFloorTexture,
  createWoodTextures,
} from './textures';
import { soundEngine } from '../audio/soundEngine';

let rapierInitPromise: Promise<void> | null = null;
function ensureRapierInit(): Promise<void> {
  if (!rapierInitPromise) {
    rapierInitPromise = RAPIER.init();
  }
  return rapierInitPromise;
}

function barrelRadiusAtY(y: number): number {
  const norm = Math.max(-1, Math.min(1, y / 1.075));
  return 1.08 - 0.16 * norm * norm;
}

/**
 * Creates a smooth curved 3D wooden barrel stave geometry spanning an angular slice,
 * positioned in local coordinates relative to the stave's radial midpoint so it detaches cleanly as a physics body!
 */
function createCurvedStaveGeometry(sliceAngle: number): THREE.BufferGeometry {
  const rows = 10;
  const cols = 4;
  const thickness = 0.14;
  const yMin = -1.06;
  const yMax = 1.06;
  const halfSlice = sliceAngle * 0.49; // tiny crisp bevel seam between adjacent staves!
  const midR = 1.0;

  // Build front outer curved surface + inner surface + side/top/bottom caps cleanly via closed Lathe-like profile?
  // Even cleaner: THREE.LatheGeometry for outer curved arc + inner curved arc merged? Actually LatheGeometry creates
  // a single smooth curved shell; building a custom curved solid prism with outer & inner vertices is tiny & watertight!
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const gridOuter: number[][] = [];
  const gridInner: number[][] = [];
  let vertIdx = 0;

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = THREE.MathUtils.lerp(yMin, yMax, v);
    const outerR = barrelRadiusAtY(y) + thickness * 0.5;
    const innerR = outerR - thickness;
    const rowOut: number[] = [];
    const rowIn: number[] = [];

    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const a = THREE.MathUtils.lerp(-halfSlice, halfSlice, u);
      const sa = Math.sin(a);
      const ca = Math.cos(a);

      // Outer vertex (shifted by -midR in Z so stave origin sits nicely on barrel circumference!)
      positions.push(sa * outerR, y, ca * outerR - midR);
      uvs.push(u, v);
      rowOut.push(vertIdx++);

      // Inner vertex
      positions.push(sa * innerR, y, ca * innerR - midR);
      uvs.push(u, v);
      rowIn.push(vertIdx++);
    }
    gridOuter.push(rowOut);
    gridInner.push(rowIn);
  }

  // Outer curved face (CCW outward)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = gridOuter[r][c];
      const b = gridOuter[r][c + 1];
      const d = gridOuter[r + 1][c];
      const e = gridOuter[r + 1][c + 1];
      indices.push(a, b, e, a, e, d);
    }
  }
  // Inner curved face (CCW inward)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = gridInner[r][c];
      const b = gridInner[r][c + 1];
      const d = gridInner[r + 1][c];
      const e = gridInner[r + 1][c + 1];
      indices.push(a, e, b, a, d, e);
    }
  }
  // Left & right side walls
  for (let r = 0; r < rows; r++) {
    // Left (c = 0)
    indices.push(gridInner[r][0], gridOuter[r][0], gridOuter[r + 1][0]);
    indices.push(gridInner[r][0], gridOuter[r + 1][0], gridInner[r + 1][0]);
    // Right (c = cols)
    indices.push(gridOuter[r][cols], gridInner[r][cols], gridInner[r + 1][cols]);
    indices.push(gridOuter[r][cols], gridInner[r + 1][cols], gridOuter[r + 1][cols]);
  }
  // Top & bottom caps
  for (let c = 0; c < cols; c++) {
    // Top (r = rows)
    indices.push(gridOuter[rows][c], gridOuter[rows][c + 1], gridInner[rows][c + 1]);
    indices.push(gridOuter[rows][c], gridInner[rows][c + 1], gridInner[rows][c]);
    // Bottom (r = 0)
    indices.push(gridInner[0][c], gridInner[0][c + 1], gridOuter[0][c + 1]);
    indices.push(gridInner[0][c], gridOuter[0][c + 1], gridOuter[0][c]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth curved arc band geometry for iron hoops & top wooden barrel rim!
 */
function createCurvedArcBandGeometry(
  innerR: number,
  outerR: number,
  height: number,
  arcAngle: number
): THREE.BufferGeometry {
  const segs = 6;
  const halfH = height * 0.5;
  const halfA = arcAngle * 0.495;
  const midR = (innerR + outerR) * 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let v = 0;

  // For each angular column, create 4 corners: topOut, botOut, topIn, botIn
  const cols: [number, number, number, number][] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = THREE.MathUtils.lerp(-halfA, halfA, u);
    const sa = Math.sin(a);
    const ca = Math.cos(a);

    const tOut = v++;
    positions.push(sa * outerR, halfH, ca * outerR - midR);
    uvs.push(u, 1);
    const bOut = v++;
    positions.push(sa * outerR, -halfH, ca * outerR - midR);
    uvs.push(u, 0);
    const tIn = v++;
    positions.push(sa * innerR, halfH, ca * innerR - midR);
    uvs.push(u, 1);
    const bIn = v++;
    positions.push(sa * innerR, -halfH, ca * innerR - midR);
    uvs.push(u, 0);
    cols.push([tOut, bOut, tIn, bIn]);
  }

  for (let i = 0; i < segs; i++) {
    const [tO0, bO0, tI0, bI0] = cols[i];
    const [tO1, bO1, tI1, bI1] = cols[i + 1];
    // Outer face
    indices.push(bO0, bO1, tO1, bO0, tO1, tO0);
    // Inner face
    indices.push(bI1, bI0, tI0, bI1, tI0, tI1);
    // Top face
    indices.push(tO0, tO1, tI1, tO0, tI1, tI0);
    // Bottom face
    indices.push(bI0, bI1, bO1, bI0, bO1, bO0);
  }
  // End caps
  const [tO0, bO0, tI0, bI0] = cols[0];
  indices.push(bI0, bO0, tO0, bI0, tO0, tI0);
  const [tOn, bOn, tIn, bIn] = cols[segs];
  indices.push(bOn, bIn, tIn, bOn, tIn, tOn);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface HoleVisual {
  index: number;
  anchor: THREE.Group;
  hitMesh: THREE.Mesh;
  rimMesh: THREE.Mesh;
  guideGlowMesh: THREE.Mesh;
  reticleMesh: THREE.Mesh;
  stabbedSword: THREE.Group | null;
}

interface DynamicBodyEntry {
  mesh: THREE.Object3D;
  body: RAPIER.RigidBody;
  isCharHead?: boolean;
  isRagdollPart?: boolean;
  lastBounceSoundAt: number;
}

interface ParticleEntry {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  scaleStart: number;
  scaleEnd: number;
}

interface ShockwaveEntry {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface AmbientMote {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  speed: number;
}

export interface BarrelArenaCallbacks {
  onSelectHole: (holeIndex: number) => void;
  onCameraSplat: () => void;
  onStabAnimComplete: (holeIndex: number, isBomb: boolean, didFeint: boolean) => void;
}

export interface ArenaSetupParams {
  holes: HoleState[];
  swordId: SwordId;
  characterId: CharacterPresetId;
  customPhotoDataUrl: string | null;
}

export class BarrelArena {
  private container: HTMLElement;
  private callbacks: BarrelArenaCallbacks;

  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRenderTarget: THREE.WebGLRenderTarget;
  private baseCameraPos = new THREE.Vector3(0, 1.55, 7.35);
  private cameraLookTarget = new THREE.Vector3(0, 0.42, 0);
  private baseFov = 46;

  // Live Setup Preview mode
  private previewMode = true;
  private previewBlend = 1; // 1 = setup top preview, 0 = full gameplay framing
  private previewShowcaseSword: THREE.Group | null = null;

  // Explosion zoom-out & cinematic orbit + safe-stab punch
  private explosionZoom = 0;
  private explosionOrbitAngle = 0;
  private safeZoomPunch = 0;
  private archFlare = 0;
  private lightPillarMesh: THREE.Mesh | null = null;
  private lightPillarOpacity = 0;

  // Lights & bright party scenery
  private rimLightLeft: THREE.PointLight;
  private rimLightRight: THREE.PointLight;
  private topSpot: THREE.SpotLight;
  private flashLight: THREE.PointLight;
  private holeLeakLight: THREE.PointLight;
  private stageArches: THREE.Mesh[] = [];
  private ambientMotes: AmbientMote[] = [];
  private skyDomeMat: THREE.MeshBasicMaterial;
  private skyTexNormal: THREE.CanvasTexture;
  private skyTexHot: THREE.CanvasTexture;
  private skyIsHot = false;

  // Shared PBR wood/iron textures & curved geometries
  private woodTextures: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture };
  private ironBump: THREE.CanvasTexture;
  private curvedStaveGeo: THREE.BufferGeometry;
  private curvedHoopTopGeo: THREE.BufferGeometry;
  private curvedRimGeo: THREE.BufferGeometry;

  // Barrel & spring physics rig
  private barrelRig = new THREE.Group();
  private barrelSpinGroup = new THREE.Group();
  private barrelIntactGroup = new THREE.Group();
  private holesGroup = new THREE.Group();
  private barrelStaves: { mesh: THREE.Object3D; localPos: THREE.Vector3; angle: number }[] = [];
  private barrelHoops: { mesh: THREE.Object3D; localPos: THREE.Vector3; angle: number }[] = [];
  private barrelRimChunks: { mesh: THREE.Object3D; angle: number }[] = [];

  // Holes & swords
  private holeVisuals: HoleVisual[] = [];
  private swordId: SwordId = 'pirate';
  private activePlayerColor = '#ff477e';
  private selectedHoleIndex: number | null = null;
  private previewSword: THREE.Group | null = null;
  private pushProgress = 0;
  private peakPushDuringHold = 0;
  private pushSparkAccum = 0;

  // Character & Expressive Timers
  private characterRig: SurrealCharacterRig | null = null;
  private customImageCache: { url: string | null; img: HTMLImageElement | null } = { url: null, img: null };
  private relievedTimer = 0; // Tease-release ("寸止め") relief!
  private smugTimer = 0; // Post-SAFE cheeky taunt!
  private headLookYaw = 0;
  private headLookPitch = 0;

  // Spring recoil state
  private barrelYaw = 0;
  private barrelYawVel = 0;
  private targetBarrelYaw: number | null = null;
  private tiltX = 0;
  private tiltZ = 0;
  private tiltVelX = 0;
  private tiltVelZ = 0;
  private bounceY = 0;
  private bounceVelY = 0;

  // Tension & Juice state
  private tension = 0;
  private cameraTrauma = 0;
  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private flashIntensity = 0;
  private emberAccum = 0;

  // Active stab animation state
  private activeStab:
    | {
        holeIndex: number;
        isBomb: boolean;
        feint: boolean;
        nextCombo: number;
        elapsed: number;
        stage: 'slam' | 'feint_wobble' | 'done';
        feintTriggeredAudio: boolean;
      }
    | null = null;

  // Rapier3D physics explosion state
  private rapierReady = false;
  private physicsWorld: RAPIER.World | null = null;
  private dynamicBodies: DynamicBodyEntry[] = [];
  private debrisGroup = new THREE.Group();
  private hasExploded = false;
  private cameraSplatted = false;

  // Particles & Shockwaves
  private particles: ParticleEntry[] = [];
  private shockwaves: ShockwaveEntry[] = [];
  private fxGroup = new THREE.Group();
  private sharedBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  private sharedSphereGeo = new THREE.SphereGeometry(0.5, 10, 10);
  private sharedDiscGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.25, 12);

  // Pointer interaction state
  private interactionEnabled = true;
  private isDragging = false;
  private pointerDownPos = { x: 0, y: 0 };
  private lastPointerX = 0;
  private totalPointerDist = 0;
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();

  // Loop
  private rafId = 0;
  private lastFrameTime = 0;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: BarrelArenaCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    container.appendChild(this.renderer.domElement);

    // Scene + Studio PMREM Reflections
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x2a1454);
    this.scene.fog = new THREE.FogExp2(0x3a1c68, 0.02);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRenderTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    // Shared PBR textures & smooth curved barrel geometries
    this.woodTextures = createWoodTextures();
    this.ironBump = createForgedIronBump();
    this.curvedStaveGeo = createCurvedStaveGeometry((Math.PI * 2) / 16);
    const hoopR = barrelRadiusAtY(0.86) + 0.072;
    this.curvedHoopTopGeo = createCurvedArcBandGeometry(hoopR - 0.055, hoopR + 0.045, 0.17, (Math.PI * 2) / 8);
    this.curvedRimGeo = createCurvedArcBandGeometry(0.82, 1.03, 0.14, (Math.PI * 2) / 8);

    this.skyTexNormal = createSkyDomeTexture(0);
    this.skyTexHot = createSkyDomeTexture(0.9);
    this.skyDomeMat = new THREE.MeshBasicMaterial({
      map: this.skyTexNormal,
      side: THREE.BackSide,
      fog: false,
    });

    // Camera
    this.camera = new THREE.PerspectiveCamera(this.baseFov, w / Math.max(1, h), 0.1, 90);
    this.camera.position.copy(this.baseCameraPos);
    this.camera.lookAt(this.cameraLookTarget);

    // True HDR Post-Processing Composer with selective UnrealBloomPass!
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
      0.38, // crisp neon glow
      0.42, // radius
      1.15 // >1.0 threshold: diffuse skin/faces/photos NEVER bloom or wash out!
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Balanced studio 3-point + party lighting (vivid colors, zero white blowout!)
    const hemi = new THREE.HemisphereLight(0xf6ecff, 0x3f2066, 0.72);
    this.scene.add(hemi);

    const keyDir = new THREE.DirectionalLight(0xfff4e0, 0.92);
    keyDir.position.set(3.5, 8.0, 6.0);
    keyDir.castShadow = true;
    keyDir.shadow.mapSize.set(1024, 1024);
    keyDir.shadow.camera.near = 1;
    keyDir.shadow.camera.far = 24;
    keyDir.shadow.camera.left = -6;
    keyDir.shadow.camera.right = 6;
    keyDir.shadow.camera.top = 6;
    keyDir.shadow.camera.bottom = -6;
    keyDir.shadow.bias = -0.0008;
    this.scene.add(keyDir);

    this.topSpot = new THREE.SpotLight(0xffe9b8, 18, 24, Math.PI / 3.8, 0.55, 1.3);
    this.topSpot.position.set(0, 8.2, 2.5);
    this.scene.add(this.topSpot);

    this.rimLightLeft = new THREE.PointLight(0x00f5d4, 14, 18, 1.5);
    this.rimLightLeft.position.set(-4.2, 2.4, 2.6);
    this.scene.add(this.rimLightLeft);

    this.rimLightRight = new THREE.PointLight(0xff477e, 15, 18, 1.5);
    this.rimLightRight.position.set(4.2, 2.2, 2.6);
    this.scene.add(this.rimLightRight);

    this.flashLight = new THREE.PointLight(0xffffff, 0, 28, 1.1);
    this.flashLight.position.set(0, 1.5, 3.0);
    this.scene.add(this.flashLight);

    // Dynamic leaking light right at the aimed hole while pushing the lever!
    this.holeLeakLight = new THREE.PointLight(0xffbe0b, 0, 5.5, 1.4);
    this.scene.add(this.holeLeakLight);

    this.buildPartyStageScenery();

    // Barrel hierarchy
    this.barrelRig.position.set(0, -0.2, 0);
    this.barrelRig.add(this.barrelSpinGroup);
    this.barrelSpinGroup.add(this.barrelIntactGroup);
    this.barrelSpinGroup.add(this.holesGroup);
    this.scene.add(this.barrelRig);
    this.scene.add(this.debrisGroup);
    this.scene.add(this.fxGroup);

    this.bindEvents();

    void ensureRapierInit().then(() => {
      this.rapierReady = true;
    });

    this.lastFrameTime = performance.now();
    this.animate();
  }

  private buildPartyStageScenery(): void {
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(34, 32, 24), this.skyDomeMat);
    this.scene.add(skyDome);

    const floorTex = createStageFloorTexture();
    const floorGeo = new THREE.CircleGeometry(18, 56);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.45,
      metalness: 0.15,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -1.65;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const pedBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.52, 1.72, 0.36, 36),
      new THREE.MeshStandardMaterial({ color: 0x3b1f6e, roughness: 0.35, metalness: 0.45 })
    );
    pedBase.position.y = -1.47;
    pedBase.receiveShadow = true;
    this.scene.add(pedBase);

    const pedGoldTrim = new THREE.Mesh(
      new THREE.TorusGeometry(1.54, 0.055, 12, 48),
      new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xffa600,
        emissiveIntensity: 0.4,
        metalness: 0.85,
        roughness: 0.2,
      })
    );
    pedGoldTrim.rotation.x = Math.PI / 2;
    pedGoldTrim.position.y = -1.3;
    this.scene.add(pedGoldTrim);

    const archConfigs = [
      { radius: 4.9, z: -4.2, color: 0x00f5d4 },
      { radius: 6.1, z: -6.4, color: 0xff477e },
    ];
    archConfigs.forEach((ac) => {
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(ac.radius, 0.11, 12, 48, Math.PI),
        new THREE.MeshStandardMaterial({
          color: ac.color,
          emissive: ac.color,
          emissiveIntensity: 1.9,
          roughness: 0.2,
        })
      );
      arch.position.set(0, -1.65, ac.z);
      this.scene.add(arch);
      this.stageArches.push(arch);
    });

    const pillarColors = [0xffbe0b, 0x00f5d4, 0xff477e, 0x72efdd, 0xffbe0b, 0xff477e];
    for (let i = 0; i < 6; i++) {
      const angle = Math.PI + ((i - 2.5) / 3.0) * (Math.PI * 0.68);
      const dist = 7.4;
      const px = Math.sin(angle) * dist;
      const pz = Math.cos(angle) * dist - 0.8;

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.3, 4.6, 14),
        new THREE.MeshStandardMaterial({ color: 0x2d1757, roughness: 0.4, metalness: 0.4 })
      );
      pillar.position.set(px, 0.65, pz);
      this.scene.add(pillar);

      const bulbColor = pillarColors[i % pillarColors.length];
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 16, 14),
        new THREE.MeshStandardMaterial({
          color: bulbColor,
          emissive: bulbColor,
          emissiveIntensity: 1.75,
          roughness: 0.15,
        })
      );
      bulb.position.set(px, 3.15, pz);
      this.scene.add(bulb);
    }

    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xffe8a3,
      transparent: true,
      opacity: 0.06,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (const side of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 9.5, 24, 1, true), coneMat);
      cone.position.set(side * 1.9, 3.0, -1.2);
      cone.rotation.z = -side * 0.24;
      this.scene.add(cone);
    }

    this.lightPillarMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.35, 11, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x00f5d4,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.lightPillarMesh.position.set(0, 3.6, 0);
    this.scene.add(this.lightPillarMesh);

    const moteColors = [0xffd166, 0x00f5d4, 0xff6b9d, 0xffffff, 0xc77dff];
    for (let i = 0; i < 34; i++) {
      const color = moteColors[i % moteColors.length];
      const mesh = new THREE.Mesh(
        this.sharedSphereGeo,
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const scale = 0.09 + Math.random() * 0.16;
      mesh.scale.setScalar(scale);
      const bx = (Math.random() - 0.5) * 14;
      const by = -0.5 + Math.random() * 6.5;
      const bz = -2.8 - Math.random() * 7.5;
      mesh.position.set(bx, by, bz);
      this.scene.add(mesh);
      this.ambientMotes.push({
        mesh,
        baseX: bx,
        baseY: by,
        baseZ: bz,
        phase: Math.random() * Math.PI * 2,
        speed: 0.45 + Math.random() * 0.75,
      });
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('resize', this.onResize);
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    const portraitAdjust = this.camera.aspect < 0.72 ? (0.72 - this.camera.aspect) * 4.2 : 0;
    this.baseCameraPos.set(0, 1.55 + portraitAdjust * 0.14, 7.35 + portraitAdjust);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
  };

  private onPointerDown = (e: PointerEvent): void => {
    // Post-explosion ragdoll tap-to-fling playground!
    if (this.hasExploded && this.physicsWorld) {
      this.pokeExplodedSceneAt(e.clientX, e.clientY);
      return;
    }

    // Live setup preview: tapping the barrel/character makes them bounce & laugh!
    if (this.previewMode) {
      this.bounceVelY += 3.2;
      this.barrelYawVel += 6.5;
      this.smugTimer = 0.85;
      soundEngine.playVoiceSmug();
      return;
    }

    if (!this.interactionEnabled || this.activeStab) return;
    this.isDragging = true;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastPointerX = e.clientX;
    this.totalPointerDist = 0;
    this.targetBarrelYaw = null;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.pointerDownPos.y;
    this.lastPointerX = e.clientX;
    this.totalPointerDist = Math.hypot(e.clientX - this.pointerDownPos.x, dy);

    const deltaYaw = dx * 0.011;
    this.barrelYaw += deltaYaw;
    this.barrelYawVel = deltaYaw * 60;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.isDragging) return;
    this.isDragging = false;

    if (
      this.totalPointerDist < 14 &&
      this.interactionEnabled &&
      !this.previewMode &&
      !this.hasExploded &&
      !this.activeStab
    ) {
      this.trySelectHoleAt(e.clientX, e.clientY);
    }
  };

  private trySelectHoleAt(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const availableMeshes = this.holeVisuals
      .filter((hv) => hv.stabbedSword === null)
      .map((hv) => hv.hitMesh);

    const hits = this.raycaster.intersectObjects(availableMeshes, false);
    if (hits.length > 0) {
      const hitMesh = hits[0].object;
      const visual = this.holeVisuals.find((hv) => hv.hitMesh === hitMesh);
      if (visual) {
        soundEngine.playAimClick();
        soundEngine.playVoiceAim();
        this.callbacks.onSelectHole(visual.index);
      }
    }
  }

  /**
   * Post-explosion interactive physics playground: tapping anywhere blasts nearby ragdoll limbs, swords & staves skyward!
   */
  private pokeExplodedSceneAt(clientX: number, clientY: number): void {
    if (!this.physicsWorld || this.dynamicBodies.length === 0) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    // Intersect with a virtual floor/mid plane to find the tap target in 3D space
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1.1);
    const hitPoint = new THREE.Vector3();
    const gotHit = this.raycaster.ray.intersectPlane(plane, hitPoint);
    if (!gotHit) hitPoint.set(0, -0.5, 0);
    hitPoint.x = THREE.MathUtils.clamp(hitPoint.x, -5.5, 5.5);
    hitPoint.z = THREE.MathUtils.clamp(hitPoint.z, -5.5, 4.5);

    soundEngine.playRagdollPoke();
    this.spawnShockwave(new THREE.Vector3(hitPoint.x, -1.2, hitPoint.z), new THREE.Color(0x00f5d4), 2.4);
    this.cameraTrauma = Math.min(0.6, this.cameraTrauma + 0.22);

    // Apply bouncy radial + upward impulse to nearby bodies (and always give the ragdoll a hilarious kick!)
    for (const entry of this.dynamicBodies) {
      const t = entry.body.translation();
      const dx = t.x - hitPoint.x;
      const dy = t.y - hitPoint.y;
      const dz = t.z - hitPoint.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 4.5 || entry.isRagdollPart) {
        const strength = entry.isRagdollPart ? 7.5 : Math.max(2.5, (4.5 - dist) * 2.2);
        const inv = 1 / Math.max(0.4, dist);
        entry.body.wakeUp();
        entry.body.applyImpulse(
          {
            x: dx * inv * strength * 0.65 + (Math.random() - 0.5) * 2.2,
            y: strength * 1.15 + Math.random() * 2.5,
            z: dz * inv * strength * 0.65 + (Math.random() - 0.5) * 2.2,
          },
          true
        );
        entry.body.applyTorqueImpulse(
          {
            x: (Math.random() - 0.5) * 3.5,
            y: (Math.random() - 0.5) * 3.5,
            z: (Math.random() - 0.5) * 3.5,
          },
          true
        );
      }
    }
  }

  public setInteractionEnabled(enabled: boolean): void {
    this.interactionEnabled = enabled;
  }

  public setTension(value: number): void {
    this.tension = Math.max(0, Math.min(1, value));
    const shouldHot = this.tension > 0.65;
    if (shouldHot !== this.skyIsHot) {
      this.skyIsHot = shouldHot;
      this.skyDomeMat.map = shouldHot ? this.skyTexHot : this.skyTexNormal;
      this.skyDomeMat.needsUpdate = true;
    }
  }

  public setActivePlayerColor(hex: string): void {
    this.activePlayerColor = hex;
  }

  public spinBarrelImpulse(vel: number): void {
    if (this.hasExploded || this.previewMode) return;
    this.targetBarrelYaw = null;
    this.barrelYawVel = vel;
  }

  public setPushProgress(progress: number): void {
    const clamped = Math.max(0, Math.min(1, progress));

    // Detect Tease-Release ("寸止め")! User pushed past 32% then backed off to 0!
    if (clamped <= 0.01 && this.peakPushDuringHold >= 0.32 && !this.hasExploded && !this.activeStab) {
      this.relievedTimer = 0.95;
      this.bounceVelY += 1.6;
      soundEngine.playVoiceRelieved();
      this.peakPushDuringHold = 0;
    } else if (clamped > this.peakPushDuringHold) {
      this.peakPushDuringHold = clamped;
    }

    this.pushProgress = clamped;
    if (clamped > 0.04 && !this.hasExploded && !this.activeStab) {
      soundEngine.playPushCreak(clamped);
    }
  }

  /**
   * Live 3D Setup Preview: shows the currently chosen barrel, character (or photo), and floating sword!
   */
  public async showSetupPreview(params: {
    swordId: SwordId;
    characterId: CharacterPresetId;
    customPhotoDataUrl: string | null;
    holes: HoleState[];
  }): Promise<void> {
    this.previewMode = true;
    this.swordId = params.swordId;
    this.selectedHoleIndex = null;
    this.pushProgress = 0;
    this.peakPushDuringHold = 0;
    this.activeStab = null;
    this.hasExploded = false;
    this.cameraSplatted = false;
    this.explosionZoom = 0;
    this.explosionOrbitAngle = 0;
    this.safeZoomPunch = 0;
    this.archFlare = 0;
    this.relievedTimer = 0;
    this.smugTimer = 0.5;
    this.holeLeakLight.intensity = 0;

    this.clearPhysicsAndDebris();
    this.clearPreviewSword();
    this.rebuildBarrel();
    this.rebuildHoles(params.holes);
    await this.rebuildCharacter(params.characterId, params.customPhotoDataUrl);
    this.rebuildPreviewShowcaseSword(params.swordId);
    this.bounceVelY += 2.6; // lively pop on selection change!
    this.onResize();
  }

  private rebuildPreviewShowcaseSword(swordId: SwordId): void {
    if (this.previewShowcaseSword && this.previewShowcaseSword.parent) {
      this.previewShowcaseSword.parent.remove(this.previewShowcaseSword);
    }
    const sword = createSwordMesh(swordId, '#ffbe0b');
    sword.scale.setScalar(1.05);
    sword.position.set(1.62, 0.55, 0.45);
    sword.rotation.set(0.25, -0.5, 0.45);
    this.scene.add(sword);
    this.previewShowcaseSword = sword;
  }

  public async setupRound(params: ArenaSetupParams): Promise<void> {
    this.previewMode = false;
    if (this.previewShowcaseSword && this.previewShowcaseSword.parent) {
      this.previewShowcaseSword.parent.remove(this.previewShowcaseSword);
      this.previewShowcaseSword = null;
    }

    this.swordId = params.swordId;
    this.selectedHoleIndex = null;
    this.pushProgress = 0;
    this.peakPushDuringHold = 0;
    this.activeStab = null;
    this.hasExploded = false;
    this.cameraSplatted = false;
    this.explosionZoom = 0;
    this.explosionOrbitAngle = 0;
    this.safeZoomPunch = 0;
    this.archFlare = 0;
    this.relievedTimer = 0;
    this.smugTimer = 0;
    this.lightPillarOpacity = 0;
    this.holeLeakLight.intensity = 0;
    if (this.lightPillarMesh) {
      (this.lightPillarMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    }
    this.hitstopTimer = 0;
    this.slowMoTimer = 0;
    this.cameraTrauma = 0;
    this.barrelYaw = 0;
    this.barrelYawVel = 0;
    this.targetBarrelYaw = null;
    this.tiltX = 0;
    this.tiltZ = 0;
    this.tiltVelX = 0;
    this.tiltVelZ = 0;
    this.bounceY = 0;
    this.bounceVelY = 0;

    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();

    this.clearPhysicsAndDebris();
    this.clearPreviewSword();
    this.rebuildBarrel();
    this.rebuildHoles(params.holes);
    await this.rebuildCharacter(params.characterId, params.customPhotoDataUrl);
    this.onResize();
  }

  private clearPhysicsAndDebris(): void {
    if (this.physicsWorld) {
      this.physicsWorld.free();
      this.physicsWorld = null;
    }
    this.dynamicBodies = [];
    while (this.debrisGroup.children.length > 0) {
      this.debrisGroup.remove(this.debrisGroup.children[0]);
    }
    this.barrelRig.visible = true;
  }

  private clearPreviewSword(): void {
    if (this.previewSword && this.previewSword.parent) {
      this.previewSword.parent.remove(this.previewSword);
    }
    this.previewSword = null;
  }

  private rebuildBarrel(): void {
    while (this.barrelIntactGroup.children.length > 0) {
      this.barrelIntactGroup.remove(this.barrelIntactGroup.children[0]);
    }
    this.barrelStaves = [];
    this.barrelHoops = [];
    this.barrelRimChunks = [];

    const staveCount = 16;
    const woodTints = [0xffffff, 0xf2dfc8, 0xe8cca8, 0xf7e8d6];

    // 16 smooth curved wooden staves fitting flush into a real wooden barrel!
    for (let i = 0; i < staveCount; i++) {
      const angle = (i / staveCount) * Math.PI * 2;
      const woodMat = new THREE.MeshStandardMaterial({
        color: woodTints[i % woodTints.length],
        map: this.woodTextures.map,
        bumpMap: this.woodTextures.bumpMap,
        bumpScale: 0.032,
        roughness: 0.54,
        metalness: 0.06,
      });

      const staveMesh = new THREE.Mesh(this.curvedStaveGeo, woodMat);
      staveMesh.castShadow = true;
      staveMesh.receiveShadow = true;

      const localPos = new THREE.Vector3(Math.sin(angle) * 1.0, 0, Math.cos(angle) * 1.0);
      staveMesh.position.copy(localPos);
      staveMesh.rotation.y = angle;
      this.barrelIntactGroup.add(staveMesh);
      this.barrelStaves.push({ mesh: staveMesh, localPos, angle });
    }

    // 2 smooth curved forged-iron hoops with brass rivets!
    const hoopMat = new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      bumpMap: this.ironBump,
      bumpScale: 0.025,
      metalness: 0.9,
      roughness: 0.25,
    });
    const rivetMat = new THREE.MeshStandardMaterial({
      color: 0xe6b873,
      metalness: 0.92,
      roughness: 0.18,
    });

    const hoopHeights = [0.86, -0.86];
    const hoopSegCount = 8;
    const hoopMidR = barrelRadiusAtY(0.86) + 0.067;
    hoopHeights.forEach((hy) => {
      for (let i = 0; i < hoopSegCount; i++) {
        const angle = (i / hoopSegCount) * Math.PI * 2;
        const hoopChunk = new THREE.Group();
        const arc = new THREE.Mesh(this.curvedHoopTopGeo, hoopMat);
        arc.castShadow = true;
        hoopChunk.add(arc);

        for (const ra of [-0.18, 0.18]) {
          const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), rivetMat);
          const rr = hoopMidR + 0.05;
          rivet.position.set(Math.sin(ra) * rr, 0, Math.cos(ra) * rr - hoopMidR);
          hoopChunk.add(rivet);
        }

        const localPos = new THREE.Vector3(Math.sin(angle) * hoopMidR, hy, Math.cos(angle) * hoopMidR);
        hoopChunk.position.copy(localPos);
        hoopChunk.rotation.y = angle;
        this.barrelIntactGroup.add(hoopChunk);
        this.barrelHoops.push({ mesh: hoopChunk, localPos, angle });
      }
    });

    // Smooth curved top wooden lip segments
    const rimWoodMat = new THREE.MeshStandardMaterial({
      color: 0xb66628,
      map: this.woodTextures.map,
      roughness: 0.48,
      metalness: 0.08,
    });
    const rimMidR = 0.925;
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const chunk = new THREE.Mesh(this.curvedRimGeo, rimWoodMat);
      chunk.position.set(Math.sin(angle) * rimMidR, 1.07, Math.cos(angle) * rimMidR);
      chunk.rotation.y = angle;
      chunk.castShadow = true;
      this.barrelIntactGroup.add(chunk);
      this.barrelRimChunks.push({ mesh: chunk, angle });
    }

    // Dark interior hollow core
    const inner = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 0.85, 2.02, 24),
      new THREE.MeshStandardMaterial({ color: 0x160a1e, roughness: 0.95 })
    );
    this.barrelIntactGroup.add(inner);

    // Barrel bottom
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.16, 24),
      new THREE.MeshStandardMaterial({ color: 0x6b3410, roughness: 0.75 })
    );
    base.position.y = -1.04;
    this.barrelIntactGroup.add(base);
  }

  private rebuildHoles(holes: HoleState[]): void {
    while (this.holesGroup.children.length > 0) {
      this.holesGroup.remove(this.holesGroup.children[0]);
    }
    this.holeVisuals = [];

    const holeSocketMat = new THREE.MeshBasicMaterial({ color: 0x09040e });
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0xd4a373,
      metalness: 0.8,
      roughness: 0.28,
    });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    holes.forEach((h) => {
      const r = barrelRadiusAtY(h.y) + 0.072;
      const anchor = new THREE.Group();
      anchor.position.set(Math.sin(h.angle) * r, h.y, Math.cos(h.angle) * r);
      anchor.rotation.y = h.angle;

      // Dark recessed sword slot
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.135, 0.055), holeSocketMat);
      anchor.add(slot);

      // Chunky metallic collar frame
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.028, 10, 20), collarMat);
      collar.scale.set(1.15, 0.85, 1.0);
      collar.position.z = 0.026;
      anchor.add(collar);

      // Subtle glowing guide highlight for OPEN holes so players spot available slots effortlessly!
      const guideGlow = new THREE.Mesh(
        new THREE.RingGeometry(0.145, 0.19, 20),
        new THREE.MeshBasicMaterial({
          color: 0x72efdd,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.32,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      guideGlow.scale.set(1.15, 0.85, 1.0);
      guideGlow.position.z = 0.045;
      anchor.add(guideGlow);

      // Glowing target reticle (visible when aimed)
      const reticle = new THREE.Mesh(
        new THREE.RingGeometry(0.2, 0.275, 28),
        new THREE.MeshBasicMaterial({
          color: 0x00f5d4,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.98,
        })
      );
      reticle.position.z = 0.062;
      reticle.visible = false;
      anchor.add(reticle);

      // Generous invisible touch hit-sphere
      const hitMesh = new THREE.Mesh(new THREE.SphereGeometry(0.29, 10, 10), hitMat);
      hitMesh.position.z = 0.06;
      anchor.add(hitMesh);

      this.holesGroup.add(anchor);
      this.holeVisuals.push({
        index: h.index,
        anchor,
        hitMesh,
        rimMesh: collar,
        guideGlowMesh: guideGlow,
        reticleMesh: reticle,
        stabbedSword: null,
      });
    });
  }

  private async rebuildCharacter(
    presetId: CharacterPresetId,
    customPhotoDataUrl: string | null
  ): Promise<void> {
    if (this.characterRig) {
      if (this.characterRig.root.parent) {
        this.characterRig.root.parent.remove(this.characterRig.root);
      }
      this.characterRig.dispose();
      this.characterRig = null;
    }

    let customImg: HTMLImageElement | null = null;
    if (presetId === 'custom' && customPhotoDataUrl) {
      if (this.customImageCache.url === customPhotoDataUrl && this.customImageCache.img) {
        customImg = this.customImageCache.img;
      } else {
        customImg = await new Promise<HTMLImageElement | null>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = customPhotoDataUrl;
        });
        this.customImageCache = { url: customPhotoDataUrl, img: customImg };
      }
    }

    this.characterRig = createSurrealCharacter(presetId, customImg);
    this.characterRig.root.position.set(0, 1.18, 0);
    this.barrelRig.add(this.characterRig.root);
  }

  public setSelectedHole(holeIndex: number | null): void {
    if (holeIndex === this.selectedHoleIndex && (holeIndex === null || this.previewSword !== null)) {
      return;
    }
    this.selectedHoleIndex = holeIndex;
    this.pushProgress = 0;
    this.peakPushDuringHold = 0;
    this.clearPreviewSword();

    this.holeVisuals.forEach((hv) => {
      hv.reticleMesh.visible = hv.index === holeIndex && hv.stabbedSword === null;
    });

    if (holeIndex === null) {
      this.holeLeakLight.intensity = 0;
      return;
    }
    const hv = this.holeVisuals[holeIndex];
    if (!hv || hv.stabbedSword !== null) return;

    const desired = -hv.anchor.rotation.y + 0.16;
    const diff = Math.atan2(Math.sin(desired - this.barrelYaw), Math.cos(desired - this.barrelYaw));
    this.targetBarrelYaw = this.barrelYaw + diff;
    this.barrelYawVel = 0;

    const preview = createSwordMesh(this.swordId, this.activePlayerColor);
    preview.position.z = 1.48;
    hv.anchor.add(preview);
    this.previewSword = preview;
  }

  public commitStab(holeIndex: number, isBomb: boolean, feint: boolean, nextCombo = 1): void {
    const hv = this.holeVisuals[holeIndex];
    if (!hv || hv.stabbedSword !== null) return;

    let sword = this.previewSword;
    if (!sword || sword.parent !== hv.anchor) {
      this.clearPreviewSword();
      sword = createSwordMesh(this.swordId, this.activePlayerColor);
      hv.anchor.add(sword);
    }
    this.previewSword = null;
    hv.reticleMesh.visible = false;
    hv.guideGlowMesh.visible = false;
    hv.stabbedSword = sword;
    sword.position.z = 0.42;
    this.pushProgress = 0;
    this.peakPushDuringHold = 0;
    this.holeLeakLight.intensity = 0;
    this.selectedHoleIndex = null;

    this.activeStab = {
      holeIndex,
      isBomb,
      feint,
      nextCombo,
      elapsed: 0,
      stage: 'slam',
      feintTriggeredAudio: false,
    };
  }

  private applySafeStabJuice(holeIndex: number, combo: number): void {
    const hv = this.holeVisuals[holeIndex];
    const spec = SWORD_MAP[this.swordId];
    const juiceScale = Math.min(1.85, 1 + (combo - 1) * 0.14);
    soundEngine.playSwordStab(this.swordId, combo);

    this.hitstopTimer = 0.048;
    this.safeZoomPunch = 1.0;
    this.archFlare = 1.0;
    this.smugTimer = 1.15; // Cheeky smug taunt!
    this.relievedTimer = 0;

    if (this.lightPillarMesh) {
      const mat = this.lightPillarMesh.material as THREE.MeshBasicMaterial;
      mat.color.set(combo >= 4 ? 0xffd166 : spec.accentColor);
      this.lightPillarOpacity = Math.min(0.46, 0.26 + combo * 0.03);
      mat.opacity = this.lightPillarOpacity;
    }

    if (hv) {
      const worldPos = new THREE.Vector3();
      hv.anchor.getWorldPosition(worldPos);
      const dirX = -worldPos.x;
      const dirZ = -worldPos.z;
      const kick = 6.2 * spec.recoilImpulse;
      this.tiltVelX += dirZ * kick;
      this.tiltVelZ -= dirX * kick;
      this.bounceVelY += 3.2 * spec.recoilImpulse;

      const impactCount = Math.round(36 * juiceScale);
      this.spawnImpactParticles(worldPos, spec, impactCount);
      this.spawnShockwave(worldPos, new THREE.Color(0xffffff), 1.35 * juiceScale);
      this.spawnShockwave(worldPos, new THREE.Color(spec.accentColor), 2.65 * juiceScale);
      this.spawnSafeFountain(Math.round(22 + combo * 6), spec);
    }

    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.42 * spec.recoilImpulse);
    this.flashLight.color.set(combo >= 4 ? 0xffd166 : spec.accentColor);
    this.flashIntensity = 26 + Math.min(18, combo * 3);
  }

  private spawnSafeFountain(count: number, spec: (typeof SWORD_MAP)[SwordId]): void {
    const colors = [0x00f5d4, 0xffd166, 0xffffff, 0xff477e, ...spec.particleColors];
    const origin = new THREE.Vector3(0, 1.05, 0);
    for (let i = 0; i < count; i++) {
      const color = colors[i % colors.length];
      const isRibbon = i % 2 === 0;
      const mesh = new THREE.Mesh(
        isRibbon ? this.sharedBoxGeo : this.sharedSphereGeo,
        new THREE.MeshBasicMaterial({ color })
      );
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.7,
        origin.y,
        origin.z + (Math.random() - 0.5) * 0.7
      );
      const s = isRibbon ? 0.11 + Math.random() * 0.11 : 0.08 + Math.random() * 0.09;
      mesh.scale.set(s, isRibbon ? s * 0.25 : s, s);
      this.fxGroup.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const horiz = 1.6 + Math.random() * 3.8;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(angle) * horiz, 5.2 + Math.random() * 5.2, Math.sin(angle) * horiz),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 20,
          (Math.random() - 0.5) * 20,
          (Math.random() - 0.5) * 20
        ),
        life: 0,
        maxLife: 0.75 + Math.random() * 0.55,
        gravity: -11.5,
        scaleStart: s,
        scaleEnd: 0.001,
      });
    }
  }

  /**
   * FULL RAPIER3D EXPLOSION:
   * - 16 smooth curved staves + 16 curved hoop chunks + 8 rim chunks
   * - Every stabbed sword with its custom mass/restitution/spin
   * - Connected 6-part Ragdoll Character (Head + Torso + 2 Arms + 2 Hidden Booted Legs via Spherical Joints!)
   * - Independent Detachable Hat/Crown popping off separately!
   */
  private triggerPhysicsExplosion(holeIndex: number): void {
    if (this.hasExploded) return;
    this.hasExploded = true;
    this.cameraSplatted = false;
    this.explosionZoom = 0;
    this.explosionOrbitAngle = 0;
    this.holeLeakLight.intensity = 0;

    const spec = SWORD_MAP[this.swordId];

    this.hitstopTimer = 0.13;
    this.slowMoTimer = 1.45;
    this.cameraTrauma = 1.0;
    this.flashLight.color.set(0xffd166);
    this.flashIntensity = 62;
    soundEngine.playExplosion();

    if (this.characterRig) {
      this.characterRig.setExpression('boom');
    }

    const origin = new THREE.Vector3(0, 0.25, 0);
    this.spawnShockwave(origin, new THREE.Color(0xff3b6b), 8.2);
    this.spawnShockwave(origin, new THREE.Color(0xffd166), 5.8);
    this.spawnExplosionParticles(origin, spec);

    this.scene.updateMatrixWorld(true);

    if (!this.rapierReady) {
      this.barrelRig.visible = false;
      this.callbacks.onStabAnimComplete(holeIndex, true, false);
      return;
    }

    const world = new RAPIER.World({ x: 0, y: -16.8, z: 0 });
    this.physicsWorld = world;

    const addFixedWall = (x: number, y: number, z: number, hx: number, hy: number, hz: number, rest = 0.68) => {
      const rb = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
      world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setRestitution(rest).setFriction(0.35), rb);
    };
    addFixedWall(0, -1.9, 0, 16, 0.25, 16, 0.72);
    addFixedWall(0, 9.8, 0, 16, 0.25, 16, 0.55);
    addFixedWall(-6.4, 3.5, 0, 0.3, 10, 16, 0.75);
    addFixedWall(6.4, 3.5, 0, 0.3, 10, 16, 0.75);
    addFixedWall(0, 3.5, -6.2, 16, 10, 0.3, 0.72);
    addFixedWall(0, 3.5, 5.4, 16, 10, 0.3, 0.62);

    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();

    const detachToPhysics = (
      obj: THREE.Object3D,
      colliderKind: 'box' | 'sphere',
      halfSize: [number, number, number],
      mass: number,
      restitution: number,
      linVel: THREE.Vector3,
      angVel: THREE.Vector3,
      opts?: { isCharHead?: boolean; isRagdollPart?: boolean }
    ): RAPIER.RigidBody => {
      obj.getWorldPosition(worldPos);
      obj.getWorldQuaternion(worldQuat);
      this.debrisGroup.attach(obj);

      const rbDesc = RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(worldPos.x, worldPos.y, worldPos.z)
        .setRotation({ x: worldQuat.x, y: worldQuat.y, z: worldQuat.z, w: worldQuat.w })
        .setLinvel(linVel.x, linVel.y, linVel.z)
        .setAngvel({ x: angVel.x, y: angVel.y, z: angVel.z })
        .setLinearDamping(0.14)
        .setAngularDamping(0.12);
      const body = world.createRigidBody(rbDesc);

      const colDesc =
        colliderKind === 'sphere'
          ? RAPIER.ColliderDesc.ball(halfSize[0])
          : RAPIER.ColliderDesc.cuboid(halfSize[0], halfSize[1], halfSize[2]);
      colDesc.setMass(mass).setRestitution(restitution).setFriction(0.32);
      world.createCollider(colDesc, body);

      this.dynamicBodies.push({
        mesh: obj,
        body,
        isCharHead: opts?.isCharHead,
        isRagdollPart: opts?.isRagdollPart,
        lastBounceSoundAt: 0,
      });
      return body;
    };

    // 1. Blast all 16 curved wooden staves!
    this.barrelStaves.forEach((stave) => {
      stave.mesh.getWorldPosition(worldPos);
      const radial = new THREE.Vector3(worldPos.x, 0.48 + Math.random() * 0.55, worldPos.z).normalize();
      const speed = 9.0 + Math.random() * 7.5;
      const linVel = radial.multiplyScalar(speed);
      linVel.y += 4.2 + Math.random() * 5.0;
      const angVel = new THREE.Vector3(
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18
      );
      detachToPhysics(stave.mesh, 'box', [0.22, 1.0, 0.12], 1.1, 0.62, linVel, angVel);
    });

    // 2. Blast curved iron hoops & top rim chunks!
    this.barrelHoops.forEach((hoop) => {
      hoop.mesh.getWorldPosition(worldPos);
      const radial = new THREE.Vector3(worldPos.x, 0.35, worldPos.z).normalize();
      const speed = 10.5 + Math.random() * 6.5;
      const linVel = radial.multiplyScalar(speed);
      linVel.y += 4.5 + Math.random() * 4.0;
      const angVel = new THREE.Vector3(
        (Math.random() - 0.5) * 22,
        (Math.random() - 0.5) * 22,
        (Math.random() - 0.5) * 22
      );
      detachToPhysics(hoop.mesh, 'box', [0.38, 0.09, 0.06], 0.9, 0.65, linVel, angVel);
    });

    this.barrelRimChunks.forEach((rim) => {
      rim.mesh.getWorldPosition(worldPos);
      const radial = new THREE.Vector3(worldPos.x, 0.75, worldPos.z).normalize();
      const speed = 8.5 + Math.random() * 5.5;
      const linVel = radial.multiplyScalar(speed);
      linVel.y += 5.0 + Math.random() * 3.5;
      const angVel = new THREE.Vector3(
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 18
      );
      detachToPhysics(rim.mesh, 'box', [0.36, 0.08, 0.1], 0.7, 0.6, linVel, angVel);
    });

    // 3. Launch EVERY stabbed sword!
    this.holeVisuals.forEach((hv) => {
      if (!hv.stabbedSword) return;
      hv.stabbedSword.getWorldPosition(worldPos);
      const radial = new THREE.Vector3(worldPos.x, 0.45, worldPos.z).normalize();
      const speed = (10.8 + Math.random() * 7.0) / Math.sqrt(spec.mass);
      const linVel = radial.multiplyScalar(speed);
      linVel.y += 5.2 + Math.random() * 5.5;
      const spin = 15 * spec.spinFactor;
      const angVel = new THREE.Vector3(
        (Math.random() - 0.5) * spin,
        (Math.random() - 0.5) * spin,
        (Math.random() - 0.5) * spin
      );
      detachToPhysics(
        hv.stabbedSword,
        'box',
        [0.16, 0.16, 0.78],
        spec.mass,
        spec.restitution,
        linVel,
        angVel
      );
      hv.stabbedSword = null;
    });

    // 4. CONNECTED 6-PART RAGDOLL CHARACTER + INDEPENDENTLY POPPING HAT!!
    if (this.characterRig) {
      const rig = this.characterRig;
      // Reset head look rotation slightly so ragdoll joints align cleanly
      rig.headGroup.rotation.set(0, 0, 0);
      this.scene.updateMatrixWorld(true);

      // A. Pop the Hat/Crown off independently spinning sky-high!
      detachToPhysics(
        rig.hatGroup,
        'box',
        [0.36, 0.16, 0.36],
        0.45,
        0.72,
        new THREE.Vector3((Math.random() - 0.5) * 4.5, 14.5, 4.0),
        new THREE.Vector3(14, 18, -12)
      );

      // B. Launch connected Ragdoll parts!
      const baseLaunchX = (Math.random() - 0.5) * 2.4;
      const baseLaunchY = 10.2;
      const baseLaunchZ = 10.6;

      const torsoBody = detachToPhysics(
        rig.torsoGroup,
        'sphere',
        [0.34, 0.34, 0.34],
        1.5,
        0.76,
        new THREE.Vector3(baseLaunchX, baseLaunchY, baseLaunchZ * 0.88),
        new THREE.Vector3(-4.5, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 5),
        { isRagdollPart: true }
      );

      const headBody = detachToPhysics(
        rig.headGroup,
        'sphere',
        [0.46, 0.46, 0.46],
        1.1,
        0.82,
        new THREE.Vector3(baseLaunchX, baseLaunchY + 1.2, baseLaunchZ * 1.12),
        new THREE.Vector3(-6, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 6),
        { isCharHead: true, isRagdollPart: true }
      );

      const leftArmBody = detachToPhysics(
        rig.leftArm,
        'sphere',
        [0.14, 0.14, 0.14],
        0.35,
        0.75,
        new THREE.Vector3(baseLaunchX - 4.2, baseLaunchY + 2.5, baseLaunchZ),
        new THREE.Vector3(12, 8, 16),
        { isRagdollPart: true }
      );

      const rightArmBody = detachToPhysics(
        rig.rightArm,
        'sphere',
        [0.14, 0.14, 0.14],
        0.35,
        0.75,
        new THREE.Vector3(baseLaunchX + 4.2, baseLaunchY + 2.5, baseLaunchZ),
        new THREE.Vector3(12, -8, -16),
        { isRagdollPart: true }
      );

      const leftLegBody = detachToPhysics(
        rig.leftLeg,
        'sphere',
        [0.15, 0.15, 0.15],
        0.4,
        0.75,
        new THREE.Vector3(baseLaunchX - 2.0, baseLaunchY - 1.5, baseLaunchZ * 0.75),
        new THREE.Vector3(-14, 5, 10),
        { isRagdollPart: true }
      );

      const rightLegBody = detachToPhysics(
        rig.rightLeg,
        'sphere',
        [0.15, 0.15, 0.15],
        0.4,
        0.75,
        new THREE.Vector3(baseLaunchX + 2.0, baseLaunchY - 1.5, baseLaunchZ * 0.75),
        new THREE.Vector3(-14, -5, -10),
        { isRagdollPart: true }
      );

      // Connect all 5 Ragdoll Spherical Joints (internal contacts disabled for silky flailing!)
      const linkLimb = (
        bodyA: RAPIER.RigidBody,
        anchorA: [number, number, number],
        bodyB: RAPIER.RigidBody,
        anchorB: [number, number, number]
      ) => {
        const jd = RAPIER.JointData.spherical(
          { x: anchorA[0], y: anchorA[1], z: anchorA[2] },
          { x: anchorB[0], y: anchorB[1], z: anchorB[2] }
        );
        const joint = world.createImpulseJoint(jd, bodyA, bodyB, true);
        joint.setContactsEnabled(false);
      };

      linkLimb(torsoBody, [0, 0.38, 0], headBody, [0, -0.32, 0]);
      linkLimb(torsoBody, [-0.44, 0.22, 0.08], leftArmBody, [0.12, 0.04, 0]);
      linkLimb(torsoBody, [0.44, 0.22, 0.08], rightArmBody, [-0.12, 0.04, 0]);
      linkLimb(torsoBody, [-0.22, -0.38, 0], leftLegBody, [0, 0.18, 0]);
      linkLimb(torsoBody, [0.22, -0.38, 0], rightLegBody, [0, 0.18, 0]);
    }

    this.barrelRig.visible = false;
    this.callbacks.onStabAnimComplete(holeIndex, true, false);
  }

  private spawnImpactParticles(origin: THREE.Vector3, spec: (typeof SWORD_MAP)[SwordId], count: number): void {
    for (let i = 0; i < count; i++) {
      const color = spec.particleColors[i % spec.particleColors.length];
      let geo: THREE.BufferGeometry = this.sharedBoxGeo;
      if (spec.particleShape === 'slice') geo = this.sharedDiscGeo;
      else if (spec.particleShape === 'splash' || spec.particleShape === 'ring') geo = this.sharedSphereGeo;

      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(origin);
      const scaleStart =
        spec.particleShape === 'star' || spec.particleShape === 'slice'
          ? 0.16 + Math.random() * 0.15
          : 0.1 + Math.random() * 0.11;
      mesh.scale.setScalar(scaleStart);
      this.fxGroup.add(mesh);

      const dir = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.4 + 0.2,
        (Math.random() - 0.5) * 2
      ).normalize();
      const speed = 3.5 + Math.random() * 6.2;

      this.particles.push({
        mesh,
        vel: dir.multiplyScalar(speed),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 14
        ),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.32,
        gravity: -12,
        scaleStart,
        scaleEnd: 0.001,
      });
    }
  }

  private spawnExplosionParticles(origin: THREE.Vector3, spec: (typeof SWORD_MAP)[SwordId]): void {
    const colors = [0xff3b6b, 0xffd166, 0x00f5d4, 0xffffff, ...spec.particleColors];
    for (let i = 0; i < 110; i++) {
      const color = colors[i % colors.length];
      const isConfetti = i > 42;
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(isConfetti ? this.sharedBoxGeo : this.sharedSphereGeo, mat);
      mesh.position.copy(origin);
      const scaleStart = isConfetti ? 0.16 + Math.random() * 0.16 : 0.3 + Math.random() * 0.42;
      mesh.scale.set(scaleStart, isConfetti ? scaleStart * 0.2 : scaleStart, scaleStart);
      this.fxGroup.add(mesh);

      const dir = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.7 + 0.15,
        (Math.random() - 0.5) * 2
      ).normalize();
      const speed = (isConfetti ? 5.5 : 9.0) + Math.random() * 10.5;

      this.particles.push({
        mesh,
        vel: dir.multiplyScalar(speed),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 20,
          (Math.random() - 0.5) * 20,
          (Math.random() - 0.5) * 20
        ),
        life: 0,
        maxLife: isConfetti ? 1.6 + Math.random() * 1.3 : 0.5 + Math.random() * 0.4,
        gravity: isConfetti ? -4.2 : -10,
        scaleStart,
        scaleEnd: isConfetti ? scaleStart * 0.5 : 0.001,
      });
    }
  }

  private spawnTensionEmber(): void {
    const angle = Math.random() * Math.PI * 2;
    const r = 1.15 + Math.random() * 0.7;
    const color = Math.random() > 0.4 ? 0xff5e57 : 0xffbe0b;
    const mesh = new THREE.Mesh(this.sharedSphereGeo, new THREE.MeshBasicMaterial({ color }));
    mesh.position.set(Math.sin(angle) * r, -1.2 + Math.random() * 0.5, Math.cos(angle) * r);
    const s = 0.08 + Math.random() * 0.08;
    mesh.scale.setScalar(s);
    this.fxGroup.add(mesh);

    this.particles.push({
      mesh,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 2.4 + Math.random() * 2.4, (Math.random() - 0.5) * 0.8),
      rotVel: new THREE.Vector3(3, 4, 2),
      life: 0,
      maxLife: 0.75 + Math.random() * 0.5,
      gravity: 0.8,
      scaleStart: s,
      scaleEnd: 0.001,
    });
  }

  private spawnPushLeakSparks(origin: THREE.Vector3): void {
    const spec = SWORD_MAP[this.swordId];
    for (let i = 0; i < 2; i++) {
      const color = i === 0 ? 0xffd166 : spec.particleColors[0];
      const mesh = new THREE.Mesh(this.sharedSphereGeo, new THREE.MeshBasicMaterial({ color }));
      mesh.position.copy(origin);
      const s = 0.055 + Math.random() * 0.055;
      mesh.scale.setScalar(s);
      this.fxGroup.add(mesh);

      this.particles.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 3.2,
          1.2 + Math.random() * 2.6,
          1.4 + Math.random() * 2.5
        ),
        rotVel: new THREE.Vector3(8, 8, 8),
        life: 0,
        maxLife: 0.25 + Math.random() * 0.2,
        gravity: -9,
        scaleStart: s,
        scaleEnd: 0.001,
      });
    }
  }

  private spawnShockwave(pos: THREE.Vector3, color: THREE.Color, maxScale: number): void {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.34, 32),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
      })
    );
    mesh.position.copy(pos);
    mesh.lookAt(this.camera.position);
    this.fxGroup.add(mesh);
    this.shockwaves.push({
      mesh,
      life: 0,
      maxLife: 0.42,
      maxScale,
    });
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const now = performance.now();
    const rawDt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const timeSec = now * 0.001;

    // Smooth transition between Setup Preview framing (1) and Gameplay framing (0)
    const targetPreview = this.previewMode ? 1 : 0;
    this.previewBlend += (targetPreview - this.previewBlend) * Math.min(1, rawDt * 7.5);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.updateCameraTransform(rawDt);
      this.composer.render();
      return;
    }

    let timeScale = 1.0;
    if (this.hasExploded) {
      this.explosionZoom = Math.min(1, this.explosionZoom + rawDt * 2.0);
      // Smoothly orbit ~27 degrees sideways during bullet-time for dramatic action-movie camera angle!
      this.explosionOrbitAngle += (0.46 - this.explosionOrbitAngle) * Math.min(1, rawDt * 1.45);
    }
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      const t = 1 - this.slowMoTimer / 1.45;
      timeScale = 0.24 + 0.76 * (t * t);
    }
    const dt = rawDt * timeScale;

    this.updateTensionAtmosphere(rawDt, timeSec);

    if (this.activeStab) {
      this.updateActiveStab(rawDt);
    }

    if (!this.hasExploded) {
      this.updateBarrelPhysics(rawDt, timeSec);
    } else if (this.physicsWorld) {
      this.updateExplosionPhysics(dt, now);
    }

    this.updateParticlesAndShockwaves(dt);
    this.updateCameraTransform(rawDt);

    if (this.flashIntensity > 0) {
      this.flashIntensity = Math.max(0, this.flashIntensity - rawDt * 75);
      this.flashLight.intensity = this.flashIntensity;
    }

    this.composer.render();
  };

  private updateTensionAtmosphere(dt: number, timeSec: number): void {
    const t = this.previewMode ? 0 : this.tension;
    const coolLeft = new THREE.Color(0x00f5d4);
    const hotLeft = new THREE.Color(0xff3b00);
    this.rimLightLeft.color.copy(coolLeft).lerp(hotLeft, t);
    const pulse = 1 + Math.sin(timeSec * (4 + t * 14)) * (0.12 + t * 0.35);
    this.rimLightLeft.intensity = (13 + t * 14) * pulse;
    this.rimLightRight.intensity = (14 + t * 14) * pulse;

    if (this.archFlare > 0) {
      this.archFlare = Math.max(0, this.archFlare - dt * 3.4);
    }
    this.stageArches.forEach((arch, idx) => {
      const mat = arch.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity =
        1.65 + Math.sin(timeSec * (2.5 + t * 6) + idx * 1.5) * 0.35 + this.archFlare * 2.8;
    });

    if (this.lightPillarMesh && this.lightPillarOpacity > 0) {
      this.lightPillarOpacity = Math.max(0, this.lightPillarOpacity - dt * 1.45);
      const mat = this.lightPillarMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = this.lightPillarOpacity;
      const expand = 1 + (0.46 - this.lightPillarOpacity) * 0.8;
      this.lightPillarMesh.scale.set(expand, 1, expand);
    }

    for (const m of this.ambientMotes) {
      m.mesh.position.y = m.baseY + Math.sin(timeSec * m.speed + m.phase) * 0.55;
      m.mesh.position.x = m.baseX + Math.cos(timeSec * m.speed * 0.7 + m.phase) * 0.4;
    }

    if (t >= 0.42 && !this.hasExploded && !this.previewMode) {
      this.emberAccum += dt * (4 + (t - 0.4) * 32);
      while (this.emberAccum >= 1) {
        this.emberAccum -= 1;
        this.spawnTensionEmber();
      }
    }
  }

  private updateActiveStab(dt: number): void {
    const stab = this.activeStab;
    if (!stab) return;
    stab.elapsed += dt;

    if (stab.stage === 'slam') {
      if (stab.isBomb) {
        this.activeStab = null;
        this.triggerPhysicsExplosion(stab.holeIndex);
        return;
      }

      if (stab.feint) {
        stab.stage = 'feint_wobble';
        stab.elapsed = 0;
        if (!stab.feintTriggeredAudio) {
          stab.feintTriggeredAudio = true;
          soundEngine.playFeintWobble();
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
          this.characterRig?.setExpression('feint');
        }
        return;
      }

      this.activeStab = null;
      this.applySafeStabJuice(stab.holeIndex, stab.nextCombo);
      this.callbacks.onStabAnimComplete(stab.holeIndex, false, false);
      return;
    }

    if (stab.stage === 'feint_wobble') {
      const p = Math.min(1, stab.elapsed / 0.56);
      if (this.characterRig) {
        const popCurve = Math.sin(p * Math.PI);
        this.characterRig.root.position.y = 1.18 + popCurve * 0.58;
        this.characterRig.root.position.x = Math.sin(stab.elapsed * 58) * 0.08 * popCurve;
      }
      this.tiltX = Math.sin(stab.elapsed * 46) * 0.14;
      this.tiltZ = Math.cos(stab.elapsed * 52) * 0.14;

      if (stab.elapsed >= 0.56) {
        this.activeStab = null;
        if (this.characterRig) {
          this.characterRig.root.position.set(0, 1.18, 0);
        }
        soundEngine.playFeintRelief();
        this.applySafeStabJuice(stab.holeIndex, Math.max(3, stab.nextCombo + 1));
        this.callbacks.onStabAnimComplete(stab.holeIndex, false, true);
      }
    }
  }

  private updateBarrelPhysics(dt: number, timeSec: number): void {
    if (this.previewMode) {
      // Gentle showcase spin in Setup Screen!
      this.barrelYaw += (0.55 + this.barrelYawVel) * dt;
      this.barrelYawVel *= Math.pow(0.06, dt);
      if (this.previewShowcaseSword) {
        this.previewShowcaseSword.position.y = 0.58 + Math.sin(timeSec * 3.0) * 0.14;
        this.previewShowcaseSword.rotation.y = timeSec * 1.8;
        this.previewShowcaseSword.rotation.z = 0.42 + Math.sin(timeSec * 2.2) * 0.14;
      }
    } else if (this.targetBarrelYaw !== null) {
      const diff = this.targetBarrelYaw - this.barrelYaw;
      this.barrelYaw += diff * Math.min(1, dt * 11);
      if (Math.abs(diff) < 0.004) {
        this.barrelYaw = this.targetBarrelYaw;
        this.targetBarrelYaw = null;
      }
    } else if (!this.isDragging) {
      this.barrelYaw += this.barrelYawVel * dt;
      this.barrelYawVel *= Math.pow(0.05, dt);
      if (Math.abs(this.barrelYawVel) < 0.01) this.barrelYawVel = 0;
    }
    this.barrelSpinGroup.rotation.y = this.barrelYaw;

    // Subtle pulsing guide highlight on open holes!
    const guidePulse = 0.18 + (Math.sin(timeSec * 3.8) * 0.5 + 0.5) * 0.24;
    for (const hv of this.holeVisuals) {
      if (hv.stabbedSword === null && !this.previewMode) {
        hv.guideGlowMesh.visible = hv.index !== this.selectedHoleIndex;
        (hv.guideGlowMesh.material as THREE.MeshBasicMaterial).opacity = guidePulse;
      } else {
        hv.guideGlowMesh.visible = false;
      }
    }

    // Spring-damper tilt & vertical bounce
    const stiffness = 135;
    const damping = 11.5;
    this.tiltVelX += (-stiffness * this.tiltX - damping * this.tiltVelX) * dt;
    this.tiltVelZ += (-stiffness * this.tiltZ - damping * this.tiltVelZ) * dt;
    this.tiltX += this.tiltVelX * dt;
    this.tiltZ += this.tiltVelZ * dt;

    this.bounceVelY += (-150 * this.bounceY - 12 * this.bounceVelY) * dt;
    this.bounceY += this.bounceVelY * dt;

    const pushShake = this.pushProgress > 0.03 ? this.pushProgress * 0.07 : 0;
    const jitterX = pushShake ? (Math.random() - 0.5) * pushShake : 0;
    const jitterZ = pushShake ? (Math.random() - 0.5) * pushShake : 0;

    this.barrelRig.rotation.x = this.tiltX + jitterX;
    this.barrelRig.rotation.z = this.tiltZ + jitterZ;
    this.barrelRig.position.y = -0.2 + this.bounceY;

    // Preview sword insertion + leaking light & sparks from aimed hole during push!
    if (this.previewSword) {
      const hoverBob = this.pushProgress < 0.02 ? Math.sin(timeSec * 6.5) * 0.08 : 0;
      this.previewSword.position.z = 1.48 - this.pushProgress * 1.04 + hoverBob;
      if (this.pushProgress > 0.08) {
        this.previewSword.position.x = (Math.random() - 0.5) * 0.04 * this.pushProgress;
        this.previewSword.position.y = (Math.random() - 0.5) * 0.04 * this.pushProgress;
      } else {
        this.previewSword.position.x = 0;
        this.previewSword.position.y = 0;
      }
    }

    if (this.selectedHoleIndex !== null) {
      const hv = this.holeVisuals[this.selectedHoleIndex];
      if (hv && hv.reticleMesh.visible) {
        const s = 1 + Math.sin(timeSec * 10) * 0.16 + this.pushProgress * 0.35;
        hv.reticleMesh.scale.setScalar(s);
        hv.reticleMesh.rotation.z = timeSec * (2.5 + this.pushProgress * 10);

        const holeWorld = new THREE.Vector3();
        hv.anchor.getWorldPosition(holeWorld);
        this.holeLeakLight.position.copy(holeWorld).add(new THREE.Vector3(0, 0, 0.35));
        this.holeLeakLight.color.set(this.pushProgress > 0.65 ? 0xff3b6b : 0xffd166);
        this.holeLeakLight.intensity = this.pushProgress > 0.05 ? this.pushProgress * 22 : 0;

        if (this.pushProgress > 0.32) {
          this.pushSparkAccum += dt * (8 + this.pushProgress * 26);
          while (this.pushSparkAccum >= 1) {
            this.pushSparkAccum -= 1;
            this.spawnPushLeakSparks(holeWorld);
          }
        }
      }
    } else {
      this.holeLeakLight.intensity = 0;
    }

    // ALIVE CHARACTER ACTING: Gaze tracking, cower/begging, tease-release relief, smug SAFE jump!
    if (this.relievedTimer > 0) this.relievedTimer = Math.max(0, this.relievedTimer - dt);
    if (this.smugTimer > 0) this.smugTimer = Math.max(0, this.smugTimer - dt);

    if (this.characterRig && !this.activeStab) {
      const rig = this.characterRig;
      let targetYaw = 0;
      let targetPitch = 0;

      // Stare directly at the aimed hole & sword tip!
      if (this.selectedHoleIndex !== null && !this.previewMode) {
        const hv = this.holeVisuals[this.selectedHoleIndex];
        if (hv) {
          const hp = new THREE.Vector3();
          hv.anchor.getWorldPosition(hp);
          targetYaw = THREE.MathUtils.clamp(Math.atan2(hp.x, Math.max(0.8, hp.z)) * 0.85, -0.65, 0.65);
          targetPitch = THREE.MathUtils.clamp((1.4 - hp.y) * 0.24, 0.08, 0.42);
        }
      } else if (this.smugTimer > 0) {
        // Cheeky head tilt while smirking!
        targetYaw = Math.sin(timeSec * 8) * 0.16;
        targetPitch = -0.14;
      }

      this.headLookYaw += (targetYaw - this.headLookYaw) * Math.min(1, dt * 10);
      this.headLookPitch += (targetPitch - this.headLookPitch) * Math.min(1, dt * 10);
      rig.headGroup.rotation.y = this.headLookYaw;
      rig.headGroup.rotation.x = this.headLookPitch;

      // Pick expression & body language!
      if (this.pushProgress > 0.12) {
        // Cowers down into the barrel, trembling & frantically waving arms begging for mercy!
        rig.setExpression('begging');
        const cowerDrop = this.pushProgress * 0.26;
        rig.root.position.y = 1.18 - cowerDrop;
        rig.root.position.x = Math.sin(timeSec * 52) * (0.025 + this.pushProgress * 0.055);
        // Hands thrown UP frantically waving!
        rig.leftArm.rotation.z = 2.4 + Math.sin(timeSec * 28) * 0.45;
        rig.rightArm.rotation.z = -2.4 - Math.cos(timeSec * 28) * 0.45;
      } else if (this.smugTimer > 0) {
        // Joyful bouncy jump + cheeky smug face!
        rig.setExpression('smug');
        const hop = Math.abs(Math.sin(this.smugTimer * Math.PI * 2.5)) * 0.24;
        rig.root.position.y = 1.18 + hop;
        rig.root.position.x = 0;
        rig.leftArm.rotation.z = 2.2 + Math.sin(timeSec * 14) * 0.22;
        rig.rightArm.rotation.z = -2.2 - Math.sin(timeSec * 14) * 0.22;
      } else if (this.relievedTimer > 0) {
        // Exhaling "hooo..." sigh after being teased by the lever!
        rig.setExpression('relieved');
        const sigh = Math.sin(this.relievedTimer * Math.PI) * 0.1;
        rig.root.position.y = 1.18 - sigh;
        rig.root.position.x = 0;
        rig.leftArm.rotation.z = 0.25;
        rig.rightArm.rotation.z = -0.25;
      } else {
        const nervous = !this.previewMode && (this.tension > 0.45 || this.selectedHoleIndex !== null);
        rig.setExpression(nervous ? 'nervous' : 'idle');
        const bobFreq = nervous ? 12 : 3.2;
        const bobAmp = nervous ? 0.032 : 0.048;
        rig.root.position.y = 1.18 + Math.sin(timeSec * bobFreq) * bobAmp;
        rig.root.position.x = nervous ? Math.sin(timeSec * 36) * 0.015 : 0;

        const waveFreq = nervous ? 16 : 4.2;
        const waveAmp = nervous ? 0.45 : 0.24;
        rig.leftArm.rotation.z = 0.55 + Math.sin(timeSec * waveFreq) * waveAmp;
        rig.rightArm.rotation.z = -0.55 - Math.cos(timeSec * waveFreq) * waveAmp;
      }
    }
  }

  private updateExplosionPhysics(dt: number, nowMs: number): void {
    if (!this.physicsWorld) return;
    this.physicsWorld.timestep = Math.max(0.002, Math.min(0.033, dt));
    this.physicsWorld.step();

    for (const entry of this.dynamicBodies) {
      const t = entry.body.translation();
      const r = entry.body.rotation();
      entry.mesh.position.set(t.x, t.y, t.z);
      entry.mesh.quaternion.set(r.x, r.y, r.z, r.w);

      if (entry.isCharHead && !this.cameraSplatted && t.z >= 4.45) {
        this.cameraSplatted = true;
        this.cameraTrauma = 0.9;
        soundEngine.playCameraSplat();
        this.callbacks.onCameraSplat();
      }

      if (t.y < -1.15 && nowMs - entry.lastBounceSoundAt > 240) {
        const vel = entry.body.linvel();
        const speed = Math.hypot(vel.x, vel.y, vel.z);
        if (speed > 3.5) {
          entry.lastBounceSoundAt = nowMs;
          soundEngine.playDebrisBounce(speed / 12);
        }
      }
    }
  }

  private updateParticlesAndShockwaves(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.fxGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const ratio = p.life / p.maxLife;
      p.vel.y += p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.rotVel.x * dt;
      p.mesh.rotation.y += p.rotVel.y * dt;
      p.mesh.rotation.z += p.rotVel.z * dt;
      const s = THREE.MathUtils.lerp(p.scaleStart, p.scaleEnd, ratio);
      p.mesh.scale.setScalar(Math.max(0.001, s));
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.fxGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const ratio = sw.life / sw.maxLife;
      const eased = 1 - Math.pow(1 - ratio, 3);
      sw.mesh.scale.setScalar(1 + eased * sw.maxScale);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - ratio) * 0.9;
    }
  }

  private updateCameraTransform(dt: number): void {
    if (this.safeZoomPunch > 0) {
      this.safeZoomPunch = Math.max(0, this.safeZoomPunch - dt * 4.4);
    }
    const punchCurve = Math.sin(this.safeZoomPunch * Math.PI);

    // Push-lever suspense zoom-in!
    const pushZoom = this.hasExploded || this.previewMode ? 0 : this.pushProgress;

    // Explosion zoom-out + cinematic sideways orbit!
    const zoomEase = 1 - Math.pow(1 - this.explosionZoom, 3);
    const orbitDist = this.baseCameraPos.z + zoomEase * 4.7 - punchCurve * 0.52 - pushZoom * 0.72;
    const previewShiftY = this.previewBlend * -1.45; // Shifts 3D barrel cleanly into top preview zone on Setup screen!

    const targetX = Math.sin(this.explosionOrbitAngle) * orbitDist;
    const targetZ = Math.cos(this.explosionOrbitAngle) * orbitDist;
    const targetY =
      this.baseCameraPos.y + zoomEase * 1.5 - punchCurve * 0.08 - pushZoom * 0.14 + this.previewBlend * 0.15;

    const desiredFov =
      this.baseFov + zoomEase * 12 - punchCurve * 3.8 - pushZoom * 4.2 + this.previewBlend * 3.0;
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    const lookY = this.cameraLookTarget.y + zoomEase * 0.72 + previewShiftY;

    if (this.cameraTrauma > 0) {
      this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.85);
      const shake = this.cameraTrauma * this.cameraTrauma;
      const offsetX = (Math.random() - 0.5) * 0.6 * shake;
      const offsetY = (Math.random() - 0.5) * 0.6 * shake;
      const offsetZ = (Math.random() - 0.5) * 0.25 * shake;
      this.camera.position.set(targetX + offsetX, targetY + offsetY, targetZ + offsetZ);
      this.camera.lookAt(this.cameraLookTarget.x, lookY, this.cameraLookTarget.z);
      this.camera.rotation.z += (Math.random() - 0.5) * 0.08 * shake;
    } else {
      this.camera.position.set(targetX, targetY, targetZ);
      this.camera.lookAt(this.cameraLookTarget.x, lookY, this.cameraLookTarget.z);
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('resize', this.onResize);
    this.clearPhysicsAndDebris();
    this.characterRig?.dispose();
    this.envRenderTarget.dispose();
    this.woodTextures.map.dispose();
    this.woodTextures.bumpMap.dispose();
    this.ironBump.dispose();
    this.curvedStaveGeo.dispose();
    this.curvedHoopTopGeo.dispose();
    this.curvedRimGeo.dispose();
    this.skyTexNormal.dispose();
    this.skyTexHot.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
