import * as THREE from 'three';
import type { ApparatusHandle } from '../experiments/types';
import { ParamValues, SimState } from '../physics/types';
import {
  createContactShadowDisc,
  createGhostTrailManager,
  createRibbonTrail,
  SharedLabMaterials,
} from './materials';
import { createFluxPulseMaterial, createVolumetricBeamMaterial } from './shaders';

const _dir = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function orientBeamMesh(mesh: THREE.Mesh, p0: THREE.Vector3, p1: THREE.Vector3): void {
  const len = p0.distanceTo(p1);
  if (len < 1e-4) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  mesh.position.copy(p0).add(p1).multiplyScalar(0.5);
  mesh.scale.set(1, len, 1);
  _dir.copy(p1).sub(p0).normalize();
  mesh.quaternion.setFromUnitVectors(_up, _dir);
}

// 15. OPTICAL PRISM DISPERSION & TOTAL INTERNAL REFLECTION
const SPECTRUM_COLORS = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x06b6d4, 0x3b82f6, 0x8b5cf6];
const SPECTRUM_NMS = [680, 620, 580, 535, 490, 455, 415];

export function buildPrismApparatus(mats: SharedLabMaterials): ApparatusHandle {
  const group = new THREE.Group();

  // Heavy optical bench base + rotating brass degree table
  const base = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.24, 6.2), mats.darkCastIron);
  base.position.y = 0.12;
  base.receiveShadow = true;
  group.add(base);

  const rotaryBase = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.15, 0.28, 42), mats.brass);
  rotaryBase.position.set(0, 0.38, 0);
  rotaryBase.castShadow = true;
  group.add(rotaryBase);

  // Equilateral glass prism built cleanly as ExtrudeGeometry centered around (0, 1.5, 0)
  const prismGroup = new THREE.Group();
  prismGroup.position.set(0, 0.52, 0);
  const shape = new THREE.Shape();
  const s = 1.65;
  shape.moveTo(0, s);
  shape.lineTo(-s * 0.866, -s * 0.5);
  shape.lineTo(s * 0.866, -s * 0.5);
  shape.closePath();
  const prismGeo = new THREE.ExtrudeGeometry(shape, { depth: 2.0, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04 });
  prismGeo.rotateX(Math.PI / 2);
  prismGeo.translate(0, 2.0, 0);
  const prismMesh = new THREE.Mesh(prismGeo, mats.opticalLens);
  prismMesh.renderOrder = 3;
  prismGroup.add(prismMesh);
  const prismEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(prismGeo),
    new THREE.LineBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55 }),
  );
  prismGroup.add(prismEdges);
  group.add(prismGroup);

  // Draggable laser housing on left side
  const emitterGroup = new THREE.Group();
  const laserBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.2, 18), mats.anodizedAluminum);
  laserBody.rotation.z = Math.PI / 2;
  laserBody.castShadow = true;
  emitterGroup.add(laserBody);
  const emitterTip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 14), mats.brass);
  emitterTip.rotation.z = Math.PI / 2;
  emitterTip.position.x = 0.65;
  emitterGroup.add(emitterTip);
  group.add(emitterGroup);

  // Receiving dark spectrum screen on right side
  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 2.6, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.05 }),
  );
  screen.position.set(4.8, 1.6, 0);
  screen.castShadow = true;
  group.add(screen);

  // Volumetric incident beam + 7 dispersed internal/emergent rays + TIR reflected beam
  const beamGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 10, 1, true);
  const incBeam = new THREE.Mesh(beamGeo, createVolumetricBeamMaterial(0xf8fafc, mats.isSoftwareGl));
  group.add(incBeam);

  const internalBeams: THREE.Mesh[] = [];
  const emergentBeams: THREE.Mesh[] = [];
  const screenSpots: THREE.Mesh[] = [];
  for (let i = 0; i < SPECTRUM_COLORS.length; i++) {
    const col = SPECTRUM_COLORS[i];
    const inM = new THREE.Mesh(beamGeo, createVolumetricBeamMaterial(col, mats.isSoftwareGl));
    const outM = new THREE.Mesh(beamGeo, createVolumetricBeamMaterial(col, mats.isSoftwareGl));
    const spot = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 12),
      new THREE.MeshBasicMaterial({ color: col }),
    );
    group.add(inM);
    group.add(outM);
    group.add(spot);
    internalBeams.push(inM);
    emergentBeams.push(outM);
    screenSpots.push(spot);
  }

  group.add(createContactShadowDisc(5.6, mats.shadowTex));

  return {
    group,
    update(_state, params) {
      const incDeg = params.angleInc ?? 48;
      const apexDeg = params.apexAngle ?? 60;
      const n0 = params.baseIndex ?? 1.5;
      const disp = params.dispersion ?? 0.018;
      const singleNm = params.wavelength ?? 550;
      const white = (params.whiteLight ?? 1) >= 0.5;
      const beamY = 1.55;

      // Scale prism width mildly with apex angle
      prismGroup.scale.set(Math.tan((apexDeg * Math.PI) / 360) / Math.tan(Math.PI / 6), 1, 1);

      const radInc = (incDeg * Math.PI) / 180;
      const radApex = (apexDeg * Math.PI) / 180;
      const hitLeft = _vA.set(-0.72, beamY, 0);
      const srcDist = 3.8;
      // Normal to left face tilts by (90 - A/2)
      const leftFaceTilt = radApex / 2;
      const rayAngleIn = radInc - leftFaceTilt;
      const srcPos = _vB.set(
        hitLeft.x - Math.cos(rayAngleIn) * srcDist,
        beamY,
        hitLeft.z + Math.sin(rayAngleIn) * srcDist,
      );
      emitterGroup.position.copy(srcPos);
      emitterGroup.rotation.y = rayAngleIn;
      orientBeamMesh(incBeam, srcPos, hitLeft);

      for (let i = 0; i < SPECTRUM_COLORS.length; i++) {
        const active = white || i === 3;
        if (!active) {
          internalBeams[i].visible = false;
          emergentBeams[i].visible = false;
          screenSpots[i].visible = false;
          continue;
        }
        const wl = white ? SPECTRUM_NMS[i] : singleNm;
        const wlUm = wl / 1000;
        const n = n0 + disp / (wlUm * wlUm);
        const r1 = Math.asin(Math.max(-0.999, Math.min(0.999, Math.sin(radInc) / n)));
        const r2 = radApex - r1;
        const crit = Math.asin(Math.min(1, 1 / n));
        const isTir = r2 >= crit;

        // Internal path across prism to right face
        const internalDirAngle = r1 - leftFaceTilt;
        const hitRight = new THREE.Vector3(
          hitLeft.x + Math.cos(internalDirAngle) * 1.45,
          beamY,
          hitLeft.z - Math.sin(internalDirAngle) * 1.45,
        );
        orientBeamMesh(internalBeams[i], hitLeft, hitRight);

        if (isTir) {
          // Reflect downward-right internally inside prism toward base
          const tirEnd = new THREE.Vector3(hitRight.x - 0.65, beamY, hitRight.z + 1.9);
          orientBeamMesh(emergentBeams[i], hitRight, tirEnd);
          screenSpots[i].visible = false;
        } else {
          const thetaE = Math.asin(Math.max(-0.999, Math.min(0.999, n * Math.sin(r2))));
          const dev = radInc + thetaE - radApex;
          const outAngle = rayAngleIn - dev;
          const dx = Math.max(0.2, 4.72 - hitRight.x);
          const dz = Math.tan(-outAngle) * dx;
          const hitScreen = new THREE.Vector3(4.72, beamY, Math.max(-2.45, Math.min(2.45, hitRight.z + dz)));
          orientBeamMesh(emergentBeams[i], hitRight, hitScreen);
          screenSpots[i].visible = true;
          screenSpots[i].position.copy(hitScreen);
        }
      }
    },
    getDragHandles: () => [
      {
        object: emitterGroup,
        cursor: 'grab',
        hint: '前后拖动激光源调节入射角 θi',
        dragPlaneNormal: new THREE.Vector3(0, 1, 0),
        onDrag(worldPoint) {
          const dx = Math.max(0.2, -0.72 - worldPoint.x);
          const dz = worldPoint.z;
          const deg = Math.round(((Math.atan2(dz, dx) + Math.PI / 6) * 180) / Math.PI);
          return { angleInc: Math.max(10, Math.min(80, deg)) };
        },
      },
    ],
  };
}

