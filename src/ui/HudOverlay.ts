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
  onToggleCodePanel: () => void;
}

const GREEN_FLAG_BTN_ICON = `
  <svg class="flag-svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <rect x="4" y="3" width="2.6" height="18" rx="1.3" fill="#FFFFFF"/>
    <path d="M6.6 4.2 C10.2 2.5, 14.2 6.2, 20 4.4 L20 13.6 C14.2 15.4, 10.2 11.7, 6.6 13.4 Z" fill="#86EFAC" stroke="#FFFFFF" stroke-width="1.4" stroke-linejoin="round"/>
  </svg>
`;

/**
 * Uncluttered 3D Viewport HUD:
 * - Top-left: Compact Code Panel toggle + sleek Mission Goal strip (no Tips popover!)
 * - Top-right: ONE unified View & Tools control box
 * - Bottom-center: Clean Play Dock (live Telemetry & Front Sensor meter + Green Flag Run, Step, Reset, 1x/2x/3x)
 */
export class HudOverlay {
  readonly element: HTMLElement;

  private readonly missionStripEl: HTMLElement;
  private readonly missionStarsEl: HTMLElement;
  private readonly collectibleCountEl: HTMLElement;
  private readonly missionObjEl: HTMLElement;

  private readonly telemetryBarEl: HTMLElement;
  private readonly telePosEl: HTMLElement;
  private readonly teleHeadingEl: HTMLElement;
  private readonly teleSensorEl: HTMLElement;
  private readonly teleSensorBarFillEl: HTMLElement;
  private readonly teleBoostEl: HTMLElement;

  private readonly runBtn: HTMLButtonElement;
  private readonly sensorBtn: HTMLButtonElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly teleToggleBtn: HTMLButtonElement;
  private readonly codeToggleBtn: HTMLButtonElement;
  private readonly toastEl: HTMLElement;

  private toastTimer: number | null = null;
  private telemetryVisible = true;
  private currentState: SimRunState = 'idle';

