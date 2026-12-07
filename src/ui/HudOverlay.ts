import type {
  CameraMode,
  RobotTelemetry,
  SimRunState,
  WorldSceneConfig,
} from '../sim/types';

export interface HudOverlayCallbacks {
  onRunOrPause: () => void;
  onStep: () => void;
  onReset: () => void;
  onSpeedChange: (speed: number) => void;
  onCameraChange: (mode: CameraMode) => void;
  onToggleSensor: () => boolean;
  onToggleMute: () => boolean;
  onOpenWorldSelector: () => void;
  onToggleCodePanel: () => void;
  onLogout: () => void;
}

/**
 * Clean, rounded, kid-friendly Gamification HUD overlaid on the 3D canvas:
 * - Mission Objective card with earned stars, collectibles count, and hint popover
 * - Student display name + Logout button + World Switcher
 * - Camera view switcher (Follow, Free Orbit, Top-Down Map), Sensor & Sound toggles
 * - Toggleable Live Telemetry pill (Position X/Y, Heading, Front Sensor cm)
 * - Chunky Run / Pause, Step, Reset Robot buttons + Speed Slider (1x, 2x, 3x)
 */
export class HudOverlay {
  readonly element: HTMLElement;

  private readonly worldNameEl: HTMLElement;
  private readonly missionObjEl: HTMLElement;
  private readonly missionStarsEl: HTMLElement;
  private readonly collectibleCountEl: HTMLElement;
  private readonly hintPopoverEl: HTMLElement;
  private readonly studentNameEl: HTMLElement;
  private readonly devTagEl: HTMLElement;

  private readonly telemetryPillEl: HTMLElement;
  private readonly telePosEl: HTMLElement;
  private readonly teleHeadingEl: HTMLElement;
  private readonly teleSensorEl: HTMLElement;
  private readonly teleBoostEl: HTMLElement;

  private readonly runBtn: HTMLButtonElement;
  private readonly stepBtn: HTMLButtonElement;
  private readonly sensorBtn: HTMLButtonElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly teleToggleBtn: HTMLButtonElement;
  private readonly codeToggleBtn: HTMLButtonElement;
  private readonly speedRange: HTMLInputElement;
  private readonly speedLabelEl: HTMLElement;
  private readonly toastEl: HTMLElement;

  private toastTimer: number | null = null;
  private telemetryVisible = true;
  private currentState: SimRunState = 'idle';