// 16. AC GENERATOR & MAGNETIC FIELD VISUALIZER
export function buildAcGeneratorApparatus(
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): ApparatusHandle {
  const group = new THREE.Group();

  const base = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.28, 5.4), mats.darkCastIron);
  base.position.y = 0.14;
  base.receiveShadow = true;
  group.add(base);

  // Twin U-magnet pole blocks (Left Crimson N, Right Cobalt S)
  const poleN = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 2.4), mats.accentCrimson);
  poleN.position.set(-2.35, 1.9, -0.2);
  poleN.castShadow = true;
  group.add(poleN);
  const poleS = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 2.4), mats.accentCobalt);
  poleS.position.set(2.35, 1.9, -0.2);
  poleS.castShadow = true;
  group.add(poleS);
  const yoke = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.45, 2.4), mats.darkCastIron);
  yoke.position.set(0, 0.56, -0.2);
  group.add(yoke);

  // Animated magnetic flux pulse tubes between N and S poles
  const fluxHandle = createFluxPulseMaterial(0x38bdf8, mats.isSoftwareGl);
  for (const fy of [1.25, 1.9, 2.55]) {
    for (const fz of [-0.9, 0.5]) {
      const c = new THREE.LineCurve3(new THREE.Vector3(-1.8, fy, fz), new THREE.Vector3(1.8, fy, fz));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.032, 6, false), fluxHandle.material);
      group.add(tube);
    }
  }

  // Rotating Copper Armature + Twin Slip Rings + Crank Handle
  const rotorGroup = new THREE.Group();
  rotorGroup.position.set(0, 1.9, -0.2);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.4, 14), mats.brushedSteel);
  shaft.rotation.x = Math.PI / 2;
  rotorGroup.add(shaft);

  const coilTop = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.9), mats.copper);
  coilTop.position.y = 0.72;
  rotorGroup.add(coilTop);
  const coilBot = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.9), mats.copper);
  coilBot.position.y = -0.72;
  rotorGroup.add(coilBot);
  for (const sx of [-1.15, 1.15]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.56, 1.9), mats.copper);
    side.position.x = sx;
    rotorGroup.add(side);
  }

  for (const sz of [1.35, 1.75]) {
    const slipRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.06, 12, 24), mats.brass);
    slipRing.position.z = sz;
    rotorGroup.add(slipRing);
  }

  // Hand crank handle at back end (-Z)
  const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), mats.brass);
  crankArm.position.set(0, 0.42, -2.15);
  rotorGroup.add(crankArm);
  const crankKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.48, 14), mats.accentCrimson);
  crankKnob.rotation.x = Math.PI / 2;
  crankKnob.position.set(0, 0.85, -2.35);
  rotorGroup.add(crankKnob);
  group.add(rotorGroup);

  // Graphite Brushes + Indicator Bulb
  for (const sz of [1.15, 1.55]) {
    const brush = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.16), mats.darkCastIron);
    brush.position.set(0.42, 1.9, sz);
    group.add(brush);
  }
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.1,
    roughness: 0.2,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), bulbMat);
  bulb.position.set(3.8, 1.6, 1.3);
  group.add(bulb);
  const bulbMount = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.65, 16), mats.brass);
  bulbMount.position.set(3.8, 0.98, 1.3);
  group.add(bulbMount);

  // Live Oscilloscope CanvasTexture Display
  const scopeCanvas = document.createElement('canvas');
  scopeCanvas.width = 256;
  scopeCanvas.height = 160;
  const scopeCtx = scopeCanvas.getContext('2d')!;
  const scopeTex = new THREE.CanvasTexture(scopeCanvas);
  scopeTex.colorSpace = THREE.SRGBColorSpace;
  scopeTex.anisotropy = maxAnisotropy;

  const scopeBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.85, 0.7), mats.darkCastIron);
  scopeBody.position.set(-3.45, 1.22, 1.45);
  scopeBody.rotation.y = 0.28;
  group.add(scopeBody);
  const scopeFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 1.45),
    new THREE.MeshBasicMaterial({ map: scopeTex }),
  );
  scopeFace.position.set(-3.35, 1.24, 1.82);
  scopeFace.rotation.y = 0.28;
  group.add(scopeFace);

  group.add(createContactShadowDisc(5.6, mats.shadowTex));

  return {
    group,
    update(state, params) {
      const ext = (state.extras ?? {}) as { theta?: number; emf?: number; peakEmf?: number };
      const theta = ext.theta ?? 0;
      const emf = ext.emf ?? 0;
      const peak = Math.max(0.5, ext.peakEmf ?? 10);

      rotorGroup.rotation.z = -theta;
      fluxHandle.setTime(state.t, 0.6 + (params.B ?? 0.8) * 0.9);
      bulbMat.emissiveIntensity = Math.min(2.8, (Math.abs(emf) / peak) * 2.4);

      // Render crisp AC sine oscilloscope wave
      scopeCtx.fillStyle = '#07131E';
      scopeCtx.fillRect(0, 0, 256, 160);
      scopeCtx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      scopeCtx.lineWidth = 1;
      scopeCtx.beginPath();
      scopeCtx.moveTo(0, 80);
      scopeCtx.lineTo(256, 80);
      scopeCtx.stroke();

      scopeCtx.strokeStyle = '#34D399';
      scopeCtx.lineWidth = 2.5;
      scopeCtx.beginPath();
      for (let px = 0; px < 256; px += 4) {
        const ph = theta - ((256 - px) / 256) * Math.PI * 4;
        const py = 80 - Math.sin(ph) * 56;
        if (px === 0) scopeCtx.moveTo(px, py);
        else scopeCtx.lineTo(px, py);
      }
      scopeCtx.stroke();

      scopeCtx.fillStyle = '#E0F2FE';
      scopeCtx.font = 'bold 14px monospace';
      scopeCtx.fillText(`ε=${emf.toFixed(1)}V`, 8, 18);
      scopeTex.needsUpdate = true;
    },
    getDragHandles: () => [
      {
        object: rotorGroup,
        cursor: 'grab',
        hint: '拖动线圈手摇旋转角度 (自动切换手动模式)',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDrag(worldPoint) {
          const deg = Math.round(((Math.atan2(worldPoint.y - 1.9, worldPoint.x) * 180) / Math.PI + 360) % 360);
          return { omega: 0, manualAngle: deg };
        },
      },
    ],
  };
}

