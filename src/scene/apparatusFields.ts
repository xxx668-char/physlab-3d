import * as THREE from 'three';
import { ParamValues, SimState } from '../physics/types';
import {
  createContactShadowDisc,
  createGhostTrailManager,
  createMeterDialTexture,
  createRulerTexture,
  SharedLabMaterials,
} from './materials';
import type { ApparatusHandle } from '../experiments/types';

const _dir = new THREE.Vector3();

// 5. CONVEX LENS OPTICS & RAY TRACING BENCH (Middle School Optics)
export function buildOpticsApparatus(
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): ApparatusHandle {
  const group = new THREE.Group();

  // Extruded Aluminum Optical Rail Bench
  const railLength = 16;
  const rail = new THREE.Mesh(new THREE.BoxGeometry(railLength, 0.34, 0.9), mats.anodizedAluminum);
  rail.position.y = 0.42;
  rail.castShadow = true;
  rail.receiveShadow = true;
  group.add(rail);

  const rulerTex = createRulerTexture(maxAnisotropy, '#0F172A', '#93C5FD', 32);
  const railScale = new THREE.Mesh(
    new THREE.PlaneGeometry(railLength - 0.4, 0.28),
    new THREE.MeshStandardMaterial({ map: rulerTex, roughness: 0.4 }),
  );
  railScale.position.set(0, 0.44, 0.46);
  group.add(railScale);

  // Two cast-iron bench feet
  for (const fx of [-6.8, 6.8]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 2.2), mats.darkCastIron);
    foot.position.set(fx, 0.13, 0);
    foot.castShadow = true;
    group.add(foot);
  }

  // Optical axis centerline
  const axisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-8, 2.2, 0),
    new THREE.Vector3(8, 2.2, 0),
  ]);
  const axisLine = new THREE.Line(
    axisGeo,
    new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.7 }),
  );
  group.add(axisLine);

  // Focal Point Markers (F and 2F on both sides)
  const fMarkers: THREE.Mesh[] = [];
  const fGeo = new THREE.SphereGeometry(0.11, 14, 14);
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(fGeo, i < 2 ? mats.accentAmber : mats.accentCobalt);
    m.position.y = 2.2;
    group.add(m);
    fMarkers.push(m);
  }

  // Center Convex Lens Mount Assembly
  const lensGroup = new THREE.Group();
  const lensCarriage = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.36, 1.15), mats.darkCastIron);
  lensCarriage.position.y = 0.65;
  lensGroup.add(lensCarriage);
  const lensStem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 16), mats.brushedSteel);
  lensStem.position.y = 0.95;
  lensGroup.add(lensStem);
  const lensFrame = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.09, 16, 42), mats.brass);
  lensFrame.rotation.y = Math.PI / 2;
  lensFrame.position.y = 2.2;
  lensFrame.castShadow = true;
  lensGroup.add(lensFrame);

  // Biconvex optical glass element (scaled sphere lens profile)
  const glassLens = new THREE.Mesh(new THREE.SphereGeometry(1.6, 28, 24), mats.opticalLens);
  glassLens.scale.set(0.18, 1, 1);
  glassLens.position.y = 2.2;
  glassLens.renderOrder = 3;
  lensGroup.add(glassLens);

  // Biconcave optical glass element (pinched center + thicker rim collars)
  const concaveLensGroup = new THREE.Group();
  concaveLensGroup.position.y = 2.2;
  const thinCenter = new THREE.Mesh(
    new THREE.CylinderGeometry(1.55, 1.55, 0.12, 28),
    mats.opticalLens,
  );
  thinCenter.rotation.z = Math.PI / 2;
  thinCenter.renderOrder = 3;
  concaveLensGroup.add(thinCenter);
  const rimProfile = new THREE.Mesh(
    new THREE.TorusGeometry(1.42, 0.18, 14, 36),
    mats.opticalLens,
  );
  rimProfile.rotation.y = Math.PI / 2;
  rimProfile.scale.set(1, 1, 1.15);
  rimProfile.renderOrder = 3;
  concaveLensGroup.add(rimProfile);
  for (const sx of [-0.14, 0.14]) {
    const lip = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.055, 10, 36), mats.brass);
    lip.rotation.y = Math.PI / 2;
    lip.position.x = sx;
    concaveLensGroup.add(lip);
  }
  concaveLensGroup.visible = false;
  lensGroup.add(concaveLensGroup);
  group.add(lensGroup);

  // Illuminated Object Arrow Carriage (Left Side)
  const objGroup = new THREE.Group();
  const objCarriage = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.36, 1.1), mats.darkCastIron);
  objCarriage.position.y = 0.65;
  objGroup.add(objCarriage);
  const objStem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.38, 12), mats.brushedSteel);
  objStem.position.y = 1.5;
  objGroup.add(objStem);
  const objArrowShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 1, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    }),
  );
  const objArrowHead = new THREE.Mesh(
    new THREE.ConeGeometry(0.17, 0.32, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.0,
      roughness: 0.2,
    }),
  );
  objGroup.add(objArrowShaft);
  objGroup.add(objArrowHead);
  group.add(objGroup);

  // Projection Screen / Image Arrow Assembly
  const imgGroup = new THREE.Group();
  const imgCarriage = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.36, 1.1), mats.darkCastIron);
  imgCarriage.position.y = 0.65;
  imgGroup.add(imgCarriage);
  const screenBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 3.2, 2.4),
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.85,
      metalness: 0.05,
      transparent: true,
      opacity: 0.55,
    }),
  );
  screenBoard.position.set(0.06, 2.2, 0);
  imgGroup.add(screenBoard);

  const imgMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.75,
    transparent: true,
    opacity: 0.95,
  });
  const imgShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1, 12), imgMat);
  const imgHead = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 16), imgMat);
  imgGroup.add(imgShaft);
  imgGroup.add(imgHead);
  group.add(imgGroup);

  // 3 Principal Light Rays (Amber: Parallel->F, Cyan: Center, Emerald: F->Parallel)
  const makeRay = (hex: number) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: hex }));
    group.add(line);
    return geo;
  };
  const ray1Geo = makeRay(0xfbbf24);
  const ray2Geo = makeRay(0x38bdf8);
  const ray3Geo = makeRay(0x34d399);

  // Virtual image back-extension rays (dashed-look translucent magenta)
  const makeVirtRay = () => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.75 }),
    );
    group.add(line);
    return { geo, line };
  };
  const virt1 = makeVirtRay();
  const virt2 = makeVirtRay();

  group.add(createContactShadowDisc(6.5, mats.shadowTex));

  return {
    group,
    update(state, params) {
      const u = params.u ?? 4.8;
      const f = params.f ?? 2.0;
      const h = params.h ?? 1.4;
      const isConcave = (params.lensType ?? 0) >= 0.5;
      const axisY = 2.2;

      // Update focal markers
      fMarkers[0].position.x = -f;
      fMarkers[1].position.x = f;
      fMarkers[2].position.x = -2 * f;
      fMarkers[3].position.x = 2 * f;

      // Toggle convex vs concave lens geometry
      glassLens.visible = !isConcave;
      concaveLensGroup.visible = isConcave;
      glassLens.scale.x = Math.max(0.1, Math.min(0.28, 0.36 / f));

      // Object position (-u)
      objGroup.position.x = -u;
      const shaftLen = Math.max(0.2, h - 0.25);
      objArrowShaft.scale.y = shaftLen;
      objArrowShaft.position.y = axisY + shaftLen / 2;
      objArrowHead.position.y = axisY + h - 0.14;

      const vRaw = state.imageDistance;
      const valid = Math.abs(vRaw) < 40;
      const vClamped = Math.max(-7.5, Math.min(7.5, vRaw));
      const imgH = valid ? h * state.magnification : 0;
      const clampedImgH = Math.max(-2.6, Math.min(2.6, imgH));

      if (valid) {
        imgGroup.visible = true;
        imgGroup.position.x = vClamped;
        screenBoard.visible = !state.isVirtual;
        imgCarriage.visible = !state.isVirtual;
        imgMat.opacity = state.isVirtual ? 0.55 : 0.95;
        imgMat.color.setHex(state.isVirtual ? 0xc084fc : 0x38bdf8);

        const sign = Math.sign(clampedImgH) || 1;
        const absH = Math.max(0.25, Math.abs(clampedImgH));
        const sLen = Math.max(0.12, absH - 0.25);
        imgShaft.scale.y = sLen;
        imgShaft.position.y = axisY + sign * (sLen / 2);
        imgHead.position.y = axisY + sign * (absH - 0.13);
        imgHead.rotation.z = sign > 0 ? 0 : Math.PI;
      } else {
        imgGroup.visible = false;
      }

      // Compute 3 principal rays
      const objTipY = axisY + h;
      const setTriRay = (
        geo: THREE.BufferGeometry,
        p0: [number, number],
        p1: [number, number],
        p2: [number, number],
      ) => {
        const attr = geo.getAttribute('position') as THREE.BufferAttribute;
        attr.setXYZ(0, p0[0], p0[1], 0.02);
        attr.setXYZ(1, p1[0], p1[1], 0.02);
        attr.setXYZ(2, p2[0], p2[1], 0.02);
        attr.needsUpdate = true;
      };

      const endX = valid && !state.isVirtual ? vClamped : 7.5;
      if (isConcave) {
        // Concave Ray 1: Parallel to axis -> diverges as if originating from left focus (-f, axisY)
        const slope1 = (objTipY - axisY) / f;
        setTriRay(ray1Geo, [-u, objTipY], [0, objTipY], [endX, objTipY + slope1 * endX]);

        // Concave Ray 2: Straight through optical center
        const slope2 = (axisY - objTipY) / u;
        setTriRay(ray2Geo, [-u, objTipY], [0, axisY], [endX, axisY + slope2 * endX]);

        // Concave Ray 3: Directed toward right focus (+f, axisY) -> exits parallel
        const hitY = objTipY + ((axisY - objTipY) / (f + u)) * u;
        const safeHitY = Math.max(axisY - 1.55, Math.min(axisY + 1.55, hitY));
        setTriRay(ray3Geo, [-u, objTipY], [0, safeHitY], [endX, safeHitY]);

        virt1.line.visible = true;
        virt2.line.visible = true;
        const a1 = virt1.geo.getAttribute('position') as THREE.BufferAttribute;
        a1.setXYZ(0, 0, objTipY, 0.03);
        a1.setXYZ(1, -f, axisY, 0.03);
        a1.needsUpdate = true;

        const a2 = virt2.geo.getAttribute('position') as THREE.BufferAttribute;
        a2.setXYZ(0, 0, safeHitY, 0.03);
        a2.setXYZ(1, vClamped, axisY + clampedImgH, 0.03);
        a2.needsUpdate = true;
      } else {
        // Convex Ray 1: Parallel to axis -> lens at (0, objTipY) -> passes through (+f, axisY)
        const slope1 = (axisY - objTipY) / f;
        const r1EndY = objTipY + slope1 * endX;
        setTriRay(ray1Geo, [-u, objTipY], [0, objTipY], [endX, r1EndY]);

        // Convex Ray 2: Straight through optical center (0, axisY)
        const slope2 = (axisY - objTipY) / u;
        const r2EndY = axisY + slope2 * endX;
        setTriRay(ray2Geo, [-u, objTipY], [0, axisY], [endX, r2EndY]);

        // Convex Ray 3: Through left focus (-f, axisY) to lens then parallel
        const lensHitY = axisY + ((axisY - objTipY) / (-f - -u)) * (0 - -f);
        const safeHitY = Math.max(axisY - 1.55, Math.min(axisY + 1.55, lensHitY));
        setTriRay(ray3Geo, [-u, objTipY], [0, safeHitY], [endX, safeHitY]);

        if (valid && state.isVirtual) {
          virt1.line.visible = true;
          virt2.line.visible = true;
          const a1 = virt1.geo.getAttribute('position') as THREE.BufferAttribute;
          a1.setXYZ(0, 0, objTipY, 0.03);
          a1.setXYZ(1, vClamped, axisY + clampedImgH, 0.03);
          a1.needsUpdate = true;

          const a2 = virt2.geo.getAttribute('position') as THREE.BufferAttribute;
          a2.setXYZ(0, 0, axisY, 0.03);
          a2.setXYZ(1, vClamped, axisY + clampedImgH, 0.03);
          a2.needsUpdate = true;
        } else {
          virt1.line.visible = false;
          virt2.line.visible = false;
        }
      }
    },
    setOverlayOptions({ showRuler }) {
      if (typeof showRuler === 'boolean') railScale.visible = showRuler;
    },
    getDragHandles: () => [
      {
        object: objGroup,
        cursor: 'grab',
        hint: '左右拖动发光物体调节物距 u',
        dragPlaneNormal: new THREE.Vector3(0, 0, 1),
        onDrag(worldPoint) {
          const uNext = Math.round(Math.max(0.8, Math.min(7.5, -worldPoint.x)) * 10) / 10;
          return { u: uNext };
        },
      },
    ],
  };
}

