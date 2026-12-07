import { BlocklyPanel } from '../blockly/BlocklyPanel';
import { getSceneConfig } from '../scenes';
import { SoundEffects } from '../services/audio/SoundEffects';
import {
  type AuthService,
  type AuthSession,
  createAuthService,
  isDevBypassAuthEnabled,
} from '../services/auth';
import {
  createProgressService,
  type ProgressService,
  type SceneId,
  type StudentProgressRecord,
  type WorkspaceJson,
} from '../services/progress';
import { SimulatorEngine } from '../sim/SimulatorEngine';
import type { MissionCompleteStats } from '../sim/types';
import { HudOverlay } from './HudOverlay';
import { LoginGate } from './LoginGate';
import { MissionCompleteModal } from './MissionCompleteModal';
import { ProgramsToolbar } from './ProgramsToolbar';
import { SceneSelectorModal } from './SceneSelectorModal';

/**
 * Root application controller orchestrating Authentication, Cloud Progress & Blockly Storage,
 * Split-Screen Resizable Layout, Blockly Workspace, Three.js Simulator Engine, and Gamification HUD.
 */
export class App {
  private readonly root: HTMLElement;
  private readonly authService: AuthService;
  private readonly progressService: ProgressService;
  private readonly sound: SoundEffects;

  private session: AuthSession | null = null;
  private currentSceneId: SceneId = 'mars_canyon';
  private progressRecords: StudentProgressRecord[] = [];
  private sensorVisible = true;
  private codePanelCollapsed = false;
  private leftPaneWidthPct = 42;

