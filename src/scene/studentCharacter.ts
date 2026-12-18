import * as THREE from 'three';

export type StudentGender = 'male' | 'female';

export type RobloxFaceKind =
  | 'smile'
  | 'grin'
  | 'smirk'
  | 'cool_shades'
  | 'wink'
  | 'blush'
  | 'happy_d';

export type RobloxHeadwearKind =
  | 'cap_red'
  | 'spiky_hair'
  | 'hard_hat'
  | 'headphones'
  | 'headband'
  | 'ponytail_ribbon'
  | 'twin_buns'
  | 'cat_ears'
  | 'bucket_hat'
  | 'visor_ponytail';

export type RobloxOutfitKind =
  | 'shop_navy'
  | 'uniform_tie'
  | 'safety_vest'
  | 'hoodie_gamer'
  | 'jersey_10'
  | 'shop_skirt'
  | 'uniform_skirt'
  | 'varsity_pink'
  | 'cardigan_backpack'
  | 'sport_teal';

export interface StudentCharacterPreset {
  id: string;
  gender: StudentGender;
  numberLabel: number;
  nameTh: string;
  outfitTh: string;
  swatchColor: string;
  skinHex: number;
  hairHex: number;
  shirtHex: number;
  pantsHex: number;
  accentHex: number;
  shoeHex: number;
  face: RobloxFaceKind;
  headwear: RobloxHeadwearKind;
  outfit: RobloxOutfitKind;
}

export const STUDENT_CHARACTER_PRESETS: StudentCharacterPreset[] = [
  // 5 Male Roblox Avatars (ชาย 5)
  {
    id: 'male_1',
    gender: 'male',
    numberLabel: 1,
    nameTh: 'ต้นกล้า',
    outfitTh: 'ช็อปเทคนิค · หมวกแก๊ปแดง',
    swatchColor: '#1d4ed8',
    skinHex: 0xfcd5b5,
    hairHex: 0x1e293b,
    shirtHex: 0x1e3a8a,
    pantsHex: 0x0f172a,
    accentHex: 0xdc2626,
    shoeHex: 0x111827,
    face: 'grin',
    headwear: 'cap_red',
    outfit: 'shop_navy',
  },
  {
    id: 'male_2',
    gender: 'male',
    numberLabel: 2,
    nameTh: 'ภีม',
    outfitTh: 'ชุดนักศึกษา · เนกไทกรม',
    swatchColor: '#334155',
    skinHex: 0xfde2c8,
    hairHex: 0x0f172a,
    shirtHex: 0xf8fafc,
    pantsHex: 0x1e293b,
    accentHex: 0x1e3a8a,
    shoeHex: 0x09090b,
    face: 'smirk',
    headwear: 'spiky_hair',
    outfit: 'uniform_tie',
  },
  {
    id: 'male_3',
    gender: 'male',
    numberLabel: 3,
    nameTh: 'บอส',
    outfitTh: 'ช่างก่อสร้าง · หมวกนิรภัย',
    swatchColor: '#ea580c',
    skinHex: 0xf5c49b,
    hairHex: 0x292524,
    shirtHex: 0xf97316,
    pantsHex: 0x334155,
    accentHex: 0xfacc15,
    shoeHex: 0x78350f,
    face: 'cool_shades',
    headwear: 'hard_hat',
    outfit: 'safety_vest',
  },
  {
    id: 'male_4',
    gender: 'male',
    numberLabel: 4,
    nameTh: 'มิกซ์',
    outfitTh: 'ฮู้ดฟ้า · หูฟังเกม',
    swatchColor: '#0284c7',
    skinHex: 0xfcd9bd,
    hairHex: 0x3b2f2f,
    shirtHex: 0x0ea5e9,
    pantsHex: 0x1e293b,
    accentHex: 0x38bdf8,
    shoeHex: 0xffffff,
    face: 'smile',
    headwear: 'headphones',
    outfit: 'hoodie_gamer',
  },
  {
    id: 'male_5',
    gender: 'male',
    numberLabel: 5,
    nameTh: 'เจมส์',
    outfitTh: 'ชุดบอลเทคนิค · เบอร์ 10',
    swatchColor: '#9f1239',
    skinHex: 0xf3bf95,
    hairHex: 0x1c1917,
    shirtHex: 0x881337,
    pantsHex: 0x0f172a,
    accentHex: 0xfbbf24,
    shoeHex: 0xf97316,
    face: 'happy_d',
    headwear: 'headband',
    outfit: 'jersey_10',
  },
  // 5 Female Roblox Avatars (หญิง 5)
  {
    id: 'female_1',
    gender: 'female',
    numberLabel: 1,
    nameTh: 'มิ้นต์',
    outfitTh: 'ช็อปเทคนิค · หางม้าโบว์',
    swatchColor: '#2563eb',
    skinHex: 0xfde2c8,
    hairHex: 0x271c19,
    shirtHex: 0x1e3a8a,
    pantsHex: 0x172554,
    accentHex: 0xbe123c,
    shoeHex: 0x111827,
    face: 'smile',
    headwear: 'ponytail_ribbon',
    outfit: 'shop_skirt',
  },
  {
    id: 'female_2',
    gender: 'female',
    numberLabel: 2,
    nameTh: 'พลอย',
    outfitTh: 'ชุดนักศึกษา · ทรงซาลาเปาคู่',
    swatchColor: '#be123c',
    skinHex: 0xfee6d2,
    hairHex: 0x1e1b18,
    shirtHex: 0xf8fafc,
    pantsHex: 0x0f172a,
    accentHex: 0x9f1239,
    shoeHex: 0x09090b,
    face: 'blush',
    headwear: 'twin_buns',
    outfit: 'uniform_skirt',
  },
  {
    id: 'female_3',
    gender: 'female',
    numberLabel: 3,
    nameTh: 'แพรว',
    outfitTh: 'แจ็คเก็ตชมพู · หูแมว',
    swatchColor: '#ec4899',
    skinHex: 0xfcdcc1,
    hairHex: 0x451a03,
    shirtHex: 0xf472b6,
    pantsHex: 0x1e293b,
    accentHex: 0xfde047,
    shoeHex: 0xf8fafc,
    face: 'wink',
    headwear: 'cat_ears',
    outfit: 'varsity_pink',
  },
  {
    id: 'female_4',
    gender: 'female',
    numberLabel: 4,
    nameTh: 'น้ำใส',
    outfitTh: 'เสื้อเหลือง · หมวกบักเก็ต',
    swatchColor: '#eab308',
    skinHex: 0xfcd7b6,
    hairHex: 0x3b2314,
    shirtHex: 0xfacc15,
    pantsHex: 0x1d4ed8,
    accentHex: 0xf97316,
    shoeHex: 0xffffff,
    face: 'happy_d',
    headwear: 'bucket_hat',
    outfit: 'cardigan_backpack',
  },
  {
    id: 'female_5',
    gender: 'female',
    numberLabel: 5,
    nameTh: 'ฟ้า',
    outfitTh: 'สปอร์ตเทคนิค · หมวกเปิดหัว',
    swatchColor: '#0d9488',
    skinHex: 0xf7caa5,
    hairHex: 0x18181b,
    shirtHex: 0x0d9488,
    pantsHex: 0x0f172a,
    accentHex: 0x5eead4,
    shoeHex: 0x14b8a6,
    face: 'cool_shades',
    headwear: 'visor_ponytail',
    outfit: 'sport_teal',
  },
];

