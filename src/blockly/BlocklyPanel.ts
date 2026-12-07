import * as Blockly from 'blockly';
import type { WorkspaceJson } from '../services/progress/ProgressService';
import type { StatementNode } from '../sim/ProgramRunner';
import { createKidFriendlyTheme, registerRobotBlocks, ROBOT_TOOLBOX } from './blocks';
import { compileWorkspaceToProgram, countUserBlocks } from './compiler';

export interface BlocklyPanelCallbacks {
  onWorkspaceEdited?: (workspaceJson: WorkspaceJson, blockCount: number) => void;
  onBlockCountChange?: (blockCount: number) => void;
}

/**
 * Manages the Google Blockly workspace with kid-friendly Zelos rendering,
 * JSON serialization (`Blockly.serialization.workspaces.save/load`),
 * active block highlighting, and 2-second debounced auto-save events.
 */
export class BlocklyPanel {
  private readonly container: HTMLElement;
  private readonly workspace: Blockly.WorkspaceSvg;
  private readonly callbacks: BlocklyPanelCallbacks;
  private readonly resizeObserver: ResizeObserver;

  private isProgrammaticallyLoading = false;
  private debounceTimer: number | null = null;

  constructor(container: HTMLElement, callbacks: BlocklyPanelCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    registerRobotBlocks();

    this.workspace = Blockly.inject(this.container, {
      toolbox: ROBOT_TOOLBOX,
      renderer: 'zelos',
      theme: createKidFriendlyTheme(),
      grid: {
        spacing: 24,
        length: 3,
        colour: '#E2E8F0',
        snap: true,
      },
      zoom: {
        controls: true,
        wheel: true,
        startScale: 0.92,
        maxScale: 1.6,
        minScale: 0.5,
        scaleSpeed: 1.15,
      },
      trashcan: true,
      sounds: false,
      move: {
        scrollbars: true,
        drag: true,
        wheel: true,
      },
    });

    this.workspace.addChangeListener((event) => {
      if (this.isProgrammaticallyLoading) return;
      if (event.isUiEvent) return;

      const count = this.getBlockCount();
      this.callbacks.onBlockCountChange?.(count);

      // Debounce auto-save by 2 seconds after edits
      if (this.debounceTimer !== null) {
        window.clearTimeout(this.debounceTimer);
      }
      this.debounceTimer = window.setTimeout(() => {
        this.debounceTimer = null;
        this.callbacks.onWorkspaceEdited?.(this.saveState(), this.getBlockCount());
      }, 2000);
    });

    this.resizeObserver = new ResizeObserver(() => {
      this.resize();
    });
    this.resizeObserver.observe(this.container);
  }

  saveState(): WorkspaceJson {
    return Blockly.serialization.workspaces.save(this.workspace) as WorkspaceJson;
  }

  loadState(state: WorkspaceJson): void {
    this.cancelPendingDebounce();
    this.isProgrammaticallyLoading = true;
    try {
      this.workspace.clear();
      if (state && Object.keys(state).length > 0) {
        Blockly.serialization.workspaces.load(state, this.workspace);
      }
      this.workspace.scrollCenter();
    } catch (err) {
      console.warn('Could not restore Blockly workspace JSON:', err);
      this.workspace.clear();
    } finally {
      this.isProgrammaticallyLoading = false;
      this.callbacks.onBlockCountChange?.(this.getBlockCount());
    }
  }

  clearWorkspace(): void {
    this.workspace.clear();
    this.callbacks.onBlockCountChange?.(0);
  }

  compile(): { statements: StatementNode[]; blockCount: number } {
    return compileWorkspaceToProgram(this.workspace);
  }

  getBlockCount(): number {
    return countUserBlocks(this.workspace);
  }

  highlightBlock(blockId: string | null): void {
    this.workspace.highlightBlock(blockId);
  }

  resize(): void {
    Blockly.svgResize(this.workspace);
  }

  cancelPendingDebounce(): void {
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
  }

  dispose(): void {
    this.cancelPendingDebounce();
    this.resizeObserver.disconnect();
    this.workspace.dispose();
  }
}