  constructor(callbacks: HudOverlayCallbacks, initialMuted: boolean) {
    this.element = document.createElement('div');
    this.element.className = 'hud-overlay';

    this.element.innerHTML = `
      <!-- Clean Top Row: Code Toggle on Left, Unified View/Tools + Star Collection stacked on Right -->
      <div class="hud-top-row">
        <div class="hud-top-left">
          <button type="button" class="hud-pill-btn btn-toggle-code" title="Collapse or expand code area">
            ◀ Code
          </button>
        </div>

        <div class="hud-top-right-stack">
          <!-- ONE Unified View & Tools Control Box -->
          <div class="hud-unified-controls" role="toolbar" aria-label="View and Simulator Settings">
            <div class="unified-group">
              <span class="unified-label">VIEW</span>
              <div class="unified-seg" role="group" aria-label="Camera View">
                <button type="button" class="uc-btn cam-btn active" data-mode="follow" title="Follow Robot">🎥 Follow</button>
                <button type="button" class="uc-btn cam-btn" data-mode="orbit" title="Free Orbit (drag mouse to rotate)">🧭 Orbit</button>
                <button type="button" class="uc-btn cam-btn" data-mode="top" title="Top-Down Map">🗺️ Top</button>
              </div>
            </div>

            <div class="unified-sep"></div>

            <div class="unified-group">
              <span class="unified-label">TOOLS</span>
              <div class="unified-seg">
                <button type="button" class="uc-btn active btn-sensor-toggle" title="Show/hide front ultrasonic sensor cone">
                  📡 Sensor
                </button>
                <button type="button" class="uc-btn active btn-tele-toggle" title="Show/hide live robot data">
                  📊 Data
                </button>
                <button type="button" class="uc-btn btn-mute-toggle" title="Mute or unmute sound effects">
                  ${initialMuted ? '🔇 Sound' : '🔊 Sound'}
                </button>
              </div>
            </div>
          </div>

          <!-- Star Collection & Mission Strip sitting neatly right underneath View & Tools -->
          <div class="mission-strip hidden">
            <span class="mission-stars" aria-label="Earned stars">☆☆☆</span>
            <span class="mission-collectibles">⭐ 0/3</span>
            <span class="mission-objective-text"></span>
          </div>
        </div>
      </div>

      <!-- Friendly Event Toast -->
      <div class="hud-toast hidden" role="status" aria-live="polite"></div>

      <!-- Clean Bottom Play Dock (Telemetry + Scratch Green Flag Run Controls) -->
      <div class="hud-bottom-dock">
        <div class="telemetry-bar">
          <div class="tele-item">
            <span class="tele-label">POSITION</span>
            <span class="tele-val tele-pos">0, 0 cm</span>
          </div>
          <div class="tele-divider"></div>
          <div class="tele-item">
            <span class="tele-label">HEADING</span>
            <span class="tele-val tele-heading">0°</span>
          </div>
          <div class="tele-divider"></div>
          <div class="tele-item tele-sensor-item">
            <div class="tele-sensor-head">
              <span class="tele-label">📡 FRONT SENSOR</span>
              <span class="tele-val tele-sensor">500 cm</span>
            </div>
            <div class="tele-sensor-meter">
              <div class="tele-sensor-fill" style="width: 100%"></div>
            </div>
          </div>
          <span class="tele-boost-tag hidden">⚡ BOOST!</span>
        </div>

        <div class="play-deck">
          <div class="play-primary-group">
            <button type="button" class="btn-chunky btn-run" title="Click Green Flag to run your program!">
              <span class="btn-icon">${GREEN_FLAG_BTN_ICON}</span>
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
          </div>

          <div class="play-deck-divider"></div>

          <div class="speed-group" role="group" aria-label="Simulation Speed">
            <span class="speed-title">⚡ Speed</span>
            <div class="speed-pills">
              <button type="button" class="speed-pill-btn active" data-speed="1">1x</button>
              <button type="button" class="speed-pill-btn" data-speed="2">2x</button>
              <button type="button" class="speed-pill-btn" data-speed="3">3x</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.missionStripEl = this.element.querySelector('.mission-strip') as HTMLElement;
    this.missionStarsEl = this.element.querySelector('.mission-stars') as HTMLElement;
    this.collectibleCountEl = this.element.querySelector('.mission-collectibles') as HTMLElement;
    this.missionObjEl = this.element.querySelector('.mission-objective-text') as HTMLElement;

    this.telemetryBarEl = this.element.querySelector('.telemetry-bar') as HTMLElement;
    this.telePosEl = this.element.querySelector('.tele-pos') as HTMLElement;
    this.teleHeadingEl = this.element.querySelector('.tele-heading') as HTMLElement;
    this.teleSensorEl = this.element.querySelector('.tele-sensor') as HTMLElement;
    this.teleSensorBarFillEl = this.element.querySelector('.tele-sensor-fill') as HTMLElement;
    this.teleBoostEl = this.element.querySelector('.tele-boost-tag') as HTMLElement;

    this.runBtn = this.element.querySelector('.btn-run') as HTMLButtonElement;
    this.sensorBtn = this.element.querySelector('.btn-sensor-toggle') as HTMLButtonElement;
    this.muteBtn = this.element.querySelector('.btn-mute-toggle') as HTMLButtonElement;
    this.teleToggleBtn = this.element.querySelector('.btn-tele-toggle') as HTMLButtonElement;
    this.codeToggleBtn = this.element.querySelector('.btn-toggle-code') as HTMLButtonElement;
    this.toastEl = this.element.querySelector('.hud-toast') as HTMLElement;

    // Bind events
    this.runBtn.addEventListener('click', () => callbacks.onRunOrPause());
    this.element.querySelector('.btn-step')?.addEventListener('click', () => callbacks.onStep());
    this.element.querySelector('.btn-reset')?.addEventListener('click', () => callbacks.onReset());
    this.codeToggleBtn.addEventListener('click', () => callbacks.onToggleCodePanel());

    // Segmented 1x / 2x / 3x speed selector
    const speedBtns = this.element.querySelectorAll('.speed-pill-btn');
    speedBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const spd = Number((btn as HTMLElement).dataset.speed || 1);
        speedBtns.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        callbacks.onSpeedChange(spd);
      });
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
      this.telemetryBarEl.classList.toggle('hidden', !this.telemetryVisible);
      this.teleToggleBtn.classList.toggle('active', this.telemetryVisible);
    });

    this.muteBtn.addEventListener('click', () => {
      const muted = callbacks.onToggleMute();
      this.muteBtn.textContent = muted ? '🔇 Sound' : '🔊 Sound';
      this.muteBtn.classList.toggle('active', !muted);
    });
    this.muteBtn.classList.toggle('active', !initialMuted);
  }

  setSceneInfo(scene: WorldSceneConfig, earnedStars: number): void {
    const isSandbox = Boolean(scene.isSandbox);
    // Keep Free Play Sandbox 3D canvas super clean — only show compact Mission Strip on Mission Worlds!
    this.missionStripEl.classList.toggle('hidden', isSandbox);

    if (!isSandbox) {
      this.setEarnedStars(earnedStars);
      this.collectibleCountEl.textContent = `⭐ 0/${scene.collectibles.length}`;
      this.missionObjEl.textContent = scene.mission.title;
    }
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
      iconEl.innerHTML = GREEN_FLAG_BTN_ICON;
      textEl.textContent = 'Run';
    }
  }

  getRunState(): SimRunState {
    return this.currentState;
  }

  setCodePanelCollapsed(collapsed: boolean): void {
    this.codeToggleBtn.textContent = collapsed ? '▶ Code' : '◀ Code';
  }

  updateTelemetry(t: RobotTelemetry): void {
    this.telePosEl.textContent = `${t.xCm}, ${t.yCm} cm`;
    this.teleHeadingEl.textContent = `${t.headingDeg}°`;
    this.teleSensorEl.textContent = `${t.frontDistanceCm} cm`;

    const isDanger = t.frontDistanceCm < 60;
    const isCaution = !isDanger && t.frontDistanceCm < 125;
    this.teleSensorEl.classList.toggle('danger', isDanger);
    this.teleSensorEl.classList.toggle('caution', isCaution);

    const pct = Math.max(4, Math.min(100, (t.frontDistanceCm / 500) * 100));
    this.teleSensorBarFillEl.style.width = `${pct}%`;
    this.teleSensorBarFillEl.className = `tele-sensor-fill ${
      isDanger ? 'danger' : isCaution ? 'caution' : 'clear'
    }`;

    this.teleBoostEl.classList.toggle('hidden', !t.speedBoostActive);
    if (t.totalStars > 0) {
      this.collectibleCountEl.textContent = `⭐ ${t.starsCollected}/${t.totalStars}`;
    }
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
