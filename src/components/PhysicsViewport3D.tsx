import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Crosshair,
  ImageDown,
  Layers,
  Maximize2,
  Minimize2,
  MoveUpRight,
  Pause,
  Play,
  RotateCcw,
  Ruler,
  Square,
  StepForward,
  Trash2,
  Video,
} from 'lucide-react';
import { getExperimentPlugin } from '../experiments';
import type { ApparatusHandle, DragHandleSpec } from '../experiments';
import { useI18n } from '../i18n';
import { EXPERIMENT_MAP } from '../physics/catalog';
import { createDataSample, createInitialState, stepSimulation } from '../physics/engines';
import { DataSample, ExperimentId, ParamValues, SimState } from '../physics/types';
import {
  createGridFloorTexture,
  createLabNameplate,
  createProtractorTexture,
  createSharedLabMaterials,
  detectSoftwareWebGL,
  disposeObject3D,
  SharedLabMaterials,
} from '../scene/materials';

interface PhysicsViewport3DProps {
  experimentId: ExperimentId;
  params: ParamValues;
  isPlaying: boolean;
  speedMultiplier: number;
  resetToken: number;
  stepToken: number;
  onTogglePlay: () => void;
  onReset: () => void;
  onStepOnce: () => void;
  onSpeedChange: (speed: number) => void;
  onTelemetryUpdate: (expId: ExperimentId, state: SimState, sample?: DataSample) => void;
  onParamChange?: (key: string, value: number) => void;
}

type CameraPreset = 'default' | 'front' | 'top';

function applyVectorVisibility(group: THREE.Group, visible: boolean): void {
  if (visible) return;
  group.traverse((child) => {
    if (child instanceof THREE.ArrowHelper) {
      child.visible = false;
    }
  });
}

function buildApparatus(
  expId: ExperimentId,
  mats: SharedLabMaterials,
  maxAnisotropy: number,
): ApparatusHandle {
  return getExperimentPlugin(expId).buildApparatus(mats, maxAnisotropy);
}

function mountLabNameplate(
  scene: THREE.Scene,
  apparatus: ApparatusHandle,
  expId: ExperimentId,
  mats: SharedLabMaterials,
  maxAnisotropy: number,
  visible: boolean,
): THREE.Group {
  const exp = EXPERIMENT_MAP[expId];
  const nameplate = createLabNameplate(exp.title, exp.formula, mats, maxAnisotropy);
  apparatus.group.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  apparatus.group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.visible && !mesh.userData.isContactShadow) {
      meshBox.setFromObject(mesh);
      if (!meshBox.isEmpty()) box.union(meshBox);
    }
  });
  if (!box.isEmpty()) {
    const center = box.getCenter(new THREE.Vector3());
    const frontZ = Math.max(2.2, Math.min(4.2, box.max.z + 0.5));
    nameplate.position.set(center.x, 0.02, frontZ);
  } else {
    nameplate.position.set(0, 0.02, 3.2);
  }
  nameplate.visible = visible;
  scene.add(nameplate);
  return nameplate;
}

