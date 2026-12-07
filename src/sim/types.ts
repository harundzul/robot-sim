import type { SceneId, WorkspaceJson } from '../services/progress/ProgressService';

export type { SceneId };

export type CameraMode = 'follow' | 'orbit' | 'top';

export type SimRunState = 'idle' | 'running' | 'paused' | 'completed' | 'crashed';

export type RobotExpression = 'normal' | 'happy' | 'excited' | 'oops' | 'scanning';

export interface Vec2 {
  x: number;
  z: number;
}

export interface RobotPose {
  x: number; // world meters (1m = 100cm)
  z: number; // world meters
  heading: number; // radians; 0 = North (-Z), +PI/2 = West (-X / left), -PI/2 = East (+X / right)
}

export interface RobotTelemetry {
  xCm: number;
  yCm: number; // -z * 100 so North is +Y
  headingDeg: number; // 0..359 compass degrees (0=North, 90=East, 180=South, 270=West)
  frontDistanceCm: number;
  leftWheelSpeedPct: number;
  rightWheelSpeedPct: number;
  speedBoostActive: boolean;
  starsCollected: number;
  totalStars: number;
}

export interface StaticObstacleDef {
  id: string;
  x: number;
  z: number;
  width: number; // X span (meters)
  depth: number; // Z span (meters)
  height: number; // Y height (meters)
  kind?: 'rock' | 'crate' | 'wall' | 'pylon' | 'conveyor' | 'mesa' | 'sensor_target';
  color?: number;
}

export interface MovingObstacleDef {
  id: string;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  width: number;
  depth: number;
  height: number;
  speed: number; // cycles per second (angular speed factor)
  phaseOffset?: number;
  color?: number;
}

export interface PressurePlateDef {
  id: string;
  x: number;
  z: number;
  radius: number;
  color: number;
  gateId: string;
  label: string;
}

export interface GateDef {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  color: number;
  openSlideAxis: 'x' | 'z' | 'y';
  openSlideDistance: number;
}

export interface BoostPadDef {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  multiplier: number;
  durationSec: number;
  directionAngle?: number; // visual arrow orientation
}

export interface CollectibleDef {
  id: string;
  x: number;
  z: number;
  kind: 'crystal' | 'star' | 'neon_star';
  color: number;
}

export interface GoalZoneDef {
  x: number;
  z: number;
  radius: number;
  kind: 'landing_pad' | 'shipping_bay' | 'cyber_portal';
  label: string;
}

export interface MissionDefinition {
  missionId: string;
  title: string;
  objective: string;
  hint: string;
  parBlockCount: number;
}

export interface WorldSceneConfig {
  id: SceneId;
  name: string;
  subtitle: string;
  difficulty: 'Sandbox' | 'Explorer' | 'Builder' | 'Pro Coder';
  badgeColor: string;
  cardGradient: string;
  isSandbox?: boolean;
  arenaHalfSize: number; // meters from center to wall
  startPose: RobotPose;
  mission: MissionDefinition;
  obstacles: StaticObstacleDef[];
  movingObstacles: MovingObstacleDef[];
  pressurePlates: PressurePlateDef[];
  gates: GateDef[];
  boostPads: BoostPadDef[];
  collectibles: CollectibleDef[];
  goal: GoalZoneDef | null;
  starterWorkspace: WorkspaceJson;
  /** Decorative camera intro start position and lookAt */
  introCameraFrom: [number, number, number];
  introCameraTo: [number, number, number];
}

export interface MissionCompleteStats {
  sceneId: SceneId;
  missionId: string;
  starsEarned: number; // 1..3
  collectiblesGot: number;
  collectiblesTotal: number;
  blockCount: number;
  parBlockCount: number;
  elapsedSec: number;
}

export interface SimCallbacks {
  onTelemetry?: (telemetry: RobotTelemetry) => void;
  onRunStateChange?: (state: SimRunState) => void;
  onActiveBlockChange?: (blockId: string | null) => void;
  onCollision?: (obstacleLabel: string) => void;
  onCollectiblePicked?: (collected: number, total: number) => void;
  onGateOpened?: (plateLabel: string) => void;
  onBoostTriggered?: () => void;
  onMissionComplete?: (stats: MissionCompleteStats) => void;
  onProgramFinished?: (reachedGoal: boolean) => void;
}
