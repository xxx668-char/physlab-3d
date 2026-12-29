import * as THREE from 'three';
import type { ApparatusHandle } from '../experiments/types';
import { ParamValues, SimState } from '../physics/types';
import {
  createContactShadowDisc,
  createGhostTrailManager,
  createRibbonTrail,
  createRulerTexture,
  SharedLabMaterials,
} from './materials';
import { createFluxPulseMaterial, createWaveInterferenceShaderMaterial } from './shaders';

const _dir = new THREE.Vector3();
const _tmp = new THREE.Vector3();
const _color = new THREE.Color();

function wavelengthToRgb(nm: number): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm >= 380 && nm < 440) {
    r = -(nm - 440) / 60;
    b = 1;
  } else if (nm >= 440 && nm < 490) {
    g = (nm - 440) / 50;
    b = 1;
  } else if (nm >= 490 && nm < 510) {
    g = 1;
    b = -(nm - 510) / 20;
  } else if (nm >= 510 && nm < 580) {
    r = (nm - 510) / 70;
    g = 1;
  } else if (nm >= 580 && nm < 645) {
    r = 1;
    g = -(nm - 645) / 65;
  } else if (nm >= 645 && nm <= 700) {
    r = 1;
  }
  return [
    Math.round(Math.max(0, Math.min(1, r)) * 255),
    Math.round(Math.max(0, Math.min(1, g)) * 255),
    Math.round(Math.max(0, Math.min(1, b)) * 255),
  ];
}

function createBidirectionalDialTexture(
  maxAnisotropy: number,
  label: string,
  unit: string,
  maxAbs: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size * 0.72;
  const r = size * 0.44;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  for (let i = -5; i <= 5; i++) {
    const frac = (i + 5) / 10;
    const a = Math.PI * (1.15 + 0.7 * frac);
    const inner = i % 5 === 0 || i === 0 ? r - 16 : r - 9;
    ctx.strokeStyle = i === 0 ? '#1D4ED8' : Math.abs(i) === 5 ? '#DC2626' : '#0F172A';
    ctx.lineWidth = i === 0 ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
  }

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy - 22);

  ctx.fillStyle = '#475569';
  ctx.font = '18px monospace';
  ctx.fillText(`-${maxAbs}..0..+${maxAbs}${unit}`, cx, cy + 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

// 9. SINGLE & CHAOTIC DOUBLE PENDULUM (High School Mechanics)
export function buildPendulumApparatus(mats: SharedLabMaterials): ApparatusHandle {
  const group = new THREE.Group();
  const pivotY = 6.2;

  // Heavy Cast-Iron Base & Twin Gantry Columns
  const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 2.6), mats.darkCastIron);
  base.position.y = 0.14;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  for (const sx of [-2.2, 2.2]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.1, 18), mats.anodizedAluminum);
    col.position.set(sx, 3.2, -0.5);
    col.castShadow = true;
    group.add(col);
  }
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.28, 0.9), mats.darkCastIron);
  topBar.position.set(0, pivotY + 0.15, -0.25);
  topBar.castShadow = true;
  group.add(topBar);

  const pivotHub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.68, 20), mats.brass);
  pivotHub.rotation.x = Math.PI / 2;
  pivotHub.position.set(0, pivotY, 0);
  group.add(pivotHub);

  // Subtle vertical reference plumb line
  const plumbGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, pivotY, -0.05),
    new THREE.Vector3(0, 0.4, -0.05),
  ]);
  group.add(
    new THREE.Line(
      plumbGeo,
      new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.45 }),
    ),
  );

  // Rod 1 & Bob 1
  const rod1 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 12), mats.brushedSteel);
  rod1.castShadow = true;
  group.add(rod1);

  const bob1 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), mats.brass);
  bob1.castShadow = true;
  group.add(bob1);

  // Rod 2 & Bob 2 (Double Pendulum Mode)
  const rod2 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 12), mats.anodizedAluminum);
  rod2.castShadow = true;
  group.add(rod2);

  const bob2 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 24), mats.accentCobalt);
  bob2.castShadow = true;
  group.add(bob2);

  // Velocity vector at tip bob
  const velArrow = new THREE.ArrowHelper(
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 3, 0),
    1.2,
    0x10b981,
    0.3,
    0.16,
  );
  group.add(velArrow);

  // Trajectory glowing ribbon
  const maxPts = 280;
  const ribbon = createRibbonTrail(maxPts, 0x38bdf8, mats.isSoftwareGl);
  group.add(ribbon.group);

  group.add(createContactShadowDisc(3.2, mats.shadowTex));
  const ghosts = createGhostTrailManager(group);

  const placeRod = (rod: THREE.Mesh, x0: number, y0: number, x1: number, y1: number) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.max(0.05, Math.hypot(dx, dy));
    rod.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
    rod.scale.set(1, len, 1);
    rod.rotation.z = Math.atan2(dx, -dy);
  };

  return {
    group,
    update(state, params) {
      const mode = Math.round(params.mode ?? 1);
      const l1 = (params.l1 ?? 2.0) * 0.9;
      const l2 = (params.l2 ?? 1.8) * 0.9;
      const m1 = params.m1 ?? 1.5;
      const m2 = params.m2 ?? 1.5;
      const ext = (state.extras ?? {}) as {
        theta1?: number;
        theta2?: number;
      };
      const t1 = ext.theta1 ?? ((params.theta1Deg ?? 115) * Math.PI) / 180;
      const t2 = ext.theta2 ?? t1 * 0.65;

      const x1 = l1 * Math.sin(t1);
      const y1 = pivotY - l1 * Math.cos(t1);
      placeRod(rod1, 0, pivotY, x1, y1);
      bob1.position.set(x1, y1, 0);
      bob1.scale.setScalar(0.75 + Math.cbrt(m1) * 0.28);

      const isDouble = mode >= 1;
      rod2.visible = isDouble;
      bob2.visible = isDouble;
      let tipX = x1;
      let tipY = y1;
      if (isDouble) {
        const x2 = x1 + l2 * Math.sin(t2);
        const y2 = y1 - l2 * Math.cos(t2);
        placeRod(rod2, x1, y1, x2, y2);
        bob2.position.set(x2, y2, 0);
        bob2.scale.setScalar(0.75 + Math.cbrt(m2) * 0.28);
        tipX = x2;
        tipY = y2;
      }

      const vLen = Math.hypot(state.vel.x, state.vel.y);
      if (vLen > 0.15) {
        velArrow.visible = true;
        velArrow.position.set(tipX, tipY, 0.22);
        _dir.set(state.vel.x, state.vel.y, 0).normalize();
        velArrow.setDirection(_dir);
        velArrow.setLength(Math.min(2.2, vLen * 0.22), 0.3, 0.15);
      } else {
        velArrow.visible = false;
      }

      ribbon.update(
        state.trail.map((p) => ({ x: p.x * 0.9, y: pivotY + p.y * 0.9, z: 0.04 })),
      );
    },
    captureGhostTrail: () => ghosts.captureFromLine(ribbon.primaryLine),
    clearGhostTrails: () => ghosts.clear(),
    getDragHandles: () => [
      {
        object: bob1,
        cursor: 'grab',
        hint: '拖动上摆球设定初始释放角度',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDrag(worldPoint) {
          const dx = worldPoint.x;
          const dy = worldPoint.y - pivotY;
          const deg = Math.round((Math.atan2(dx, -dy) * 180) / Math.PI);
          return { theta1Deg: Math.max(-150, Math.min(150, deg)) };
        },
      },
    ],
  };
}