// 6. OHM'S LAW & 3D DC CIRCUIT BREADBOARD (Middle School Electromagnetism)
export function buildCircuitApparatus(
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): ApparatusHandle {
  const group = new THREE.Group();

  // Insulated Lab Breadboard Base
  const board = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.32, 6.2), mats.darkCastIron);
  board.position.y = 0.16;
  board.castShadow = true;
  board.receiveShadow = true;
  group.add(board);

  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(9.1, 0.05, 5.7),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.15 }),
  );
  deck.position.y = 0.345;
  deck.receiveShadow = true;
  group.add(deck);

  // Rectangular copper circuit bus loop: x in [-3.4, 3.4], z in [-1.9, 1.9], y = 0.56
  const loopW = 6.8;
  const loopD = 3.8;
  const wireY = 0.58;
  const makeBus = (len: number, x: number, z: number, rotY = 0) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, len, 12), mats.copper);
    m.rotation.z = Math.PI / 2;
    m.rotation.y = rotY;
    m.position.set(x, wireY, z);
    group.add(m);
  };
  makeBus(loopW, 0, -loopD / 2, 0);
  makeBus(loopW, 0, loopD / 2, 0);
  makeBus(loopD, -loopW / 2, 0, Math.PI / 2);
  makeBus(loopD, loopW / 2, 0, Math.PI / 2);

  // Corner brass binding posts
  for (const sx of [-loopW / 2, loopW / 2]) {
    for (const sz of [-loopD / 2, loopD / 2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.42, 16), mats.brass);
      post.position.set(sx, 0.56, sz);
      group.add(post);
    }
  }

  // Left: Dual-cell DC Battery Pack
  const batteryGroup = new THREE.Group();
  batteryGroup.position.set(-loopW / 2, 0.37, 0);
  const casing = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 2.0), mats.anodizedAluminum);
  casing.position.y = 0.45;
  casing.castShadow = true;
  batteryGroup.add(casing);
  const posTerm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.25, 16), mats.accentCrimson);
  posTerm.position.set(0, 0.98, -0.55);
  batteryGroup.add(posTerm);
  const negTerm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.25, 16), mats.accentCobalt);
  negTerm.position.set(0, 0.98, 0.55);
  batteryGroup.add(negTerm);
  group.add(batteryGroup);

  // Front: Articulated Copper Knife Switch
  const switchGroup = new THREE.Group();
  const switchBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 0.8), mats.walnutWood);
  switchBase.position.set(-1.1, 0.46, loopD / 2);
  switchGroup.add(switchBase);
  const switchPivot = new THREE.Group();
  switchPivot.position.set(-1.7, 0.65, loopD / 2);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.12), mats.copper);
  blade.position.x = 0.62;
  switchPivot.add(blade);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.38, 12), mats.accentCrimson);
  handle.rotation.z = Math.PI / 2;
  handle.position.x = 1.32;
  switchPivot.add(handle);
  switchGroup.add(switchPivot);
  group.add(switchGroup);

  // Helper to build coiled ceramic resistor
  const makeResistorAssembly = () => {
    const rGroup = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 2.5, 22),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75, metalness: 0.05 }),
    );
    core.rotation.z = Math.PI / 2;
    core.castShadow = true;
    rGroup.add(core);

    const coilPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 110; i++) {
      const t = i / 110;
      const x = -1.15 + t * 2.3;
      const a = t * 13 * Math.PI * 2;
      coilPts.push(new THREE.Vector3(x, Math.cos(a) * 0.36, Math.sin(a) * 0.36));
    }
    const cMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.82,
      roughness: 0.3,
      emissive: 0xff4500,
      emissiveIntensity: 0,
    });
    const coilMesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 110, 0.032, 8, false),
      cMat,
    );
    rGroup.add(coilMesh);
    return { rGroup, cMat };
  };

  // Back: Primary Resistor R1 & Secondary Resistor R2 (Series / Parallel modes)
  const { rGroup: resistorGroup, cMat: coilMat } = makeResistorAssembly();
  resistorGroup.position.set(0, 0.72, -loopD / 2);
  group.add(resistorGroup);

  const { rGroup: resistor2Group, cMat: coil2Mat } = makeResistorAssembly();
  resistor2Group.position.set(0, 0.72, -loopD / 2 + 0.95);
  resistor2Group.visible = false;
  group.add(resistor2Group);

  // Parallel Branch Copper Bus Rails (shown only when mode === 2)
  const parallelBranchGroup = new THREE.Group();
  const branchZ = -loopD / 2 + 0.95;
  const branchBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.6, 12), mats.copper);
  branchBar.rotation.z = Math.PI / 2;
  branchBar.position.set(0, wireY, branchZ);
  parallelBranchGroup.add(branchBar);
  for (const sx of [-1.8, 1.8]) {
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 12), mats.copper);
    riser.rotation.x = Math.PI / 2;
    riser.position.set(sx, wireY, -loopD / 2 + 0.475);
    parallelBranchGroup.add(riser);
    const node = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 14), mats.brass);
    node.position.set(sx, wireY, -loopD / 2);
    parallelBranchGroup.add(node);
    const node2 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 14), mats.brass);
    node2.position.set(sx, wireY, branchZ);
    parallelBranchGroup.add(node2);
  }
  parallelBranchGroup.visible = false;
  group.add(parallelBranchGroup);

  // Analog Ammeter (Right Rail) & Voltmeter (Center Deck)
  const buildMeter = (label: string, unit: string, maxVal: number, x: number, z: number) => {
    const mGroup = new THREE.Group();
    mGroup.position.set(x, 0.37, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.72, 1.35), mats.darkCastIron);
    body.position.y = 0.36;
    body.castShadow = true;
    mGroup.add(body);
    const dialTex = createMeterDialTexture(maxAnisotropy, label, unit, maxVal);
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(1.22, 1.12),
      new THREE.MeshBasicMaterial({ map: dialTex }),
    );
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.73;
    mGroup.add(face);
    const needlePivot = new THREE.Group();
    needlePivot.position.set(0, 0.755, 0.24);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.02, 0.52), mats.accentCrimson);
    needle.position.z = -0.24;
    needlePivot.add(needle);
    mGroup.add(needlePivot);
    group.add(mGroup);
    return needlePivot;
  };

  const ammeterNeedle = buildMeter('A', 'A', 10, loopW / 2, 0);
  const voltmeterNeedle = buildMeter('V', 'V', 24, 0, 0.45);

  // Instanced Charge Carriers Flowing Around Closed Loop
  const carrierCount = 28;
  const carrierGeo = new THREE.SphereGeometry(0.11, 12, 12);
  const carrierMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const carriers = new THREE.InstancedMesh(carrierGeo, carrierMat, carrierCount);
  carriers.frustumCulled = false;
  group.add(carriers);

  const dummy = new THREE.Object3D();
  const perim = 2 * (loopW + loopD);
  const samplePerimeter = (u: number) => {
    const d = ((u % 1) + 1) % 1 * perim;
    const hw = loopW / 2;
    const hd = loopD / 2;
    if (d < loopW) return { x: -hw + d, z: -hd };
    if (d < loopW + loopD) return { x: hw, z: -hd + (d - loopW) };
    if (d < 2 * loopW + loopD) return { x: hw - (d - loopW - loopD), z: hd };
    return { x: -hw, z: hd - (d - 2 * loopW - loopD) };
  };

  group.add(createContactShadowDisc(5.6, mats.shadowTex));

  return {
    group,
    update(state, params) {
      const sw = (params.switchOn ?? 1) >= 0.5;
      const mode = Math.round(params.mode ?? 0);
      const emf = params.emf ?? 12;
      const r1 = Math.max(0.1, params.rLoad ?? 6);
      const r2 = Math.max(0.1, params.r2 ?? 6);
      const rEq = mode === 1 ? r1 + r2 : mode === 2 ? (r1 * r2) / (r1 + r2) : r1;
      const rInt = Math.max(0, params.rInternal ?? 0.5);
      const current = sw ? emf / (rEq + rInt) : 0;
      const vTerm = sw ? current * rEq : emf;

      // Update topology layout and resistor glow by individual power dissipation
      if (mode === 1) {
        resistorGroup.position.set(-1.45, 0.72, -loopD / 2);
        resistorGroup.scale.x = 0.82;
        resistor2Group.position.set(1.45, 0.72, -loopD / 2);
        resistor2Group.scale.x = 0.82;
        resistor2Group.visible = true;
        parallelBranchGroup.visible = false;
        coilMat.emissiveIntensity = Math.min(2.2, (current * current * r1) / 28);
        coil2Mat.emissiveIntensity = Math.min(2.2, (current * current * r2) / 28);
      } else if (mode === 2) {
        resistorGroup.position.set(0, 0.72, -loopD / 2);
        resistorGroup.scale.x = 1;
        resistor2Group.position.set(0, 0.72, -loopD / 2 + 0.95);
        resistor2Group.scale.x = 1;
        resistor2Group.visible = true;
        parallelBranchGroup.visible = true;
        coilMat.emissiveIntensity = Math.min(2.2, (sw ? (vTerm * vTerm) / r1 : 0) / 28);
        coil2Mat.emissiveIntensity = Math.min(2.2, (sw ? (vTerm * vTerm) / r2 : 0) / 28);
      } else {
        resistorGroup.position.set(0, 0.72, -loopD / 2);
        resistorGroup.scale.x = 1;
        resistor2Group.visible = false;
        parallelBranchGroup.visible = false;
        coilMat.emissiveIntensity = Math.min(2.2, (current * current * r1) / 28);
        coil2Mat.emissiveIntensity = 0;
      }

      // Animate knife switch blade
      switchPivot.rotation.z = sw ? 0 : 0.72;

      // Analog meter needles sweep from +0.85 rad (left) to -0.85 rad (right)
      const aFrac = Math.min(1, current / 10);
      ammeterNeedle.rotation.y = 0.85 - aFrac * 1.7;
      const vFrac = Math.min(1, vTerm / 24);
      voltmeterNeedle.rotation.y = 0.85 - vFrac * 1.7;

      // Position instanced charge carriers
      carrierMat.emissiveIntensity = sw ? 0.95 : 0.15;
      for (let i = 0; i < carrierCount; i++) {
        const u = (i / carrierCount + state.electronPhase) % 1;
        const p = samplePerimeter(u);
        dummy.position.set(p.x, wireY + 0.02, p.z);
        dummy.scale.setScalar(sw ? 1 : 0.65);
        dummy.updateMatrix();
        carriers.setMatrixAt(i, dummy.matrix);
      }
      carriers.instanceMatrix.needsUpdate = true;
    },
    getDragHandles: () => [
      {
        object: switchGroup,
        cursor: 'pointer',
        hint: '点击刀闸开关切换通断状态',
        onClick(params) {
          return { switchOn: (params.switchOn ?? 1) >= 0.5 ? 0 : 1 };
        },
      },
    ],
  };
}

