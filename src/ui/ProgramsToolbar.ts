import type {
  StudentProgramRecord,
  SyncStatus,
} from '../services/progress/ProgressService';

export interface ProgramsToolbarCallbacks {
  onSaveAs: (programName: string) => Promise<void>;
  onOpenMyPrograms: () => Promise<StudentProgramRecord[]>;
  onLoadProgram: (program: StudentProgramRecord) => void;
  onDeleteProgram: (programId: string) => Promise<void>;
  onLoadStarter: () => void;
  onClearWorkspace: () => void;
}

/**
 * Compact Programs Toolbar above the Blockly workspace:
 * - Cloud sync status badge (Saved ✓, Saving..., or Offline)
 * - Save As button + friendly naming modal
 * - My Programs modal to load or delete saved programs for the current scene
 * - Quick Starter / Clear buttons & live block counter
 */
export class ProgramsToolbar {
  readonly element: HTMLElement;
  readonly modalsRoot: HTMLElement;

  private readonly syncBadgeEl: HTMLElement;
  private readonly blockCountEl: HTMLElement;
  private readonly saveAsModal: HTMLElement;
  private readonly saveAsInput: HTMLInputElement;
  private readonly saveAsError: HTMLElement;
  private readonly myProgramsModal: HTMLElement;
  private readonly programsListEl: HTMLElement;
  private readonly callbacks: ProgramsToolbarCallbacks;

  constructor(callbacks: ProgramsToolbarCallbacks) {
    this.callbacks = callbacks;

    this.element = document.createElement('div');
    this.element.className = 'programs-toolbar';
    this.element.innerHTML = `
      <div class="programs-toolbar-left">
        <span class="toolbar-brand">🧩 Code Blocks</span>
        <span class="block-count-pill">0 blocks</span>
        <span class="sync-badge saved" title="Cloud sync status">Saved ✓</span>
      </div>
      <div class="programs-toolbar-actions">
        <button type="button" class="btn-toolbar btn-save-as" title="Save program with a custom name">
          💾 Save As
        </button>
        <button type="button" class="btn-toolbar btn-my-programs" title="Open saved programs for this world">
          📂 My Programs
        </button>
        <button type="button" class="btn-toolbar btn-ghost btn-starter" title="Reset to starter blocks">
          ✨ Starter
        </button>
        <button type="button" class="btn-toolbar btn-ghost btn-clear" title="Clear all blocks">
          🗑️
        </button>
      </div>
    `;

    this.syncBadgeEl = this.element.querySelector('.sync-badge') as HTMLElement;
    this.blockCountEl = this.element.querySelector('.block-count-pill') as HTMLElement;

    // Modals container (mounted in App overlay root so it covers full screen cleanly)
    this.modalsRoot = document.createElement('div');

    // ---- Save As Modal ----
    this.saveAsModal = document.createElement('div');
    this.saveAsModal.className = 'modal-backdrop hidden';
    this.saveAsModal.innerHTML = `
      <div class="modal-dialog modal-compact" role="dialog" aria-modal="true" aria-label="Save Program As">
        <div class="modal-header">
          <h2 class="modal-title">💾 Save Your Program</h2>
          <button type="button" class="btn-icon-close btn-close-saveas" aria-label="Close">✕</button>
        </div>
        <form class="saveas-form">
          <label class="field-label">
            <span>Give your robot program a cool name!</span>
            <input
              type="text"
              class="field-input saveas-input"
              placeholder="e.g. Fast Mars Run"
              maxlength="48"
              required
            />
          </label>
          <div class="login-error saveas-error hidden"></div>
          <div class="modal-footer-actions">
            <button type="button" class="btn-secondary btn-cancel-saveas">Cancel</button>
            <button type="submit" class="btn-primary btn-confirm-saveas">Save Program</button>
          </div>
        </form>
      </div>
    `;
    this.modalsRoot.appendChild(this.saveAsModal);

    this.saveAsInput = this.saveAsModal.querySelector('.saveas-input') as HTMLInputElement;
    this.saveAsError = this.saveAsModal.querySelector('.saveas-error') as HTMLElement;

    // ---- My Programs Modal ----
    this.myProgramsModal = document.createElement('div');
    this.myProgramsModal.className = 'modal-backdrop hidden';
    this.myProgramsModal.innerHTML = `
      <div class="modal-dialog modal-programs" role="dialog" aria-modal="true" aria-label="My Saved Programs">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">📂 My Saved Programs</h2>
            <p class="modal-subtitle">Load or manage your programs for this world.</p>
          </div>
          <button type="button" class="btn-icon-close btn-close-programs" aria-label="Close">✕</button>
        </div>
        <div class="programs-list"></div>
      </div>
    `;
    this.modalsRoot.appendChild(this.myProgramsModal);

    this.programsListEl = this.myProgramsModal.querySelector('.programs-list') as HTMLElement;

    this.bindEvents();
  }

