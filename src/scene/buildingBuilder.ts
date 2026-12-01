import * as THREE from 'three';
import { CampusBuilding } from '../data/campusData';
import {
  createCollegeSignTexture,
  createFootballPitchTexture,
  createMetalSheetTexture,
  createSolarPanelTexture,
  createTakrawCourtTexture,
} from './textures';

export interface BuiltCampusAssets {
  groups: Map<string, THREE.Group>;
  windowMaterials: THREE.MeshStandardMaterial[];
  signMaterials: THREE.MeshStandardMaterial[];
  hitMeshes: THREE.Mesh[];
  waterMeshes: THREE.Mesh[];
  flagMesh: THREE.Mesh | null;
  slidingGateLeaf: THREE.Group | null;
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

      // Special extras per building from Image 1
      if (b.id === 'C') {
        // 4 small blue-roofed booths along the south edge of C
        for (let i = 0; i < 4; i++) {
          const bx = -7.5 + i * 5;
          const booth = new THREE.Group();
          booth.position.set(bx, 0, d / 2 + 3.2);
          const base = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 2.0, 2.6)), wallMat);
          base.position.y = 1.0;
          base.castShadow = true;
          const cap = new THREE.Mesh(track(createHipRoofGeometry(3.2, 1.4, 2.6, 0.4)), roofMat);
          cap.position.y = 2.0;
          cap.castShadow = true;
          booth.add(base, cap);
          group.add(booth);
        }
      }

      if (b.id === 'M') {
        // Golden royal/college crest emblem on Administration front facade
        const crest = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.95, 0)), goldMat);
        crest.position.set(0, h - 1.2, d / 2 + 0.35);
        crest.scale.set(1, 1.2, 0.35);
        group.add(crest);
      }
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
      // L (หอประชุมกาญจนาภิเษก) & SUPPLY (งานพัสดุ): Stepped maroon Thai-style roof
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
    } else if (b.style === 'parking') {
      // P: Tan paved parking lot with carport canopies + parked colorful low-poly cars
      const lot = new THREE.Mesh(
        track(new THREE.BoxGeometry(w, 0.18, d)),
        track(new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9 })),
      );
      lot.position.y = 0.09;
      lot.receiveShadow = true;
      group.add(lot);

      // 3 Covered carport canopies
      [-20, 0, 20].forEach((cz) => {
        const canopy = new THREE.Mesh(
          track(new THREE.BoxGeometry(6.5, 0.25, 14)),
          track(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 })),
        );
        canopy.position.set(-1.2, 3.0, cz);
        canopy.castShadow = true;
        const p1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.15, 0.15, 3, 6)), darkMetalMat);
        p1.position.set(-1.2, 1.5, cz - 5.5);
        const p2 = p1.clone();
        p2.position.z = cz + 5.5;
        group.add(canopy, p1, p2);
      });

      // Cute parked cars
      const carColors = [0xef4444, 0x3b82f6, 0x10b981, 0xf8fafc, 0xf59e0b];
      for (let i = 0; i < 6; i++) {
        const car = new THREE.Group();
        const cMat = track(
          new THREE.MeshStandardMaterial({ color: carColors[i % carColors.length], roughness: 0.35 }),
        );
        const cBody = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.7, 1.2)), cMat);
        cBody.position.y = 0.45;
        const cCabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.2, 0.55, 1.05)), plinthMat);
        cCabin.position.set(-0.1, 1.0, 0);
        car.add(cBody, cCabin);
        car.position.set(1.5, 0.18, -26 + i * 10);
        group.add(car);
      }
    } else if (b.style === 'plaza-q') {
      // Q: ลานพระวิษณุ (จัดนิทรรศการ อวท.) — Green lawn, Phra Witsanukam Pavilion, and exhibition tents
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

      // Phra Witsanukam Shrine Pavilion on West side
      const shrine = new THREE.Group();
      shrine.position.set(-14, 0.22, 0);
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(5.5, 0.8, 5.5)), plinthMat);
      base.position.y = 0.4;
      const statue = new THREE.Mesh(track(new THREE.CylinderGeometry(0.55, 0.75, 2.2, 8)), goldMat);
      statue.position.y = 1.9;
      statue.castShadow = true;
      const roof = new THREE.Mesh(track(createHipRoofGeometry(5.8, 2.2, 5.8, 0.6)), goldMat);
      roof.position.y = 4.2;
      roof.castShadow = true;
      for (const px of [-2.1, 2.1]) {
        for (const pz of [-2.1, 2.1]) {
          const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.18, 3.6, 6)), goldMat);
          col.position.set(px, 2.4, pz);
          shrine.add(col);
        }
      }
      shrine.add(base, statue, roof);

      // Exhibition tents (yellow & red grid matching Image 1)
      const tentPositions: Array<[number, number, boolean]> = [
        [-6, -6, true],
        [-2, -6, true],
        [-6, -1.5, true],
        [-2, -1.5, true],
        [-6, 3, true],
        [-2, 3, true],
        [-6, 7.5, true],
        [-2, 7.5, true],
        [4, 7.5, false],
        [8, 7.5, false],
        [12, 7.5, false],
        [12, 3, false],
        [12, -1.5, false],
        [12, -6, false],
      ];
      tentPositions.forEach(([tx, tz, isYellow]) => {
        const tent = new THREE.Group();
        tent.position.set(tx, 0.25, tz);
        const tRoof = new THREE.Mesh(
          track(new THREE.ConeGeometry(2.1, 1.3, 4)),
          isYellow ? yellowTentMat : redAccentMat,
        );
        tRoof.rotation.y = Math.PI / 4;
        tRoof.position.y = 2.1;
        tRoof.castShadow = true;
        const post = new THREE.Mesh(track(new THREE.BoxGeometry(2.4, 1.5, 2.4)), plinthMat);
        post.position.y = 0.75;
        tent.add(post, tRoof);
        group.add(tent);
      });

      group.add(lawn, walkway, shrine);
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

      // Illuminated College Signboard next to the entrance (facing South highway!)
      const signPlinth = new THREE.Mesh(track(new THREE.BoxGeometry(11.5, 1.1, 1.2)), plinthMat);
      signPlinth.position.set(14.5, 0.55, 0.5);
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
        track(new THREE.BoxGeometry(11.0, 2.9, 0.5)),
        darkMetalMat,
      );
      signFrame.position.set(14.5, 2.55, 0.5);
      signFrame.castShadow = true;

      const signFront = new THREE.Mesh(track(new THREE.PlaneGeometry(10.6, 2.6)), signMat);
      signFront.position.set(14.5, 2.55, 0.78);

      const signBack = signFront.clone();
      signBack.rotation.y = Math.PI;
      signBack.position.z = 0.22;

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
      // องค์พระ (Buddha Shrine Pavilion)
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(w, 0.8, d)), plinthMat);
      base.position.y = 0.4;
      base.receiveShadow = true;
      const pedestal = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 1.4, 1.0, 8)), goldMat);
      pedestal.position.y = 1.3;
      const statue = new THREE.Mesh(track(new THREE.ConeGeometry(0.8, 2.0, 8)), goldMat);
      statue.position.y = 2.6;
      const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.45, 8, 8)), goldMat);
      head.position.y = 3.7;
      const roof = new THREE.Mesh(track(createHipRoofGeometry(w - 0.6, 2.4, d - 0.6, 0.6)), roofMat);
      roof.position.y = 4.6;
      roof.castShadow = true;
      for (const px of [-2.4, 2.4]) {
        for (const pz of [-2.4, 2.4]) {
          const col = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.2, 4.0, 6)), wallMat);
          col.position.set(px, 2.6, pz);
          group.add(col);
        }
      }
      group.add(base, pedestal, statue, head, roof);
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
      // Central Lagoon + stone border + yellow pier/pavilion at South edge
      const bank = new THREE.Mesh(
        track(new THREE.BoxGeometry(w + 2.2, 0.35, d + 2.2)),
        plinthMat,
      );
      bank.position.y = 0.16;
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

      // Cute yellow pavilion/pier at south edge matching Image 1
      const pier = new THREE.Mesh(
        track(new THREE.BoxGeometry(5.5, 0.55, 3.6)),
        yellowTentMat,
      );
      pier.position.set(0, 0.5, d / 2 + 1.2);
      pier.castShadow = true;

      group.add(bank, water, pier);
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
    disposables,
  };
}
