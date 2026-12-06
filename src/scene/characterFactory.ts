import * as THREE from 'three';
import { CharacterPresetId, FaceExpression } from '../types/game';
import { drawCharacterFaceCanvas, getCharacterPreset } from '../data/characters';

export interface SurrealCharacterRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  hatGroup: THREE.Group; // Pops off separately on explosion!
  torsoGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group; // Hidden inside barrel until ragdoll blast!
  rightLeg: THREE.Group;
  faceCanvas: HTMLCanvasElement;
  faceTexture: THREE.CanvasTexture;
  setExpression: (expr: FaceExpression) => void;
  dispose: () => void;
}

/**
 * Full-ragdoll vinyl-toy 3D character:
 * - Separate Head, Detachable Hat/Accessory, Torso, Left/Right Gloved Arms, and Hidden Booted Legs!
 * - Smoothly turns head to watch aimed swords, cowers/begs during push, smirks on SAFE,
 *   and launches as a connected Rapier3D multi-joint ragdoll while the hat pops off separately!
 */
export function createSurrealCharacter(
  presetId: CharacterPresetId,
  customImage: HTMLImageElement | null
): SurrealCharacterRig {
  const root = new THREE.Group();
  const preset = getCharacterPreset(presetId);

  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 512;
  faceCanvas.height = 512;
  drawCharacterFaceCanvas(faceCanvas, presetId, 'idle', customImage);

  const faceTexture = new THREE.CanvasTexture(faceCanvas);
  faceTexture.colorSpace = THREE.SRGBColorSpace;
  faceTexture.needsUpdate = true;

  // 1. HEAD GROUP
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.58, 0);

  const skinColor = presetId === 'custom' ? '#ffd9a8' : preset.skinColor;
  const headMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: presetId === 'moai' ? 0.82 : 0.56,
    metalness: presetId === 'moai' ? 0.08 : 0.0,
    envMapIntensity: 0.3,
  });
  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.56, 36, 28), headMat);
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  if (presetId === 'higeoji' || presetId === 'custom' || presetId === 'okome') {
    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), headMat);
      ear.scale.set(0.6, 1.0, 0.75);
      ear.position.set(dir * 0.54, 0.0, -0.02);
      headGroup.add(ear);
    }
  }

  // Curved seamless front face shell
  const faceRadius = 0.46;
  const shellRadius = 0.572;
  const faceGeo = new THREE.PlaneGeometry(faceRadius * 2, faceRadius * 2, 22, 22);
  const posAttr = faceGeo.attributes.position;
  const uvAttr = faceGeo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    const dist = Math.hypot(x, y);
    if (dist > faceRadius) {
      const scale = faceRadius / dist;
      x *= scale;
      y *= scale;
    }
    const z = Math.sqrt(Math.max(0.01, shellRadius * shellRadius - x * x - y * y));
    posAttr.setXYZ(i, x, y, z);
    uvAttr.setXY(i, x / (faceRadius * 2) + 0.5, y / (faceRadius * 2) + 0.5);
  }
  faceGeo.computeVertexNormals();

  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTexture,
    roughness: 0.68,
    metalness: 0.0,
    envMapIntensity: 0.2,
  });
  headGroup.add(new THREE.Mesh(faceGeo, faceMat));

  if (presetId === 'custom') {
    const rimZ = Math.sqrt(shellRadius * shellRadius - faceRadius * faceRadius);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(faceRadius, 0.038, 12, 36),
      new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.85, roughness: 0.2 })
    );
    rim.position.set(0, 0, rimZ);
    headGroup.add(rim);
  }

  // 2. DETACHABLE HAT / ACCESSORY GROUP (child of headGroup during play, pops off on explosion!)
  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.46, 0);

  if (presetId === 'custom') {
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      metalness: 0.9,
      roughness: 0.16,
    });
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.29, 0.16, 20), crownMat);
    baseRing.position.set(0, 0.1, 0);
    hatGroup.add(baseRing);

    const gemColors = [0xff2a5f, 0x00f5d4, 0x38bdf8, 0xffbe0b, 0xc77dff];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 6), crownMat);
      spike.position.set(Math.cos(a) * 0.25, 0.26, Math.sin(a) * 0.25);
      hatGroup.add(spike);

      const jewel = new THREE.Mesh(
        new THREE.SphereGeometry(0.048, 10, 10),
        new THREE.MeshStandardMaterial({
          color: gemColors[i],
          emissive: gemColors[i],
          emissiveIntensity: 0.75,
          roughness: 0.1,
        })
      );
      jewel.position.set(Math.cos(a) * 0.33, 0.1, Math.sin(a) * 0.33);
      hatGroup.add(jewel);
    }
  } else if (preset.accessory === 'pirate_hat') {
    const hatMat = new THREE.MeshStandardMaterial({ color: 0x1b1626, roughness: 0.45, metalness: 0.1 });
    const goldTrim = new THREE.MeshStandardMaterial({ color: 0xffbe0b, metalness: 0.85, roughness: 0.22 });

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.75, 0.08, 24), hatMat);
    brim.scale.set(1.12, 1, 0.85);
    brim.position.set(0, -0.01, 0.02);
    brim.rotation.x = -0.14;
    hatGroup.add(brim);

    const trimRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.026, 8, 28), goldTrim);
    trimRing.rotation.x = Math.PI / 2 - 0.14;
    trimRing.scale.set(1.12, 0.85, 1);
    trimRing.position.set(0, 0.02, 0.02);
    hatGroup.add(trimRing);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.36, 20), hatMat);
    crown.position.set(0, 0.17, -0.02);
    crown.rotation.x = -0.14;
    hatGroup.add(crown);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.57, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0xff2a5f, roughness: 0.4 })
    );
    band.position.set(0, -0.06, 0);
    hatGroup.add(band);

    const featherCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.36, 0.09, 0.05),
      new THREE.Vector3(0.58, 0.39, -0.05),
      new THREE.Vector3(0.72, 0.46, -0.22),
    ]);
    hatGroup.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(featherCurve, 12, 0.065, 8, false),
        new THREE.MeshStandardMaterial({ color: 0xff3b6b, roughness: 0.3 })
      )
    );

    const medallion = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), goldTrim);
    medallion.scale.set(1, 1, 0.45);
    medallion.position.set(0, 0.2, 0.46);
    hatGroup.add(medallion);
  } else if (preset.accessory === 'cat_ears') {
    const earMat = new THREE.MeshStandardMaterial({ color: preset.skinColor, roughness: 0.38 });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0xff8fab, roughness: 0.42 });
    // Cat ears sit on a cute little salaryman headband so popping off is hilarious!
    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 16), earMat);
      ear.position.set(dir * 0.34, 0.12, 0.02);
      ear.rotation.z = -dir * 0.34;
      hatGroup.add(ear);

      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 12), innerMat);
      inner.position.set(dir * 0.34, 0.11, 0.11);
      inner.rotation.z = -dir * 0.34;
      hatGroup.add(inner);
    }
  } else if (preset.accessory === 'antenna') {
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x56cfe1, roughness: 0.25, metalness: 0.2 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xff007f,
      emissive: 0xff007f,
      emissiveIntensity: 1.5,
      roughness: 0.15,
    });
    for (const dir of [-1, 1]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dir * 0.18, 0.02, 0),
        new THREE.Vector3(dir * 0.32, 0.26, 0.06),
        new THREE.Vector3(dir * 0.4, 0.44, 0.14),
      ]);
      hatGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.036, 8, false), stemMat));

      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), bulbMat);
      bulb.position.set(dir * 0.4, 0.44, 0.14);
      hatGroup.add(bulb);
    }
  } else if (preset.accessory === 'moai_brow') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8d99ae, roughness: 0.82, metalness: 0.1 });
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.18, 0.36), stoneMat);
    brow.position.set(0, -0.11, 0.42);
    hatGroup.add(brow);
    // Stone mini fedora on top!
    const stoneHat = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.22, 12), stoneMat);
    stoneHat.position.set(0, 0.16, 0);
    hatGroup.add(stoneHat);
  } else if (preset.accessory === 'headband') {
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xef233c, roughness: 0.35 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.068, 12, 32), bandMat);
    band.rotation.x = Math.PI / 2 - 0.18;
    band.position.set(0, -0.12, 0.04);
    hatGroup.add(band);

    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), bandMat);
    knot.position.set(0.52, -0.1, -0.1);
    hatGroup.add(knot);

    for (let i = 0; i < 2; i++) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.035), bandMat);
      tail.position.set(0.66, -0.12 - i * 0.1, -0.16);
      tail.rotation.z = i === 0 ? 0.25 : -0.35;
      hatGroup.add(tail);
    }
  }

  headGroup.add(hatGroup);
  root.add(headGroup);

  // 3. TORSO GROUP
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, -0.12, 0);
  const bodyColor = presetId === 'custom' ? '#ff3b6b' : preset.bodyColor;
  const torsoMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.38, metalness: 0.08 });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.48, 0.72, 22), torsoMat);
  torso.castShadow = true;
  torsoGroup.add(torso);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.35, 0.072, 10, 22),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.32, 0);
  torsoGroup.add(collar);

  const tie = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 0.34, 4),
    new THREE.MeshStandardMaterial({
      color: presetId === 'custom' ? 0xffbe0b : preset.accentColor,
      roughness: 0.3,
    })
  );
  tie.rotation.x = Math.PI;
  tie.position.set(0, 0.12, 0.43);
  torsoGroup.add(tie);
  root.add(torsoGroup);

  // 4. LEFT & RIGHT ARMS (independent ragdoll limbs!)
  const buildArm = (dir: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(dir * 0.56, 0.06, 0.08);
    arm.rotation.z = -dir * 0.52;

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.26, 8, 12), torsoMat);
    sleeve.position.set(0, -0.1, 0);
    sleeve.castShadow = true;
    arm.add(sleeve);

    const glove = new THREE.Mesh(
      new THREE.SphereGeometry(0.145, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22 })
    );
    glove.position.set(0, -0.28, 0.04);
    glove.castShadow = true;
    arm.add(glove);
    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  root.add(leftArm, rightArm);

  // 5. HIDDEN CARTOON LEGS & BOOTS (tucked inside the barrel, suddenly revealed flying in ragdoll blast!!)
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  const bootMat = new THREE.MeshStandardMaterial({
    color: presetId === 'custom' ? 0xffbe0b : preset.accentColor,
    roughness: 0.28,
    metalness: 0.12,
  });

  const buildLeg = (dir: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(dir * 0.22, -0.68, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.28, 8, 12), pantsMat);
    thigh.position.set(0, -0.08, 0);
    thigh.castShadow = true;
    leg.add(thigh);

    // Chunky cartoon shoe/boot!
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.34), bootMat);
    boot.position.set(0, -0.28, 0.07);
    boot.castShadow = true;
    leg.add(boot);
    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  root.add(leftLeg, rightLeg);

  let currentExpr: FaceExpression = 'idle';

  const setExpression = (expr: FaceExpression) => {
    if (expr === currentExpr) return;
    currentExpr = expr;
    drawCharacterFaceCanvas(faceCanvas, presetId, expr, customImage);
    faceTexture.needsUpdate = true;
  };

  const dispose = () => {
    faceTexture.dispose();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    root,
    headGroup,
    hatGroup,
    torsoGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    faceCanvas,
    faceTexture,
    setExpression,
    dispose,
  };
}
