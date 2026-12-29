import * as THREE from 'three';
import type { ApparatusHandle } from '../experiments/types';
import { getBuoyancyBlockSize, WATER_SURFACE_Y } from '../physics/helpers';
import { ParamValues, SimState } from '../physics/types';
import {
  createContactShadowDisc,
  createGhostTrailManager,
  createRibbonTrail,
  createRulerTexture,
  SharedLabMaterials,
} from './materials';

export type { ApparatusHandle };

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _pivotWorld = new THREE.Vector3();

// 1. PROJECTILE MOTION APPARATUS (High School Mechanics)
export function buildProjectileApparatus(
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): ApparatusHandle {
  const group = new THREE.Group();

  // Range track base strip (elevated 0.025 above lab floor)
  const trackGeo = new THREE.BoxGeometry(46, 0.05, 4.2);
  const trackMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.2,
    roughness: 0.78,
  });
  const track = new THREE.Mesh(trackGeo, trackMat);
  track.position.set(19, 0.025, 0);
  track.receiveShadow = true;
  group.add(track);

  // Distance marker posts every 5m along range
  const markerGeo = new THREE.BoxGeometry(0.08, 0.04, 3.6);
  const postGeo = new THREE.CylinderGeometry(0.05, 0.06, 0.55, 12);
  const capGeo = new THREE.SphereGeometry(0.09, 12, 12);
  for (let dist = 5; dist <= 40; dist += 5) {
    const strip = new THREE.Mesh(markerGeo, mats.brushedSteel);
    strip.position.set(dist, 0.06, 0);
    group.add(strip);

    const post = new THREE.Mesh(postGeo, mats.anodizedAluminum);
    post.position.set(dist, 0.3, -1.9);
    post.castShadow = true;
    group.add(post);

    const cap = new THREE.Mesh(capGeo, dist % 10 === 0 ? mats.accentAmber : mats.accentCobalt);
    cap.position.set(dist, 0.62, -1.9);
    group.add(cap);
  }

  // Composite Pneumatic Cannon Platform (adjusts height with h0)
  const platformGroup = new THREE.Group();
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 2.2), mats.darkCastIron);
  basePlate.position.y = 0.11;
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  platformGroup.add(basePlate);

  const liftColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1, 20), mats.anodizedAluminum);
  liftColumn.position.y = 0.5;
  liftColumn.castShadow = true;
  platformGroup.add(liftColumn);

  const cannonHeadGroup = new THREE.Group();
  // Twin trunnion side brackets
  for (const side of [-0.46, 0.46]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.7, 0.14), mats.darkCastIron);
    cheek.position.set(0, 0.25, side);
    cheek.castShadow = true;
    cannonHeadGroup.add(cheek);
  }

  // Pivoting Barrel Assembly (brass barrel + muzzle collar + breech cap + pressure dial)
  const barrelPivot = new THREE.Group();
  barrelPivot.position.set(0, 0.35, 0);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.2, 24), mats.brass);
  barrel.rotation.z = -Math.PI / 2;
  barrel.position.x = 0.7;
  barrel.castShadow = true;
  barrelPivot.add(barrel);

  const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 12, 24), mats.copper);
  muzzleRing.rotation.y = Math.PI / 2;
  muzzleRing.position.x = 1.78;
  barrelPivot.add(muzzleRing);

  const breechCap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 18, 16), mats.darkCastIron);
  breechCap.position.x = -0.38;
  barrelPivot.add(breechCap);

  const trunnionAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.15, 16), mats.brushedSteel);
  trunnionAxle.rotation.x = Math.PI / 2;
  barrelPivot.add(trunnionAxle);

  cannonHeadGroup.add(barrelPivot);
  platformGroup.add(cannonHeadGroup);
  group.add(platformGroup);
  group.add(createContactShadowDisc(1.8, mats.shadowTex));

  // Ruler scale strip along launch deck
  const rulerTex = createRulerTexture(maxAnisotropy, '#1E293B', '#94A3B8', 40);
  const scaleStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 0.45),
    new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.7, metalness: 0.1 }),
  );
  scaleStrip.rotation.x = -Math.PI / 2;
  scaleStrip.position.set(20, 0.065, 1.65);
  group.add(scaleStrip);

  // Projectile Sphere (composite core + glowing equatorial tracer ring)
  const projectileGroup = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 24), mats.accentCrimson);
  ball.castShadow = true;
  projectileGroup.add(ball);
  const tracerBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.3, 0.035, 10, 24),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    }),
  );
  projectileGroup.add(tracerBand);
  group.add(projectileGroup);

  // Velocity vector arrow
  const velArrow = new THREE.ArrowHelper(
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 1, 0),
    2,
    0x38bdf8,
    0.45,
    0.24,
  );
  group.add(velArrow);

  // Landing marker flag
  const landingMarker = new THREE.Group();
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 10), mats.brushedSteel);
  flagPole.position.y = 0.75;
  landingMarker.add(flagPole);
  const flagBanner = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 0.05), mats.accentEmerald);
  flagBanner.position.set(0.42, 1.25, 0);
  landingMarker.add(flagBanner);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.46, 24), mats.accentEmerald);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.07;
  landingMarker.add(ring);
  landingMarker.visible = false;
  group.add(landingMarker);

  // 3D Parabolic Trajectory Glowing Ribbon
  const maxPts = 280;
  const ribbon = createRibbonTrail(maxPts, 0x60a5fa, mats.isSoftwareGl);
  group.add(ribbon.group);

  // Ground shadow projection beneath ball
  const ballShadow = createContactShadowDisc(0.55, mats.shadowTex, 0.065);
  group.add(ballShadow);

  const ghosts = createGhostTrailManager(group);

  return {
    group,
    update(state, params) {
      const h0 = Math.max(0.2, params.h0 ?? 1.5);
      const rad = ((params.angle ?? 48) * Math.PI) / 180;

      liftColumn.scale.y = Math.max(0.2, h0);
      liftColumn.position.y = 0.2 + h0 / 2;
      cannonHeadGroup.position.y = Math.max(0.2, h0) - 0.15;
      barrelPivot.rotation.z = rad;

      const py = Math.max(0.28, state.pos.y + 0.28);
      projectileGroup.position.set(state.pos.x, py, 0);
      projectileGroup.rotation.z -= 0.08;
      ballShadow.position.x = state.pos.x;
      const heightFade = Math.max(0.15, 1 - state.pos.y / 25);
      (ballShadow.material as THREE.MeshBasicMaterial).opacity = heightFade * 0.65;

      const speed = Math.hypot(state.vel.x, state.vel.y);
      if (speed > 0.2 && !state.landed) {
        velArrow.visible = true;
        velArrow.position.set(state.pos.x, py, 0);
        _v1.set(state.vel.x, state.vel.y, 0).normalize();
        velArrow.setDirection(_v1);
        velArrow.setLength(Math.min(4.5, speed * 0.16), 0.45, 0.22);
      } else {
        velArrow.visible = false;
      }

      if (state.landed) {
        landingMarker.visible = true;
        landingMarker.position.set(state.pos.x, 0.05, 0);
      } else {
        landingMarker.visible = false;
      }

      ribbon.update(
        state.trail.map((p) => ({ x: p.x, y: Math.max(0.12, p.y + 0.28), z: p.z })),
      );
    },
    setOverlayOptions({ showRuler }) {
      if (typeof showRuler === 'boolean') scaleStrip.visible = showRuler;
    },
    captureGhostTrail: () => ghosts.captureFromLine(ribbon.primaryLine),
    clearGhostTrails: () => ghosts.clear(),
    getDragHandles: () => [
      {
        object: barrel,
        cursor: 'grab',
        hint: '拖动炮管调整发射仰角',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDrag(worldPoint) {
          barrelPivot.getWorldPosition(_pivotWorld);
          const dx = Math.max(0.1, worldPoint.x - _pivotWorld.x);
          const dy = worldPoint.y - _pivotWorld.y;
          const deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
          return { angle: Math.max(10, Math.min(85, deg)) };
        },
      },
    ],
  };
}