// 7. LORENTZ FORCE & CYCLOTRON CHAMBER (High School Electromagnetism)
export function buildLorentzApparatus(mats: SharedLabMaterials): ApparatusHandle {
  const group = new THREE.Group();

  // Twin Copper Helmholtz Field Coils
  for (const cy of [0.35, 5.25]) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.24, 18, 48), mats.copper);
    coil.rotation.x = Math.PI / 2;
    coil.position.y = cy;
    coil.castShadow = true;
    group.add(coil);
  }

  // 4 Vertical Support Struts
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 5.1, 14), mats.anodizedAluminum);
    strut.position.set(Math.cos(a) * 4.4, 2.8, Math.sin(a) * 4.4);
    strut.castShadow = true;
    group.add(strut);
  }

  // Uniform Vertical Magnetic Field Vectors (B arrows pointing +Y)
  const bArrows: THREE.ArrowHelper[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const arrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(Math.cos(a) * 3.1, 0.85, Math.sin(a) * 3.1),
      3.8,
      0x38bdf8,
      0.42,
      0.2,
    );
    group.add(arrow);
    bArrows.push(arrow);
  }

  // Particle Emitter Nozzle at origin
  const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.85, 16), mats.brass);
  emitter.rotation.z = Math.PI / 2;
  emitter.position.set(-0.42, 0.4, 0);
  group.add(emitter);

  // Charged Particle Sphere + Glow Shell
  const particleMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 1.1,
    roughness: 0.2,
  });
  const particle = new THREE.Mesh(new THREE.SphereGeometry(0.24, 22, 22), particleMat);
  group.add(particle);

  const velArrow = new THREE.ArrowHelper(
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(),
    1.5,
    0x10b981,
    0.35,
    0.18,
  );
  const forceArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(),
    1.5,
    0xf59e0b,
    0.35,
    0.18,
  );
  group.add(velArrow);
  group.add(forceArrow);

  // Helical Trajectory Ribbon Line
  const maxPts = 280;
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxPts * 3), 3));
  trailGeo.setDrawRange(0, 0);
  const trailMat = new THREE.LineBasicMaterial({ color: 0x60a5fa });
  const trailLine = new THREE.Line(trailGeo, trailMat);
  group.add(trailLine);

  group.add(createContactShadowDisc(4.8, mats.shadowTex));

  const ghosts = createGhostTrailManager(group);

  return {
    group,
    update(state, params) {
      const qm = params.qOverM ?? 1.6;
      const B = params.B ?? 1.4;
      const isPos = qm >= 0;

      particleMat.color.setHex(isPos ? 0x3b82f6 : 0xf43f5e);
      particleMat.emissive.setHex(isPos ? 0x2563eb : 0xe11d48);
      trailMat.color.setHex(isPos ? 0x60a5fa : 0xfb7185);

      // Scale visual chamber coordinates cleanly
      const scale = 0.62;
      const px = state.pos.x * scale;
      const py = Math.max(0.35, state.pos.y * scale + 0.6);
      const pz = state.pos.z * scale;
      particle.position.set(px, py, pz);

      const vLen = Math.hypot(state.vel.x, state.vel.y, state.vel.z);
      if (vLen > 0.1) {
        velArrow.position.set(px, py, pz);
        _dir.set(state.vel.x, state.vel.y, state.vel.z).normalize();
        velArrow.setDirection(_dir);
        velArrow.setLength(Math.min(2.2, vLen * 0.22), 0.34, 0.17);
      }

      const aLen = Math.hypot(state.acc.x, state.acc.y, state.acc.z);
      if (aLen > 0.05) {
        forceArrow.visible = true;
        forceArrow.position.set(px, py, pz);
        _dir.set(state.acc.x, state.acc.y, state.acc.z).normalize();
        forceArrow.setDirection(_dir);
        forceArrow.setLength(Math.min(2.0, Math.sqrt(aLen) * 0.45), 0.34, 0.17);
      } else {
        forceArrow.visible = false;
      }

      const bScale = 0.65 + (B / 3.5) * 0.55;
      for (const a of bArrows) {
        a.setLength(3.6 * bScale, 0.4, 0.19);
      }

      const attr = trailGeo.getAttribute('position') as THREE.BufferAttribute;
      const count = Math.min(state.trail.length, maxPts);
      for (let i = 0; i < count; i++) {
        const pt = state.trail[i];
        attr.setXYZ(i, pt.x * scale, Math.max(0.35, pt.y * scale + 0.6), pt.z * scale);
      }
      attr.needsUpdate = true;
      trailGeo.setDrawRange(0, count);
    },
    captureGhostTrail: () => ghosts.captureFromLine(trailLine),
    clearGhostTrails: () => ghosts.clear(),
  };
}

