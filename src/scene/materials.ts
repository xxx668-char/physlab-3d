import * as THREE from 'three';

let cachedSoftwareGl: boolean | null = null;

export function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  if (typeof document === 'undefined') {
    cachedSoftwareGl = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      cachedSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    cachedSoftwareGl = true;
  }
  return cachedSoftwareGl;
}

export function createGridFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0E1729';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  const sub = size / 8;
  for (let i = 0; i <= 8; i++) {
    const p = i * sub;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(96, 165, 250, 0.2)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createProceduralSurfaceMap(
  kind: 'wood' | 'brushed' | 'iron',
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  if (kind === 'wood') {
    for (let y = 0; y < size; y++) {
      const wave = Math.sin(y * 0.11) * 18 + Math.sin(y * 0.37) * 9;
      const tone = Math.max(40, Math.min(220, Math.round(128 + wave)));
      ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
      ctx.fillRect(0, y, size, 1);
    }
    ctx.strokeStyle = 'rgba(30,20,10,0.22)';
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      const y0 = (i / 18) * size;
      ctx.moveTo(0, y0);
      ctx.bezierCurveTo(size * 0.3, y0 + Math.sin(i) * 8, size * 0.7, y0 - Math.cos(i) * 8, size, y0);
      ctx.stroke();
    }
  } else if (kind === 'brushed') {
    for (let y = 0; y < size; y++) {
      const v = 115 + ((y * 37) % 32);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, size, 1);
    }
    for (let i = 0; i < 240; i++) {
      const y = (i * 53) % size;
      const x = (i * 97) % size;
      const w = 30 + ((i * 29) % 100);
      const bright = i % 2 === 0 ? 185 : 92;
      ctx.fillStyle = `rgba(${bright},${bright},${bright},0.35)`;
      ctx.fillRect(x, y, w, 1);
    }
  } else {
    // Micro-pitted cast iron bump texture
    for (let i = 0; i < 2600; i++) {
      const x = (i * 73) % size;
      const y = (i * 137) % size;
      const v = 90 + ((i * 41) % 75);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRulerTexture(
  maxAnisotropy: number,
  bgHex = '#C8A97E',
  inkHex = '#1E293B',
  ticks = 40,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 128);

  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < 128; y += 6) {
    ctx.fillRect(0, y, 1024, 2);
  }

  ctx.strokeStyle = inkHex;
  ctx.fillStyle = inkHex;
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';

  const step = 1024 / ticks;
  for (let i = 0; i <= ticks; i++) {
    const x = i * step;
    const isMajor = i % 5 === 0;
    const h = isMajor ? 48 : 24;
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();

    if (isMajor && i > 0 && i < ticks) {
      const label = Math.abs(i - ticks / 2).toString();
      ctx.fillText(label, x, 80);
    }
  }

  ctx.fillStyle = '#B91C1C';
  ctx.fillRect(510, 0, 4, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createMeterDialTexture(
  maxAnisotropy: number,
  label: string,
  unit: string,
  maxVal: number,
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

  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (1.15 + (0.7 * i) / 10);
    const inner = i % 2 === 0 ? r - 14 : r - 8;
    ctx.strokeStyle = i >= 8 ? '#DC2626' : '#0F172A';
    ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.stroke();
  }

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy - 20);

  ctx.fillStyle = '#475569';
  ctx.font = '18px monospace';
  ctx.fillText(`0–${maxVal}${unit}`, cx, cy + 36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createProtractorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size / 2;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size / 2);
  const cx = size / 2;
  const cy = size / 2 - 4;
  const outerR = size / 2 - 12;
  const innerR = outerR * 0.42;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, Math.PI, 0, false);
  ctx.arc(cx, cy, innerR, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, Math.PI, 0, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, Math.PI, 0, false);
  ctx.stroke();

  ctx.fillStyle = '#E0F2FE';
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let deg = 0; deg <= 180; deg += 5) {
    const rad = Math.PI - (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 15 === 0;
    const tickLen = isMajor ? 22 : isMid ? 14 : 8;
    ctx.strokeStyle = isMajor ? '#FBBF24' : 'rgba(186, 230, 253, 0.7)';
    ctx.lineWidth = isMajor ? 2.5 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * (outerR - tickLen), cy - Math.sin(rad) * (outerR - tickLen));
    ctx.lineTo(cx + Math.cos(rad) * outerR, cy - Math.sin(rad) * outerR);
    ctx.stroke();

    if (isMajor) {
      const lr = outerR - 38;
      ctx.fillText(`${deg}°`, cx + Math.cos(rad) * lr, cy - Math.sin(rad) * lr);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLabNameplate(
  title: string,
  subtitle: string,
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): THREE.Group {
  const group = new THREE.Group();
  group.userData.isNameplate = true;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.16, 0.72), mats.darkCastIron);
  plinth.position.y = 0.08;
  group.add(plinth);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.68, 0.08), mats.brass);
  frame.position.set(0, 0.4, 0);
  frame.rotation.x = -0.34;
  group.add(frame);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#D4A44A';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title.slice(0, 16), 256, 48);

  ctx.fillStyle = '#7DD3FC';
  ctx.font = '20px monospace';
  ctx.fillText(subtitle.slice(0, 32), 256, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(2.56, 0.58),
    new THREE.MeshBasicMaterial({ map: tex }),
  );
  face.position.set(0, 0.4, 0.046);
  face.rotation.x = -0.34;
  group.add(face);

  return group;
}

