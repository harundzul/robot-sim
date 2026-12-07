import type * as Blockly from 'blockly';
import type { BooleanExpr, NumberExpr, StatementNode } from '../sim/ProgramRunner';

/**
 * Compiles a Blockly workspace into an executable AST of StatementNodes
 * (no unsafe eval; preserves exact block IDs for active block highlighting).
 */
export function compileWorkspaceToProgram(workspace: Blockly.Workspace): {
  statements: StatementNode[];
  blockCount: number;
} {
  const topBlocks = workspace
    .getTopBlocks(true)
    .filter((b) => !b.isShadow() && b.isEnabled() && isStatementBlock(b));

  const statements: StatementNode[] = [];
  for (const top of topBlocks) {
    statements.push(...compileChain(top));
  }

  const blockCount = countUserBlocks(workspace);
  return { statements, blockCount };
}

/**
 * Counts meaningful non-shadow blocks in the workspace for star-efficiency scoring.
 */
export function countUserBlocks(workspace: Blockly.Workspace): number {
  return workspace
    .getAllBlocks(false)
    .filter((b) => !b.isShadow() && b.isEnabled()).length;
}

function isStatementBlock(block: Blockly.Block): boolean {
  return (
    block.previousConnection !== null ||
    block.nextConnection !== null
  );
}

function compileChain(firstBlock: Blockly.Block | null): StatementNode[] {
  const list: StatementNode[] = [];
  let current: Blockly.Block | null = firstBlock;

  while (current) {
    if (current.isEnabled() && !current.isShadow()) {
      const node = compileBlock(current);
      if (node) list.push(node);
    }
    current = current.getNextBlock();
  }

  return list;
}

function compileBlock(block: Blockly.Block): StatementNode | null {
  switch (block.type) {
    case 'robot_drive': {
      const dir = block.getFieldValue('DIR') === 'backward' ? 'backward' : 'forward';
      return {
        type: 'drive',
        blockId: block.id,
        direction: dir,
        distanceCm: compileNumberInput(block, 'DIST', 100),
      };
    }

    case 'robot_turn': {
      const dir = block.getFieldValue('DIR') === 'right' ? 'right' : 'left';
      return {
        type: 'turn',
        blockId: block.id,
        direction: dir,
        angleDeg: compileNumberInput(block, 'ANGLE', 90),
      };
    }

    case 'robot_wheel_speeds': {
      return {
        type: 'wheel_speeds',
        blockId: block.id,
        leftPct: compileNumberInput(block, 'LEFT', 50),
        rightPct: compileNumberInput(block, 'RIGHT', 50),
        durationSec: compileNumberInput(block, 'SECS', 1),
      };
    }

    case 'robot_stop': {
      return {
        type: 'stop',
        blockId: block.id,
      };
    }

    case 'control_wait': {
      return {
        type: 'wait',
        blockId: block.id,
        durationSec: compileNumberInput(block, 'SECS', 1),
      };
    }

    case 'fun_set_led': {
      const color = String(block.getFieldValue('COLOR') || '#38bdf8');
      return {
        type: 'set_led',
        blockId: block.id,
        color,
      };
    }

    case 'fun_horn': {
      return {
        type: 'play_horn',
        blockId: block.id,
      };
    }

    case 'control_repeat': {
      const doStart = block.getInputTargetBlock('DO');
      return {
        type: 'repeat',
        blockId: block.id,
        times: compileNumberInput(block, 'TIMES', 2),
        body: compileChain(doStart),
      };
    }

    case 'control_if_else': {
      const doStart = block.getInputTargetBlock('DO');
      const elseStart = block.getInputTargetBlock('ELSE');
      return {
        type: 'if_else',
        blockId: block.id,
        condition: compileBooleanInput(block, 'COND'),
        thenBody: compileChain(doStart),
        elseBody: compileChain(elseStart),
      };
    }

    case 'control_if': {
      const doStart = block.getInputTargetBlock('DO');
      return {
        type: 'if_else',
        blockId: block.id,
        condition: compileBooleanInput(block, 'COND'),
        thenBody: compileChain(doStart),
        elseBody: [],
      };
    }

    default:
      return null;
  }
}

function compileNumberInput(
  parent: Blockly.Block,
  inputName: string,
  fallback: number,
): NumberExpr {
  const target = parent.getInputTargetBlock(inputName);
  if (!target) {
    return { kind: 'literal', value: fallback };
  }

  if (target.type === 'sensor_distance') {
    return { kind: 'sensor_distance' };
  }

  if (target.type === 'math_number') {
    const num = Number(target.getFieldValue('NUM'));
    return { kind: 'literal', value: Number.isFinite(num) ? num : fallback };
  }

  return { kind: 'literal', value: fallback };
}

function compileBooleanInput(parent: Blockly.Block, inputName: string): BooleanExpr {
  const target = parent.getInputTargetBlock(inputName);
  if (!target) {
    return { kind: 'literal', value: false };
  }

  if (target.type === 'sensor_obstacle_closer') {
    return {
      kind: 'obstacle_closer',
      thresholdCm: compileNumberInput(target, 'DIST', 100),
    };
  }

  if (target.type === 'sensor_compare') {
    const rawOp = String(target.getFieldValue('OP') || 'LT');
    const op = (['LT', 'LTE', 'GT', 'GTE', 'EQ'].includes(rawOp)
      ? rawOp
      : 'LT') as 'LT' | 'LTE' | 'GT' | 'GTE' | 'EQ';
    return {
      kind: 'compare',
      op,
      left: compileNumberInput(target, 'A', 0),
      right: compileNumberInput(target, 'B', 100),
    };
  }

  return { kind: 'literal', value: false };
}
