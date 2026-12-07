import type { PhysicsEngine, StepPhysicsResult } from './PhysicsEngine';

export type NumberExpr =
  | { kind: 'literal'; value: number }
  | { kind: 'sensor_distance' };

export type BooleanExpr =
  | { kind: 'obstacle_closer'; thresholdCm: NumberExpr }
  | {
      kind: 'compare';
      op: 'LT' | 'LTE' | 'GT' | 'GTE' | 'EQ';
      left: NumberExpr;
      right: NumberExpr;
    }
  | { kind: 'literal'; value: boolean };

export type StatementNode =
  | {
      type: 'drive';
      blockId: string;
      direction: 'forward' | 'backward';
      distanceCm: NumberExpr;
    }
  | {
      type: 'turn';
      blockId: string;
      direction: 'left' | 'right';
      angleDeg: NumberExpr;
    }
  | {
      type: 'wheel_speeds';
      blockId: string;
      leftPct: NumberExpr;
      rightPct: NumberExpr;
      durationSec: NumberExpr;
    }
  | {
      type: 'stop';
      blockId: string;
    }
  | {
      type: 'wait';
      blockId: string;
      durationSec: NumberExpr;
    }
  | {
      type: 'set_led';
      blockId: string;
      color: string;
    }
  | {
      type: 'play_horn';
      blockId: string;
    }
  | {
      type: 'repeat';
      blockId: string;
      times: NumberExpr;
      body: StatementNode[];
    }
  | {
      type: 'if_else';
      blockId: string;
      condition: BooleanExpr;
      thenBody: StatementNode[];
      elseBody: StatementNode[];
    };

interface ExecutionFrame {
  statements: StatementNode[];
  index: number;
  repeatRemaining?: number;
  repeatBody?: StatementNode[];
}

interface ActiveAction {
  blockId: string;
  kind: 'drive' | 'turn' | 'wheel_speeds' | 'wait' | 'instant';
  targetValue: number; // meters for drive, radians for turn, seconds for wheel_speeds/wait
  progressValue: number;
  leftVel: number;
  rightVel: number;
}

export interface RunnerHooks {
  onActiveBlockChange: (blockId: string | null) => void;
  onLedColor: (color: string) => void;
  onPlayHorn: () => void;
}

const DRIVE_CRUISE_SPEED = 1.25; // m/s (125 cm/s)
const TURN_WHEEL_SPEED = 0.72; // m/s -> ~187 deg/s

/**
 * Deterministic step-by-step interpreter for compiled Blockly AST programs.
 * Supports nested repeats, live ultrasonic sensor conditionals, active block highlighting,
 * and Pause / Single-Step execution.
 */
export class ProgramRunner {
  private stack: ExecutionFrame[] = [];
  private activeAction: ActiveAction | null = null;
  private stepPauseAfterCurrent = false;
  private isLoaded = false;
  private finished = false;
  private currentHighlightedBlockId: string | null = null;

  private readonly physics: PhysicsEngine;
  private readonly hooks: RunnerHooks;

  constructor(physics: PhysicsEngine, hooks: RunnerHooks) {
    this.physics = physics;
    this.hooks = hooks;
  }

  loadProgram(statements: StatementNode[]): void {
    this.stack = [{ statements, index: 0 }];
    this.activeAction = null;
    this.stepPauseAfterCurrent = false;
    this.isLoaded = true;
    this.finished = statements.length === 0;
    this.setHighlight(null);
  }

  reset(): void {
    this.stack = [];
    this.activeAction = null;
    this.stepPauseAfterCurrent = false;
    this.isLoaded = false;
    this.finished = false;
    this.setHighlight(null);
  }

  hasProgramLoaded(): boolean {
    return this.isLoaded && !this.finished;
  }

  isFinished(): boolean {
    return this.finished;
  }

  requestSingleStep(): void {
    this.stepPauseAfterCurrent = true;
  }

  clearSingleStep(): void {
    this.stepPauseAfterCurrent = false;
  }

