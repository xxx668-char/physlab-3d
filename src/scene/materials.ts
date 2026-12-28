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

  ctx.fillStyle = '#111A2E';
  ctx.fillRect(0, 0, size, size);

  // Subtle fine sub-grid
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

  // Primary meter lines
  ctx.strokeStyle = 'rgba(96, 165, 250, 0.22)';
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

  // Subtle wood / brushed grain lines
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

  // Center mark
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

  // Arc scale
  const cx = size / 2;
  const cy = size * 0.72;
  const r = size * 0.44;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // Ticks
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
}

export function createSharedLabMaterials(isSoftwareGl: boolean): SharedLabMaterials {
  return {
    brass: new THREE.MeshStandardMaterial({
      color: 0xd4a44a,
      metalness: 0.88,
      roughness: 0.24,
    }),
    brushedSteel: new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.85,
      roughness: 0.3,
    }),
    darkCastIron: new THREE.MeshStandardMaterial({
      color: 0x263144,
      metalness: 0.45,
      roughness: 0.72,
    }),
    anodizedAluminum: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.72,
      roughness: 0.38,
    }),
    copper: new THREE.MeshStandardMaterial({
      color: 0xc86d42,
      metalness: 0.9,
      roughness: 0.22,
    }),
    walnutWood: new THREE.MeshStandardMaterial({
      color: 0x7c5233,
      metalness: 0.05,
      roughness: 0.76,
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
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh || (child as THREE.Line).isLine) {
      const obj = child as THREE.Mesh;
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !protectedMaterials.has(m)) {
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          m.dispose();
        }
      }
    }
  });
}
