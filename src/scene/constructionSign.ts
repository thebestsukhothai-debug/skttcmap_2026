import * as THREE from 'three';

type TrackFn = <T extends { dispose: () => void }>(item: T) => T;

function createRawConcreteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Base weathered cast-concrete tone
  ctx.fillStyle = '#aeb3b8';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle vertical rain-wash streaks & formwork blotches
  for (let i = 0; i < 640; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const rx = Math.abs(x) * 512;
    const ry = Math.abs(y) * 256;
    const w = 6 + (i % 18);
    const h = 8 + ((i * 7) % 34);
    const shade = i % 3 === 0 ? 'rgba(92,98,104,0.16)' : i % 3 === 1 ? 'rgba(218,222,226,0.16)' : 'rgba(72,76,80,0.12)';
    ctx.fillStyle = shade;
    ctx.fillRect(rx, ry, w, h);
  }

  // Slight horizontal formwork panel seams
  ctx.fillStyle = 'rgba(70,74,78,0.14)';
  ctx.fillRect(0, 84, 512, 2);
  ctx.fillRect(0, 172, 512, 2);

  // Gentle darker ground-splash weathering near the bottom
  const grad = ctx.createLinearGradient(0, 175, 0, 256);
  grad.addColorStop(0, 'rgba(62,66,64,0)');
  grad.addColorStop(1, 'rgba(54,58,52,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 175, 512, 81);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createCorrugatedRoofTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7c3626';
  ctx.fillRect(0, 0, 256, 128);

  for (let x = 0; x < 256; x += 8) {
    ctx.fillStyle = 'rgba(255,210,185,0.10)';
    ctx.fillRect(x, 0, 2, 128);
    ctx.fillStyle = 'rgba(30,10,6,0.22)';
    ctx.fillRect(x + 4, 0, 3, 128);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.needsUpdate = true;
  return tex;
}

/** Build a bold chamfered cast-concrete block letter shape (height 1.0, centered on X=0, base at Y=0). */
function createConcreteLetterShape(ch: string): { shape: THREE.Shape; width: number } {
  const shape = new THREE.Shape();
  const hole = new THREE.Path();
  const t = 0.21; // stroke thickness
  const c = 0.14; // 45-degree chamfer matching plywood-formwork concrete letters

  if (ch === 'I') {
    const w = 0.3;
    const hw = w / 2;
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw, 1);
    shape.lineTo(-hw, 1);
    shape.closePath();
    return { shape, width: w };
  }

  if (ch === 'C') {
    const w = 0.66;
    const hw = w / 2;
    shape.moveTo(-hw + c, 0);
    shape.lineTo(hw - c * 0.5, 0);
    shape.lineTo(hw, c * 0.6);
    shape.lineTo(hw, 0.28);
    shape.lineTo(hw - t, 0.28);
    shape.lineTo(hw - t, t + 0.04);
    shape.lineTo(-hw + t + 0.02, t + 0.04);
    shape.lineTo(-hw + t, t + 0.08);
    shape.lineTo(-hw + t, 1 - t - 0.08);
    shape.lineTo(-hw + t + 0.02, 1 - t - 0.04);
    shape.lineTo(hw - t, 1 - t - 0.04);
    shape.lineTo(hw - t, 0.72);
    shape.lineTo(hw, 0.72);
    shape.lineTo(hw, 1 - c * 0.6);
    shape.lineTo(hw - c * 0.5, 1);
    shape.lineTo(-hw + c, 1);
    shape.lineTo(-hw, 1 - c);
    shape.lineTo(-hw, c);
    shape.closePath();
    return { shape, width: w };
  }

  if (ch === 'O') {
    const w = 0.68;
    const hw = w / 2;
    shape.moveTo(-hw + c, 0);
    shape.lineTo(hw - c, 0);
    shape.lineTo(hw, c);
    shape.lineTo(hw, 1 - c);
    shape.lineTo(hw - c, 1);
    shape.lineTo(-hw + c, 1);
    shape.lineTo(-hw, 1 - c);
    shape.lineTo(-hw, c);
    shape.closePath();

    const ih = 0.06;
    hole.moveTo(-hw + t + ih, t);
    hole.lineTo(hw - t - ih, t);
    hole.lineTo(hw - t, t + ih);
    hole.lineTo(hw - t, 1 - t - ih);
    hole.lineTo(hw - t - ih, 1 - t);
    hole.lineTo(-hw + t + ih, 1 - t);
    hole.lineTo(-hw + t, 1 - t - ih);
    hole.lineTo(-hw + t, t + ih);
    hole.closePath();
    shape.holes.push(hole);
    return { shape, width: w };
  }

  if (ch === 'N') {
    const w = 0.7;
    const hw = w / 2;
    const bar = 0.19;
    shape.moveTo(-hw, 0);
    shape.lineTo(-hw + bar, 0);
    shape.lineTo(-hw + bar, 0.64);
    shape.lineTo(hw - bar, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw, 1);
    shape.lineTo(hw - bar, 1);
    shape.lineTo(hw - bar, 0.36);
    shape.lineTo(-hw + bar, 1);
    shape.lineTo(-hw, 1);
    shape.closePath();
    return { shape, width: w };
  }

  if (ch === 'S') {
    const w = 0.66;
    const hw = w / 2;
    const midBot = 0.4;
    const midTop = 0.6;
    shape.moveTo(-hw + c * 0.6, 0);
    shape.lineTo(hw - c * 0.8, 0);
    shape.lineTo(hw, c * 0.8);
    shape.lineTo(hw, midTop - 0.06);
    shape.lineTo(hw - c * 0.7, midTop);
    shape.lineTo(-hw + t, midTop);
    shape.lineTo(-hw + t, 1 - t);
    shape.lineTo(hw, 1 - t);
    shape.lineTo(hw, 1 - c * 0.5);
    shape.lineTo(hw - c * 0.5, 1);
    shape.lineTo(-hw + c * 0.8, 1);
    shape.lineTo(-hw, 1 - c * 0.8);
    shape.lineTo(-hw, midBot + 0.06);
    shape.lineTo(-hw + c * 0.7, midBot);
    shape.lineTo(hw - t, midBot);
    shape.lineTo(hw - t, t);
    shape.lineTo(-hw, t);
    shape.lineTo(-hw, c * 0.5);
    shape.closePath();
    return { shape, width: w };
  }

  if (ch === 'T') {
    const w = 0.66;
    const hw = w / 2;
    const stemHalf = 0.115;
    shape.moveTo(-stemHalf, 0);
    shape.lineTo(stemHalf, 0);
    shape.lineTo(stemHalf, 1 - t);
    shape.lineTo(hw, 1 - t);
    shape.lineTo(hw, 1);
    shape.lineTo(-hw, 1);
    shape.lineTo(-hw, 1 - t);
    shape.lineTo(-stemHalf, 1 - t);
    shape.closePath();
    return { shape, width: w };
  }

  if (ch === 'R') {
    const w = 0.68;
    const hw = w / 2;
    const mid = 0.43;
    const bar = 0.195;
    shape.moveTo(-hw, 0);
    shape.lineTo(-hw + bar, 0);
    shape.lineTo(-hw + bar, mid);
    shape.lineTo(-hw + bar + 0.03, mid);
    shape.lineTo(hw - bar, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw - 0.18, mid + 0.02);
    shape.lineTo(hw, mid + 0.14);
    shape.lineTo(hw, 1 - c);
    shape.lineTo(hw - c, 1);
    shape.lineTo(-hw, 1);
    shape.closePath();

    hole.moveTo(-hw + bar, mid + 0.16);
    hole.lineTo(hw - bar - 0.02, mid + 0.16);
    hole.lineTo(hw - bar + 0.02, 0.72);
    hole.lineTo(hw - bar - 0.02, 1 - 0.17);
    hole.lineTo(-hw + bar, 1 - 0.17);
    hole.closePath();
    shape.holes.push(hole);
    return { shape, width: w };
  }

  // 'U'
  const w = 0.68;
  const hw = w / 2;
  const bar = 0.195;
  shape.moveTo(-hw + c, 0);
  shape.lineTo(hw - c, 0);
  shape.lineTo(hw, c);
  shape.lineTo(hw, 1);
  shape.lineTo(hw - bar, 1);
  shape.lineTo(hw - bar, t + 0.04);
  shape.lineTo(hw - bar - 0.04, t);
  shape.lineTo(-hw + bar + 0.04, t);
  shape.lineTo(-hw + bar, t + 0.04);
  shape.lineTo(-hw + bar, 1);
  shape.lineTo(-hw, 1);
  shape.lineTo(-hw, c);
  shape.closePath();
  return { shape, width: w };
}

