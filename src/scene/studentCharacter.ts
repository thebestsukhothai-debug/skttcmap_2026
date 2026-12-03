import * as THREE from 'three';

export type StudentGender = 'male' | 'female';

export interface StudentCharacterRig {
  root: THREE.Group;
  setGender: (gender: StudentGender) => void;
  animate: (elapsed: number, speed: number, maxSpeed: number) => void;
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

export function buildStudentCharacter(initialGender: StudentGender): StudentCharacterRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();

  // Shared materials with calibrated roughness/metalness contrast
  const skinMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfcd5b5, roughness: 0.68, metalness: 0.02 }),
  );
  const hairMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82, metalness: 0.05 }),
  );
  const shopNavyMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.62, metalness: 0.04 }),
  );
  const shopAccentMat = track(
    new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.65, metalness: 0.05 }),
  );
  const innerWhiteMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7, metalness: 0.02 }),
  );
  const maroonBadgeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.45, metalness: 0.12 }),
  );
  const goldTrimMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.28, metalness: 0.72 }),
  );
  const silverMetalMat = track(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.78 }),
  );
  const pantsMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78, metalness: 0.03 }),
  );
  const skirtMat = track(
    new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.74, metalness: 0.03 }),
  );
  const beltMat = track(
    new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.4, metalness: 0.15 }),
  );
  const shoeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.38, metalness: 0.12 }),
  );
  const eyeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.18, metalness: 0.1 }),
  );
  const cheekMat = track(
    new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.75, metalness: 0 }),
  );
  const mouthMat = track(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6, metalness: 0 }),
  );

  // Soft grounded contact shadow circle beneath student
  const shadowGeo = track(new THREE.CircleGeometry(0.42, 20));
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

  // Shared helper geometries
  const headSphereGeo = track(new THREE.SphereGeometry(0.26, 16, 14));
  const eyeGeo = track(new THREE.SphereGeometry(0.032, 8, 8));
  const glintGeo = track(new THREE.SphereGeometry(0.012, 6, 6));
  const cheekGeo = track(new THREE.SphereGeometry(0.036, 8, 6));
  const browGeo = track(new THREE.BoxGeometry(0.065, 0.016, 0.016));
  const noseGeo = track(new THREE.SphereGeometry(0.022, 6, 6));
  const mouthGeo = track(new THREE.BoxGeometry(0.065, 0.016, 0.014));
  const neckGeo = track(new THREE.CylinderGeometry(0.075, 0.088, 0.12, 10));

  const buildCartoonFace = (headGroup: THREE.Group, isFemale: boolean) => {
    const headMesh = new THREE.Mesh(headSphereGeo, skinMat);
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Expressive eyes facing forward (-Z in character local space? No: character faces +Z in local space!)
    // Forward direction in Three.js for atan2(vx, vz) is +Z
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(side * 0.092, 0.02, 0.225);
      eye.scale.set(0.95, 1.15, 0.65);

      const glint = new THREE.Mesh(glintGeo, innerWhiteMat);
      glint.position.set(side * 0.092 + 0.012, 0.036, 0.242);

      const brow = new THREE.Mesh(browGeo, hairMat);
      brow.position.set(side * 0.092, 0.088, 0.222);
      brow.rotation.z = side * (isFemale ? -0.06 : -0.03);

      const cheek = new THREE.Mesh(cheekGeo, cheekMat);
      cheek.position.set(side * 0.145, -0.04, 0.195);
      cheek.scale.set(1.1, 0.65, 0.5);

      headGroup.add(eye, glint, brow, cheek);

      if (isFemale) {
        const lash = new THREE.Mesh(track(new THREE.BoxGeometry(0.03, 0.012, 0.012)), hairMat);
        lash.position.set(side * 0.12, 0.05, 0.225);
        lash.rotation.z = side * 0.35;
        headGroup.add(lash);
      }
    }

    const nose = new THREE.Mesh(noseGeo, skinMat);
    nose.position.set(0, -0.018, 0.252);
    const mouth = new THREE.Mesh(mouthGeo, mouthMat);
    mouth.position.set(0, -0.085, 0.232);
    mouth.scale.set(isFemale ? 0.9 : 1.0, 1, 1);

    // Ears
    const earGeo = track(new THREE.SphereGeometry(0.048, 8, 8));
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.position.set(side * 0.255, -0.01, 0);
      ear.scale.set(0.55, 0.9, 0.75);
      headGroup.add(ear);
    }

    headGroup.add(nose, mouth);
  };

  const buildTechnicalShirtTorso = (
    bodyGroup: THREE.Group,
    torsoW: number,
    torsoH: number,
    torsoD: number,
    isFemale: boolean,
  ) => {
    // Neat technical workshop shirt body
    const torso = new THREE.Mesh(track(new THREE.BoxGeometry(torsoW, torsoH, torsoD)), shopNavyMat);
    torso.position.y = 1.06;
    torso.castShadow = true;
    torso.receiveShadow = true;
    bodyGroup.add(torso);

    // White inner undershirt V-collar & placket detail (tidy student look)
    const innerShirt = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.14, 0.24, 0.04)),
      innerWhiteMat,
    );
    innerShirt.position.set(0, 1.24, torsoD / 2 + 0.005);
    bodyGroup.add(innerShirt);

    // Folded workshop collar lapels
    const collarMat = isFemale ? maroonBadgeMat : shopAccentMat;
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.11, 0.05)), collarMat);
      lapel.position.set(side * 0.095, 1.28, torsoD / 2 + 0.012);
      lapel.rotation.z = side * -0.25;
      bodyGroup.add(lapel);
    }
    const backCollar = new THREE.Mesh(
      track(new THREE.BoxGeometry(torsoW * 0.62, 0.06, torsoD * 0.72)),
      collarMat,
    );
    backCollar.position.set(0, 1.33, -0.01);
    bodyGroup.add(backCollar);

    // Two tidy chest pockets + Sukhothai Tech crest patch on left chest (+X side in viewer)
    for (const side of [-1, 1]) {
      const pocket = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.12, 0.12, 0.025)),
        shopAccentMat,
      );
      pocket.position.set(side * 0.12, 1.1, torsoD / 2 + 0.01);
      bodyGroup.add(pocket);

      const flap = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.125, 0.032, 0.03)),
        isFemale ? maroonBadgeMat : shopNavyMat,
      );
      flap.position.set(side * 0.12, 1.155, torsoD / 2 + 0.015);
      bodyGroup.add(flap);
    }

    // Left chest maroon & gold college arm/emblem badge
    const badge = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.075, 0.02)), maroonBadgeMat);
    badge.position.set(0.12, 1.21, torsoD / 2 + 0.015);
    const badgeGold = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.042, 0.024)), goldTrimMat);
    badgeGold.position.set(0.12, 1.21, torsoD / 2 + 0.018);

    // Right chest brushed metal student nameplate
    const namePlate = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.11, 0.032, 0.02)),
      silverMetalMat,
    );
    namePlate.position.set(-0.12, 1.2, torsoD / 2 + 0.015);

    // Tidy belt & silver buckle
    const belt = new THREE.Mesh(
      track(new THREE.BoxGeometry(torsoW + 0.02, 0.065, torsoD + 0.02)),
      beltMat,
    );
    belt.position.y = 0.81;
    const buckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.065, 0.03)), silverMetalMat);
    buckle.position.set(0, 0.81, torsoD / 2 + 0.015);

    bodyGroup.add(badge, badgeGold, namePlate, belt, buckle);
  };

  const buildShortSleeveArm = (side: -1 | 1, shoulderY: number, shoulderX: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * shoulderX, shoulderY, 0);

    // Short shop-shirt sleeve
    const sleeve = new THREE.Mesh(track(new THREE.BoxGeometry(0.145, 0.22, 0.145)), shopNavyMat);
    sleeve.position.y = -0.09;
    sleeve.castShadow = true;

    // White inner cuff trim
    const cuff = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.025, 0.15)), innerWhiteMat);
    cuff.position.y = -0.195;

    // Forearm & hand
    const forearm = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.26, 0.11)), skinMat);
    forearm.position.y = -0.32;
    forearm.castShadow = true;

    const hand = new THREE.Mesh(track(new THREE.SphereGeometry(0.062, 8, 8)), skinMat);
    hand.position.y = -0.47;

    pivot.add(sleeve, cuff, forearm, hand);
    return pivot;
  };

  const buildMaleStudent = (): { group: THREE.Group; limbs: CharacterLimbs } => {
    const group = new THREE.Group();
    const bodyGroup = new THREE.Group();
    group.add(bodyGroup);

    const torsoW = 0.48;
    const torsoD = 0.27;
    buildTechnicalShirtTorso(bodyGroup, torsoW, 0.54, torsoD, false);

    // Neck
    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.y = 1.37;
    bodyGroup.add(neck);

    // Head + neat student cropped hair
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.62, 0);
    buildCartoonFace(headGroup, false);

    const hairCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.275, 14, 12)), hairMat);
    hairCap.position.set(0, 0.04, -0.02);
    hairCap.scale.set(1.02, 0.92, 1.04);
    hairCap.castShadow = true;

    // Neat side-part front bangs
    const frontHair = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.11, 0.16)), hairMat);
    frontHair.position.set(0.02, 0.18, 0.14);
    frontHair.rotation.z = -0.08;
    const backHair = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.24, 0.18)), hairMat);
    backHair.position.set(0, 0.04, -0.16);

    headGroup.add(hairCap, frontHair, backHair);
    bodyGroup.add(headGroup);

    // Arms
    const armL = buildShortSleeveArm(-1, 1.28, 0.31);
    const armR = buildShortSleeveArm(1, 1.28, 0.31);
    bodyGroup.add(armL, armR);

    // Pelvis / upper trousers hip block
    const hip = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.16, 0.26)), pantsMat);
    hip.position.y = 0.72;
    bodyGroup.add(hip);

    // Legs (pressed dark slacks + neat student shoes)
    const legGeo = track(new THREE.BoxGeometry(0.18, 0.64, 0.19));
    const shoeGeo = track(new THREE.BoxGeometry(0.19, 0.11, 0.28));
    const soleGeo = track(new THREE.BoxGeometry(0.195, 0.03, 0.29));

    const makeMaleLeg = (side: -1 | 1) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.12, 0.68, 0);

      const trouser = new THREE.Mesh(legGeo, pantsMat);
      trouser.position.y = -0.31;
      trouser.castShadow = true;

      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.position.set(0, -0.615, 0.04);
      shoe.castShadow = true;

      const sole = new THREE.Mesh(soleGeo, innerWhiteMat);
      sole.position.set(0, -0.665, 0.04);

      legPivot.add(trouser, shoe, sole);
      return legPivot;
    };

    const legL = makeMaleLeg(-1);
    const legR = makeMaleLeg(1);
    bodyGroup.add(legL, legR);

    return { group, limbs: { bodyGroup, headGroup, armL, armR, legL, legR } };
  };

  const buildFemaleStudent = (): { group: THREE.Group; limbs: CharacterLimbs } => {
    const group = new THREE.Group();
    const bodyGroup = new THREE.Group();
    group.add(bodyGroup);

    const torsoW = 0.43;
    const torsoD = 0.25;
    buildTechnicalShirtTorso(bodyGroup, torsoW, 0.52, torsoD, true);

    // Neck
    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.y = 1.36;
    bodyGroup.add(neck);

    // Head + tidy bangs + maroon ribbon ponytail
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.6, 0);
    buildCartoonFace(headGroup, true);

    const hairCap = new THREE.Mesh(track(new THREE.SphereGeometry(0.275, 14, 12)), hairMat);
    hairCap.position.set(0, 0.035, -0.025);
    hairCap.scale.set(1.03, 0.94, 1.05);
    hairCap.castShadow = true;

    // Soft curved bangs
    const bangL = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.11, 0.14)), hairMat);
    bangL.position.set(-0.09, 0.165, 0.16);
    bangL.rotation.z = 0.16;
    const bangR = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.11, 0.14)), hairMat);
    bangR.position.set(0.09, 0.165, 0.16);
    bangR.rotation.z = -0.16;

    // Articulated Ponytail with neat maroon & gold ribbon
    const ponytailPivot = new THREE.Group();
    ponytailPivot.position.set(0, -0.02, -0.25);

    const ribbon = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.06, 0.06)), maroonBadgeMat);
    const ribbonKnot = new THREE.Mesh(track(new THREE.SphereGeometry(0.038, 8, 8)), goldTrimMat);
    ribbonKnot.position.z = -0.02;

    const tailUpper = new THREE.Mesh(track(new THREE.ConeGeometry(0.11, 0.36, 8)), hairMat);
    tailUpper.position.set(0, -0.17, -0.06);
    tailUpper.rotation.x = 0.25;
    tailUpper.castShadow = true;

    const tailTip = new THREE.Mesh(track(new THREE.SphereGeometry(0.085, 8, 8)), hairMat);
    tailTip.position.set(0, -0.31, -0.09);
    tailTip.scale.set(0.9, 1.2, 0.9);

    ponytailPivot.add(ribbon, ribbonKnot, tailUpper, tailTip);
    headGroup.add(hairCap, bangL, bangR, ponytailPivot);
    bodyGroup.add(headGroup);

    // Arms
    const armL = buildShortSleeveArm(-1, 1.26, 0.285);
    const armR = buildShortSleeveArm(1, 1.26, 0.285);
    bodyGroup.add(armL, armR);

    // Neat knee-length pleated A-line dark navy skirt
    const skirtPivot = new THREE.Group();
    skirtPivot.position.set(0, 0.78, 0);

    const skirtMain = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.23, 0.33, 0.44, 14)),
      skirtMat,
    );
    skirtMain.position.y = -0.21;
    skirtMain.scale.set(1.08, 1, 0.82);
    skirtMain.castShadow = true;
    skirtPivot.add(skirtMain);

    // Subtle pleat lines on front & back of skirt
    const pleatGeo = track(new THREE.BoxGeometry(0.025, 0.42, 0.02));
    for (const px of [-0.14, -0.05, 0.05, 0.14]) {
      const pFront = new THREE.Mesh(pleatGeo, pantsMat);
      pFront.position.set(px, -0.21, 0.235);
      pFront.rotation.x = -0.18;
      skirtPivot.add(pFront);
    }

    bodyGroup.add(skirtPivot);

    // Legs (with white student socks & neat black shoes)
    const thighGeo = track(new THREE.BoxGeometry(0.135, 0.42, 0.14));
    const sockGeo = track(new THREE.BoxGeometry(0.142, 0.19, 0.148));
    const shoeGeo = track(new THREE.BoxGeometry(0.16, 0.1, 0.25));
    const strapGeo = track(new THREE.BoxGeometry(0.166, 0.025, 0.04));

    const makeFemaleLeg = (side: -1 | 1) => {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.105, 0.66, 0);

      const legSkin = new THREE.Mesh(thighGeo, skinMat);
      legSkin.position.y = -0.21;
      legSkin.castShadow = true;

      const sock = new THREE.Mesh(sockGeo, innerWhiteMat);
      sock.position.y = -0.49;

      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.position.set(0, -0.6, 0.035);
      shoe.castShadow = true;

      const strap = new THREE.Mesh(strapGeo, shoeMat);
      strap.position.set(0, -0.545, 0.03);

      legPivot.add(legSkin, sock, shoe, strap);
      return legPivot;
    };

    const legL = makeFemaleLeg(-1);
    const legR = makeFemaleLeg(1);
    bodyGroup.add(legL, legR);

    return {
      group,
      limbs: { bodyGroup, headGroup, armL, armR, legL, legR, ponytailPivot, skirtPivot },
    };
  };

  const male = buildMaleStudent();
  const female = buildFemaleStudent();
  root.add(male.group, female.group);

  let currentGender: StudentGender = initialGender;
  const applyGenderVisibility = (gender: StudentGender) => {
    currentGender = gender;
    male.group.visible = gender === 'male';
    female.group.visible = gender === 'female';
  };
  applyGenderVisibility(initialGender);

  let walkPhase = 0;

  return {
    root,
    setGender: (gender: StudentGender) => {
      applyGenderVisibility(gender);
    },
    animate: (elapsed: number, speed: number, maxSpeed: number) => {
      const limbs = currentGender === 'male' ? male.limbs : female.limbs;
      const moveRatio = THREE.MathUtils.clamp(speed / Math.max(0.1, maxSpeed), 0, 1);

      if (speed > 0.15) {
        walkPhase = elapsed * (5.2 + moveRatio * 6.5);
        const legSwing = Math.sin(walkPhase) * (0.28 + moveRatio * 0.48);
        const armSwing = Math.sin(walkPhase) * (0.24 + moveRatio * 0.42);
        const bounce = Math.abs(Math.sin(walkPhase)) * (0.04 + moveRatio * 0.06);

        limbs.legL.rotation.x = legSwing;
        limbs.legR.rotation.x = -legSwing;
        limbs.armL.rotation.x = -armSwing;
        limbs.armR.rotation.x = armSwing;
        limbs.bodyGroup.position.y = bounce;
        limbs.bodyGroup.rotation.x = moveRatio * 0.07;
        limbs.headGroup.rotation.y = Math.sin(walkPhase * 0.5) * 0.04;

        if (limbs.ponytailPivot) {
          limbs.ponytailPivot.rotation.x = 0.12 + moveRatio * 0.22 + Math.sin(walkPhase * 2) * 0.1;
          limbs.ponytailPivot.rotation.z = Math.cos(walkPhase) * 0.12;
        }
        if (limbs.skirtPivot) {
          limbs.skirtPivot.rotation.z = Math.sin(walkPhase) * 0.03;
          limbs.skirtPivot.rotation.x = Math.abs(Math.sin(walkPhase)) * 0.04;
        }
      } else {
        // Calm idle breathing stance
        const idleBreath = Math.sin(elapsed * 2.1);
        limbs.legL.rotation.x = THREE.MathUtils.lerp(limbs.legL.rotation.x, 0, 0.2);
        limbs.legR.rotation.x = THREE.MathUtils.lerp(limbs.legR.rotation.x, 0, 0.2);
        limbs.armL.rotation.x = THREE.MathUtils.lerp(limbs.armL.rotation.x, idleBreath * 0.03, 0.18);
        limbs.armR.rotation.x = THREE.MathUtils.lerp(limbs.armR.rotation.x, -idleBreath * 0.03, 0.18);
        limbs.bodyGroup.position.y = idleBreath * 0.015;
        limbs.bodyGroup.rotation.x = THREE.MathUtils.lerp(limbs.bodyGroup.rotation.x, 0, 0.2);
        limbs.headGroup.rotation.y = Math.sin(elapsed * 0.85) * 0.05;

        if (limbs.ponytailPivot) {
          limbs.ponytailPivot.rotation.x = 0.05 + idleBreath * 0.03;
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