// 10. COLLISION & MOMENTUM CONSERVATION TABLE (High School Mechanics)
export function buildCollisionApparatus(
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): ApparatusHandle {
  const group = new THREE.Group();

  // Glass-topped precision air-track table
  const tableFrame = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.38, 6.2), mats.darkCastIron);
  tableFrame.position.y = 0.19;
  tableFrame.receiveShadow = true;
  tableFrame.castShadow = true;
  group.add(tableFrame);

  const trackSurface = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 0.08, 5.6),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.25 }),
  );
  trackSurface.position.y = 0.42;
  trackSurface.receiveShadow = true;
  group.add(trackSurface);

  // Side guide rails
  for (const sz of [-2.85, 2.85]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(11.9, 0.34, 0.18), mats.anodizedAluminum);
    rail.position.set(0, 0.52, sz);
    group.add(rail);
  }

  const rulerTex = createRulerTexture(maxAnisotropy, '#0F172A', '#93C5FD', 24);
  const ruler = new THREE.Mesh(
    new THREE.PlaneGeometry(11.2, 0.42),
    new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.45 }),
  );
  ruler.rotation.x = -Math.PI / 2;
  ruler.position.set(0, 0.47, 2.45);
  group.add(ruler);

  // Two colliding metallic spheres
  const ball1 = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 24), mats.accentCobalt);
  ball1.castShadow = true;
  group.add(ball1);

  const ball2 = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 24), mats.accentCrimson);
  ball2.castShadow = true;
  group.add(ball2);

  // Center-of-mass beacon
  const comBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), mats.accentAmber);
  group.add(comBeacon);

  // Velocity vector arrows
  const v1Arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 1.2, 0x60a5fa, 0.3, 0.16);
  const v2Arrow = new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(), 1.2, 0xf87171, 0.3, 0.16);
  group.add(v1Arrow);
  group.add(v2Arrow);

  const maxPts = 220;
  const makeTrail = (color: number) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxPts * 3), 3));
    geo.setDrawRange(0, 0);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color }));
    group.add(line);
    return { geo, line };
  };
  const trail1 = makeTrail(0x60a5fa);
  const trail2 = makeTrail(0xfb7185);

  const ghosts1 = createGhostTrailManager(group);
  const ghosts2 = createGhostTrailManager(group);
  group.add(createContactShadowDisc(6.2, mats.shadowTex));

  return {
    group,
    update(state, params) {
      const m1 = params.m1 ?? 2.0;
      const m2 = params.m2 ?? 3.0;
      const r1 = 0.35 * Math.cbrt(m1);
      const r2 = 0.35 * Math.cbrt(m2);
      const ext = (state.extras ?? {}) as {
        x1?: number;
        z1?: number;
        vx1?: number;
        vz1?: number;
        x2?: number;
        z2?: number;
        vx2?: number;
        vz2?: number;
        trail1?: Array<{ x: number; z: number }>;
        trail2?: Array<{ x: number; z: number }>;
      };

      const x1 = ext.x1 ?? -4.2;
      const z1 = ext.z1 ?? 0;
      const vx1 = ext.vx1 ?? 0;
      const vz1 = ext.vz1 ?? 0;
      const x2 = ext.x2 ?? 4.2;
      const z2 = ext.z2 ?? 0;
      const vx2 = ext.vx2 ?? 0;
      const vz2 = ext.vz2 ?? 0;

      const surfaceY = 0.46;
      ball1.scale.setScalar(r1);
      ball1.position.set(x1, surfaceY + r1, z1);
      ball2.scale.setScalar(r2);
      ball2.position.set(x2, surfaceY + r2, z2);

      const cx = (m1 * x1 + m2 * x2) / (m1 + m2);
      const cz = (m1 * z1 + m2 * z2) / (m1 + m2);
      comBeacon.position.set(cx, surfaceY + 0.22, cz);

      const sp1 = Math.hypot(vx1, vz1);
      if (sp1 > 0.1) {
        v1Arrow.visible = true;
        v1Arrow.position.set(x1, surfaceY + r1 + 0.1, z1);
        _dir.set(vx1, 0, vz1).normalize();
        v1Arrow.setDirection(_dir);
        v1Arrow.setLength(Math.min(2.6, sp1 * 0.26), 0.3, 0.16);
      } else {
        v1Arrow.visible = false;
      }

      const sp2 = Math.hypot(vx2, vz2);
      if (sp2 > 0.1) {
        v2Arrow.visible = true;
        v2Arrow.position.set(x2, surfaceY + r2 + 0.1, z2);
        _dir.set(vx2, 0, vz2).normalize();
        v2Arrow.setDirection(_dir);
        v2Arrow.setLength(Math.min(2.6, sp2 * 0.26), 0.3, 0.16);
      } else {
        v2Arrow.visible = false;
      }

      const fillTrail = (
        geo: THREE.BufferGeometry,
        pts: Array<{ x: number; z: number }> | undefined,
      ) => {
        const arr = pts ?? [];
        const attr = geo.getAttribute('position') as THREE.BufferAttribute;
        const count = Math.min(arr.length, maxPts);
        for (let i = 0; i < count; i++) {
          attr.setXYZ(i, arr[i].x, surfaceY + 0.05, arr[i].z);
        }
        attr.needsUpdate = true;
        geo.setDrawRange(0, count);
      };
      fillTrail(trail1.geo, ext.trail1);
      fillTrail(trail2.geo, ext.trail2);
    },
    setOverlayOptions({ showRuler }) {
      if (typeof showRuler === 'boolean') ruler.visible = showRuler;
    },
    captureGhostTrail() {
      const a = ghosts1.captureFromLine(trail1.line);
      const b = ghosts2.captureFromLine(trail2.line);
      return a || b;
    },
    clearGhostTrails() {
      ghosts1.clear();
      ghosts2.clear();
    },
    getDragHandles: () => [
      {
        object: ball2,
        cursor: 'grab',
        hint: '前后拖动 B 球调节二维碰撞偏心距 b',
        dragPlaneNormal: new THREE.Vector3(0, 1, 0),
        onDrag(worldPoint) {
          const b = Math.round(Math.max(0, Math.min(0.75, Math.abs(worldPoint.z))) * 20) / 20;
          return { impactOffset: b };
        },
      },
    ],
  };
}

