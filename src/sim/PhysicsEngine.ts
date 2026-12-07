import type {
  BoostPadDef,
  CollectibleDef,
  GateDef,
  MovingObstacleDef,
  PressurePlateDef,
  RobotPose,
  RobotTelemetry,
  StaticObstacleDef,
  WorldSceneConfig,
} from './types';

export interface ActiveBoxCollider {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface MovingObstacleRuntime {
  def: MovingObstacleDef;
  x: number;
  z: number;
}

export interface GateRuntime {
  def: GateDef;
  isOpen: boolean;
  openProgress: number; // 0 = closed, 1 = fully open
}

export interface StepPhysicsResult {
  collided: boolean;
  collisionLabel: string | null;
  newlyCollectedIds: string[];
  newlyOpenedGates: PressurePlateDef[];
  triggeredBoost: boolean;
  inGoalZone: boolean;
  distanceDeltaMeters: number;
  headingDeltaRad: number;
}

/**
 * Fixed-timestep differential-drive physics & sensor engine.
 *
 * Kinematics:
 *   v = (vR + vL) / 2
 *   omega = (vR - vL) / wheelBase
 *
 * Coordinate convention:
 *   1 world unit = 1 meter = 100 cm
 *   heading = 0 -> facing North (0, -1) in (X, Z)
 *   heading = +PI/2 -> facing West (-1, 0) (turned LEFT)
 *   heading = -PI/2 -> facing East (+1, 0) (turned RIGHT)
 *   forward = (-sin(heading), -cos(heading))
 */
export class PhysicsEngine {
  readonly wheelBase = 0.44; // meters (44 cm)
  readonly robotRadius = 0.34; // meters (34 cm)
  readonly sensorOffsetForward = 0.34; // meters from robot center to ultrasonic mount
  readonly maxWheelSpeed = 1.6; // meters/sec at 100%
  readonly fixedDt = 1 / 60;

  private config: WorldSceneConfig;
  pose: RobotPose = { x: 0, z: 0, heading: 0 };

  // Commanded wheel speeds in meters/sec (before boost)
  cmdLeftVel = 0;
  cmdRightVel = 0;

  // Actual applied wheel speeds in meters/sec (after boost)
  actualLeftVel = 0;
  actualRightVel = 0;

  simTime = 0;
  boostTimer = 0;
  boostMultiplier = 1;
  private boostCooldowns = new Map<string, number>();

  collectedIds = new Set<string>();
  activatedPlateIds = new Set<string>();
  gates = new Map<string, GateRuntime>();
  movingObstacles: MovingObstacleRuntime[] = [];

  frontDistanceMeters = 5.0;

  constructor(config: WorldSceneConfig) {
    this.config = config;
    this.reset(config);
  }

  reset(newConfig?: WorldSceneConfig): void {
    if (newConfig) {
      this.config = newConfig;
    }
    this.pose = { ...this.config.startPose };
    this.cmdLeftVel = 0;
    this.cmdRightVel = 0;
    this.actualLeftVel = 0;
    this.actualRightVel = 0;
    this.simTime = 0;
    this.boostTimer = 0;
    this.boostMultiplier = 1;
    this.boostCooldowns.clear();
    this.collectedIds.clear();
    this.activatedPlateIds.clear();

    this.gates.clear();
    for (const g of this.config.gates) {
      this.gates.set(g.id, { def: g, isOpen: false, openProgress: 0 });
    }

    this.movingObstacles = this.config.movingObstacles.map((def) => ({
      def,
      x: def.startX,
      z: def.startZ,
    }));

    this.updateMovingObstacles(0);
    this.frontDistanceMeters = this.computeFrontSensorDistance();
  }

  setWheelVelocities(leftMetersPerSec: number, rightMetersPerSec: number): void {
    this.cmdLeftVel = leftMetersPerSec;
    this.cmdRightVel = rightMetersPerSec;
  }

  setWheelSpeedPercent(leftPct: number, rightPct: number): void {
    const l = Math.max(-100, Math.min(100, leftPct));
    const r = Math.max(-100, Math.min(100, rightPct));
    this.cmdLeftVel = (l / 100) * this.maxWheelSpeed;
    this.cmdRightVel = (r / 100) * this.maxWheelSpeed;
  }

  stopWheels(): void {
    this.cmdLeftVel = 0;
    this.cmdRightVel = 0;
    this.actualLeftVel = 0;
    this.actualRightVel = 0;
  }

  getFrontDistanceCm(): number {
    return Math.round(this.frontDistanceMeters * 100);
  }

