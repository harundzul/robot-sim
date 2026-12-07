import * as THREE from 'three';
import type { WorldSceneConfig } from '../sim/types';

export interface BuiltSceneEnvironment {
  root: THREE.Group;
  collectibleMeshes: Map<string, THREE.Object3D>;
  plateMeshes: Map<string, THREE.Object3D>;
  gateMeshes: Map<string, THREE.Object3D>;
  movingObstacleMeshes: Map<string, THREE.Object3D>;
  updateAmbient: (dt: number, simTime: number) => void;
  dispose: () => void;
}

/**
 * Generates a vertical sky gradient texture on an offscreen canvas (zero external assets).
 */
function createSkyGradientTexture(topHex: string, midHex: string, bottomHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, topHex);
    grad.addColorStop(0.52, midHex);
    grad.addColorStop(1, bottomHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a crisp 100cm-grid tiled ground texture tailored to each world's palette.
 */
function createGridGroundTexture(
  bgHex: string,
  tileAltHex: string,
  lineHex: string,
  accentHex?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 256, 256);

    // Checker subtle tint (each canvas repeats over 2m x 2m -> each quadrant is 1m = 100cm!)
    ctx.fillStyle = tileAltHex;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillRect(128, 128, 128, 128);

    // 100cm grid lines
    ctx.strokeStyle = lineHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 125, 125);
    ctx.strokeRect(129.5, 1.5, 125, 125);
    ctx.strokeRect(1.5, 129.5, 125, 125);
    ctx.strokeRect(129.5, 129.5, 125, 125);

    if (accentHex) {
      ctx.fillStyle = accentHex;
      for (const x of [0, 128]) {
        for (const y of [0, 128]) {
          ctx.fillRect(x + 2, y + 2, 8, 8);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarShapeMesh(color: number, scale = 0.36): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  const spikes = 5;
  const outerR = scale;
  const innerR = scale * 0.48;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.center();

  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.4,
  });
  const starMesh = new THREE.Mesh(geo, mat);
  starMesh.castShadow = true;
  group.add(starMesh);

  const halo = new THREE.Mesh(
    new THREE.RingGeometry(scale * 0.85, scale * 1.05, 24),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = -0.44;
  group.add(halo);

  return group;
}

function createCrystalMesh(color: number): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.75,
    roughness: 0.15,
    metalness: 0.3,
  });

  const mainCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mat);
  mainCrystal.scale.set(0.82, 1.45, 0.82);
  mainCrystal.castShadow = true;
  group.add(mainCrystal);

  const sideCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mat);
  sideCrystal.scale.set(0.75, 1.3, 0.75);
  sideCrystal.position.set(0.22, -0.1, 0.08);
  sideCrystal.rotation.z = -0.4;
  group.add(sideCrystal);

  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.46, 20),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = -0.46;
  group.add(glowRing);

  return group;
}

/**
 * Builds the complete procedural 3D environment for the given WorldSceneConfig.
 */
