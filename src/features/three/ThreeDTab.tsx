import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Box, RotateCcw, Eye, EyeOff, UnfoldVertical, ScanLine, Play, Pause, Info, AlertCircle, Move3d, Palette, Layers, X
} from 'lucide-react';
import { buildFoldingGroup, supportsFolding } from './FoldingSolid';
import { useApp } from '../../context';
import type { SolidKind, ThreeState } from '../../types';
import { formatMeasure } from '../../lib/digits';
import { MathText } from '../../components/MathText';
import { NetDiagram } from './NetDiagram';

const SOLIDS: { id: SolidKind; label: string; emoji: string; hint: string }[] = [
  { id: 'cube', label: 'مکعب', emoji: '🧊', hint: '۶ وجه مربعی برابر' },
  { id: 'cuboid', label: 'مکعب مستطیل', emoji: '📦', hint: '۶ وجه مستطیلی' },
  { id: 'prism', label: 'منشور', emoji: '🔺', hint: 'منشور مثلثی قائم' },
  { id: 'pyramid', label: 'هرم', emoji: '🔻', hint: 'هرم با قاعده مربع' },
  { id: 'cylinder', label: 'استوانه', emoji: '🛢️', hint: 'دو قاعده دایره‌ای' },
  { id: 'cone', label: 'مخروط', emoji: '🍦', hint: 'قاعده دایره‌ای و یک رأس' },
  { id: 'sphere', label: 'کره', emoji: '🔮', hint: 'همه نقاط به یک فاصله از مرکز' }
];

const COLOR_PRESETS = ['#6366f1', '#0d9488', '#f59e0b', '#e11d48', '#7c3aed', '#0ea5e9'];

const CROSS_SECTION: Record<SolidKind, string> = {
  cube: 'مربع (هم‌اندازه ضلع مکعب)',
  cuboid: 'مستطیل',
  prism: 'مثلث (هم‌شکل با قاعده)',
  pyramid: 'مربع (کوچک‌تر از قاعده)',
  cylinder: 'دایره (هم‌اندازه قاعده)',
  cone: 'دایره (کوچک‌تر از قاعده)',
  sphere: 'دایره (دایره عظیمه)'
};

interface Metric {
  label: string;
  value: string;
  formulaTex: string;
}