export const PhysicsViewport3D: React.FC<PhysicsViewport3DProps> = ({
  experimentId,
  params,
  isPlaying,
  speedMultiplier,
  resetToken,
  stepToken,
  onTogglePlay,
  onReset,
  onStepOnce,
  onSpeedChange,
  onTelemetryUpdate,
  onParamChange,
}) => {
  const { getExpText } = useI18n();
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [activeCamPreset, setActiveCamPreset] = useState<CameraPreset>('default');
  const [webglError, setWebglError] = useState<string | null>(null);
  const [showVectors, setShowVectors] = useState(true);
  const [showRuler, setShowRuler] = useState(true);
  const [showInstruments, setShowInstruments] = useState(false);
  const [probeCoords, setProbeCoords] = useState<{ x: number; y: number; z: number }>({
    x: 1.5,
    y: 1.8,
    z: 0,
  });
  const [supportsGhost, setSupportsGhost] = useState(false);
  const [ghostCount, setGhostCount] = useState(0);
  const [dragHint, setDragHint] = useState<string | null>(null);
  const [viewportToast, setViewportToast] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [hudStatus, setHudStatus] = useState<{
    t: number;
    statusText: string;
    statusLevel: 'nominal' | 'caution' | 'alert';
  }>({ t: 0, statusText: '就绪', statusLevel: 'nominal' });

  // Refs to share live React props with the mounted Three.js loop without re-creating WebGLRenderer
  const expIdRef = useRef<ExperimentId>(experimentId);
  const paramsRef = useRef<ParamValues>(params);
  const isPlayingRef = useRef<boolean>(isPlaying);
  const speedRef = useRef<number>(speedMultiplier);
  const onTelemetryRef = useRef(onTelemetryUpdate);
  const onParamChangeRef = useRef(onParamChange);
  const showVectorsRef = useRef(showVectors);
  const showRulerRef = useRef(showRuler);
  const showInstrumentsRef = useRef(showInstruments);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const simStateRef = useRef<SimState>(createInitialState(experimentId, params));
  const lastSampleTimeRef = useRef<number>(-1);

  // Camera transition target refs
  const camGoalPosRef = useRef<THREE.Vector3 | null>(null);
  const camGoalTargetRef = useRef<THREE.Vector3 | null>(null);

  // Scene bridge refs so experiment switches swap only the apparatus group
  const sceneBridgeRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    rulerGrid: THREE.GridHelper;
    instrumentsGroup: THREE.Group;
    nameplate: THREE.Group | null;
    mats: SharedLabMaterials;
    protectedMats: Set<THREE.Material>;
    maxAnisotropy: number;
    apparatus: ApparatusHandle | null;
  } | null>(null);

  const flashToast = (msg: string) => {
    setViewportToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setViewportToast(null);
      toastTimerRef.current = null;
    }, 2600);
  };

  useEffect(() => {
    paramsRef.current = params;
    // Immediately update instant-response experiments (e.g. ray-traced optics) or static preview when params change while paused
    const currentExpId = expIdRef.current;
    if (getExperimentPlugin(currentExpId).definition.instantUpdateOnParamChange) {
      simStateRef.current = stepSimulation(currentExpId, simStateRef.current, params, 0.001);
      sceneBridgeRef.current?.apparatus?.update(simStateRef.current, params);
      if (sceneBridgeRef.current?.apparatus) {
        applyVectorVisibility(sceneBridgeRef.current.apparatus.group, showVectorsRef.current);
      }
      const sample = createDataSample(currentExpId, simStateRef.current, params);
      onTelemetryRef.current(currentExpId, simStateRef.current, sample);
      setHudStatus({
        t: simStateRef.current.t,
        statusText: simStateRef.current.statusText,
        statusLevel: simStateRef.current.statusLevel,
      });
    } else if (!isPlayingRef.current) {
      sceneBridgeRef.current?.apparatus?.update(simStateRef.current, params);
      if (sceneBridgeRef.current?.apparatus) {
        applyVectorVisibility(sceneBridgeRef.current.apparatus.group, showVectorsRef.current);
      }
    }
  }, [params]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    speedRef.current = speedMultiplier;
  }, [speedMultiplier]);

  useEffect(() => {
    onTelemetryRef.current = onTelemetryUpdate;
  }, [onTelemetryUpdate]);

  useEffect(() => {
    onParamChangeRef.current = onParamChange;
  }, [onParamChange]);

  useEffect(() => {
    showVectorsRef.current = showVectors;
    showRulerRef.current = showRuler;
    const bridge = sceneBridgeRef.current;
    if (!bridge) return;
    bridge.rulerGrid.visible = showRuler;
    if (bridge.nameplate) {
      bridge.nameplate.visible = showRuler;
    }
    if (bridge.apparatus) {
      bridge.apparatus.setOverlayOptions?.({ showVectors, showRuler });
      bridge.apparatus.update(simStateRef.current, paramsRef.current);
      applyVectorVisibility(bridge.apparatus.group, showVectors);
    }
  }, [showVectors, showRuler]);

  useEffect(() => {
    showInstrumentsRef.current = showInstruments;
    const bridge = sceneBridgeRef.current;
    if (bridge) {
      bridge.instrumentsGroup.visible = showInstruments;
    }
  }, [showInstruments]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!isRecording) {
      setRecordSeconds(0);
      return;
    }
    const timer = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [isRecording]);

  const applyCameraPreset = (expId: ExperimentId, preset: CameraPreset, immediate = false) => {
    const exp = EXPERIMENT_MAP[expId];
    const [dx, dy, dz] = exp.defaultCamera.position;
    const [tx, ty, tz] = exp.defaultCamera.target;
    const dist = Math.hypot(dx - tx, dy - ty, dz - tz);

    let gx = dx;
    let gy = dy;
    let gz = dz;
    if (preset === 'front') {
      gx = tx;
      gy = ty + 1.2;
      gz = tz + dist;
    } else if (preset === 'top') {
      gx = tx;
      gy = ty + dist * 1.05;
      gz = tz + 0.8;
    }

    const bridge = sceneBridgeRef.current;
    if (!bridge) return;
    if (immediate) {
      bridge.camera.position.set(gx, gy, gz);
      bridge.controls.target.set(tx, ty, tz);
      bridge.controls.update();
      camGoalPosRef.current = null;
      camGoalTargetRef.current = null;
    } else {
      camGoalPosRef.current = new THREE.Vector3(gx, gy, gz);
      camGoalTargetRef.current = new THREE.Vector3(tx, ty, tz);
    }
    setActiveCamPreset(preset);
  };

  // Mount WebGLRenderer once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('当前浏览器暂不支持 WebGL 3D 渲染，请启用硬件加速或切换现代浏览器。');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(container.clientWidth, 320);
    const initH = Math.max(container.clientHeight, 260);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D 渲染上下文已暂停，正在等待恢复…');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.013);

    // Studio IBL environment map (identical across GPU & Software WebGL)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 180);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 4;
    controls.maxDistance = 48;

    controls.addEventListener('start', () => {
      camGoalPosRef.current = null;
      camGoalTargetRef.current = null;
    });

    // Warm/cool 3-point studio lighting rig (retuned to eliminate washed-out highlights)
    const hemiLight = new THREE.HemisphereLight(0xb8d4f5, 0x162033, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.85);
    keyLight.position.set(12, 18, 14);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 65;
    const d = 18;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.95);
    rimLight.position.set(-14, 10, -12);
    scene.add(rimLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const floorTex = createGridFloorTexture(maxAnisotropy);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.82,
      metalness: 0.12,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0;
    floor.receiveShadow = true;
    scene.add(floor);

    const rulerGrid = new THREE.GridHelper(32, 32, 0x3b82f6, 0x334155);
    rulerGrid.position.y = 0.02;
    (rulerGrid.material as THREE.Material).transparent = true;
    (rulerGrid.material as THREE.Material).opacity = 0.28;
    rulerGrid.visible = showRulerRef.current;
    scene.add(rulerGrid);

    const mats = createSharedLabMaterials(isSoftwareGl, maxAnisotropy);
    const protectedMats = new Set<THREE.Material>([
      mats.brass,
      mats.brushedSteel,
      mats.darkCastIron,
      mats.anodizedAluminum,
      mats.copper,
      mats.walnutWood,
      mats.accentCobalt,
      mats.accentCrimson,
      mats.accentEmerald,
      mats.accentAmber,
      mats.glassPanel,
      mats.opticalLens,
    ]);

    // Virtual 3D Measuring Instruments: Graduated Protractor + Draggable Coordinate Probe
    const instrumentsGroup = new THREE.Group();
    instrumentsGroup.visible = showInstrumentsRef.current;

    const protractorGroup = new THREE.Group();
    protractorGroup.position.set(0, 1.35, 0.08);
    const protractorTex = createProtractorTexture(maxAnisotropy);
    const protractorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 2.3),
      new THREE.MeshBasicMaterial({
        map: protractorTex,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    protractorMesh.renderOrder = 10;
    protractorGroup.add(protractorMesh);
    const protractorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), mats.brass);
    protractorKnob.position.set(0, -1.06, 0.04);
    protractorGroup.add(protractorKnob);
    instrumentsGroup.add(protractorGroup);

    const probeGroup = new THREE.Group();
    probeGroup.position.set(1.5, 1.8, 0);
    const probeSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 18, 16),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 1.15,
        roughness: 0.2,
      }),
    );
    probeGroup.add(probeSphere);
    const probeCrossMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.024, 0.024), probeCrossMat);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.64, 0.024), probeCrossMat);
    probeGroup.add(crossH);
    probeGroup.add(crossV);
    instrumentsGroup.add(probeGroup);
    scene.add(instrumentsGroup);

    const probeDragHandle: DragHandleSpec = {
      object: probeGroup,
      cursor: 'grab',
      hint: '拖动 3D 坐标探针测量空间坐标 (x, y, z)',
      dragPlaneNormal: new THREE.Vector3(0, 0, 1),
      onDrag(worldPoint) {
        const nx = Math.max(-12, Math.min(12, Math.round(worldPoint.x * 100) / 100));
        const ny = Math.max(0.05, Math.min(12, Math.round(worldPoint.y * 100) / 100));
        const nz = Math.max(-12, Math.min(12, Math.round(worldPoint.z * 100) / 100));
        probeGroup.position.set(nx, ny, nz);
        setProbeCoords({ x: nx, y: ny, z: nz });
      },
    };

    const protractorDragHandle: DragHandleSpec = {
      object: protractorKnob,
      cursor: 'grab',
      hint: '拖动量角器黄铜原点平移测角基准',
      dragPlaneNormal: new THREE.Vector3(0, 0, 1),
      onDrag(worldPoint) {
        const nx = Math.max(-10, Math.min(10, worldPoint.x));
        const ny = Math.max(1.06, Math.min(10, worldPoint.y + 1.06));
        protractorGroup.position.set(nx, ny, protractorGroup.position.z);
      },
    };

    const initialApparatus = buildApparatus(expIdRef.current, mats, maxAnisotropy);
    scene.add(initialApparatus.group);
    initialApparatus.setOverlayOptions?.({
      showVectors: showVectorsRef.current,
      showRuler: showRulerRef.current,
    });
    initialApparatus.update(simStateRef.current, paramsRef.current);
    applyVectorVisibility(initialApparatus.group, showVectorsRef.current);
    const initialNameplate = mountLabNameplate(
      scene,
      initialApparatus,
      expIdRef.current,
      mats,
      maxAnisotropy,
      showRulerRef.current,
    );
    setSupportsGhost(Boolean(initialApparatus.captureGhostTrail));

    sceneBridgeRef.current = {
      renderer,
      scene,
      camera,
      controls,
      rulerGrid,
      instrumentsGroup,
      nameplate: initialNameplate,
      mats,
      protectedMats,
      maxAnisotropy,
      apparatus: initialApparatus,
    };

    // 3D Raycasting Direct Pointer Drag & Click Interaction
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const intersectPt = new THREE.Vector3();
    const tmpWorldPos = new THREE.Vector3();
    let dragSession: {
      handle: DragHandleSpec;
      plane: THREE.Plane;
      startX: number;
      startY: number;
      moved: boolean;
    } | null = null;

    const updateNdc = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const pickDragHandle = (ev: PointerEvent): DragHandleSpec | null => {
      const appHandles = sceneBridgeRef.current?.apparatus?.getDragHandles?.() ?? [];
      const handles = showInstrumentsRef.current
        ? [probeDragHandle, protractorDragHandle, ...appHandles]
        : appHandles;
      if (handles.length === 0) return null;
      updateNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      const targets = handles.map((h) => h.object);
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length === 0) return null;
      const hitObj = hits[0].object;
      for (const h of handles) {
        let cur: THREE.Object3D | null = hitObj;
        while (cur) {
          if (cur === h.object) return h;
          cur = cur.parent;
        }
      }
      return null;
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      const handle = pickDragHandle(ev);
      if (!handle) return;
      ev.stopPropagation();
      controls.enabled = false;
      const planeNormal = handle.dragPlaneNormal
        ? handle.dragPlaneNormal.clone().normalize()
        : new THREE.Vector3(0, 0, 1);
      const planePoint = handle.dragPlanePoint
        ? handle.dragPlanePoint.clone()
        : handle.object.getWorldPosition(tmpWorldPos).clone();
      dragSession = {
        handle,
        plane: new THREE.Plane().setFromNormalAndCoplanarPoint(planeNormal, planePoint),
        startX: ev.clientX,
        startY: ev.clientY,
        moved: false,
      };
      renderer.domElement.style.cursor = 'grabbing';
      try {
        renderer.domElement.setPointerCapture(ev.pointerId);
      } catch {
        // Ignore capture failure in synthetic events
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (dragSession) {
        if (Math.hypot(ev.clientX - dragSession.startX, ev.clientY - dragSession.startY) > 4) {
          dragSession.moved = true;
        }
        updateNdc(ev);
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.ray.intersectPlane(dragSession.plane, intersectPt)) {
          if (dragSession.handle.onDrag) {
            const updates = dragSession.handle.onDrag(intersectPt, paramsRef.current);
            if (updates && onParamChangeRef.current) {
              for (const [k, v] of Object.entries(updates)) {
                if (typeof v === 'number' && paramsRef.current[k] !== v) {
                  onParamChangeRef.current(k, v);
                }
              }
            }
          }
          if (dragSession.handle.onDragState) {
            const nextState = dragSession.handle.onDragState(
              intersectPt,
              simStateRef.current,
              paramsRef.current,
            );
            if (nextState) {
              simStateRef.current = nextState;
              sceneBridgeRef.current?.apparatus?.update(nextState, paramsRef.current);
              if (sceneBridgeRef.current?.apparatus) {
                applyVectorVisibility(sceneBridgeRef.current.apparatus.group, showVectorsRef.current);
              }
            }
          }
        }
        return;
      }

      const hovered = pickDragHandle(ev);
      if (hovered) {
        renderer.domElement.style.cursor = hovered.cursor ?? 'grab';
        setDragHint(hovered.hint);
      } else {
        renderer.domElement.style.cursor = '';
        setDragHint(null);
      }
    };

    const endDrag = (ev: PointerEvent) => {
      if (!dragSession) return;
      const finished = dragSession;
      dragSession = null;
      controls.enabled = true;
      renderer.domElement.style.cursor = '';
      try {
        renderer.domElement.releasePointerCapture(ev.pointerId);
      } catch {
        // Ignore release errors
      }
      if (!finished.moved && finished.handle.onClick && onParamChangeRef.current) {
        const updates = finished.handle.onClick(paramsRef.current);
        if (updates) {
          for (const [k, v] of Object.entries(updates)) {
            if (typeof v === 'number') {
              onParamChangeRef.current(k, v);
            }
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', endDrag);
    renderer.domElement.addEventListener('pointercancel', endDrag);

    const defCam = EXPERIMENT_MAP[expIdRef.current].defaultCamera;
    camera.position.set(...defCam.position);
    controls.target.set(...defCam.target);
    controls.update();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 240);
      const h = Math.max(container.clientHeight, 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let disposed = false;
    let frameId = 0;
    let lastPerf = performance.now();
    let lastUiEmit = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync) {
        gl.flush();
        const poll = () => {
          if (disposed) {
            gl.deleteSync(sync);
            return;
          }
          const st = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.min((now - lastPerf) / 1000, 0.08);
      lastPerf = now;

      // Smooth camera preset damping
      if (camGoalPosRef.current && camGoalTargetRef.current) {
        const alpha = 1 - Math.exp(-7 * rawDt);
        camera.position.lerp(camGoalPosRef.current, alpha);
        controls.target.lerp(camGoalTargetRef.current, alpha);
        if (
          camera.position.distanceTo(camGoalPosRef.current) < 0.04 &&
          controls.target.distanceTo(camGoalTargetRef.current) < 0.04
        ) {
          camera.position.copy(camGoalPosRef.current);
          controls.target.copy(camGoalTargetRef.current);
          camGoalPosRef.current = null;
          camGoalTargetRef.current = null;
        }
      }
      controls.update();

      // Advance physics simulation when playing
      if (isPlayingRef.current) {
        const expId = expIdRef.current;
        const simDt = Math.min(rawDt * speedRef.current, 0.05);
        simStateRef.current = stepSimulation(expId, simStateRef.current, paramsRef.current, simDt);
        sceneBridgeRef.current?.apparatus?.update(simStateRef.current, paramsRef.current);
        if (sceneBridgeRef.current?.apparatus) {
          applyVectorVisibility(sceneBridgeRef.current.apparatus.group, showVectorsRef.current);
        }

        const expDef = EXPERIMENT_MAP[expId];
        let newSample: DataSample | undefined;
        if (
          lastSampleTimeRef.current < 0 ||
          simStateRef.current.t - lastSampleTimeRef.current >= expDef.sampleInterval
        ) {
          lastSampleTimeRef.current = simStateRef.current.t;
          newSample = createDataSample(expId, simStateRef.current, paramsRef.current);
        }

        if (now - lastUiEmit >= 100 || newSample) {
          lastUiEmit = now;
          onTelemetryRef.current(expId, simStateRef.current, newSample);
          setHudStatus({
            t: simStateRef.current.t,
            statusText: simStateRef.current.statusText,
            statusLevel: simStateRef.current.statusLevel,
          });
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    // Initial HUD emit
    const initSample = createDataSample(expIdRef.current, simStateRef.current, paramsRef.current);
    onTelemetryRef.current(expIdRef.current, simStateRef.current, initSample);
    setHudStatus({
      t: simStateRef.current.t,
      statusText: simStateRef.current.statusText,
      statusLevel: simStateRef.current.statusLevel,
    });

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', endDrag);
      renderer.domElement.removeEventListener('pointercancel', endDrag);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.enabled = true;
      controls.dispose();
      if (sceneBridgeRef.current?.apparatus) {
        scene.remove(sceneBridgeRef.current.apparatus.group);
        disposeObject3D(sceneBridgeRef.current.apparatus.group, protectedMats);
      }
      if (sceneBridgeRef.current?.nameplate) {
        scene.remove(sceneBridgeRef.current.nameplate);
        disposeObject3D(sceneBridgeRef.current.nameplate, protectedMats);
      }
      scene.remove(instrumentsGroup);
      disposeObject3D(instrumentsGroup, protectedMats);
      floor.geometry.dispose();
      floorMat.dispose();
      floorTex.dispose();
      rulerGrid.geometry.dispose();
      (rulerGrid.material as THREE.Material).dispose();
      protectedMats.forEach((m) => m.dispose());
      mats.proceduralMaps.forEach((t) => t.dispose());
      mats.shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneBridgeRef.current = null;
    };
  }, []);

  // Swap 3D apparatus cleanly when experimentId changes
  useEffect(() => {
    expIdRef.current = experimentId;
    const bridge = sceneBridgeRef.current;
    if (!bridge) return;

    if (bridge.apparatus) {
      bridge.scene.remove(bridge.apparatus.group);
      disposeObject3D(bridge.apparatus.group, bridge.protectedMats);
    }
    if (bridge.nameplate) {
      bridge.scene.remove(bridge.nameplate);
      disposeObject3D(bridge.nameplate, bridge.protectedMats);
      bridge.nameplate = null;
    }

    simStateRef.current = createInitialState(experimentId, paramsRef.current);
    lastSampleTimeRef.current = 0;

    const nextApp = buildApparatus(experimentId, bridge.mats, bridge.maxAnisotropy);
    bridge.scene.add(nextApp.group);
    nextApp.setOverlayOptions?.({
      showVectors: showVectorsRef.current,
      showRuler: showRulerRef.current,
    });
    nextApp.update(simStateRef.current, paramsRef.current);
    applyVectorVisibility(nextApp.group, showVectorsRef.current);
    bridge.apparatus = nextApp;
    bridge.nameplate = mountLabNameplate(
      bridge.scene,
      nextApp,
      experimentId,
      bridge.mats,
      bridge.maxAnisotropy,
      showRulerRef.current,
    );
    setSupportsGhost(Boolean(nextApp.captureGhostTrail));
    setGhostCount(0);
    setDragHint(null);

    applyCameraPreset(experimentId, 'default', true);
    const sample = createDataSample(experimentId, simStateRef.current, paramsRef.current);
    onTelemetryRef.current(experimentId, simStateRef.current, sample);
    setHudStatus({
      t: simStateRef.current.t,
      statusText: simStateRef.current.statusText,
      statusLevel: simStateRef.current.statusLevel,
    });
  }, [experimentId]);

  // Handle explicit reset button
  useEffect(() => {
    if (resetToken === 0) return;
    simStateRef.current = createInitialState(expIdRef.current, paramsRef.current);
    lastSampleTimeRef.current = 0;
    sceneBridgeRef.current?.apparatus?.update(simStateRef.current, paramsRef.current);
    if (sceneBridgeRef.current?.apparatus) {
      applyVectorVisibility(sceneBridgeRef.current.apparatus.group, showVectorsRef.current);
    }
    const sample = createDataSample(expIdRef.current, simStateRef.current, paramsRef.current);
    onTelemetryRef.current(expIdRef.current, simStateRef.current, sample);
    setHudStatus({
      t: simStateRef.current.t,
      statusText: simStateRef.current.statusText,
      statusLevel: simStateRef.current.statusLevel,
    });
  }, [resetToken]);

  // Handle manual single-step forward (+0.05s)
  useEffect(() => {
    if (stepToken === 0) return;
    const expId = expIdRef.current;
    simStateRef.current = stepSimulation(expId, simStateRef.current, paramsRef.current, 0.05);
    sceneBridgeRef.current?.apparatus?.update(simStateRef.current, paramsRef.current);
    if (sceneBridgeRef.current?.apparatus) {
      applyVectorVisibility(sceneBridgeRef.current.apparatus.group, showVectorsRef.current);
    }
    const sample = createDataSample(expId, simStateRef.current, paramsRef.current);
    onTelemetryRef.current(expId, simStateRef.current, sample);
    setHudStatus({
      t: simStateRef.current.t,
      statusText: simStateRef.current.statusText,
      statusLevel: simStateRef.current.statusLevel,
    });
  }, [stepToken]);

  const handleCaptureGhost = () => {
    const ok = sceneBridgeRef.current?.apparatus?.captureGhostTrail?.() ?? false;
    if (ok) {
      setGhostCount((n) => Math.min(4, n + 1));
      flashToast('已保留当前轨迹作为对比留影');
    } else {
      flashToast('当前轨迹点数不足，请先运行仿真');
    }
  };

  const handleClearGhosts = () => {
    sceneBridgeRef.current?.apparatus?.clearGhostTrails?.();
    setGhostCount(0);
    flashToast('已清除全部对比留影');
  };

  const handleScreenshotPng = () => {
    const bridge = sceneBridgeRef.current;
    if (!bridge) return;
    try {
      bridge.renderer.render(bridge.scene, bridge.camera);
      const dataUrl = bridge.renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${experimentId}_3d.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      flashToast('已导出高清 PNG 截图');
    } catch {
      flashToast('当前环境不支持导出截图');
    }
  };

  const handleToggleRecord = () => {
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    const bridge = sceneBridgeRef.current;
    if (!bridge || typeof MediaRecorder === 'undefined' || !bridge.renderer.domElement.captureStream) {
      flashToast('当前浏览器不支持 WebM 录像');
      return;
    }
    try {
      const stream = bridge.renderer.domElement.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType });
      recordChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${expIdRef.current}_3d.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        flashToast('已导出 WebM 仿真录像');
      };
      recorder.start();
      recorderRef.current = recorder;
      setIsRecording(true);
      flashToast('开始录制 3D 视口（点击“停止”保存）');
    } catch {
      flashToast('无法启动录像，请重试');
    }
  };

  const handleToggleFullscreen = async () => {
    const el = viewportRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await el.requestFullscreen();
      }
    } catch {
      flashToast('浏览器限制了全屏模式');
    }
  };

  const exp = EXPERIMENT_MAP[experimentId];
  const expText = getExpText(exp);

  const statusColorClass =
    hudStatus.statusLevel === 'alert'
      ? 'text-red-300'
      : hudStatus.statusLevel === 'caution'
        ? 'text-amber-300'
        : 'text-emerald-300';

  return (
    <div
      ref={viewportRef}
      className="relative flex-1 min-h-[380px] h-full w-full overflow-hidden bg-[#0D1424]"
      data-testid="physics-viewport-3d"
      data-experiment={experimentId}
      data-playing={isPlaying ? 'true' : 'false'}
    >
      {/* Dedicated isolated WebGL canvas host */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {webglError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0D1424] p-6 text-center">
          <div className="max-w-md border border-slate-700 bg-slate-900 px-6 py-5 rounded-lg text-slate-200">
            <p className="text-base font-semibold mb-1">3D 视图暂不可用</p>
            <p className="text-sm text-slate-400">{webglError}</p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Experiment Spec Header (solid rgba surface, no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 sm:top-4 sm:left-4 z-10 flex flex-col gap-1.5 max-w-[min(420px,calc(100%-12rem))]">
        <div className="rounded-lg border border-slate-700/80 bg-[#0F172A]/90 px-3 py-2 sm:px-4 sm:py-3 text-slate-100">
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-400">
            <span>{expText.stageLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{exp.gradeRange}</span>
            <span aria-hidden="true">·</span>
            <span>{expText.branch}</span>
          </div>
          <h1 className="text-sm sm:text-lg font-semibold tracking-tight text-white">{expText.title}</h1>
          <p className="mt-0.5 sm:mt-1 font-mono text-[11px] sm:text-xs text-sky-300 truncate">{exp.formula}</p>
          <div className="mt-1.5 sm:mt-2 flex items-center gap-2.5 border-t border-slate-800 pt-1 text-[11px] sm:text-xs">
            <span className="font-mono tabular-nums text-slate-300">
              t = {hudStatus.t.toFixed(2)} s
            </span>
            <span aria-hidden="true" className="text-slate-600">
              /
            </span>
            <span className={`font-medium ${statusColorClass}`}>{hudStatus.statusText}</span>
          </div>
        </div>

        {/* Virtual Coordinate Probe Telemetry Pill (stacked cleanly below HUD, zero dock overlap) */}
        {showInstruments && (
          <div className="w-fit rounded-lg border border-amber-500/40 bg-[#0F172A]/92 px-2.5 py-1 text-[11px] font-mono tabular-nums text-amber-200">
            <span className="text-amber-400 font-sans font-medium mr-1.5">探针</span>
            x={probeCoords.x.toFixed(2)}m · y={probeCoords.y.toFixed(2)}m · z={probeCoords.z.toFixed(2)}m · |r|=
            {Math.hypot(probeCoords.x, probeCoords.y, probeCoords.z).toFixed(2)}m
          </div>
        )}
      </div>

      {/* Top-Right Multipurpose 3D Viewport Toolbox */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 z-10 flex flex-wrap items-center justify-end gap-1 rounded-lg border border-slate-700/80 bg-[#0F172A]/92 p-1 text-slate-200 max-w-[calc(100%-1.5rem)]">
        <button
          type="button"
          onClick={() => setShowVectors((v) => !v)}
          title="切换矢量箭头显示"
          aria-pressed={showVectors}
          className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
            showVectors ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <MoveUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">矢量</span>
        </button>

        <button
          type="button"
          onClick={() => setShowRuler((v) => !v)}
          title="切换坐标网格、标尺与实验铭牌"
          aria-pressed={showRuler}
          className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
            showRuler ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">标尺</span>
        </button>

        <button
          type="button"
          onClick={() => setShowInstruments((v) => !v)}
          title="切换虚拟量角器与三维坐标探针"
          aria-pressed={showInstruments}
          className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
            showInstruments ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">量具</span>
        </button>

        {supportsGhost && (
          <>
            <button
              type="button"
              onClick={handleCaptureGhost}
              title="保留当前轨迹用于叠影对比"
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">留影</span>
              {ghostCount > 0 && (
                <span className="font-mono text-[10px] rounded bg-amber-500/25 px-1">{ghostCount}</span>
              )}
            </button>
            {ghostCount > 0 && (
              <button
                type="button"
                onClick={handleClearGhosts}
                title="清除对比留影"
                aria-label="清除对比留影"
                className="inline-flex items-center rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-red-300 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </>
        )}

        <div className="h-3.5 w-px bg-slate-700 mx-0.5 hidden sm:block" aria-hidden="true" />

        <button
          type="button"
          onClick={handleScreenshotPng}
          title="导出高清 PNG 截图"
          aria-label="导出高清 PNG 截图"
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <ImageDown className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden md:inline">截图</span>
        </button>

        <button
          type="button"
          onClick={handleToggleRecord}
          title={isRecording ? '停止录像并下载 WebM' : '录制 WebM 视频'}
          className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
            isRecording ? 'bg-red-500/25 text-red-300' : 'text-slate-200 hover:bg-slate-800'
          }`}
        >
          {isRecording ? (
            <>
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              <span className="font-mono tabular-nums">{recordSeconds}s</span>
            </>
          ) : (
            <>
              <Video className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">录像</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleToggleFullscreen}
          title={isFullscreen ? '退出全屏演示' : '全屏演示模式'}
          aria-label={isFullscreen ? '退出全屏演示' : '全屏演示模式'}
          className="inline-flex items-center rounded p-1 text-slate-200 hover:bg-slate-800 transition-colors"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Interactive 3D Hover Hint & Viewport Toast */}
      {(dragHint || viewportToast) && (
        <div className="pointer-events-none absolute top-14 right-4 z-10 flex flex-col items-end gap-1.5">
          {viewportToast && (
            <div
              role="status"
              className="rounded-md border border-emerald-500/40 bg-[#0F172A]/92 px-3 py-1.5 text-[11px] font-medium text-emerald-300"
            >
              {viewportToast}
            </div>
          )}
          {dragHint && (
            <div className="rounded-md border border-sky-500/40 bg-[#0F172A]/92 px-2.5 py-1 text-[11px] text-sky-200">
              {dragHint}
            </div>
          )}
        </div>
      )}

      {/* Collapsible Bottom-Center Transport & Camera Control Dock (Zero Viewport Occlusion) */}
      <div className="absolute bottom-3 sm:bottom-4 left-1/2 z-10 -translate-x-1/2 max-w-[calc(100%-1rem)]">
        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            aria-expanded={!dockCollapsed}
            aria-label={dockCollapsed ? '展开控制栏' : '收起控制栏'}
            className="mb-1.5 inline-flex items-center gap-1 rounded-md border border-slate-700 bg-[#0F172A]/95 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            <span>{dockCollapsed ? '展开控制栏' : '收起控制栏'}</span>
          </button>

          {!dockCollapsed && (
            <div className="flex items-center justify-center gap-1.5 sm:gap-2 rounded-lg border border-slate-700/90 bg-[#0F172A]/95 px-2.5 py-1.5 text-slate-100 shadow-lg whitespace-nowrap">
              {/* Primary transport */}
              <button
                type="button"
                onClick={onTogglePlay}
                className="inline-flex items-center gap-1 rounded-md bg-[#1D4ED8] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? '暂停' : '运行'}</span>
              </button>

              <button
                type="button"
                onClick={onStepOnce}
                aria-label="单步步进"
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>单步</span>
              </button>

              <button
                type="button"
                onClick={onReset}
                aria-label="重置仿真"
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>重置</span>
              </button>

              <div className="h-4 w-px bg-slate-700 mx-0.5 hidden sm:block" aria-hidden="true" />

              {/* Speed multiplier */}
              <div className="hidden sm:flex items-center rounded-md bg-slate-800 p-0.5" role="group" aria-label="仿真倍速">
                {[0.5, 1, 2].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => onSpeedChange(sp)}
                    className={`rounded px-2 py-1 text-xs font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                      speedMultiplier === sp
                        ? 'bg-slate-200 text-slate-900 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {sp}×
                  </button>
                ))}
              </div>

              <div className="h-4 w-px bg-slate-700 mx-0.5 hidden md:block" aria-hidden="true" />

              {/* Camera presets */}
              <div className="hidden md:flex items-center gap-1" role="group" aria-label="3D视角切换">
                <Camera className="h-3.5 w-3.5 text-slate-400 mr-0.5" aria-hidden="true" />
                {(
                  [
                    { id: 'default', label: '默认' },
                    { id: 'front', label: '正视' },
                    { id: 'top', label: '俯视' },
                  ] as const
                ).map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => applyCameraPreset(experimentId, cam.id)}
                    className={`rounded px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 ${
                      activeCamPreset === cam.id
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white border border-transparent'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
