import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { SoundEffects } from '../services/audio/SoundEffects';
import { buildSceneEnvironment, type BuiltSceneEnvironment } from '../scenes/sceneBuilder';
import { PhysicsEngine } from './PhysicsEngine';
import { ProgramRunner, type StatementNode } from './ProgramRunner';
import { RobotModel } from './RobotModel';
import type {
  CameraMode,
  MissionCompleteStats,
  SimCallbacks,
  SimRunState,
  WorldSceneConfig,
} from './types';

interface ConfettiParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotSpeed: THREE.Vector3;
}

/**
 * Full 3D Three.js Simulator Engine.
 * Orchestrates WebGL rendering, procedural low-poly world environments, smooth camera
 * fly-in intro animation, Follow / Free Orbit / Top-Down camera modes, victory confetti,
 * fixed-timestep physics, and Blockly program execution.
 */
export class SimulatorEngine {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly sound: SoundEffects;
  private readonly callbacks: SimCallbacks;

  private readonly robotModel: RobotModel;
  private physics: PhysicsEngine;
  private runner: ProgramRunner;
  private currentConfig: WorldSceneConfig;
  private builtEnv: BuiltSceneEnvironment | null = null;

  private runState: SimRunState = 'idle';
  private speedMultiplier = 1;
  private cameraMode: CameraMode = 'follow';
  private sensorVisible = true;
  private currentProgramBlockCount = 0;
  private runElapsedSec = 0;

  // Camera intro fly-in animation
  private introActive = false;
  private introElapsed = 0;
  private readonly introDuration = 1.65;
  private introFrom = new THREE.Vector3();
  private introTo = new THREE.Vector3();
  private introLookAt = new THREE.Vector3();

  // Confetti particle burst on victory
  private confettiGroup = new THREE.Group();
  private confettiParticles: ConfettiParticle[] = [];
  private confettiTimer = 0;