// 2. LEVER & BALANCE EQUILIBRIUM APPARATUS (Elementary School)
export function buildLeverApparatus(
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): ApparatusHandle {
  const group = new THREE.Group();

  // Cast-iron stepped pedestal base
  const baseLower = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.26, 2.2), mats.darkCastIron);
  baseLower.position.y = 0.13;
  baseLower.castShadow = true;
  baseLower.receiveShadow = true;
  group.add(baseLower);

  const baseUpper = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 1.6), mats.anodizedAluminum);
  baseUpper.position.y = 0.38;
  baseUpper.castShadow = true;
  group.add(baseUpper);

  // Fulcrum column + triangular steel knife-edge prism
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 2.1, 20), mats.brushedSteel);
  pillar.position.y = 1.5;
  pillar.castShadow = true;
  group.add(pillar);

  const prismShape = new THREE.Shape();
  prismShape.moveTo(-0.4, 0);
  prismShape.lineTo(0.4, 0);
  prismShape.lineTo(0, 0.55);
  prismShape.closePath();
  const prismGeo = new THREE.ExtrudeGeometry(prismShape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
  });
  prismGeo.center();
  const prism = new THREE.Mesh(prismGeo, mats.brass);
  prism.position.y = 2.7;
  prism.castShadow = true;
  group.add(prism);

  // Reference level indicator arc behind pivot
  const arcGeo = new THREE.TorusGeometry(1.15, 0.035, 10, 32, Math.PI * 0.45);
  const arc = new THREE.Mesh(arcGeo, mats.brushedSteel);
  arc.position.set(0, 2.95, -0.45);
  arc.rotation.z = Math.PI * 0.275;
  group.add(arc);

  group.add(createContactShadowDisc(2.8, mats.shadowTex));

  // Pivoting Beam Group
  const beamGroup = new THREE.Group();
  beamGroup.position.set(0, 2.98, 0);

  const rulerTex = createRulerTexture(maxAnisotropy, '#9A6B46', '#FFFBEB', 40);
  const beamMat = new THREE.MeshStandardMaterial({
    map: rulerTex,
    roughness: 0.58,
    metalness: 0.08,
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.24, 0.46), beamMat);
  beam.castShadow = true;
  beam.receiveShadow = true;
  beamGroup.add(beam);

  // Brass end caps on beam
  for (const sx of [-4.85, 4.85]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.52), mats.brass);
    cap.position.x = sx;
    beamGroup.add(cap);
  }

  // Central pointer needle
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.06, 1.1, 12), mats.accentCrimson);
  pointer.position.set(0, 0.62, -0.42);
  beamGroup.add(pointer);

  // Left & Right Hanging Weight Assemblies
  const createHanger = (accentMat: THREE.Material) => {
    const hanger = new THREE.Group();
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.58), mats.brass);
    hanger.add(collar);
    const hook = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 10), mats.brushedSteel);
    rod.position.y = -0.55;
    hook.add(rod);
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.42, 0.09, 24), mats.brass);
    tray.position.y = -1.0;
    tray.castShadow = true;
    hook.add(tray);
    const weightCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.65, 24), accentMat);
    weightCylinder.position.y = -0.65;
    weightCylinder.castShadow = true;
    hook.add(weightCylinder);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), mats.brass);
    knob.position.y = -0.25;
    hook.add(knob);
    hanger.add(hook);
    return { hanger, hook, weightCylinder, knob };
  };

  const leftHanger = createHanger(mats.accentCobalt);
  const rightHanger = createHanger(mats.accentEmerald);
  beamGroup.add(leftHanger.hanger);
  beamGroup.add(rightHanger.hanger);

  group.add(beamGroup);

  return {
    group,
    update(state, params) {
      const l1 = params.l1 ?? 2.5;
      const l2 = params.l2 ?? 3.3;
      const m1 = params.m1 ?? 2.0;
      const m2 = params.m2 ?? 1.5;

      beamGroup.rotation.z = state.angle;

      // Position hangers along scaled 4.5m -> 4.4 units beam
      leftHanger.hanger.position.x = -l1 * 0.96;
      rightHanger.hanger.position.x = l2 * 0.96;

      // Keep hanging weights strictly vertical under gravity!
      leftHanger.hook.rotation.z = -state.angle;
      rightHanger.hook.rotation.z = -state.angle;

      const s1 = 0.55 + m1 * 0.22;
      leftHanger.weightCylinder.scale.set(0.85 + m1 * 0.05, s1, 0.85 + m1 * 0.05);
      leftHanger.weightCylinder.position.y = -0.95 + (0.65 * s1) / 2;
      leftHanger.knob.position.y = -0.95 + 0.65 * s1 + 0.08;

      const s2 = 0.55 + m2 * 0.22;
      rightHanger.weightCylinder.scale.set(0.85 + m2 * 0.05, s2, 0.85 + m2 * 0.05);
      rightHanger.weightCylinder.position.y = -0.95 + (0.65 * s2) / 2;
      rightHanger.knob.position.y = -0.95 + 0.65 * s2 + 0.08;
    },
    getDragHandles: () => [
      {
        object: leftHanger.hanger,
        cursor: 'grab',
        hint: '左右拖动调节左侧力臂 L₁',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDrag(worldPoint) {
          const val = Math.round(Math.max(0.5, Math.min(4.5, -worldPoint.x / 0.96)) * 10) / 10;
          return { l1: val };
        },
      },
      {
        object: rightHanger.hanger,
        cursor: 'grab',
        hint: '左右拖动调节右侧力臂 L₂',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDrag(worldPoint) {
          const val = Math.round(Math.max(0.5, Math.min(4.5, worldPoint.x / 0.96)) * 10) / 10;
          return { l2: val };
        },
      },
    ],
  };
}