export function buildSceneEnvironment(
  config: WorldSceneConfig,
  scene: THREE.Scene,
): BuiltSceneEnvironment {
  const root = new THREE.Group();
  const collectibleMeshes = new Map<string, THREE.Object3D>();
  const plateMeshes = new Map<string, THREE.Object3D>();
  const gateMeshes = new Map<string, THREE.Object3D>();
  const movingObstacleMeshes = new Map<string, THREE.Object3D>();
  const ambientUpdaters: Array<(dt: number, simTime: number) => void> = [];
  const disposableTextures: THREE.Texture[] = [];

  // ---- 1. World-Specific Sky, Fog & Lighting ----
  let skyTex: THREE.CanvasTexture;
  let groundTex: THREE.CanvasTexture;

  if (config.id === 'sandbox_arena') {
    skyTex = createSkyGradientTexture('#38bdf8', '#bae6fd', '#ecfeff');
    scene.fog = new THREE.FogExp2(0xe0f2fe, 0.012);
    groundTex = createGridGroundTexture('#f8fafc', '#eef2ff', 'rgba(99,102,241,0.22)', 'rgba(16,185,129,0.25)');

    const hemi = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.1);
    root.add(hemi);

    const sun = new THREE.DirectionalLight(0xffffff, 1.35);
    sun.position.set(10, 20, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 45;
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    sun.shadow.bias = -0.0005;
    root.add(sun);
  } else if (config.id === 'mars_canyon') {
    skyTex = createSkyGradientTexture('#431407', '#c2410c', '#fdba74');
    scene.fog = new THREE.FogExp2(0xd97746, 0.022);
    groundTex = createGridGroundTexture('#c9683d', '#bc5c33', 'rgba(255,220,185,0.22)');

    const hemi = new THREE.HemisphereLight(0xffedd5, 0x7c2d12, 0.95);
    root.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1d6, 1.55);
    sun.position.set(12, 18, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 45;
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    sun.shadow.bias = -0.0005;
    root.add(sun);
  } else if (config.id === 'toy_factory') {
    skyTex = createSkyGradientTexture('#38bdf8', '#bae6fd', '#f0f9ff');
    scene.fog = new THREE.FogExp2(0xdbeafe, 0.015);
    groundTex = createGridGroundTexture('#e2e8f0', '#f1f5f9', 'rgba(100,116,139,0.22)', 'rgba(14,165,233,0.18)');

    const hemi = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.05);
    root.add(hemi);

    const sun = new THREE.DirectionalLight(0xffffff, 1.35);
    sun.position.set(10, 20, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 45;
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    sun.shadow.bias = -0.0005;
    root.add(sun);
  } else {
    // cyber_park
    skyTex = createSkyGradientTexture('#0f0728', '#311068', '#9d174d');
    scene.fog = new THREE.FogExp2(0x1b0b38, 0.025);
    groundTex = createGridGroundTexture('#141230', '#19163c', 'rgba(34,211,238,0.38)', 'rgba(236,72,153,0.45)');

    const hemi = new THREE.HemisphereLight(0xc084fc, 0x0f172a, 0.85);
    root.add(hemi);

    const moon = new THREE.DirectionalLight(0xe0f2fe, 1.15);
    moon.position.set(-10, 18, 10);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    moon.shadow.camera.near = 2;
    moon.shadow.camera.far = 45;
    moon.shadow.camera.left = -10;
    moon.shadow.camera.right = 10;
    moon.shadow.camera.top = 10;
    moon.shadow.camera.bottom = -10;
    moon.shadow.bias = -0.0005;
    root.add(moon);

    const neonPink = new THREE.PointLight(0xec4899, 2.2, 18);
    neonPink.position.set(4, 3.5, -4);
    root.add(neonPink);

    const neonCyan = new THREE.PointLight(0x22d3ee, 2.2, 18);
    neonCyan.position.set(-4, 3.5, 4);
    root.add(neonCyan);
  }

  disposableTextures.push(skyTex, groundTex);
  scene.background = skyTex;

  // Sky dome for seamless gradient backdrop
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(72, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
  );
  root.add(skyDome);

  // ---- 2. Arena Ground Plane (1m = 100cm grid) ----
  const arenaSize = config.arenaHalfSize * 2;
  groundTex.repeat.set(arenaSize / 2, arenaSize / 2);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(arenaSize, arenaSize),
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: config.id === 'cyber_park' ? 0.42 : 0.85,
      metalness: config.id === 'cyber_park' ? 0.25 : 0.05,
    }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  // Outer surrounding terrain skirt
  const outerColor =
    config.id === 'sandbox_arena'
      ? 0xdbeafe
      : config.id === 'mars_canyon'
        ? 0x9a3412
        : config.id === 'toy_factory'
          ? 0xcbd5e1
          : 0x0b0820;
  const outerFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 110),
    new THREE.MeshStandardMaterial({ color: outerColor, roughness: 0.95 }),
  );
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.04;
  root.add(outerFloor);

  // ---- 3. Arena Perimeter Walls & World-Specific Scenic Backdrop ----
  buildPerimeterAndAmbientProps(config, root, ambientUpdaters);

  // ---- 4. Start Pad Visual Marker ----
  const startRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.62, 28),
    new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    }),
  );
  startRing.rotation.x = -Math.PI / 2;
  startRing.position.set(config.startPose.x, 0.015, config.startPose.z);
  root.add(startRing);

  // ---- 5. Static Obstacles ----
  for (const obs of config.obstacles) {
    const group = new THREE.Group();
    group.position.set(obs.x, 0, obs.z);

    if (obs.kind === 'rock' || obs.kind === 'mesa') {
      const mat = new THREE.MeshStandardMaterial({
        color: obs.color ?? 0x9a3412,
        roughness: 0.92,
        flatShading: true,
      });
      const main = new THREE.Mesh(
        new THREE.CylinderGeometry(
          Math.min(obs.width, obs.depth) * 0.42,
          Math.min(obs.width, obs.depth) * 0.56,
          obs.height,
          7,
        ),
        mat,
      );
      main.position.y = obs.height / 2;
      main.scale.set(obs.width / Math.min(obs.width, obs.depth), 1, obs.depth / Math.min(obs.width, obs.depth));
      main.castShadow = true;
      main.receiveShadow = true;
      group.add(main);
    } else if (obs.kind === 'crate') {
      const mat = new THREE.MeshStandardMaterial({
        color: obs.color ?? 0xf59e0b,
        roughness: 0.55,
      });
      const trimMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(obs.width, obs.height, obs.depth), mat);
      box.position.y = obs.height / 2;
      box.castShadow = true;
      box.receiveShadow = true;
      group.add(box);

      // Decorative safety stripe band
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width + 0.04, 0.14, obs.depth + 0.04),
        trimMat,
      );
      band.position.y = obs.height * 0.52;
      group.add(band);
    } else if (obs.kind === 'sensor_target') {
      // Bright striped "SENSOR TEST WALL" with ultrasonic target sign for Sandbox practice
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(0, 0, 512, 256);

        // Caution stripes top & bottom
        ctx.fillStyle = '#facc15';
        for (let i = -256; i < 600; i += 48) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + 24, 0);
          ctx.lineTo(i + 8, 36);
          ctx.lineTo(i - 16, 36);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(i, 220);
          ctx.lineTo(i + 24, 220);
          ctx.lineTo(i + 8, 256);
          ctx.lineTo(i - 16, 256);
          ctx.closePath();
          ctx.fill();
        }

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(28, 52, 456, 152);

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 44px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SENSOR TARGET', 256, 120);

        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText('TEST DISTANCE SENSOR HERE', 256, 170);
      }
      const labelTex = new THREE.CanvasTexture(canvas);
      labelTex.colorSpace = THREE.SRGBColorSpace;
      disposableTextures.push(labelTex);

      const sideMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35 });
      const frontMat = new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.3 });
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width, obs.height, obs.depth),
        [sideMat, sideMat, sideMat, sideMat, frontMat, frontMat],
      );
      box.position.y = obs.height / 2;
      box.castShadow = true;
      box.receiveShadow = true;
      group.add(box);
    } else if (obs.kind === 'conveyor') {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.5 });
      const beltMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(obs.width, obs.height, obs.depth), frameMat);
      frame.position.y = obs.height / 2;
      frame.castShadow = true;
      frame.receiveShadow = true;
      group.add(frame);

      const belt = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width - 0.12, 0.05, obs.depth - 0.18),
        beltMat,
      );
      belt.position.y = obs.height + 0.02;
      group.add(belt);

      // Animated toy boxes riding along conveyor belt!
      const toyColors = [0xef4444, 0x22c55e, 0x3b82f6, 0xfacc15];
      const ridingBoxes: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const toy = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.42, 0.42),
          new THREE.MeshStandardMaterial({ color: toyColors[i % toyColors.length], roughness: 0.35 }),
        );
        toy.position.y = obs.height + 0.25;
        toy.castShadow = true;
        group.add(toy);
        ridingBoxes.push(toy);
      }
      const span = obs.width - 0.6;
      ambientUpdaters.push((_dt, _simTime) => {
        const t = performance.now() * 0.00045;
        ridingBoxes.forEach((toy, idx) => {
          const u = (t + idx / ridingBoxes.length) % 1;
          toy.position.x = -span / 2 + u * span;
        });
      });
    } else {
      // Cyber Park glowing neon pylon
      const color = obs.color ?? 0x6366f1;
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x1e1b4b,
        roughness: 0.25,
        metalness: 0.5,
      });
      const neonMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 1.4,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(obs.width, obs.height, obs.depth), bodyMat);
      body.position.y = obs.height / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      const topTrim = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width + 0.05, 0.1, obs.depth + 0.05),
        neonMat,
      );
      topTrim.position.y = obs.height - 0.08;
      group.add(topTrim);

      const baseTrim = new THREE.Mesh(
        new THREE.BoxGeometry(obs.width + 0.05, 0.08, obs.depth + 0.05),
        neonMat,
      );
      baseTrim.position.y = 0.06;
      group.add(baseTrim);
    }

    root.add(group);
  }

  // ---- 6. Pressure Plates ----
  for (const plate of config.pressurePlates) {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(plate.radius + 0.08, plate.radius + 0.12, 0.04, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 }),
    );
    base.position.set(plate.x, 0.02, plate.z);
    root.add(base);

    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(plate.radius, plate.radius, 0.06, 24),
      new THREE.MeshStandardMaterial({
        color: plate.color,
        emissive: plate.color,
        emissiveIntensity: 0.55,
        roughness: 0.25,
      }),
    );
    pad.position.set(plate.x, 0.055, plate.z);
    pad.receiveShadow = true;
    root.add(pad);
    plateMeshes.set(plate.id, pad);
  }

  // ---- 7. Security Gates ----
  for (const gate of config.gates) {
    const gateGroup = new THREE.Group();
    gateGroup.position.set(gate.x, gate.height / 2, gate.z);

    const barrierMat = new THREE.MeshStandardMaterial({
      color: gate.color,
      emissive: gate.color,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.85,
      roughness: 0.2,
    });
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(gate.width, gate.height, gate.depth),
      barrierMat,
    );
    slab.castShadow = true;
    gateGroup.add(slab);

    // Laser stripes
    const barMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const yOff of [-0.45, 0, 0.45]) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(gate.width + 0.04, 0.08, gate.depth + 0.04),
        barMat,
      );
      bar.position.y = yOff;
      gateGroup.add(bar);
    }

    root.add(gateGroup);
    gateMeshes.set(gate.id, gateGroup);
  }

  // ---- 8. Speed Boost Pads ----
  for (const pad of config.boostPads) {
    const padGroup = new THREE.Group();
    padGroup.position.set(pad.x, 0.02, pad.z);
    padGroup.rotation.y = pad.directionAngle ?? 0;

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(pad.width, 0.04, pad.depth),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }),
    );
    padGroup.add(base);

    // 3 glowing directional chevron stripes
    const chevMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const chevrons: THREE.Mesh[] = [];
    for (let i = -1; i <= 1; i++) {
      const chev = new THREE.Mesh(new THREE.BoxGeometry(pad.width * 0.65, 0.03, 0.14), chevMat);
      chev.position.set(0, 0.03, i * 0.42);
      padGroup.add(chev);
      chevrons.push(chev);
    }

    ambientUpdaters.push(() => {
      const t = (performance.now() * 0.0022) % 1;
      chevrons.forEach((c, idx) => {
        const u = (idx / 3 + t) % 1;
        c.position.z = 0.55 - u * 1.1;
      });
    });

    root.add(padGroup);
  }

  // ---- 9. Moving Hover Drones / Barriers ----
  for (const mob of config.movingObstacles) {
    const droneGroup = new THREE.Group();
    droneGroup.position.set(mob.startX, 0.55, mob.startZ);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(mob.width, 0.36, mob.depth),
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.3,
        metalness: 0.6,
      }),
    );
    body.castShadow = true;
    droneGroup.add(body);

    const core = new THREE.Mesh(
      new THREE.BoxGeometry(mob.width + 0.06, 0.12, mob.depth + 0.06),
      new THREE.MeshStandardMaterial({
        color: mob.color ?? 0xf43f5e,
        emissive: mob.color ?? 0xf43f5e,
        emissiveIntensity: 1.5,
      }),
    );
    droneGroup.add(core);

    const rotor = new THREE.Mesh(
      new THREE.BoxGeometry(mob.width * 1.1, 0.03, 0.1),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
    );
    rotor.position.y = 0.25;
    droneGroup.add(rotor);

    ambientUpdaters.push((dt) => {
      rotor.rotation.y += dt * 16;
      droneGroup.position.y = 0.52 + Math.sin(performance.now() * 0.006 + mob.startX) * 0.08;
    });

    root.add(droneGroup);
    movingObstacleMeshes.set(mob.id, droneGroup);
  }

  // ---- 10. Collectibles (Crystals / Stars) ----
  for (const item of config.collectibles) {
    const mesh =
      item.kind === 'crystal'
        ? createCrystalMesh(item.color)
        : createStarShapeMesh(item.color, 0.38);
    mesh.position.set(item.x, 0.52, item.z);
    root.add(mesh);
    collectibleMeshes.set(item.id, mesh);
  }

  // ---- 11. Goal Zone (Landing Pad / Shipping Bay / Cyber Portal) ----
  if (config.goal) {
    buildGoalVisual(config, root, ambientUpdaters);
  }

  return {
    root,
    collectibleMeshes,
    plateMeshes,
    gateMeshes,
    movingObstacleMeshes,
    updateAmbient: (dt, simTime) => {
      for (const fn of ambientUpdaters) fn(dt, simTime);
    },
    dispose: () => {
      for (const tex of disposableTextures) {
        tex.dispose();
      }
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    },
  };
}