export interface RibbonTrailHandle {
  group: THREE.Group;
  primaryLine: THREE.Line;
  setColor: (hex: number) => void;
  update: (points: Array<{ x: number; y: number; z: number }>) => void;
}

export function createRibbonTrail(
  maxPoints: number,
  colorHex: number,
  isSoftwareGl: boolean,
): RibbonTrailHandle {
  const group = new THREE.Group();

  const primaryGeo = new THREE.BufferGeometry();
  primaryGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxPoints * 3), 3));
  primaryGeo.setDrawRange(0, 0);
  const primaryMat = new THREE.LineBasicMaterial({ color: colorHex });
  const primaryLine = new THREE.Line(primaryGeo, primaryMat);
  group.add(primaryLine);

  // Dual-offset glowing aura lines in hardware WebGL for rich ribbon thickness
  let glowA: THREE.Line | null = null;
  let glowB: THREE.Line | null = null;
  let glowMat: THREE.LineBasicMaterial | null = null;

  if (!isSoftwareGl) {
    glowMat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    glowA = new THREE.Line(primaryGeo, glowMat);
    glowA.position.set(0, 0.03, 0.025);
    glowB = new THREE.Line(primaryGeo, glowMat);
    glowB.position.set(0, -0.03, -0.025);
    group.add(glowA);
    group.add(glowB);
  }

  return {
    group,
    primaryLine,
    setColor(hex: number) {
      primaryMat.color.setHex(hex);
      glowMat?.color.setHex(hex);
    },
    update(points) {
      const attr = primaryGeo.getAttribute('position') as THREE.BufferAttribute;
      const count = Math.min(points.length, maxPoints);
      for (let i = 0; i < count; i++) {
        const p = points[i];
        attr.setXYZ(i, p.x, p.y, p.z);
      }
      attr.needsUpdate = true;
      primaryGeo.setDrawRange(0, count);
    },
  };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.55)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.22)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowDisc(
  radius: number,
  shadowTex: THREE.Texture,
  y = 0.015,
): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 32);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.userData.isContactShadow = true;
  return mesh;
}

export interface SharedLabMaterials {
  brass: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshStandardMaterial;
  darkCastIron: THREE.MeshStandardMaterial;
  anodizedAluminum: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  walnutWood: THREE.MeshStandardMaterial;
  accentCobalt: THREE.MeshStandardMaterial;
  accentCrimson: THREE.MeshStandardMaterial;
  accentEmerald: THREE.MeshStandardMaterial;
  accentAmber: THREE.MeshStandardMaterial;
  glassPanel: THREE.MeshPhysicalMaterial;
  opticalLens: THREE.MeshPhysicalMaterial;
  shadowTex: THREE.CanvasTexture;
  isSoftwareGl: boolean;
  proceduralMaps: THREE.Texture[];
}