function getMetrics(three: ThreeState, persian: boolean): { metrics: Metric[]; dims: { label: string; value: string }[]; dimensionsLabel: string; heightLabel: string; depthLabel: string } {
  const { solid, size: s, height: h, depth: d } = three;
  const F = (v: number) => formatMeasure(v, persian, 2);
  const L = (v: number) => String(Number(v.toFixed(2)));
  const dims: { label: string; value: string }[] = [];
  const metrics: Metric[] = [];
  let dimensionsLabel = 'طول ضلع';
  let heightLabel = 'ارتفاع';
  let depthLabel = 'عمق';

  switch (solid) {
    case 'cube':
      dimensionsLabel = 'طول یال a';
      dims.push({ label: 'طول یال', value: F(s) });
      metrics.push({ label: 'حجم', value: F(s ** 3), formulaTex: `V = a^3 = (${L(s)})^3` });
      metrics.push({ label: 'مساحت سطح', value: F(6 * s * s), formulaTex: `S = 6a^2 = 6(${L(s)})^2` });
      break;
    case 'cuboid':
      dimensionsLabel = 'طول';
      dims.push({ label: 'طول', value: F(s) }, { label: 'ارتفاع', value: F(h) }, { label: 'عمق', value: F(d) });
      metrics.push({ label: 'حجم', value: F(s * h * d), formulaTex: `V = a\\,b\\,c = (${L(s)})(${L(h)})(${L(d)})` });
      metrics.push({ label: 'مساحت سطح', value: F(2 * (s * h + h * d + d * s)), formulaTex: `S = 2(ab + bc + ca)` });
      break;
    case 'prism': {
      dimensionsLabel = 'طول ضلع مثلث a';
      const baseArea = (Math.sqrt(3) / 4) * s * s;
      dims.push({ label: 'ضلع قاعده', value: F(s) }, { label: 'ارتفاع', value: F(h) });
      metrics.push({ label: 'مساحت قاعده', value: F(baseArea), formulaTex: `A_b = \\frac{\\sqrt{3}}{4} a^2` });
      metrics.push({ label: 'حجم', value: F(baseArea * h), formulaTex: `V = A_b \\times h` });
      metrics.push({ label: 'مساحت سطح', value: F(2 * baseArea + 3 * s * h), formulaTex: `S = 2A_b + 3ah` });
      break;
    }
    case 'pyramid': {
      dimensionsLabel = 'طول ضلع قاعده a';
      const baseArea = s * s;
      const slant = Math.hypot(s / 2, h);
      dims.push({ label: 'ضلع قاعده', value: F(s) }, { label: 'ارتفاع', value: F(h) }, { label: 'ارتفاع جانبی', value: F(slant) });
      metrics.push({ label: 'حجم', value: F((1 / 3) * baseArea * h), formulaTex: `V = \\frac{1}{3} a^2 h` });
      metrics.push({ label: 'مساحت سطح', value: F(baseArea + 2 * s * slant), formulaTex: `S = a^2 + 2a\\,l_s` });
      break;
    }
    case 'cylinder':
      dimensionsLabel = 'شعاع r';
      dims.push({ label: 'شعاع', value: F(s) }, { label: 'ارتفاع', value: F(h) });
      metrics.push({ label: 'حجم', value: F(Math.PI * s * s * h), formulaTex: `V = \\pi r^2 h = \\pi (${L(s)})^2 (${L(h)})` });
      metrics.push({ label: 'مساحت سطح', value: F(2 * Math.PI * s * (s + h)), formulaTex: `S = 2\\pi r(r + h)` });
      break;
    case 'cone': {
      dimensionsLabel = 'شعاع r';
      const slant = Math.hypot(s, h);
      dims.push({ label: 'شعاع', value: F(s) }, { label: 'ارتفاع', value: F(h) }, { label: 'یال مولد', value: F(slant) });
      metrics.push({ label: 'حجم', value: F((Math.PI * s * s * h) / 3), formulaTex: `V = \\frac{1}{3}\\pi r^2 h` });
      metrics.push({ label: 'مساحت سطح', value: F(Math.PI * s * (s + slant)), formulaTex: `S = \\pi r(r + l)` });
      break;
    }
    case 'sphere':
      dimensionsLabel = 'شعاع r';
      dims.push({ label: 'شعاع', value: F(s) });
      metrics.push({ label: 'حجم', value: F((4 / 3) * Math.PI * s ** 3), formulaTex: `V = \\frac{4}{3}\\pi r^3` });
      metrics.push({ label: 'مساحت سطح', value: F(4 * Math.PI * s * s), formulaTex: `S = 4\\pi r^2` });
      break;
  }
  return { metrics, dims, dimensionsLabel, heightLabel, depthLabel };
}

function disposeGroup(group: THREE.Group) {
  group.traverse((child) => {
    const obj = child as THREE.Mesh;
    if (obj.geometry) obj.geometry.dispose();
    const material = obj.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) material.forEach((m) => m.dispose());
    else if (material) material.dispose();
  });
  group.clear();
}

