import * as THREE from 'three';

export interface WaveShaderMaterialHandle {
  material: THREE.Material;
  updateUniforms: (t: number, waveK: number, slitHalf: number, color: THREE.Color) => void;
  isGpuShader: boolean;
}

export function createWaveInterferenceShaderMaterial(
  isSoftwareGl: boolean,
): WaveShaderMaterialHandle {
  if (isSoftwareGl) {
    const fallback = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.25,
      metalness: 0.2,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    return {
      material: fallback,
      isGpuShader: false,
      updateUniforms(_t, _waveK, _slitHalf, color) {
        fallback.color.copy(color);
      },
    };
  }

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uWaveK: { value: 4.5 },
      uSlitHalf: { value: 0.8 },
      uColor: { value: new THREE.Color(0x22c55e) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWaveK;
      uniform float uSlitHalf;
      varying float vAmp;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float dx = pos.x + 3.6;
        float r1 = length(vec2(dx, pos.y - uSlitHalf));
        float r2 = length(vec2(dx, pos.y + uSlitHalf));
        float w1 = sin(uWaveK * r1 - 4.2 * uTime) / sqrt(r1 + 0.8);
        float w2 = sin(uWaveK * r2 - 4.2 * uTime) / sqrt(r2 + 0.8);
        float amp = 0.24 * (w1 + w2);
        vAmp = amp;
        pos.z += amp;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vAmp;
      varying vec2 vUv;
      void main() {
        float crest = smoothstep(-0.28, 0.32, vAmp);
        float glint = pow(max(0.0, crest), 4.0) * 0.55;
        vec3 base = mix(uColor * 0.22, uColor * 1.15, crest) + vec3(glint);
        float edgeFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        gl_FragColor = vec4(base, 0.82 * edgeFade + 0.12);
      }
    `,
  });

  return {
    material: mat,
    isGpuShader: true,
    updateUniforms(t, waveK, slitHalf, color) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uWaveK.value = waveK;
      mat.uniforms.uSlitHalf.value = slitHalf;
      (mat.uniforms.uColor.value as THREE.Color).copy(color);
    },
  };
}

export function createVolumetricBeamMaterial(
  colorHex: number,
  isSoftwareGl: boolean,
): THREE.Material {
  if (isSoftwareGl) {
    return new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
  }

  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        vUv = uv;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      void main() {
        float core = pow(abs(vNormalView.z), 1.4);
        float endSoft = smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
        float alpha = clamp((0.35 + 0.65 * core) * endSoft * uIntensity, 0.0, 0.95);
        gl_FragColor = vec4(uColor * (0.9 + 0.6 * core), alpha);
      }
    `,
  });
}

export interface FluxPulseMaterialHandle {
  material: THREE.Material;
  setTime: (t: number, speed?: number) => void;
}

export function createFluxPulseMaterial(
  colorHex: number,
  isSoftwareGl: boolean,
): FluxPulseMaterialHandle {
  if (isSoftwareGl) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    return { material: mat, setTime: () => {} };
  }

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: { value: 0 },
      uSpeed: { value: 1.2 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uSpeed;
      varying vec2 vUv;
      void main() {
        float pulse = 0.5 + 0.5 * sin((vUv.x * 18.0 - uTime * uSpeed * 4.0));
        float glow = 0.25 + 0.75 * pow(pulse, 3.0);
        gl_FragColor = vec4(uColor * (0.7 + 0.6 * glow), 0.22 + 0.58 * glow);
      }
    `,
  });

  return {
    material: mat,
    setTime(t, speed = 1.2) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uSpeed.value = speed;
    },
  };
}

export interface SolarCoronaMaterialHandle {
  material: THREE.Material;
  setTime: (t: number) => void;
}

export function createSolarCoronaMaterial(isSoftwareGl: boolean): SolarCoronaMaterialHandle {
  if (isSoftwareGl) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    return { material: mat, setTime: () => {} };
  }

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vPos;
      void main() {
        vPos = position;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormalView;
      varying vec3 vPos;
      void main() {
        float rim = pow(clamp(1.0 - abs(vNormalView.z), 0.0, 1.0), 2.1);
        float plasma = 0.82 + 0.18 * sin(vPos.x * 6.0 + uTime * 2.4) * cos(vPos.z * 6.0 - uTime * 1.9);
        vec3 col = mix(vec3(1.0, 0.55, 0.12), vec3(1.0, 0.92, 0.55), rim);
        gl_FragColor = vec4(col * plasma, rim * 0.72);
      }
    `,
  });

  return {
    material: mat,
    setTime(t) {
      mat.uniforms.uTime.value = t;
    },
  };
}
