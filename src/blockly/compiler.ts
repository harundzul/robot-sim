import type * as Blockly from 'blockly';
import type { BooleanExpr, NumberExpr, StatementNode } from '../sim/ProgramRunner';

/**
 * Compiles a Blockly workspace into an executable AST of StatementNodes
 * (no unsafe eval; preserves exact block IDs for active block highlighting).
 *
 * Scratch-style Green Flag behavior:
 * - If one or more `event_when_run` hat blocks exist, runs the stacks attached to them.
 * - Otherwise (for legacy saved programs or quick testing), runs top-level statement stacks.
 */
export function compileWorkspaceToProgram(workspace: Blockly.Workspace): {
  statements: StatementNode[];
  blockCount: number;
  hasEventHat: boolean;
} {
  const topBlocks = workspace
    .getTopBlocks(true)
    .filter((b) => !b.isShadow() && b.isEnabled());

  const eventHats = topBlocks.filter((b) => b.type === 'event_when_run');
  const statements: StatementNode[] = [];

  if (eventHats.length > 0) {
    for (const hat of eventHats) {
      statements.push(...compileChain(hat.getNextBlock()));
    }
  } else {
    for (const top of topBlocks) {
      if (isStatementBlock(top)) {
        statements.push(...compileChain(top));
      }
    }
  }

  const blockCount = countUserBlocks(workspace);
  return { statements, blockCount, hasEventHat: eventHats.length > 0 };
}

/**
 * Counts meaningful non-shadow blocks in the workspace (excluding the Green Flag hat itself
 * so kids aren't penalized on block efficiency for using the Scratch hat!).
 */
export function countUserBlocks(workspace: Blockly.Workspace): number {
  return workspace
    .getAllBlocks(false)
    .filter((b) => !b.isShadow() && b.isEnabled() && b.type !== 'event_when_run').length;
}

function isStatementBlock(block: Blockly.Block): boolean {
  return block.previousConnection !== null || block.nextConnection !== null;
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

    case 'control_wait_until': {
      return {
        type: 'wait_until',
        blockId: block.id,
        condition: compileBooleanInput(block, 'COND'),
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

    case 'control_forever': {
      const doStart = block.getInputTargetBlock('DO');
      return {
        type: 'forever',
        blockId: block.id,
        body: compileChain(doStart),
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

    case 'control_while': {
      const doStart = block.getInputTargetBlock('DO');
      return {
        type: 'while',
        blockId: block.id,
        mode: 'while',
        condition: compileBooleanInput(block, 'COND'),
        body: compileChain(doStart),
      };
    }

    case 'control_repeat_until': {
      const doStart = block.getInputTargetBlock('DO');
      return {
        type: 'while',
        blockId: block.id,
        mode: 'until',
        condition: compileBooleanInput(block, 'COND'),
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

  switch (target.type) {
    case 'sensor_distance':
      return { kind: 'sensor_distance' };

    case 'sensor_stars_collected':
      return { kind: 'sensor_stars' };

    case 'op_math': {
      const rawOp = String(target.getFieldValue('OP') || 'ADD');
      const op = (['ADD', 'SUB', 'MUL', 'DIV'].includes(rawOp)
        ? rawOp
        : 'ADD') as 'ADD' | 'SUB' | 'MUL' | 'DIV';
      return {
        kind: 'math',
        op,
        left: compileNumberInput(target, 'A', 0),
        right: compileNumberInput(target, 'B', 0),
      };
    }

    case 'op_random':
      return {
        kind: 'random',
        min: compileNumberInput(target, 'MIN', 1),
        max: compileNumberInput(target, 'MAX', 10),
      };

    case 'math_number': {
      const num = Number(target.getFieldValue('NUM'));
      return { kind: 'literal', value: Number.isFinite(num) ? num : fallback };
    }

    default:
      return { kind: 'literal', value: fallback };
  }
}

function compileBooleanInput(parent: Blockly.Block, inputName: string): BooleanExpr {
  const target = parent.getInputTargetBlock(inputName);
  if (!target) {
    return { kind: 'literal', value: false };
  }

  switch (target.type) {
    case 'sensor_obstacle_closer':
      return {
        kind: 'obstacle_closer',
        thresholdCm: compileNumberInput(target, 'DIST', 100),
      };

    case 'sensor_path_clear':
      return {
        kind: 'path_clear',
        thresholdCm: compileNumberInput(target, 'DIST', 100),
      };

    case 'op_compare':
    case 'sensor_compare': {
      const rawOp = String(target.getFieldValue('OP') || 'LT');
      const op = (['LT', 'LTE', 'GT', 'GTE', 'EQ', 'NEQ'].includes(rawOp)
        ? rawOp
        : 'LT') as 'LT' | 'LTE' | 'GT' | 'GTE' | 'EQ' | 'NEQ';
      return {
        kind: 'compare',
        op,
        left: compileNumberInput(target, 'A', 0),
        right: compileNumberInput(target, 'B', 100),
      };
    }

    case 'op_logic_and_or': {
      const op = target.getFieldValue('OP') === 'OR' ? 'OR' : 'AND';
      return {
        kind: 'logic',
        op,
        left: compileBooleanInput(target, 'A'),
        right: compileBooleanInput(target, 'B'),
      };
    }

    case 'op_logic_not':
      return {
        kind: 'not',
        operand: compileBooleanInput(target, 'A'),
      };

    default:
      return { kind: 'literal', value: false };
  }
}