function buildPerimeterAndAmbientProps(
  config: WorldSceneConfig,
  root: THREE.Group,
  updaters: Array<(dt: number, simTime: number) => void>,
): void {
  const half = config.arenaHalfSize;
  const wallHeight = config.id === 'mars_canyon' ? 1.15 : 0.72;
  const wallThick = 0.4;

  const wallColor =
    config.id === 'sandbox_arena'
      ? 0x6366f1
      : config.id === 'mars_canyon'
        ? 0x7c2d12
        : config.id === 'toy_factory'
          ? 0x64748b
          : 0x312e81;
  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColor,
    roughness: config.id === 'mars_canyon' ? 0.92 : 0.45,
    flatShading: config.id === 'mars_canyon',
  });

  const sides: Array<[number, number, number, number]> = [
    [0, -half - wallThick / 2, half * 2 + wallThick * 2, wallThick],
    [0, half + wallThick / 2, half * 2 + wallThick * 2, wallThick],
    [-half - wallThick / 2, 0, wallThick, half * 2],
    [half + wallThick / 2, 0, wallThick, half * 2],
  ];

  for (const [x, z, w, d] of sides) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallHeight, d), wallMat);
    wall.position.set(x, wallHeight / 2, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    root.add(wall);
  }

  // World-specific ambient polish
  if (config.id === 'sandbox_arena') {
    // Cheerful corner beacons & North arrow on floor so kids learn orientation easily
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.55);
    arrowShape.lineTo(0.32, 0.05);
    arrowShape.lineTo(0.12, 0.05);
    arrowShape.lineTo(0.12, -0.35);
    arrowShape.lineTo(-0.12, -0.35);
    arrowShape.lineTo(-0.12, 0.05);
    arrowShape.lineTo(-0.32, 0.05);
    arrowShape.closePath();

    const arrowGeo = new THREE.ShapeGeometry(arrowShape);
    const arrowMesh = new THREE.Mesh(
      arrowGeo,
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    arrowMesh.rotation.x = -Math.PI / 2;
    arrowMesh.position.set(0, 0.014, -1.25);
    root.add(arrowMesh);

    const postColors = [0x38bdf8, 0x22c55e, 0xfacc15, 0xf472b6];
    const corners: Array<[number, number]> = [
      [-half - 0.25, -half - 0.25],
      [half + 0.25, -half - 0.25],
      [-half - 0.25, half + 0.25],
      [half + 0.25, half + 0.25],
    ];
    corners.forEach(([cx, cz], idx) => {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.26, 1.35, 14),
        new THREE.MeshStandardMaterial({ color: postColors[idx], roughness: 0.35 }),
      );
      post.position.set(cx, 0.675, cz);
      post.castShadow = true;
      root.add(post);
    });
  } else if (config.id === 'mars_canyon') {
    // Low-poly craters on ground + distant canyon cliffs + floating Mars dust particles
    const craterMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.95 });
    const craters: Array<[number, number, number]> = [
      [-5.2, -4.8, 0.85],
      [4.9, 0.5, 0.72],
      [-1.5, -1.0, 0.6],
      [1.8, 4.7, 0.78],
    ];
    for (const [cx, cz, cr] of craters) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(cr, 0.08, 8, 18), craterMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(cx, 0.03, cz);
      root.add(rim);
    }

    // Background red mesas outside arena
    const mesaMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, flatShading: true, roughness: 0.95 });
    const bgMesas: Array<[number, number, number, number]> = [
      [-12, -11, 4.2, 5.0],
      [11, -12, 5.0, 6.2],
      [13, 8, 4.5, 4.4],
      [-13, 7, 3.8, 4.8],
    ];
    for (const [mx, mz, mr, mh] of bgMesas) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(mr * 0.6, mr, mh, 7), mesaMat);
      m.position.set(mx, mh / 2, mz);
      root.add(m);
    }

    // Floating dust particles
    const dustCount = 90;
    const positions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 1] = 0.4 + Math.random() * 4.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 16;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0xfdba74,
      size: 0.14,
      transparent: true,
      opacity: 0.65,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    root.add(dust);
    updaters.push((dt) => {
      dust.rotation.y += dt * 0.04;
      dust.position.y = Math.sin(performance.now() * 0.001) * 0.15;
    });
  } else if (config.id === 'toy_factory') {
    // Cheerful factory safety trim + spinning overhead warehouse fans
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 0.9, 0.1, 0.45), stripeMat);
    topRail.position.set(0, wallHeight + 0.05, -half - 0.2);
    root.add(topRail);

    // Decorative pastel pillars outside arena
    const pillarColors = [0x38bdf8, 0xfb7185, 0x34d399, 0xfbbf24];
    const corners: Array<[number, number]> = [
      [-half - 0.3, -half - 0.3],
      [half + 0.3, -half - 0.3],
      [-half - 0.3, half + 0.3],
      [half + 0.3, half + 0.3],
    ];
    corners.forEach(([cx, cz], idx) => {
      const p = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 2.2, 12),
        new THREE.MeshStandardMaterial({ color: pillarColors[idx], roughness: 0.35 }),
      );
      p.position.set(cx, 1.1, cz);
      p.castShadow = true;
      root.add(p);
    });
  } else {
    // cyber_park: glowing neon border rails + synthwave cyber trees outside arena + floating neon particles
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.5,
    });
    const railPositions: Array<[number, number, number, number]> = [
      [0, -half - 0.2, half * 2 + 0.8, 0.12],
      [0, half + 0.2, half * 2 + 0.8, 0.12],
      [-half - 0.2, 0, 0.12, half * 2 + 0.8],
      [half + 0.2, 0, 0.12, half * 2 + 0.8],
    ];
    for (const [rx, rz, rw, rd] of railPositions) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.1, rd), railMat);
      rail.position.set(rx, wallHeight + 0.05, rz);
      root.add(rail);
    }

    // Glowing low-poly cyber trees outside the track
    const treeCoords: Array<[number, number, number]> = [
      [-9.5, -8.5, 0x22d3ee],
      [9.5, -8.5, 0xec4899],
      [-9.5, 8.0, 0xa855f7],
      [9.5, 8.0, 0x22d3ee],
      [0, -10.5, 0xf472b6],
    ];
    for (const [tx, tz, col] of treeCoords) {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.24, 2.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.4 }),
      );
      trunk.position.set(tx, 1.2, tz);
      root.add(trunk);

      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(1.15, 2.2, 6),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.7,
          flatShading: true,
        }),
      );
      canopy.position.set(tx, 3.0, tz);
      root.add(canopy);
    }

    // Floating cyber sparkles
    const count = 80;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 16;
      pos[i * 3 + 1] = 0.5 + Math.random() * 5.0;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 16;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0xf472b6, size: 0.14, transparent: true, opacity: 0.75 }),
    );
    root.add(stars);
    updaters.push((dt) => {
      stars.rotation.y -= dt * 0.05;
    });
  }
}