  // Active workspace instances (mounted only when authenticated)
  private blocklyPanel: BlocklyPanel | null = null;
  private simEngine: SimulatorEngine | null = null;
  private programsToolbar: ProgramsToolbar | null = null;
  private hudOverlay: HudOverlay | null = null;
  private sceneSelectorModal: SceneSelectorModal | null = null;
  private missionCompleteModal: MissionCompleteModal | null = null;
  private leftPaneEl: HTMLElement | null = null;
  private dividerEl: HTMLElement | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.authService = createAuthService();
    this.progressService = createProgressService();
    this.sound = new SoundEffects();
  }

  async init(): Promise<void> {
    this.root.innerHTML = `<div class="boot-loader">🤖 Warming up robot engines...</div>`;

    // Listen to future auth changes (login / logout / token expiry)
    this.authService.onAuthStateChange((nextSession) => {
      const prevId = this.session?.user.id ?? null;
      const nextId = nextSession?.user.id ?? null;
      if (prevId !== nextId) {
        this.session = nextSession;
        void this.renderRoute();
      }
    });

    this.session = await this.authService.getSession();
    await this.renderRoute();
  }

  private async renderRoute(): Promise<void> {
    this.teardownSimulatorShell();
    this.root.innerHTML = '';

    if (!this.session) {
      const loginGate = new LoginGate({
        isDevBypass: isDevBypassAuthEnabled(),
        onSubmit: async (identifier, password) => {
          const result = await this.authService.login(identifier, password);
          if (result.error || !result.session) {
            return result.error ?? 'Could not sign in.';
          }
          this.session = result.session;
          await this.renderRoute();
          return null;
        },
      });
      this.root.appendChild(loginGate.element);
      loginGate.focus();
      return;
    }

    await this.mountSimulatorShell(this.session);
  }

  private async mountSimulatorShell(session: AuthSession): Promise<void> {
    const shell = document.createElement('div');
    shell.className = 'sim-shell';

    // Left Pane: Programs Toolbar + Blockly Workspace
    const leftPane = document.createElement('section');
    leftPane.className = 'left-code-pane';
    leftPane.style.width = `${this.leftPaneWidthPct}%`;
    this.leftPaneEl = leftPane;

    const blocklyHost = document.createElement('div');
    blocklyHost.className = 'blockly-host';

    // Resizable Split Divider
    const divider = document.createElement('div');
    divider.className = 'split-divider';
    divider.title = 'Drag to resize coding panel';
    this.dividerEl = divider;

    // Right Pane: 3D Viewport + Overlaid Gamification HUD
    const rightPane = document.createElement('section');
    rightPane.className = 'right-viewport-pane';

    const canvasHost = document.createElement('div');
    canvasHost.className = 'three-canvas-host';

    // ---- Programs Toolbar ----
    this.programsToolbar = new ProgramsToolbar({
      onSaveAs: async (programName) => {
        if (!this.session || !this.blocklyPanel) return;
        this.setSyncBadge('saving');
        try {
          const json = this.blocklyPanel.saveState();
          await this.progressService.saveNamedProgram(
            this.session.user.id,
            this.currentSceneId,
            programName,
            json,
          );
          this.setSyncBadge(this.progressService.isCloudBacked ? 'saved' : 'offline');
          this.hudOverlay?.showToast(`💾 Saved "${programName}"!`, 'success');
        } catch (err) {
          this.setSyncBadge('offline');
          throw err;
        }
      },
      onOpenMyPrograms: async () => {
        if (!this.session) return [];
        return this.progressService.listPrograms(this.session.user.id, this.currentSceneId);
      },
      onLoadProgram: (program) => {
        if (!this.blocklyPanel) return;
        this.sound.playClick();
        this.simEngine?.resetRobot();
        this.blocklyPanel.loadState(program.workspace_json);
        this.hudOverlay?.showToast(`📂 Loaded "${program.program_name}"`, 'info');
      },
      onDeleteProgram: async (programId) => {
        if (!this.session) return;
        await this.progressService.deleteProgram(
          this.session.user.id,
          this.currentSceneId,
          programId,
        );
        this.hudOverlay?.showToast('🗑️ Program deleted', 'info');
      },
      onLoadStarter: () => {
        if (!this.blocklyPanel) return;
        this.sound.playClick();
        const cfg = getSceneConfig(this.currentSceneId);
        this.simEngine?.resetRobot();
        this.blocklyPanel.loadState(cfg.starterWorkspace);
        void this.performAutosave(this.blocklyPanel.saveState());
        this.hudOverlay?.showToast('✨ Starter blocks loaded!', 'info');
      },
      onClearWorkspace: () => {
        if (!this.blocklyPanel) return;
        this.sound.playClick();
        this.simEngine?.resetRobot();
        this.blocklyPanel.clearWorkspace();
        void this.performAutosave(this.blocklyPanel.saveState());
      },
    });

    leftPane.appendChild(this.programsToolbar.element);
    leftPane.appendChild(blocklyHost);

    // ---- HUD Overlay ----
    this.hudOverlay = new HudOverlay(
      {
        onRunOrPause: () => this.handleRunOrPause(),
        onStep: () => this.handleStep(),
        onReset: () => {
          this.sound.playClick();
          this.simEngine?.resetRobot();
        },
        onSpeedChange: (speed) => {
          this.simEngine?.setSpeedMultiplier(speed);
        },
        onCameraChange: (mode) => {
          this.sound.playClick();
          this.simEngine?.setCameraMode(mode);
        },
        onToggleSensor: () => {
          this.sound.playClick();
          this.sensorVisible = !this.sensorVisible;
          this.simEngine?.setSensorVisible(this.sensorVisible);
          return this.sensorVisible;
        },
        onToggleMute: () => this.sound.toggleMute(),
        onOpenWorldSelector: () => {
          this.sound.playClick();
          this.sceneSelectorModal?.show();
        },
        onToggleCodePanel: () => this.toggleCodePanel(),
        onLogout: async () => {
          this.sound.playClick();
          await this.authService.logout();
          this.session = null;
          await this.renderRoute();
        },
      },
      this.sound.isMuted(),
    );

    this.hudOverlay.setStudentInfo(session.user.displayName, Boolean(session.user.isDevBypass));

    rightPane.appendChild(canvasHost);
    rightPane.appendChild(this.hudOverlay.element);

    // ---- Modals ----
    this.sceneSelectorModal = new SceneSelectorModal({
      onSelectScene: (sceneId) => {
        void this.switchScene(sceneId);
      },
    });

    this.missionCompleteModal = new MissionCompleteModal({
      onReplay: () => {
        this.simEngine?.resetRobot();
      },
      onSwitchWorld: () => {
        this.sceneSelectorModal?.show();
      },
    });

    shell.appendChild(leftPane);
    shell.appendChild(divider);
    shell.appendChild(rightPane);
    this.root.appendChild(shell);
    this.root.appendChild(this.sceneSelectorModal.element);
    this.root.appendChild(this.missionCompleteModal.element);
    this.root.appendChild(this.programsToolbar.modalsRoot);

    this.setupSplitResizer(divider, shell, leftPane);

    // ---- Mount Blockly Panel ----
    this.blocklyPanel = new BlocklyPanel(blocklyHost, {
      onWorkspaceEdited: (workspaceJson) => {
        void this.performAutosave(workspaceJson);
      },
      onBlockCountChange: (count) => {
        this.programsToolbar?.setBlockCount(count);
      },
    });

    // ---- Mount 3D Simulator Engine ----
    const initialScene = getSceneConfig(this.currentSceneId);
    this.simEngine = new SimulatorEngine(canvasHost, initialScene, this.sound, {
      onTelemetry: (telemetry) => {
        this.hudOverlay?.updateTelemetry(telemetry);
      },
      onRunStateChange: (state) => {
        this.hudOverlay?.setRunState(state);
      },
      onActiveBlockChange: (blockId) => {
        this.blocklyPanel?.highlightBlock(blockId);
      },
      onCollision: (obstacleLabel) => {
        this.hudOverlay?.showToast(
          `💥 Oops! Bumped into ${obstacleLabel}. Adjust your blocks & try again!`,
          'warning',
          3600,
        );
      },
      onCollectiblePicked: (collected, total) => {
        this.hudOverlay?.showToast(`⭐ Awesome! Collected ${collected} of ${total}!`, 'success', 1800);
      },
      onGateOpened: (plateLabel) => {
        this.hudOverlay?.showToast(`🔓 ${plateLabel} unlocked!`, 'success', 2400);
      },
      onBoostTriggered: () => {
        this.hudOverlay?.showToast('⚡ TURBO SPEED BOOST!', 'info', 1600);
      },
      onMissionComplete: (stats) => {
        void this.handleMissionComplete(stats);
      },
      onProgramFinished: (reachedGoal) => {
        if (!reachedGoal) {
          this.hudOverlay?.showToast(
            '🏁 Program finished! Add a few more blocks to reach the goal pad!',
            'info',
            3200,
          );
        }
      },
    });

    // Initial sync badge
    this.setSyncBadge(this.progressService.isCloudBacked ? 'saved' : 'offline');

    // Fetch student's progress rows & restore autosave for initial scene
    await this.refreshStudentProgress();
    await this.loadSceneWorkspace(this.currentSceneId);
  }

  private async refreshStudentProgress(): Promise<void> {
    if (!this.session) return;
    try {
      this.progressRecords = await this.progressService.fetchAllProgress(this.session.user.id);
    } catch (err) {
      console.warn('Could not fetch student progress:', err);
      this.setSyncBadge('offline');
    }

    this.sceneSelectorModal?.updateProgress(this.progressRecords);
    this.sceneSelectorModal?.setCurrentScene(this.currentSceneId);

    const cfg = getSceneConfig(this.currentSceneId);
    const stars = this.getEarnedStarsForScene(this.currentSceneId);
    this.hudOverlay?.setSceneInfo(cfg, stars);
  }

  private getEarnedStarsForScene(sceneId: SceneId): number {
    return this.progressRecords
      .filter((r) => r.scene_id === sceneId)
      .reduce((max, r) => Math.max(max, r.stars), 0);
  }

  private async switchScene(sceneId: SceneId): Promise<void> {
    if (this.currentSceneId === sceneId) return;

    // Persist current workspace before leaving
    if (this.blocklyPanel) {
      this.blocklyPanel.cancelPendingDebounce();
      await this.performAutosave(this.blocklyPanel.saveState());
    }

    this.currentSceneId = sceneId;
    const cfg = getSceneConfig(sceneId);
    this.simEngine?.loadScene(cfg);
    this.sceneSelectorModal?.setCurrentScene(sceneId);
    this.hudOverlay?.setSceneInfo(cfg, this.getEarnedStarsForScene(sceneId));
    await this.loadSceneWorkspace(sceneId);
    this.hudOverlay?.showToast(`🚀 Welcome to ${cfg.name}!`, 'info', 2200);
  }

  private async loadSceneWorkspace(sceneId: SceneId): Promise<void> {
    if (!this.session || !this.blocklyPanel) return;
    const cfg = getSceneConfig(sceneId);

    try {
      const autosave = await this.progressService.loadAutosave(this.session.user.id, sceneId);
      if (autosave && autosave.workspace_json && Object.keys(autosave.workspace_json).length > 0) {
        this.blocklyPanel.loadState(autosave.workspace_json);
        return;
      }
    } catch (err) {
      console.warn('Could not load autosave:', err);
      this.setSyncBadge('offline');
    }

    this.blocklyPanel.loadState(cfg.starterWorkspace);
  }

  private async performAutosave(workspaceJson: WorkspaceJson): Promise<void> {
    if (!this.session) return;
    this.setSyncBadge('saving');
    try {
      await this.progressService.saveAutosave(
        this.session.user.id,
        this.currentSceneId,
        workspaceJson,
      );
      this.setSyncBadge(this.progressService.isCloudBacked ? 'saved' : 'offline');
    } catch (err) {
      console.warn('Autosave failed:', err);
      this.setSyncBadge('offline');
    }
  }

  private setSyncBadge(status: 'saved' | 'saving' | 'offline'): void {
    if (!this.programsToolbar) return;
    if (!this.progressService.isCloudBacked && status === 'saved') {
      this.programsToolbar.setSyncStatus('offline');
      return;
    }
    this.programsToolbar.setSyncStatus(status);
  }

  private handleRunOrPause(): void {
    if (!this.simEngine || !this.blocklyPanel) return;
    this.sound.playClick();

    const state = this.simEngine.getRunState();
    if (state === 'running') {
      this.simEngine.pause();
      return;
    }
    if (state === 'paused') {
      this.simEngine.resume();
      return;
    }

    // Immediate autosave on Run
    this.blocklyPanel.cancelPendingDebounce();
    void this.performAutosave(this.blocklyPanel.saveState());

    const compiled = this.blocklyPanel.compile();
    if (compiled.statements.length === 0) {
      this.hudOverlay?.showToast('🧩 Drag some Movement blocks onto the workspace first!', 'warning');
      return;
    }

    this.simEngine.runProgram(compiled.statements, compiled.blockCount);
  }

  private handleStep(): void {
    if (!this.simEngine || !this.blocklyPanel) return;
    this.sound.playClick();

    const compiled = this.blocklyPanel.compile();
    if (compiled.statements.length === 0) {
      this.hudOverlay?.showToast('🧩 Drag some blocks first to step through them!', 'warning');
      return;
    }
    this.simEngine.stepOnce(compiled.statements, compiled.blockCount);
  }

  private async handleMissionComplete(stats: MissionCompleteStats): Promise<void> {
    if (!this.session) return;

    const prev = this.progressRecords.find(
      (r) => r.scene_id === stats.sceneId && r.mission_id === stats.missionId,
    );
    const isNewBest =
      !prev ||
      stats.starsEarned > prev.stars ||
      (prev.best_block_count > 0 && stats.blockCount < prev.best_block_count);

    let savedRecord: StudentProgressRecord | null = null;
    try {
      savedRecord = await this.progressService.upsertMissionProgress({
        userId: this.session.user.id,
        sceneId: stats.sceneId,
        missionId: stats.missionId,
        stars: stats.starsEarned,
        blockCount: stats.blockCount,
        completed: true,
      });

      // Merge into local cache immediately
      const idx = this.progressRecords.findIndex(
        (r) => r.scene_id === savedRecord!.scene_id && r.mission_id === savedRecord!.mission_id,
      );
      if (idx >= 0) this.progressRecords[idx] = savedRecord;
      else this.progressRecords.push(savedRecord);

      this.sceneSelectorModal?.updateProgress(this.progressRecords);
      this.hudOverlay?.setEarnedStars(this.getEarnedStarsForScene(this.currentSceneId));
    } catch (err) {
      console.warn('Could not save mission progress:', err);
      this.setSyncBadge('offline');
    }

    this.missionCompleteModal?.show(stats, savedRecord, isNewBest);
  }

  private toggleCodePanel(): void {
    if (!this.leftPaneEl || !this.dividerEl) return;
    this.codePanelCollapsed = !this.codePanelCollapsed;
    this.leftPaneEl.classList.toggle('collapsed', this.codePanelCollapsed);
    this.dividerEl.classList.toggle('collapsed', this.codePanelCollapsed);
    this.hudOverlay?.setCodePanelCollapsed(this.codePanelCollapsed);

    window.setTimeout(() => {
      this.blocklyPanel?.resize();
    }, 240);
  }

  private setupSplitResizer(
    divider: HTMLElement,
    shell: HTMLElement,
    leftPane: HTMLElement,
  ): void {
    let dragging = false;

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const rect = shell.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      this.leftPaneWidthPct = Math.max(26, Math.min(64, pct));
      leftPane.style.width = `${this.leftPaneWidthPct}%`;
      this.blocklyPanel?.resize();
    };

    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      divider.classList.remove('dragging');
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    divider.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dragging = true;
      divider.classList.add('dragging');
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
    });
  }

  private teardownSimulatorShell(): void {
    this.blocklyPanel?.dispose();
    this.blocklyPanel = null;
    this.simEngine?.dispose();
    this.simEngine = null;
    this.programsToolbar = null;
    this.hudOverlay = null;
    this.sceneSelectorModal = null;
    this.missionCompleteModal = null;
    this.leftPaneEl = null;
    this.dividerEl = null;
  }
}