// 3. BUOYANCY & ARCHIMEDES TANK APPARATUS (Elementary School)
export function buildBuoyancyApparatus(
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): ApparatusHandle {
  const group = new THREE.Group();

  // Stainless steel base plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 4.2), mats.darkCastIron);
  base.position.y = 0.08;
  base.receiveShadow = true;
  group.add(base);

  // Tank metal corner mullions (4 pillars + top & bottom frame)
  const tankW = 3.2;
  const tankH = 4.0;
  for (const sx of [-tankW / 2, tankW / 2]) {
    for (const sz of [-tankW / 2, tankW / 2]) {
      const mullion = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, tankH, 0.1),
        mats.anodizedAluminum,
      );
      mullion.position.set(sx, tankH / 2 + 0.16, sz);
      mullion.castShadow = true;
      group.add(mullion);
    }
  }
  const topRim = new THREE.Mesh(
    new THREE.BoxGeometry(tankW + 0.12, 0.08, tankW + 0.12),
    mats.anodizedAluminum,
  );
  topRim.position.y = tankH + 0.16;
  // Use 4 separate rim bars so top is open!
  topRim.visible = false;
  for (const s of [-1, 1]) {
    const barX = new THREE.Mesh(new THREE.BoxGeometry(tankW + 0.14, 0.09, 0.1), mats.brushedSteel);
    barX.position.set(0, tankH + 0.16, (s * tankW) / 2);
    group.add(barX);
    const barZ = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, tankW + 0.14), mats.brushedSteel);
    barZ.position.set((s * tankW) / 2, tankH + 0.16, 0);
    group.add(barZ);
  }

  // Graduated vertical ruler on right front corner
  const rulerTex = createRulerTexture(maxAnisotropy, '#0F172A', '#E2E8F0', 20);
  const scalePlate = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 0.32),
    new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.4 }),
  );
  scalePlate.rotation.z = Math.PI / 2;
  scalePlate.position.set(tankW / 2 + 0.07, 2.1, tankW / 2 - 0.1);
  group.add(scalePlate);

  // Transparent glass walls (renderOrder = 3 so interior block & water stay crystal clear)
  const wallGeo = new THREE.PlaneGeometry(tankW - 0.06, tankH - 0.06);
  const wallOffsets: Array<[number, number, number, number]> = [
    [0, tankH / 2 + 0.16, tankW / 2, 0],
    [0, tankH / 2 + 0.16, -tankW / 2, Math.PI],
    [tankW / 2, tankH / 2 + 0.16, 0, Math.PI / 2],
    [-tankW / 2, tankH / 2 + 0.16, 0, -Math.PI / 2],
  ];
  for (const [x, y, z, ry] of wallOffsets) {
    const w = new THREE.Mesh(wallGeo, mats.glassPanel);
    w.position.set(x, y, z);
    w.rotation.y = ry;
    w.renderOrder = 3;
    group.add(w);
  }

  // Dynamic Fluid Volume
  const fluidMat = new THREE.MeshStandardMaterial({
    color: 0x0ea5e9,
    transparent: true,
    opacity: 0.36,
    roughness: 0.12,
    metalness: 0.15,
    depthWrite: false,
  });
  const fluidMesh = new THREE.Mesh(new THREE.BoxGeometry(tankW - 0.14, 1, tankW - 0.14), fluidMat);
  fluidMesh.renderOrder = 2;
  group.add(fluidMesh);

  // Surface meniscus highlight plane
  const surfaceMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.48,
    roughness: 0.08,
    metalness: 0.3,
    depthWrite: false,
  });
  const surfacePlane = new THREE.Mesh(new THREE.PlaneGeometry(tankW - 0.14, tankW - 0.14), surfaceMat);
  surfacePlane.rotation.x = -Math.PI / 2;
  surfacePlane.renderOrder = 2;
  group.add(surfacePlane);

  // Overhead support arm + spring gauge housing
  const standPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.4, 16), mats.brushedSteel);
  standPost.position.set(-2.3, 2.75, 0);
  standPost.castShadow = true;
  group.add(standPost);
  const standArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.45, 14), mats.brushedSteel);
  standArm.rotation.z = Math.PI / 2;
  standArm.position.set(-1.1, 5.35, 0);
  group.add(standArm);
  const gaugeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.72, 20), mats.brass);
  gaugeBody.position.set(0, 4.98, 0);
  group.add(gaugeBody);

  // Composite Test Block (inner core + beveled metal edge frame + top lifting eye)
  const blockGroup = new THREE.Group();
  const blockMat = new THREE.MeshStandardMaterial({
    color: 0xb47b47,
    roughness: 0.65,
    metalness: 0.12,
  });
  const blockBody = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), blockMat);
  blockBody.castShadow = true;
  blockBody.receiveShadow = true;
  blockGroup.add(blockBody);
  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 10, 20), mats.brass);
  eyeRing.position.y = 0.56;
  blockGroup.add(eyeRing);
  group.add(blockGroup);

  // Force Vectors: Upward Buoyancy (Sky Blue) & Downward Gravity (Crimson)
  const buoyArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 2, 0),
    1.5,
    0x38bdf8,
    0.35,
    0.18,
  );
  const weightArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(0, 2, 0),
    1.5,
    0xf87171,
    0.35,
    0.18,
  );
  group.add(buoyArrow);
  group.add(weightArrow);

  group.add(createContactShadowDisc(2.9, mats.shadowTex));

  return {
    group,
    update(state, params) {
      const rhoObj = params.rhoObj ?? 650;
      const rhoFluid = params.rhoFluid ?? 1000;
      const volumeL = params.volume ?? 1.5;
      const g = params.g ?? 9.8;
      const side = getBuoyancyBlockSize(volumeL);

      blockGroup.scale.set(side, side, side);
      blockGroup.position.set(0, state.blockY + 0.16, 0);

      // Material shifts realistically with density (wood -> ice -> aluminum -> iron)
      if (rhoObj < 800) {
        blockMat.color.setHex(0xb87b48);
        blockMat.metalness = 0.06;
        blockMat.roughness = 0.72;
      } else if (rhoObj < 1100) {
        blockMat.color.setHex(0xcbe8f6);
        blockMat.metalness = 0.12;
        blockMat.roughness = 0.22;
      } else if (rhoObj < 3500) {
        blockMat.color.setHex(0xcbd5e1);
        blockMat.metalness = 0.82;
        blockMat.roughness = 0.28;
      } else {
        blockMat.color.setHex(0x475569);
        blockMat.metalness = 0.88;
        blockMat.roughness = 0.36;
      }

      // Fluid color shifts subtly (oil amber / water azure / mercury silver)
      if (rhoFluid < 920) {
        fluidMat.color.setHex(0xeab308);
        surfaceMat.color.setHex(0xfde047);
        fluidMat.opacity = 0.34;
        fluidMat.metalness = 0.1;
      } else if (rhoFluid > 6000) {
        fluidMat.color.setHex(0xcbd5e1);
        surfaceMat.color.setHex(0xe2e8f0);
        fluidMat.opacity = 0.72;
        fluidMat.metalness = 0.92;
      } else {
        fluidMat.color.setHex(0x0ea5e9);
        surfaceMat.color.setHex(0x38bdf8);
        fluidMat.opacity = 0.35;
        fluidMat.metalness = 0.12;
      }

      // Displaced water level rise
      const subRatio = Math.max(0, Math.min(1, (WATER_SURFACE_Y - (state.blockY - side / 2)) / side));
      const displacedRise = subRatio * volumeL * 0.08;
      const waterH = WATER_SURFACE_Y + displacedRise;
      fluidMesh.scale.y = waterH;
      fluidMesh.position.y = 0.16 + waterH / 2;
      surfacePlane.position.y = 0.16 + waterH + 0.01;

      const volM3 = volumeL / 1000;
      const fB = rhoFluid * g * volM3 * subRatio;
      const fG = rhoObj * g * volM3;
      const scaleForce = (f: number) => Math.min(2.2, Math.max(0.25, Math.log10(f + 1) * 0.95));

      buoyArrow.visible = fB > 0.1;
      buoyArrow.position.set(side * 0.55 + 0.22, state.blockY + 0.16, 0);
      buoyArrow.setLength(scaleForce(fB), 0.3, 0.16);

      weightArrow.position.set(-(side * 0.55 + 0.22), state.blockY + 0.16, 0);
      weightArrow.setLength(scaleForce(fG), 0.3, 0.16);
    },
    setOverlayOptions({ showRuler }) {
      if (typeof showRuler === 'boolean') scalePlate.visible = showRuler;
    },
    getDragHandles: () => [
      {
        object: blockGroup,
        cursor: 'grab',
        hint: '上下拖动实验物块浸入或提起释放',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDragState(worldPoint, state) {
          const nextY = Math.max(0.55, Math.min(4.2, worldPoint.y - 0.16));
          return {
            ...state,
            blockY: nextY,
            blockVy: 0,
            statusText: '手动托举物块',
            statusLevel: 'caution',
          };
        },
      },
    ],
  };
}