// 11. INCLINED PLANE & FRICTION BENCH (Middle School Mechanics)
export function buildInclineApparatus(
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): ApparatusHandle {
  const group = new THREE.Group();
  const rampLen = 8.0;

  // Heavy floor base plate
  const base = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.24, 3.6), mats.darkCastIron);
  base.position.set(0, 0.12, 0);
  base.receiveShadow = true;
  group.add(base);

  // Hinged ramp pivot at right bottom edge (x = +4.0, y = 0.24)
  const hingePivot = new THREE.Group();
  hingePivot.position.set(4.0, 0.24, 0);

  const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.22, 2.2), mats.walnutWood);
  rampDeck.position.set(-rampLen / 2, 0.11, 0);
  rampDeck.castShadow = true;
  rampDeck.receiveShadow = true;
  hingePivot.add(rampDeck);

  const rulerTex = createRulerTexture(maxAnisotropy, '#1E293B', '#E2E8F0', 16);
  const rampRuler = new THREE.Mesh(
    new THREE.PlaneGeometry(rampLen - 0.2, 0.3),
    new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.45 }),
  );
  rampRuler.position.set(-rampLen / 2, 0.12, 1.11);
  hingePivot.add(rampRuler);

  // Bottom stopper bumper
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.55, 2.2), mats.darkCastIron);
  bumper.position.set(0.08, 0.32, 0);
  hingePivot.add(bumper);

  // Sliding Brass Block
  const block = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 1.05), mats.brass);
  block.castShadow = true;
  hingePivot.add(block);

  // Force arrows anchored to block
  const fNormal = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 1.2, 0x38bdf8, 0.28, 0.15);
  const fFriction = new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(), 1.0, 0xf59e0b, 0.28, 0.15);
  const fParallel = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 1.0, 0x10b981, 0.28, 0.15);
  hingePivot.add(fNormal);
  hingePivot.add(fFriction);
  hingePivot.add(fParallel);

  group.add(hingePivot);

  // World-vertical Gravity Arrow
  const fGravity = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 1.5, 0xf87171, 0.3, 0.16);
  group.add(fGravity);

  // Adjustable vertical support prop strut under high end
  const supportStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1, 14), mats.brushedSteel);
  supportStrut.castShadow = true;
  group.add(supportStrut);

  group.add(createContactShadowDisc(5.2, mats.shadowTex));

  return {
    group,
    update(state, params) {
      const deg = params.angle ?? 30;
      const rad = (deg * Math.PI) / 180;
      const mass = params.mass ?? 2.0;
      const g = params.g ?? 9.8;
      const ext = (state.extras ?? {}) as {
        s?: number;
        friction?: number;
        normal?: number;
      };
      const s = Math.max(0, Math.min(rampLen - 0.9, ext.s ?? 0));

      // Negative Z rotation lifts the left (-X) end upward
      hingePivot.rotation.z = -rad;

      const blockLocalX = -rampLen + 0.65 + s;
      const blockLocalY = 0.22 + 0.31;
      block.position.set(blockLocalX, blockLocalY, 0);

      // Update vertical support strut beneath left end
      const liftH = Math.max(0.15, rampLen * Math.sin(rad));
      const endX = 4.0 - rampLen * Math.cos(rad);
      supportStrut.scale.y = liftH;
      supportStrut.position.set(endX, 0.24 + liftH / 2, 0);

      const scaleF = (f: number) => Math.min(2.2, Math.max(0.25, Math.log10(f + 1) * 0.95));
      const wForce = mass * g;
      const nForce = ext.normal ?? wForce * Math.cos(rad);
      const frForce = ext.friction ?? 0;
      const parForce = wForce * Math.sin(rad);

      fNormal.position.set(blockLocalX, blockLocalY, 0.05);
      fNormal.setLength(scaleF(nForce), 0.26, 0.14);

      fFriction.visible = frForce > 0.05;
      fFriction.position.set(blockLocalX, blockLocalY - 0.18, 0.56);
      fFriction.setLength(scaleF(frForce), 0.26, 0.14);

      fParallel.visible = parForce > 0.05;
      fParallel.position.set(blockLocalX, blockLocalY + 0.05, 0.56);
      fParallel.setLength(scaleF(parForce), 0.26, 0.14);

      _tmp.set(blockLocalX, blockLocalY, 0);
      hingePivot.updateMatrixWorld();
      _tmp.applyMatrix4(hingePivot.matrixWorld);
      fGravity.position.copy(_tmp);
      fGravity.setLength(scaleF(wForce), 0.28, 0.15);
    },
    setOverlayOptions({ showRuler }) {
      if (typeof showRuler === 'boolean') rampRuler.visible = showRuler;
    },
    getDragHandles: () => [
      {
        object: rampDeck,
        cursor: 'grab',
        hint: '上下拖动斜面调节倾角 θ',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDrag(worldPoint) {
          const dx = Math.max(0.5, 4.0 - worldPoint.x);
          const dy = Math.max(0.1, worldPoint.y - 0.24);
          const deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
          return { angle: Math.max(5, Math.min(60, deg)) };
        },
      },
    ],
  };
}