// 17. PULLEY SYSTEM & MECHANICAL EFFICIENCY RIG
export function buildPulleyApparatus(mats: SharedLabMaterials): ApparatusHandle {
  const group = new THREE.Group();

  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.26, 3.0), mats.darkCastIron);
  base.position.y = 0.13;
  base.receiveShadow = true;
  group.add(base);

  for (const sx of [-2.2, 2.2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 6.2, 16), mats.brushedSteel);
    post.position.set(sx, 3.25, 0);
    post.castShadow = true;
    group.add(post);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.28, 0.65), mats.anodizedAluminum);
  topBeam.position.set(0, 6.35, 0);
  topBeam.castShadow = true;
  group.add(topBeam);

  // Upper fixed pulley wheel
  const fixedWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.18, 28), mats.brass);
  fixedWheel.rotation.x = Math.PI / 2;
  fixedWheel.position.set(-0.2, 5.72, 0);
  group.add(fixedWheel);

  // Movable pulley + hanging load assembly
  const movableGroup = new THREE.Group();
  const movableWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 28), mats.brass);
  movableWheel.rotation.x = Math.PI / 2;
  movableGroup.add(movableWheel);

  const loadBlock = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 1.15), mats.accentCobalt);
  loadBlock.position.y = -1.05;
  loadBlock.castShadow = true;
  movableGroup.add(loadBlock);
  group.add(movableGroup);

  // Draggable pull handle & spring gauge on right strand
  const pullHandle = new THREE.Group();
  const gaugeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 16), mats.accentCrimson);
  pullHandle.add(gaugeTube);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 10, 20), mats.brass);
  ring.position.y = -0.45;
  pullHandle.add(ring);
  group.add(pullHandle);

  // Dynamic rope strand pool (up to 5 segments)
  const ropeGeo = new THREE.CylinderGeometry(0.036, 0.036, 1, 8);
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });
  const ropes: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(ropeGeo, ropeMat);
    group.add(r);
    ropes.push(r);
  }

  const effortArrow = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 1.2, 0x10b981, 0.28, 0.15);
  const loadArrow = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 1.2, 0xf87171, 0.28, 0.15);
  group.add(effortArrow);
  group.add(loadArrow);
  group.add(createContactShadowDisc(3.2, mats.shadowTex));

  return {
    group,
    update(_state, params) {
      const n = Math.max(1, Math.min(4, Math.round(params.strands ?? 2)));
      const h = Math.max(0, Math.min(3.0, params.liftHeight ?? 1.2));
      const mass = params.loadMass ?? 8.0;
      const g = params.g ?? 9.8;

      const blockBaseY = 1.65 + h * 0.95;
      movableGroup.position.set(-0.2, blockBaseY, 0);
      movableWheel.visible = n > 1;
      movableWheel.rotation.y = h * 3.0;
      fixedWheel.rotation.y = -h * n * 1.5;

      const handleY = Math.max(0.85, Math.min(5.1, 4.9 - h * 1.1));
      pullHandle.position.set(1.25, handleY, 0);

      // Place vertical rope strands between top beam and movable pulley + pull strand
      for (let i = 0; i < ropes.length; i++) {
        if (i < n) {
          const x = -0.2 + ((i - (n - 1) / 2) * 0.28);
          orientBeamMesh(ropes[i], _vA.set(x, 5.72, 0), _vB.set(x, blockBaseY, 0));
        } else if (i === n) {
          orientBeamMesh(ropes[i], _vA.set(0.24, 5.72, 0), _vB.set(1.25, handleY + 0.35, 0));
        } else {
          ropes[i].visible = false;
        }
      }

      const loadG = mass * g;
      const effortF = loadG / n;
      effortArrow.position.set(1.55, handleY, 0);
      effortArrow.setLength(Math.min(1.8, 0.35 + effortF * 0.012), 0.26, 0.14);
      loadArrow.position.set(-1.05, blockBaseY - 1.05, 0);
      loadArrow.setLength(Math.min(2.1, 0.35 + loadG * 0.012), 0.28, 0.15);
    },
    getDragHandles: () => [
      {
        object: pullHandle,
        cursor: 'grab',
        hint: '上下拖动测力计拉环提升或放下重物',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDrag(worldPoint) {
          const hNext = Math.round(Math.max(0, Math.min(3.0, (4.9 - worldPoint.y) / 1.1)) * 20) / 20;
          return { liftHeight: hNext };
        },
      },
    ],
  };
}

