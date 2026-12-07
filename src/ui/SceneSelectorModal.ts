import { MISSION_SCENES, SCENE_LIST } from '../scenes';
import type { SceneId, StudentProgressRecord } from '../services/progress/ProgressService';

export interface SceneSelectorCallbacks {
  onSelectScene: (sceneId: SceneId) => void;
  onClose?: () => void;
}

function renderStarsHtml(earned: number, max = 3): string {
  let out = '';
  for (let i = 1; i <= max; i++) {
    const filled = i <= earned;
    out += `<span class="star-icon ${filled ? 'filled' : 'empty'}">★</span>`;
  }
  return out;
}

function getWorldIconSvg(sceneId: SceneId): string {
  if (sceneId === 'sandbox_arena') {
    return `<svg viewBox="0 0 80 60" width="76" height="56" aria-hidden="true">
      <rect x="10" y="14" width="60" height="36" rx="8" fill="#FFFFFF" opacity="0.22" stroke="#FFFFFF" stroke-width="2"/>
      <line x1="30" y1="14" x2="30" y2="50" stroke="#FFFFFF" stroke-width="1.5" opacity="0.5"/>
      <line x1="50" y1="14" x2="50" y2="50" stroke="#FFFFFF" stroke-width="1.5" opacity="0.5"/>
      <line x1="10" y1="32" x2="70" y2="32" stroke="#FFFFFF" stroke-width="1.5" opacity="0.5"/>
      <polygon points="40,20 48,38 40,34 32,38" fill="#FDE047"/>
    </svg>`;
  }
  if (sceneId === 'mars_canyon') {
    return `<svg viewBox="0 0 80 60" width="76" height="56" aria-hidden="true">
      <circle cx="60" cy="16" r="10" fill="#FDE047" opacity="0.9"/>
      <polygon points="0,58 18,28 36,58" fill="#9A3412"/>
      <polygon points="24,58 46,20 72,58" fill="#7C2D12"/>
      <polygon points="48,44 55,28 62,44 55,52" fill="#38BDF8"/>
    </svg>`;
  }
  if (sceneId === 'toy_factory') {
    return `<svg viewBox="0 0 80 60" width="76" height="56" aria-hidden="true">
      <rect x="8" y="34" width="64" height="12" rx="6" fill="#1E293B"/>
      <rect x="16" y="18" width="16" height="16" rx="3" fill="#FACC15"/>
      <rect x="38" y="14" width="18" height="20" rx="3" fill="#FB7185"/>
      <circle cx="22" cy="40" r="3" fill="#38BDF8"/>
      <circle cx="40" cy="40" r="3" fill="#38BDF8"/>
      <circle cx="58" cy="40" r="3" fill="#38BDF8"/>
    </svg>`;
  }
  return `<svg viewBox="0 0 80 60" width="76" height="56" aria-hidden="true">
    <path d="M16 52 A24 24 0 0 1 64 52" stroke="#22D3EE" stroke-width="5" fill="none"/>
    <path d="M24 52 A16 16 0 0 1 56 52" stroke="#EC4899" stroke-width="4" fill="none"/>
    <polygon points="40,12 43,20 52,20 45,25 47,33 40,28 33,33 35,25 28,20 37,20" fill="#FACC15"/>
  </svg>`;
}

/**
 * Vibrant Scene Selector Modal displaying Free Play Sandbox + the 3 Mission Worlds
 * with earned 0–3 star counts.
 */
export class SceneSelectorModal {
  readonly element: HTMLElement;
  private readonly cardsContainer: HTMLElement;
  private readonly totalStarsEl: HTMLElement;
  private readonly callbacks: SceneSelectorCallbacks;

  private currentSceneId: SceneId = 'sandbox_arena';
  private progressMap = new Map<SceneId, StudentProgressRecord>();

