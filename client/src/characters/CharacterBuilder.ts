import * as THREE from 'three';
import { getCharacterDef, type CharacterDefinition } from '@shared/characterData';

export interface CharacterRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  armLeft: THREE.Group;
  armRight: THREE.Group;
  update: (dt: number, time: number, steer: number, boostTier: number, speed: number) => void;
  dispose: () => void;
}

function makeEmblemTexture(letter: string, letterColor: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.stroke();
  ctx.fillStyle = letterColor;
  ctx.font = '900 76px Orbitron, Arial Black, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSpottedCapTexture(baseHex: string, spotHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = spotHex;
  const spots = [
    [32, 48, 22],
    [96, 52, 24],
    [160, 48, 22],
    [224, 52, 24],
    [64, 16, 18],
    [192, 16, 18],
    [128, 92, 18],
  ];
  for (const [x, y, r] of spots) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildCharacterMesh(characterId?: string): CharacterRig {
  const def: CharacterDefinition = getCharacterDef(characterId);
  const root = new THREE.Group();
  const headGroup = new THREE.Group();
  const armLeft = new THREE.Group();
  const armRight = new THREE.Group();

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const g = <T extends THREE.BufferGeometry>(geo: T): T => {
    geos.push(geo);
    return geo;
  };
  const m = <T extends THREE.Material>(mat: T): T => {
    mats.push(mat);
    return mat;
  };
  const t = <T extends THREE.Texture>(tex: T): T => {
    texs.push(tex);
    return tex;
  };

  const makeGlossMat = (hex: string, roughness = 0.46, clearcoat = 0.14, metalness = 0.02) =>
    m(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(hex),
        roughness,
        metalness,
        clearcoat,
        clearcoatRoughness: 0.24,
      })
    );

  // Calibrated matte-satin cartoon character shading (zero plastic blowout!)
  const primaryMat = makeGlossMat(def.primaryColor, 0.48, 0.16, 0.02);
  const secondaryMat = makeGlossMat(def.secondaryColor, 0.52, 0.12, 0.02);
  const accentMat = makeGlossMat(def.accentColor, 0.28, 0.55, 0.15);
  const skinMat = makeGlossMat(def.skinColor, 0.64, 0.04, 0.0);
  const whiteMat = makeGlossMat('#f1f5f9', 0.42, 0.15, 0.0);
  const darkMat = makeGlossMat('#111827', 0.26, 0.65, 0.04);
  const goldMat = makeGlossMat('#f59e0b', 0.2, 0.85, 0.72);
  const brownHairMat = makeGlossMat('#4a2511', 0.58, 0.08, 0.0);
  const blushMat = makeGlossMat('#f43f5e', 0.66, 0.02, 0.0);

  const addEye = (
    parent: THREE.Group,
    x: number,
    y: number,
    z: number,
    scale = 1,
    irisHex = '#1d4ed8',
    angryTilt = 0
  ) => {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(x, y, z);
    eyeGrp.rotation.z = angryTilt;
    const sclera = new THREE.Mesh(g(new THREE.SphereGeometry(0.068 * scale, 12, 10)), whiteMat);
    sclera.scale.set(0.85, 1.25, 0.55);
    const iris = new THREE.Mesh(g(new THREE.SphereGeometry(0.044 * scale, 10, 8)), makeGlossMat(irisHex, 0.15, 0.95));
    iris.position.set(0, 0, -0.028 * scale);
    iris.scale.set(0.85, 1.15, 0.55);
    const pupil = new THREE.Mesh(g(new THREE.SphereGeometry(0.025 * scale, 8, 8)), darkMat);
    pupil.position.set(0, 0, -0.042 * scale);
    const glint = new THREE.Mesh(g(new THREE.SphereGeometry(0.015 * scale, 6, 6)), whiteMat);
    glint.position.set(0.014 * scale, 0.022 * scale, -0.052 * scale);
    eyeGrp.add(sclera, iris, pupil, glint);
    parent.add(eyeGrp);
  };

  const addCrown = (parent: THREE.Group, y: number, scale = 1) => {
    const cr = new THREE.Group();
    cr.position.set(0, y, -0.02);
    cr.scale.setScalar(scale);
    const band = new THREE.Mesh(g(new THREE.CylinderGeometry(0.15, 0.13, 0.13, 16)), goldMat);
    cr.add(band);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const tip = new THREE.Mesh(g(new THREE.ConeGeometry(0.055, 0.13, 6)), goldMat);
      tip.position.set(Math.cos(ang) * 0.125, 0.11, Math.sin(ang) * 0.125);
      cr.add(tip);
    }
    const gemF = new THREE.Mesh(g(new THREE.SphereGeometry(0.036, 8, 8)), makeGlossMat('#ef4444', 0.1, 1.0));
    gemF.position.set(0, 0.02, -0.145);
    const gemL = new THREE.Mesh(g(new THREE.SphereGeometry(0.03, 8, 8)), makeGlossMat('#0ea5e9', 0.1, 1.0));
    gemL.position.set(-0.135, 0.02, 0);
    const gemR = new THREE.Mesh(g(new THREE.SphereGeometry(0.03, 8, 8)), makeGlossMat('#0ea5e9', 0.1, 1.0));
    gemR.position.set(0.135, 0.02, 0);
    cr.add(gemF, gemL, gemR);
    parent.add(cr);
  };

  const addCap = (parent: THREE.Group, capMat: THREE.Material, emblem: string, emblemColor: string, scale = 1) => {
    const cap = new THREE.Group();
    cap.position.set(0, 0.11 * scale, 0.02 * scale);
    const dome = new THREE.Mesh(g(new THREE.SphereGeometry(0.32 * scale, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.62)), capMat);
    dome.scale.set(1.04, 0.92, 1.1);
    const brim = new THREE.Mesh(g(new THREE.CylinderGeometry(0.28 * scale, 0.31 * scale, 0.055 * scale, 16, 1, false, -Math.PI * 0.45, Math.PI * 0.9)), capMat);
    brim.rotation.y = Math.PI;
    brim.position.set(0, 0.01 * scale, -0.17 * scale);
    brim.rotation.x = 0.12;
    const badgeTex = t(makeEmblemTexture(emblem, emblemColor));
    const badge = new THREE.Mesh(
      g(new THREE.CircleGeometry(0.095 * scale, 16)),
      m(new THREE.MeshBasicMaterial({ map: badgeTex }))
    );
    badge.position.set(0, 0.15 * scale, -0.325 * scale);
    badge.rotation.y = Math.PI;
    cap.add(dome, brim, badge);
    parent.add(cap);
  };

  const addStandardTorsoAndArms = (
    torsoMat: THREE.Material,
    sleeveMat: THREE.Material,
    gloveMat: THREE.Material,
    scale = 1,
    hasOveralls = false
  ) => {
    const torso = new THREE.Mesh(g(new THREE.CapsuleGeometry(0.24 * scale, 0.22 * scale, 8, 16)), torsoMat);
    torso.position.set(0, 0.28 * scale, 0.02);
    root.add(torso);

    if (hasOveralls) {
      const btnL = new THREE.Mesh(g(new THREE.SphereGeometry(0.042 * scale, 8, 8)), goldMat);
      btnL.position.set(-0.095 * scale, 0.34 * scale, -0.22 * scale);
      const btnR = new THREE.Mesh(g(new THREE.SphereGeometry(0.042 * scale, 8, 8)), goldMat);
      btnR.position.set(0.095 * scale, 0.34 * scale, -0.22 * scale);
      root.add(btnL, btnR);
    }

    // Left & Right Arms reaching toward steering wheel (-Z)
    for (const side of [-1, 1]) {
      const armGrp = side < 0 ? armLeft : armRight;
      armGrp.position.set(side * 0.26 * scale, 0.38 * scale, 0.0);
      const sleeve = new THREE.Mesh(g(new THREE.CapsuleGeometry(0.08 * scale, 0.24 * scale, 6, 10)), sleeveMat);
      sleeve.rotation.x = Math.PI * 0.42;
      sleeve.rotation.z = -side * 0.25;
      sleeve.position.set(-side * 0.04 * scale, -0.02, -0.17 * scale);
      const glove = new THREE.Mesh(g(new THREE.SphereGeometry(0.098 * scale, 12, 10)), gloveMat);
      glove.position.set(-side * 0.08 * scale, -0.04 * scale, -0.33 * scale);
      armGrp.add(sleeve, glove);
      root.add(armGrp);
    }
  };

  const arch = def.archetype;
  const isGhost = arch === 'ghost_boo' || arch === 'ghost_king';
  const isBaby = arch === 'baby_red' || arch === 'baby_princess';
  const overallScale =
    isBaby ? 0.84 : arch === 'dragon_king' || arch === 'kong_gorilla' || arch === 'chomp_plant' ? 1.18 : 1.0;

  // --- BUILD EACH OF THE 18 DISTINCT CARTOON ARCHETYPES ---
  if (arch === 'hero_red' || arch === 'hero_green' || arch === 'baby_red' || arch === 'bruiser_gold' || arch === 'sly_purple') {
    const isWario = arch === 'bruiser_gold';
    const isWaluigi = arch === 'sly_purple';
    const s = overallScale * (isWario ? 1.1 : 1.0);
    addStandardTorsoAndArms(secondaryMat, primaryMat, whiteMat, s, true);

    headGroup.position.set(0, 0.68 * s, 0.0);
    const head = new THREE.Mesh(g(new THREE.SphereGeometry(0.28 * s, 28, 22)), skinMat);
    head.scale.set(isWario ? 1.14 : 1.0, isWaluigi ? 1.12 : 1.0, 1.0);
    headGroup.add(head);

    // Ears
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(g(new THREE.SphereGeometry(0.075 * s, 10, 8)), skinMat);
      ear.position.set(side * 0.27 * s, -0.02, 0.03);
      headGroup.add(ear);
    }

    // Iconic round cartoon nose!
    const noseMat = isWario || isWaluigi ? blushMat : skinMat;
    const nose = new THREE.Mesh(g(new THREE.SphereGeometry(0.095 * s, 14, 12)), noseMat);
    nose.scale.set(isWario ? 1.25 : 1.05, 0.86, isWaluigi ? 1.45 : 1.15);
    nose.position.set(0, -0.02 * s, -0.28 * s);
    headGroup.add(nose);

    // Eyes
    const tilt = isWario || isWaluigi ? 0.25 : 0;
    addEye(headGroup, -0.095 * s, 0.055 * s, -0.23 * s, s * (isBaby ? 1.2 : 1.0), '#1d4ed8', -tilt);
    addEye(headGroup, 0.095 * s, 0.055 * s, -0.23 * s, s * (isBaby ? 1.2 : 1.0), '#1d4ed8', tilt);

    // Mustache (or Pacifier for Baby Turbo!)
    if (isBaby) {
      const paci = new THREE.Mesh(g(new THREE.SphereGeometry(0.065 * s, 10, 8)), makeGlossMat('#38bdf8', 0.2, 0.9));
      paci.position.set(0, -0.12 * s, -0.27 * s);
      const ring = new THREE.Mesh(g(new THREE.TorusGeometry(0.05 * s, 0.015 * s, 8, 14)), whiteMat);
      ring.position.set(0, -0.14 * s, -0.32 * s);
      headGroup.add(paci, ring);
    } else {
      const stacheMat = isWario || isWaluigi ? darkMat : brownHairMat;
      for (const side of [-1, 1]) {
        const puff = new THREE.Mesh(g(new THREE.CapsuleGeometry(0.048 * s, isWario ? 0.16 * s : 0.11 * s, 6, 10)), stacheMat);
        puff.rotation.z = side * (isWaluigi ? 1.15 : 1.38);
        puff.position.set(side * 0.095 * s, -0.1 * s, -0.255 * s);
        headGroup.add(puff);
      }
    }

    // Back hair tuft
    const hair = new THREE.Mesh(g(new THREE.SphereGeometry(0.25 * s, 14, 12)), brownHairMat);
    hair.position.set(0, -0.02 * s, 0.09 * s);
    headGroup.add(hair);

    // Emblem Cap!
    addCap(headGroup, primaryMat, def.emblem || 'R', isWario ? '#2563eb' : def.primaryColor, s);
    root.add(headGroup);
  } else if (arch === 'princess_pink' || arch === 'princess_amber' || arch === 'baby_princess') {
    const s = overallScale;
    addStandardTorsoAndArms(primaryMat, primaryMat, whiteMat, s, false);

    // Brooch gem on chest
    const brooch = new THREE.Mesh(g(new THREE.SphereGeometry(0.06 * s, 10, 8)), accentMat);
    brooch.position.set(0, 0.38 * s, -0.23 * s);
    root.add(brooch);

    headGroup.position.set(0, 0.67 * s, 0.0);
    const head = new THREE.Mesh(g(new THREE.SphereGeometry(0.26 * s, 28, 22)), skinMat);
    headGroup.add(head);

    // Expressive big royal eyes + rosy cheeks
    addEye(headGroup, -0.09 * s, 0.03 * s, -0.22 * s, s * (isBaby ? 1.22 : 1.05), def.accentColor);
    addEye(headGroup, 0.09 * s, 0.03 * s, -0.22 * s, s * (isBaby ? 1.22 : 1.05), def.accentColor);
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(g(new THREE.SphereGeometry(0.042 * s, 8, 8)), blushMat);
      cheek.scale.set(1.2, 0.7, 0.4);
      cheek.position.set(side * 0.145 * s, -0.04 * s, -0.2 * s);
      const earring = new THREE.Mesh(g(new THREE.SphereGeometry(0.045 * s, 8, 8)), accentMat);
      earring.position.set(side * 0.26 * s, -0.07 * s, 0.0);
      headGroup.add(cheek, earring);
    }

    if (isBaby) {
      const paci = new THREE.Mesh(g(new THREE.SphereGeometry(0.055 * s, 10, 8)), makeGlossMat('#f472b6', 0.2, 0.9));
      paci.position.set(0, -0.1 * s, -0.25 * s);
      headGroup.add(paci);
    }

    // Flowing sculpted hair + bangs + jeweled golden crown!
    const hairMat = makeGlossMat(def.secondaryColor, 0.3, 0.55);
    const hairBack = new THREE.Mesh(g(new THREE.SphereGeometry(0.29 * s, 16, 14)), hairMat);
    hairBack.scale.set(1.08, 1.15, 1.05);
    hairBack.position.set(0, 0.03 * s, 0.09 * s);
    const hairTail = new THREE.Mesh(g(new THREE.ConeGeometry(0.24 * s, 0.42 * s, 12)), hairMat);
    hairTail.position.set(0, -0.18 * s, 0.24 * s);
    hairTail.rotation.x = 0.45;
    const bangsL = new THREE.Mesh(g(new THREE.SphereGeometry(0.13 * s, 10, 10)), hairMat);
    bangsL.position.set(-0.14 * s, 0.17 * s, -0.17 * s);
    const bangsR = new THREE.Mesh(g(new THREE.SphereGeometry(0.13 * s, 10, 10)), hairMat);
    bangsR.position.set(0.14 * s, 0.17 * s, -0.17 * s);
    headGroup.add(hairBack, hairTail, bangsL, bangsR);
    addCrown(headGroup, 0.34 * s, s * (isBaby ? 0.85 : 1.0));
    root.add(headGroup);
  } else if (arch === 'shroom_red' || arch === 'shroom_pink') {
    const s = 0.95;
    const isPink = arch === 'shroom_pink';
    addStandardTorsoAndArms(isPink ? accentMat : accentMat, whiteMat, skinMat, s, false);
    headGroup.position.set(0, 0.62 * s, 0.0);

    const face = new THREE.Mesh(g(new THREE.SphereGeometry(0.22 * s, 16, 14)), skinMat);
    headGroup.add(face);
    addEye(headGroup, -0.075 * s, 0.02 * s, -0.19 * s, 0.95, '#111827');
    addEye(headGroup, 0.075 * s, 0.02 * s, -0.19 * s, 0.95, '#111827');

    // Giant iconic spotted mushroom cap!
    const spotTex = t(makeSpottedCapTexture(def.primaryColor, def.secondaryColor));
    const mushMat = m(
      new THREE.MeshPhysicalMaterial({
        map: spotTex,
        roughness: 0.24,
        clearcoat: 0.78,
        clearcoatRoughness: 0.14,
      })
    );
    const cap = new THREE.Mesh(g(new THREE.SphereGeometry(0.4 * s, 30, 22)), mushMat);
    cap.scale.set(1.08, 0.86, 1.08);
    cap.position.set(0, 0.28 * s, 0.02);
    headGroup.add(cap);

    // Berry Cap twin bobble pigtails!
    if (isPink) {
      for (const side of [-1, 1]) {
        const b1 = new THREE.Mesh(g(new THREE.SphereGeometry(0.11 * s, 12, 10)), primaryMat);
        b1.position.set(side * 0.3 * s, -0.04 * s, 0.14 * s);
        const b2 = new THREE.Mesh(g(new THREE.SphereGeometry(0.095 * s, 12, 10)), primaryMat);
        b2.position.set(side * 0.36 * s, -0.17 * s, 0.18 * s);
        headGroup.add(b1, b2);
      }
    }
    root.add(headGroup);
  } else if (arch === 'ghost_boo' || arch === 'ghost_king') {
    const s = arch === 'ghost_king' ? 1.24 : 0.96;
    headGroup.position.set(0, 0.56 * s, 0);
    const ghostMat = makeGlossMat('#eef2f6', 0.42, 0.25);
    const body = new THREE.Mesh(g(new THREE.SphereGeometry(0.42 * s, 30, 24)), ghostMat);
    const tail = new THREE.Mesh(g(new THREE.ConeGeometry(0.24 * s, 0.34 * s, 12)), ghostMat);
    tail.rotation.x = Math.PI * 0.55;
    tail.position.set(0, -0.18 * s, 0.34 * s);
    headGroup.add(body, tail);

    // Stubby floating ghost arms
    for (const side of [-1, 1]) {
      const armGrp = side < 0 ? armLeft : armRight;
      armGrp.position.set(side * 0.36 * s, 0.48 * s, -0.08 * s);
      const stub = new THREE.Mesh(g(new THREE.CapsuleGeometry(0.085 * s, 0.14 * s, 6, 10)), ghostMat);
      stub.rotation.z = side * 0.9;
      stub.rotation.x = 0.4;
      armGrp.add(stub);
      root.add(armGrp);
    }

    // Mischievous eyes + wide toothy grin + red tongue!
    const eyeRingMat = arch === 'ghost_king' ? makeGlossMat('#7e22ce', 0.3, 0.5) : darkMat;
    for (const side of [-1, 1]) {
      if (arch === 'ghost_king') {
        const ring = new THREE.Mesh(g(new THREE.SphereGeometry(0.085 * s, 10, 8)), eyeRingMat);
        ring.scale.set(1.0, 1.15, 0.4);
        ring.position.set(side * 0.13 * s, 0.1 * s, -0.37 * s);
        headGroup.add(ring);
      }
      addEye(headGroup, side * 0.13 * s, 0.1 * s, -0.38 * s, s * 0.9, '#111827', side * 0.3);
    }
    const mouth = new THREE.Mesh(g(new THREE.SphereGeometry(0.18 * s, 14, 10)), makeGlossMat('#7f1d1d', 0.3, 0.5));
    mouth.scale.set(1.15, 0.78, 0.45);
    mouth.position.set(0, -0.1 * s, -0.36 * s);
    const tongue = new THREE.Mesh(g(new THREE.SphereGeometry(0.095 * s, 10, 8)), makeGlossMat('#ef4444', 0.25, 0.8));
    tongue.position.set(0, -0.18 * s, -0.4 * s);
    headGroup.add(mouth, tongue);
    for (let f = -1; f <= 1; f += 2) {
      const fang = new THREE.Mesh(g(new THREE.ConeGeometry(0.036 * s, 0.09 * s, 5)), whiteMat);
      fang.rotation.x = Math.PI;
      fang.position.set(f * 0.085 * s, -0.02 * s, -0.43 * s);
      headGroup.add(fang);
    }
    if (arch === 'ghost_king') {
      addCrown(headGroup, 0.48 * s, 1.15);
    }
    root.add(headGroup);
  } else if (arch === 'koopa_turtle' || arch === 'dino_green') {
    const isDino = arch === 'dino_green';
    const s = isDino ? 1.05 : 0.94;
    addStandardTorsoAndArms(isDino ? primaryMat : secondaryMat, skinMat, skinMat, s, false);

    // Glossy Turtle / Dino Shell on back!
    const shellMat = makeGlossMat(isDino ? '#ef4444' : '#16a34a', 0.18, 0.95);
    const shell = new THREE.Mesh(g(new THREE.SphereGeometry(0.29 * s, 16, 14)), shellMat);
    shell.scale.set(0.95, 1.1, 0.72);
    shell.position.set(0, 0.34 * s, 0.24 * s);
    const rim = new THREE.Mesh(g(new THREE.TorusGeometry(0.27 * s, 0.045 * s, 8, 18)), whiteMat);
    rim.position.set(0, 0.34 * s, 0.18 * s);
    root.add(shell, rim);

    headGroup.position.set(0, 0.68 * s, -0.02);
    const skull = new THREE.Mesh(g(new THREE.SphereGeometry(0.24 * s, 16, 14)), skinMat);
    const snout = new THREE.Mesh(g(new THREE.SphereGeometry(isDino ? 0.24 * s : 0.17 * s, 16, 14)), skinMat);
    snout.scale.set(1.05, 0.88, 1.18);
    snout.position.set(0, -0.03 * s, -0.24 * s);
    headGroup.add(skull, snout);

    if (isDino) {
      // White cheek pads & orange spine ridge!
      for (const side of [-1, 1]) {
        const pad = new THREE.Mesh(g(new THREE.SphereGeometry(0.11 * s, 10, 8)), whiteMat);
        pad.position.set(side * 0.16 * s, -0.11 * s, -0.08 * s);
        headGroup.add(pad);
      }
      const ridgeMat = makeGlossMat('#f97316', 0.25, 0.7);
      for (let i = 0; i < 3; i++) {
        const sp = new THREE.Mesh(g(new THREE.ConeGeometry(0.065 * s, 0.15 * s, 6)), ridgeMat);
        sp.rotation.x = 0.7 + i * 0.45;
        sp.position.set(0, 0.22 * s - i * 0.12 * s, 0.16 * s + i * 0.08 * s);
        headGroup.add(sp);
      }
    }

    // Tall expressive cartoon eyes sitting atop snout
    addEye(headGroup, -0.095 * s, 0.16 * s, -0.14 * s, s * 1.15, '#111827');
    addEye(headGroup, 0.095 * s, 0.16 * s, -0.14 * s, s * 1.15, '#111827');
    root.add(headGroup);
  } else if (arch === 'dragon_jr' || arch === 'dragon_king') {
    const isKing = arch === 'dragon_king';
    const s = isKing ? 1.24 : 0.94;
    addStandardTorsoAndArms(skinMat, skinMat, skinMat, s, false);

    // Massive Spiked Koopa/Dragon Shell!
    const shell = new THREE.Mesh(g(new THREE.SphereGeometry(0.36 * s, 16, 14)), primaryMat);
    shell.scale.set(1.05, 1.08, 0.82);
    shell.position.set(0, 0.36 * s, 0.28 * s);
    root.add(shell);
    for (let i = 0; i < 5; i++) {
      const ang = (i - 2) * 0.5;
      const spike = new THREE.Mesh(g(new THREE.ConeGeometry(0.07 * s, 0.22 * s, 8)), whiteMat);
      spike.rotation.x = Math.PI * 0.45;
      spike.position.set(Math.sin(ang) * 0.24 * s, 0.42 * s + Math.cos(ang) * 0.14 * s, 0.52 * s);
      root.add(spike);
    }

    // Spiked collar / Bib
    const collar = new THREE.Mesh(g(new THREE.TorusGeometry(0.24 * s, 0.055 * s, 8, 16)), isKing ? darkMat : whiteMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(0, 0.52 * s, -0.02);
    root.add(collar);

    headGroup.position.set(0, 0.72 * s, -0.02);
    const cranium = new THREE.Mesh(g(new THREE.SphereGeometry(0.26 * s, 16, 14)), primaryMat);
    const jaw = new THREE.Mesh(g(new THREE.SphereGeometry(0.24 * s, 16, 14)), skinMat);
    jaw.scale.set(1.12, 0.78, 1.15);
    jaw.position.set(0, -0.08 * s, -0.18 * s);
    headGroup.add(cranium, jaw);

    // Curved ivory horns & fiery red mane!
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(g(new THREE.ConeGeometry(0.065 * s, 0.24 * s, 8)), whiteMat);
      horn.position.set(side * 0.2 * s, 0.24 * s, 0.02);
      horn.rotation.z = -side * 0.55;
      headGroup.add(horn);
    }
    const mane = new THREE.Mesh(g(new THREE.SphereGeometry(0.16 * s, 12, 10)), secondaryMat);
    mane.scale.set(0.85, 1.2, 1.1);
    mane.position.set(0, 0.26 * s, 0.04);
    headGroup.add(mane);

    addEye(headGroup, -0.11 * s, 0.06 * s, -0.22 * s, s * 1.0, '#ef4444', -0.28);
    addEye(headGroup, 0.11 * s, 0.06 * s, -0.22 * s, s * 1.0, '#ef4444', 0.28);
    root.add(headGroup);
  } else if (arch === 'kong_gorilla') {
    const s = 1.22;
    addStandardTorsoAndArms(primaryMat, primaryMat, skinMat, s, false);

    // Iconic bold Red Necktie!
    const tie = new THREE.Mesh(g(new THREE.ConeGeometry(0.095 * s, 0.34 * s, 4)), secondaryMat);
    tie.rotation.x = Math.PI;
    tie.position.set(0, 0.28 * s, -0.26 * s);
    root.add(tie);

    headGroup.position.set(0, 0.72 * s, 0);
    const head = new THREE.Mesh(g(new THREE.SphereGeometry(0.28 * s, 16, 14)), primaryMat);
    const tuft = new THREE.Mesh(g(new THREE.ConeGeometry(0.11 * s, 0.26 * s, 8)), primaryMat);
    tuft.position.set(0, 0.32 * s, -0.02);
    tuft.rotation.x = -0.3;
    const muzzle = new THREE.Mesh(g(new THREE.SphereGeometry(0.22 * s, 16, 14)), skinMat);
    muzzle.scale.set(1.08, 0.84, 1.06);
    muzzle.position.set(0, -0.08 * s, -0.2 * s);
    const brow = new THREE.Mesh(g(new THREE.BoxGeometry(0.38 * s, 0.1 * s, 0.16 * s)), primaryMat);
    brow.position.set(0, 0.13 * s, -0.21 * s);
    headGroup.add(head, tuft, muzzle, brow);

    addEye(headGroup, -0.095 * s, 0.04 * s, -0.24 * s, s * 0.95, '#111827');
    addEye(headGroup, 0.095 * s, 0.04 * s, -0.24 * s, s * 0.95, '#111827');
    root.add(headGroup);
  } else {
    // 18. Chomp Bloom (Petey Piranha style giant spotted Venus-flytrap monster!)
    const s = 1.15;
    addStandardTorsoAndArms(accentMat, accentMat, accentMat, s * 0.95, false);

    headGroup.position.set(0, 0.78 * s, 0);
    const spotTex = t(makeSpottedCapTexture('#dc2626', '#ffffff'));
    const headMat = m(new THREE.MeshPhysicalMaterial({ map: spotTex, roughness: 0.22, clearcoat: 0.82 }));
    const bulb = new THREE.Mesh(g(new THREE.SphereGeometry(0.38 * s, 28, 22)), headMat);
    bulb.scale.set(1.05, 0.92, 1.12);
    headGroup.add(bulb);

    // Big white cartoon lips + green toothy jaw!
    const lips = new THREE.Mesh(g(new THREE.TorusGeometry(0.24 * s, 0.068 * s, 10, 20)), whiteMat);
    lips.position.set(0, -0.05 * s, -0.34 * s);
    const insideMouth = new THREE.Mesh(g(new THREE.SphereGeometry(0.2 * s, 12, 10)), makeGlossMat('#14532d', 0.4, 0.2));
    insideMouth.position.set(0, -0.05 * s, -0.3 * s);
    headGroup.add(lips, insideMouth);

    // Ring of sunny golden flower petals framing the head!
    const petalMat = makeGlossMat('#facc15', 0.25, 0.6);
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const pet = new THREE.Mesh(g(new THREE.SphereGeometry(0.15 * s, 10, 8)), petalMat);
      pet.scale.set(0.75, 1.35, 0.32);
      pet.position.set(Math.cos(ang) * 0.42 * s, Math.sin(ang) * 0.42 * s, 0.08 * s);
      pet.rotation.z = ang - Math.PI * 0.5;
      headGroup.add(pet);
    }
    root.add(headGroup);
  }

  // Enable real-time shadow casting on every character mesh
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  const baseY = 0;
  return {
    root,
    headGroup,
    armLeft,
    armRight,
    update: (dt, time, steer, boostTier, speed) => {
      // Expressive turning head + boost cheer bounce + engine rattle!
      const targetHeadYaw = -steer * 0.52;
      headGroup.rotation.y += (targetHeadYaw - headGroup.rotation.y) * Math.min(1, dt * 11);
      headGroup.rotation.z = steer * 0.16;

      const bounce = boostTier > 0 ? Math.abs(Math.sin(time * 16)) * 0.09 : Math.sin(time * 10) * (isGhost ? 0.06 : Math.min(0.025, speed * 0.0005));
      root.position.y = baseY + bounce;

      // Arms steer with wheel or pump excitedly on mega boosts!
      if (boostTier >= 3) {
        armLeft.rotation.x = -0.75 + Math.sin(time * 18) * 0.25;
        armRight.rotation.x = -0.75 + Math.cos(time * 18) * 0.25;
      } else {
        armLeft.rotation.x = steer * 0.22;
        armRight.rotation.x = -steer * 0.22;
      }
    },
    dispose: () => {
      for (const geo of geos) geo.dispose();
      for (const mat of mats) mat.dispose();
      for (const tex of texs) tex.dispose();
    },
  };
}