function createTriangularPrism(side: number, height: number): THREE.BufferGeometry {
  const r = side / Math.sqrt(3);
  const angles = [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3, Math.PI / 2 + (4 * Math.PI) / 3];
  const base = angles.map((a) => ({ x: r * Math.cos(a), z: r * Math.sin(a) }));
  const yB = -height / 2;
  const yT = height / 2;
  const positions: number[] = [];
  const tri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    positions.push(...a, ...b, ...c);
  };
  // bottom (clockwise from above), top, and three rectangular sides (two triangles each)
  tri([base[0].x, yB, base[0].z], [base[2].x, yB, base[2].z], [base[1].x, yB, base[1].z]);
  tri([base[0].x, yT, base[0].z], [base[1].x, yT, base[1].z], [base[2].x, yT, base[2].z]);
  for (let i = 0; i < 3; i++) {
    const a = base[i];
    const b = base[(i + 1) % 3];
    tri([a.x, yB, a.z], [b.x, yB, b.z], [b.x, yT, b.z]);
    tri([a.x, yB, a.z], [b.x, yT, b.z], [a.x, yT, a.z]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function buildSolid(state: ThreeState): THREE.Group {
  const group = new THREE.Group();
  const { solid, size, height, depth, color, wireframe, crossSection } = state;
  let geometry: THREE.BufferGeometry;
  let smooth = false;
  switch (solid) {
    case 'cube':
      geometry = new THREE.BoxGeometry(size, size, size);
      break;
    case 'cuboid':
      geometry = new THREE.BoxGeometry(size, height, depth);
      break;
    case 'prism':
      geometry = createTriangularPrism(size, height);
      break;
    case 'pyramid': {
      geometry = new THREE.ConeGeometry(size / Math.SQRT2, height, 4);
      geometry.rotateY(Math.PI / 4);
      break;
    }
    case 'cylinder':
      geometry = new THREE.CylinderGeometry(size, size, height, 64);
      smooth = true;
      break;
    case 'cone':
      geometry = new THREE.ConeGeometry(size, height, 64);
      smooth = true;
      break;
    case 'sphere':
      geometry = new THREE.SphereGeometry(size, 48, 32);
      smooth = true;
      break;
  }
  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color), roughness: 0.42, metalness: 0.08, transparent: true, opacity: wireframe ? 0.28 : 0.84,
    side: THREE.DoubleSide, wireframe, flatShading: !smooth && solid !== 'sphere'
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'solid-mesh';
  group.add(mesh);

  if (!wireframe || solid !== 'sphere') {
    const edgeGeo = new THREE.EdgesGeometry(geometry, smooth ? 38 : 18);
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.7 });
    const edges = new THREE.LineSegments(edgeGeo, edgeMat);
    edges.name = 'solid-edges';
    edges.scale.setScalar(1.002);
    group.add(edges);
  }

  if (crossSection) {
    const planeGeo = new THREE.PlaneGeometry(13, 13);
    planeGeo.rotateX(-Math.PI / 2);
    const planeMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
    const plane = new THREE.Mesh(planeGeo, planeMat);
    plane.renderOrder = 2;
    group.add(plane);
    const borderGeo = new THREE.EdgesGeometry(planeGeo);
    const borderMat = new THREE.LineBasicMaterial({ color: 0x0891b2, transparent: true, opacity: 0.65 });
    const border = new THREE.LineSegments(borderGeo, borderMat);
    border.position.y = 0.004;
    group.add(border);
  }
  return group;
}