export type FishingPose = 'none' | 'waiting' | 'biting' | 'reeling';

export type PenaltyActionPose = 'none' | 'ready' | 'windup' | 'followthrough' | 'celebrate';

export interface StudentCharacterRig {
  root: THREE.Group;
  setPresetId: (presetId: string) => void;
  setGender: (gender: StudentGender) => void;
  getFishingRodTipWorldPos: (target: THREE.Vector3) => THREE.Vector3;
  animate: (
    elapsed: number,
    speed: number,
    maxSpeed: number,
    isAirborne?: boolean,
    velY?: number,
    jumpHeight?: number,
    fishingPose?: FishingPose,
    penaltyPose?: PenaltyActionPose,
  ) => void;
  dispose: () => void;
}

interface CharacterLimbs {
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  ponytailPivot?: THREE.Group;
  skirtPivot?: THREE.Group;
}

function createRobloxFaceTexture(face: RobloxFaceKind): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const drawEye = (cx: number, cy: number, rx = 14, ry = 20) => {
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp Roblox eye glint
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - rx * 0.28, cy - ry * 0.34, 4.5, 0, Math.PI * 2);
    ctx.fill();
  };

  if (face === 'cool_shades') {
    // Classic Roblox sunglasses
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.roundRect(42, 82, 74, 46, 10);
    ctx.roundRect(140, 82, 74, 46, 10);
    ctx.fill();
    ctx.fillRect(112, 96, 32, 10);
    ctx.fillRect(28, 92, 18, 9);
    ctx.fillRect(210, 92, 18, 9);

    // Glossy diagonal glare on lenses
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(56, 88);
    ctx.lineTo(74, 88);
    ctx.lineTo(58, 120);
    ctx.lineTo(46, 120);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(154, 88);
    ctx.lineTo(172, 88);
    ctx.lineTo(156, 120);
    ctx.lineTo(144, 120);
    ctx.closePath();
    ctx.fill();

    // Confident smirk
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(96, 174);
    ctx.quadraticCurveTo(136, 188, 166, 160);
    ctx.stroke();
  } else if (face === 'wink') {
    drawEye(84, 108, 14, 21);
    // Cute eyelashes on left eye
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(66, 94);
    ctx.lineTo(58, 86);
    ctx.stroke();

    // Winking curved eye
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(172, 114, 17, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Rosy blush
    ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
    ctx.beginPath();
    ctx.ellipse(62, 144, 16, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(194, 144, 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute cat/happy smile
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(128, 156, 26, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else {
    // Brows
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 76);
    ctx.quadraticCurveTo(84, 68, 102, 76);
    ctx.moveTo(154, 76);
    ctx.quadraticCurveTo(172, 68, 192, 76);
    ctx.stroke();

    drawEye(84, 110, 13, 20);
    drawEye(172, 110, 13, 20);

    if (face === 'blush') {
      ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
      ctx.beginPath();
      ctx.ellipse(60, 144, 17, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(196, 144, 17, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (face === 'grin' || face === 'happy_d') {
      // Classic Roblox open smile ":D"
      ctx.fillStyle = '#991b1b';
      ctx.beginPath();
      ctx.moveTo(86, 158);
      ctx.lineTo(170, 158);
      ctx.quadraticCurveTo(166, 202, 128, 202);
      ctx.quadraticCurveTo(90, 202, 86, 158);
      ctx.closePath();
      ctx.fill();

      // White upper teeth bar
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(92, 160, 72, 13, 4);
      ctx.fill();

      // Cute tongue highlight
      ctx.fillStyle = '#f87171';
      ctx.beginPath();
      ctx.ellipse(128, 191, 22, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(86, 158);
      ctx.lineTo(170, 158);
      ctx.quadraticCurveTo(166, 202, 128, 202);
      ctx.quadraticCurveTo(90, 202, 86, 158);
      ctx.stroke();
    } else if (face === 'smirk') {
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(94, 172);
      ctx.quadraticCurveTo(136, 184, 168, 156);
      ctx.stroke();
    } else {
      // Iconic classic Roblox smile curve
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(128, 146, 36, 0.28 * Math.PI, 0.72 * Math.PI);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createJerseyNumberTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#881337';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 74px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('10', 64, 68);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildStudentCharacter(initialPresetOrGender: string | StudentGender): StudentCharacterRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();

  // Shared grounded contact shadow (tracks height offset when jumping!)
  const shadowGeo = track(new THREE.CircleGeometry(0.44, 22));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  const groundShadow = new THREE.Mesh(shadowGeo, shadowMat);
  groundShadow.position.y = 0.025;
  root.add(groundShadow);

  // Shared Roblox geometries (blocky R6/R15 silhouette)
  const headMainGeo = track(new THREE.CylinderGeometry(0.245, 0.245, 0.34, 20));
  const headTopBevelGeo = track(new THREE.CylinderGeometry(0.18, 0.245, 0.065, 20));
  const headBotBevelGeo = track(new THREE.CylinderGeometry(0.245, 0.18, 0.065, 20));
  const headStudGeo = track(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 14));
  const neckGeo = track(new THREE.CylinderGeometry(0.085, 0.095, 0.1, 12));
  const faceCurvedGeo = track(
    new THREE.CylinderGeometry(0.248, 0.248, 0.31, 20, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
  );

  // Pre-bake face textures once (7 variants)
  const faceMaterials = new Map<RobloxFaceKind, THREE.MeshBasicMaterial>();
  const faceKinds: RobloxFaceKind[] = [
    'smile',
    'grin',
    'smirk',
    'cool_shades',
    'wink',
    'blush',
    'happy_d',
  ];
  for (const fk of faceKinds) {
    const tex = track(createRobloxFaceTexture(fk));
    faceMaterials.set(
      fk,
      track(
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          alphaTest: 0.05,
        }),
      ),
    );
  }

  const jerseyTex = track(createJerseyNumberTexture());
  const jerseyBackMat = track(
    new THREE.MeshStandardMaterial({ map: jerseyTex, roughness: 0.68, metalness: 0.04 }),
  );
  const whiteMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72, metalness: 0.03 }),
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.26, metalness: 0.7 }),
  );
  const silverMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.24, metalness: 0.75 }),
  );
  const blackMat = track(
    new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.42, metalness: 0.12 }),
  );

  const buildRobloxAvatar = (preset: StudentCharacterPreset): { group: THREE.Group; limbs: CharacterLimbs } => {
    const isFemale = preset.gender === 'female';
    const group = new THREE.Group();
    const bodyGroup = new THREE.Group();
    group.add(bodyGroup);

    const skinMat = track(
      new THREE.MeshStandardMaterial({ color: preset.skinHex, roughness: 0.56, metalness: 0.03 }),
    );
    const hairMat = track(
      new THREE.MeshStandardMaterial({ color: preset.hairHex, roughness: 0.82, metalness: 0.04 }),
    );
    const shirtMat = track(
      new THREE.MeshStandardMaterial({ color: preset.shirtHex, roughness: 0.74, metalness: 0.03 }),
    );
    const pantsMat = track(
      new THREE.MeshStandardMaterial({ color: preset.pantsHex, roughness: 0.78, metalness: 0.03 }),
    );
    const accentMat = track(
      new THREE.MeshStandardMaterial({ color: preset.accentHex, roughness: 0.42, metalness: 0.14 }),
    );
    const shoeMat = track(
      new THREE.MeshStandardMaterial({ color: preset.shoeHex, roughness: 0.38, metalness: 0.12 }),
    );

    // 1. Blocky Roblox Torso
    const torsoW = isFemale ? 0.47 : 0.54;
    const torsoH = isFemale ? 0.55 : 0.58;
    const torsoD = isFemale ? 0.26 : 0.28;
    const torsoCenterY = 1.07;

    const torso = new THREE.Mesh(
      track(new THREE.BoxGeometry(torsoW, torsoH, torsoD)),
      shirtMat,
    );
    torso.position.y = torsoCenterY;
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    // Subtle Roblox chest plate / outfit details
    if (preset.outfit === 'shop_navy' || preset.outfit === 'shop_skirt') {
      const innerV = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.22, 0.025)), whiteMat);
      innerV.position.set(0, 1.24, torsoD / 2 + 0.006);
      const badge = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.08, 0.022)), accentMat);
      badge.position.set(0.13, 1.2, torsoD / 2 + 0.008);
      const badgeGold = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.04, 0.025)), goldMat);
      badgeGold.position.set(0.13, 1.2, torsoD / 2 + 0.01);
      const plate = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.032, 0.02)), silverMat);
      plate.position.set(-0.13, 1.2, torsoD / 2 + 0.008);
      const collar = new THREE.Mesh(
        track(new THREE.BoxGeometry(torsoW * 0.68, 0.06, torsoD * 0.88)),
        accentMat,
      );
      collar.position.set(0, 1.34, 0);
      bodyGroup.add(innerV, badge, badgeGold, plate, collar);
    } else if (preset.outfit === 'uniform_tie' || preset.outfit === 'uniform_skirt') {
      const tie = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.34, 0.028)), accentMat);
      tie.position.set(0, 1.15, torsoD / 2 + 0.008);
      const tieKnot = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.07, 0.035)), accentMat);
      tieKnot.position.set(0, 1.31, torsoD / 2 + 0.01);
      const pocket = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.1, 0.02)), silverMat);
      pocket.position.set(0.13, 1.15, torsoD / 2 + 0.007);
      bodyGroup.add(tie, tieKnot, pocket);
    } else if (preset.outfit === 'safety_vest') {
      // High-vis reflective stripes + dark inner shirt collar
      const darkTee = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.16, 0.025)), blackMat);
      darkTee.position.set(0, 1.28, torsoD / 2 + 0.006);
      bodyGroup.add(darkTee);
      for (const yOff of [0.96, 1.14]) {
        const stripe = new THREE.Mesh(
          track(new THREE.BoxGeometry(torsoW + 0.02, 0.055, torsoD + 0.02)),
          accentMat,
        );
        stripe.position.y = yOff;
        bodyGroup.add(stripe);
      }
    } else if (preset.outfit === 'hoodie_gamer') {
      const pocket = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.16, 0.03)), accentMat);
      pocket.position.set(0, 0.9, torsoD / 2 + 0.008);
      const teeStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.07, 0.025)), whiteMat);
      teeStripe.position.set(0, 1.13, torsoD / 2 + 0.008);
      for (const sx of [-0.07, 0.07]) {
        const stringMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.022, 0.19, 0.025)), whiteMat);
        stringMesh.position.set(sx, 1.24, torsoD / 2 + 0.01);
        bodyGroup.add(stringMesh);
      }
      const hoodBack = new THREE.Mesh(
        track(new THREE.BoxGeometry(torsoW * 0.78, 0.14, 0.16)),
        shirtMat,
      );
      hoodBack.position.set(0, 1.32, -torsoD / 2 - 0.05);
      bodyGroup.add(pocket, teeStripe, hoodBack);
    } else if (preset.outfit === 'jersey_10') {
      const collarRing = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.06, 0.29)), accentMat);
      collarRing.position.set(0, 1.34, 0);
      const numPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.24, 0.02)), jerseyBackMat);
      numPlate.position.set(0, 1.1, torsoD / 2 + 0.008);
      const backPlate = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.26, 0.02)), jerseyBackMat);
      backPlate.position.set(0, 1.1, -torsoD / 2 - 0.008);
      bodyGroup.add(collarRing, numPlate, backPlate);
    } else if (preset.outfit === 'varsity_pink' || preset.outfit === 'sport_teal') {
      const zipCenter = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, torsoH - 0.04, 0.022)), whiteMat);
      zipCenter.position.set(0, torsoCenterY, torsoD / 2 + 0.006);
      const hemStripe = new THREE.Mesh(
        track(new THREE.BoxGeometry(torsoW + 0.015, 0.065, torsoD + 0.015)),
        accentMat,
      );
      hemStripe.position.y = 0.83;
      bodyGroup.add(zipCenter, hemStripe);
    } else if (preset.outfit === 'cardigan_backpack') {
      // Mini cute backpack on back!
      const pack = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.38, 0.16)), accentMat);
      pack.position.set(0, 1.07, -torsoD / 2 - 0.08);
      pack.castShadow = true;
      const packPocket = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.15, 0.04)), whiteMat);
      packPocket.position.set(0, 0.97, -torsoD / 2 - 0.165);
      bodyGroup.add(pack, packPocket);
    }

    // Belt
    const belt = new THREE.Mesh(
      track(new THREE.BoxGeometry(torsoW + 0.018, 0.06, torsoD + 0.018)),
      blackMat,
    );
    belt.position.y = 0.81;
    const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.055, 0.028)), silverMat);
    buckle.position.set(0, 0.81, torsoD / 2 + 0.014);
    bodyGroup.add(belt, buckle);

    // 2. Neck + Classic Roblox Rounded-Cylinder Head + Expressive Face Texture
    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.y = 1.39;
    bodyGroup.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.66, 0);

    const headCyl = new THREE.Mesh(headMainGeo, skinMat);
    headCyl.castShadow = true;
    const headTop = new THREE.Mesh(headTopBevelGeo, skinMat);
    headTop.position.y = 0.202;
    const headBot = new THREE.Mesh(headBotBevelGeo, skinMat);
    headBot.position.y = -0.202;
    const headStud = new THREE.Mesh(headStudGeo, skinMat);
    headStud.position.y = 0.24;

    const faceMesh = new THREE.Mesh(faceCurvedGeo, faceMaterials.get(preset.face)!);
    faceMesh.position.y = -0.005;

    headGroup.add(headCyl, headTop, headBot, headStud, faceMesh);

    // 3. Roblox Hair & Headwear Accessories
    let ponytailPivot: THREE.Group | undefined;

    if (preset.headwear === 'cap_red') {
      const capDome = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.258, 0.265, 0.16, 18)),
        accentMat,
      );
      capDome.position.set(0, 0.19, 0);
      const capCrown = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.19, 0.258, 0.05, 18)),
        accentMat,
      );
      capCrown.position.set(0, 0.295, 0);
      const brim = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.035, 0.24)), accentMat);
      brim.position.set(0, 0.13, 0.23);
      const patch = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.08, 0.03)), whiteMat);
      patch.position.set(0, 0.2, 0.255);
      const hairBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.18, 0.14)), hairMat);
      hairBack.position.set(0, 0.04, -0.19);
      headGroup.add(capDome, capCrown, brim, patch, hairBack);
    } else if (preset.headwear === 'spiky_hair') {
      const base = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 0.16, 0.5)), hairMat);
      base.position.set(0, 0.21, -0.02);
      const back = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.26, 0.16)), hairMat);
      back.position.set(0, 0.04, -0.2);
      headGroup.add(base, back);
      for (const sx of [-0.14, 0, 0.14]) {
        const spike = new THREE.Mesh(track(new THREE.BoxGeometry(0.13, 0.14, 0.18)), hairMat);
        spike.position.set(sx, 0.29, 0.08);
        spike.rotation.x = 0.28;
        spike.rotation.z = -sx * 0.8;
        headGroup.add(spike);
      }
    } else if (preset.headwear === 'hard_hat') {
      const helmet = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.265, 0.275, 0.18, 18)),
        accentMat,
      );
      helmet.position.set(0, 0.2, 0);
      const helmetTop = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.18, 0.265, 0.06, 18)),
        accentMat,
      );
      helmetTop.position.set(0, 0.32, 0);
      const ridge = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.06, 0.42)), accentMat);
      ridge.position.set(0, 0.34, 0);
      const visor = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.032, 0.22)), accentMat);
      visor.position.set(0, 0.125, 0.23);
      const hairBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.16, 0.12)), hairMat);
      hairBack.position.set(0, 0.04, -0.2);
      headGroup.add(helmet, helmetTop, ridge, visor, hairBack);
    } else if (preset.headwear === 'headphones') {
      const hairTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.15, 0.48)), hairMat);
      hairTop.position.set(0, 0.2, -0.01);
      const bangs = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.1, 0.14)), hairMat);
      bangs.position.set(0, 0.16, 0.19);
      const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.06, 0.12)), accentMat);
      band.position.set(0, 0.29, 0);
      headGroup.add(hairTop, bangs, band);
      for (const side of [-1, 1]) {
        const earCup = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 14)),
          blackMat,
        );
        earCup.rotation.z = Math.PI / 2;
        earCup.position.set(side * 0.275, 0.02, 0);
        const earRing = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.075, 0.075, 0.098, 12)),
          accentMat,
        );
        earRing.rotation.z = Math.PI / 2;
        earRing.position.set(side * 0.28, 0.02, 0);
        const armBand = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.26, 0.08)), blackMat);
        armBand.position.set(side * 0.27, 0.15, 0);
        headGroup.add(earCup, earRing, armBand);
      }
    } else if (preset.headwear === 'headband') {
      const hairTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.49, 0.17, 0.48)), hairMat);
      hairTop.position.set(0, 0.21, -0.02);
      const sweatBand = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.256, 0.256, 0.065, 20)),
        accentMat,
      );
      sweatBand.position.set(0, 0.13, 0);
      headGroup.add(hairTop, sweatBand);
    } else if (preset.headwear === 'ponytail_ribbon' || preset.headwear === 'visor_ponytail') {
      const hairTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 0.16, 0.5)), hairMat);
      hairTop.position.set(0, 0.2, -0.02);
      const bangL = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.12, 0.14)), hairMat);
      bangL.position.set(-0.12, 0.16, 0.19);
      bangL.rotation.z = 0.12;
      const bangR = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.12, 0.14)), hairMat);
      bangR.position.set(0.12, 0.16, 0.19);
      bangR.rotation.z = -0.12;
      const backHair = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.28, 0.14)), hairMat);
      backHair.position.set(0, 0.04, -0.2);

      ponytailPivot = new THREE.Group();
      ponytailPivot.position.set(0, 0.04, -0.26);
      const ribbon = new THREE.Mesh(track(new THREE.BoxGeometry(0.17, 0.065, 0.065)), accentMat);
      const tailMain = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.38, 0.14)), hairMat);
      tailMain.position.set(0, -0.18, -0.05);
      tailMain.rotation.x = 0.22;
      ponytailPivot.add(ribbon, tailMain);
      headGroup.add(hairTop, bangL, bangR, backHair, ponytailPivot);

      if (preset.headwear === 'visor_ponytail') {
        const visorBand = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.26, 0.26, 0.075, 20)),
          whiteMat,
        );
        visorBand.position.set(0, 0.14, 0);
        const visorBill = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.032, 0.2)), whiteMat);
        visorBill.position.set(0, 0.12, 0.23);
        headGroup.add(visorBand, visorBill);
      }
    } else if (preset.headwear === 'twin_buns') {
      const hairTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 0.15, 0.49)), hairMat);
      hairTop.position.set(0, 0.2, -0.02);
      const backHair = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.26, 0.14)), hairMat);
      backHair.position.set(0, 0.05, -0.2);
      headGroup.add(hairTop, backHair);
      for (const side of [-1, 1]) {
        const bun = new THREE.Mesh(track(new THREE.BoxGeometry(0.17, 0.17, 0.17)), hairMat);
        bun.position.set(side * 0.25, 0.24, -0.04);
        const clip = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.05, 0.05)), accentMat);
        clip.position.set(side * 0.2, 0.18, 0.16);
        headGroup.add(bun, clip);
      }
    } else if (preset.headwear === 'cat_ears') {
      const hairTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 0.15, 0.49)), hairMat);
      hairTop.position.set(0, 0.2, -0.02);
      const longBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.36, 0.14)), hairMat);
      longBack.position.set(0, -0.02, -0.2);
      const band = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.05, 0.07)), blackMat);
      band.position.set(0, 0.26, 0.04);
      headGroup.add(hairTop, longBack, band);
      for (const side of [-1, 1]) {
        const earOuter = new THREE.Mesh(track(new THREE.ConeGeometry(0.085, 0.16, 4)), shirtMat);
        earOuter.position.set(side * 0.17, 0.33, 0.04);
        earOuter.rotation.y = Math.PI / 4;
        earOuter.rotation.z = side * -0.18;
        headGroup.add(earOuter);
      }
    } else if (preset.headwear === 'bucket_hat') {
      const crown = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.24, 0.27, 0.16, 18)),
        whiteMat,
      );
      crown.position.set(0, 0.21, 0);
      const brim = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.36, 0.4, 0.035, 20)),
        whiteMat,
      );
      brim.position.set(0, 0.135, 0);
      const hatBand = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.273, 0.273, 0.04, 18)),
        accentMat,
      );
      hatBand.position.set(0, 0.155, 0);
      const backHair = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.28, 0.14)), hairMat);
      backHair.position.set(0, 0.02, -0.2);
      headGroup.add(crown, brim, hatBand, backHair);
    }

    bodyGroup.add(headGroup);

    // 4. Blocky Roblox Arms (with sleeve + forearm/hand)
    const armW = isFemale ? 0.19 : 0.215;
    const armD = isFemale ? 0.19 : 0.215;
    const shoulderX = torsoW / 2 + armW / 2 + 0.015;
    const shoulderY = 1.29;

    const buildRobloxArm = (side: -1 | 1): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(side * shoulderX, shoulderY, 0);

      const isLongSleeve =
        preset.outfit === 'hoodie_gamer' ||
        preset.outfit === 'varsity_pink' ||
        preset.outfit === 'sport_teal';

      if (isLongSleeve) {
        const sleeve = new THREE.Mesh(
          track(new THREE.BoxGeometry(armW, 0.39, armD)),
          preset.outfit === 'varsity_pink' ? whiteMat : shirtMat,
        );
        sleeve.position.y = -0.175;
        sleeve.castShadow = true;
        const cuff = new THREE.Mesh(
          track(new THREE.BoxGeometry(armW + 0.01, 0.055, armD + 0.01)),
          accentMat,
        );
        cuff.position.y = -0.37;
        const hand = new THREE.Mesh(track(new THREE.BoxGeometry(armW * 0.92, 0.13, armD * 0.92)), skinMat);
        hand.position.y = -0.455;
        hand.castShadow = true;
        pivot.add(sleeve, cuff, hand);
      } else {
        const sleeve = new THREE.Mesh(track(new THREE.BoxGeometry(armW, 0.21, armD)), shirtMat);
        sleeve.position.y = -0.09;
        sleeve.castShadow = true;
        const forearm = new THREE.Mesh(
          track(new THREE.BoxGeometry(armW * 0.92, 0.3, armD * 0.92)),
          skinMat,
        );
        forearm.position.y = -0.34;
        forearm.castShadow = true;
        pivot.add(sleeve, forearm);
      }
      return pivot;
    };

    const armL = buildRobloxArm(-1);
    const armR = buildRobloxArm(1);
    bodyGroup.add(armL, armR);

    // 5. Pelvis / Skirt + Blocky Roblox Legs
    let skirtPivot: THREE.Group | undefined;
    if (isFemale) {
      skirtPivot = new THREE.Group();
      skirtPivot.position.set(0, 0.78, 0);
      const skirtBox = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.245, 0.34, 0.36, 12)),
        pantsMat,
      );
      skirtBox.position.y = -0.17;
      skirtBox.scale.set(1.06, 1, 0.78);
      skirtBox.castShadow = true;
      skirtPivot.add(skirtBox);
      bodyGroup.add(skirtPivot);
    } else {
      const hip = new THREE.Mesh(
        track(new THREE.BoxGeometry(torsoW * 0.96, 0.14, torsoD * 0.95)),
        pantsMat,
      );
      hip.position.y = 0.73;
      bodyGroup.add(hip);
    }

    const legW = isFemale ? 0.185 : 0.23;
    const legD = isFemale ? 0.195 : 0.24;
    const legOffsetX = isFemale ? 0.115 : 0.135;

    const makeRobloxLeg = (side: -1 | 1): THREE.Group => {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * legOffsetX, 0.68, 0);

      if (isFemale) {
        const thigh = new THREE.Mesh(track(new THREE.BoxGeometry(legW, 0.4, legD)), skinMat);
        thigh.position.y = -0.2;
        thigh.castShadow = true;

        const sock = new THREE.Mesh(track(new THREE.BoxGeometry(legW + 0.008, 0.17, legD + 0.008)), whiteMat);
        sock.position.y = -0.48;

        const shoe = new THREE.Mesh(track(new THREE.BoxGeometry(legW + 0.018, 0.11, legD + 0.06)), shoeMat);
        shoe.position.set(0, -0.61, 0.025);
        shoe.castShadow = true;
        legPivot.add(thigh, sock, shoe);
      } else if (preset.outfit === 'jersey_10') {
        const shorts = new THREE.Mesh(track(new THREE.BoxGeometry(legW + 0.01, 0.25, legD + 0.01)), pantsMat);
        shorts.position.y = -0.125;
        shorts.castShadow = true;
        const shin = new THREE.Mesh(track(new THREE.BoxGeometry(legW * 0.9, 0.2, legD * 0.9)), skinMat);
        shin.position.y = -0.35;
        const sock = new THREE.Mesh(track(new THREE.BoxGeometry(legW * 0.94, 0.14, legD * 0.94)), accentMat);
        sock.position.y = -0.51;
        const cleat = new THREE.Mesh(track(new THREE.BoxGeometry(legW + 0.015, 0.11, legD + 0.06)), shoeMat);
        cleat.position.set(0, -0.61, 0.025);
        cleat.castShadow = true;
        legPivot.add(shorts, shin, sock, cleat);
      } else {
        const trouser = new THREE.Mesh(track(new THREE.BoxGeometry(legW, 0.56, legD)), pantsMat);
        trouser.position.y = -0.28;
        trouser.castShadow = true;

        const shoe = new THREE.Mesh(track(new THREE.BoxGeometry(legW + 0.014, 0.11, legD + 0.055)), shoeMat);
        shoe.position.set(0, -0.61, 0.025);
        shoe.castShadow = true;

        const sole = new THREE.Mesh(track(new THREE.BoxGeometry(legW + 0.02, 0.028, legD + 0.062)), whiteMat);
        sole.position.set(0, -0.66, 0.025);
        legPivot.add(trouser, shoe, sole);
      }

      return legPivot;
    };

    const legL = makeRobloxLeg(-1);
    const legR = makeRobloxLeg(1);
    bodyGroup.add(legL, legR);

    return {
      group,
      limbs: { bodyGroup, headGroup, armL, armR, legL, legR, ponytailPivot, skirtPivot },
    };
  };

  // Shared 3D Roblox Fishing Rod (reparented onto active preset's right hand when fishing)
  const fishingRodGroup = new THREE.Group();
  fishingRodGroup.position.set(0, -0.46, 0.04);
  fishingRodGroup.rotation.x = 0.22;
  fishingRodGroup.visible = false;

  const rodHandleMat = track(
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72, metalness: 0.05 }),
  );
  const rodShaftMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.35 }),
  );
  const rodTipMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.3, metalness: 0.2 }),
  );

  // Cork handle extending along +Z (with short butt behind hand)
  const rodHandleGeo = track(new THREE.CylinderGeometry(0.026, 0.03, 0.42, 10));
  rodHandleGeo.rotateX(Math.PI / 2);
  const rodHandle = new THREE.Mesh(rodHandleGeo, rodHandleMat);
  rodHandle.position.z = 0.08;
  rodHandle.castShadow = true;

  // Spinning reel beneath handle
  const reelBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.042, 0.042, 0.075, 10)),
    silverMat,
  );
  reelBody.position.set(0, -0.055, 0.16);
  const reelSpool = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.028, 0.028, 0.06, 10)),
    goldMat,
  );
  reelSpool.rotation.x = Math.PI / 2;
  reelSpool.position.set(0, -0.07, 0.21);

  // Tapered rod shaft (2.15m forward)
  const rodShaftGeo = track(new THREE.CylinderGeometry(0.011, 0.024, 1.85, 8));
  rodShaftGeo.rotateX(Math.PI / 2);
  const rodShaft = new THREE.Mesh(rodShaftGeo, rodShaftMat);
  rodShaft.position.z = 1.2;
  rodShaft.castShadow = true;

  const rodTipGeo = track(new THREE.CylinderGeometry(0.007, 0.011, 0.45, 8));
  rodTipGeo.rotateX(Math.PI / 2);
  const rodTip = new THREE.Mesh(rodTipGeo, rodTipMat);
  rodTip.position.z = 2.34;

  const rodTipAnchor = new THREE.Object3D();
  rodTipAnchor.position.set(0, 0, 2.57);

  fishingRodGroup.add(rodHandle, reelBody, reelSpool, rodShaft, rodTip, rodTipAnchor);

  // Build all 10 Roblox presets upfront and switch visibility instantaneously (0 GC during switch)
  const rigMap = new Map<string, { group: THREE.Group; limbs: CharacterLimbs }>();
  for (const preset of STUDENT_CHARACTER_PRESETS) {
    const built = buildRobloxAvatar(preset);
    built.group.visible = false;
    root.add(built.group);
    rigMap.set(preset.id, built);
  }

  let currentPresetId =
    rigMap.has(initialPresetOrGender)
      ? initialPresetOrGender
      : initialPresetOrGender === 'female'
        ? 'female_1'
        : 'male_1';

  const applyPresetVisibility = (presetId: string) => {
    const resolved = rigMap.has(presetId) ? presetId : 'male_1';
    currentPresetId = resolved;
    rigMap.forEach((entry, id) => {
      entry.group.visible = id === resolved;
      if (id === resolved) {
        entry.limbs.armR.add(fishingRodGroup);
      }
    });
  };
  applyPresetVisibility(currentPresetId);

  let walkPhase = 0;

  return {
    root,
    setPresetId: (presetId: string) => {
      applyPresetVisibility(presetId);
    },
    setGender: (gender: StudentGender) => {
      const current = STUDENT_CHARACTER_PRESETS.find((p) => p.id === currentPresetId);
      if (current && current.gender === gender) return;
      applyPresetVisibility(gender === 'female' ? 'female_1' : 'male_1');
    },
    getFishingRodTipWorldPos: (target: THREE.Vector3) => {
      root.updateWorldMatrix(true, true);
      return rodTipAnchor.getWorldPosition(target);
    },
    animate: (
      elapsed: number,
      speed: number,
      maxSpeed: number,
      isAirborne = false,
      velY = 0,
      jumpHeight = 0,
      fishingPose: FishingPose = 'none',
      penaltyPose: PenaltyActionPose = 'none',
    ) => {
      const entry = rigMap.get(currentPresetId);
      if (!entry) return;
      const { limbs } = entry;
      const moveRatio = THREE.MathUtils.clamp(speed / Math.max(0.1, maxSpeed), 0, 1);

      if (fishingPose !== 'none') {
        fishingRodGroup.visible = true;
        groundShadow.position.y = 0.025;
        groundShadow.scale.setScalar(0.92);
        shadowMat.opacity = 0.22;

        // Sit comfortably on pond bank with legs dangling forward over the water
        const legDangle = Math.sin(elapsed * 1.45) * 0.06;
        limbs.bodyGroup.position.y = THREE.MathUtils.lerp(limbs.bodyGroup.position.y, -0.5, 0.28);
        limbs.bodyGroup.rotation.x = THREE.MathUtils.lerp(
          limbs.bodyGroup.rotation.x,
          fishingPose === 'reeling' ? -0.18 : -0.05,
          0.25,
        );

        limbs.legL.rotation.x = THREE.MathUtils.lerp(limbs.legL.rotation.x, -1.36 + legDangle, 0.26);
        limbs.legR.rotation.x = THREE.MathUtils.lerp(limbs.legR.rotation.x, -1.36 - legDangle, 0.26);

        // Left arm rests calmly beside hip/curb
        limbs.armL.rotation.x = THREE.MathUtils.lerp(limbs.armL.rotation.x, -0.35, 0.22);
        limbs.armL.rotation.z = THREE.MathUtils.lerp(limbs.armL.rotation.z, -0.22, 0.22);

        // Right arm holds the fishing rod: steady wait / lively nibble / upward reel yank
        const targetRodArmX =
          fishingPose === 'reeling'
            ? -1.68
            : fishingPose === 'biting'
              ? -0.82 + Math.sin(elapsed * 24) * 0.1
              : -0.94 + Math.sin(elapsed * 1.65) * 0.03;
        limbs.armR.rotation.x = THREE.MathUtils.lerp(
          limbs.armR.rotation.x,
          targetRodArmX,
          fishingPose === 'biting' ? 0.45 : 0.25,
        );
        limbs.armR.rotation.z = THREE.MathUtils.lerp(limbs.armR.rotation.z, 0.06, 0.22);
        limbs.headGroup.rotation.y = Math.sin(elapsed * 0.65) * 0.09;

        if (limbs.ponytailPivot) {
          limbs.ponytailPivot.rotation.x = 0.08 + Math.sin(elapsed * 1.5) * 0.03;
          limbs.ponytailPivot.rotation.z = 0;
        }
        if (limbs.skirtPivot) {
          limbs.skirtPivot.rotation.x = -0.38;
          limbs.skirtPivot.rotation.z = 0;
        }
        return;
      }

      fishingRodGroup.visible = false;

      if (penaltyPose !== 'none') {
        const hopY = penaltyPose === 'celebrate' ? Math.abs(Math.sin(elapsed * 9.5)) * 0.34 : 0;
        groundShadow.position.y = -hopY + 0.025;
        groundShadow.scale.setScalar(Math.max(0.55, 1 - hopY * 0.22));
        shadowMat.opacity = Math.max(0.14, 0.28 - hopY * 0.12);

        if (penaltyPose === 'windup') {
          limbs.bodyGroup.position.y = THREE.MathUtils.lerp(limbs.bodyGroup.position.y, 0.02, 0.35);
          limbs.bodyGroup.rotation.x = THREE.MathUtils.lerp(limbs.bodyGroup.rotation.x, 0.12, 0.35);
          limbs.legL.rotation.x = THREE.MathUtils.lerp(limbs.legL.rotation.x, -0.24, 0.4);
          limbs.legR.rotation.x = THREE.MathUtils.lerp(limbs.legR.rotation.x, 0.88, 0.45);
          limbs.armL.rotation.x = THREE.MathUtils.lerp(limbs.armL.rotation.x, -0.62, 0.38);
          limbs.armL.rotation.z = THREE.MathUtils.lerp(limbs.armL.rotation.z, -0.34, 0.35);
          limbs.armR.rotation.x = THREE.MathUtils.lerp(limbs.armR.rotation.x, 0.45, 0.38);
          limbs.armR.rotation.z = THREE.MathUtils.lerp(limbs.armR.rotation.z, 0.32, 0.35);
          limbs.headGroup.rotation.y = 0;
        } else if (penaltyPose === 'followthrough') {
          limbs.bodyGroup.position.y = THREE.MathUtils.lerp(limbs.bodyGroup.position.y, 0.03, 0.4);
          limbs.bodyGroup.rotation.x = THREE.MathUtils.lerp(limbs.bodyGroup.rotation.x, -0.08, 0.4);
          limbs.legL.rotation.x = THREE.MathUtils.lerp(limbs.legL.rotation.x, 0.24, 0.42);
          limbs.legR.rotation.x = THREE.MathUtils.lerp(limbs.legR.rotation.x, -1.08, 0.48);
          limbs.armL.rotation.x = THREE.MathUtils.lerp(limbs.armL.rotation.x, 0.52, 0.38);
          limbs.armL.rotation.z = THREE.MathUtils.lerp(limbs.armL.rotation.z, -0.38, 0.35);
          limbs.armR.rotation.x = THREE.MathUtils.lerp(limbs.armR.rotation.x, -0.58, 0.38);
          limbs.armR.rotation.z = THREE.MathUtils.lerp(limbs.armR.rotation.z, 0.14, 0.35);
          limbs.headGroup.rotation.y = 0;
        } else if (penaltyPose === 'celebrate') {
          const wave = Math.sin(elapsed * 14) * 0.15;
          limbs.bodyGroup.position.y = hopY;
          limbs.bodyGroup.rotation.x = THREE.MathUtils.lerp(limbs.bodyGroup.rotation.x, -0.05, 0.25);
          limbs.legL.rotation.x = -hopY * 1.1;
          limbs.legR.rotation.x = hopY * 0.85;
          limbs.armL.rotation.x = THREE.MathUtils.lerp(limbs.armL.rotation.x, -2.65, 0.35);
          limbs.armR.rotation.x = THREE.MathUtils.lerp(limbs.armR.rotation.x, -2.65, 0.35);
          limbs.armL.rotation.z = -0.38 + wave;
          limbs.armR.rotation.z = 0.38 - wave;
          limbs.headGroup.rotation.y = Math.sin(elapsed * 7) * 0.16;
        } else {
          // 'ready' athletic penalty stance
          const sway = Math.sin(elapsed * 3.1);
          limbs.bodyGroup.position.y = THREE.MathUtils.lerp(limbs.bodyGroup.position.y, sway * 0.018, 0.25);
          limbs.bodyGroup.rotation.x = THREE.MathUtils.lerp(limbs.bodyGroup.rotation.x, 0.07, 0.25);
          limbs.legL.rotation.x = THREE.MathUtils.lerp(limbs.legL.rotation.x, -0.16, 0.25);
          limbs.legR.rotation.x = THREE.MathUtils.lerp(limbs.legR.rotation.x, 0.22, 0.25);
          limbs.armL.rotation.x = THREE.MathUtils.lerp(limbs.armL.rotation.x, -0.22, 0.25);
          limbs.armL.rotation.z = THREE.MathUtils.lerp(limbs.armL.rotation.z, -0.22, 0.25);
          limbs.armR.rotation.x = THREE.MathUtils.lerp(limbs.armR.rotation.x, 0.18, 0.25);
          limbs.armR.rotation.z = THREE.MathUtils.lerp(limbs.armR.rotation.z, 0.22, 0.25);
          limbs.headGroup.rotation.y = THREE.MathUtils.lerp(limbs.headGroup.rotation.y, 0, 0.25);
        }

        if (limbs.ponytailPivot) {
          limbs.ponytailPivot.rotation.x = 0.12 + hopY * 0.6;
          limbs.ponytailPivot.rotation.z = 0;
        }
        if (limbs.skirtPivot) {
          limbs.skirtPivot.rotation.x = 0.04;
          limbs.skirtPivot.rotation.z = 0;
        }
        return;
      }

      // Keep grounded contact shadow projected cleanly onto campus pavement/grass below jumping character
      groundShadow.position.y = -jumpHeight + 0.025;
      const shadowScale = Math.max(0.48, 1 - jumpHeight * 0.19);
      groundShadow.scale.setScalar(shadowScale);
      shadowMat.opacity = Math.max(0.08, 0.28 - jumpHeight * 0.08);

      if (isAirborne) {
        // Iconic Roblox Mid-Air Jump Pose: both arms raised up & slightly out, legs tucked!
        const risingFactor = THREE.MathUtils.clamp(velY / 10.2, -1, 1);
        limbs.armL.rotation.x = THREE.MathUtils.lerp(limbs.armL.rotation.x, -2.45, 0.28);
        limbs.armR.rotation.x = THREE.MathUtils.lerp(limbs.armR.rotation.x, -2.45, 0.28);
        limbs.armL.rotation.z = THREE.MathUtils.lerp(limbs.armL.rotation.z, -0.26, 0.24);
        limbs.armR.rotation.z = THREE.MathUtils.lerp(limbs.armR.rotation.z, 0.26, 0.24);

        const tuckL = risingFactor > 0 ? -0.45 : -0.18;
        const tuckR = risingFactor > 0 ? 0.35 : 0.16;
        limbs.legL.rotation.x = THREE.MathUtils.lerp(limbs.legL.rotation.x, tuckL, 0.25);
        limbs.legR.rotation.x = THREE.MathUtils.lerp(limbs.legR.rotation.x, tuckR, 0.25);
        limbs.bodyGroup.position.y = THREE.MathUtils.lerp(limbs.bodyGroup.position.y, 0.04, 0.25);
        limbs.bodyGroup.rotation.x = THREE.MathUtils.lerp(
          limbs.bodyGroup.rotation.x,
          moveRatio * 0.14 - risingFactor * 0.06,
          0.2,
        );
        limbs.headGroup.rotation.y = THREE.MathUtils.lerp(limbs.headGroup.rotation.y, 0, 0.2);

        if (limbs.ponytailPivot) {
          limbs.ponytailPivot.rotation.x = THREE.MathUtils.lerp(
            limbs.ponytailPivot.rotation.x,
            0.55 - risingFactor * 0.25,
            0.22,
          );
          limbs.ponytailPivot.rotation.z = 0;
        }
        if (limbs.skirtPivot) {
          limbs.skirtPivot.rotation.x = 0.08;
          limbs.skirtPivot.rotation.z = 0;
        }
      } else if (speed > 0.15) {
        // Snappy Roblox R6/R15 run & walk cycle
        walkPhase = elapsed * (5.6 + moveRatio * 6.8);
        const legSwing = Math.sin(walkPhase) * (0.34 + moveRatio * 0.52);
        const armSwing = Math.sin(walkPhase) * (0.32 + moveRatio * 0.48);
        const bounce = Math.abs(Math.sin(walkPhase)) * (0.045 + moveRatio * 0.065);

        limbs.legL.rotation.x = legSwing;
        limbs.legR.rotation.x = -legSwing;
        limbs.armL.rotation.x = -armSwing;
        limbs.armR.rotation.x = armSwing;
        limbs.armL.rotation.z = THREE.MathUtils.lerp(limbs.armL.rotation.z, -0.05, 0.25);
        limbs.armR.rotation.z = THREE.MathUtils.lerp(limbs.armR.rotation.z, 0.05, 0.25);
        limbs.bodyGroup.position.y = bounce;
        limbs.bodyGroup.rotation.x = THREE.MathUtils.lerp(limbs.bodyGroup.rotation.x, moveRatio * 0.08, 0.25);
        limbs.headGroup.rotation.y = Math.sin(walkPhase * 0.5) * 0.04;

        if (limbs.ponytailPivot) {
          limbs.ponytailPivot.rotation.x = 0.14 + moveRatio * 0.24 + Math.sin(walkPhase * 2) * 0.11;
          limbs.ponytailPivot.rotation.z = Math.cos(walkPhase) * 0.12;
        }
        if (limbs.skirtPivot) {
          limbs.skirtPivot.rotation.z = Math.sin(walkPhase) * 0.035;
          limbs.skirtPivot.rotation.x = Math.abs(Math.sin(walkPhase)) * 0.045;
        }
      } else {
        // Calm idle breathing stance
        const idleBreath = Math.sin(elapsed * 2.2);
        limbs.legL.rotation.x = THREE.MathUtils.lerp(limbs.legL.rotation.x, 0, 0.22);
        limbs.legR.rotation.x = THREE.MathUtils.lerp(limbs.legR.rotation.x, 0, 0.22);
        limbs.armL.rotation.x = THREE.MathUtils.lerp(limbs.armL.rotation.x, idleBreath * 0.035, 0.2);
        limbs.armR.rotation.x = THREE.MathUtils.lerp(limbs.armR.rotation.x, -idleBreath * 0.035, 0.2);
        limbs.armL.rotation.z = THREE.MathUtils.lerp(limbs.armL.rotation.z, -0.04, 0.2);
        limbs.armR.rotation.z = THREE.MathUtils.lerp(limbs.armR.rotation.z, 0.04, 0.2);
        limbs.bodyGroup.position.y = idleBreath * 0.015;
        limbs.bodyGroup.rotation.x = THREE.MathUtils.lerp(limbs.bodyGroup.rotation.x, 0, 0.22);
        limbs.headGroup.rotation.y = Math.sin(elapsed * 0.85) * 0.06;

        if (limbs.ponytailPivot) {
          limbs.ponytailPivot.rotation.x = 0.06 + idleBreath * 0.03;
          limbs.ponytailPivot.rotation.z = 0;
        }
        if (limbs.skirtPivot) {
          limbs.skirtPivot.rotation.z = 0;
          limbs.skirtPivot.rotation.x = 0;
        }
      }
    },
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