  getStarsCollected(): number {
    return this.collectedIds.size;
  }

  getTelemetry(): RobotTelemetry {
    const rawDeg = ((-this.pose.heading * 180) / Math.PI) % 360;
    const headingDeg = Math.round((rawDeg + 360) % 360) % 360;

    return {
      xCm: Math.round(this.pose.x * 100),
      yCm: Math.round(-this.pose.z * 100),
      headingDeg,
      frontDistanceCm: this.getFrontDistanceCm(),
      leftWheelSpeedPct: Math.round((this.actualLeftVel / this.maxWheelSpeed) * 100),
      rightWheelSpeedPct: Math.round((this.actualRightVel / this.maxWheelSpeed) * 100),
      speedBoostActive: this.boostTimer > 0,
      starsCollected: this.collectedIds.size,
      totalStars: this.config.collectibles.length,
    };
  }

  /**
   * Advance world simulation by exactly one fixed timestep dt.
   */
  step(dt: number, advanceWorldDynamics = true): StepPhysicsResult {
    const result: StepPhysicsResult = {
      collided: false,
      collisionLabel: null,
      newlyCollectedIds: [],
      newlyOpenedGates: [],
      triggeredBoost: false,
      inGoalZone: false,
      distanceDeltaMeters: 0,
      headingDeltaRad: 0,
    };

    if (advanceWorldDynamics) {
      this.simTime += dt;
      this.updateMovingObstacles(this.simTime);
      this.updateGates(dt);
    }

    // Update boost timer & cooldowns
    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - dt);
      if (this.boostTimer === 0) {
        this.boostMultiplier = 1;
      }
    }
    for (const [id, cd] of this.boostCooldowns.entries()) {
      if (cd - dt <= 0) {
        this.boostCooldowns.delete(id);
      } else {
        this.boostCooldowns.set(id, cd - dt);
      }
    }

    // Apply boost multiplier only to linear forward/backward component (keep turning accurate!)
    const baseV = (this.cmdRightVel + this.cmdLeftVel) / 2;
    const baseOmega = (this.cmdRightVel - this.cmdLeftVel) / this.wheelBase;

    const effectiveV = baseV * this.boostMultiplier;
    const effectiveOmega = baseOmega;

    // Reconstruct actual wheel velocities for visual wheel spin & telemetry
    this.actualLeftVel = effectiveV - (effectiveOmega * this.wheelBase) / 2;
    this.actualRightVel = effectiveV + (effectiveOmega * this.wheelBase) / 2;

    // Midpoint (RK2) integration of differential-drive kinematics for high accuracy
    const midHeading = this.pose.heading + effectiveOmega * dt * 0.5;
    const dx = -Math.sin(midHeading) * effectiveV * dt;
    const dz = -Math.cos(midHeading) * effectiveV * dt;

    const prevX = this.pose.x;
    const prevZ = this.pose.z;

    this.pose.x += dx;
    this.pose.z += dz;
    this.pose.heading += effectiveOmega * dt;

    // Normalize heading to [-PI, PI]
    while (this.pose.heading > Math.PI) this.pose.heading -= Math.PI * 2;
    while (this.pose.heading < -Math.PI) this.pose.heading += Math.PI * 2;

    result.headingDeltaRad = Math.abs(effectiveOmega * dt);

    // Check collisions against arena boundary & obstacles
    const colliders = this.getActiveColliders();
    const boundaryHit = this.resolveBoundaryCollision();
    const boxHit = this.resolveBoxCollisions(colliders);

    if (boundaryHit || boxHit) {
      result.collided = true;
      result.collisionLabel = boxHit ?? boundaryHit;
      this.stopWheels();
    }

    const actualDx = this.pose.x - prevX;
    const actualDz = this.pose.z - prevZ;
    result.distanceDeltaMeters = Math.hypot(actualDx, actualDz);

    // Collectibles pickup check
    for (const item of this.config.collectibles) {
      if (this.collectedIds.has(item.id)) continue;
      const dist = Math.hypot(this.pose.x - item.x, this.pose.z - item.z);
      if (dist <= this.robotRadius + 0.42) {
        this.collectedIds.add(item.id);
        result.newlyCollectedIds.push(item.id);
      }
    }

    // Pressure plate activation check
    for (const plate of this.config.pressurePlates) {
      if (this.activatedPlateIds.has(plate.id)) continue;
      const dist = Math.hypot(this.pose.x - plate.x, this.pose.z - plate.z);
      if (dist <= plate.radius + this.robotRadius * 0.55) {
        this.activatedPlateIds.add(plate.id);
        const gate = this.gates.get(plate.gateId);
        if (gate && !gate.isOpen) {
          gate.isOpen = true;
          result.newlyOpenedGates.push(plate);
        }
      }
    }