// 12. FARADAY ELECTROMAGNETIC INDUCTION COIL & MAGNET (High School Electromagnetism)
export function buildInductionApparatus(
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): ApparatusHandle {
  const group = new THREE.Group();

  // Insulated Lab Base
  const base = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.26, 5.2), mats.darkCastIron);
  base.position.y = 0.13;
  base.receiveShadow = true;
  group.add(base);

  // Horizontal brass guide rail for bar magnet
  const rail = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.14, 0.3), mats.anodizedAluminum);
  rail.position.set(0, 1.55, -0.35);
  group.add(rail);

  // Translucent solenoid bobbin + wound copper helix coil
  const bobbin = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.4, 28, 1, true), mats.glassPanel);
  bobbin.rotation.z = Math.PI / 2;
  bobbin.position.set(0, 1.55, 0);
  bobbin.renderOrder = 3;
  group.add(bobbin);

  const coilPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 180; i++) {
    const t = i / 180;
    const x = -1.15 + t * 2.3;
    const a = t * 18 * Math.PI * 2;
    coilPts.push(new THREE.Vector3(x, 1.55 + Math.cos(a) * 1.0, Math.sin(a) * 1.0));
  }
  const coilMat = new THREE.MeshStandardMaterial({
    color: 0xc86d42,
    metalness: 0.9,
    roughness: 0.22,
    emissive: 0xf59e0b,
    emissiveIntensity: 0,
  });
  const coilMesh = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 160, 0.042, 8, false),
    coilMat,
  );
  group.add(coilMesh);

  // Center-Zero Bidirectional Galvanometer (G)
  const meterBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.65, 0.9), mats.darkCastIron);
  meterBody.position.set(0, 1.1, 1.85);
  meterBody.castShadow = true;
  group.add(meterBody);

  const dialTex = createBidirectionalDialTexture(maxAnisotropy, 'G', 'A', 5);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.35),
    new THREE.MeshBasicMaterial({ map: dialTex }),
  );
  face.position.set(0, 1.15, 2.31);
  group.add(face);

  const needlePivot = new THREE.Group();
  needlePivot.position.set(0, 0.85, 2.33);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.72, 0.02), mats.accentCrimson);
  needle.position.y = 0.34;
  needlePivot.add(needle);
  group.add(needlePivot);

  // Indicator Bulb mounted near right coil end
  const bulbGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.1,
    roughness: 0.2,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 16), bulbGlassMat);
  bulb.position.set(2.9, 1.65, 1.8);
  group.add(bulb);
  const bulbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.42, 16), mats.brass);
  bulbBase.position.set(2.9, 1.25, 1.8);
  group.add(bulbBase);

  // Draggable Bar Magnet (N crimson / S cobalt)
  const magnetGroup = new THREE.Group();
  const nPole = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.56, 0.56), mats.accentCrimson);
  nPole.position.x = 0.55;
  nPole.castShadow = true;
  magnetGroup.add(nPole);
  const sPole = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.56, 0.56), mats.accentCobalt);
  sPole.position.x = -0.55;
  sPole.castShadow = true;
  magnetGroup.add(sPole);
  const fluxHandle = createFluxPulseMaterial(0x38bdf8, mats.isSoftwareGl);
  for (const r of [0.58, 0.82]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.022, 8, 32),
      fluxHandle.material,
    );
    ring.rotation.y = Math.PI / 2;
    magnetGroup.add(ring);
  }
  magnetGroup.position.set(-3.0, 1.55, 0);
  group.add(magnetGroup);

  group.add(createContactShadowDisc(5.8, mats.shadowTex));

  return {
    group,
    update(state, params) {
      const ext = (state.extras ?? {}) as { x?: number; current?: number; emf?: number };
      const x = ext.x ?? params.magnetPos ?? -3.0;
      const current = ext.current ?? 0;
      const emf = ext.emf ?? 0;

      magnetGroup.position.set(x, 1.55, 0);

      // Needle swings left/right with current polarity
      const frac = Math.max(-1, Math.min(1, current / 5));
      needlePivot.rotation.z = -frac * 0.85;

      const glow = Math.min(2.6, Math.abs(emf) * 0.45);
      bulbGlassMat.emissiveIntensity = glow;
      coilMat.emissiveIntensity = Math.min(1.5, Math.abs(current) * 0.25);
      fluxHandle.setTime(state.t, 0.5 + Math.abs(current) * 0.7);
    },
    getDragHandles: () => [
      {
        object: magnetGroup,
        cursor: 'grab',
        hint: '左右拖动条形磁铁穿插线圈产生感应电流',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDrag(worldPoint) {
          const xNext = Math.round(Math.max(-4.2, Math.min(4.2, worldPoint.x)) * 10) / 10;
          return { freq: 0, magnetPos: xNext };
        },
      },
    ],
  };
}