  constructor(callbacks: SceneSelectorCallbacks) {
    this.callbacks = callbacks;
    this.element = document.createElement('div');
    this.element.className = 'modal-backdrop hidden';

    this.element.innerHTML = `
      <div class="modal-dialog modal-scenes" role="dialog" aria-modal="true" aria-label="Choose a World">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">🌍 Choose Your Robot World</h2>
            <p class="modal-subtitle">Practice in the Free Play Sandbox or earn stars across all 3 Missions!</p>
          </div>
          <div class="modal-header-right">
            <div class="total-stars-pill">⭐ <span class="total-stars-count">0 / 9</span></div>
            <button type="button" class="btn-icon-close" aria-label="Close">✕</button>
          </div>
        </div>
        <div class="scene-cards-grid"></div>
      </div>
    `;

    this.cardsContainer = this.element.querySelector('.scene-cards-grid') as HTMLElement;
    this.totalStarsEl = this.element.querySelector('.total-stars-count') as HTMLElement;

    const closeBtn = this.element.querySelector('.btn-icon-close') as HTMLButtonElement;
    closeBtn.addEventListener('click', () => this.hide());

    this.element.addEventListener('click', (e) => {
      if (e.target === this.element) {
        this.hide();
      }
    });
  }

  updateProgress(records: StudentProgressRecord[]): void {
    this.progressMap.clear();
    for (const r of records) {
      const existing = this.progressMap.get(r.scene_id);
      if (!existing || r.stars > existing.stars) {
        this.progressMap.set(r.scene_id, r);
      }
    }
    this.renderCards();
  }

  setCurrentScene(sceneId: SceneId): void {
    this.currentSceneId = sceneId;
    this.renderCards();
  }

  show(): void {
    this.renderCards();
    this.element.classList.remove('hidden');
  }

  hide(): void {
    this.element.classList.add('hidden');
    this.callbacks.onClose?.();
  }

  private renderCards(): void {
    let totalStars = 0;
    this.cardsContainer.innerHTML = '';

    for (const world of SCENE_LIST) {
      const prog = this.progressMap.get(world.id);
      const stars = prog?.stars ?? 0;
      if (!world.isSandbox) {
        totalStars += stars;
      }
      const isCurrent = world.id === this.currentSceneId;

      const card = document.createElement('div');
      card.className = `scene-card ${isCurrent ? 'active' : ''}`;
      card.innerHTML = `
        <div class="scene-card-banner" style="background: ${world.cardGradient}">
          <span class="scene-difficulty" style="background:${world.badgeColor}">${world.difficulty}</span>
          <div class="scene-banner-art">${getWorldIconSvg(world.id)}</div>
          ${
            world.isSandbox
              ? `<div class="scene-stars-row"><span class="sandbox-banner-tag">🧪 Free Explore</span></div>`
              : `<div class="scene-stars-row" aria-label="${stars} out of 3 stars">${renderStarsHtml(stars)}</div>`
          }
        </div>
        <div class="scene-card-body">
          <h3 class="scene-card-title">${world.name}</h3>
          <p class="scene-card-desc">${world.subtitle}</p>
          <div class="scene-card-meta">
            ${
              world.isSandbox
                ? `<span class="meta-badge completed">✨ Open Lab + Sensor Target</span>`
                : prog?.completed
                  ? `<span class="meta-badge completed">✓ Best: ${prog.best_block_count} blocks</span>`
                  : `<span class="meta-badge">🎯 Target: ≤ ${world.mission.parBlockCount} blocks</span>`
            }
          </div>
          <button type="button" class="btn-world-launch ${isCurrent ? 'current' : ''}">
            ${isCurrent ? '▶ Continue World' : world.isSandbox ? '🧪 Open Sandbox' : '🚀 Play Mission'}
          </button>
        </div>
      `;

      const launchBtn = card.querySelector('.btn-world-launch') as HTMLButtonElement;
      launchBtn.addEventListener('click', () => {
        this.callbacks.onSelectScene(world.id);
        this.hide();
      });

      this.cardsContainer.appendChild(card);
    }

    this.totalStarsEl.textContent = `${totalStars} / ${MISSION_SCENES.length * 3}`;
  }
}
