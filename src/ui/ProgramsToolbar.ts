import type {
  StudentProgramRecord,
  SyncStatus,
} from '../services/progress/ProgressService';

export interface ProgramsToolbarCallbacks {
  onOpenWorlds: () => void;
  onLogout: () => void;
  onRetrySync?: () => void;
  onSaveAs: (programName: string) => Promise<void>;
  onOpenMyPrograms: () => Promise<StudentProgramRecord[]>;
  onLoadProgram: (program: StudentProgramRecord) => void;
  onDeleteProgram: (programId: string) => Promise<void>;
  onLoadStarter: () => void;
  onClearWorkspace: () => void;
  onNameRequired?: () => void;
}

/**
 * Clean Scratch-style Top Bar holding Worlds, Editable Active Program Name + Save,
 * My Programs loader, Example/Clear, Save Status, and Student Account / Logout.
 */
export class ProgramsToolbar {
  readonly element: HTMLElement;
  readonly modalsRoot: HTMLElement;

  private readonly worldLabelEl: HTMLElement;
  private readonly programNameInput: HTMLInputElement;
  private readonly saveBtn: HTMLButtonElement;
  private readonly syncBadgeEl: HTMLElement;
  private readonly studentNameEl: HTMLElement;
  private readonly devTagEl: HTMLElement;

  private readonly myProgramsModal: HTMLElement;
  private readonly programsListEl: HTMLElement;
  private readonly callbacks: ProgramsToolbarCallbacks;

  constructor(callbacks: ProgramsToolbarCallbacks) {
    this.callbacks = callbacks;

    this.element = document.createElement('header');
    this.element.className = 'app-topbar';
    this.element.innerHTML = `
      <div class="topbar-left">
        <span class="topbar-brand">🤖 RoboQuest</span>

        <button type="button" class="btn-topbar btn-topbar-world" title="Switch Robot World">
          🌍 <span class="topbar-world-label">Free Play Sandbox</span> ▾
        </button>

        <div class="topbar-divider"></div>

        <form class="topbar-save-form" novalidate>
          <input
            type="text"
            class="topbar-program-input"
            placeholder="Program name..."
            maxlength="48"
            aria-label="Current program name"
            title="Type your program name here before clicking Save"
          />
          <button type="submit" class="btn-topbar btn-save-program" title="Save program under this name">
            💾 Save
          </button>
        </form>

        <div class="topbar-program-actions">
          <button type="button" class="btn-topbar btn-my-programs" title="Open saved programs for this world">
            📂 My Programs
          </button>
          <button type="button" class="btn-topbar btn-ghost btn-starter" title="Load starter example blocks">
            ✨ Example
          </button>
          <button type="button" class="btn-topbar btn-ghost btn-clear" title="Clear all blocks">
            Clear
          </button>
        </div>

        <button type="button" class="sync-badge saved" title="Your code automatically saves to your account">☁️ Saved</button>
      </div>

      <div class="topbar-right">
        <div class="topbar-student">
          <span class="student-avatar">🧑‍🚀</span>
          <span class="student-name">Explorer</span>
          <span class="dev-badge hidden">LOCAL</span>
          <button type="button" class="btn-logout" title="Log out">Logout</button>
        </div>
      </div>
    `;

    this.worldLabelEl = this.element.querySelector('.topbar-world-label') as HTMLElement;
    this.programNameInput = this.element.querySelector('.topbar-program-input') as HTMLInputElement;
    this.saveBtn = this.element.querySelector('.btn-save-program') as HTMLButtonElement;
    this.syncBadgeEl = this.element.querySelector('.sync-badge') as HTMLElement;
    this.studentNameEl = this.element.querySelector('.student-name') as HTMLElement;
    this.devTagEl = this.element.querySelector('.dev-badge') as HTMLElement;

    // Modals container
    this.modalsRoot = document.createElement('div');

    // ---- My Programs Modal ----
    this.myProgramsModal = document.createElement('div');
    this.myProgramsModal.className = 'modal-backdrop hidden';
    this.myProgramsModal.innerHTML = `
      <div class="modal-dialog modal-programs" role="dialog" aria-modal="true" aria-label="My Saved Programs">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">📂 My Saved Programs</h2>
            <p class="modal-subtitle">Load or manage your saved code for this world.</p>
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
    this.element
      .querySelector('.btn-topbar-world')
      ?.addEventListener('click', () => this.callbacks.onOpenWorlds());
    this.element
      .querySelector('.btn-logout')
      ?.addEventListener('click', () => this.callbacks.onLogout());
    this.syncBadgeEl.addEventListener('click', () => {
      this.callbacks.onRetrySync?.();
    });

    // Editable Program Name + Save submit
    const saveForm = this.element.querySelector('.topbar-save-form') as HTMLFormElement;
    saveForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = this.programNameInput.value.trim();
      if (!name) {
        this.programNameInput.classList.add('needs-name');
        this.programNameInput.focus();
        this.callbacks.onNameRequired?.();
        window.setTimeout(() => this.programNameInput.classList.remove('needs-name'), 1200);
        return;
      }

      this.saveBtn.disabled = true;
      this.saveBtn.textContent = 'Saving...';
      try {
        await this.callbacks.onSaveAs(name);
      } finally {
        this.saveBtn.disabled = false;
        this.saveBtn.textContent = '💾 Save';
      }
    });

    this.programNameInput.addEventListener('input', () => {
      this.programNameInput.classList.remove('needs-name');
    });

    const myProgBtn = this.element.querySelector('.btn-my-programs') as HTMLButtonElement;
    const starterBtn = this.element.querySelector('.btn-starter') as HTMLButtonElement;
    const clearBtn = this.element.querySelector('.btn-clear') as HTMLButtonElement;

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
            Type a name in the top bar and click <strong>💾 Save</strong>.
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
            <button type="button" class="btn-program-delete" title="Delete program">Delete</button>
          </div>
        `;

        row.querySelector('.btn-program-load')?.addEventListener('click', () => {
          this.setProgramName(prog.is_autosave ? '' : prog.program_name);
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

  setWorldName(name: string): void {
    this.worldLabelEl.textContent = name;
  }

  setProgramName(name: string): void {
    this.programNameInput.value = name;
  }

  setStudentInfo(displayName: string, isDevBypass = false): void {
    this.studentNameEl.textContent = displayName;
    this.devTagEl.classList.toggle('hidden', !isDevBypass);
  }

  setSyncStatus(status: SyncStatus, errorDetail?: string): void {
    this.syncBadgeEl.className = `sync-badge ${status}`;
    if (status === 'saved') {
      this.syncBadgeEl.textContent = '☁️ Saved';
      this.syncBadgeEl.title = 'Your code is safely saved to your cloud account.';
    } else if (status === 'saving') {
      this.syncBadgeEl.textContent = '☁️ Saving...';
      this.syncBadgeEl.title = 'Saving your blocks...';
    } else if (status === 'local') {
      this.syncBadgeEl.textContent = '💻 Saved Locally';
      this.syncBadgeEl.title = 'Local dev mode — saved in this browser.';
    } else {
      this.syncBadgeEl.textContent = '⚠️ Not Synced';
      this.syncBadgeEl.title = errorDetail
        ? `Cloud sync error: ${errorDetail} (click to retry)`
        : 'Could not reach the cloud server (click to retry).';
    }
  }
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