  constructor(callbacks: HudOverlayCallbacks, initialMuted: boolean) {
    this.element = document.createElement('div');
    this.element.className = 'hud-overlay';

    this.element.innerHTML = `
      <!-- Top HUD Row -->
      <div class="hud-top-row">
        <div class="hud-top-left">
          <button type="button" class="hud-pill-btn btn-toggle-code" title="Collapse or expand Blockly code panel">
            ◀ Code
          </button>

          <div class="mission-card">
            <div class="mission-card-top">
              <span class="mission-world-name">Mars Explorer Canyon</span>
              <span class="mission-stars" aria-label="Earned stars">☆☆☆</span>
              <span class="mission-collectibles">⭐ 0/3</span>
              <button type="button" class="btn-hint-toggle" title="Show mission hint">💡 Hint</button>
            </div>
            <div class="mission-objective-text">Collect crystals and reach the goal!</div>
            <div class="mission-hint-popover hidden"></div>
          </div>
        </div>

        <div class="hud-top-right">
          <button type="button" class="hud-pill-btn btn-worlds">🌍 Worlds</button>

          <div class="student-pill">
            <span class="student-avatar">🤖</span>
            <span class="student-name">Explorer</span>
            <span class="dev-badge hidden">DEV</span>
            <button type="button" class="btn-logout" title="Log out">Logout</button>
          </div>
        </div>
      </div>

      <!-- Right Floating View Controls -->
      <div class="hud-view-controls">
        <div class="camera-switcher" role="group" aria-label="Camera View">
          <button type="button" class="cam-btn active" data-mode="follow" title="Follow Robot">🎥 Follow</button>
          <button type="button" class="cam-btn" data-mode="orbit" title="Free Orbit (drag to rotate)">🧭 Orbit</button>
          <button type="button" class="cam-btn" data-mode="top" title="Top-Down Map">🗺️ Top</button>
        </div>

        <div class="utility-toggles">
          <button type="button" class="util-btn active btn-sensor-toggle" title="Toggle ultrasonic sensor cone">
            📡 Sensor
          </button>
          <button type="button" class="util-btn active btn-tele-toggle" title="Show/hide live telemetry">
            📊 Data
          </button>
          <button type="button" class="util-btn btn-mute-toggle" title="Mute or unmute sound effects">
            ${initialMuted ? '🔇' : '🔊'}
          </button>
        </div>
      </div>

      <!-- Toggleable Live Telemetry Pill -->
      <div class="telemetry-pill">
        <div class="tele-item">
          <span class="tele-label">POS (cm)</span>
          <span class="tele-val tele-pos">0, 0</span>
        </div>
        <div class="tele-divider"></div>
        <div class="tele-item">
          <span class="tele-label">HEADING</span>
          <span class="tele-val tele-heading">0°</span>
        </div>
        <div class="tele-divider"></div>
        <div class="tele-item">
          <span class="tele-label">FRONT SENSOR</span>
          <span class="tele-val tele-sensor">500 cm</span>
        </div>
        <span class="tele-boost-tag hidden">⚡ BOOST!</span>
      </div>

      <!-- Friendly Event Toast -->
      <div class="hud-toast hidden" role="status" aria-live="polite"></div>

      <!-- Bottom Action Control Deck -->
      <div class="hud-bottom-deck">
        <button type="button" class="btn-chunky btn-run">
          <span class="btn-icon">▶</span>
          <span class="btn-text">Run</span>
        </button>

        <button type="button" class="btn-chunky btn-step" title="Run one block at a time">
          <span class="btn-icon">⏭</span>
          <span class="btn-text">Step</span>
        </button>

        <button type="button" class="btn-chunky btn-reset" title="Reset robot to starting pad">
          <span class="btn-icon">↺</span>
          <span class="btn-text">Reset</span>
        </button>

        <div class="speed-control">
          <span class="speed-title">⚡ Speed</span>
          <input
            type="range"
            class="speed-slider"
            min="1"
            max="3"
            step="1"
            value="1"
            aria-label="Simulation speed"
          />
          <span class="speed-badge">1x</span>
        </div>
      </div>
    `;

    this.worldNameEl = this.element.querySelector('.mission-world-name') as HTMLElement;
    this.missionObjEl = this.element.querySelector('.mission-objective-text') as HTMLElement;
    this.missionStarsEl = this.element.querySelector('.mission-stars') as HTMLElement;
    this.collectibleCountEl = this.element.querySelector('.mission-collectibles') as HTMLElement;
    this.hintPopoverEl = this.element.querySelector('.mission-hint-popover') as HTMLElement;
    this.studentNameEl = this.element.querySelector('.student-name') as HTMLElement;
    this.devTagEl = this.element.querySelector('.dev-badge') as HTMLElement;

    this.telemetryPillEl = this.element.querySelector('.telemetry-pill') as HTMLElement;
    this.telePosEl = this.element.querySelector('.tele-pos') as HTMLElement;
    this.teleHeadingEl = this.element.querySelector('.tele-heading') as HTMLElement;
    this.teleSensorEl = this.element.querySelector('.tele-sensor') as HTMLElement;
    this.teleBoostEl = this.element.querySelector('.tele-boost-tag') as HTMLElement;

    this.runBtn = this.element.querySelector('.btn-run') as HTMLButtonElement;
    this.stepBtn = this.element.querySelector('.btn-step') as HTMLButtonElement;
    this.sensorBtn = this.element.querySelector('.btn-sensor-toggle') as HTMLButtonElement;
    this.muteBtn = this.element.querySelector('.btn-mute-toggle') as HTMLButtonElement;
    this.teleToggleBtn = this.element.querySelector('.btn-tele-toggle') as HTMLButtonElement;
    this.codeToggleBtn = this.element.querySelector('.btn-toggle-code') as HTMLButtonElement;
    this.speedRange = this.element.querySelector('.speed-slider') as HTMLInputElement;
    this.speedLabelEl = this.element.querySelector('.speed-badge') as HTMLElement;
    this.toastEl = this.element.querySelector('.hud-toast') as HTMLElement;

    // Bind events
    this.runBtn.addEventListener('click', () => callbacks.onRunOrPause());
    this.stepBtn.addEventListener('click', () => callbacks.onStep());
    this.element.querySelector('.btn-reset')?.addEventListener('click', () => callbacks.onReset());
    this.element
      .querySelector('.btn-worlds')
      ?.addEventListener('click', () => callbacks.onOpenWorldSelector());
    this.element.querySelector('.btn-logout')?.addEventListener('click', () => callbacks.onLogout());
    this.codeToggleBtn.addEventListener('click', () => callbacks.onToggleCodePanel());

    this.element.querySelector('.btn-hint-toggle')?.addEventListener('click', () => {
      this.hintPopoverEl.classList.toggle('hidden');
    });

    this.speedRange.addEventListener('input', () => {
      const spd = Number(this.speedRange.value);
      this.speedLabelEl.textContent = `${spd}x`;
      callbacks.onSpeedChange(spd);
    });

    const camBtns = this.element.querySelectorAll('.cam-btn');
    camBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = (btn as HTMLElement).dataset.mode as CameraMode;
        camBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        callbacks.onCameraChange(mode);
      });
    });

    this.sensorBtn.addEventListener('click', () => {
      const visible = callbacks.onToggleSensor();
      this.sensorBtn.classList.toggle('active', visible);
    });

    this.teleToggleBtn.addEventListener('click', () => {
      this.telemetryVisible = !this.telemetryVisible;
      this.telemetryPillEl.classList.toggle('hidden', !this.telemetryVisible);
      this.teleToggleBtn.classList.toggle('active', this.telemetryVisible);
    });

    this.muteBtn.addEventListener('click', () => {
      const muted = callbacks.onToggleMute();
      this.muteBtn.textContent = muted ? '🔇' : '🔊';
    });
  }

  setStudentInfo(displayName: string, isDevBypass = false): void {
    this.studentNameEl.textContent = displayName;
    this.devTagEl.classList.toggle('hidden', !isDevBypass);
  }

  setSceneInfo(scene: WorldSceneConfig, earnedStars: number): void {
    this.worldNameEl.textContent = scene.name;
    this.missionObjEl.textContent = scene.mission.objective;
    this.hintPopoverEl.textContent = `💡 Tip: ${scene.mission.hint}`;
    this.hintPopoverEl.classList.add('hidden');
    this.setEarnedStars(earnedStars);
    this.collectibleCountEl.textContent = `⭐ 0/${scene.collectibles.length}`;
  }

  setEarnedStars(stars: number): void {
    let html = '';
    for (let i = 1; i <= 3; i++) {
      html += `<span class="hud-star ${i <= stars ? 'filled' : 'empty'}">★</span>`;
    }
    this.missionStarsEl.innerHTML = html;
  }

  setRunState(state: SimRunState): void {
    this.currentState = state;
    const iconEl = this.runBtn.querySelector('.btn-icon') as HTMLElement;
    const textEl = this.runBtn.querySelector('.btn-text') as HTMLElement;

    if (state === 'running') {
      this.runBtn.classList.add('is-pause');
      iconEl.textContent = '⏸';
      textEl.textContent = 'Pause';
    } else if (state === 'paused') {
      this.runBtn.classList.remove('is-pause');
      iconEl.textContent = '▶';
      textEl.textContent = 'Resume';
    } else {
      this.runBtn.classList.remove('is-pause');
      iconEl.textContent = '▶';
      textEl.textContent = 'Run';
    }
  }

  getRunState(): SimRunState {
    return this.currentState;
  }

  setCodePanelCollapsed(collapsed: boolean): void {
    this.codeToggleBtn.textContent = collapsed ? '▶ Show Code' : '◀ Code';
  }

  updateTelemetry(t: RobotTelemetry): void {
    this.telePosEl.textContent = `${t.xCm}, ${t.yCm}`;
    this.teleHeadingEl.textContent = `${t.headingDeg}°`;
    this.teleSensorEl.textContent = `${t.frontDistanceCm} cm`;
    this.teleSensorEl.classList.toggle('danger', t.frontDistanceCm < 80);
    this.teleBoostEl.classList.toggle('hidden', !t.speedBoostActive);
    this.collectibleCountEl.textContent = `⭐ ${t.starsCollected}/${t.totalStars}`;
  }

  showToast(message: string, variant: 'info' | 'success' | 'warning' = 'info', durationMs = 2800): void {
    if (this.toastTimer !== null) {
      window.clearTimeout(this.toastTimer);
    }
    this.toastEl.textContent = message;
    this.toastEl.className = `hud-toast ${variant}`;
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.add('hidden');
      this.toastTimer = null;
    }, durationMs);
  }
}