  private bindEvents(): void {
    const saveAsBtn = this.element.querySelector('.btn-save-as') as HTMLButtonElement;
    const myProgBtn = this.element.querySelector('.btn-my-programs') as HTMLButtonElement;
    const starterBtn = this.element.querySelector('.btn-starter') as HTMLButtonElement;
    const clearBtn = this.element.querySelector('.btn-clear') as HTMLButtonElement;

    saveAsBtn.addEventListener('click', () => {
      this.saveAsInput.value = '';
      this.saveAsError.classList.add('hidden');
      this.saveAsModal.classList.remove('hidden');
      this.saveAsInput.focus();
    });

    myProgBtn.addEventListener('click', async () => {
      this.myProgramsModal.classList.remove('hidden');
      await this.refreshProgramsList();
    });

    starterBtn.addEventListener('click', () => {
      this.callbacks.onLoadStarter();
    });

    clearBtn.addEventListener('click', () => {
      if (window.confirm('Clear all blocks in your workspace?')) {
        this.callbacks.onClearWorkspace();
      }
    });

    // Save As modal events
    const closeSaveAs = () => this.saveAsModal.classList.add('hidden');
    this.saveAsModal.querySelector('.btn-close-saveas')?.addEventListener('click', closeSaveAs);
    this.saveAsModal.querySelector('.btn-cancel-saveas')?.addEventListener('click', closeSaveAs);
    this.saveAsModal.addEventListener('click', (e) => {
      if (e.target === this.saveAsModal) closeSaveAs();
    });

    const saveAsForm = this.saveAsModal.querySelector('.saveas-form') as HTMLFormElement;
    saveAsForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = this.saveAsInput.value.trim();
      if (!name) {
        this.saveAsError.textContent = 'Please type a name for your program!';
        this.saveAsError.classList.remove('hidden');
        return;
      }
      const confirmBtn = this.saveAsModal.querySelector('.btn-confirm-saveas') as HTMLButtonElement;
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Saving...';
      try {
        await this.callbacks.onSaveAs(name);
        closeSaveAs();
      } catch (err) {
        this.saveAsError.textContent =
          err instanceof Error ? err.message : 'Could not save program.';
        this.saveAsError.classList.remove('hidden');
      } finally {
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'Save Program';
      }
    });

    // My Programs modal events
    const closePrograms = () => this.myProgramsModal.classList.add('hidden');
    this.myProgramsModal
      .querySelector('.btn-close-programs')
      ?.addEventListener('click', closePrograms);
    this.myProgramsModal.addEventListener('click', (e) => {
      if (e.target === this.myProgramsModal) closePrograms();
    });
  }

  private async refreshProgramsList(): Promise<void> {
    this.programsListEl.innerHTML = `<div class="programs-empty">⏳ Loading your programs...</div>`;
    try {
      const programs = await this.callbacks.onOpenMyPrograms();
      if (programs.length === 0) {
        this.programsListEl.innerHTML = `
          <div class="programs-empty">
            No saved programs yet for this world!<br/>
            Click <strong>💾 Save As</strong> to save your awesome robot code.
          </div>
        `;
        return;
      }

      this.programsListEl.innerHTML = '';
      for (const prog of programs) {
        const row = document.createElement('div');
        row.className = 'program-row';

        const updatedDate = new Date(prog.updated_at);
        const timeStr = Number.isNaN(updatedDate.getTime())
          ? ''
          : updatedDate.toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

        row.innerHTML = `
          <div class="program-row-info">
            <div class="program-row-title">
              <span>${escapeHtml(prog.program_name)}</span>
              ${prog.is_autosave ? '<span class="autosave-tag">Auto</span>' : ''}
            </div>
            <div class="program-row-time">Updated ${escapeHtml(timeStr)}</div>
          </div>
          <div class="program-row-actions">
            <button type="button" class="btn-program-load">Load</button>
            <button type="button" class="btn-program-delete" title="Delete program">🗑️</button>
          </div>
        `;

        row.querySelector('.btn-program-load')?.addEventListener('click', () => {
          this.callbacks.onLoadProgram(prog);
          this.myProgramsModal.classList.add('hidden');
        });

        row.querySelector('.btn-program-delete')?.addEventListener('click', async () => {
          if (window.confirm(`Delete "${prog.program_name}"?`)) {
            await this.callbacks.onDeleteProgram(prog.id);
            await this.refreshProgramsList();
          }
        });

        this.programsListEl.appendChild(row);
      }
    } catch {
      this.programsListEl.innerHTML = `
        <div class="programs-empty">Could not load saved programs right now. Check your connection!</div>
      `;
    }
  }

  setSyncStatus(status: SyncStatus): void {
    this.syncBadgeEl.className = `sync-badge ${status}`;
    if (status === 'saved') {
      this.syncBadgeEl.textContent = 'Saved ✓';
    } else if (status === 'saving') {
      this.syncBadgeEl.textContent = 'Saving...';
    } else {
      this.syncBadgeEl.textContent = 'Offline';
    }
  }

  setBlockCount(count: number): void {
    this.blockCountEl.textContent = `${count} ${count === 1 ? 'block' : 'blocks'}`;
  }
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