// 18. NEWTON'S CRADLE (5-SPHERE MOMENTUM TRANSFER)
export function buildNewtonsCradleApparatus(mats: SharedLabMaterials): ApparatusHandle {
  const group = new THREE.Group();
  const topY = 4.4;
  const ballR = 0.28;
  const spacing = ballR * 2.02;

  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.32, 3.0), mats.walnutWood);
  base.position.y = 0.16;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Twin arched brushed-steel frame rails (front & back Z)
  for (const sz of [-1.05, 1.05]) {
    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 4.8, 14), mats.brushedSteel);
    topRail.rotation.z = Math.PI / 2;
    topRail.position.set(0, topY, sz);
    group.add(topRail);
    for (const sx of [-2.4, 2.4]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, topY - 0.16, 14), mats.brushedSteel);
      leg.position.set(sx, (topY + 0.16) / 2, sz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  const wireGeo = new THREE.CylinderGeometry(0.014, 0.014, 1, 6);
  const balls: THREE.Mesh[] = [];
  const wireFront: THREE.Mesh[] = [];
  const wireBack: THREE.Mesh[] = [];
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.1,
  });

  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(ballR, 26, 22), chromeMat);
    b.castShadow = true;
    group.add(b);
    balls.push(b);

    const wf = new THREE.Mesh(wireGeo, mats.brushedSteel);
    const wb = new THREE.Mesh(wireGeo, mats.brushedSteel);
    group.add(wf);
    group.add(wb);
    wireFront.push(wf);
    wireBack.push(wb);
  }

  group.add(createContactShadowDisc(3.5, mats.shadowTex));

  return {
    group,
    update(state, params) {
      const len = Math.max(1.5, Math.min(3.4, params.length ?? 2.4));
      const ext = (state.extras ?? {}) as { angles?: number[] };
      const angles = ext.angles ?? [0, 0, 0, 0, 0];

      for (let i = 0; i < 5; i++) {
        const anchorX = (i - 2) * spacing;
        const th = angles[i] ?? 0;
        const bx = anchorX + len * Math.sin(th);
        const by = topY - len * Math.cos(th);
        balls[i].position.set(bx, by, 0);
        orientBeamMesh(wireFront[i], _vA.set(anchorX, topY, 1.05), _vB.set(bx, by, 0));
        orientBeamMesh(wireBack[i], _vA.set(anchorX, topY, -1.05), _vB.set(bx, by, 0));
      }
    },
    getDragHandles: () => [
      {
        object: balls[0],
        cursor: 'grab',
        hint: '向左拉高最外侧钢球设定初始释放角',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDrag(worldPoint) {
          const dx = Math.max(0.1, -2 * spacing - worldPoint.x);
          const dy = Math.max(0.2, topY - worldPoint.y);
          const deg = Math.round((Math.atan2(dx, dy) * 180) / Math.PI);
          return { pullAngle: Math.max(15, Math.min(65, deg)) };
        },
      },
    ],
  };
}

