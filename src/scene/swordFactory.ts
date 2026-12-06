import * as THREE from 'three';
import { SwordId } from '../types/game';
import { createBananaTexture, createLeekTexture } from './textures';

let bananaTexCache: THREE.CanvasTexture | null = null;
let leekTexCache: THREE.CanvasTexture | null = null;

function getBananaTex(): THREE.CanvasTexture {
  if (!bananaTexCache) bananaTexCache = createBananaTexture();
  return bananaTexCache;
}

function getLeekTex(): THREE.CanvasTexture {
  if (!leekTexCache) leekTexCache = createLeekTexture();
  return leekTexCache;
}

/**
 * High-detail procedural 3D weapon/sword models oriented along local Z axis:
 * - Tip points toward -Z (enters the barrel)
 * - Handle/grip extends toward +Z (sticks out of the barrel)
 */
export function createSwordMesh(swordId: SwordId, playerColorHex?: string): THREE.Group {
  const group = new THREE.Group();
  const accentColor = playerColorHex ? new THREE.Color(playerColorHex) : new THREE.Color('#ff477e');

  switch (swordId) {
    case 'pirate': {
      // Sculpted curved Pirate Cutlass blade using ExtrudeGeometry with bevel!
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(0, -0.055);
      bladeShape.lineTo(0.92, -0.068);
      bladeShape.quadraticCurveTo(1.24, -0.04, 1.38, 0.08);
      bladeShape.quadraticCurveTo(1.06, 0.11, 0.72, 0.068);
      bladeShape.lineTo(0, 0.055);
      bladeShape.closePath();

      const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.028,
        bevelEnabled: true,
        bevelThickness: 0.014,
        bevelSize: 0.014,
        bevelSegments: 2,
      });
      bladeGeo.translate(0, 0, -0.014);
      // Orient +X of 2D shape -> -Z (blade tip into barrel!)
      bladeGeo.rotateY(Math.PI / 2);

      const steelMat = new THREE.MeshStandardMaterial({
        color: 0xeaf2f8,
        metalness: 0.92,
        roughness: 0.16,
      });
      const blade = new THREE.Mesh(bladeGeo, steelMat);
      blade.position.z = 0.2;
      group.add(blade);

      // Polished brass guard plate + curved D-knuckle bow!
      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xffc300,
        metalness: 0.85,
        roughness: 0.22,
      });
      const guardPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.055, 16), brassMat);
      guardPlate.rotation.x = Math.PI / 2;
      guardPlate.position.z = 0.22;
      group.add(guardPlate);

      const bowCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.15, 0.24),
        new THREE.Vector3(0, -0.24, 0.44),
        new THREE.Vector3(0, -0.21, 0.66),
        new THREE.Vector3(0, -0.08, 0.78),
      ]);
      const bow = new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 14, 0.024, 8, false), brassMat);
      group.add(bow);

      // Ribbed leather grip in player color
      const gripMat = new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.42,
        metalness: 0.1,
      });
      const gripCore = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.06, 0.5, 14), gripMat);
      gripCore.rotation.x = Math.PI / 2;
      gripCore.position.z = 0.5;
      group.add(gripCore);

      for (let i = 0; i < 5; i++) {
        const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.012, 6, 14), brassMat);
        ridge.position.z = 0.32 + i * 0.088;
        group.add(ridge);
      }

      // Ornate pommel + ruby gem
      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 14), brassMat);
      pommel.position.z = 0.79;
      group.add(pommel);

      const ruby = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.055),
        new THREE.MeshStandardMaterial({
          color: 0xff2a5f,
          emissive: 0xff1654,
          emissiveIntensity: 0.6,
          roughness: 0.12,
          metalness: 0.3,
        })
      );
      ruby.position.z = 0.87;
      group.add(ruby);
      break;
    }

    case 'laser': {
      // Pure white plasma core + glowing vibrant outer sheath
      const coreGeo = new THREE.CylinderGeometry(0.036, 0.044, 1.32, 16);
      coreGeo.rotateX(Math.PI / 2);
      const core = new THREE.Mesh(
        coreGeo,
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xffffff,
          emissiveIntensity: 2.6,
          roughness: 0.05,
        })
      );
      core.position.z = -0.44;
      group.add(core);

      const tipCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      tipCap.position.z = -1.1;
      group.add(tipCap);

      const auraGeo = new THREE.CylinderGeometry(0.082, 0.092, 1.38, 16);
      auraGeo.rotateX(Math.PI / 2);
      const aura = new THREE.Mesh(
        auraGeo,
        new THREE.MeshBasicMaterial({
          color: 0x00f5d4,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      aura.position.z = -0.44;
      group.add(aura);

      // Detailed machined sci-fi hilt
      const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xd8e2ec,
        metalness: 0.94,
        roughness: 0.16,
      });
      const darkMetalMat = new THREE.MeshStandardMaterial({
        color: 0x1e2230,
        metalness: 0.75,
        roughness: 0.32,
      });

      const hiltBody = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.58, 16), chromeMat);
      hiltBody.rotation.x = Math.PI / 2;
      hiltBody.position.z = 0.51;
      group.add(hiltBody);

      // 6 rubberized grip fins around lower hilt
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.28), darkMetalMat);
        fin.position.set(Math.cos(a) * 0.072, Math.sin(a) * 0.072, 0.62);
        fin.rotation.z = a;
        group.add(fin);
      }

      // Emitter shroud + cooling rings
      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.078, 0.16, 16), darkMetalMat);
      shroud.rotation.x = Math.PI / 2;
      shroud.position.z = 0.22;
      group.add(shroud);

      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.088, 0.015, 8, 18),
          new THREE.MeshStandardMaterial({
            color: i === 0 ? 0x00f5d4 : accentColor,
            emissive: i === 0 ? 0x00f5d4 : accentColor,
            emissiveIntensity: 1.4,
            roughness: 0.2,
          })
        );
        ring.position.z = 0.19 + i * 0.065;
        group.add(ring);
      }

      // Glowing activation switch box
      const switchBox = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.11), darkMetalMat);
      switchBox.position.set(0, 0.08, 0.44);
      group.add(switchBox);

      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, 0.02, 0.05),
        new THREE.MeshStandardMaterial({ color: accentColor, emissive: accentColor, emissiveIntensity: 2.0 })
      );
      led.position.set(0, 0.108, 0.44);
      group.add(led);

      const pommelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.08, 12), darkMetalMat);
      pommelCap.rotation.x = Math.PI / 2;
      pommelCap.position.z = 0.82;
      group.add(pommelCap);
      break;
    }

    case 'leek': {
      // Textured organic Japanese Negi (long green onion) with layered hollow leaves & rootlets!
      const stalkMat = new THREE.MeshStandardMaterial({
        map: getLeekTex(),
        roughness: 0.34,
        metalness: 0.02,
      });

      const stalkGeo = new THREE.CylinderGeometry(0.078, 0.072, 1.28, 18);
      // Cylinder +Y maps to UV v=1 (white root) and -Y to v=0 (green), so rotateX(-PI/2) puts white root at -Z!
      stalkGeo.rotateX(-Math.PI / 2);
      const stalk = new THREE.Mesh(stalkGeo, stalkMat);
      stalk.position.z = -0.32;
      group.add(stalk);

      // Cute bulbous root end at tip (-Z) with tiny rootlets
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.076, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0xfafbf7, roughness: 0.45 })
      );
      bulb.scale.set(1, 1, 1.35);
      bulb.position.z = -0.96;
      group.add(bulb);

      // 4 sculpted curving hollow green leek leaves flaring out toward +Z!
      const leafMat = new THREE.MeshStandardMaterial({
        color: 0x2f7a53,
        roughness: 0.36,
        metalness: 0.04,
      });
      const leafConfigs = [
        { dx: -0.2, dy: 0.08, len: 0.72, r: 0.048 },
        { dx: 0.18, dy: 0.12, len: 0.78, r: 0.05 },
        { dx: 0.02, dy: -0.14, len: 0.65, r: 0.045 },
        { dx: -0.06, dy: 0.22, len: 0.56, r: 0.038 },
      ];
      leafConfigs.forEach((lc) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0.24),
          new THREE.Vector3(lc.dx * 0.45, lc.dy * 0.45, 0.24 + lc.len * 0.5),
          new THREE.Vector3(lc.dx, lc.dy, 0.24 + lc.len),
        ]);
        const leafTube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, lc.r, 10, false), leafMat);
        group.add(leafTube);
      });

      // Glossy supermarket produce tape with sheen in player color!
      const tapeGeo = new THREE.CylinderGeometry(0.086, 0.086, 0.12, 18);
      tapeGeo.rotateX(Math.PI / 2);
      const tape = new THREE.Mesh(
        tapeGeo,
        new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.18, metalness: 0.12 })
      );
      tape.position.z = 0.26;
      group.add(tape);
      break;
    }

    case 'hammer': {
      // High-gloss toy Piko-Piko Squeaky Hammer with real sculpted accordion bellows!
      const handleMat = new THREE.MeshStandardMaterial({
        color: 0xff1e6e,
        roughness: 0.2,
        metalness: 0.08,
      });
      const yellowPlastic = new THREE.MeshStandardMaterial({
        color: 0xffd000,
        roughness: 0.16,
        metalness: 0.06,
      });
      const cyanAccent = new THREE.MeshStandardMaterial({
        color: accentColor,
        roughness: 0.22,
      });

      // Ridged toy shaft
      const shaftGeo = new THREE.CylinderGeometry(0.056, 0.062, 1.38, 16);
      shaftGeo.rotateX(Math.PI / 2);
      const shaft = new THREE.Mesh(shaftGeo, handleMat);
      shaft.position.z = -0.24;
      group.add(shaft);

      // Rounded tip cap
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 12), yellowPlastic);
      tip.position.z = -0.94;
      group.add(tip);

      // Center T-connector hub
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 16), cyanAccent);
      hub.rotation.z = Math.PI / 2;
      hub.position.z = 0.5;
      group.add(hub);

      // Sculpted accordion bellows on left and right sides of the hammer head!
      for (const side of [-1, 1]) {
        for (let r = 0; r < 3; r++) {
          const rib = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.048, 10, 20), yellowPlastic);
          rib.rotation.y = Math.PI / 2;
          rib.position.set(side * (0.14 + r * 0.075), 0, 0.5);
          group.add(rib);
        }
        // Bright red glossy squeaky strike face cap
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.195, 0.085, 20), handleMat);
        cap.rotation.z = Math.PI / 2;
        cap.position.set(side * 0.37, 0, 0.5);
        group.add(cap);

        // Star center emboss on strike face!
        const starKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.025, 5), yellowPlastic);
        starKnob.rotation.z = Math.PI / 2;
        starKnob.position.set(side * 0.415, 0, 0.5);
        group.add(starKnob);
      }

      // Grip rings
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 8, 16), yellowPlastic);
        ring.position.z = 0.14 + i * 0.08;
        group.add(ring);
      }
      break;
    }

    case 'banana': {
      // Sculpted ribbed Giant Banana with realistic spotted peel texture & glossy shine!
      const bananaMat = new THREE.MeshStandardMaterial({
        map: getBananaTex(),
        roughness: 0.28,
        metalness: 0.04,
      });

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.07, -0.96),
        new THREE.Vector3(0, 0.12, -0.45),
        new THREE.Vector3(0, 0.2, 0.08),
        new THREE.Vector3(0, 0.11, 0.56),
        new THREE.Vector3(0, -0.05, 0.85),
      ]);
      // Slightly pentagonal cross-section (radialSegments=6) gives authentic banana peel ridges!
      const tubeGeo = new THREE.TubeGeometry(curve, 22, 0.12, 6, false);
      const body = new THREE.Mesh(tubeGeo, bananaMat);
      group.add(body);

      // Tapered brown woody stem at +Z
      const stemMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.78 });
      const stemCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.05, 0.84),
        new THREE.Vector3(0, -0.11, 0.97),
        new THREE.Vector3(0, -0.17, 1.05),
      ]);
      const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 8, 0.046, 8, false), stemMat);
      group.add(stem);

      // Dark blossom tip at -Z
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 6), stemMat);
      tip.rotation.x = -Math.PI / 2 - 0.35;
      tip.position.set(0, -0.1, -1.02);
      group.add(tip);

      // Glossy oval tropical fruit sticker in player color!
      const sticker = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.068, 0.018, 16),
        new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.15, metalness: 0.2 })
      );
      sticker.scale.set(1.25, 1, 0.85);
      sticker.position.set(0, 0.32, 0.15);
      group.add(sticker);
      break;
    }

    case 'holy': {
      // Sculpted Radiant Excalibur Broadsword with bevelled blade, glowing rune core & angel wings!
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xffd700,
        emissive: 0xff9500,
        emissiveIntensity: 0.28,
        metalness: 0.94,
        roughness: 0.14,
      });
      const whiteGoldMat = new THREE.MeshStandardMaterial({
        color: 0xfff3c4,
        metalness: 0.92,
        roughness: 0.12,
      });
      const gemMat = new THREE.MeshStandardMaterial({
        color: 0x00f5d4,
        emissive: 0x00f5d4,
        emissiveIntensity: 2.0,
        roughness: 0.08,
      });

      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(0, -0.085);
      bladeShape.lineTo(1.06, -0.075);
      bladeShape.lineTo(1.34, 0);
      bladeShape.lineTo(1.06, 0.075);
      bladeShape.lineTo(0, 0.085);
      bladeShape.closePath();

      const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.032,
        bevelEnabled: true,
        bevelThickness: 0.018,
        bevelSize: 0.018,
        bevelSegments: 2,
      });
      bladeGeo.translate(0, 0, -0.016);
      bladeGeo.rotateY(Math.PI / 2);

      const blade = new THREE.Mesh(bladeGeo, whiteGoldMat);
      blade.position.z = 0.2;
      group.add(blade);

      // Glowing cyan rune channel down center of blade
      const vein = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.042, 0.92), gemMat);
      vein.position.z = -0.34;
      group.add(vein);

      // Layered sculpted angel-wing crossguard!
      for (const side of [-1, 1]) {
        for (let f = 0; f < 3; f++) {
          const feather = new THREE.Mesh(
            new THREE.BoxGeometry(0.32 - f * 0.05, 0.075, 0.095),
            goldMat
          );
          feather.position.set(side * (0.21 + f * 0.05), 0.06 - f * 0.055, 0.25);
          feather.rotation.z = side * (0.38 - f * 0.14);
          group.add(feather);
        }
      }

      // Floating ornate gem socket at crossguard center
      const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 10, 20), goldMat);
      haloRing.position.z = 0.28;
      group.add(haloRing);

      const centerGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.088), gemMat);
      centerGem.position.z = 0.28;
      group.add(centerGem);

      // Royal velvet grip with gold spiral bands
      const grip = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.064, 0.46, 14),
        new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35 })
      );
      grip.rotation.x = Math.PI / 2;
      grip.position.z = 0.54;
      group.add(grip);

      for (let i = 0; i < 4; i++) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.013, 8, 16), goldMat);
        band.position.z = 0.38 + i * 0.1;
        group.add(band);
      }

      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.115), goldMat);
      pommel.position.z = 0.83;
      group.add(pommel);
      break;
    }
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
    }
  });

  return group;
}