// 4. DAMPED & DRIVEN HARMONIC OSCILLATOR RIG (University Physics)
export function buildOscillatorApparatus(
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): ApparatusHandle {
  const group = new THREE.Group();

  // Heavy machined base
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.28, 2.8), mats.darkCastIron);
  base.position.y = 0.14;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Twin vertical precision guide pillars
  for (const sx of [-1.75, 1.75]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 5.2, 20), mats.brushedSteel);
    col.position.set(sx, 2.85, 0);
    col.castShadow = true;
    group.add(col);
  }

  // Top crossbeam
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.3, 0.85), mats.anodizedAluminum);
  topBeam.position.set(0, 5.45, 0);
  topBeam.castShadow = true;
  group.add(topBeam);

  // Vertical displacement scale ruler alongside left pillar
  const rulerTex = createRulerTexture(maxAnisotropy, '#1E293B', '#E2E8F0', 30);
  const ruler = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 0.38),
    new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.45 }),
  );
  ruler.rotation.z = Math.PI / 2;
  ruler.position.set(-1.32, 2.75, 0.12);
  group.add(ruler);

  // Eccentric Motor Drive Wheel on Top Beam
  const driveHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.32, 24), mats.darkCastIron);
  driveHousing.rotation.x = Math.PI / 2;
  driveHousing.position.set(0, 5.45, 0.48);
  group.add(driveHousing);

  const flywheel = new THREE.Group();
  flywheel.position.set(0, 5.45, 0.7);
  const wheelDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 24), mats.brass);
  wheelDisc.rotation.x = Math.PI / 2;
  flywheel.add(wheelDisc);
  const crankPin = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 12), mats.accentCrimson);
  crankPin.rotation.x = Math.PI / 2;
  crankPin.position.set(0.24, 0, 0.08);
  flywheel.add(crankPin);
  group.add(flywheel);

  // Dynamic Helical Coil Spring built with instanced tilted torus rings / connected helical tube
  // Build unit helical TubeGeometry from y = 0 to y = -1 and scale smoothly in Y!
  const springPts: THREE.Vector3[] = [];
  const turns = 11;
  const segments = 140;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = t * turns * Math.PI * 2;
    const r = i < 4 || i > segments - 4 ? 0.04 : 0.34;
    springPts.push(new THREE.Vector3(Math.cos(angle) * r, -t, Math.sin(angle) * r));
  }
  const springCurve = new THREE.CatmullRomCurve3(springPts);
  const springGeo = new THREE.TubeGeometry(springCurve, 130, 0.036, 8, false);
  const springMesh = new THREE.Mesh(springGeo, mats.brushedSteel);
  springMesh.castShadow = true;
  group.add(springMesh);

  // Slotted Brass Mass Bob Assembly
  const massGroup = new THREE.Group();
  const massBody = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.72, 28), mats.brass);
  massBody.castShadow = true;
  massGroup.add(massBody);
  const accentBand = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.14, 28), mats.accentCobalt);
  massGroup.add(accentBand);
  const pointerBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.06), mats.accentCrimson);
  pointerBar.position.set(-0.68, 0, 0.12);
  massGroup.add(pointerBar);
  group.add(massGroup);

  // Bottom Viscous Oil Damper Dashpot Cylinder
  const dashpotGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 1.4, 24), mats.glassPanel);
  dashpotGlass.position.set(0, 0.98, 0);
  dashpotGlass.renderOrder = 3;
  group.add(dashpotGlass);
  const oilMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    transparent: true,
    opacity: 0.45,
    roughness: 0.15,
    depthWrite: false,
  });
  const oilFill = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.05, 22), oilMat);
  oilFill.position.set(0, 0.82, 0);
  oilFill.renderOrder = 2;
  group.add(oilFill);

  const pistonRod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.8, 12), mats.brushedSteel);
  group.add(pistonRod);
  const pistonDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.09, 20), mats.copper);
  group.add(pistonDisc);

  // Velocity vector arrow
  const velArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0.95, 2.75, 0),
    1.0,
    0x10b981,
    0.26,
    0.15,
  );
  group.add(velArrow);

  group.add(createContactShadowDisc(2.8, mats.shadowTex));

  return {
    group,
    update(state, params) {
      const f0 = params.f0 ?? 5.0;
      const mass = params.mass ?? 1.5;
      const driveOffset = f0 > 0.05 ? Math.cos(state.drivePhase) * Math.min(0.28, f0 * 0.025) : 0;
      const topAnchorY = 5.25 + driveOffset;
      const eqY = 2.85;
      const bobY = Math.max(1.65, Math.min(4.25, eqY + state.disp * 0.55));

      flywheel.rotation.z = -state.drivePhase;
      const massScale = 0.8 + mass * 0.12;
      massGroup.scale.set(massScale, 0.85 + mass * 0.1, massScale);
      massGroup.position.set(0, bobY, 0);

      const springLen = Math.max(0.45, topAnchorY - (bobY + 0.36 * (0.85 + mass * 0.1)));
      springMesh.position.set(0, topAnchorY, 0);
      springMesh.scale.set(1, springLen, 1);

      const pistonY = Math.max(0.45, Math.min(1.48, bobY - 1.65));
      pistonDisc.position.set(0, pistonY, 0);
      pistonRod.scale.y = Math.max(0.2, (bobY - pistonY) / 1.8);
      pistonRod.position.set(0, (bobY + pistonY) / 2, 0);

      if (Math.abs(state.oscVel) > 0.08) {
        velArrow.visible = true;
        velArrow.position.set(0.95, bobY, 0);
        _v2.set(0, Math.sign(state.oscVel), 0);
        velArrow.setDirection(_v2);
        velArrow.setLength(Math.min(1.8, Math.abs(state.oscVel) * 0.25 + 0.2), 0.28, 0.15);
      } else {
        velArrow.visible = false;
      }
    },
    setOverlayOptions({ showRuler }) {
      if (typeof showRuler === 'boolean') ruler.visible = showRuler;
    },
    getDragHandles: () => [
      {
        object: massGroup,
        cursor: 'grab',
        hint: '上下拖动振子改变初始位移',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDragState(worldPoint, state) {
          const disp = Math.max(-2.2, Math.min(2.2, (worldPoint.y - 2.85) / 0.55));
          return {
            ...state,
            disp,
            oscVel: 0,
            statusText: '手动拉伸起振',
            statusLevel: 'caution',
          };
        },
      },
    ],
  };
}