export function createSharedLabMaterials(
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
): SharedLabMaterials {
  const proceduralMaps: THREE.Texture[] = [];
  let woodMap: THREE.Texture | undefined;
  let brushedMap: THREE.Texture | undefined;
  let ironMap: THREE.Texture | undefined;

  if (!isSoftwareGl && typeof document !== 'undefined') {
    woodMap = createProceduralSurfaceMap('wood', maxAnisotropy);
    brushedMap = createProceduralSurfaceMap('brushed', maxAnisotropy);
    ironMap = createProceduralSurfaceMap('iron', maxAnisotropy);
    proceduralMaps.push(woodMap, brushedMap, ironMap);
  }

  return {
    brass: new THREE.MeshStandardMaterial({
      color: 0xd4a44a,
      metalness: 0.88,
      roughness: 0.24,
    }),
    brushedSteel: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.86,
      roughness: 0.28,
      bumpMap: brushedMap,
      bumpScale: 0.015,
      roughnessMap: brushedMap,
    }),
    darkCastIron: new THREE.MeshStandardMaterial({
      color: 0x222c3e,
      metalness: 0.42,
      roughness: 0.76,
      bumpMap: ironMap,
      bumpScale: 0.025,
    }),
    anodizedAluminum: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.72,
      roughness: 0.36,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xc86d42,
      metalness: 0.9,
      roughness: 0.22,
    }),
    walnutWood: new THREE.MeshStandardMaterial({
      color: 0x7c5233,
      metalness: 0.06,
      roughness: 0.72,
      bumpMap: woodMap,
      bumpScale: 0.022,
      roughnessMap: woodMap,
    }),
    accentCobalt: new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      metalness: 0.25,
      roughness: 0.32,
    }),
    accentCrimson: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      metalness: 0.25,
      roughness: 0.35,
    }),
    accentEmerald: new THREE.MeshStandardMaterial({
      color: 0x10b981,
      metalness: 0.25,
      roughness: 0.35,
    }),
    accentAmber: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.3,
      roughness: 0.3,
    }),
    glassPanel: new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      metalness: 0.05,
      roughness: 0.08,
      transmission: isSoftwareGl ? 0 : 0.82,
      transparent: true,
      opacity: isSoftwareGl ? 0.24 : 0.92,
      ior: 1.48,
      thickness: 0.2,
      depthWrite: false,
    }),
    opticalLens: new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      metalness: 0.05,
      roughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.92,
      transparent: true,
      opacity: isSoftwareGl ? 0.45 : 0.96,
      ior: 1.56,
      thickness: 0.6,
      clearcoat: 1.0,
      depthWrite: false,
    }),
    shadowTex: createContactShadowTexture(),
    isSoftwareGl,
    proceduralMaps,
  };
}

export interface GhostTrailManager {
  captureFromLine: (sourceLine: THREE.Line) => boolean;
  clear: () => void;
}

const GHOST_COLORS = [0xf59e0b, 0x10b981, 0xc084fc, 0xf43f5e];

export function createGhostTrailManager(parent: THREE.Group, maxGhosts = 4): GhostTrailManager {
  const ghosts: THREE.Line[] = [];
  let colorIdx = 0;

  const disposeLine = (line: THREE.Line) => {
    parent.remove(line);
    line.geometry?.dispose();
    const mat = line.material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else {
      mat?.dispose();
    }
  };

  return {
    captureFromLine(sourceLine: THREE.Line): boolean {
      const geo = sourceLine.geometry;
      const attr = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
      if (!attr) return false;
      const drawCount = geo.drawRange.count;
      const count = drawCount > 0 ? Math.min(drawCount, attr.count) : attr.count;
      if (count < 2) return false;

      const copyArr = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        copyArr[i * 3] = attr.getX(i);
        copyArr[i * 3 + 1] = attr.getY(i);
        copyArr[i * 3 + 2] = attr.getZ(i);
      }

      if (ghosts.length >= maxGhosts) {
        const oldest = ghosts.shift();
        if (oldest) disposeLine(oldest);
      }

      const ghostGeo = new THREE.BufferGeometry();
      ghostGeo.setAttribute('position', new THREE.BufferAttribute(copyArr, 3));
      const ghostMat = new THREE.LineBasicMaterial({
        color: GHOST_COLORS[colorIdx % GHOST_COLORS.length],
        transparent: true,
        opacity: 0.65,
      });
      colorIdx += 1;
      const ghostLine = new THREE.Line(ghostGeo, ghostMat);
      ghostLine.userData.isGhostTrail = true;
      parent.add(ghostLine);
      ghosts.push(ghostLine);
      return true;
    },
    clear(): void {
      while (ghosts.length > 0) {
        const line = ghosts.pop();
        if (line) disposeLine(line);
      }
    },
  };
}

export function disposeObject3D(root: THREE.Object3D, protectedMaterials: Set<THREE.Material>): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();

  root.traverse((child) => {
    const obj = child as THREE.Mesh;
    if (obj.isMesh || (child as THREE.Line).isLine || (child as THREE.Points).isPoints) {
      if (obj.geometry && !disposedGeos.has(obj.geometry)) {
        disposedGeos.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !protectedMaterials.has(m) && !disposedMats.has(m)) {
          disposedMats.add(m);
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.bumpMap?.dispose();
          std.roughnessMap?.dispose();
          std.emissiveMap?.dispose();
          if ((m as THREE.ShaderMaterial).isShaderMaterial) {
            const uniforms = (m as THREE.ShaderMaterial).uniforms;
            if (uniforms) {
              for (const u of Object.values(uniforms)) {
                if (u?.value && (u.value as THREE.Texture).isTexture) {
                  (u.value as THREE.Texture).dispose();
                }
              }
            }
          }
          m.dispose();
        }
      }
    }
  });
}