/**
 * Adds the authentic cast-concrete "CONSTRUCTION" monument sign, reddish-brown mono-pitch
 * activity pavilions (ศาลากิจกรรมแผนกวิชาช่างก่อสร้าง), Ashoka trees, garden shrubs,
 * decorative driftwood, and corner utility pole in Building C's local coordinates.
 *
 * Building C origin = world [-38, 0, -58], size = [22, 6.8, 13]
 *   East wall of C = local x +11.0 (world -27.0)
 *   West Lagoon road west edge = local x +15.25 (world -22.75)
 *   South cross road north edge = local z +10.2 (world -47.8)
 */
export function buildConstructionZoneFeatures(
  group: THREE.Group,
  track: TrackFn,
  darkMetalMat: THREE.Material,
  mainWindowMat: THREE.Material,
  d: number,
) {
  const concreteTex = track(createRawConcreteTexture());
  const roofTex = track(createCorrugatedRoofTexture());

  const letterConcreteMat = track(
    new THREE.MeshStandardMaterial({
      map: concreteTex,
      color: 0xd0d4d8,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );
  const plinthConcreteMat = track(
    new THREE.MeshStandardMaterial({
      map: concreteTex,
      color: 0xb8bdc2,
      roughness: 0.9,
      metalness: 0.03,
    }),
  );
  const whiteCurbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.86,
      metalness: 0.03,
    }),
  );
  const roofRedBrownMat = track(
    new THREE.MeshStandardMaterial({
      map: roofTex,
      color: 0xffffff,
      roughness: 0.56,
      metalness: 0.25,
    }),
  );
  const roofFasciaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b1d17,
      roughness: 0.58,
      metalness: 0.28,
    }),
  );
  const woodSeatMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9a5b25,
      roughness: 0.66,
      metalness: 0.04,
    }),
  );
  const columnMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.84,
      metalness: 0.05,
    }),
  );
  const deckMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.86,
      metalness: 0.03,
    }),
  );

  // =========================================================================
  // 1. Cast-Concrete "CONSTRUCTION" Monument Sign along West Lagoon Road edge
  //    Facing East (+X) toward Central Lagoon, reading LEFT -> RIGHT from Lagoon
  //    (South/+Z = 'C' on viewer's LEFT, North/-Z = 'N' on viewer's RIGHT)
  // =========================================================================
  const signGroup = new THREE.Group();
  signGroup.position.set(14.42, 0, 5.1); // World [-23.58, 0, -52.9]
  signGroup.rotation.y = Math.PI / 2;

  // Lower stepped white concrete apron flush with road curb
  const curbApron = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.6, 0.26, 0.96)),
    whiteCurbMat,
  );
  curbApron.position.set(0, 0.13, 0.04);
  curbApron.receiveShadow = true;
  curbApron.castShadow = true;
  signGroup.add(curbApron);

  // Raw cast-concrete plinth supporting all 12 letters
  const plinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(9.2, 0.36, 0.44)),
    plinthConcreteMat,
  );
  plinth.position.set(0, 0.26 + 0.18, 0);
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  signGroup.add(plinth);

  // Build 12 chamfered cast-concrete block letters: C O N S T R U C T I O N
  const word = 'CONSTRUCTION';
  const letterGap = 0.095;
  const letterScaleH = 0.98;
  const letterDepth = 0.24;

  const builtShapes = word.split('').map((ch) => createConcreteLetterShape(ch));
  const rawTotalWidth =
    builtShapes.reduce((sum, item) => sum + item.width, 0) +
    letterGap * (builtShapes.length - 1);
  const scaleX = Math.min(1.06, 8.85 / rawTotalWidth);

  let cursorX = -(rawTotalWidth * scaleX) / 2;
  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: letterDepth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 2,
    curveSegments: 4,
  };

  builtShapes.forEach((item) => {
    const geo = track(new THREE.ExtrudeGeometry(item.shape, extrudeSettings));
    geo.scale(scaleX, letterScaleH, 1);
    geo.translate(0, 0, -letterDepth / 2);

    const mesh = new THREE.Mesh(geo, letterConcreteMat);
    mesh.position.set(cursorX + (item.width * scaleX) / 2, 0.62, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    signGroup.add(mesh);

    cursorX += (item.width + letterGap) * scaleX;
  });

  group.add(signGroup);

  // =========================================================================
  // 2. Slanted Reddish-Brown Activity Pavilion directly behind CONSTRUCTION
  //    (ศาลากิจกรรมแผนกวิชาช่างก่อสร้าง) — mono-pitch roof sloping South -> North
  //    (higher on viewer's LEFT/+Z, lower on viewer's RIGHT/-Z, matching photo!)
  // =========================================================================
  const buildSlantedPavilion = (
    px: number,
    pz: number,
    widthX: number,
    lengthZ: number,
    highY: number,
    slopeRad: number,
    pillarRowsX: number[],
    pillarRowsZ: number[],
    withFurniture = true,
  ) => {
    const pav = new THREE.Group();
    pav.position.set(px, 0, pz);

    const deck = new THREE.Mesh(
      track(new THREE.BoxGeometry(widthX, 0.2, lengthZ)),
      deckMat,
    );
    deck.position.y = 0.1;
    deck.receiveShadow = true;
    deck.castShadow = true;
    pav.add(deck);

    // Concrete support columns trimmed accurately to meet slanted roof plane
    const avgRoofY = highY - Math.tan(slopeRad) * (lengthZ / 2);
    for (const cx of pillarRowsX) {
      for (const cz of pillarRowsZ) {
        const roofAtZ = avgRoofY + Math.tan(slopeRad) * cz;
        const colH = Math.max(1.2, roofAtZ - 0.2);
        const col = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.24, colH, 0.24)),
          columnMat,
        );
        col.position.set(cx, 0.2 + colH / 2, cz);
        col.castShadow = true;
        col.receiveShadow = true;
        pav.add(col);
      }
    }

    // Slanted reddish-brown corrugated metal roof + dark steel fascia & rafters
    const roofLen = (lengthZ + 0.95) / Math.cos(slopeRad);
    const roofGroup = new THREE.Group();
    roofGroup.position.set(0, avgRoofY + 0.08, 0);
    roofGroup.rotation.x = -slopeRad; // Positive Z (South/LEFT) higher, Negative Z (North/RIGHT) lower

    const roofSheet = new THREE.Mesh(
      track(new THREE.BoxGeometry(widthX + 0.9, 0.09, roofLen)),
      roofRedBrownMat,
    );
    roofSheet.castShadow = true;
    roofSheet.receiveShadow = true;

    const fascia = new THREE.Mesh(
      track(new THREE.BoxGeometry(widthX + 0.94, 0.13, 0.08)),
      roofFasciaMat,
    );
    fascia.position.set(0, -0.02, roofLen / 2);
    const fasciaBack = fascia.clone();
    fasciaBack.position.z = -roofLen / 2;

    // Under-roof steel rafters
    for (const rx of [-widthX * 0.36, 0, widthX * 0.36]) {
      const rafter = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.08, 0.1, roofLen - 0.12)),
        darkMetalMat,
      );
      rafter.position.set(rx, -0.08, 0);
      roofGroup.add(rafter);
    }

    // Linear ceiling light strip beneath roof for warm night glow
    const strip = new THREE.Mesh(
      track(new THREE.BoxGeometry(Math.min(2.2, widthX * 0.55), 0.04, 0.18)),
      mainWindowMat,
    );
    strip.position.set(0, -0.1, 0);

    roofGroup.add(roofSheet, fascia, fasciaBack, strip);
    pav.add(roofGroup);

    if (withFurniture) {
      const benchLen = Math.min(2.6, lengthZ * 0.52);
      const benchW = Math.min(0.46, widthX * 0.24);
      const benchL = new THREE.Mesh(
        track(new THREE.BoxGeometry(benchW, 0.1, benchLen)),
        woodSeatMat,
      );
      benchL.position.set(-widthX * 0.28, 0.62, 0);
      benchL.castShadow = true;
      const benchR = benchL.clone();
      benchR.position.x = widthX * 0.28;

      const table = new THREE.Mesh(
        track(new THREE.BoxGeometry(Math.min(0.75, widthX * 0.36), 0.08, benchLen * 0.92)),
        woodSeatMat,
      );
      table.position.set(0, 0.88, 0);
      table.castShadow = true;

      const leg = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.14, 0.64, benchLen * 0.68)),
        darkMetalMat,
      );
      leg.position.set(0, 0.52, 0);

      pav.add(benchL, benchR, table, leg);
    }

    group.add(pav);
  };

  // Hero slanted activity pavilion right behind CONSTRUCTION letters (clear of C's plinth at local x=11.6)
  buildSlantedPavilion(
    12.75,
    5.65,
    2.1,
    5.5,
    3.15,
    0.16,
    [-0.78, 0.78],
    [-2.05, 0.1, 2.1],
    true,
  );

  // Secondary lower stepped roof tucked behind the left corner (matching stacked roof silhouette in photo)
  buildSlantedPavilion(
    12.85,
    8.65,
    1.95,
    2.2,
    2.48,
    0.09,
    [-0.72, 0.72],
    [-0.72, 0.72],
    false,
  );

  // Update the 2 main seating pavilions along Building C's south side to match the real reddish-brown mono-pitch style
  [-5.6, 5.6].forEach((bx) => {
    const pav = new THREE.Group();
    pav.position.set(bx, 0, d / 2 + 2.5);

    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(4.8, 0.22, 2.8)), deckMat);
    deck.position.y = 0.11;
    deck.receiveShadow = true;
    deck.castShadow = true;

    const postGeo = track(new THREE.BoxGeometry(0.22, 2.5, 0.22));
    for (const px of [-2.02, 2.02]) {
      for (const pz of [-1.02, 1.02]) {
        const postH = pz > 0 ? 2.76 : 2.38;
        const post = new THREE.Mesh(postGeo, columnMat);
        post.scale.y = postH / 2.5;
        post.position.set(px, 0.22 + postH / 2, pz);
        post.castShadow = true;
        pav.add(post);
      }
    }

    const roofHolder = new THREE.Group();
    roofHolder.position.set(0, 2.84, 0);
    roofHolder.rotation.x = -0.13;

    const roofSlab = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.35, 0.1, 3.45)),
      roofRedBrownMat,
    );
    roofSlab.castShadow = true;
    roofSlab.receiveShadow = true;

    const fascia = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.4, 0.14, 0.08)),
      roofFasciaMat,
    );
    fascia.position.set(0, -0.02, 1.72);
    const fasciaBack = fascia.clone();
    fasciaBack.position.z = -1.72;

    const ceilingStrip = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.8, 0.05, 0.2)),
      mainWindowMat,
    );
    ceilingStrip.position.y = -0.09;

    roofHolder.add(roofSlab, fascia, fasciaBack, ceilingStrip);

    const benchN = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.12, 0.56)), woodSeatMat);
    benchN.position.set(0, 0.64, -0.78);
    benchN.castShadow = true;
    const benchS = benchN.clone();
    benchS.position.z = 0.78;

    const tableTop = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.09, 0.72)), woodSeatMat);
    tableTop.position.set(0, 0.92, 0);
    tableTop.castShadow = true;

    const tableLeg = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.68, 0.12)), darkMetalMat);
    tableLeg.position.set(0, 0.56, 0);

    pav.add(deck, roofHolder, benchN, benchS, tableTop, tableLeg);
    group.add(pav);
  });

  // =========================================================================
  // 3. Landscape Details matching photo: Low shrubs, driftwood stump, Ashoka trees, & utility pole
  // =========================================================================
  const shrubMatA = track(
    new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.85, flatShading: true }),
  );
  const shrubMatB = track(
    new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.82, flatShading: true }),
  );
  const barkMat = track(
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92, flatShading: true }),
  );
  const driftwoodMat = track(
    new THREE.MeshStandardMaterial({ color: 0x8b7e72, roughness: 0.9, flatShading: true }),
  );

  // Planter strip shrubs behind and flanking the CONSTRUCTION letters
  const shrubCoords: Array<[number, number, number, number]> = [
    [13.65, 9.75, 0.72, 0.52], // left (South) end beside 'C'
    [13.6, 8.65, 0.62, 0.48],
    [13.55, 2.35, 0.62, 0.46],
    [13.6, 1.35, 0.58, 0.52],
    [13.65, 0.15, 0.74, 0.56], // right (North) end beside 'N'
    [13.35, 3.85, 0.54, 0.42],
  ];
  const shrubGeo = track(new THREE.DodecahedronGeometry(1, 0));
  shrubCoords.forEach(([sx, sz, r, h], idx) => {
    const s = new THREE.Mesh(shrubGeo, idx % 2 === 0 ? shrubMatA : shrubMatB);
    s.position.set(sx, h * 0.72, sz);
    s.scale.set(r, h, r * 1.15);
    s.rotation.y = idx * 0.9;
    s.castShadow = true;
    s.receiveShadow = true;
    group.add(s);
  });

  // Decorative weathered driftwood sculpture behind letters 'C T' (matches photo!)
  const driftGroup = new THREE.Group();
  driftGroup.position.set(13.68, 0.55, 3.25);
  const branchSpecs: Array<[number, number, number, number, number, number, number]> = [
    [0, 0.36, 0, 0.1, 0.85, 0.35, 0.18],
    [-0.08, 0.46, 0.22, 0.065, 0.78, -0.58, -0.25],
    [0.04, 0.42, -0.18, 0.06, 0.68, 0.72, 0.2],
    [0.06, 0.32, 0.34, 0.048, 0.62, -0.95, 0.1],
    [-0.04, 0.28, -0.32, 0.045, 0.52, 0.98, -0.12],
  ];
  branchSpecs.forEach(([bx, by, bz, rad, len, rx, rz]) => {
    const b = new THREE.Mesh(track(new THREE.ConeGeometry(rad, len, 6)), driftwoodMat);
    b.position.set(bx, by, bz);
    b.rotation.set(rx, 0, rz);
    b.castShadow = true;
    driftGroup.add(b);
  });
  group.add(driftGroup);

  // Square concrete utility pole on far-left corner just left of 'C' (matches photo!)
  const pole = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 9.2, 0.24)),
    plinthConcreteMat,
  );
  pole.position.set(14.35, 4.6, 10.05);
  pole.castShadow = true;
  const crossArm = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.75, 0.14, 0.12)),
    darkMetalMat,
  );
  crossArm.position.set(14.35, 8.65, 10.05);
  group.add(pole, crossArm);
}
