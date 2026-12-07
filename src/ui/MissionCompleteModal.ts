import type { StudentProgressRecord } from '../services/progress/ProgressService';
import type { MissionCompleteStats } from '../sim/types';

export interface MissionCompleteCallbacks {
  onReplay: () => void;
  onSwitchWorld: () => void;
}

/**
 * Celebratory Mission Complete Modal showing 1–3 earned stars, collectible & block
 * efficiency breakdown, Best Score badge, and Replay / Switch World buttons.
 */
export class MissionCompleteModal {
  readonly element: HTMLElement;
  private readonly starsContainer: HTMLElement;
  private readonly headlineEl: HTMLElement;
  private readonly statsEl: HTMLElement;
  private readonly bestBadgeEl: HTMLElement;

  constructor(callbacks: MissionCompleteCallbacks) {
    this.element = document.createElement('div');
    this.element.className = 'modal-backdrop hidden';

    this.element.innerHTML = `
      <div class="modal-dialog modal-victory" role="dialog" aria-modal="true" aria-label="Mission Complete">
        <div class="victory-burst">🎉</div>
        <h2 class="victory-title">Mission Complete!</h2>
        <p class="victory-headline">Awesome robot driving!</p>

        <div class="victory-stars" aria-label="Star rating"></div>

        <div class="victory-best-badge hidden"></div>

        <div class="victory-stats-grid"></div>

        <div class="victory-actions">
          <button type="button" class="btn-secondary btn-victory-replay">🔄 Replay Mission</button>
          <button type="button" class="btn-primary btn-victory-worlds">🌍 Switch World</button>
        </div>
      </div>
    `;

    this.starsContainer = this.element.querySelector('.victory-stars') as HTMLElement;
    this.headlineEl = this.element.querySelector('.victory-headline') as HTMLElement;
    this.statsEl = this.element.querySelector('.victory-stats-grid') as HTMLElement;
    this.bestBadgeEl = this.element.querySelector('.victory-best-badge') as HTMLElement;

    this.element.querySelector('.btn-victory-replay')?.addEventListener('click', () => {
      this.hide();
      callbacks.onReplay();
    });

    this.element.querySelector('.btn-victory-worlds')?.addEventListener('click', () => {
      this.hide();
      callbacks.onSwitchWorld();
    });
  }

  show(
    stats: MissionCompleteStats,
    savedRecord: StudentProgressRecord | null,
    isNewBest: boolean,
  ): void {
    const headlines = [
      'Great job reaching the goal! Try grabbing more collectibles for extra stars!',
      'Super driving! Can you grab all collectibles with even fewer blocks for 3 stars?',
      'LEGENDARY 3-STAR RUN! You are a true Robot Coding Champion!',
    ];
    this.headlineEl.textContent = headlines[Math.max(0, Math.min(2, stats.starsEarned - 1))];

    // Render animated 1..3 stars
    this.starsContainer.innerHTML = [1, 2, 3]
      .map((i) => {
        const earned = i <= stats.starsEarned;
        return `<span class="victory-star ${earned ? 'earned' : 'dim'}" style="animation-delay:${i * 140}ms">★</span>`;
      })
      .join('');

    // Best score badge
    const bestStars = savedRecord?.stars ?? stats.starsEarned;
    const bestBlocks = savedRecord?.best_block_count ?? stats.blockCount;
    this.bestBadgeEl.classList.remove('hidden');
    this.bestBadgeEl.innerHTML = isNewBest
      ? `🏆 NEW PERSONAL BEST! Best: ${bestStars}★ • ${bestBlocks} blocks`
      : `🏅 Personal Best: ${bestStars}★ • Fewest Blocks: ${bestBlocks}`;

    // Stats breakdown
    const efficient = stats.blockCount <= stats.parBlockCount + 2;
    this.statsEl.innerHTML = `
      <div class="stat-tile">
        <span class="stat-label">Collectibles</span>
        <span class="stat-value">⭐ ${stats.collectiblesGot} / ${stats.collectiblesTotal}</span>
      </div>
      <div class="stat-tile">
        <span class="stat-label">Blocks Used</span>
        <span class="stat-value ${efficient ? 'good' : ''}">🧩 ${stats.blockCount} <small>(target ≤${stats.parBlockCount + 2})</small></span>
      </div>
      <div class="stat-tile">
        <span class="stat-label">Run Time</span>
        <span class="stat-value">⏱️ ${stats.elapsedSec.toFixed(1)}s</span>
      </div>
    `;

    this.element.classList.remove('hidden');
  }

  hide(): void {
    this.element.classList.add('hidden');
  }
}
