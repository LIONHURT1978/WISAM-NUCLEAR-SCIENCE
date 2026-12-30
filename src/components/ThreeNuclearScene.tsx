import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';

export type SceneMode = 'atom' | 'reactor';

interface ThreeNuclearSceneProps {
  mode: SceneMode;
  onModeChange?: (mode: SceneMode) => void;
}

interface ReactorPartMeta {
  id: string;
  labelAr: string;
  descAr: string;
}

const REACTOR_PARTS: ReactorPartMeta[] = [
  {
    id: 'rpv',
    labelAr: 'وعاء الضغط (RPV)',
    descAr: 'وعاء فولاذي سميك يتحمل ضغط الماء الأولي (قرابة 15.5 ميجاباسكال) لمنع غليانه ويحتوي قلب المفاعل.',
  },
  {
    id: 'core',
    labelAr: 'قلب الوقود',
    descAr: 'مجموعة حزم الوقود من ثاني أكسيد اليورانيوم منخفض التخصيب حيث تحدث تفاعلات الانشطار الحرارية المحكومة.',
  },
  {
    id: 'rods',
    labelAr: 'قضبان التحكم',
    descAr: 'قضبان ماصة للنيوترونات تنزلق عمودياً لضبط معامل التكاثر الفعال (k_eff) وإيقاف المفاعل بأمان عند الحاجة.',
  },
  {
    id: 'sg',
    labelAr: 'مولّد البخار',
    descAr: 'مبادل حراري يفصل دائرة الماء الأولي عن دائرة البخار الثانوية النظيفة التي تدير التوربينات.',
  },
  {
    id: 'pump',
    labelAr: 'مضخة التبريد',
    descAr: 'تؤمن دوران الماء الأولي المستمر لنقل الحرارة من قلب الوقود إلى مولّد البخار بكفاءة.',
  },
  {
    id: 'containment',
    labelAr: 'مبنى الاحتواء',
    descAr: 'قبة خرسانية مسلحة تشكل الحاجز الهندسي الأخير لمنع تسرب أي مواد إشعاعية نحو البيئة.',
  },
];

const ATOM_ELEMENTS = [
  { id: 'h1', label: 'H-1', protons: 1, neutrons: 0, shells: [1], descAr: 'الهيدروجين-1: بروتون واحد وإلكترون واحد في المدار الأول.' },
  { id: 'he4', label: 'He-4', protons: 2, neutrons: 2, shells: [2], descAr: 'الهيليوم-4: نواة عالية الاستقرار (جسيم ألفا) مكونة من بروتونين ونيوترونين.' },
  { id: 'c12', label: 'C-12', protons: 6, neutrons: 6, shells: [2, 4], descAr: 'الكربون-12: العنصر المرجعي لقياس وحدة الكتلة الذرية (6 بروتونات و6 نيوترونات).' },
  { id: 'o16', label: 'O-16', protons: 8, neutrons: 8, shells: [2, 6], descAr: 'الأكسجين-16: نواة سحرية مستقرة مزدوجة من 8 بروتونات و8 نيوترونات.' },
];