// 8. KEPLER ORBITAL MECHANICS ORRERY (University Classical Mechanics)
export function buildKeplerApparatus(mats: SharedLabMaterials): ApparatusHandle {
  const group = new THREE.Group();

  // Precision Brass Ecliptic Coordinate Rings (r = 3, 6, 9)
  for (const r of [3, 6, 9]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.025, 8, 64),
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        metalness: 0.6,
        roughness: 0.45,
        transparent: true,
        opacity: 0.5,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);
  }

  // Radiant Central Star + Layered Corona Halo
  const starGroup = new THREE.Group();
  starGroup.position.y = 0.8;
  const starCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 28, 28),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  starGroup.add(starCore);
  const corona = new THREE.Mesh(
    new THREE.SphereGeometry(1.02, 24, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  starGroup.add(corona);
  const starMount = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.72, 16), mats.brass);
  starMount.position.y = -0.44;
  starGroup.add(starMount);
  group.add(starGroup);

  // Orbiting Planet Assembly (body + axial ring + moonlet)
  const planetGroup = new THREE.Group();
  const planetBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.36, 24, 24),
    new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.35,
      roughness: 0.38,
      metalness: 0.15,
    }),
  );
  planetGroup.add(planetBody);
  const planetRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.58, 0.04, 10, 32),
    mats.brass,
  );
  planetRing.rotation.x = Math.PI * 0.4;
  planetGroup.add(planetRing);
  const moonlet = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), mats.brushedSteel);
  moonlet.position.set(0.82, 0.12, 0);
  planetGroup.add(moonlet);
  group.add(planetGroup);

  // Velocity tangent arrow (Emerald) & Gravity centripetal arrow (Amber)
  const velArrow = new THREE.ArrowHelper(
    new THREE.Vector3(0, 0, 1),
    new THREE.Vector3(),
    1.5,
    0x10b981,
    0.35,
    0.18,
  );
  const gravArrow = new THREE.ArrowHelper(
    new THREE.Vector3(-1, 0, 0),
    new THREE.Vector3(),
    1.5,
    0xf59e0b,
    0.35,
    0.18,
  );
  group.add(velArrow);
  group.add(gravArrow);

  // Orbit Trajectory Line
  const maxPts = 280;
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxPts * 3), 3));
  trailGeo.setDrawRange(0, 0);
  const trailLine = new THREE.Line(
    trailGeo,
    new THREE.LineBasicMaterial({ color: 0x60a5fa }),
  );
  group.add(trailLine);

  // Swept Equal-Area Sector Fan (Kepler's Second Law visualization)
  const maxSectorTris = 30;
  const sectorGeo = new THREE.BufferGeometry();
  sectorGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(maxSectorTris * 3 * 3), 3),
  );
  sectorGeo.setDrawRange(0, 0);
  const sectorMesh = new THREE.Mesh(
    sectorGeo,
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  group.add(sectorMesh);

  const ghosts = createGhostTrailManager(group);

  return {
    group,
    update(state) {
      const orbitY = 0.8;
      planetGroup.position.set(state.pos.x, orbitY, state.pos.z);
      planetGroup.rotation.y += 0.03;

      const vLen = Math.hypot(state.vel.x, state.vel.z);
      if (vLen > 0.05) {
        velArrow.position.set(state.pos.x, orbitY, state.pos.z);
        _dir.set(state.vel.x, 0, state.vel.z).normalize();
        velArrow.setDirection(_dir);
        velArrow.setLength(Math.min(3.0, vLen * 0.45), 0.36, 0.18);
      }

      const r = Math.hypot(state.pos.x, state.pos.z);
      if (r > 0.2) {
        gravArrow.position.set(state.pos.x, orbitY, state.pos.z);
        _dir.set(-state.pos.x, 0, -state.pos.z).normalize();
        gravArrow.setDirection(_dir);
        gravArrow.setLength(Math.min(2.6, 5.2 / Math.max(1.2, r)), 0.36, 0.18);
      }

      // Update trajectory
      const attr = trailGeo.getAttribute('position') as THREE.BufferAttribute;
      const count = Math.min(state.trail.length, maxPts);
      for (let i = 0; i < count; i++) {
        const pt = state.trail[i];
        attr.setXYZ(i, pt.x, orbitY, pt.z);
      }
      attr.needsUpdate = true;
      trailGeo.setDrawRange(0, count);

      // Update equal-area swept sector triangles
      const sAttr = sectorGeo.getAttribute('position') as THREE.BufferAttribute;
      const pts = state.sectorPoints;
      const triCount = Math.min(maxSectorTris, Math.max(0, pts.length - 1));
      for (let i = 0; i < triCount; i++) {
        const pA = pts[i];
        const pB = pts[i + 1];
        const baseIdx = i * 3;
        sAttr.setXYZ(baseIdx, 0, orbitY - 0.02, 0);
        sAttr.setXYZ(baseIdx + 1, pA.x, orbitY - 0.02, pA.z);
        sAttr.setXYZ(baseIdx + 2, pB.x, orbitY - 0.02, pB.z);
      }
      sAttr.needsUpdate = true;
      sectorGeo.setDrawRange(0, triCount * 3);
    },
    captureGhostTrail: () => ghosts.captureFromLine(trailLine),
    clearGhostTrails: () => ghosts.clear(),
  };
}