export function ThreeDTab() {
  const { state, update, persian } = useApp();
  const three = state.three;
  const threeRef = useRef(three);
  threeRef.current = three;
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [foldMode, setFoldMode] = useState(false);
  // Explanations sit in a collapsible drawer beside the 3D view, hidden until the teacher taps «i».
  const [guideOpen, setGuideOpen] = useState(false);
  const [foldProgress, setFoldProgress] = useState(1);
  const [foldPlaying, setFoldPlaying] = useState(false);
  const foldProgressRef = useRef(foldProgress);
  foldProgressRef.current = foldProgress;
  const canFold = supportsFolding(three.solid);

  const setThree = (patch: Partial<ThreeState>) => update({ three: { ...threeRef.current, ...patch } });

  // Create renderer, scene, camera and orbit controls once.
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch (error) {
      console.error('WebGL init failed:', error);
      setWebglError('مرورگر یا دستگاه شما WebGL را برای نمایش سه‌بعدی در اختیار نگذاشت. نمای گسترده و فرمول‌ها همچنان کار می‌کنند.');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.className = 'three-canvas';
    renderer.domElement.setAttribute('aria-label', 'نمای سه‌بعدی شکل؛ برای چرخاندن بکش و برای بزرگ‌نمایی از چرخ ماوس یا دو انگشت استفاده کن');
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f8faff');
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
    camera.position.set(6.5, 4.8, 8.2);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.085;
    controls.minDistance = 3;
    controls.maxDistance = 32;
    controls.target.set(0, 0, 0);
    controls.autoRotate = threeRef.current.autoRotate;
    controls.autoRotateSpeed = 1.35;
    controls.update();

    scene.add(new THREE.HemisphereLight(0xffffff, 0xc7d2fe, 1.55));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(6, 9, 7);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.85);
    fillLight.position.set(-7, -2, -5);
    scene.add(fillLight);

    const axes = new THREE.AxesHelper(3.1);
    scene.add(axes);
    const grid = new THREE.GridHelper(10, 20, 0xc7d2fe, 0xe2e8f5);
    grid.position.y = -3.7;
    scene.add(grid);

    const group = new THREE.Group();
    scene.add(group);

    sceneRef.current = scene;
    groupRef.current = group;
    cameraRef.current = camera;
    controlsRef.current = controls;

    const resize = () => {
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 440;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(resize);
      observer.observe(container);
    } else {
      window.addEventListener('resize', resize);
    }
    resize();

    renderer.setAnimationLoop(() => {
      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      renderer.setAnimationLoop(null);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      controls.dispose();
      if (groupRef.current) disposeGroup(groupRef.current);
      sceneRef.current = null;
      groupRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentElement === container) container.removeChild(renderer.domElement);
    };
  }, []);

  // Rebuild the mesh and section plane when the shape, its dimensions or the folding state change.
  useEffect(() => {
    const scene = sceneRef.current;
    const group = groupRef.current;
    if (!scene || !group) return;
    disposeGroup(group);
    const folding = foldMode && supportsFolding(three.solid) ? buildFoldingGroup(three, foldProgress) : null;
    group.add(folding ?? buildSolid(three));
    return () => { disposeGroup(group); };
  }, [three.solid, three.size, three.height, three.depth, three.color, three.wireframe, three.crossSection, foldMode, foldProgress]);

  // Folding animation: move the progress smoothly from the net (0) to the solid (1).
  useEffect(() => {
    if (!foldPlaying) return;
    const timer = window.setInterval(() => {
      const next = Math.min(1, foldProgressRef.current + 0.015);
      foldProgressRef.current = next;
      setFoldProgress(next);
      if (next >= 1) setFoldPlaying(false);
    }, 30);
    return () => window.clearInterval(timer);
  }, [foldPlaying]);

  // Leaving fold mode stops the playback and hides the 2D net overlay.
  const chooseSolid = (solid: SolidKind) => {
    if (!supportsFolding(solid)) { setFoldMode(false); setFoldPlaying(false); }
    setThree({ solid });
  };
  const toggleFoldMode = () => {
    if (!canFold) return;
    setFoldMode((mode) => {
      const next = !mode;
      if (next) {
        setFoldProgress(0);
        foldProgressRef.current = 0;
        setFoldPlaying(true);
        setThree({ showNet: false });
      } else {
        setFoldPlaying(false);
      }
      return next;
    });
  };
  const playFold = () => {
    if (foldProgressRef.current >= 0.999) { foldProgressRef.current = 0; setFoldProgress(0); }
    setFoldPlaying((playing) => !playing);
  };

  useEffect(() => {
    if (controlsRef.current) controlsRef.current.autoRotate = three.autoRotate;
  }, [three.autoRotate]);

  // Update cursor feedback while the user drags the 3D view.
  useEffect(() => {
    const canvas = mountRef.current?.querySelector('canvas');
    if (!canvas) return;
    const down = () => setDragging(true);
    const up = () => setDragging(false);
    canvas.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [webglError]);

  const resetCamera = () => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    camera.position.set(6.5, 4.8, 8.2);
    controls.target.set(0, 0, 0);
    controls.update();
  };

  const info = useMemo(() => getMetrics(three, persian), [three, persian]);
  const activeSolid = SOLIDS.find((s) => s.id === three.solid)!;
  const showHeight = ['cuboid', 'prism', 'pyramid', 'cylinder', 'cone'].includes(three.solid);
  const showDepth = three.solid === 'cuboid';

  return (
    <div className="tab-panel three-tab">
      <div className="page-heading">
        <div>
          <h1>فضای سه‌بعدی</h1>
          <p>شکل را از هر طرف بچرخان، بزرگ و کوچک کن، صفحه برش بزن و گسترده آن را ببین.</p>
        </div>
        <div className="heading-stats">
          <span><Move3d size={16} /> چرخش، جابه‌جایی و بزرگ‌نمایی</span>
          <span><UnfoldVertical size={16} /> گسترده و برش</span>
        </div>
      </div>

      <div className="three-layout">
        <div className="three-view-wrap">
        <section className="card three-canvas-card">
          <div className="three-head">
            <div>
              <span className="badge badge-primary">{activeSolid.emoji} {activeSolid.label}</span>
              <span className="hint-text"> {activeSolid.hint}</span>
            </div>
            <div className="btn-row">
              <button type="button" className={`btn btn-sm ${three.showNet ? 'btn-primary' : 'btn-ghost'}`} onClick={() => { setFoldMode(false); setFoldPlaying(false); setThree({ showNet: !three.showNet }); }}>
                <UnfoldVertical size={16} /> {three.showNet ? 'بازگشت به نمای سه‌بعدی' : 'نمای گسترده (Net)'}
              </button>
              <button
                type="button" className={`btn btn-sm ${foldMode ? 'btn-primary' : 'btn-ghost'}`}
                onClick={toggleFoldMode} disabled={!canFold}
                title={canFold ? 'نمایش گسترده به‌صورت سه‌بعدی و تا کردن آن به شکل' : 'برای استوانه، مخروط و کره گسترده صفحه‌ای تاشو تعریف نمی‌شود؛ نمای گسترده دوبعدی را ببین'}
              >
                <Layers size={16} /> {foldMode ? 'خروج از نمای تا کردن' : 'تا کردن گسترده'}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={resetCamera} title="بازگشت دوربین به نمای اولیه"><RotateCcw size={16} /> نمای دوربین</button>
              <button
                type="button" className={`btn btn-sm ${guideOpen ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setGuideOpen((v) => !v)} title="توضیحات و نکته‌های آموزشی"
                aria-label="نمایش یا بستن توضیحات" aria-pressed={guideOpen}
              >
                <Info size={16} /> توضیحات
              </button>
            </div>
          </div>

          <div className={`three-canvas-wrap ${three.showNet ? 'net-active' : ''} ${dragging ? 'dragging' : ''}`}>
            <div ref={mountRef} className="three-mount" />
            {three.showNet && !foldMode && (
              <div className="net-overlay">
                <NetDiagram solid={three.solid} size={three.size} height={three.height} depth={three.depth} color={three.color} />
              </div>
            )}
            {foldMode && canFold && (
              <div className="fold-hud" data-export-ignore="true">
                <span className="badge badge-primary">{foldProgress < 0.02 ? 'گسترده تخت' : foldProgress > 0.98 ? 'شکل سه‌بعدی کامل' : 'در حال تا شدن…'}</span>
                <div className="fold-controls">
                  <button type="button" className="btn btn-primary btn-sm" onClick={playFold}>
                    {foldPlaying ? <Pause size={15} /> : <Play size={15} />} {foldProgress > 0.98 && !foldPlaying ? 'پخش دوباره' : foldPlaying ? 'توقف' : 'پخش تا شدن'}
                  </button>
                  <label className="fold-slider">
                    <span>میزان تا شدن: {Math.round(foldProgress * 100)}٪</span>
                    <input
                      type="range" min={0} max={1} step={0.01} value={foldProgress}
                      onChange={(e) => { setFoldPlaying(false); const v = Number(e.target.value); foldProgressRef.current = v; setFoldProgress(v); }}
                      aria-label="میزان تا شدن گسترده"
                    />
                  </label>
                </div>
              </div>
            )}
            {webglError && (
              <div className="three-webgl-error" role="alert"><AlertCircle size={20} /><span>{webglError}</span></div>
            )}
            {!three.showNet && !webglError && (
              <div className="three-controls-hint" data-export-ignore="true">
                <span>برای چرخاندن بکش</span><span>•</span><span>چرخ ماوس یا دو انگشت: بزرگ‌نمایی</span><span>•</span><span>راست‌کلیک/دو انگشت: جابه‌جایی</span>
              </div>
            )}
          </div>

          <div className="three-quick-actions">
            <button type="button" className={`quick-toggle ${foldMode ? 'active' : ''}`} onClick={toggleFoldMode} disabled={!canFold} title={canFold ? 'گسترده و تا کردن مرحله‌به‌مرحله' : 'فقط برای مکعب، مکعب مستطیل، منشور مثلثی و هرم'}> 
              <Layers size={16} /> تا کردن گسترده
            </button>
            <button type="button" className={`quick-toggle ${three.autoRotate ? 'active' : ''}`} onClick={() => setThree({ autoRotate: !three.autoRotate })}>
              {three.autoRotate ? <Pause size={16} /> : <Play size={16} />} چرخش خودکار
            </button>
            <button type="button" className={`quick-toggle ${three.crossSection ? 'active' : ''}`} onClick={() => setThree({ crossSection: !three.crossSection })}>
              <ScanLine size={16} /> صفحه برش
            </button>
            <button type="button" className={`quick-toggle ${three.wireframe ? 'active' : ''}`} onClick={() => setThree({ wireframe: !three.wireframe })}>
              {three.wireframe ? <Eye size={16} /> : <EyeOff size={16} />} نمای سیمی
            </button>
            <span className="three-axes-legend"><i className="axis-x" />x <i className="axis-y" />y <i className="axis-z" />z</span>
          </div>

        </section>

        <aside className={`three-guide ${guideOpen ? 'open' : ''}`} aria-hidden={!guideOpen} aria-label="توضیحات فضای سه‌بعدی">
          <header className="three-guide-head">
            <strong><Info size={16} /> توضیحات</strong>
            <button type="button" className="icon-btn icon-btn-sm" onClick={() => setGuideOpen(false)} title="بستن توضیحات" aria-label="بستن توضیحات"><X size={16} /></button>
          </header>
          <div className="three-guide-body">
            <p>شکل را با ماوس یا لمس بچرخان و بزرگ‌نمایی کن؛ چرخ ماوس یا دو انگشت = بزرگ‌نمایی، راست‌کلیک یا دو انگشت = جابه‌جایی.</p>
            <p>در نمای گسترده، شکل روی صفحه باز می‌شود؛ با تا کردن درزها همان شکل سه‌بعدی ساخته می‌شود (۰٪ گستردهٔ تخت، ۱۰۰٪ شکل کامل).</p>
            <p>مساحت سطح از جمع مساحت همه بخش‌های گسترده به دست می‌آید. حجم مخروط یک‌سوم حجم استوانه هم‌قاعده و هم‌ارتفاع است.</p>
            <p>مقادیر تا دو رقم اعشار گرد شده‌اند و عدد π دقیق به کار رفته است؛ فرمول‌ها را می‌توانی با π بنویسی.</p>
            <p>مقطع افقی{three.crossSection ? ' (صفحه برش فعال است)' : ' (برای دیدنش صفحه برش را روشن کن)'}: <strong>{CROSS_SECTION[three.solid]}</strong>. صفحه برش از وسط شکل (صفحه y = ۰) می‌گذرد و موازی قاعده است.</p>
          </div>
        </aside>
        </div>

        <aside className="three-side">
          <section className="card">
            <div className="card-title-row"><h2><Box size={18} /> شکل سه‌بعدی</h2></div>
            <div className="solid-grid">
              {SOLIDS.map((solid) => (
                <button key={solid.id} type="button" className={`solid-btn ${three.solid === solid.id ? 'active' : ''}`} onClick={() => chooseSolid(solid.id)} title={solid.hint}>
                  <span className="solid-emoji">{solid.emoji}</span>
                  <span>{solid.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-title-row"><h2><Move3d size={18} /> اندازه‌ها</h2></div>
            <label className="slider-row">
              <span className="slider-label">{info.dimensionsLabel}</span>
              <input type="range" min={0.5} max={3.5} step={0.1} value={three.size} onChange={(e) => setThree({ size: Number(e.target.value) })} />
              <output>{formatMeasure(three.size, persian, 1)}</output>
            </label>
            {showHeight && (
              <label className="slider-row">
                <span className="slider-label">{info.heightLabel}</span>
                <input type="range" min={0.5} max={5} step={0.1} value={three.height} onChange={(e) => setThree({ height: Number(e.target.value) })} />
                <output>{formatMeasure(three.height, persian, 1)}</output>
              </label>
            )}
            {showDepth && (
              <label className="slider-row">
                <span className="slider-label">{info.depthLabel}</span>
                <input type="range" min={0.5} max={4} step={0.1} value={three.depth} onChange={(e) => setThree({ depth: Number(e.target.value) })} />
                <output>{formatMeasure(three.depth, persian, 1)}</output>
              </label>
            )}
            <div className="dims-chips">
              {info.dims.map((d) => <span key={d.label} className="dims-chip">{d.label}: <strong>{d.value}</strong></span>)}
            </div>
          </section>

          <section className="card">
            <div className="card-title-row"><h2><Palette size={18} /> رنگ و نمایش</h2></div>
            <div className="swatch-row">
              {COLOR_PRESETS.map((c) => (
                <button key={c} type="button" className={`swatch ${three.color === c ? 'active' : ''}`} style={{ background: c }} onClick={() => setThree({ color: c })} aria-label={`رنگ ${c}`} />
              ))}
              <input type="color" className="color-input" value={three.color} onChange={(e) => setThree({ color: e.target.value })} aria-label="رنگ دلخواه شکل" title="رنگ دلخواه" />
            </div>
            <label className="switch-row compact">
              <input type="checkbox" checked={three.autoRotate} onChange={(e) => setThree({ autoRotate: e.target.checked })} />
              <span><strong>چرخش خودکار</strong><small>شکل آرام حول محور عمودی می‌چرخد؛ با کشیدن ماوس متوقف و دستی می‌شود.</small></span>
            </label>
            <label className="switch-row compact">
              <input type="checkbox" checked={three.crossSection} onChange={(e) => setThree({ crossSection: e.target.checked })} />
              <span><strong>صفحه برش افقی</strong><small>صفحه نیمه‌شفاف از وسط شکل می‌گذرد تا مقطع را ببینی.</small></span>
            </label>
            <label className="switch-row compact">
              <input type="checkbox" checked={three.wireframe} onChange={(e) => setThree({ wireframe: e.target.checked })} />
              <span><strong>نمای سیمی</strong><small>فقط یال‌ها و شبکه شکل دیده می‌شوند.</small></span>
            </label>
          </section>

          <section className="card">
            <div className="card-title-row"><h2><Info size={18} /> حجم و مساحت سطح</h2><span className="badge badge-neutral">محاسبه زنده</span></div>
            <div className="metrics-list">
              {info.metrics.map((m) => (
                <div key={m.label} className="metric-item">
                  <div className="metric-top"><span>{m.label}</span><strong>{m.value}</strong></div>
                  <div className="metric-formula"><MathText tex={m.formulaTex} /></div>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