  /**
   * Prepare wheel velocities for the next fixed-timestep tick.
   * Returns `'continue' | 'step_paused' | 'finished'`.
   */
  prepareTick(): 'continue' | 'step_paused' | 'finished' {
    if (this.finished) {
      this.physics.stopWheels();
      return 'finished';
    }

    if (!this.activeAction) {
      const next = this.advanceToNextAction();
      if (!next) {
        this.finished = true;
        this.physics.stopWheels();
        this.setHighlight(null);
        return 'finished';
      }
      this.activeAction = next;
      this.setHighlight(next.blockId);
    }

    this.physics.setWheelVelocities(this.activeAction.leftVel, this.activeAction.rightVel);
    return 'continue';
  }

  /**
   * Advance progress of the currently executing action using the result of the physics tick.
   * Returns true if single-step mode just completed one block and wants to pause.
   */
  commitTick(dt: number, stepResult: StepPhysicsResult): { finished: boolean; stepPaused: boolean } {
    if (!this.activeAction) {
      return { finished: this.finished, stepPaused: false };
    }

    let actionDone = false;

    switch (this.activeAction.kind) {
      case 'instant':
        actionDone = true;
        break;
      case 'drive':
        this.activeAction.progressValue += stepResult.distanceDeltaMeters;
        if (this.activeAction.progressValue >= this.activeAction.targetValue - 0.002) {
          actionDone = true;
        }
        break;
      case 'turn':
        this.activeAction.progressValue += stepResult.headingDeltaRad;
        if (this.activeAction.progressValue >= this.activeAction.targetValue - 0.004) {
          actionDone = true;
        }
        break;
      case 'wheel_speeds':
      case 'wait':
        this.activeAction.progressValue += dt;
        if (this.activeAction.progressValue >= this.activeAction.targetValue - 0.002) {
          actionDone = true;
        }
        break;
    }

    if (actionDone) {
      this.activeAction = null;
      this.physics.stopWheels();

      if (this.stepPauseAfterCurrent) {
        this.stepPauseAfterCurrent = false;
        // Peek if there are no more statements
        if (!this.hasRemainingStatements()) {
          this.finished = true;
          this.setHighlight(null);
          return { finished: true, stepPaused: false };
        }
        return { finished: false, stepPaused: true };
      }
    }

    return { finished: false, stepPaused: false };
  }

  private hasRemainingStatements(): boolean {
    for (let i = this.stack.length - 1; i >= 0; i--) {
      const frame = this.stack[i];
      if (frame.index < frame.statements.length) return true;
      if (frame.repeatRemaining && frame.repeatRemaining > 0 && frame.repeatBody?.length) {
        return true;
      }
    }
    return false;
  }