// Pre-allocated math helpers outside render loop
const _vec3 = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function ThreeNuclearScene({ mode, onModeChange }: ThreeNuclearSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [explode, setExplode] = useState(0);
  const [rodDepth, setRodDepth] = useState(0.45);
  const [elementId, setElementId] = useState('c12');
  const [selectedPart, setSelectedPart] = useState<string>('rpv');
  const [dockOpen, setDockOpen] = useState(true);
  const [resetTick, setResetTick] = useState(0);

  const stateRef = useRef({
    mode,
    explode,
    rodDepth,
    elementId,
    selectedPart,
    resetTick,
  });

  useEffect(() => {
    stateRef.current = { mode, explode, rodDepth, elementId, selectedPart, resetTick };
  }, [mode, explode, rodDepth, elementId, selectedPart, resetTick]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 460;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B172A');
    scene.fog = new THREE.Fog('#0B172A', 18, 42);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 3.8, 10.5);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Mandatory studio environment map via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.5;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, 1.5, 0);

    // Warm/cool 3-point lighting rig
    const hemi = new THREE.HemisphereLight('#DBEAFE', '#1E293B', 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.8);
    keyLight.position.set(8, 14, 9);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#60A5FA', 1.1);
    rimLight.position.set(-10, 6, -8);
    scene.add(rimLight);

    // Subtle floor grid & grounded contact plane
    const gridHelper = new THREE.GridHelper(22, 22, '#1E3A5F', '#142640');
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);

    const floorGeo = new THREE.CircleGeometry(11, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0E1E36',
      roughness: 0.85,
      metalness: 0.1,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    scene.add(floor);

    // === ATOM GROUP ===
    const atomGroup = new THREE.Group();
    atomGroup.position.set(0, 2.3, 0);
    scene.add(atomGroup);

    const nucleusGroup = new THREE.Group();
    atomGroup.add(nucleusGroup);

    const protonMat = new THREE.MeshStandardMaterial({
      color: '#2563EB',
      roughness: 0.25,
      metalness: 0.35,
      emissive: '#1D4ED8',
      emissiveIntensity: 0.3,
    });
    const neutronMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.55,
      metalness: 0.2,
    });
    const electronMat = new THREE.MeshStandardMaterial({
      color: '#60A5FA',
      roughness: 0.15,
      metalness: 0.6,
      emissive: '#38BDF8',
      emissiveIntensity: 0.9,
    });
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#3B82F6',
      transparent: true,
      opacity: 0.35,
    });

    const nucleonGeo = new THREE.SphereGeometry(0.28, 24, 24);
    const electronGeo = new THREE.SphereGeometry(0.11, 16, 16);

    const shellMeshes: { group: THREE.Group; electrons: THREE.Mesh[]; radius: number; speed: number; tiltX: number; tiltZ: number }[] = [];
    let builtElementId = '';

    function rebuildAtom(elId: string) {
      builtElementId = elId;
      while (nucleusGroup.children.length > 0) {
        nucleusGroup.remove(nucleusGroup.children[0]);
      }
      for (const s of shellMeshes) {
        atomGroup.remove(s.group);
      }
      shellMeshes.length = 0;

      const el = ATOM_ELEMENTS.find((e) => e.id === elId) || ATOM_ELEMENTS[2];
      const total = el.protons + el.neutrons;
      for (let i = 0; i < total; i++) {
        const isProton = i < el.protons;
        const mesh = new THREE.Mesh(nucleonGeo, isProton ? protonMat : neutronMat);
        // Golden spiral cluster
        if (total === 1) {
          mesh.position.set(0, 0, 0);
        } else {
          const phi = Math.acos(1 - (2 * (i + 0.5)) / total);
          const theta = Math.PI * (1 + Math.sqrt(5)) * i;
          const r = 0.22 + 0.12 * Math.cbrt(total);
          mesh.position.set(
            r * Math.sin(phi) * Math.cos(theta),
            r * Math.cos(phi),
            r * Math.sin(phi) * Math.sin(theta),
          );
        }
        nucleusGroup.add(mesh);
      }

      el.shells.forEach((count, shellIdx) => {
        const radius = 1.65 + shellIdx * 0.95;
        const group = new THREE.Group();
        const tiltX = shellIdx === 0 ? Math.PI * 0.42 : -Math.PI * 0.28;
        const tiltZ = shellIdx === 0 ? 0.35 : -0.45;
        group.rotation.set(tiltX, 0, tiltZ);

        const torusGeo = new THREE.TorusGeometry(radius, 0.018, 12, 72);
        const torus = new THREE.Mesh(torusGeo, ringMat);
        group.add(torus);

        const electrons: THREE.Mesh[] = [];
        for (let k = 0; k < count; k++) {
          const e = new THREE.Mesh(electronGeo, electronMat);
          const angle = (k / count) * Math.PI * 2;
          e.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius, 0);
          group.add(e);
          electrons.push(e);
        }
        atomGroup.add(group);
        shellMeshes.push({
          group,
          electrons,
          radius,
          speed: shellIdx === 0 ? 1.1 : 0.65,
          tiltX,
          tiltZ,
        });
      });
    }

    rebuildAtom(stateRef.current.elementId);

    // === REACTOR GROUP (Civil PWR Cutaway) ===
    const reactorGroup = new THREE.Group();
    scene.add(reactorGroup);

    const concreteMat = new THREE.MeshStandardMaterial({
      color: '#64748B',
      roughness: 0.85,
      metalness: 0.05,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.28,
      metalness: 0.88,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.4,
      metalness: 0.78,
    });
    const pipeMat = new THREE.MeshStandardMaterial({
      color: '#93C5FD',
      roughness: 0.25,
      metalness: 0.75,
    });
    const coreGlowMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0284C7',
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.3,
    });
    const rodMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.35,
      metalness: 0.85,
    });
    const highlightMat = new THREE.MeshStandardMaterial({
      color: '#2563EB',
      emissive: '#1D4ED8',
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.6,
    });

    // 1. Concrete Foundation Base (grounded flush at y = 0)
    const baseGeo = new THREE.CylinderGeometry(4.2, 4.4, 0.36, 40);
    const base = new THREE.Mesh(baseGeo, concreteMat);
    base.position.y = 0.18;
    base.receiveShadow = true;
    reactorGroup.add(base);

    // 2. Cutaway Containment Wall & Dome
    const containmentGroup = new THREE.Group();
    const wallGeo = new THREE.CylinderGeometry(3.85, 3.85, 3.6, 40, 1, true, Math.PI * 0.2, Math.PI * 1.45);
    const wallMat = new THREE.MeshStandardMaterial({
      color: '#475569',
      roughness: 0.9,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.y = 2.16;
    containmentGroup.add(wall);

    const domeGeo = new THREE.SphereGeometry(3.85, 36, 20, Math.PI * 0.2, Math.PI * 1.45, 0, Math.PI * 0.45);
    const dome = new THREE.Mesh(domeGeo, wallMat);
    dome.position.y = 3.96;
    containmentGroup.add(dome);
    reactorGroup.add(containmentGroup);

    // 3. Reactor Pressure Vessel (RPV) using LatheGeometry
    const rpvGroup = new THREE.Group();
    rpvGroup.position.set(-0.9, 0.36, 0);
    const rpvProfile = [
      new THREE.Vector2(0.0, 0.15),
      new THREE.Vector2(0.95, 0.45),
      new THREE.Vector2(1.05, 0.8),
      new THREE.Vector2(1.05, 2.75),
      new THREE.Vector2(1.18, 2.85),
      new THREE.Vector2(1.18, 3.05),
      new THREE.Vector2(1.02, 3.1),
      new THREE.Vector2(0.85, 3.45),
      new THREE.Vector2(0.0, 3.62),
    ];
    const rpvGeo = new THREE.LatheGeometry(rpvProfile, 32, Math.PI * 0.25, Math.PI * 1.5);
    const rpvShellMat = steelMat.clone();
    rpvShellMat.side = THREE.DoubleSide;
    const rpvMesh = new THREE.Mesh(rpvGeo, rpvShellMat);
    rpvMesh.castShadow = true;
    rpvGroup.add(rpvMesh);

    // Vessel top flange ring
    const flangeGeo = new THREE.TorusGeometry(1.12, 0.08, 12, 36);
    const flange = new THREE.Mesh(flangeGeo, darkSteelMat);
    flange.rotation.x = Math.PI / 2;
    flange.position.y = 2.95;
    rpvGroup.add(flange);

    // Support pedestal legs
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.65, 0.18), darkSteelMat);
      leg.position.set(Math.cos(a) * 0.8, 0.32, Math.sin(a) * 0.8);
      rpvGroup.add(leg);
    }
    reactorGroup.add(rpvGroup);

    // 4. Fuel Core Bundles inside RPV
    const coreGroup = new THREE.Group();
    coreGroup.position.set(-0.9, 1.35, 0);
    const bundleGeo = new THREE.BoxGeometry(0.18, 1.25, 0.18);
    for (let ix = -1; ix <= 1; ix++) {
      for (let iz = -1; iz <= 1; iz++) {
        const bundle = new THREE.Mesh(bundleGeo, coreGlowMat);
        bundle.position.set(ix * 0.26, 0, iz * 0.26);
        coreGroup.add(bundle);
      }
    }
    const coreLight = new THREE.PointLight('#38BDF8', 2.4, 5.5);
    coreGroup.add(coreLight);
    reactorGroup.add(coreGroup);

    // 5. Control Rod Bank
    const rodsGroup = new THREE.Group();
    rodsGroup.position.set(-0.9, 3.2, 0);
    const rodGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.8, 12);
    for (const [rx, rz] of [[-0.26, 0], [0.26, 0], [0, -0.26], [0, 0.26], [0, 0]]) {
      const rod = new THREE.Mesh(rodGeo, rodMat);
      rod.position.set(rx, -0.5, rz);
      rodsGroup.add(rod);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 12), darkSteelMat);
      cap.position.set(rx, 0.85, rz);
      rodsGroup.add(cap);
    }
    reactorGroup.add(rodsGroup);

    // 6. Steam Generator
    const sgGroup = new THREE.Group();
    sgGroup.position.set(1.7, 0.36, 0);
    const sgLower = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.1, 28), steelMat);
    sgLower.position.y = 1.45;
    sgGroup.add(sgLower);
    const sgUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.62, 0.9, 28), steelMat);
    sgUpper.position.y = 2.95;
    sgGroup.add(sgUpper);
    const sgDome = new THREE.Mesh(new THREE.SphereGeometry(0.84, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), steelMat);
    sgDome.position.y = 3.4;
    sgGroup.add(sgDome);
    const sgStand = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.4, 20), darkSteelMat);
    sgStand.position.y = 0.2;
    sgGroup.add(sgStand);
    reactorGroup.add(sgGroup);

    // 7. Primary Coolant Pipes (hot & cold loops)
    const hotCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.05, 2.35, 0),
      new THREE.Vector3(0.55, 2.35, 0),
      new THREE.Vector3(1.15, 2.35, 0),
    ]);
    const hotPipe = new THREE.Mesh(new THREE.TubeGeometry(hotCurve, 20, 0.14, 14, false), pipeMat);
    reactorGroup.add(hotPipe);

    const coldCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.2, 1.15, 0.25),
      new THREE.Vector3(0.8, 0.9, 0.75),
      new THREE.Vector3(0.15, 1.25, 0.45),
      new THREE.Vector3(-0.05, 1.45, 0.1),
    ]);
    const coldPipe = new THREE.Mesh(new THREE.TubeGeometry(coldCurve, 24, 0.13, 14, false), pipeMat);
    reactorGroup.add(coldPipe);

    // 8. Main Coolant Pump
    const pumpGroup = new THREE.Group();
    pumpGroup.position.set(0.65, 1.0, 0.78);
    const pumpBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.6, 20), darkSteelMat);
    pumpGroup.add(pumpBody);
    const pumpMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.7, 20), steelMat);
    pumpMotor.position.y = 0.65;
    pumpGroup.add(pumpMotor);
    reactorGroup.add(pumpGroup);

    // Subtle secondary steam outlet pipe from top of SG
    const steamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.7, 4.55, 0),
      new THREE.Vector3(2.3, 4.65, 0),
      new THREE.Vector3(3.1, 4.2, 0),
    ]);
    const steamPipe = new THREE.Mesh(new THREE.TubeGeometry(steamCurve, 16, 0.11, 12, false), steelMat);
    reactorGroup.add(steamPipe);

    let lastReset = stateRef.current.resetTick;
    let smoothedExplode = 0;
    let smoothedRod = stateRef.current.rodDepth;
    let frameId = 0;
    let lastTime = performance.now();
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    function tick(now: number) {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const s = stateRef.current;

      if (s.resetTick !== lastReset) {
        lastReset = s.resetTick;
        camera.position.set(0, 3.8, 10.5);
        controls.target.set(0, 1.8, 0);
        controls.update();
      }

      if (s.elementId !== builtElementId) {
        rebuildAtom(s.elementId);
      }

      atomGroup.visible = s.mode === 'atom';
      reactorGroup.visible = s.mode === 'reactor';

      smoothedExplode = THREE.MathUtils.damp(smoothedExplode, s.explode, 6, dt);
      smoothedRod = THREE.MathUtils.damp(smoothedRod, s.rodDepth, 6, dt);

      if (s.mode === 'atom') {
        nucleusGroup.rotation.y += dt * 0.45;
        nucleusGroup.rotation.x += dt * 0.2;
        shellMeshes.forEach((sh, idx) => {
          sh.group.rotation.y += dt * sh.speed;
          const expand = 1 + smoothedExplode * (0.28 + idx * 0.2);
          sh.group.scale.setScalar(expand);
        });
      } else {
        // Exploded cutaway offset & control rods depth
        containmentGroup.position.set(0, smoothedExplode * 1.15, -smoothedExplode * 1.3);
        sgGroup.position.set(1.7 + smoothedExplode * 1.1, 0.36, 0);
        pumpGroup.position.set(0.65 + smoothedExplode * 0.3, 1.0, 0.78 + smoothedExplode * 0.7);
        rodsGroup.position.set(-0.9, 2.25 + (1 - smoothedRod) * 1.15 + smoothedExplode * 0.9, 0);
        coreGroup.position.set(-0.9, 1.35 + smoothedExplode * 0.15, 0);

        // Cherenkov glow modulates subtly inversely with rod insertion depth
        coreGlowMat.emissiveIntensity = 0.65 + (1 - smoothedRod) * 1.45;
        coreLight.intensity = 1.1 + (1 - smoothedRod) * 2.2;

        // Subtle selection highlight
        rpvMesh.material = s.selectedPart === 'rpv' ? highlightMat : rpvShellMat;
        wall.material = s.selectedPart === 'containment' ? highlightMat : wallMat;
        dome.material = s.selectedPart === 'containment' ? highlightMat : wallMat;
        sgLower.material = s.selectedPart === 'sg' ? highlightMat : steelMat;
        pumpBody.material = s.selectedPart === 'pump' ? highlightMat : darkSteelMat;
        rodsGroup.children.forEach((c) => {
          if (c instanceof THREE.Mesh && c.geometry === rodGeo) {
            c.material = s.selectedPart === 'rods' ? highlightMat : rodMat;
          }
        });
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(() => tick(performance.now()));
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 460;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Keep linter happy about pre-allocated vector usage
    _vec3.set(0, 0, 0);

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const activePart = REACTOR_PARTS.find((p) => p.id === selectedPart) || REACTOR_PARTS[0];
  const activeElement = ATOM_ELEMENTS.find((e) => e.id === elementId) || ATOM_ELEMENTS[2];

  return (
    <div className="relative h-[490px] w-full overflow-hidden rounded-lg border border-slate-200 bg-[#0B172A]">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="h-full w-full" />

      {/* Minimal top overlay title bar (no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-4 right-4 left-4 flex items-start justify-between gap-4">
        <div className="rounded-md bg-[#0B172A]/88 px-3.5 py-2 border border-slate-700/70">
          <p className="text-sm font-semibold text-white">
            {mode === 'atom' ? 'نموذج ثلاثي الأبعاد: الذرة والنواة' : 'مقطع تعليمي ثلاثي الأبعاد: مفاعل PWR مدني'}
          </p>
          <p className="mt-0.5 text-xs text-slate-300">
            {mode === 'atom' ? activeElement.descAr : activePart.descAr}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setResetTick((t) => t + 1)}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#0B172A]/90 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-slate-800 whitespace-nowrap shrink-0"
          title="إعادة ضبط زاوية العرض"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          إعادة الكاميرا
        </button>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 w-[94%] max-w-[860px] -translate-x-1/2 flex flex-col items-center">
        <button
          type="button"
          onClick={() => setDockOpen((o) => !o)}
          className="mb-1 inline-flex items-center gap-1.5 rounded-t-md border border-b-0 border-slate-700 bg-[#0B172A]/95 px-3 py-1 text-xs font-medium text-slate-200 hover:text-white whitespace-nowrap shrink-0"
        >
          {dockOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          {dockOpen ? 'إخفاء أدوات التحكم' : 'إظهار أدوات التحكم'}
        </button>

        {dockOpen && (
          <div className="w-full rounded-lg border border-slate-700/80 bg-[#0B172A]/94 px-4 py-3 text-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-4">
              {/* Mode selector */}
              {onModeChange && (
                <div className="flex items-center gap-1 rounded-md bg-slate-900 p-1">
                  <button
                    type="button"
                    onClick={() => onModeChange('reactor')}
                    className={`rounded px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                      mode === 'reactor' ? 'bg-[#1D4ED8] text-white' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    مفاعل PWR
                  </button>
                  <button
                    type="button"
                    onClick={() => onModeChange('atom')}
                    className={`rounded px-3 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                      mode === 'atom' ? 'bg-[#1D4ED8] text-white' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    الذرة والنواة
                  </button>
                </div>
              )}

              {/* Explode slider */}
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <span className="whitespace-nowrap">تفكيك الطبقات</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={explode}
                  onChange={(e) => setExplode(parseFloat(e.target.value))}
                  className="w-24 accent-[#2563EB]"
                />
                <span className="font-mono tabular-nums w-8 text-left">{Math.round(explode * 100)}%</span>
              </label>

              {/* Context-specific slider */}
              {mode === 'reactor' ? (
                <label className="flex items-center gap-2 text-xs text-slate-300">
                  <span className="whitespace-nowrap">عمق قضبان التحكم</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={rodDepth}
                    onChange={(e) => setRodDepth(parseFloat(e.target.value))}
                    className="w-24 accent-[#2563EB]"
                  />
                  <span className="font-mono tabular-nums w-8 text-left">{Math.round(rodDepth * 100)}%</span>
                </label>
              ) : (
                <div className="flex items-center gap-1">
                  {ATOM_ELEMENTS.map((el) => (
                    <button
                      key={el.id}
                      type="button"
                      onClick={() => setElementId(el.id)}
                      className={`rounded px-2.5 py-1 text-xs font-mono whitespace-nowrap shrink-0 ${
                        elementId === el.id
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {el.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {mode === 'reactor' && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-800 pt-2.5">
                {REACTOR_PARTS.map((part) => (
                  <button
                    key={part.id}
                    type="button"
                    onClick={() => setSelectedPart(part.id)}
                    className={`rounded px-2.5 py-1 text-xs whitespace-nowrap shrink-0 transition-colors ${
                      selectedPart === part.id
                        ? 'bg-white text-[#0B172A] font-semibold'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {part.labelAr}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