// 19. DOPPLER EFFECT & MACH CONE WAVEFRONTS
export function buildDopplerApparatus(mats: SharedLabMaterials): ApparatusHandle {
  const group = new THREE.Group();

  const track = new THREE.Mesh(new THREE.BoxGeometry(18, 0.14, 1.4), mats.darkCastIron);
  track.position.y = 0.07;
  track.receiveShadow = true;
  group.add(track);

  // Moving Streamlined Acoustic Emitter
  const emitterGroup = new THREE.Group();
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.72, 18), mats.accentCrimson);
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = 0.36;
  emitterGroup.add(nose);
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.75, 18), mats.anodizedAluminum);
  hull.rotation.z = Math.PI / 2;
  hull.position.x = -0.35;
  emitterGroup.add(hull);
  group.add(emitterGroup);

  // Stationary Observer Microphone Probe on right side
  const micPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 12), mats.brushedSteel);
  micPost.position.set(5.5, 0.55, 1.4);
  group.add(micPost);
  const micHeadMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x10b981,
    emissiveIntensity: 0.7,
  });
  const micHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), micHeadMat);
  micHead.position.set(5.5, 1.2, 1.4);
  group.add(micHead);

  // Pooled 18 expanding wavefront rings
  const ringPool: THREE.Mesh[] = [];
  const ringGeo = new THREE.TorusGeometry(1, 0.028, 8, 48);
  for (let i = 0; i < 18; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const m = new THREE.Mesh(ringGeo, rMat);
    m.rotation.x = Math.PI / 2;
    m.visible = false;
    group.add(m);
    ringPool.push(m);
  }

  // Translucent 3D Mach Shock Cone (visible only when M > 1)
  const machCone = new THREE.Mesh(
    new THREE.ConeGeometry(1, 1, 32, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  machCone.rotation.z = -Math.PI / 2;
  machCone.visible = false;
  group.add(machCone);

  return {
    group,
    update(state, params) {
      const vs = params.sourceSpeed ?? 170;
      const c = Math.max(100, params.waveSpeed ?? 340);
      const mach = vs / c;
      const ext = (state.extras ?? {}) as {
        sourceX?: number;
        waves?: Array<{ cx: number; r: number }>;
      };
      const sx = ext.sourceX ?? 0;
      emitterGroup.position.set(sx, 0.85, 0);

      // Color observer glow by approaching vs supersonic
      micHeadMat.color.setHex(mach >= 1 ? 0xf59e0b : sx < 5.5 ? 0x3b82f6 : 0xef4444);
      micHeadMat.emissive.copy(micHeadMat.color);

      const waves = ext.waves ?? [];
      for (let i = 0; i < ringPool.length; i++) {
        const w = waves[i];
        if (!w || w.r < 0.05) {
          ringPool[i].visible = false;
          continue;
        }
        ringPool[i].visible = true;
        ringPool[i].position.set(w.cx, 0.85, 0);
        ringPool[i].scale.setScalar(w.r);
        (ringPool[i].material as THREE.MeshBasicMaterial).opacity = Math.max(0.08, 0.72 - w.r * 0.075);
      }

      if (mach > 1.02) {
        machCone.visible = true;
        const coneLen = 6.5;
        const halfAngle = Math.asin(1 / mach);
        const coneR = coneLen * Math.tan(halfAngle);
        machCone.scale.set(coneR, coneLen, coneR);
        machCone.position.set(sx + 0.65 - coneLen / 2, 0.85, 0);
      } else {
        machCone.visible = false;
      }
    },
  };
}

// 20. RUTHERFORD ALPHA PARTICLE SCATTERING
export function buildRutherfordApparatus(mats: SharedLabMaterials): ApparatusHandle {
  const group = new THREE.Group();
  const planeY = 1.2;

  // Circular translucent ZnS fluorescent detector screen
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x059669,
    emissiveIntensity: 0.25,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const detectorRing = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 2.2, 48, 1, true, 0.25, Math.PI * 1.85), screenMat);
  detectorRing.position.y = planeY;
  group.add(detectorRing);

  // Glowing Gold Nucleus at origin
  const nucleus = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 24, 24),
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 1.35,
      roughness: 0.2,
    }),
  );
  nucleus.position.set(0, planeY, 0);
  group.add(nucleus);
  const nucPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, planeY - 0.3, 14), mats.brass);
  nucPedestal.position.set(0, (planeY - 0.3) / 2, 0);
  group.add(nucPedestal);

  // Primary Alpha Particle + Glowing Ribbon Trail
  const alphaPrimary = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 18, 18),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 1.1 }),
  );
  group.add(alphaPrimary);

  const ribbon = createRibbonTrail(280, 0xfb7185, mats.isSoftwareGl);
  group.add(ribbon.group);
  const ghosts = createGhostTrailManager(group);

  // 4 Companion beam alpha spheres
  const companions: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9 }),
    );
    group.add(c);
    companions.push(c);
  }

  return {
    group,
    update(state) {
      const scale = 0.38;
      alphaPrimary.position.set(state.pos.x * scale, planeY, state.pos.z * scale);
      ribbon.update(state.trail.map((pt) => ({ x: pt.x * scale, y: planeY, z: pt.z * scale })));

      const ext = (state.extras ?? {}) as { companions?: Array<{ x: number; z: number }> };
      const comps = ext.companions ?? [];
      for (let i = 0; i < companions.length; i++) {
        const p = comps[i];
        if (p) {
          companions[i].visible = true;
          companions[i].position.set(p.x * scale, planeY, p.z * scale);
        } else {
          companions[i].visible = false;
        }
      }
    },
    captureGhostTrail: () => ghosts.captureFromLine(ribbon.primaryLine),
    clearGhostTrails: () => ghosts.clear(),
  };
}