  // Fixed-timestep loop state
  private rafId: number | null = null;
  private lastFrameMs = 0;
  private accumulator = 0;
  private telemetryTimer = 0;
  private resizeObserver: ResizeObserver;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialConfig: WorldSceneConfig,
    sound: SoundEffects,
    callbacks: SimCallbacks,
  ) {
    this.container = container;
    this.currentConfig = initialConfig;
    this.sound = sound;
    this.callbacks = callbacks;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 160);

    // OrbitControls (active during Free Orbit mode)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.08;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = 28;
    this.controls.enabled = false;

    // Robot + Physics + Program Runner
    this.robotModel = new RobotModel();
    this.physics = new PhysicsEngine(initialConfig);
    this.runner = new ProgramRunner(this.physics, {
      onActiveBlockChange: (blockId) => this.callbacks.onActiveBlockChange?.(blockId),
      onLedColor: (color) => {
        this.robotModel.setLedColor(color);
        this.robotModel.setExpression('happy', 0.6);
      },
      onPlayHorn: () => {
        this.sound.playHorn();
        this.robotModel.setExpression('excited', 0.7);
      },
    });

    this.scene.add(this.robotModel.root);
    this.scene.add(this.confettiGroup);

    // Load initial world
    this.loadScene(initialConfig);

    // Resize handling
    this.handleResize();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Start render loop
    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  loadScene(config: WorldSceneConfig): void {
    this.currentConfig = config;
    this.sound.setMotorHum(0);
    this.clearConfetti();

    // Dispose previous environment group
    if (this.builtEnv) {
      this.scene.remove(this.builtEnv.root);
      this.builtEnv.dispose();
      this.builtEnv = null;
    }

    // Build new 3D cinematic world
    this.builtEnv = buildSceneEnvironment(config, this.scene);
    this.scene.add(this.builtEnv.root);

    // Reset physics, runner, and robot visuals
    this.physics.reset(config);
    this.runner.reset();
    this.robotModel.resetAnimations();
    this.robotModel.setLedColor('#06b6d4');
    this.robotModel.setSensorVisible(this.sensorVisible);
    this.syncRobotTransform();
    this.syncDynamicEnvironmentMeshes(0);

    this.runElapsedSec = 0;
    this.setRunState('idle');

    // Trigger smooth cinematic fly-in intro camera animation
    this.introFrom.set(...config.introCameraFrom);
    this.introTo.set(...config.introCameraTo);
    this.introLookAt.set(config.startPose.x * 0.4, 0.4, config.startPose.z * 0.4);
    this.camera.position.copy(this.introFrom);
    this.camera.lookAt(this.introLookAt);
    this.controls.target.copy(this.introLookAt);
    this.introElapsed = 0;
    this.introActive = true;

    this.emitTelemetry();
  }

  runProgram(statements: StatementNode[], blockCount: number): void {
    if (statements.length === 0) {
      this.callbacks.onProgramFinished?.(false);
      return;
    }

    // Always start fresh from mission start if idle, completed, or crashed
    if (this.runState === 'idle' || this.runState === 'completed' || this.runState === 'crashed') {
      this.resetRobotOnly();
    }

    this.currentProgramBlockCount = blockCount;
    this.runner.loadProgram(statements);
    this.runner.clearSingleStep();
    this.runElapsedSec = 0;
    this.introActive = false;
    this.setRunState('running');
  }

  pause(): void {
    if (this.runState === 'running') {
      this.sound.setMotorHum(0);
      this.setRunState('paused');
    }
  }

  resume(): void {
    if (this.runState === 'paused' && this.runner.hasProgramLoaded()) {
      this.runner.clearSingleStep();
      this.setRunState('running');
    }
  }

  stepOnce(statements: StatementNode[], blockCount: number): void {
    if (this.runState === 'idle' || this.runState === 'completed' || this.runState === 'crashed') {
      if (statements.length === 0) return;
      this.resetRobotOnly();
      this.currentProgramBlockCount = blockCount;
      this.runner.loadProgram(statements);
      this.runElapsedSec = 0;
    }

    if (this.runner.hasProgramLoaded()) {
      this.introActive = false;
      this.runner.requestSingleStep();
      this.setRunState('running');
    }
  }

  resetRobot(): void {
    this.resetRobotOnly();
    this.setRunState('idle');
    this.emitTelemetry();
  }

  private resetRobotOnly(): void {
    this.sound.setMotorHum(0);
    this.clearConfetti();
    this.physics.reset(this.currentConfig);
    this.runner.reset();
    this.robotModel.resetAnimations();
    this.robotModel.setLedColor('#06b6d4');
    this.syncRobotTransform();
    this.syncDynamicEnvironmentMeshes(0);
    this.callbacks.onActiveBlockChange?.(null);
  }

  setSpeedMultiplier(speed: number): void {
    this.speedMultiplier = Math.max(1, Math.min(3, speed));
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.introActive = false;
    this.controls.enabled = mode === 'orbit';

    if (mode === 'orbit') {
      this.controls.target.set(this.physics.pose.x, 0.35, this.physics.pose.z);
      this.controls.update();
    }
  }

  setSensorVisible(visible: boolean): void {
    this.sensorVisible = visible;
    this.robotModel.setSensorVisible(visible);
  }

  getRunState(): SimRunState {
    return this.runState;
  }

  private setRunState(next: SimRunState): void {
    if (this.runState !== next) {
      this.runState = next;
      this.callbacks.onRunStateChange?.(next);
    }
  }

  private handleResize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private loop = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    // Advance fixed-timestep simulation
    if (this.runState === 'running') {
      const scaledDt = rawDt * this.speedMultiplier;
      this.accumulator += scaledDt;
      this.runElapsedSec += rawDt;

      const fixedDt = this.physics.fixedDt;
      let steps = 0;

      while (this.accumulator >= fixedDt && steps < 12 && this.runState === 'running') {
        this.accumulator -= fixedDt;
        steps++;

        const prep = this.runner.prepareTick();
        if (prep === 'finished') {
          this.handleProgramEnd();
          break;
        }

        const stepRes = this.physics.step(fixedDt, true);
        this.handleStepEvents(stepRes);

        if (this.runState !== 'running') {
          break;
        }

        const commit = this.runner.commitTick(fixedDt, stepRes);
        if (commit.finished) {
          this.handleProgramEnd();
          break;
        }
        if (commit.stepPaused) {
          this.sound.setMotorHum(0);
          this.setRunState('paused');
          break;
        }
      }

      // Motor hum proportional to average wheel effort
      const effort =
        (Math.abs(this.physics.actualLeftVel) + Math.abs(this.physics.actualRightVel)) /
        (2 * this.physics.maxWheelSpeed);
      this.sound.setMotorHum(this.runState === 'running' ? effort : 0);
    } else {
      this.accumulator = 0;
      this.sound.setMotorHum(0);
    }

    // Update robot visual meshes (wheels, blinking, ultrasonic cone, bounce, victory hop)
    this.robotModel.update(
      rawDt,
      this.runState === 'running' ? this.physics.actualLeftVel : 0,
      this.runState === 'running' ? this.physics.actualRightVel : 0,
      this.physics.frontDistanceMeters,
    );
    this.syncRobotTransform();

    // Update ambient animations & dynamic environment props (collectibles, gates, drones)
    this.syncDynamicEnvironmentMeshes(rawDt);

    // Update victory confetti
    this.updateConfetti(rawDt);

    // Update camera
    this.updateCamera(rawDt);

    // Emit HUD telemetry at ~15Hz
    this.telemetryTimer += rawDt;
    if (this.telemetryTimer >= 0.066) {
      this.telemetryTimer = 0;
      this.emitTelemetry();
    }

    this.renderer.render(this.scene, this.camera);
  };

  private handleStepEvents(stepRes: ReturnType<PhysicsEngine['step']>): void {
    if (stepRes.newlyCollectedIds.length > 0) {
      this.sound.playCollect();
      this.robotModel.setExpression('happy', 0.9);
      this.callbacks.onCollectiblePicked?.(
        this.physics.collectedIds.size,
        this.currentConfig.collectibles.length,
      );
    }

    if (stepRes.newlyOpenedGates.length > 0) {
      this.sound.playGateOpen();
      this.robotModel.setExpression('happy', 0.8);
      for (const plate of stepRes.newlyOpenedGates) {
        this.callbacks.onGateOpened?.(plate.label);
      }
    }

    if (stepRes.triggeredBoost) {
      this.sound.playBoost();
      this.robotModel.setExpression('excited', 0.9);
      this.callbacks.onBoostTriggered?.();
    }

    if (stepRes.collided) {
      this.sound.playBump();
      this.sound.setMotorHum(0);
      this.robotModel.triggerBounce();
      this.setRunState('crashed');
      this.callbacks.onCollision?.(stepRes.collisionLabel ?? 'an obstacle');
      this.emitTelemetry();
      return;
    }

    if (stepRes.inGoalZone) {
      this.triggerMissionComplete();
    }
  }

  private handleProgramEnd(): void {
    this.sound.setMotorHum(0);
    if (this.currentConfig.goal) {
      const distToGoal = Math.hypot(
        this.physics.pose.x - this.currentConfig.goal.x,
        this.physics.pose.z - this.currentConfig.goal.z,
      );
      if (distToGoal <= this.currentConfig.goal.radius) {
        this.triggerMissionComplete();
        return;
      }
    }
    this.setRunState('idle');
    this.callbacks.onProgramFinished?.(Boolean(this.currentConfig.isSandbox));
    this.emitTelemetry();
  }

  private triggerMissionComplete(): void {
    this.physics.stopWheels();
    this.sound.setMotorHum(0);
    this.sound.playFanfare();
    this.robotModel.triggerVictory();
    this.spawnConfetti(this.physics.pose.x, 0.9, this.physics.pose.z);
    this.setRunState('completed');
    this.callbacks.onActiveBlockChange?.(null);

    const collectiblesGot = this.physics.collectedIds.size;
    const collectiblesTotal = this.currentConfig.collectibles.length;
    const par = this.currentConfig.mission.parBlockCount;
    const used = Math.max(1, this.currentProgramBlockCount);

    // 1..3 Star rating:
    // - 1 star: reached the goal!
    // - 2 stars: reached goal AND (collected >= 2 items OR stayed near par blocks)
    // - 3 stars: reached goal AND collected ALL items AND used <= par + 2 blocks
    let starsEarned = 1;
    if (collectiblesGot >= Math.max(1, collectiblesTotal - 1) || used <= par + 3) {
      starsEarned = 2;
    }
    if (collectiblesGot >= collectiblesTotal && used <= par + 2) {
      starsEarned = 3;
    }

    const stats: MissionCompleteStats = {
      sceneId: this.currentConfig.id,
      missionId: this.currentConfig.mission.missionId,
      starsEarned,
      collectiblesGot,
      collectiblesTotal,
      blockCount: used,
      parBlockCount: par,
      elapsedSec: this.runElapsedSec,
    };

    this.emitTelemetry();
    this.callbacks.onMissionComplete?.(stats);
  }

  private syncRobotTransform(): void {
    this.robotModel.root.position.set(this.physics.pose.x, 0, this.physics.pose.z);
    this.robotModel.root.rotation.y = this.physics.pose.heading;
  }

  private syncDynamicEnvironmentMeshes(dt: number): void {
    if (!this.builtEnv) return;

    this.builtEnv.updateAmbient(dt, this.physics.simTime);

    // Collectibles visibility & spin
    for (const [id, mesh] of this.builtEnv.collectibleMeshes.entries()) {
      const collected = this.physics.collectedIds.has(id);
      mesh.visible = !collected;
      if (!collected) {
        mesh.rotation.y += dt * 2.2;
        mesh.position.y = 0.52 + Math.sin(performance.now() * 0.0032 + mesh.position.x) * 0.1;
      }
    }

    // Pressure plates visual state
    for (const [id, plateVisual] of this.builtEnv.plateMeshes.entries()) {
      const pressed = this.physics.activatedPlateIds.has(id);
      plateVisual.position.y = pressed ? 0.015 : 0.055;
    }

    // Gates animated sliding
    for (const [id, gateMesh] of this.builtEnv.gateMeshes.entries()) {
      const state = this.physics.gates.get(id);
      if (!state) continue;
      const g = state.def;
      const slide = state.openProgress * g.openSlideDistance;
      gateMesh.position.set(
        g.x + (g.openSlideAxis === 'x' ? slide : 0),
        g.height / 2 + (g.openSlideAxis === 'y' ? slide : 0),
        g.z + (g.openSlideAxis === 'z' ? slide : 0),
      );
      gateMesh.visible = state.openProgress < 0.99;
    }

    // Moving obstacles (e.g., Cyber Park patrol drones)
    for (const mob of this.physics.movingObstacles) {
      const mesh = this.builtEnv.movingObstacleMeshes.get(mob.def.id);
      if (mesh) {
        mesh.position.set(mob.x, mesh.position.y, mob.z);
      }
    }
  }

  private updateCamera(dt: number): void {
    if (this.introActive) {
      this.introElapsed += dt;
      const t = Math.min(1, this.introElapsed / this.introDuration);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.introFrom, this.introTo, eased);
      this.camera.lookAt(this.introLookAt);
      if (t >= 1) {
        this.introActive = false;
        if (this.cameraMode === 'orbit') {
          this.controls.enabled = true;
          this.controls.target.copy(this.introLookAt);
          this.controls.update();
        }
      }
      return;
    }

    const rx = this.physics.pose.x;
    const rz = this.physics.pose.z;
    const heading = this.physics.pose.heading;

    if (this.cameraMode === 'orbit') {
      this.controls.update();
      return;
    }

    if (this.cameraMode === 'top') {
      const targetPos = new THREE.Vector3(0, 17.5, 1.2);
      const targetLook = new THREE.Vector3(0, 0, 0);
      this.camera.position.lerp(targetPos, Math.min(1, dt * 5));
      this.camera.lookAt(targetLook);
      return;
    }

    // 'follow' mode: smooth angled 3rd-person chase camera behind robot
    const backX = Math.sin(heading) * 4.6;
    const backZ = Math.cos(heading) * 4.6;
    const desiredPos = new THREE.Vector3(rx + backX, 4.3, rz + backZ);
    const desiredLook = new THREE.Vector3(
      rx - Math.sin(heading) * 1.4,
      0.35,
      rz - Math.cos(heading) * 1.4,
    );

    this.camera.position.lerp(desiredPos, Math.min(1, dt * 4.2));
    this.controls.target.lerp(desiredLook, Math.min(1, dt * 6.0));
    this.camera.lookAt(this.controls.target);
  }

  private spawnConfetti(x: number, y: number, z: number): void {
    this.clearConfetti();
    const colors = [0xfef08a, 0x38bdf8, 0xf472b6, 0x4ade80, 0xfb923c, 0xc084fc];
    const geo = new THREE.BoxGeometry(0.12, 0.03, 0.16);

    for (let i = 0; i < 65; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        emissive: colors[i % colors.length],
        emissiveIntensity: 0.35,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);

      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 3.4;
      const vel = new THREE.Vector3(
        Math.cos(angle) * speed,
        3.2 + Math.random() * 4.2,
        Math.sin(angle) * speed,
      );
      const rotSpeed = new THREE.Vector3(
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 12,
      );

      this.confettiGroup.add(mesh);
      this.confettiParticles.push({ mesh, vel, rotSpeed });
    }
    this.confettiTimer = 4.5;
  }

  private updateConfetti(dt: number): void {
    if (this.confettiParticles.length === 0) return;

    this.confettiTimer -= dt;
    if (this.confettiTimer <= 0) {
      this.clearConfetti();
      return;
    }

    for (const p of this.confettiParticles) {
      p.vel.y -= 9.0 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.05) {
        p.mesh.position.y = 0.05;
        p.vel.multiplyScalar(0.5);
      }
      p.mesh.rotation.x += p.rotSpeed.x * dt;
      p.mesh.rotation.y += p.rotSpeed.y * dt;
      p.mesh.rotation.z += p.rotSpeed.z * dt;
    }
  }

  private clearConfetti(): void {
    for (const p of this.confettiParticles) {
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
      this.confettiGroup.remove(p.mesh);
    }
    this.confettiParticles = [];
    this.confettiTimer = 0;
  }

  private emitTelemetry(): void {
    this.callbacks.onTelemetry?.(this.physics.getTelemetry());
  }

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.sound.setMotorHum(0);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.clearConfetti();
    if (this.builtEnv) {
      this.builtEnv.dispose();
    }
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