// 13. YOUNG'S DOUBLE-SLIT INTERFERENCE & STANDING WAVES (University Wave Optics)
export function buildWavesApparatus(mats: SharedLabMaterials): ApparatusHandle {
  const group = new THREE.Group();

  // Dark optical table base
  const base = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.26, 7.2), mats.darkCastIron);
  base.position.y = 0.13;
  base.receiveShadow = true;
  group.add(base);

  // --- Mode 0: Double-Slit Interference ---
  const doubleSlitGroup = new THREE.Group();

  // Slit barrier wall at x = -3.4
  const barrierMat = mats.anodizedAluminum;
  const wallTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 2.1), barrierMat);
  wallTop.position.set(-3.4, 1.55, -2.0);
  doubleSlitGroup.add(wallTop);
  const wallMid = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 0.9), barrierMat);
  wallMid.position.set(-3.4, 1.55, 0);
  doubleSlitGroup.add(wallMid);
  const wallBot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 2.1), barrierMat);
  wallBot.position.set(-3.4, 1.55, 2.0);
  doubleSlitGroup.add(wallBot);

  // Dynamic 3D ripple interference surface (GPU GLSL shader with software WebGL fallback)
  const segX = 56;
  const segZ = 42;
  const rippleGeo = new THREE.PlaneGeometry(7.0, 5.8, segX, segZ);
  const waveShader = createWaveInterferenceShaderMaterial(mats.isSoftwareGl);
  const rippleMesh = new THREE.Mesh(rippleGeo, waveShader.material);
  rippleMesh.rotation.x = -Math.PI / 2;
  rippleMesh.position.set(0.2, 1.25, 0);
  doubleSlitGroup.add(rippleMesh);

  // Dynamic Interference Fringe Screen Texture
  const fCanvas = document.createElement('canvas');
  fCanvas.width = 16;
  fCanvas.height = 160;
  const fCtx = fCanvas.getContext('2d')!;
  const fringeTex = new THREE.CanvasTexture(fCanvas);
  fringeTex.colorSpace = THREE.SRGBColorSpace;
  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.8, 3.0),
    new THREE.MeshBasicMaterial({ map: fringeTex, side: THREE.DoubleSide }),
  );
  screenMesh.rotation.y = -Math.PI / 2;
  screenMesh.position.set(3.85, 1.9, 0);
  doubleSlitGroup.add(screenMesh);

  const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.2, 6.0), mats.darkCastIron);
  screenFrame.position.set(3.94, 1.9, 0);
  doubleSlitGroup.add(screenFrame);

  group.add(doubleSlitGroup);

  // --- Mode 1: Standing Wave on String ---
  const standingGroup = new THREE.Group();
  for (const sx of [-4.2, 4.2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.8, 16), mats.brushedSteel);
    post.position.set(sx, 1.65, 0);
    standingGroup.add(post);
  }
  const strSegs = 64;
  const strGeo = new THREE.BufferGeometry();
  strGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((strSegs + 1) * 3), 3));
  const strMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
  const strLine = new THREE.Line(strGeo, strMat);
  standingGroup.add(strLine);

  // Upper & lower envelope dashed guide lines represented as translucent tubes/lines
  const envGeo = new THREE.BufferGeometry();
  envGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((strSegs + 1) * 3), 3));
  const envLine = new THREE.Line(
    envGeo,
    new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.45 }),
  );
  standingGroup.add(envLine);

  const nodes: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), mats.accentCrimson);
    standingGroup.add(n);
    nodes.push(n);
  }
  const antinodes: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const a = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 10, 20), mats.accentEmerald);
    standingGroup.add(a);
    antinodes.push(a);
  }

  standingGroup.visible = false;
  group.add(standingGroup);

  let lastFringeKey = '';

  return {
    group,
    update(state, params) {
      const mode = Math.round(params.mode ?? 0);
      const wl = params.wavelength ?? 530;
      const d = params.slitSep ?? 0.5;
      const L = params.screenDist ?? 2.0;
      const harmonic = Math.max(1, Math.min(6, Math.round(params.harmonic ?? 3)));
      const [cr, cg, cb] = wavelengthToRgb(wl);

      doubleSlitGroup.visible = mode === 0;
      standingGroup.visible = mode === 1;

      if (mode === 0) {
        const kWave = (650 / wl) * 3.8;
        const slitHalf = 0.45 + d * 0.65;
        wallMid.scale.z = slitHalf * 1.15;
        const screenX = 1.6 + ((L - 1.0) / 3.0) * 2.5;
        screenMesh.position.x = screenX;
        screenFrame.position.x = screenX + 0.09;

        _color.setRGB(cr / 255, cg / 255, cb / 255);
        waveShader.updateUniforms(state.t, kWave, slitHalf, _color);

        if (!waveShader.isGpuShader) {
          const omega = 4.2;
          const posAttr = rippleGeo.getAttribute('position') as THREE.BufferAttribute;
          for (let i = 0; i < posAttr.count; i++) {
            const lx = posAttr.getX(i);
            const ly = posAttr.getY(i);
            const dx = lx + 3.6;
            const r1 = Math.hypot(dx, ly - slitHalf);
            const r2 = Math.hypot(dx, ly + slitHalf);
            const amp =
              0.22 *
              (Math.sin(kWave * r1 - omega * state.t) / Math.sqrt(r1 + 0.8) +
                Math.sin(kWave * r2 - omega * state.t) / Math.sqrt(r2 + 0.8));
            posAttr.setZ(i, amp);
          }
          posAttr.needsUpdate = true;
          rippleGeo.computeVertexNormals();
        }

        const fringeKey = `${wl}-${d}-${L}`;
        if (fringeKey !== lastFringeKey) {
          lastFringeKey = fringeKey;
          const spacing = (wl * L) / (d * 1000); // mm
          for (let py = 0; py < fCanvas.height; py++) {
            const norm = (py / fCanvas.height - 0.5) * 14; // mm position
            const phase = (Math.PI * norm) / Math.max(0.25, spacing);
            const intensity = Math.pow(Math.cos(phase), 2);
            const envelope = Math.exp(-norm * norm * 0.025);
            const lum = intensity * envelope;
            fCtx.fillStyle = `rgb(${Math.round(cr * lum)}, ${Math.round(cg * lum)}, ${Math.round(cb * lum)})`;
            fCtx.fillRect(0, py, fCanvas.width, 1);
          }
          fringeTex.needsUpdate = true;
        }
      } else {
        strMat.color.setRGB(cr / 255, cg / 255, cb / 255);
        const phaseCos = Math.cos(state.t * (2.6 + harmonic * 0.55));
        const sAttr = strGeo.getAttribute('position') as THREE.BufferAttribute;
        const eAttr = envGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i <= strSegs; i++) {
          const u = i / strSegs;
          const x = -4.2 + u * 8.4;
          const env = 0.95 * Math.sin(harmonic * Math.PI * u);
          sAttr.setXYZ(i, x, 2.0 + env * phaseCos, 0);
          eAttr.setXYZ(i, x, 2.0 + env, 0);
        }
        sAttr.needsUpdate = true;
        eAttr.needsUpdate = true;

        for (let k = 0; k < nodes.length; k++) {
          if (k <= harmonic) {
            nodes[k].visible = true;
            nodes[k].position.set(-4.2 + (k / harmonic) * 8.4, 2.0, 0);
          } else {
            nodes[k].visible = false;
          }
        }
        for (let k = 0; k < antinodes.length; k++) {
          if (k < harmonic) {
            antinodes[k].visible = true;
            const u = (k + 0.5) / harmonic;
            const yOff = 0.95 * Math.sin(harmonic * Math.PI * u) * phaseCos;
            antinodes[k].position.set(-4.2 + u * 8.4, 2.0 + yOff, 0);
          } else {
            antinodes[k].visible = false;
          }
        }
      }
    },
    getDragHandles: () => [
      {
        object: screenMesh,
        cursor: 'grab',
        hint: '左右拖动接收屏调节缝屏距离 L',
        dragPlaneNormal: new THREE.Vector3(0, 1, 0),
        onDrag(worldPoint) {
          const lNext = Math.round(Math.max(1.0, Math.min(4.0, 1.0 + ((worldPoint.x - 1.6) / 2.5) * 3.0)) * 10) / 10;
          return { screenDist: lNext };
        },
      },
    ],
  };
}