function buildGoalVisual(
  config: WorldSceneConfig,
  root: THREE.Group,
  updaters: Array<(dt: number, simTime: number) => void>,
): void {
  if (!config.goal) return;
  const { x, z, radius, kind } = config.goal;
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const primaryColor =
    kind === 'landing_pad' ? 0x22c55e : kind === 'shipping_bay' ? 0x10b981 : 0xec4899;

  // Base platform
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius + 0.12, 0.08, 32),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.35,
      metalness: 0.4,
    }),
  );
  pad.position.y = 0.04;
  pad.receiveShadow = true;
  group.add(pad);

  // Glowing ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.85, 0.07, 12, 32),
    new THREE.MeshStandardMaterial({
      color: primaryColor,
      emissive: primaryColor,
      emissiveIntensity: 1.3,
    }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.09;
  group.add(ring);

  // Floating rotating beacon ring / portal arch
  if (kind === 'cyber_portal') {
    const portalArch = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.92, 0.09, 14, 32, Math.PI),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.5,
      }),
    );
    portalArch.position.y = 0.1;
    group.add(portalArch);

    const innerHolo = new THREE.Mesh(
      new THREE.CircleGeometry(radius * 0.82, 24, 0, Math.PI),
      new THREE.MeshBasicMaterial({
        color: 0xec4899,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      }),
    );
    innerHolo.position.y = 0.1;
    group.add(innerHolo);
  } else {
    const floatRing = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.55, 0.045, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 1.2,
      }),
    );
    floatRing.rotation.x = Math.PI / 2;
    floatRing.position.y = 0.85;
    group.add(floatRing);

    updaters.push((dt) => {
      floatRing.rotation.z += dt * 1.6;
      floatRing.position.y = 0.85 + Math.sin(performance.now() * 0.003) * 0.14;
    });
  }

  // Translucent vertical light beacon beam
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.65, radius * 0.85, 2.2, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: primaryColor,
      transparent: true,
      opacity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beam.position.y = 1.15;
  group.add(beam);

  root.add(group);
}