  private advanceToNextAction(): ActiveAction | null {
    // Safety guard against runaway empty loops
    let safetyCounter = 0;

    while (this.stack.length > 0 && safetyCounter < 500) {
      safetyCounter++;
      const top = this.stack[this.stack.length - 1];

      if (top.index >= top.statements.length) {
        if (top.repeatRemaining && top.repeatRemaining > 0 && top.repeatBody) {
          top.repeatRemaining -= 1;
          top.statements = top.repeatBody;
          top.index = 0;
          continue;
        }
        this.stack.pop();
        continue;
      }

      const stmt = top.statements[top.index];
      top.index += 1;

      switch (stmt.type) {
        case 'repeat': {
          const times = Math.max(0, Math.min(100, Math.floor(this.evalNumber(stmt.times))));
          if (times > 0 && stmt.body.length > 0) {
            this.stack.push({
              statements: stmt.body,
              index: 0,
              repeatRemaining: times - 1,
              repeatBody: stmt.body,
            });
          }
          continue;
        }

        case 'if_else': {
          const branch = this.evalBoolean(stmt.condition) ? stmt.thenBody : stmt.elseBody;
          if (branch.length > 0) {
            this.stack.push({ statements: branch, index: 0 });
          }
          continue;
        }

        case 'set_led': {
          this.hooks.onLedColor(stmt.color);
          return {
            blockId: stmt.blockId,
            kind: 'wait',
            targetValue: 0.14,
            progressValue: 0,
            leftVel: 0,
            rightVel: 0,
          };
        }

        case 'play_horn': {
          this.hooks.onPlayHorn();
          return {
            blockId: stmt.blockId,
            kind: 'wait',
            targetValue: 0.28,
            progressValue: 0,
            leftVel: 0,
            rightVel: 0,
          };
        }

        case 'stop': {
          this.physics.stopWheels();
          return {
            blockId: stmt.blockId,
            kind: 'wait',
            targetValue: 0.15,
            progressValue: 0,
            leftVel: 0,
            rightVel: 0,
          };
        }

        case 'wait': {
          const secs = Math.max(0, Math.min(30, this.evalNumber(stmt.durationSec)));
          return {
            blockId: stmt.blockId,
            kind: 'wait',
            targetValue: secs,
            progressValue: 0,
            leftVel: 0,
            rightVel: 0,
          };
        }

        case 'drive': {
          const rawCm = this.evalNumber(stmt.distanceCm);
          const distMeters = Math.abs(rawCm) / 100;
          if (distMeters < 0.005) continue;

          const sign =
            (stmt.direction === 'forward' ? 1 : -1) * (rawCm < 0 ? -1 : 1);
          const speed = DRIVE_CRUISE_SPEED * sign;
          return {
            blockId: stmt.blockId,
            kind: 'drive',
            targetValue: distMeters,
            progressValue: 0,
            leftVel: speed,
            rightVel: speed,
          };
        }

        case 'turn': {
          const rawDeg = this.evalNumber(stmt.angleDeg);
          const angleRad = (Math.abs(rawDeg) * Math.PI) / 180;
          if (angleRad < 0.005) continue;

          // Left turn -> omega > 0 -> vR > vL -> left = -TURN, right = +TURN
          const isLeft = stmt.direction === 'left' ? rawDeg >= 0 : rawDeg < 0;
          return {
            blockId: stmt.blockId,
            kind: 'turn',
            targetValue: angleRad,
            progressValue: 0,
            leftVel: isLeft ? -TURN_WHEEL_SPEED : TURN_WHEEL_SPEED,
            rightVel: isLeft ? TURN_WHEEL_SPEED : -TURN_WHEEL_SPEED,
          };
        }

        case 'wheel_speeds': {
          const leftPct = Math.max(-100, Math.min(100, this.evalNumber(stmt.leftPct)));
          const rightPct = Math.max(-100, Math.min(100, this.evalNumber(stmt.rightPct)));
          const secs = Math.max(0, Math.min(30, this.evalNumber(stmt.durationSec)));
          return {
            blockId: stmt.blockId,
            kind: 'wheel_speeds',
            targetValue: secs,
            progressValue: 0,
            leftVel: (leftPct / 100) * this.physics.maxWheelSpeed,
            rightVel: (rightPct / 100) * this.physics.maxWheelSpeed,
          };
        }
      }
    }

    return null;
  }

  private evalNumber(expr: NumberExpr): number {
    if (expr.kind === 'sensor_distance') {
      return this.physics.getFrontDistanceCm();
    }
    return Number.isFinite(expr.value) ? expr.value : 0;
  }

  private evalBoolean(expr: BooleanExpr): boolean {
    if (expr.kind === 'literal') return expr.value;
    if (expr.kind === 'obstacle_closer') {
      const threshold = this.evalNumber(expr.thresholdCm);
      return this.physics.getFrontDistanceCm() < threshold;
    }
    const left = this.evalNumber(expr.left);
    const right = this.evalNumber(expr.right);
    switch (expr.op) {
      case 'LT':
        return left < right;
      case 'LTE':
        return left <= right;
      case 'GT':
        return left > right;
      case 'GTE':
        return left >= right;
      case 'EQ':
        return Math.abs(left - right) < 0.5;
    }
  }

  private setHighlight(blockId: string | null): void {
    if (this.currentHighlightedBlockId !== blockId) {
      this.currentHighlightedBlockId = blockId;
      this.hooks.onActiveBlockChange(blockId);
    }
  }
}