// 14. IDEAL GAS KINETIC THEORY CHAMBER (University Thermodynamics)
export const MAX_GAS_PARTICLES = 120;

export function buildGasApparatus(
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): ApparatusHandle {
  const group = new THREE.Group();

  // Base pedestal
  const base = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.24, 4.4), mats.darkCastIron);
  base.position.y = 0.12;
  base.receiveShadow = true;
  group.add(base);

  const boxH = 3.0;
  const boxD = 3.0;
  const yCenter = 0.24 + boxH / 2;

  // Dynamic Glass Chamber Shell
  const chamberGeo = new THREE.BoxGeometry(1, boxH, boxD);
  const chamber = new THREE.Mesh(chamberGeo, mats.glassPanel);
  chamber.position.set(0, yCenter, 0);
  chamber.renderOrder = 3;
  group.add(chamber);

  const edgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, boxH, boxD));
  const chamberEdges = new THREE.LineSegments(
    edgesGeo,
    new THREE.LineBasicMaterial({ color: 0x64748b }),
  );
  chamberEdges.position.set(0, yCenter, 0);
  group.add(chamberEdges);

  // Movable Brass Piston Wall on right side (+halfX)
  const pistonPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, boxH - 0.06, boxD - 0.06), mats.brass);
  pistonPlate.castShadow = true;
  group.add(pistonPlate);
  const pistonRod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.6, 16), mats.brushedSteel);
  pistonRod.rotation.z = Math.PI / 2;
  group.add(pistonRod);

  // Analog Pressure Gauge on top-left corner
  const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.22, 24), mats.darkCastIron);
  gauge.rotation.x = Math.PI / 2;
  gauge.position.set(-2.1, 3.85, 0);
  group.add(gauge);
  const pDial = createBidirectionalDialTexture(maxAnisotropy, 'P', '', 600);
  const gaugeFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 24),
    new THREE.MeshBasicMaterial({ map: pDial }),
  );
  gaugeFace.position.set(-2.1, 3.85, 0.12);
  group.add(gaugeFace);
  const gaugeNeedle = new THREE.Group();
  gaugeNeedle.position.set(-2.1, 3.74, 0.14);
  const gn = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.02), mats.accentCrimson);
  gn.position.y = 0.15;
  gaugeNeedle.add(gn);
  group.add(gaugeNeedle);

  // Instanced Gas Molecules (color shifts cool blue -> amber -> hot red by speed)
  const pGeo = new THREE.SphereGeometry(0.11, 12, 10);
  const pMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.15,
  });
  const particlesMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_GAS_PARTICLES);
  particlesMesh.frustumCulled = false;
  group.add(particlesMesh);

  const dummy = new THREE.Object3D();
  group.add(createContactShadowDisc(4.8, mats.shadowTex));

  return {
    group,
    update(state, params) {
      const vol = Math.max(2.0, Math.min(8.0, params.volumeBox ?? 4.5));
      const boxW = 2.0 + ((vol - 2.0) / 6.0) * 4.4;
      const halfX = boxW / 2;

      chamber.scale.x = boxW;
      chamberEdges.scale.x = boxW;
      pistonPlate.position.set(halfX + 0.09, yCenter, 0);
      pistonRod.position.set(halfX + 1.4, yCenter, 0);

      const ext = (state.extras ?? {}) as {
        particles?: Array<{ x: number; y: number; z: number; vx: number; vy: number; vz: number }>;
        pressure?: number;
      };
      const pts = ext.particles ?? [];
      const count = Math.min(pts.length, MAX_GAS_PARTICLES);
      particlesMesh.count = count;

      for (let i = 0; i < count; i++) {
        const p = pts[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        particlesMesh.setMatrixAt(i, dummy.matrix);

        const speed = Math.hypot(p.vx, p.vy, p.vz);
        const heat = Math.max(0, Math.min(1, (speed - 1.2) / 5.0));
        _color.setHSL(0.62 - heat * 0.6, 0.85, 0.56);
        particlesMesh.setColorAt(i, _color);
      }
      particlesMesh.instanceMatrix.needsUpdate = true;
      if (particlesMesh.instanceColor) particlesMesh.instanceColor.needsUpdate = true;

      const pVal = ext.pressure ?? 100;
      const pFrac = Math.max(0, Math.min(1, pVal / 600));
      gaugeNeedle.rotation.z = 0.85 - pFrac * 1.7;
    },
    getDragHandles: () => [
      {
        object: pistonPlate,
        cursor: 'grab',
        hint: '左右拖动黄铜活塞压缩或膨胀容积 V',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDrag(worldPoint) {
          const boxW = Math.max(2.0, Math.min(6.4, (worldPoint.x - 0.09) * 2));
          const vol = Math.round((2.0 + ((boxW - 2.0) / 4.4) * 6.0) * 5) / 5;
          return { volumeBox: Math.max(2.0, Math.min(8.0, vol)) };
        },
      },
    ],
  };
}