    // Speed boost pads check
    for (const pad of this.config.boostPads) {
      if (this.boostCooldowns.has(pad.id)) continue;
      if (this.isPointInPad(this.pose.x, this.pose.z, pad)) {
        this.boostMultiplier = pad.multiplier;
        this.boostTimer = pad.durationSec;
        this.boostCooldowns.set(pad.id, pad.durationSec + 0.8);
        result.triggeredBoost = true;
      }
    }

    // Goal zone check (disabled in Sandbox Free Play mode)
    if (this.config.goal) {
      const goalDist = Math.hypot(
        this.pose.x - this.config.goal.x,
        this.pose.z - this.config.goal.z,
      );
      result.inGoalZone = goalDist <= this.config.goal.radius;
    } else {
      result.inGoalZone = false;
    }

    // Update front ultrasonic distance sensor reading
    this.frontDistanceMeters = this.computeFrontSensorDistance(colliders);

    return result;
  }

  private isPointInPad(x: number, z: number, pad: BoostPadDef): boolean {
    return (
      Math.abs(x - pad.x) <= pad.width / 2 + 0.15 &&
      Math.abs(z - pad.z) <= pad.depth / 2 + 0.15
    );
  }

  private updateMovingObstacles(timeSec: number): void {
    for (const mob of this.movingObstacles) {
      const phase = timeSec * mob.def.speed + (mob.def.phaseOffset ?? 0);
      const t = 0.5 + 0.5 * Math.sin(phase);
      mob.x = mob.def.startX + (mob.def.endX - mob.def.startX) * t;
      mob.z = mob.def.startZ + (mob.def.endZ - mob.def.startZ) * t;
    }
  }

  private updateGates(dt: number): void {
    for (const gate of this.gates.values()) {
      if (gate.isOpen && gate.openProgress < 1) {
        gate.openProgress = Math.min(1, gate.openProgress + dt * 1.8);
      }
    }
  }

  getActiveColliders(): ActiveBoxCollider[] {
    const boxes: ActiveBoxCollider[] = [];

    for (const obs of this.config.obstacles) {
      boxes.push(this.staticToBox(obs));
    }

    for (const gate of this.gates.values()) {
      // Once gate is >70% open, robot can safely pass through
      if (gate.openProgress > 0.7) continue;
      const g = gate.def;
      boxes.push({
        id: g.id,
        label: 'a locked security gate',
        minX: g.x - g.width / 2,
        maxX: g.x + g.width / 2,
        minZ: g.z - g.depth / 2,
        maxZ: g.z + g.depth / 2,
      });
    }

    for (const mob of this.movingObstacles) {
      boxes.push({
        id: mob.def.id,
        label: 'a patrolling cyber drone',
        minX: mob.x - mob.def.width / 2,
        maxX: mob.x + mob.def.width / 2,
        minZ: mob.z - mob.def.depth / 2,
        maxZ: mob.z + mob.def.depth / 2,
      });
    }

    return boxes;
  }

  private staticToBox(obs: StaticObstacleDef): ActiveBoxCollider {
    const labels: Record<string, string> = {
      rock: 'a Mars boulder',
      mesa: 'a canyon cliff',
      crate: 'a shipping crate',
      wall: 'a wall',
      pylon: 'a cyber pylon',
      conveyor: 'a conveyor belt',
      sensor_target: 'the Sensor Test Wall',
    };
    return {
      id: obs.id,
      label: labels[obs.kind ?? 'wall'] ?? 'an obstacle',
      minX: obs.x - obs.width / 2,
      maxX: obs.x + obs.width / 2,
      minZ: obs.z - obs.depth / 2,
      maxZ: obs.z + obs.depth / 2,
    };
  }

  private resolveBoundaryCollision(): string | null {
    const limit = this.config.arenaHalfSize - this.robotRadius;
    let hit = false;

    if (this.pose.x < -limit) {
      this.pose.x = -limit;
      hit = true;
    } else if (this.pose.x > limit) {
      this.pose.x = limit;
      hit = true;
    }

    if (this.pose.z < -limit) {
      this.pose.z = -limit;
      hit = true;
    } else if (this.pose.z > limit) {
      this.pose.z = limit;
      hit = true;
    }

    return hit ? 'the arena wall' : null;
  }

  private resolveBoxCollisions(colliders: ActiveBoxCollider[]): string | null {
    let hitLabel: string | null = null;

    for (const box of colliders) {
      const closestX = Math.max(box.minX, Math.min(this.pose.x, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(this.pose.z, box.maxZ));

      const dx = this.pose.x - closestX;
      const dz = this.pose.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < this.robotRadius * this.robotRadius) {
        hitLabel = box.label;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = this.robotRadius - dist + 0.01;
          this.pose.x += (dx / dist) * push;
          this.pose.z += (dz / dist) * push;
        } else {
          // Center inside box fallback: push out along shallowest axis
          const penLeft = Math.abs(this.pose.x - box.minX);
          const penRight = Math.abs(box.maxX - this.pose.x);
          const penTop = Math.abs(this.pose.z - box.minZ);
          const penBottom = Math.abs(box.maxZ - this.pose.z);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) this.pose.x = box.minX - this.robotRadius;
          else if (minPen === penRight) this.pose.x = box.maxX + this.robotRadius;
          else if (minPen === penTop) this.pose.z = box.minZ - this.robotRadius;
          else this.pose.z = box.maxZ + this.robotRadius;
        }
      }
    }

    return hitLabel;
  }

  /**
   * Virtual front ultrasonic raycast sensor.
   * Casts a realistic 3-ray ultrasonic fan (center 0°, left +10°, right -10°)
   * from the front sensor mount and returns the shortest distance in meters
   * (up to 5.0m = 500cm) to any wall, static obstacle, closed gate, or moving drone.
   */
  computeFrontSensorDistance(precomputedColliders?: ActiveBoxCollider[]): number {
    const maxRange = 5.0; // 500 cm
    const colliders = precomputedColliders ?? this.getActiveColliders();
    const half = this.config.arenaHalfSize;

    const fwdX = -Math.sin(this.pose.heading);
    const fwdZ = -Math.cos(this.pose.heading);
    const originX = this.pose.x + fwdX * this.sensorOffsetForward;
    const originZ = this.pose.z + fwdZ * this.sensorOffsetForward;

    // 3-ray fan matching the visible ultrasonic cone
    const rayAngles = [0, 0.175, -0.175]; // 0°, +10°, -10°
    let minDist = maxRange;

    for (const offsetAngle of rayAngles) {
      const a = this.pose.heading + offsetAngle;
      const dirX = -Math.sin(a);
      const dirZ = -Math.cos(a);

      // 1. Arena boundary walls at x = ±halfSize, z = ±halfSize
      if (Math.abs(dirX) > 1e-6) {
        const tx1 = (-half - originX) / dirX;
        const tx2 = (half - originX) / dirX;
        if (tx1 >= 0 && tx1 < minDist) minDist = tx1;
        if (tx2 >= 0 && tx2 < minDist) minDist = tx2;
      }
      if (Math.abs(dirZ) > 1e-6) {
        const tz1 = (-half - originZ) / dirZ;
        const tz2 = (half - originZ) / dirZ;
        if (tz1 >= 0 && tz1 < minDist) minDist = tz1;
        if (tz2 >= 0 && tz2 < minDist) minDist = tz2;
      }

      // 2. All active AABB obstacles (static, closed gates, moving drones)
      for (const box of colliders) {
        const hitT = this.rayIntersectAABB(originX, originZ, dirX, dirZ, box);
        if (hitT !== null && hitT >= 0 && hitT < minDist) {
          minDist = hitT;
        }
      }
    }

    return Math.max(0, minDist);
  }

  private rayIntersectAABB(
    ox: number,
    oz: number,
    dx: number,
    dz: number,
    box: ActiveBoxCollider,
  ): number | null {
    let tmin = -Infinity;
    let tmax = Infinity;

    if (Math.abs(dx) > 1e-8) {
      const tx1 = (box.minX - ox) / dx;
      const tx2 = (box.maxX - ox) / dx;
      tmin = Math.max(tmin, Math.min(tx1, tx2));
      tmax = Math.min(tmax, Math.max(tx1, tx2));
    } else if (ox < box.minX || ox > box.maxX) {
      return null;
    }

    if (Math.abs(dz) > 1e-8) {
      const tz1 = (box.minZ - oz) / dz;
      const tz2 = (box.maxZ - oz) / dz;
      tmin = Math.max(tmin, Math.min(tz1, tz2));
      tmax = Math.min(tmax, Math.max(tz1, tz2));
    } else if (oz < box.minZ || oz > box.maxZ) {
      return null;
    }

    if (tmax < 0 || tmin > tmax) return null;
    return tmin >= 0 ? tmin : 0;
  }

  getCollectibles(): CollectibleDef[] {
    return this.config.collectibles;
  }
}
