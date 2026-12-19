import * as THREE from 'three';
import { CampusBuilding } from '../data/campusData';
import {
  createCollegeSignTexture,
  createFootballPitchTexture,
  createInteriorRoomSignTexture,
  createMetalSheetTexture,
  createSolarPanelTexture,
  createTakrawCourtTexture,
} from './textures';
import { buildConstructionZoneFeatures } from './constructionSign';

export interface AdminCutawayController {
  setFloor: (floor: null | 1 | 2 | 3) => void;
  setHighlightedRoom: (roomId: string | null) => void;
}

export interface BuiltCampusAssets {
  groups: Map<string, THREE.Group>;
  windowMaterials: THREE.MeshStandardMaterial[];
  signMaterials: THREE.MeshStandardMaterial[];
  hitMeshes: THREE.Mesh[];
  waterMeshes: THREE.Mesh[];
  flagMesh: THREE.Mesh | null;
  slidingGateLeaf: THREE.Group | null;
  adminCutaway: AdminCutawayController | null;
  disposables: Array<{ dispose: () => void }>;
}

function createHipRoofGeometry(w: number, h: number, d: number, overhang = 0.8): THREE.BufferGeometry {
  const hw = w / 2 + overhang;
  const hd = d / 2 + overhang;
  const ridgeHalf = Math.max(0.5, (Math.max(w, d) - Math.min(w, d)) / 2);
  const alongX = w >= d;

  const positions: number[] = [];
  const pushTri = (a: number[], b: number[], c: number[]) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  if (alongX) {
    const r1 = [-ridgeHalf, h, 0];
    const r2 = [ridgeHalf, h, 0];
    const fl = [-hw, 0, hd];
    const fr = [hw, 0, hd];
    const br = [hw, 0, -hd];
    const bl = [-hw, 0, -hd];

    // Front trapezoid (2 tris)
    pushTri(fl, fr, r2);
    pushTri(fl, r2, r1);
    // Back trapezoid
    pushTri(br, bl, r1);
    pushTri(br, r1, r2);
    // Left & right hip triangles
    pushTri(bl, fl, r1);
    pushTri(fr, br, r2);
    // Bottom cap
    pushTri(fl, bl, br);
    pushTri(fl, br, fr);
  } else {
    const r1 = [0, h, -ridgeHalf];
    const r2 = [0, h, ridgeHalf];
    const fl = [-hw, 0, hd];
    const fr = [hw, 0, hd];
    const br = [hw, 0, -hd];
    const bl = [-hw, 0, -hd];

    pushTri(bl, fl, r2);
    pushTri(bl, r2, r1);
    pushTri(fr, br, r1);
    pushTri(fr, r1, r2);
    pushTri(fl, fr, r2);
    pushTri(br, bl, r1);
    pushTri(fl, bl, br);
    pushTri(fl, br, fr);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export function buildAllCampusBuildings(
  buildings: CampusBuilding[],
  maxAnisotropy: number,
): BuiltCampusAssets {
  const groups = new Map<string, THREE.Group>();
  const windowMaterials: THREE.MeshStandardMaterial[] = [];
  const signMaterials: THREE.MeshStandardMaterial[] = [];
  const hitMeshes: THREE.Mesh[] = [];
  const waterMeshes: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  let flagMesh: THREE.Mesh | null = null;
  let slidingGateLeaf: THREE.Group | null = null;
  let adminCutaway: AdminCutawayController | null = null;

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Shared materials for plinths, trims, and windows
  const plinthMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.85, metalness: 0.05 }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.7 }),
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.8 }),
  );
  const redAccentMat = track(
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5, metalness: 0.1 }),
  );
  const yellowTentMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55, metalness: 0.05 }),
  );

  // Create reusable window material (glows warm amber at night)
  const makeWindowMat = () => {
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        roughness: 0.15,
        metalness: 0.35,
        emissive: new THREE.Color(0xffb703),
        emissiveIntensity: 0,
      }),
    );
    windowMaterials.push(mat);
    return mat;
  };

  const mainWindowMat = makeWindowMat();

  const registerHitProxy = (group: THREE.Group, b: CampusBuilding, w: number, h: number, d: number) => {
    const hitGeo = track(new THREE.BoxGeometry(Math.max(w, 6), Math.max(h, 6), Math.max(d, 6)));
    const hitMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.set(0, Math.max(h, 6) / 2, 0);
    hitMesh.userData.buildingId = b.id;
    hitMesh.layers.enable(1);
    group.add(hitMesh);
    hitMeshes.push(hitMesh);
  };

  const addStandardWindows = (
    group: THREE.Group,
    w: number,
    h: number,
    d: number,
    floors: number,
    baseY: number,
  ) => {
    const floorH = h / floors;
    const winGeo = track(new THREE.BoxGeometry(Math.max(1.2, w * 0.78), floorH * 0.42, d + 0.18));
    const winMesh = new THREE.Mesh(winGeo, mainWindowMat);
    winMesh.castShadow = false;
    winMesh.receiveShadow = false;

    for (let f = 0; f < floors; f++) {
      const m = winMesh.clone();
      m.position.set(0, baseY + floorH * (f + 0.55), 0);
      group.add(m);
    }

    // Side window strip
    const sideWinGeo = track(new THREE.BoxGeometry(w + 0.18, floorH * 0.42, Math.max(1.2, d * 0.65)));
    for (let f = 0; f < floors; f++) {
      const m = new THREE.Mesh(sideWinGeo, mainWindowMat);
      m.position.set(0, baseY + floorH * (f + 0.55), 0);
      group.add(m);
    }
  };

  const pitchTex = track(createFootballPitchTexture(maxAnisotropy));
  const takrawTex = track(createTakrawCourtTexture(maxAnisotropy));
  const signTex = track(createCollegeSignTexture(maxAnisotropy));
  const metalSheetTex = track(createMetalSheetTexture(maxAnisotropy));
  const solarPanelTex = track(createSolarPanelTexture(maxAnisotropy));

  // Procedural galvanized horizontal-slat texture for workshop rolling steel shutter doors
  const shutterCanvas = document.createElement('canvas');
  shutterCanvas.width = 256;
  shutterCanvas.height = 256;
  const sctx = shutterCanvas.getContext('2d')!;
  sctx.fillStyle = '#cbd5e1';
  sctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    sctx.fillStyle = '#e2e8f0';
    sctx.fillRect(0, y, 256, 3);
    sctx.fillStyle = '#64748b';
    sctx.fillRect(0, y + 6, 256, 2);
  }
  // Subtle vertical guide shadow on left/right edges
  const sideShadowL = sctx.createLinearGradient(0, 0, 18, 0);
  sideShadowL.addColorStop(0, 'rgba(30,41,59,0.28)');
  sideShadowL.addColorStop(1, 'rgba(30,41,59,0)');
  sctx.fillStyle = sideShadowL;
  sctx.fillRect(0, 0, 18, 256);
  const sideShadowR = sctx.createLinearGradient(256, 0, 238, 0);
  sideShadowR.addColorStop(0, 'rgba(30,41,59,0.28)');
  sideShadowR.addColorStop(1, 'rgba(30,41,59,0)');
  sctx.fillStyle = sideShadowR;
  sctx.fillRect(238, 0, 18, 256);

  const shutterTex = track(new THREE.CanvasTexture(shutterCanvas));
  shutterTex.colorSpace = THREE.SRGBColorSpace;
  shutterTex.anisotropy = maxAnisotropy;

  const shutterMat = track(
    new THREE.MeshStandardMaterial({
      map: shutterTex,
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.62,
    }),
  );
  const shutterFrameMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.48,
      metalness: 0.55,
    }),
  );
  const shutterBoxMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.46,
      metalness: 0.58,
    }),
  );
  const shutterHandleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.35,
      metalness: 0.72,
    }),
  );
  const rampMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.85,
      metalness: 0.04,
    }),
  );

  const addWorkshopRollingDoors = (
    group: THREE.Group,
    w: number,
    d: number,
    plinthH: number,
  ) => {
    const frontDoorW = 3.4;
    const sideDoorW = 3.2;
    const doorH = 2.85;
    const offsetX = Math.max(4.9, w * 0.28);
    const offsetZ = Math.min(3.15, d * 0.24);

    const makeShutterDoor = (doorW: number): THREE.Group => {
      const doorGroup = new THREE.Group();

      // Corrugated steel shutter curtain (+Z faces outward)
      const curtain = new THREE.Mesh(
        track(new THREE.BoxGeometry(doorW, doorH, 0.08)),
        shutterMat,
      );
      curtain.position.set(0, doorH / 2, 0);
      curtain.castShadow = true;
      curtain.receiveShadow = true;

      // Left & right steel U-channel guide rails
      const jambGeo = track(new THREE.BoxGeometry(0.18, doorH + 0.16, 0.2));
      const jambL = new THREE.Mesh(jambGeo, shutterFrameMat);
      jambL.position.set(-doorW / 2 - 0.08, doorH / 2 + 0.06, 0.03);
      const jambR = jambL.clone();
      jambR.position.x = doorW / 2 + 0.08;

      // Top rolled shutter cassette housing box
      const hood = new THREE.Mesh(
        track(new THREE.BoxGeometry(doorW + 0.44, 0.38, 0.36)),
        shutterBoxMat,
      );
      hood.position.set(0, doorH + 0.18, 0.1);
      hood.castShadow = true;

      // Heavy bottom rail & T-lock pull bar
      const bottomBar = new THREE.Mesh(
        track(new THREE.BoxGeometry(doorW, 0.14, 0.12)),
        shutterFrameMat,
      );
      bottomBar.position.set(0, 0.07, 0.03);
      const handle = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.48, 0.08, 0.06)),
        shutterHandleMat,
      );
      handle.position.set(0, 0.42, 0.06);

      // Ground-level concrete access ramp sloping outward
      const ramp = new THREE.Mesh(
        track(new THREE.BoxGeometry(doorW + 0.3, plinthH, 0.78)),
        rampMat,
      );
      ramp.position.set(0, -plinthH / 2, 0.56);
      ramp.rotation.x = 0.38;
      ramp.receiveShadow = true;

      doorGroup.add(curtain, jambL, jambR, hood, bottomBar, handle, ramp);
      return doorGroup;
    };

    // Front (+Z) & Back (-Z): 2 doors each
    ([-1, 1] as const).forEach((sideZ) => {
      ([-offsetX, offsetX] as const).forEach((dx) => {
        const door = makeShutterDoor(frontDoorW);
        door.position.set(dx, plinthH, sideZ * (d / 2 + 0.12));
        door.rotation.y = sideZ === 1 ? 0 : Math.PI;
        group.add(door);
      });
    });

    // East (+X) & West (-X): 2 doors each
    ([-1, 1] as const).forEach((sideX) => {
      ([-offsetZ, offsetZ] as const).forEach((dz) => {
        const door = makeShutterDoor(sideDoorW);
        door.position.set(sideX * (w / 2 + 0.12), plinthH, dz);
        door.rotation.y = sideX === 1 ? Math.PI / 2 : -Math.PI / 2;
        group.add(door);
      });
    });
  };

  for (const b of buildings) {
    const group = new THREE.Group();
    group.position.set(b.position[0], b.position[1], b.position[2]);
    if (b.rotationY) group.rotation.y = b.rotationY;
    group.userData.buildingId = b.id;

    const [w, h, d] = b.size;
    const wallMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(b.wallColor),
        roughness: 0.78,
        metalness: 0.04,
      }),
    );
    const roofMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(b.roofColor),
        roughness: 0.42,
        metalness: 0.12,
        flatShading: true,
      }),
    );

    if (b.style === 'multi-story' || b.style === 'workshop') {
      const plinthH = 0.6;
      const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(w + 1.2, plinthH, d + 1.2)), plinthMat);
      plinth.position.y = plinthH / 2;
      plinth.receiveShadow = true;
      plinth.castShadow = true;
      group.add(plinth);

      const bodyH = h - plinthH;
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(w, bodyH, d)), wallMat);
      body.position.y = plinthH + bodyH / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      addStandardWindows(group, w, bodyH, d, b.floors || 1, plinthH);

      // Entrance portico on front (+Z or facing central road)
      const porchW = Math.min(5.2, w * 0.35);
      const porch = new THREE.Mesh(track(new THREE.BoxGeometry(porchW, 1.2, 2.2)), plinthMat);
      porch.position.set(0, plinthH + 2.8, d / 2 + 0.8);
      porch.castShadow = true;
      group.add(porch);

      const pillarGeo = track(new THREE.CylinderGeometry(0.22, 0.25, 2.8, 8));
      const pL = new THREE.Mesh(pillarGeo, wallMat);
      pL.position.set(-porchW / 2 + 0.4, plinthH + 1.4, d / 2 + 1.5);
      const pR = pL.clone();
      pR.position.x = porchW / 2 - 0.4;
      group.add(pL, pR);

      // Hip roof
      const roofH = b.style === 'multi-story' ? 3.4 : 2.8;
      const roofGeo = track(createHipRoofGeometry(w, roofH, d, 0.9));
      const roof = new THREE.Mesh(roofGeo, roofMat);
      roof.position.y = h;
      roof.castShadow = true;
      roof.receiveShadow = true;
      group.add(roof);

      // Roof ridge accent
      const ridgeLen = Math.max(1, Math.abs(w - d));
      const ridgeGeo = track(
        w >= d
          ? new THREE.BoxGeometry(ridgeLen, 0.35, 0.45)
          : new THREE.BoxGeometry(0.45, 0.35, ridgeLen),
      );
      const ridge = new THREE.Mesh(ridgeGeo, plinthMat);
      ridge.position.y = h + roofH;
      group.add(ridge);

      // Special extras per building
      if (b.id === 'B' || b.id === 'C' || b.id === 'D' || b.id === 'E') {
        addWorkshopRollingDoors(group, w, d, plinthH);
      }

      if (b.id === 'C') {
        buildConstructionZoneFeatures(group, track, darkMetalMat, mainWindowMat, d);
      }

      if (b.id === 'M') {
        // Golden royal/college crest emblem on Administration front facade
        const crest = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.95, 0)), goldMat);
        crest.position.set(0, h - 1.2, d / 2 + 0.35);
        crest.scale.set(1, 1.2, 0.35);
        group.add(crest);
      }
    } else if (b.style === 'twin-admin') {
      // M: Twin 3-story Administration Buildings joined by a 3-story connecting walkway bridge
      // Plus interactive floor-by-floor cutaway interior (Floors 1, 2, and 3)
      const plinthH = 0.6;
      const bodyH = h - plinthH; // 9.9m total -> 3.3m per floor
      const floorH = bodyH / 3;
      const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(w + 1.4, plinthH, d + 1.4)), plinthMat);
      plinth.position.y = plinthH / 2;
      plinth.receiveShadow = true;
      plinth.castShadow = true;
      group.add(plinth);

      const wingW = 13.0;
      const bridgeGap = w - wingW * 2; // 7.0m span between inner faces
      const bridgeW = bridgeGap + 0.6;
      const bridgeD = 5.4;

      const shellFloor1 = new THREE.Group();
      const shellFloor2 = new THREE.Group();
      const shellFloor3 = new THREE.Group();
      const roofsGroup = new THREE.Group();
      const interiorFloor1 = new THREE.Group();
      const interiorFloor2 = new THREE.Group();
      const interiorFloor3 = new THREE.Group();
      interiorFloor1.visible = false;
      interiorFloor2.visible = false;
      interiorFloor3.visible = false;

      group.add(
        shellFloor1,
        shellFloor2,
        shellFloor3,
        roofsGroup,
        interiorFloor1,
        interiorFloor2,
        interiorFloor3,
      );

      const floorShells = [shellFloor1, shellFloor2, shellFloor3];
      const wingBodyGeo = track(new THREE.BoxGeometry(wingW, floorH, d));
      const wingFrontWinGeo = track(new THREE.BoxGeometry(wingW * 0.78, floorH * 0.44, d + 0.18));
      const wingSideWinGeo = track(new THREE.BoxGeometry(wingW + 0.18, floorH * 0.44, d * 0.65));

      [-1, 1].forEach((side) => {
        const wingX = side * (bridgeGap / 2 + wingW / 2);

        // Split exterior walls & windows cleanly by floor (1, 2, 3)
        for (let f = 0; f < 3; f++) {
          const floorCenterY = plinthH + floorH * (f + 0.5);
          const fGroup = floorShells[f];

          const body = new THREE.Mesh(wingBodyGeo, wallMat);
          body.position.set(wingX, floorCenterY, 0);
          body.castShadow = true;
          body.receiveShadow = true;

          const winF = new THREE.Mesh(wingFrontWinGeo, mainWindowMat);
          winF.position.set(wingX, floorCenterY + floorH * 0.04, 0);

          const winS = new THREE.Mesh(wingSideWinGeo, mainWindowMat);
          winS.position.set(wingX, floorCenterY + floorH * 0.04, 0);

          fGroup.add(body, winF, winS);
        }

        // Front entrance portico (belongs to Floor 1 exterior)
        const porchW = 4.6;
        const porch = new THREE.Mesh(track(new THREE.BoxGeometry(porchW, 1.1, 2.2)), plinthMat);
        porch.position.set(wingX, plinthH + 2.75, d / 2 + 0.8);
        porch.castShadow = true;
        shellFloor1.add(porch);

        const pillarGeo = track(new THREE.CylinderGeometry(0.22, 0.25, 2.75, 8));
        const pL = new THREE.Mesh(pillarGeo, wallMat);
        pL.position.set(wingX - porchW / 2 + 0.4, plinthH + 1.38, d / 2 + 1.5);
        const pR = pL.clone();
        pR.position.x = wingX + porchW / 2 - 0.4;
        shellFloor1.add(pL, pR);

        // Golden emblem crest on Floor 3 facade
        const crest = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.75, 0)), goldMat);
        crest.position.set(wingX, h - 1.15, d / 2 + 0.25);
        crest.scale.set(1, 1.2, 0.35);
        shellFloor3.add(crest);

        // Flat Rooftop Deck (ดาดฟ้า ไม่มีหลังคา) over each twin wing
        const roofDeckSlab = new THREE.Mesh(
          track(new THREE.BoxGeometry(wingW + 0.5, 0.28, d + 0.5)),
          wallMat,
        );
        roofDeckSlab.position.set(wingX, h + 0.14, 0);
        roofDeckSlab.castShadow = true;
        roofDeckSlab.receiveShadow = true;

        const deckSurfaceMat = track(
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85, metalness: 0.05 }),
        );
        const deckPad = new THREE.Mesh(
          track(new THREE.BoxGeometry(wingW - 0.5, 0.06, d - 0.5)),
          deckSurfaceMat,
        );
        deckPad.position.set(wingX, h + 0.31, 0);
        deckPad.receiveShadow = true;

        // Perimeter parapet walls (front, back, outer side, and inner segments flanking skybridge)
        const paraH = 0.85;
        const paraY = h + 0.28 + paraH / 2;
        const frontPara = new THREE.Mesh(
          track(new THREE.BoxGeometry(wingW, paraH, 0.28)),
          wallMat,
        );
        frontPara.position.set(wingX, paraY, d / 2 - 0.14);
        frontPara.castShadow = true;

        const backPara = frontPara.clone();
        backPara.position.z = -d / 2 + 0.14;

        const outerPara = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.28, paraH, d)),
          wallMat,
        );
        outerPara.position.set(wingX + side * (wingW / 2 - 0.14), paraY, 0);
        outerPara.castShadow = true;

        const innerFlankLen = (d - bridgeD) / 2;
        const innerParaF = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.28, paraH, innerFlankLen)),
          wallMat,
        );
        innerParaF.position.set(
          wingX - side * (wingW / 2 - 0.14),
          paraY,
          bridgeD / 2 + innerFlankLen / 2,
        );
        const innerParaB = innerParaF.clone();
        innerParaB.position.z = -(bridgeD / 2 + innerFlankLen / 2);

        // Maroon architectural coping cap along front & outer parapet edges
        const frontCap = new THREE.Mesh(
          track(new THREE.BoxGeometry(wingW + 0.16, 0.14, 0.38)),
          roofMat,
        );
        frontCap.position.set(wingX, h + 0.28 + paraH + 0.07, d / 2 - 0.14);
        const backCap = frontCap.clone();
        backCap.position.z = -d / 2 + 0.14;
        const outerCap = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.38, 0.14, d + 0.16)),
          roofMat,
        );
        outerCap.position.set(wingX + side * (wingW / 2 - 0.14), h + 0.28 + paraH + 0.07, 0);

        // Rooftop stair bulkhead & service units
        const bulkhead = new THREE.Mesh(
          track(new THREE.BoxGeometry(2.6, 1.55, 2.5)),
          wallMat,
        );
        bulkhead.position.set(wingX, h + 0.34 + 0.775, -2.0);
        bulkhead.castShadow = true;
        const bulkheadCap = new THREE.Mesh(
          track(new THREE.BoxGeometry(2.9, 0.16, 2.8)),
          roofMat,
        );
        bulkheadCap.position.set(wingX, h + 0.34 + 1.63, -2.0);

        const unitBox = new THREE.Mesh(
          track(new THREE.BoxGeometry(1.5, 0.9, 1.2)),
          darkMetalMat,
        );
        unitBox.position.set(wingX + side * 3.4, h + 0.34 + 0.45, -2.2);
        unitBox.castShadow = true;

        const tankMat = track(
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.78 }),
        );
        const waterTank = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.48, 0.48, 1.3, 12)),
          tankMat,
        );
        waterTank.position.set(wingX + side * 4.9, h + 0.34 + 0.65, -2.2);
        waterTank.castShadow = true;

        roofsGroup.add(
          roofDeckSlab,
          deckPad,
          frontPara,
          backPara,
          outerPara,
          innerParaF,
          innerParaB,
          frontCap,
          backCap,
          outerCap,
          bulkhead,
          bulkheadCap,
          unitBox,
          waterTank,
        );
      });

      // 3-story Connecting Walkway Bridge between the twin buildings
      // Floor 1 breezeway columns + recessed ground passage
      const bridgeColGeo = track(new THREE.CylinderGeometry(0.24, 0.28, floorH, 8));
      for (const bx of [-1.8, 1.8]) {
        for (const bz of [-bridgeD / 2 + 0.45, bridgeD / 2 - 0.45]) {
          const col = new THREE.Mesh(bridgeColGeo, wallMat);
          col.position.set(bx, plinthH + floorH / 2, bz);
          col.castShadow = true;
          shellFloor1.add(col);
        }
      }
      const bridgeWallF1 = new THREE.Mesh(
        track(new THREE.BoxGeometry(bridgeW, floorH, bridgeD - 1.2)),
        wallMat,
      );
      bridgeWallF1.position.set(0, plinthH + floorH / 2, -0.3);
      bridgeWallF1.castShadow = true;
      shellFloor1.add(bridgeWallF1);

      // Floor 2 & Floor 3 enclosed skybridge segments
      const bridgeSegGeo = track(new THREE.BoxGeometry(bridgeW, floorH, bridgeD));
      const bridgeWinGeo = track(new THREE.BoxGeometry(bridgeW - 0.4, floorH * 0.48, bridgeD + 0.16));
      [1, 2].forEach((f) => {
        const fy = plinthH + floorH * (f + 0.5);
        const bSeg = new THREE.Mesh(bridgeSegGeo, wallMat);
        bSeg.position.y = fy;
        bSeg.castShadow = true;
        bSeg.receiveShadow = true;

        const bWin = new THREE.Mesh(bridgeWinGeo, mainWindowMat);
        bWin.position.y = fy + floorH * 0.05;

        floorShells[f].add(bSeg, bWin);
      });

      // Flat connecting rooftop deck bridge (ทางเชื่อมดาดฟ้า) between twin wings
      const bridgeDeckSlab = new THREE.Mesh(
        track(new THREE.BoxGeometry(bridgeGap - 0.5, 0.28, bridgeD + 0.4)),
        wallMat,
      );
      bridgeDeckSlab.position.y = h + 0.14;
      bridgeDeckSlab.castShadow = true;
      bridgeDeckSlab.receiveShadow = true;

      const bridgeDeckSurface = new THREE.Mesh(
        track(new THREE.BoxGeometry(bridgeGap + 0.5, 0.06, bridgeD - 0.5)),
        track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85, metalness: 0.05 })),
      );
      bridgeDeckSurface.position.y = h + 0.31;
      bridgeDeckSurface.receiveShadow = true;

      const bridgeParaF = new THREE.Mesh(
        track(new THREE.BoxGeometry(bridgeGap, 0.85, 0.28)),
        wallMat,
      );
      bridgeParaF.position.set(0, h + 0.28 + 0.425, bridgeD / 2 - 0.14);
      const bridgeParaB = bridgeParaF.clone();
      bridgeParaB.position.z = -bridgeD / 2 + 0.14;

      const bridgeCapF = new THREE.Mesh(
        track(new THREE.BoxGeometry(bridgeGap, 0.14, 0.38)),
        roofMat,
      );
      bridgeCapF.position.set(0, h + 0.28 + 0.85 + 0.07, bridgeD / 2 - 0.14);
      const bridgeCapB = bridgeCapF.clone();
      bridgeCapB.position.z = -bridgeD / 2 + 0.14;

      roofsGroup.add(
        bridgeDeckSlab,
        bridgeDeckSurface,
        bridgeParaF,
        bridgeParaB,
        bridgeCapF,
        bridgeCapB,
      );

      // --- Cutaway Interior Builder for Floors 1, 2, 3 ---
      const floorTileMat = track(
        new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 0.78, metalness: 0.02 }),
      );
      const interiorWallMat = track(
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72, metalness: 0.04 }),
      );
      const woodDeskMat = track(
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.55, metalness: 0.05 }),
      );
      const walnutMat = track(
        new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.45, metalness: 0.08 }),
      );
      const stairStepMat = track(
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6, metalness: 0.05 }),
      );
      const chairBlueMat = track(
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.65, metalness: 0.05 }),
      );
      const screenGlowMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: new THREE.Color(0x0284c7),
          emissiveIntensity: 0.6,
          roughness: 0.25,
        }),
      );

      const roomPadMap = new Map<string, { mat: THREE.MeshStandardMaterial; isStairs: boolean }>();

      const buildStaircase = (parent: THREE.Group, cx: number, baseY: number, slotW: number) => {
        const steps = 8;
        const stepW = Math.min(1.5, slotW * 0.72);
        const totalRise = 2.55;
        const totalRun = 5.4;
        for (let s = 0; s < steps; s++) {
          const frac = (s + 1) / steps;
          const step = new THREE.Mesh(
            track(new THREE.BoxGeometry(stepW, totalRise / steps, totalRun / steps + 0.05)),
            stairStepMat,
          );
          step.position.set(cx, baseY + frac * totalRise - (totalRise / steps) * 0.5, 2.5 - frac * totalRun);
          step.castShadow = true;
          parent.add(step);
        }
        // Handrail
        const rail = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.08, 0.08, 5.6)),
          darkMetalMat,
        );
        rail.position.set(cx + stepW / 2 - 0.05, baseY + totalRise * 0.6 + 0.5, -0.2);
        rail.rotation.x = Math.atan2(totalRise, totalRun);
        parent.add(rail);
      };

      const buildOfficeDesk = (parent: THREE.Group, cx: number, baseY: number, cz = 0.2) => {
        const deskTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.4, 0.08, 0.75)), woodDeskMat);
        deskTop.position.set(cx, baseY + 0.72, cz);
        deskTop.castShadow = true;
        const deskBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.25, 0.68, 0.6)), woodDeskMat);
        deskBase.position.set(cx, baseY + 0.34, cz);
        const monitor = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 0.36, 0.06)), darkMetalMat);
        monitor.position.set(cx, baseY + 0.96, cz + 0.14);
        const chair = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.55, 0.48)), chairBlueMat);
        chair.position.set(cx, baseY + 0.38, cz - 0.68);
        parent.add(deskTop, deskBase, monitor, chair);
      };

      const buildInteriorFloor = (
        floorIdx: 0 | 1 | 2,
        interiorGroup: THREE.Group,
        floorPlanSlots: NonNullable<CampusBuilding['floorPlans']>[number]['slots'],
      ) => {
        const baseY = plinthH + floorIdx * floorH;
        const innerW = w - 0.4;
        const innerD = d - 0.4;

        // Clean floor slab
        const slab = new THREE.Mesh(track(new THREE.BoxGeometry(innerW, 0.16, innerD)), floorTileMat);
        slab.position.set(0, baseY + 0.08, 0);
        slab.receiveShadow = true;
        interiorGroup.add(slab);

        // Low front glass-curb so interior is unobstructed from front, plus taller rear wall & side walls
        const backWall = new THREE.Mesh(
          track(new THREE.BoxGeometry(innerW, 2.35, 0.2)),
          interiorWallMat,
        );
        backWall.position.set(0, baseY + 1.25, -innerD / 2 + 0.1);
        backWall.castShadow = true;
        interiorGroup.add(backWall);

        const frontCurb = new THREE.Mesh(
          track(new THREE.BoxGeometry(innerW, 0.42, 0.18)),
          interiorWallMat,
        );
        frontCurb.position.set(0, baseY + 0.29, innerD / 2 - 0.09);
        interiorGroup.add(frontCurb);

        const leftEndWall = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.2, 2.35, innerD)),
          interiorWallMat,
        );
        leftEndWall.position.set(-innerW / 2 + 0.1, baseY + 1.25, 0);
        const rightEndWall = leftEndWall.clone();
        rightEndWall.position.x = innerW / 2 - 0.1;
        interiorGroup.add(leftEndWall, rightEndWall);

        // Compute left-to-right slots across X = [-innerW/2 .. +innerW/2]
        const totalSpan = floorPlanSlots.reduce((acc, s) => acc + (s.span ?? 1), 0);
        let cursorX = -innerW / 2;

        floorPlanSlots.forEach((slot, idx) => {
          const slotW = ((slot.span ?? 1) / totalSpan) * innerW;
          const cx = cursorX + slotW / 2;
          const isStairs = slot.type === 'stairs';

          // Room highlightable floor pad
          const padMat = track(
            new THREE.MeshStandardMaterial({
              color: isStairs ? 0xfef3c7 : 0xe2e8f0,
              roughness: 0.7,
              metalness: 0.05,
              emissive: new THREE.Color(0x000000),
              emissiveIntensity: 0,
            }),
          );
          roomPadMap.set(slot.id, { mat: padMat, isStairs });

          const padMesh = new THREE.Mesh(
            track(new THREE.BoxGeometry(Math.max(0.4, slotW - 0.22), 0.04, innerD - 0.5)),
            padMat,
          );
          padMesh.position.set(cx, baseY + 0.18, 0);
          padMesh.receiveShadow = true;
          interiorGroup.add(padMesh);

          // Partition wall to the left of each slot (except first)
          if (idx > 0) {
            const partWall = new THREE.Mesh(
              track(new THREE.BoxGeometry(0.14, 2.05, innerD - 0.45)),
              interiorWallMat,
            );
            partWall.position.set(cursorX, baseY + 1.1, -0.05);
            partWall.castShadow = true;
            interiorGroup.add(partWall);
          }

          // Furniture by room role
          if (isStairs) {
            buildStaircase(interiorGroup, cx, baseY + 0.16, slotW);
          } else if (slot.id === 'm-1-vip' || slot.id === 'm-2-online-meet') {
            const tblW = Math.min(3.0, slotW * 0.65);
            const tbl = new THREE.Mesh(track(new THREE.BoxGeometry(tblW, 0.1, 1.5)), walnutMat);
            tbl.position.set(cx, baseY + 0.85, 0.2);
            tbl.castShadow = true;
            const leg = new THREE.Mesh(
              track(new THREE.BoxGeometry(tblW * 0.65, 0.65, 0.6)),
              darkMetalMat,
            );
            leg.position.set(cx, baseY + 0.48, 0.2);
            interiorGroup.add(tbl, leg);
            for (const sz of [-0.95, 1.35]) {
              for (const sx of [-tblW * 0.28, tblW * 0.28]) {
                const c = new THREE.Mesh(
                  track(new THREE.BoxGeometry(0.42, 0.55, 0.42)),
                  chairBlueMat,
                );
                c.position.set(cx + sx, baseY + 0.45, sz);
                interiorGroup.add(c);
              }
            }
            if (slot.id === 'm-2-online-meet') {
              const wallTv = new THREE.Mesh(
                track(new THREE.BoxGeometry(Math.min(2.6, slotW * 0.68), 1.2, 0.1)),
                screenGlowMat,
              );
              wallTv.position.set(cx, baseY + 1.55, -innerD / 2 + 0.28);
              interiorGroup.add(wallTv);
            }
          } else if (slot.id === 'm-2-director') {
            // Executive Director suite
            const execDesk = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.78, 0.95)), walnutMat);
            execDesk.position.set(cx, baseY + 0.55, 0.2);
            execDesk.castShadow = true;
            const execChair = new THREE.Mesh(
              track(new THREE.BoxGeometry(0.62, 0.82, 0.58)),
              roofMat,
            );
            execChair.position.set(cx, baseY + 0.58, -0.75);
            interiorGroup.add(execDesk, execChair);
          } else if (slot.id === 'm-2-vp-academic') {
            // 4 sub-unit stations: งานหลักสูตร งานวิชาการ งานวัดผล งานทวิภาคี
            for (const ox of [-1.1, 1.1]) {
              for (const oz of [-1.2, 1.2]) {
                buildOfficeDesk(interiorGroup, cx + ox, baseY + 0.16, oz);
              }
            }
          } else if (slot.id === 'm-3-av') {
            // 3rd Floor Audio-Visual Auditorium (ห้องโสตทัศนศึกษา)
            const screenFrame = new THREE.Mesh(
              track(new THREE.BoxGeometry(12.5, 2.0, 0.18)),
              darkMetalMat,
            );
            screenFrame.position.set(0, baseY + 1.45, -innerD / 2 + 0.32);
            const screenFace = new THREE.Mesh(
              track(new THREE.BoxGeometry(11.8, 1.65, 0.08)),
              screenGlowMat,
            );
            screenFace.position.set(0, baseY + 1.45, -innerD / 2 + 0.42);
            const podium = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 1.05, 0.7)), walnutMat);
            podium.position.set(-4.5, baseY + 0.7, -2.5);
            interiorGroup.add(screenFrame, screenFace, podium);

            // Rows of auditorium seating
            const rowCount = 3;
            for (let r = 0; r < rowCount; r++) {
              const rowBench = new THREE.Mesh(
                track(new THREE.BoxGeometry(16, 0.55 + r * 0.18, 0.9)),
                chairBlueMat,
              );
              rowBench.position.set(0, baseY + 0.42 + r * 0.09, -0.5 + r * 1.75);
              rowBench.castShadow = true;
              interiorGroup.add(rowBench);
            }
          } else {
            buildOfficeDesk(interiorGroup, cx, baseY + 0.16, 0.15);
          }

          // Readable Thai plaque above the room
          const signTex = track(
            createInteriorRoomSignTexture(slot.shortName, isStairs, maxAnisotropy),
          );
          const signMat = track(
            new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }),
          );
          const signW = slot.id === 'm-3-av' ? 8.2 : Math.max(2.0, Math.min(3.5, slotW * 0.92));
          const signH = signW * (160 / 512);
          const signMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(signW, signH)), signMat);
          signMesh.position.set(cx, baseY + 2.65, 0.5);
          signMesh.rotation.x = -Math.PI / 5;
          interiorGroup.add(signMesh);

          cursorX += slotW;
        });
      };

      const plans = b.floorPlans ?? [];
      const f1Plan = plans.find((p) => p.floor === 1);
      const f2Plan = plans.find((p) => p.floor === 2);
      const f3Plan = plans.find((p) => p.floor === 3);
      if (f1Plan) buildInteriorFloor(0, interiorFloor1, f1Plan.slots);
      if (f2Plan) buildInteriorFloor(1, interiorFloor2, f2Plan.slots);
      if (f3Plan) buildInteriorFloor(2, interiorFloor3, f3Plan.slots);

      adminCutaway = {
        setFloor: (floor) => {
          if (floor === null) {
            shellFloor1.visible = true;
            shellFloor2.visible = true;
            shellFloor3.visible = true;
            roofsGroup.visible = true;
            interiorFloor1.visible = false;
            interiorFloor2.visible = false;
            interiorFloor3.visible = false;
          } else if (floor === 1) {
            shellFloor1.visible = false;
            shellFloor2.visible = false;
            shellFloor3.visible = false;
            roofsGroup.visible = false;
            interiorFloor1.visible = true;
            interiorFloor2.visible = false;
            interiorFloor3.visible = false;
          } else if (floor === 2) {
            shellFloor1.visible = true;
            shellFloor2.visible = false;
            shellFloor3.visible = false;
            roofsGroup.visible = false;
            interiorFloor1.visible = false;
            interiorFloor2.visible = true;
            interiorFloor3.visible = false;
          } else {
            shellFloor1.visible = true;
            shellFloor2.visible = true;
            shellFloor3.visible = false;
            roofsGroup.visible = false;
            interiorFloor1.visible = false;
            interiorFloor2.visible = false;
            interiorFloor3.visible = true;
          }
        },
        setHighlightedRoom: (roomId) => {
          roomPadMap.forEach((entry, id) => {
            if (roomId && id === roomId) {
              entry.mat.color.setHex(0x60a5fa);
              entry.mat.emissive.setHex(0x2563eb);
              entry.mat.emissiveIntensity = 0.55;
            } else {
              entry.mat.color.setHex(entry.isStairs ? 0xfef3c7 : 0xe2e8f0);
              entry.mat.emissive.setHex(0x000000);
              entry.mat.emissiveIntensity = 0;
            }
          });
        },
      };
    } else if (b.style === 'workshop-L') {
      // H: L-shaped workshop building
      const plinthH = 0.5;
      const wing1W = w;
      const wing1D = 6.2;
      const wing2W = 6.5;
      const wing2D = d - wing1D;

      const body1 = new THREE.Mesh(track(new THREE.BoxGeometry(wing1W, h - plinthH, wing1D)), wallMat);
      body1.position.set(0, plinthH + (h - plinthH) / 2, d / 2 - wing1D / 2);
      body1.castShadow = true;
      body1.receiveShadow = true;
      const roof1 = new THREE.Mesh(track(createHipRoofGeometry(wing1W, 2.5, wing1D, 0.7)), roofMat);
      roof1.position.set(0, h, d / 2 - wing1D / 2);
      roof1.castShadow = true;

      const body2 = new THREE.Mesh(track(new THREE.BoxGeometry(wing2W, h - plinthH, wing2D)), wallMat);
      body2.position.set(-w / 2 + wing2W / 2, plinthH + (h - plinthH) / 2, -d / 2 + wing2D / 2);
      body2.castShadow = true;
      body2.receiveShadow = true;
      const roof2 = new THREE.Mesh(track(createHipRoofGeometry(wing2W, 2.5, wing2D, 0.7)), roofMat);
      roof2.position.set(-w / 2 + wing2W / 2, h, -d / 2 + wing2D / 2);
      roof2.castShadow = true;

      const win1 = new THREE.Mesh(
        track(new THREE.BoxGeometry(wing1W * 0.8, 2.0, wing1D + 0.16)),
        mainWindowMat,
      );
      win1.position.set(0, plinthH + 2.8, d / 2 - wing1D / 2);

      const win2 = new THREE.Mesh(
        track(new THREE.BoxGeometry(wing2W + 0.16, 2.0, wing2D * 0.75)),
        mainWindowMat,
      );
      win2.position.set(-w / 2 + wing2W / 2, plinthH + 2.8, -d / 2 + wing2D / 2);

      group.add(body1, roof1, body2, roof2, win1, win2);
    } else if (b.style === 'workshop-stepped') {
      // F: Wide stepped electrical workshop at north center
      const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(w + 1.5, 0.6, d + 1.5)), plinthMat);
      plinth.position.y = 0.3;
      plinth.receiveShadow = true;
      const mainBody = new THREE.Mesh(track(new THREE.BoxGeometry(w, h - 0.6, d * 0.75)), wallMat);
      mainBody.position.y = 0.6 + (h - 0.6) / 2;
      mainBody.castShadow = true;
      const centerWing = new THREE.Mesh(track(new THREE.BoxGeometry(w * 0.48, h, d * 0.35)), wallMat);
      centerWing.position.set(0, h / 2, d * 0.42);
      centerWing.castShadow = true;

      const win = new THREE.Mesh(
        track(new THREE.BoxGeometry(w * 0.86, 2.2, d * 0.75 + 0.18)),
        mainWindowMat,
      );
      win.position.set(0, 3.6, 0);

      const roof1 = new THREE.Mesh(track(createHipRoofGeometry(w, 2.8, d * 0.75, 0.8)), roofMat);
      roof1.position.y = h;
      roof1.castShadow = true;
      const roof2 = new THREE.Mesh(track(createHipRoofGeometry(w * 0.48, 2.2, d * 0.35, 0.6)), roofMat);
      roof2.position.set(0, h, d * 0.42);
      roof2.castShadow = true;

      group.add(plinth, mainBody, centerWing, win, roof1, roof2);
    } else if (b.style === 'hall') {
      // L (หอประชุมกาญจนาภิเษก - โรงอาหาร) & SUPPLY (งานพัสดุ): Stepped maroon Thai-style roof
      if (b.id === 'L') {
        const plinthH = 0.5;
        const groundH = 3.8;
        const upperH = h - plinthH - groundH;

        const plinth = new THREE.Mesh(
          track(new THREE.BoxGeometry(w + 1.4, plinthH, d + 1.4)),
          plinthMat,
        );
        plinth.position.y = plinthH / 2;
        plinth.receiveShadow = true;
        plinth.castShadow = true;

        // Clean light canteen floor slab
        const floorSurface = new THREE.Mesh(
          track(new THREE.BoxGeometry(w - 0.4, 0.08, d - 0.4)),
          track(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 })),
        );
        floorSurface.position.y = plinthH + 0.04;
        floorSurface.receiveShadow = true;

        // Open ground floor perimeter structural columns (all 4 sides open)
        const colGeo = track(new THREE.BoxGeometry(0.65, groundH, 0.65));
        const xCols = [-w / 2 + 0.7, -w / 4, 0, w / 4, w / 2 - 0.7];
        xCols.forEach((cx) => {
          [-d / 2 + 0.7, d / 2 - 0.7].forEach((cz) => {
            const col = new THREE.Mesh(colGeo, wallMat);
            col.position.set(cx, plinthH + groundH / 2, cz);
            col.castShadow = true;
            col.receiveShadow = true;
            group.add(col);
          });
        });

        // Student dining table-and-bench sets covering ~60% of the open ground-floor area
        const tableTopMat = track(
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.1 }),
        );
        const benchMat = track(
          new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.55 }),
        );
        const topGeo = track(new THREE.BoxGeometry(2.7, 0.1, 1.05));
        const benchGeo = track(new THREE.BoxGeometry(2.6, 0.09, 0.36));
        const legGeo = track(new THREE.BoxGeometry(0.1, 0.72, 1.85));

        const tableColsX = [-6.8, -2.5, 1.8, 6.1]; // Occupies ~60% of width, leaving ~40% open walkway/aisles
        const tableRowsZ = [-3.6, 0.0, 3.6];
        tableColsX.forEach((tx) => {
          tableRowsZ.forEach((tz) => {
            const set = new THREE.Group();
            set.position.set(tx, plinthH + 0.08, tz);

            const top = new THREE.Mesh(topGeo, tableTopMat);
            top.position.y = 0.74;
            top.castShadow = true;

            const benchN = new THREE.Mesh(benchGeo, benchMat);
            benchN.position.set(0, 0.44, -0.78);
            benchN.castShadow = true;

            const benchS = new THREE.Mesh(benchGeo, benchMat);
            benchS.position.set(0, 0.44, 0.78);
            benchS.castShadow = true;

            const legL = new THREE.Mesh(legGeo, darkMetalMat);
            legL.position.set(-0.95, 0.36, 0);
            const legR = legL.clone();
            legR.position.x = 0.95;

            set.add(top, benchN, benchS, legL, legR);
            group.add(set);
          });
        });

        // Warm LED light strips under the 2nd floor ceiling for night visibility in the canteen
        const canteenLight1 = new THREE.Mesh(
          track(new THREE.BoxGeometry(w - 5, 0.14, 0.45)),
          mainWindowMat,
        );
        canteenLight1.position.set(0, plinthH + groundH - 0.1, -2.6);
        const canteenLight2 = canteenLight1.clone();
        canteenLight2.position.z = 2.6;

        // 2nd Floor Enclosed Auditorium (หอประชุมกาญจนาภิเษก) above the open canteen
        const upperBody = new THREE.Mesh(
          track(new THREE.BoxGeometry(w, upperH, d)),
          wallMat,
        );
        upperBody.position.y = plinthH + groundH + upperH / 2;
        upperBody.castShadow = true;
        upperBody.receiveShadow = true;

        addStandardWindows(group, w, upperH, d, 1, plinthH + groundH);

        const roof1 = new THREE.Mesh(track(createHipRoofGeometry(w, 2.2, d, 1.0)), roofMat);
        roof1.position.y = h;
        roof1.castShadow = true;

        const roof2 = new THREE.Mesh(
          track(createHipRoofGeometry(w * 0.8, 2.4, d * 0.72, 0.7)),
          roofMat,
        );
        roof2.position.y = h + 1.4;
        roof2.castShadow = true;

        const trim = new THREE.Mesh(
          track(new THREE.BoxGeometry(w * 0.45, 0.35, 0.35)),
          goldMat,
        );
        trim.position.y = h + 3.8;

        group.add(plinth, floorSurface, canteenLight1, canteenLight2, upperBody, roof1, roof2, trim);
      } else {
        const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(w + 1.4, 0.7, d + 1.4)), plinthMat);
        plinth.position.y = 0.35;
        plinth.receiveShadow = true;

        const body = new THREE.Mesh(track(new THREE.BoxGeometry(w, h - 0.7, d)), wallMat);
        body.position.y = 0.7 + (h - 0.7) / 2;
        body.castShadow = true;
        body.receiveShadow = true;

        addStandardWindows(group, w, h - 0.7, d, b.floors || 1, 0.7);

        const roof1 = new THREE.Mesh(track(createHipRoofGeometry(w, 2.2, d, 1.0)), roofMat);
        roof1.position.y = h;
        roof1.castShadow = true;

        const roof2 = new THREE.Mesh(track(createHipRoofGeometry(w * 0.8, 2.4, d * 0.72, 0.7)), roofMat);
        roof2.position.y = h + 1.4;
        roof2.castShadow = true;

        const trim = new THREE.Mesh(
          track(new THREE.BoxGeometry(w * 0.45, 0.35, 0.35)),
          goldMat,
        );
        trim.position.y = h + 3.8;

        group.add(plinth, body, roof1, roof2, trim);

        // Landscaped garden area on the North (-Z) side of SUPPLY:
        // When standing at Dome O (+X) and facing SUPPLY (-X), the building sits on the LEFT (+Z) and the garden sits on the RIGHT (-Z)
        if (b.id === 'SUPPLY') {
          const gardenGroup = new THREE.Group();
          gardenGroup.position.set(0, 0, -11.5); // World center [-14.5, 0, -34.0]

          const lawnMat = track(
            new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.9 }),
          );
          const curbMat = track(
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 }),
          );
          const pathStoneMat = track(
            new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85 }),
          );
          const bushMat = track(
            new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.82, flatShading: true }),
          );
          const flowerMat = track(
            new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.7, flatShading: true }),
          );
          const benchWoodMat = track(
            new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 }),
          );
          const treeTrunkMat = track(
            new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9, flatShading: true }),
          );

          const gardenW = 10.6;
          const gardenD = 11.4;
          const border = new THREE.Mesh(
            track(new THREE.BoxGeometry(gardenW + 0.5, 0.14, gardenD + 0.5)),
            curbMat,
          );
          border.position.y = 0.07;
          border.receiveShadow = true;

          const lawn = new THREE.Mesh(
            track(new THREE.BoxGeometry(gardenW, 0.18, gardenD)),
            lawnMat,
          );
          lawn.position.y = 0.09;
          lawn.receiveShadow = true;
          gardenGroup.add(border, lawn);

          // Curved sandstone stepping-stone footpath across the garden
          const stoneGeo = track(new THREE.CylinderGeometry(0.62, 0.65, 0.08, 8));
          for (let s = 0; s < 6; s++) {
            const sx = -4.0 + s * 1.6;
            const sz = Math.sin(s * 0.85) * 1.1;
            const st = new THREE.Mesh(stoneGeo, pathStoneMat);
            st.position.set(sx, 0.19, sz);
            st.receiveShadow = true;
            gardenGroup.add(st);
          }

          // Garden wooden bench
          const gBench = new THREE.Mesh(
            track(new THREE.BoxGeometry(2.3, 0.45, 0.75)),
            benchWoodMat,
          );
          gBench.position.set(0.4, 0.38, -2.5);
          gBench.castShadow = true;
          gardenGroup.add(gBench);

          // Ornamental bushes & flowers well outside building walls
          const bushGeo = track(new THREE.DodecahedronGeometry(0.65, 0));
          const flowerGeo = track(new THREE.DodecahedronGeometry(0.28, 0));
          const shrubSpots: Array<[number, number, boolean]> = [
            [-3.8, -3.8, true],
            [-3.5, 3.6, false],
            [3.6, -3.5, true],
            [3.4, 3.4, true],
            [-0.4, 4.1, false],
          ];
          shrubSpots.forEach(([sx, sz, hasFlower]) => {
            const bush = new THREE.Mesh(bushGeo, bushMat);
            bush.position.set(sx, 0.52, sz);
            bush.scale.set(1.1, 0.78, 1.1);
            bush.castShadow = true;
            gardenGroup.add(bush);
            if (hasFlower) {
              const fl = new THREE.Mesh(flowerGeo, flowerMat);
              fl.position.set(sx + 0.15, 0.92, sz - 0.1);
              gardenGroup.add(fl);
            }
          });

          // Two ornamental garden shade trees on the garden lawn (clear of building)
          const gTrunkGeo = track(new THREE.CylinderGeometry(0.22, 0.34, 1.9, 6));
          const gCrownGeo = track(new THREE.DodecahedronGeometry(1.55, 0));
          [
            [-2.8, -2.8],
            [2.6, 2.2],
          ].forEach(([tx, tz]) => {
            const tr = new THREE.Mesh(gTrunkGeo, treeTrunkMat);
            tr.position.set(tx, 1.05, tz);
            tr.castShadow = true;
            const cr = new THREE.Mesh(gCrownGeo, bushMat);
            cr.position.set(tx, 3.1, tz);
            cr.castShadow = true;
            gardenGroup.add(tr, cr);
          });

          group.add(gardenGroup);
        }
      }
    } else if (b.style === 'dome') {
      // O: โดม อเนกประสงค์ — Metal-sheet roof with 80% solar panels, open on all 4 sides, open activity plaza inside
      const floor = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.4, d)), plinthMat);
      floor.position.y = 0.2;
      floor.receiveShadow = true;

      // Clean open multi-purpose activity plaza surface inside
      const plazaMat = track(
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.82, metalness: 0.04 }),
      );
      const innerPlaza = new THREE.Mesh(
        track(new THREE.BoxGeometry(w - 2.4, 0.08, d - 2.4)),
        plazaMat,
      );
      innerPlaza.position.y = 0.44;
      innerPlaza.receiveShadow = true;

      // Subtle painted border framing the open activity courtyard
      const borderLineMat = track(
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.7 }),
      );
      const lineN = new THREE.Mesh(track(new THREE.BoxGeometry(w - 5, 0.04, 0.28)), borderLineMat);
      lineN.position.set(0, 0.49, -d / 2 + 2.5);
      const lineS = lineN.clone();
      lineS.position.z = d / 2 - 2.5;
      const lineW = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.04, d - 5)), borderLineMat);
      lineW.position.set(-w / 2 + 2.5, 0.49, 0);
      const lineE = lineW.clone();
      lineE.position.x = w / 2 - 2.5;
      group.add(lineN, lineS, lineW, lineE);

      // Open-sided steel support columns along North & South perimeters (all 4 sides completely open)
      const colGeo = track(new THREE.CylinderGeometry(0.26, 0.3, 5.9, 8));
      for (let i = -3; i <= 3; i++) {
        const cx = (i / 3) * (w / 2 - 1.5);
        const colN = new THREE.Mesh(colGeo, darkMetalMat);
        colN.position.set(cx, 2.95, -d / 2 + 0.7);
        colN.castShadow = true;
        const colS = colN.clone();
        colS.position.z = d / 2 - 0.7;
        group.add(colN, colS);
      }

      // Steel truss arches underneath the metal-sheet roof
      const domeRadius = d / 2 + 0.7;
      const archScaleY = 0.38;
      const bandGeo = track(
        new THREE.TorusGeometry(domeRadius - 0.12, 0.2, 6, 20, Math.PI),
      );
      for (let i = -3; i <= 3; i++) {
        const band = new THREE.Mesh(bandGeo, darkMetalMat);
        band.rotation.y = Math.PI / 2;
        band.scale.set(1, archScaleY, 1);
        band.position.set((i / 3) * (w / 2 - 1.5), 5.85, 0);
        group.add(band);
      }

      // Corrugated Metal-Sheet Curved Roof (strictly top arch: theta 0 -> PI after rotateZ(PI/2))
      const roofLength = w + 1.6;
      const metalRoofGeo = track(
        new THREE.CylinderGeometry(
          domeRadius,
          domeRadius,
          roofLength,
          24,
          1,
          true,
          0,
          Math.PI,
        ),
      );
      metalRoofGeo.rotateZ(Math.PI / 2);
      const metalRoofMat = track(
        new THREE.MeshStandardMaterial({
          map: metalSheetTex,
          color: 0xe2e8f0,
          roughness: 0.36,
          metalness: 0.62,
          side: THREE.DoubleSide,
        }),
      );
      const metalRoof = new THREE.Mesh(metalRoofGeo, metalRoofMat);
      metalRoof.scale.set(1, archScaleY, 1);
      metalRoof.position.y = 5.85;
      metalRoof.castShadow = true;
      metalRoof.receiveShadow = true;

      // Solar Panel Array covering ~80% of the metal-sheet roof area centered on top
      const solarLength = roofLength * 0.895;
      const solarArc = Math.PI * 0.895;
      const solarThetaStart = (Math.PI - solarArc) / 2;
      const solarGeo = track(
        new THREE.CylinderGeometry(
          domeRadius + 0.24,
          domeRadius + 0.24,
          solarLength,
          24,
          1,
          true,
          solarThetaStart,
          solarArc,
        ),
      );
      solarGeo.rotateZ(Math.PI / 2);
      const solarMat = track(
        new THREE.MeshStandardMaterial({
          map: solarPanelTex,
          roughness: 0.18,
          metalness: 0.55,
          side: THREE.DoubleSide,
        }),
      );
      const solarArray = new THREE.Mesh(solarGeo, solarMat);
      solarArray.scale.set(1, archScaleY, 1);
      solarArray.position.y = 5.85;
      solarArray.castShadow = true;
      solarArray.receiveShadow = true;

      // Overhead warm LED light bars inside the open dome for night illumination
      const domeGlow1 = new THREE.Mesh(
        track(new THREE.BoxGeometry(w - 6, 0.22, 0.65)),
        mainWindowMat,
      );
      domeGlow1.position.set(0, 8.8, -3.5);
      const domeGlow2 = domeGlow1.clone();
      domeGlow2.position.set(0, 8.8, 3.5);

      group.add(floor, innerPlaza, metalRoof, solarArray, domeGlow1, domeGlow2);
    } else if (b.style === 'field') {
      // R & T: Football field with pitch texture + 3D goalposts
      const border = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 2, 0.25, d + 2)),
        track(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.9 })),
      );
      border.position.y = 0.12;
      border.receiveShadow = true;

      const pitch = new THREE.Mesh(
        track(new THREE.PlaneGeometry(w, d)),
        track(
          new THREE.MeshStandardMaterial({
            map: pitchTex,
            roughness: 0.88,
            metalness: 0.0,
            polygonOffset: true,
            polygonOffsetFactor: -1,
          }),
        ),
      );
      pitch.rotation.x = -Math.PI / 2;
      pitch.position.y = 0.28;
      pitch.receiveShadow = true;

      // 3D Goalposts (North & South)
      const postMat = track(
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.4 }),
      );
      const goalW = Math.min(6.5, w * 0.22);
      const goalH = 2.1;
      [-d / 2 + 2.2, d / 2 - 2.2].forEach((gz) => {
        const postL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.1, 0.1, goalH, 6)), postMat);
        postL.position.set(-goalW / 2, 0.28 + goalH / 2, gz);
        const postR = postL.clone();
        postR.position.x = goalW / 2;
        const crossbar = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.1, 0.1, goalW, 6)),
          postMat,
        );
        crossbar.rotation.z = Math.PI / 2;
        crossbar.position.set(0, 0.28 + goalH, gz);
        group.add(postL, postR, crossbar);
      });

      group.add(border, pitch);
    } else if (b.style === 'takraw') {
      // S: Sepak Takraw courts
      const pad = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 1, 0.28, d + 1)),
        plinthMat,
      );
      pad.position.y = 0.14;
      pad.receiveShadow = true;

      const courts = new THREE.Mesh(
        track(new THREE.PlaneGeometry(w, d)),
        track(
          new THREE.MeshStandardMaterial({
            map: takrawTex,
            roughness: 0.78,
            polygonOffset: true,
            polygonOffsetFactor: -1,
          }),
        ),
      );
      courts.rotation.x = -Math.PI / 2;
      courts.position.y = 0.3;
      courts.receiveShadow = true;

      // 2 tiny nets
      [-d / 4, d / 4].forEach((nz) => {
        const net = new THREE.Mesh(
          track(new THREE.BoxGeometry(w * 0.68, 0.7, 0.08)),
          track(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })),
        );
        net.position.set(0, 0.9, nz);
        group.add(net);
      });

      group.add(pad, courts);
    } else if (b.style === 'plaza-q') {
      // Q: ลานพระวิษณุ — Open green lawn & paved plaza with open-air standing Phra Witsanukam statue (no tents, no roof)
      const lawn = new THREE.Mesh(
        track(new THREE.BoxGeometry(w, 0.22, d)),
        track(new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.88 })),
      );
      lawn.position.y = 0.11;
      lawn.receiveShadow = true;

      const walkway = new THREE.Mesh(
        track(new THREE.BoxGeometry(w - 8, 0.26, d - 6)),
        plinthMat,
      );
      walkway.position.set(3, 0.14, 0);
      walkway.receiveShadow = true;

      // Subtle clean paved plaza center trim
      const innerPlazaTrim = new THREE.Mesh(
        track(new THREE.BoxGeometry(w - 13, 0.04, d - 11)),
        track(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 })),
      );
      innerPlazaTrim.position.set(4.5, 0.28, 0);
      innerPlazaTrim.receiveShadow = true;

      // Open-air Standing Phra Witsanukam Statue (องค์พระวิษณุกรรมองค์ยืน) on West side (no roof)
      const shrine = new THREE.Group();
      shrine.position.set(-13.5, 0.22, 0);
      shrine.rotation.y = Math.PI * 0.35;

      const base = new THREE.Mesh(track(new THREE.BoxGeometry(4.8, 0.6, 4.8)), plinthMat);
      base.position.y = 0.3;
      base.receiveShadow = true;

      const tier1 = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.55, 3.2)), goldMat);
      tier1.position.y = 0.88;
      tier1.castShadow = true;

      const lotusBase = new THREE.Mesh(track(new THREE.CylinderGeometry(1.15, 1.35, 0.4, 12)), goldMat);
      lotusBase.position.y = 1.35;
      lotusBase.castShadow = true;

      // Standing Phra Witsanukam figure
      const lowerRobe = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.42, 0.56, 1.35, 10)),
        goldMat,
      );
      lowerRobe.position.y = 2.22;
      lowerRobe.castShadow = true;

      const belt = new THREE.Mesh(track(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 10)), goldMat);
      belt.position.y = 2.9;

      const torso = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.48, 0.38, 1.05, 10)),
        goldMat,
      );
      torso.position.y = 3.45;
      torso.castShadow = true;

      const sash = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 1.05, 0.86)), goldMat);
      sash.position.set(0, 3.45, 0);
      sash.rotation.z = 0.42;

      const armR = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.11, 0.95, 8)), goldMat);
      armR.position.set(0.58, 3.35, 0.12);
      armR.rotation.z = 0.28;
      armR.rotation.x = -0.35;
      armR.castShadow = true;

      // Traditional artisan staff / plumb-line attribute held in right hand
      const staff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 6)), goldMat);
      staff.position.set(0.74, 2.95, 0.38);

      const armL = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.11, 0.9, 8)), goldMat);
      armL.position.set(-0.54, 3.42, 0.15);
      armL.rotation.z = -0.35;
      armL.rotation.x = -0.45;
      armL.castShadow = true;

      const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 10, 10)), goldMat);
      head.position.y = 4.25;
      head.castShadow = true;

      const crown = new THREE.Mesh(track(new THREE.ConeGeometry(0.28, 0.88, 8)), goldMat);
      crown.position.y = 4.82;
      crown.castShadow = true;

      shrine.add(
        base,
        tier1,
        lotusBase,
        lowerRobe,
        belt,
        torso,
        sash,
        armR,
        staff,
        armL,
        head,
        crown,
      );

      group.add(lawn, walkway, innerPlazaTrim, shrine);
    } else if (b.style === 'gate-sign') {
      // Main Entrance Arch + Signboard "วิทยาลัยเทคนิคสุโขทัย"
      const pillarGeo = track(new THREE.BoxGeometry(1.6, 4.6, 1.6));
      const pL = new THREE.Mesh(pillarGeo, wallMat);
      pL.position.set(-7.2, 2.3, 0);
      pL.castShadow = true;
      const pR = pL.clone();
      pR.position.x = 7.2;

      const capGeo = track(new THREE.BoxGeometry(2.1, 0.6, 2.1));
      const capL = new THREE.Mesh(capGeo, goldMat);
      capL.position.set(-7.2, 4.8, 0);
      const capR = capL.clone();
      capR.position.x = 7.2;

      // Illuminated College Signboard next to the entrance (facing South highway, clear of front wall)
      const signZ = 1.05;
      const signPlinth = new THREE.Mesh(track(new THREE.BoxGeometry(12.0, 1.1, 1.2)), plinthMat);
      signPlinth.position.set(14.5, 0.55, signZ);
      signPlinth.castShadow = true;

      const signMat = track(
        new THREE.MeshStandardMaterial({
          map: signTex,
          roughness: 0.35,
          metalness: 0.1,
          emissive: new THREE.Color(0xffffff),
          emissiveMap: signTex,
          emissiveIntensity: 0.05,
        }),
      );
      signMaterials.push(signMat);

      const signFrame = new THREE.Mesh(
        track(new THREE.BoxGeometry(11.6, 3.1, 0.5)),
        darkMetalMat,
      );
      signFrame.position.set(14.5, 2.65, signZ);
      signFrame.castShadow = true;

      const signFront = new THREE.Mesh(track(new THREE.PlaneGeometry(11.2, 2.8)), signMat);
      signFront.position.set(14.5, 2.65, signZ + 0.28);

      const signBack = signFront.clone();
      signBack.rotation.y = Math.PI;
      signBack.position.z = signZ - 0.28;

      group.add(pL, pR, capL, capR, signPlinth, signFrame, signFront, signBack);
    } else if (b.style === 'guardhouse') {
      // ป้อมยาม (Guardhouse on LEFT inside entrance + barrier arm)
      const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(w + 0.8, 0.4, d + 0.8)), plinthMat);
      plinth.position.y = 0.2;
      const booth = new THREE.Mesh(track(new THREE.BoxGeometry(w, 2.8, d)), wallMat);
      booth.position.y = 1.8;
      booth.castShadow = true;

      const win = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.16, 1.1, d + 0.16)),
        mainWindowMat,
      );
      win.position.y = 2.1;

      const roof = new THREE.Mesh(track(createHipRoofGeometry(w, 1.4, d, 0.6)), roofMat);
      roof.position.y = 3.2;
      roof.castShadow = true;

      // Red/white traffic barrier arm extending toward road
      const armPost = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 1.2, 0.5)), goldMat);
      armPost.position.set(w / 2 + 1.1, 0.6, 0);
      const arm = new THREE.Mesh(track(new THREE.BoxGeometry(5.5, 0.18, 0.18)), redAccentMat);
      arm.position.set(w / 2 + 3.7, 1.05, 0);
      arm.castShadow = true;

      group.add(plinth, booth, win, roof, armPost, arm);
    } else if (b.style === 'shrine') {
      // องค์พระ (Open-air standing golden female statue, no roof)
      const statueGoldMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          metalness: 0.72,
          roughness: 0.22,
          flatShading: true,
        }),
      );

      const base = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.55, d)), plinthMat);
      base.position.y = 0.28;
      base.receiveShadow = true;

      const pedestal = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.4, 1.7, 0.6, 12)),
        statueGoldMat,
      );
      pedestal.position.y = 0.85;
      pedestal.castShadow = true;

      const lotusRing = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.0, 1.25, 0.42, 12)),
        statueGoldMat,
      );
      lotusRing.position.y = 1.36;
      lotusRing.castShadow = true;

      // Graceful standing golden female figure
      const ladyGroup = new THREE.Group();
      ladyGroup.position.y = 1.56;

      // Long flowing robe / skirt
      const robe = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.36, 0.72, 1.95, 12)),
        statueGoldMat,
      );
      robe.position.y = 0.98;
      robe.castShadow = true;

      // Slender waist & upper torso
      const waist = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.38, 0.31, 0.48, 10)),
        statueGoldMat,
      );
      waist.position.y = 2.12;
      waist.castShadow = true;

      const upperBody = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.33, 0.4, 0.52, 10)),
        statueGoldMat,
      );
      upperBody.position.y = 2.58;
      upperBody.castShadow = true;

      // Diagonal golden shawl / sabai drape
      const sabai = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.18, 1.05, 0.72)),
        statueGoldMat,
      );
      sabai.position.set(0, 2.38, 0);
      sabai.rotation.z = -0.38;

      // Graceful arms (right raised gently in blessing, left lowered)
      const rightArm = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.1, 0.085, 0.85, 8)),
        statueGoldMat,
      );
      rightArm.position.set(0.44, 2.52, 0.16);
      rightArm.rotation.z = 0.42;
      rightArm.rotation.x = -0.55;
      rightArm.castShadow = true;

      const leftArm = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.1, 0.085, 0.95, 8)),
        statueGoldMat,
      );
      leftArm.position.set(-0.44, 2.32, 0.08);
      leftArm.rotation.z = -0.22;
      leftArm.castShadow = true;

      // Head, topknot / chignon, and golden halo aureole
      const head = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.28, 12, 12)),
        statueGoldMat,
      );
      head.position.y = 3.12;
      head.castShadow = true;

      const topknot = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.15, 8, 8)),
        statueGoldMat,
      );
      topknot.position.set(0, 3.44, -0.02);

      const crownFinial = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.1, 0.28, 8)),
        statueGoldMat,
      );
      crownFinial.position.set(0, 3.64, -0.02);

      const halo = new THREE.Mesh(
        track(new THREE.TorusGeometry(0.54, 0.045, 6, 20)),
        statueGoldMat,
      );
      halo.position.set(0, 3.16, -0.22);

      ladyGroup.add(
        robe,
        waist,
        upperBody,
        sabai,
        rightArm,
        leftArm,
        head,
        topknot,
        crownFinial,
        halo,
      );

      group.add(base, pedestal, lotusRing, ladyGroup);
    } else if (b.style === 'flagpole') {
      // เสาธงชาติ + Thai flag mesh
      const base = new THREE.Mesh(track(new THREE.CylinderGeometry(2.6, 3.1, 0.8, 12)), plinthMat);
      base.position.y = 0.4;
      base.receiveShadow = true;

      const pole = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.14, 0.24, 13.5, 8)),
        track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.7, roughness: 0.25 })),
      );
      pole.position.y = 7.1;
      pole.castShadow = true;

      const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 8, 8)), goldMat);
      finial.position.y = 14.0;

      // Thai flag canvas texture
      const flagCanvas = document.createElement('canvas');
      flagCanvas.width = 128;
      flagCanvas.height = 84;
      const fctx = flagCanvas.getContext('2d')!;
      fctx.fillStyle = '#dc2626';
      fctx.fillRect(0, 0, 128, 14);
      fctx.fillRect(0, 70, 128, 14);
      fctx.fillStyle = '#ffffff';
      fctx.fillRect(0, 14, 128, 14);
      fctx.fillRect(0, 56, 128, 14);
      fctx.fillStyle = '#1e3a8a';
      fctx.fillRect(0, 28, 128, 28);
      const flagTex = track(new THREE.CanvasTexture(flagCanvas));
      flagTex.colorSpace = THREE.SRGBColorSpace;

      const flagGeo = track(new THREE.PlaneGeometry(3.6, 2.3, 8, 4));
      flagGeo.translate(1.8, 0, 0);
      const flagMat = track(
        new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.7 }),
      );
      flagMesh = new THREE.Mesh(flagGeo, flagMat);
      flagMesh.position.set(0.1, 12.4, 0);
      flagMesh.castShadow = true;

      group.add(base, pole, finial, flagMesh);
    } else if (b.style === 'pond') {
      // Central Lagoon + walkable 2.2m perimeter footpath on all 4 sides + stone bank curb
      const sidewalkMat = track(
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.84, metalness: 0.02 }),
      );
      const sidewalkCurbMat = track(
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, metalness: 0.05 }),
      );

      // Outer footpath platform (walkable 360 deg around the lagoon)
      const footpath = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 5.8, 0.22, d + 5.8)),
        sidewalkMat,
      );
      footpath.position.y = 0.11;
      footpath.receiveShadow = true;

      // Subtle outer curb edge framing the footpath
      const outerRim = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 6.1, 0.16, d + 6.1)),
        sidewalkCurbMat,
      );
      outerRim.position.y = 0.08;
      outerRim.receiveShadow = true;

      // Inner stone pond bank curb
      const bank = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 1.4, 0.34, d + 1.4)),
        plinthMat,
      );
      bank.position.y = 0.17;
      bank.receiveShadow = true;

      const waterGeo = track(new THREE.PlaneGeometry(w, d, 12, 16));
      const waterMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          roughness: 0.18,
          metalness: 0.25,
          flatShading: true,
        }),
      );
      const water = new THREE.Mesh(waterGeo, waterMat);
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.38;
      water.receiveShadow = true;
      waterMeshes.push(water);

      // Decorative footpath corner bollards (warm glow at night)
      const bollardPostGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 0.85, 8));
      const bollardCapGeo = track(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 8));
      for (const bx of [-w / 2 - 2.3, w / 2 + 2.3]) {
        for (const bz of [-d / 2 - 2.3, d / 2 + 2.3]) {
          const post = new THREE.Mesh(bollardPostGeo, darkMetalMat);
          post.position.set(bx, 0.64, bz);
          post.castShadow = true;
          const cap = new THREE.Mesh(bollardCapGeo, mainWindowMat);
          cap.position.set(bx, 1.12, bz);
          group.add(post, cap);
        }
      }

      group.add(outerRim, footpath, bank, water);
    } else if (b.style === 'shrine-pavilion') {
      // ศาลพระแบบห้องกระจกมีหลังคา บนแท่นสีเหลืองทองสุดทางสามแยก ติดสระน้ำใหญ่
      const yellowBaseMat = track(
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5, metalness: 0.08 }),
      );
      const creamStepMat = track(
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 }),
      );
      const glassMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xdbeafe,
          transparent: true,
          opacity: 0.36,
          roughness: 0.08,
          metalness: 0.2,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );

      // Stepped yellow platform base + front approach stairs (+Z)
      const baseTier1 = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.6, 0.34, d + 0.6)),
        yellowBaseMat,
      );
      baseTier1.position.y = 0.17;
      baseTier1.receiveShadow = true;
      baseTier1.castShadow = true;

      const baseTier2 = new THREE.Mesh(
        track(new THREE.BoxGeometry(w - 0.1, 0.28, d - 0.1)),
        creamStepMat,
      );
      baseTier2.position.y = 0.48;
      baseTier2.receiveShadow = true;

      const step1 = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.4, 0.22, 0.6)),
        yellowBaseMat,
      );
      step1.position.set(0, 0.11, d / 2 + 0.55);

      // Glass-room structural frame posts + horizontal frame mullions
      const roomW = w - 0.9;
      const roomD = d - 0.9;
      const wallH = 2.65;
      const floorY = 0.62;

      const framePostGeo = track(new THREE.BoxGeometry(0.16, wallH, 0.16));
      for (const fx of [-roomW / 2, roomW / 2]) {
        for (const fz of [-roomD / 2, roomD / 2]) {
          const post = new THREE.Mesh(framePostGeo, goldMat);
          post.position.set(fx, floorY + wallH / 2, fz);
          post.castShadow = true;
          group.add(post);
        }
      }

      // Top & bottom perimeter frame rails
      const railNS = new THREE.BoxGeometry(roomW, 0.14, 0.14);
      track(railNS);
      const railEW = new THREE.BoxGeometry(0.14, 0.14, roomD);
      track(railEW);
      [floorY + 0.08, floorY + wallH - 0.06].forEach((ry) => {
        const rN = new THREE.Mesh(railNS, goldMat);
        rN.position.set(0, ry, -roomD / 2);
        const rS = new THREE.Mesh(railNS, goldMat);
        rS.position.set(0, ry, roomD / 2);
        const rW = new THREE.Mesh(railEW, goldMat);
        rW.position.set(-roomW / 2, ry, 0);
        const rE = new THREE.Mesh(railEW, goldMat);
        rE.position.set(roomW / 2, ry, 0);
        group.add(rN, rS, rW, rE);
      });

      // Clear glass enclosure panels on all 4 sides
      const glassFrontBackGeo = track(new THREE.PlaneGeometry(roomW - 0.18, wallH - 0.24));
      const glassSideGeo = track(new THREE.PlaneGeometry(roomD - 0.18, wallH - 0.24));

      const gFront = new THREE.Mesh(glassFrontBackGeo, glassMat);
      gFront.position.set(0, floorY + wallH / 2, roomD / 2);
      gFront.renderOrder = 2;
      const gBack = gFront.clone();
      gBack.position.z = -roomD / 2;

      const gLeft = new THREE.Mesh(glassSideGeo, glassMat);
      gLeft.rotation.y = Math.PI / 2;
      gLeft.position.set(-roomW / 2, floorY + wallH / 2, 0);
      gLeft.renderOrder = 2;
      const gRight = gLeft.clone();
      gRight.position.x = roomW / 2;

      // Front glass double-door center mullion
      const doorMullion = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.08, wallH - 0.2, 0.12)),
        goldMat,
      );
      doorMullion.position.set(0, floorY + wallH / 2, roomD / 2);

      // Visible Golden Altar & Sacred Statue inside the glass room
      const altar = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.5, 0.72, 1.0)),
        goldMat,
      );
      altar.position.set(0, floorY + 0.36, -0.3);
      const buddhaBody = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.42, 0.95, 8)),
        goldMat,
      );
      buddhaBody.position.set(0, floorY + 1.18, -0.3);
      const buddhaHead = new THREE.Mesh(
        track(new THREE.SphereGeometry(0.2, 10, 10)),
        goldMat,
      );
      buddhaHead.position.set(0, floorY + 1.72, -0.3);
      const innerLightStrip = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.8, 0.1, 0.18)),
        mainWindowMat,
      );
      innerLightStrip.position.set(0, floorY + wallH - 0.18, 0);

      // Tiered Thai Maroon & Gold Roof
      const roofBaseY = floorY + wallH;
      const roofTier1 = new THREE.Mesh(
        track(createHipRoofGeometry(roomW + 0.4, 1.15, roomD + 0.4, 0.65)),
        roofMat,
      );
      roofTier1.position.y = roofBaseY;
      roofTier1.castShadow = true;

      const roofTier2 = new THREE.Mesh(
        track(createHipRoofGeometry(roomW * 0.65, 1.05, roomD * 0.65, 0.4)),
        roofMat,
      );
      roofTier2.position.y = roofBaseY + 0.8;
      roofTier2.castShadow = true;

      const spire = new THREE.Mesh(
        track(new THREE.ConeGeometry(0.18, 0.85, 8)),
        goldMat,
      );
      spire.position.y = roofBaseY + 2.22;

      group.add(
        baseTier1,
        baseTier2,
        step1,
        gFront,
        gBack,
        gLeft,
        gRight,
        doorMullion,
        altar,
        buddhaBody,
        buddhaHead,
        innerLightStrip,
        roofTier1,
        roofTier2,
        spire,
      );
    } else if (b.style === 'warehouse') {
      // โกดังห้องงานอาคารสถานที่ (facing +X East toward the road behind Phra Witsanukam)
      const plinthH = 0.45;
      const plinth = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 1.2, plinthH, d + 1.2)),
        plinthMat,
      );
      plinth.position.y = plinthH / 2;
      plinth.receiveShadow = true;
      plinth.castShadow = true;

      const bodyH = h - plinthH;
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(w, bodyH, d)), wallMat);
      body.position.y = plinthH + bodyH / 2;
      body.castShadow = true;
      body.receiveShadow = true;

      // Steel corrugated warehouse roof
      const wareRoofMat = track(
        new THREE.MeshStandardMaterial({
          map: metalSheetTex,
          color: 0x475569,
          roughness: 0.42,
          metalness: 0.48,
        }),
      );
      const roof = new THREE.Mesh(
        track(createHipRoofGeometry(w, 2.2, d, 0.85)),
        wareRoofMat,
      );
      roof.position.y = h;
      roof.castShadow = true;

      // 2 Rolling Steel Shutter Doors on the East (+X) facade
      const shutterMat = track(
        new THREE.MeshStandardMaterial({
          map: metalSheetTex,
          color: 0x94a3b8,
          roughness: 0.45,
          metalness: 0.55,
        }),
      );
      const doorGeo = track(new THREE.BoxGeometry(0.2, 3.2, 4.2));
      [-3.8, 1.4].forEach((dz) => {
        const door = new THREE.Mesh(doorGeo, shutterMat);
        door.position.set(w / 2 + 0.08, plinthH + 1.6, dz);
        const safetyHeader = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.24, 0.35, 4.4)),
          goldMat,
        );
        safetyHeader.position.set(w / 2 + 0.1, plinthH + 3.35, dz);
        group.add(door, safetyHeader);
      });

      // Office room window & side entry at south end of East (+X) facade
      const officeWin = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.22, 1.4, 2.6)),
        mainWindowMat,
      );
      officeWin.position.set(w / 2 + 0.08, plinthH + 2.3, 5.8);

      // Exterior maintenance storage awning/canopy over loading bay
      const canopy = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.8, 0.16, d * 0.86)),
        darkMetalMat,
      );
      canopy.position.set(w / 2 + 0.9, plinthH + 3.65, 0);
      canopy.castShadow = true;

      group.add(plinth, body, roof, officeWin, canopy);
    } else if (b.style === 'rover-den') {
      // ห้อง Rover Den (คูหาลูกเสือวิสามัญ) facing +X East toward the road behind Phra Witsanukam
      const plinthH = 0.5;
      const scoutGreenMat = track(
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65, metalness: 0.05 }),
      );
      const timberMat = track(
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 }),
      );

      const plinth = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 1.4, plinthH, d + 1.4)),
        plinthMat,
      );
      plinth.position.y = plinthH / 2;
      plinth.receiveShadow = true;
      plinth.castShadow = true;

      const bodyH = h - plinthH;
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(w, bodyH, d)), wallMat);
      body.position.y = plinthH + bodyH / 2;
      body.castShadow = true;
      body.receiveShadow = true;

      // Scout-green lower wainscot band around building
      const wainscot = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.12, 1.15, d + 0.12)),
        scoutGreenMat,
      );
      wainscot.position.y = plinthH + 0.58;

      // Windows on East (+X) and West (-X) faces
      const winBand = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.16, 1.35, d * 0.68)),
        mainWindowMat,
      );
      winBand.position.y = plinthH + 2.35;

      // Front East (+X) veranda porch + timber posts + maroon hip roof
      const porchRoof = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.2, 0.25, 6.2)),
        roofMat,
      );
      porchRoof.position.set(w / 2 + 1.0, plinthH + 2.95, 0);
      porchRoof.castShadow = true;

      const porchPostGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 2.95, 8));
      [-2.4, 2.4].forEach((pz) => {
        const post = new THREE.Mesh(porchPostGeo, timberMat);
        post.position.set(w / 2 + 1.8, plinthH + 1.48, pz);
        post.castShadow = true;
        group.add(post);
      });

      // Thai Scout / Rover Den nameplate above porch
      const denSignTex = track(
        createInteriorRoomSignTexture('Rover Den · คูหาลูกเสือวิสามัญ', false, maxAnisotropy),
      );
      const denSign = new THREE.Mesh(
        track(new THREE.PlaneGeometry(4.2, 1.25)),
        track(new THREE.MeshBasicMaterial({ map: denSignTex, side: THREE.DoubleSide })),
      );
      denSign.rotation.y = Math.PI / 2;
      denSign.position.set(w / 2 + 2.15, plinthH + 3.25, 0);

      // Golden scout emblem finial on main maroon roof
      const roofH = 2.6;
      const roof = new THREE.Mesh(track(createHipRoofGeometry(w, roofH, d, 0.9)), roofMat);
      roof.position.y = h;
      roof.castShadow = true;

      const emblem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.65, 0)), goldMat);
      emblem.position.set(w / 2 + 0.25, h - 0.5, 0);
      emblem.scale.set(0.35, 1.2, 1.0);

      group.add(plinth, body, wainscot, winBand, porchRoof, denSign, roof, emblem);
    } else if (b.style === 'teacher-house') {
      // บ้านพักครู (West houses 1-5 face +X road; East houses 15-25 face -X road)
      const faceDir = b.position[0] < 0 ? 1 : -1;
      const plinthH = 0.45;
      const houseRoofMat = track(
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65, metalness: 0.05 }),
      );
      const trimBrownMat = track(
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 }),
      );

      const plinth = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.9, plinthH, d + 0.9)),
        plinthMat,
      );
      plinth.position.y = plinthH / 2;
      plinth.receiveShadow = true;
      plinth.castShadow = true;

      const bodyH = h - plinthH;
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(w, bodyH, d)), wallMat);
      body.position.y = plinthH + bodyH / 2;
      body.castShadow = true;
      body.receiveShadow = true;

      // Windows on road-facing and side elevations
      const winSide = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.16, 1.15, d * 0.62)),
        mainWindowMat,
      );
      winSide.position.y = plinthH + 1.85;

      const winEnd = new THREE.Mesh(
        track(new THREE.BoxGeometry(w * 0.55, 1.15, d + 0.16)),
        mainWindowMat,
      );
      winEnd.position.y = plinthH + 1.85;

      // Front road-facing porch overhang + door
      const door = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.16, 2.0, 1.15)),
        trimBrownMat,
      );
      door.position.set(faceDir * (w / 2 + 0.04), plinthH + 1.0, 0);

      const porch = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.1, 0.18, Math.min(3.8, d * 0.45))),
        houseRoofMat,
      );
      porch.position.set(faceDir * (w / 2 + 0.5), plinthH + 2.35, 0);
      porch.castShadow = true;

      const roofH = 1.9;
      const roof = new THREE.Mesh(track(createHipRoofGeometry(w, roofH, d, 0.75)), houseRoofMat);
      roof.position.y = h;
      roof.castShadow = true;

      // Distinctive L-wing projection for House 3 matching the site plan
      if (b.id === 'HOUSE_3') {
        const wing = new THREE.Mesh(track(new THREE.BoxGeometry(1.6, bodyH * 0.9, 4.2)), wallMat);
        wing.position.set(faceDir * (w / 2 + 0.7), plinthH + bodyH * 0.45, -d * 0.18);
        wing.castShadow = true;
        const wingRoof = new THREE.Mesh(
          track(createHipRoofGeometry(1.8, 1.1, 4.4, 0.4)),
          houseRoofMat,
        );
        wingRoof.position.set(faceDir * (w / 2 + 0.7), plinthH + bodyH * 0.9, -d * 0.18);
        group.add(wing, wingRoof);
      }

      group.add(plinth, body, winSide, winEnd, door, porch, roof);
    } else if (b.style === 'restroom') {
      // ห้องน้ำหญิง (6) & ห้องน้ำชาย (7) facing +X West Road
      const plinthH = 0.4;
      const plinth = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.8, plinthH, d + 0.8)),
        plinthMat,
      );
      plinth.position.y = plinthH / 2;
      plinth.receiveShadow = true;

      const bodyH = h - plinthH;
      const body = new THREE.Mesh(track(new THREE.BoxGeometry(w, bodyH, d)), wallMat);
      body.position.y = plinthH + bodyH / 2;
      body.castShadow = true;
      body.receiveShadow = true;

      // Colorful gender accent stripe & upper louver light strip
      const stripe = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.14, 0.48, d + 0.14)),
        roofMat,
      );
      stripe.position.y = plinthH + 1.15;

      const ventStrip = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.14, 0.55, d * 0.78)),
        mainWindowMat,
      );
      ventStrip.position.y = h - 0.55;

      const roof = new THREE.Mesh(track(createHipRoofGeometry(w, 1.5, d, 0.7)), roofMat);
      roof.position.y = h;
      roof.castShadow = true;

      const signTex = track(
        createInteriorRoomSignTexture(
          b.id === 'TOILET_F' ? 'ห้องน้ำหญิง' : 'ห้องน้ำชาย',
          false,
          maxAnisotropy,
        ),
      );
      const signBoard = new THREE.Mesh(
        track(new THREE.PlaneGeometry(3.2, 0.95)),
        track(new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })),
      );
      signBoard.rotation.y = Math.PI / 2;
      signBoard.position.set(w / 2 + 0.25, plinthH + 2.35, 0);

      group.add(plinth, body, stripe, ventStrip, roof, signBoard);
    } else if (b.style === 'carport') {
      // 9: โรงจอดรถยนต์ (Covered steel-post carport along West Road)
      const pad = new THREE.Mesh(
        track(new THREE.BoxGeometry(w, 0.22, d)),
        plinthMat,
      );
      pad.position.y = 0.11;
      pad.receiveShadow = true;

      const roofMatSteel = track(
        new THREE.MeshStandardMaterial({
          map: metalSheetTex,
          color: 0x334155,
          roughness: 0.45,
          metalness: 0.5,
        }),
      );
      const roofPlate = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.5, 0.2, d + 0.5)),
        roofMatSteel,
      );
      roofPlate.position.y = 2.95;
      roofPlate.rotation.z = -0.05;
      roofPlate.castShadow = true;

      // Support steel columns
      const postGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 2.8, 6));
      [-d / 2 + 0.8, 0, d / 2 - 0.8].forEach((pz) => {
        [-w / 2 + 0.45, w / 2 - 0.45].forEach((px) => {
          const post = new THREE.Mesh(postGeo, darkMetalMat);
          post.position.set(px, 1.5, pz);
          post.castShadow = true;
          group.add(post);
        });
      });

      // 3 Parked low-poly cars inside Garage 9
      const carColors = [0xf8fafc, 0x3b82f6, 0x64748b];
      [-4.1, 0, 4.1].forEach((cz, idx) => {
        const car = new THREE.Group();
        const cMat = track(
          new THREE.MeshStandardMaterial({ color: carColors[idx % carColors.length], roughness: 0.35 }),
        );
        const cBody = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.72, 1.6)), cMat);
        cBody.position.y = 0.45;
        cBody.castShadow = true;
        const cCabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 0.58, 1.38)), plinthMat);
        cCabin.position.set(-0.2, 1.04, 0);
        car.position.set(0.1, 0.22, cz);
        car.add(cBody, cCabin);
        group.add(car);
      });

      group.add(pad, roofPlate);
    } else if (b.style === 'arched-carport') {
      // หลังคาโรงจอดรถทรงโค้ง สีน้ำเงิน ชิดรั้วด้านหน้าทิศใต้
      const pad = new THREE.Mesh(
        track(new THREE.BoxGeometry(w, 0.18, d)),
        plinthMat,
      );
      pad.position.y = 0.09;
      pad.receiveShadow = true;

      const eaveY = 2.72;
      const archRise = 0.78;
      const archThick = 0.13;
      const archSpan = d + 0.36;
      const halfSpan = archSpan / 2;

      const archShape = new THREE.Shape();
      archShape.moveTo(-halfSpan, 0);
      archShape.quadraticCurveTo(0, archRise * 2, halfSpan, 0);
      archShape.lineTo(halfSpan, -archThick);
      archShape.quadraticCurveTo(0, archRise * 2 - archThick, -halfSpan, -archThick);
      archShape.closePath();

      const roofLen = w + 0.4;
      const archGeo = track(
        new THREE.ExtrudeGeometry(archShape, {
          depth: roofLen,
          steps: 1,
          bevelEnabled: false,
          curveSegments: 14,
        }),
      );
      archGeo.rotateY(Math.PI / 2);
      archGeo.translate(-roofLen / 2, eaveY, 0);

      const blueArchRoofMat = track(
        new THREE.MeshStandardMaterial({
          map: metalSheetTex,
          color: 0x1d4ed8,
          roughness: 0.36,
          metalness: 0.48,
        }),
      );
      const archRoof = new THREE.Mesh(archGeo, blueArchRoofMat);
      archRoof.castShadow = true;
      archRoof.receiveShadow = true;

      // White curved steel truss ribs underneath canopy (InstancedMesh)
      const ribShape = new THREE.Shape();
      ribShape.moveTo(-halfSpan + 0.12, -archThick);
      ribShape.quadraticCurveTo(0, archRise * 2 - archThick, halfSpan - 0.12, -archThick);
      ribShape.lineTo(halfSpan - 0.12, -archThick - 0.1);
      ribShape.quadraticCurveTo(0, archRise * 2 - archThick - 0.1, -halfSpan + 0.12, -archThick - 0.1);
      ribShape.closePath();
      const ribGeo = track(
        new THREE.ExtrudeGeometry(ribShape, {
          depth: 0.11,
          steps: 1,
          bevelEnabled: false,
          curveSegments: 12,
        }),
      );
      ribGeo.rotateY(Math.PI / 2);
      ribGeo.translate(-0.055, eaveY, 0);

      const bayCount = Math.max(4, Math.round(w / 5.8));
      const ribCount = bayCount + 1;
      const steelWhiteMat = track(
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38, metalness: 0.55 }),
      );
      const ribInst = new THREE.InstancedMesh(ribGeo, steelWhiteMat, ribCount);
      const postGeo = track(new THREE.CylinderGeometry(0.1, 0.12, eaveY - 0.1, 8));
      postGeo.translate(0, (eaveY - 0.1) / 2, 0);
      const postInst = new THREE.InstancedMesh(postGeo, steelWhiteMat, ribCount * 2);
      postInst.castShadow = true;

      const cDummy = new THREE.Object3D();
      for (let i = 0; i < ribCount; i++) {
        const px = -w / 2 + 0.45 + (i * (w - 0.9)) / (ribCount - 1);
        cDummy.position.set(px, 0, 0);
        cDummy.rotation.set(0, 0, 0);
        cDummy.scale.set(1, 1, 1);
        cDummy.updateMatrix();
        ribInst.setMatrixAt(i, cDummy.matrix);

        cDummy.position.set(px, 0.15, -d / 2 + 0.35);
        cDummy.updateMatrix();
        postInst.setMatrixAt(i * 2, cDummy.matrix);

        cDummy.position.set(px, 0.15, d / 2 - 0.3);
        cDummy.updateMatrix();
        postInst.setMatrixAt(i * 2 + 1, cDummy.matrix);
      }
      ribInst.instanceMatrix.needsUpdate = true;
      postInst.instanceMatrix.needsUpdate = true;
      ribInst.computeBoundingSphere();
      postInst.computeBoundingSphere();

      // Longitudinal purlin beams & under-canopy LED light bar
      const purlinGeo = track(new THREE.BoxGeometry(w - 0.4, 0.08, 0.08));
      [-d / 2 + 0.35, d / 2 - 0.3].forEach((pz) => {
        const purlin = new THREE.Mesh(purlinGeo, steelWhiteMat);
        purlin.position.set(0, eaveY - 0.14, pz);
        group.add(purlin);
      });
      const ledMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          emissive: new THREE.Color(0xbae6fd),
          emissiveIntensity: 0.7,
          roughness: 0.2,
        }),
      );
      const ledStrip = new THREE.Mesh(
        track(new THREE.BoxGeometry(w * 0.88, 0.05, 0.12)),
        ledMat,
      );
      ledStrip.position.set(0, eaveY + archRise - 0.24, 0);

      // White stall divider stripes & Instanced parked cars facing -Z aisle
      const bayWidth = 2.75;
      const numStalls = Math.max(6, Math.floor((w - 1.2) / bayWidth));
      const stripeGeo = track(new THREE.BoxGeometry(0.11, 0.025, d * 0.84));
      const stripeMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 }));
      const stripeInst = new THREE.InstancedMesh(stripeGeo, stripeMat, numStalls + 1);
      for (let i = 0; i <= numStalls; i++) {
        const sx = -w / 2 + 0.6 + (i * (w - 1.2)) / numStalls;
        cDummy.position.set(sx, 0.19, 0);
        cDummy.rotation.set(0, 0, 0);
        cDummy.scale.set(1, 1, 1);
        cDummy.updateMatrix();
        stripeInst.setMatrixAt(i, cDummy.matrix);
      }
      stripeInst.instanceMatrix.needsUpdate = true;
      stripeInst.computeBoundingSphere();

      const carSlots: number[] = [];
      for (let i = 0; i < numStalls; i++) {
        if (i % 3 !== 1) carSlots.push(i);
      }
      const carBodyGeo = track(new THREE.BoxGeometry(1.68, 0.68, 3.3));
      const carCabinGeo = track(new THREE.BoxGeometry(1.42, 0.54, 1.7));
      const carBodyMat = track(
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.2 }),
      );
      const carCabinMat = track(
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.15 }),
      );
      const carBodyInst = new THREE.InstancedMesh(carBodyGeo, carBodyMat, carSlots.length);
      const carCabinInst = new THREE.InstancedMesh(carCabinGeo, carCabinMat, carSlots.length);
      carBodyInst.castShadow = true;
      const carPalette = [
        new THREE.Color('#f8fafc'),
        new THREE.Color('#334155'),
        new THREE.Color('#94a3b8'),
        new THREE.Color('#1d4ed8'),
        new THREE.Color('#dc2626'),
      ];
      carSlots.forEach((slotIdx, idx) => {
        const cx = -w / 2 + 0.6 + ((slotIdx + 0.5) * (w - 1.2)) / numStalls;
        cDummy.position.set(cx, 0.54, 0.05);
        cDummy.rotation.set(0, 0, 0);
        cDummy.scale.set(1, 1, 1);
        cDummy.updateMatrix();
        carBodyInst.setMatrixAt(idx, cDummy.matrix);
        carBodyInst.setColorAt(idx, carPalette[(slotIdx + idx) % carPalette.length]);

        cDummy.position.set(cx, 1.12, 0.22);
        cDummy.updateMatrix();
        carCabinInst.setMatrixAt(idx, cDummy.matrix);
      });
      carBodyInst.instanceMatrix.needsUpdate = true;
      if (carBodyInst.instanceColor) carBodyInst.instanceColor.needsUpdate = true;
      carCabinInst.instanceMatrix.needsUpdate = true;
      carBodyInst.computeBoundingSphere();
      carCabinInst.computeBoundingSphere();

      group.add(pad, archRoof, ribInst, postInst, ledStrip, stripeInst, carBodyInst, carCabinInst);
    } else if (b.style === 'wall-carport') {
      // โรงจอดรถติดผนังด้านหลังอาคารอำนวยการ (Lean-to sloped roof attached flush to M's rear wall +Z)
      const pad = new THREE.Mesh(
        track(new THREE.BoxGeometry(w, 0.18, d)),
        plinthMat,
      );
      pad.position.y = 0.09;
      pad.receiveShadow = true;

      const rearRoofMat = track(
        new THREE.MeshStandardMaterial({
          map: metalSheetTex,
          color: 0x334155,
          roughness: 0.42,
          metalness: 0.5,
        }),
      );
      const slopeLen = Math.hypot(d + 0.35, 0.58);
      const canopy = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.35, 0.14, slopeLen)),
        rearRoofMat,
      );
      // Higher at +d/2 (flush against Building M rear wall at Z=65.5), sloping down toward -d/2 (road)
      canopy.position.set(0, 2.98, -0.1);
      canopy.rotation.x = Math.atan2(0.58, d + 0.35);
      canopy.castShadow = true;
      canopy.receiveShadow = true;

      const steelWhiteMat = track(
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38, metalness: 0.55 }),
      );
      // Horizontal ledger beam bolted flush against Building M's rear wall
      const wallLedger = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.2, 0.18, 0.18)),
        steelWhiteMat,
      );
      wallLedger.position.set(0, 3.22, d / 2 - 0.09);

      // Front fascia beam along outer (-Z) edge
      const frontFascia = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.36, 0.16, 0.12)),
        steelWhiteMat,
      );
      frontFascia.position.set(0, 2.68, -d / 2 - 0.22);

      // Steel support columns (outer row + rear wall-hugging piers)
      const outerCols = 7;
      const colOuterGeo = track(new THREE.CylinderGeometry(0.1, 0.12, 2.66, 8));
      colOuterGeo.translate(0, 1.33, 0);
      const colInnerGeo = track(new THREE.CylinderGeometry(0.09, 0.11, 3.16, 8));
      colInnerGeo.translate(0, 1.58, 0);

      const outerColInst = new THREE.InstancedMesh(colOuterGeo, steelWhiteMat, outerCols);
      const innerColInst = new THREE.InstancedMesh(colInnerGeo, steelWhiteMat, outerCols);
      outerColInst.castShadow = true;

      const wDummy = new THREE.Object3D();
      for (let i = 0; i < outerCols; i++) {
        const px = -w / 2 + 0.55 + (i * (w - 1.1)) / (outerCols - 1);
        wDummy.position.set(px, 0.15, -d / 2 + 0.28);
        wDummy.rotation.set(0, 0, 0);
        wDummy.scale.set(1, 1, 1);
        wDummy.updateMatrix();
        outerColInst.setMatrixAt(i, wDummy.matrix);

        wDummy.position.set(px, 0.15, d / 2 - 0.15);
        wDummy.updateMatrix();
        innerColInst.setMatrixAt(i, wDummy.matrix);
      }
      outerColInst.instanceMatrix.needsUpdate = true;
      innerColInst.instanceMatrix.needsUpdate = true;
      outerColInst.computeBoundingSphere();
      innerColInst.computeBoundingSphere();

      // White stall stripes & staff cars parked facing M's rear wall
      const bayCount = 11;
      const stripeGeo = track(new THREE.BoxGeometry(0.11, 0.025, d * 0.84));
      const stripeMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 }));
      const stripeInst = new THREE.InstancedMesh(stripeGeo, stripeMat, bayCount + 1);
      for (let i = 0; i <= bayCount; i++) {
        const sx = -w / 2 + 0.7 + (i * (w - 1.4)) / bayCount;
        wDummy.position.set(sx, 0.19, 0);
        wDummy.rotation.set(0, 0, 0);
        wDummy.scale.set(1, 1, 1);
        wDummy.updateMatrix();
        stripeInst.setMatrixAt(i, wDummy.matrix);
      }
      stripeInst.instanceMatrix.needsUpdate = true;
      stripeInst.computeBoundingSphere();

      const staffSlots = [0, 1, 3, 4, 6, 8, 9];
      const carBodyGeo = track(new THREE.BoxGeometry(1.66, 0.68, 3.2));
      const carCabinGeo = track(new THREE.BoxGeometry(1.4, 0.52, 1.65));
      const carBodyMat = track(
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.22 }),
      );
      const carCabinMat = track(
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.15 }),
      );
      const carBodyInst = new THREE.InstancedMesh(carBodyGeo, carBodyMat, staffSlots.length);
      const carCabinInst = new THREE.InstancedMesh(carCabinGeo, carCabinMat, staffSlots.length);
      carBodyInst.castShadow = true;
      const staffColors = [
        new THREE.Color('#f8fafc'),
        new THREE.Color('#475569'),
        new THREE.Color('#1e40af'),
        new THREE.Color('#cbd5e1'),
        new THREE.Color('#991b1b'),
      ];
      staffSlots.forEach((slotIdx, idx) => {
        const cx = -w / 2 + 0.7 + ((slotIdx + 0.5) * (w - 1.4)) / bayCount;
        wDummy.position.set(cx, 0.54, 0.05);
        wDummy.rotation.set(0, 0, 0);
        wDummy.scale.set(1, 1, 1);
        wDummy.updateMatrix();
        carBodyInst.setMatrixAt(idx, wDummy.matrix);
        carBodyInst.setColorAt(idx, staffColors[idx % staffColors.length]);

        wDummy.position.set(cx, 1.1, 0.15);
        wDummy.updateMatrix();
        carCabinInst.setMatrixAt(idx, wDummy.matrix);
      });
      carBodyInst.instanceMatrix.needsUpdate = true;
      if (carBodyInst.instanceColor) carBodyInst.instanceColor.needsUpdate = true;
      carCabinInst.instanceMatrix.needsUpdate = true;
      carBodyInst.computeBoundingSphere();
      carCabinInst.computeBoundingSphere();

      group.add(
        pad,
        canopy,
        wallLedger,
        frontFascia,
        outerColInst,
        innerColInst,
        stripeInst,
        carBodyInst,
        carCabinInst,
      );
    } else if (b.style === 'moto-parking') {
      // โรงจอดรถมอเตอร์ไซค์ (Long East covered motorcycle shed facing -X East Road)
      const pad = new THREE.Mesh(
        track(new THREE.BoxGeometry(w, 0.2, d)),
        plinthMat,
      );
      pad.position.y = 0.1;
      pad.receiveShadow = true;

      const shedRoofMat = track(
        new THREE.MeshStandardMaterial({
          map: metalSheetTex,
          color: 0x1d4ed8,
          roughness: 0.42,
          metalness: 0.45,
        }),
      );
      const roof = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.6, 0.2, d + 0.6)),
        shedRoofMat,
      );
      roof.position.y = 2.85;
      roof.rotation.z = 0.06;
      roof.castShadow = true;

      // Steel support columns every ~6.5m
      const colGeo = track(new THREE.CylinderGeometry(0.11, 0.13, 2.75, 6));
      for (let pz = -d / 2 + 1.5; pz <= d / 2 - 1.5; pz += 6.5) {
        [-w / 2 + 0.55, w / 2 - 0.55].forEach((px) => {
          const col = new THREE.Mesh(colGeo, darkMetalMat);
          col.position.set(px, 1.45, pz);
          col.castShadow = true;
          group.add(col);
        });
      }

      // White stall stripe markings & Instanced rows of motorcycles
      const stripeGeo = track(new THREE.BoxGeometry(w * 0.72, 0.03, 0.12));
      const stripeMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }));
      const numStalls = 20;
      const stripeInst = new THREE.InstancedMesh(stripeGeo, stripeMat, numStalls);
      const bikeGeo = track(new THREE.BoxGeometry(1.55, 0.85, 0.5));
      const bikeMat = track(
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, flatShading: true }),
      );
      const bikeInst = new THREE.InstancedMesh(bikeGeo, bikeMat, 28);
      const bikePalette = [
        new THREE.Color('#0f172a'),
        new THREE.Color('#dc2626'),
        new THREE.Color('#2563eb'),
        new THREE.Color('#f8fafc'),
        new THREE.Color('#eab308'),
      ];
      const mDummy = new THREE.Object3D();

      for (let i = 0; i < numStalls; i++) {
        const sz = -d / 2 + 2.2 + i * ((d - 4.4) / (numStalls - 1));
        mDummy.position.set(0, 0.21, sz);
        mDummy.rotation.set(0, 0, 0);
        mDummy.scale.set(1, 1, 1);
        mDummy.updateMatrix();
        stripeInst.setMatrixAt(i, mDummy.matrix);
      }
      stripeInst.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < 28; i++) {
        const row = i % 2; // two neatly parked rows
        const idx = Math.floor(i / 2);
        const bz = -d / 2 + 2.6 + idx * ((d - 5.2) / 13);
        const bx = row === 0 ? -1.8 : 1.7;
        mDummy.position.set(bx, 0.62, bz);
        mDummy.rotation.set(0, (i % 3 - 1) * 0.08, 0);
        mDummy.scale.set(1, 1, 1);
        mDummy.updateMatrix();
        bikeInst.setMatrixAt(i, mDummy.matrix);
        bikeInst.setColorAt(i, bikePalette[i % bikePalette.length]);
      }
      bikeInst.instanceMatrix.needsUpdate = true;
      if (bikeInst.instanceColor) bikeInst.instanceColor.needsUpdate = true;

      group.add(pad, roof, stripeInst, bikeInst);
    } else if (b.style === 'car-care') {
      // FIXit คาร์แคร์ (SE corner beside East Exit, open bay facing -X East Road + front signage)
      const wetFloorMat = track(
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25, metalness: 0.15 }),
      );
      const orangeBrandMat = track(
        new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42, metalness: 0.1 }),
      );
      const blueBrandMat = track(
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.1 }),
      );

      const plinth = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.6, 0.28, d + 0.6)),
        plinthMat,
      );
      plinth.position.y = 0.14;
      plinth.receiveShadow = true;

      // Wet blue wash-bay tile floor
      const washPad = new THREE.Mesh(
        track(new THREE.BoxGeometry(w - 0.6, 0.06, d - 0.6)),
        wetFloorMat,
      );
      washPad.position.y = 0.3;

      // Back (+X) utility wall & side service office room
      const backWall = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.45, h - 0.3, d)),
        wallMat,
      );
      backWall.position.set(w / 2 - 0.25, 0.28 + (h - 0.3) / 2, 0);
      backWall.castShadow = true;

      const officeBox = new THREE.Mesh(
        track(new THREE.BoxGeometry(w * 0.45, h - 0.4, 3.2)),
        wallMat,
      );
      officeBox.position.set(w * 0.24, 0.28 + (h - 0.4) / 2, -d / 2 + 1.7);
      officeBox.castShadow = true;

      // Front (-X) open bay steel columns + bright orange-blue FIXit fascia beam
      const postGeo = track(new THREE.BoxGeometry(0.28, h - 0.5, 0.28));
      [-d / 2 + 0.35, 0.4, d / 2 - 0.35].forEach((pz) => {
        const col = new THREE.Mesh(postGeo, orangeBrandMat);
        col.position.set(-w / 2 + 0.25, 0.28 + (h - 0.5) / 2, pz);
        col.castShadow = true;
        group.add(col);
      });

      // Roof deck & brand fascia
      const roofDeck = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.8, 0.55, d + 0.8)),
        blueBrandMat,
      );
      roofDeck.position.y = h + 0.1;
      roofDeck.castShadow = true;

      const fasciaStripe = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 0.92, 0.22, d + 0.92)),
        orangeBrandMat,
      );
      fasciaStripe.position.y = h - 0.22;

      // FIXit คาร์แคร์ Signboards facing West (-X East Road) and South (+Z highway view)
      const fixitTex = track(
        createInteriorRoomSignTexture('FIXit คาร์แคร์', false, maxAnisotropy),
      );
      const fixitMat = track(new THREE.MeshBasicMaterial({ map: fixitTex, side: THREE.DoubleSide }));
      const signWest = new THREE.Mesh(track(new THREE.PlaneGeometry(6.8, 1.35)), fixitMat);
      signWest.rotation.y = -Math.PI / 2;
      signWest.position.set(-w / 2 - 0.5, h + 0.22, 0);

      const signSouth = new THREE.Mesh(track(new THREE.PlaneGeometry(5.6, 1.25)), fixitMat);
      signSouth.position.set(0, h + 0.22, d / 2 + 0.5);

      // Car inside the wash bay
      const bayCar = new THREE.Group();
      const bayCarBody = new THREE.Mesh(
        track(new THREE.BoxGeometry(3.6, 0.76, 1.7)),
        track(new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.22, metalness: 0.2 })),
      );
      bayCarBody.position.y = 0.5;
      bayCarBody.castShadow = true;
      const bayCarCab = new THREE.Mesh(track(new THREE.BoxGeometry(1.85, 0.62, 1.45)), wallMat);
      bayCarCab.position.set(0.25, 1.12, 0);
      bayCar.position.set(-0.6, 0.32, 1.2);
      bayCar.add(bayCarBody, bayCarCab);

      group.add(
        plinth,
        washPad,
        backWall,
        officeBox,
        roofDeck,
        fasciaStripe,
        signWest,
        signSouth,
        bayCar,
      );
    } else if (b.style === 'sliding-gate') {
      // Sliding steel gate (closed by default, opens only for events)
      const capMat = track(
        new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.45 }),
      );
      const steelMat = track(
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.32 }),
      );

      // Gate concrete pillars on West & East sides of the right-hand road
      const postGeo = track(new THREE.BoxGeometry(0.95, 2.7, 0.95));
      const postCapGeo = track(new THREE.BoxGeometry(1.15, 0.3, 1.15));
      const postL = new THREE.Mesh(postGeo, wallMat);
      postL.position.set(-3.7, 1.35, 0);
      postL.castShadow = true;
      const capL = new THREE.Mesh(postCapGeo, capMat);
      capL.position.set(-3.7, 2.8, 0);

      const postR = new THREE.Mesh(postGeo, wallMat);
      postR.position.set(3.7, 1.35, 0);
      postR.castShadow = true;
      const capR = new THREE.Mesh(postCapGeo, capMat);
      capR.position.set(3.7, 2.8, 0);

      // Ground steel sliding track rail extending west behind the wall
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(14.6, 0.14, 0.34)), steelMat);
      rail.position.set(-3.5, 0.12, 0);
      rail.receiveShadow = true;

      // Sliding gate leaf (x = 0 -> closed across the road)
      const leaf = new THREE.Group();
      leaf.position.set(0, 0.18, 0);

      const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(6.6, 0.18, 0.18)), steelMat);
      topBar.position.y = 2.05;
      topBar.castShadow = true;
      const midBar = new THREE.Mesh(track(new THREE.BoxGeometry(6.6, 0.14, 0.16)), steelMat);
      midBar.position.y = 1.05;
      const botBar = new THREE.Mesh(track(new THREE.BoxGeometry(6.6, 0.2, 0.2)), steelMat);
      botBar.position.y = 0.22;
      botBar.castShadow = true;

      // Vertical steel bars
      const picketGeo = track(new THREE.BoxGeometry(0.11, 1.85, 0.11));
      for (let i = -5; i <= 5; i++) {
        const bar = new THREE.Mesh(picketGeo, steelMat);
        bar.position.set(i * 0.6, 1.12, 0);
        bar.castShadow = true;
        leaf.add(bar);
      }

      // Bottom roller wheels on the rail
      const wheelGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 8));
      wheelGeo.rotateX(Math.PI / 2);
      const wL = new THREE.Mesh(wheelGeo, darkMetalMat);
      wL.position.set(-2.7, 0.08, 0);
      const wR = wL.clone();
      wR.position.x = 2.7;

      // Yellow/red warning sign plate on center of closed steel gate
      const warnPlate = new THREE.Mesh(
        track(new THREE.BoxGeometry(2.3, 0.45, 0.24)),
        yellowTentMat,
      );
      warnPlate.position.set(0, 1.15, 0);
      const warnStripe = new THREE.Mesh(
        track(new THREE.BoxGeometry(1.9, 0.16, 0.27)),
        redAccentMat,
      );
      warnStripe.position.set(0, 1.15, 0);

      leaf.add(topBar, midBar, botBar, wL, wR, warnPlate, warnStripe);
      slidingGateLeaf = leaf;

      group.add(postL, capL, postR, capR, rail, leaf);
    }

    registerHitProxy(group, b, w, h, d);
    groups.set(b.id, group);
  }

  return {
    groups,
    windowMaterials,
    signMaterials,
    hitMeshes,
    waterMeshes,
    flagMesh,
    slidingGateLeaf,
    adminCutaway,
    disposables,
  };
}