// 21. 1D INFINITE QUANTUM POTENTIAL WELL
export function buildQuantumWellApparatus(mats: SharedLabMaterials): ApparatusHandle {
  const group = new THREE.Group();

  const base = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.24, 4.6), mats.darkCastIron);
  base.position.y = 0.12;
  base.receiveShadow = true;
  group.add(base);

  // Twin infinite potential glass barrier walls
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.6, 3.2), mats.glassPanel);
  leftWall.position.y = 2.54;
  leftWall.renderOrder = 3;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4.6, 3.2), mats.glassPanel);
  rightWall.position.y = 2.54;
  rightWall.renderOrder = 3;
  group.add(rightWall);

  // Energy level ladder bars (n = 1..6)
  const levelBars: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.04, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.45 }),
    );
    bar.position.z = -1.45;
    group.add(bar);
    levelBars.push(bar);
  }

  // 3D Complex Wavefunction Helix (Re in Y, Im in Z) & Probability Density |psi|^2 Curve
  const segs = 96;
  const psiGeo = new THREE.BufferGeometry();
  psiGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((segs + 1) * 3), 3));
  const psiLine = new THREE.Line(psiGeo, new THREE.LineBasicMaterial({ color: 0x38bdf8 }));
  group.add(psiLine);

  const probGeo = new THREE.BufferGeometry();
  probGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((segs + 1) * 3), 3));
  const probLine = new THREE.Line(probGeo, new THREE.LineBasicMaterial({ color: 0xf59e0b }));
  group.add(probLine);

  // Glowing probability density vertical ribbon mesh
  const stripGeo = new THREE.BufferGeometry();
  stripGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segs * 6 * 3), 3));
  const stripMesh = new THREE.Mesh(
    stripGeo,
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  group.add(stripMesh);

  return {
    group,
    update(state, params) {
      const n = Math.max(1, Math.min(6, Math.round(params.quantumN ?? 2)));
      const L = Math.max(0.5, Math.min(3.0, params.wellWidth ?? 1.0));
      const visW = 3.2 + ((L - 0.5) / 2.5) * 5.2;
      const halfW = visW / 2;
      leftWall.position.x = -halfW - 0.09;
      rightWall.position.x = halfW + 0.09;

      for (let i = 0; i < 6; i++) {
        const lv = i + 1;
        const y = 0.6 + ((lv * lv) / 36) * 3.8;
        levelBars[i].scale.x = visW;
        levelBars[i].position.y = y;
        const m = levelBars[i].material as THREE.MeshBasicMaterial;
        m.color.setHex(lv === n ? 0x38bdf8 : 0x475569);
        m.opacity = lv === n ? 0.95 : 0.35;
      }

      const omega = 1.6 + n * n * 0.38;
      const cosPh = Math.cos(omega * state.t);
      const sinPh = -Math.sin(omega * state.t);
      const basePsiY = 2.45;
      const baseProbY = 0.42;

      const psiAttr = psiGeo.getAttribute('position') as THREE.BufferAttribute;
      const probAttr = probGeo.getAttribute('position') as THREE.BufferAttribute;
      const stripAttr = stripGeo.getAttribute('position') as THREE.BufferAttribute;

      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const x = -halfW + u * visW;
        const amp = Math.sin(n * Math.PI * u);
        const re = amp * cosPh * 0.95;
        const im = amp * sinPh * 0.95;
        const prob = amp * amp * 1.45;

        psiAttr.setXYZ(i, x, basePsiY + re, im);
        probAttr.setXYZ(i, x, baseProbY + prob, 0);

        if (i > 0) {
          const prevU = (i - 1) / segs;
          const px = -halfW + prevU * visW;
          const pProb = Math.pow(Math.sin(n * Math.PI * prevU), 2) * 1.45;
          const b = (i - 1) * 6;
          stripAttr.setXYZ(b, px, baseProbY, 0);
          stripAttr.setXYZ(b + 1, x, baseProbY, 0);
          stripAttr.setXYZ(b + 2, x, baseProbY + prob, 0);
          stripAttr.setXYZ(b + 3, px, baseProbY, 0);
          stripAttr.setXYZ(b + 4, x, baseProbY + prob, 0);
          stripAttr.setXYZ(b + 5, px, baseProbY + pProb, 0);
        }
      }
      psiAttr.needsUpdate = true;
      probAttr.needsUpdate = true;
      stripAttr.needsUpdate = true;
    },
  };
}
