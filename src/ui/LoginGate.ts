export interface LoginGateProps {
  isDevBypass: boolean;
  onSubmit: (identifier: string, password: string) => Promise<string | null>;
}

/**
 * Playful, kid-friendly Customer-Only Login Gate.
 * Contains Username/Email and Password inputs ONLY — no Sign Up or Forgot Password links.
 */
export class LoginGate {
  readonly element: HTMLElement;
  private readonly form: HTMLFormElement;
  private readonly identifierInput: HTMLInputElement;
  private readonly passwordInput: HTMLInputElement;
  private readonly submitBtn: HTMLButtonElement;
  private readonly errorBox: HTMLElement;

  constructor(props: LoginGateProps) {
    this.element = document.createElement('div');
    this.element.className = 'login-gate';

    this.element.innerHTML = `
      <div class="login-bg-shapes" aria-hidden="true">
        <div class="bg-orb orb-1"></div>
        <div class="bg-orb orb-2"></div>
        <div class="bg-orb orb-3"></div>
      </div>

      <div class="login-card">
        <div class="login-mascot" aria-hidden="true">
          <svg viewBox="0 0 120 120" width="96" height="96">
            <rect x="56" y="10" width="8" height="18" rx="4" fill="#F59E0B"/>
            <circle cx="60" cy="10" r="8" fill="#FBBF24"/>
            <rect x="20" y="28" width="80" height="62" rx="20" fill="#3B82F6"/>
            <rect x="28" y="36" width="64" height="46" rx="14" fill="#F8FAFC"/>
            <rect x="34" y="44" width="52" height="24" rx="10" fill="#1E293B"/>
            <circle cx="48" cy="56" r="6.5" fill="#22D3EE"/>
            <circle cx="72" cy="56" r="6.5" fill="#22D3EE"/>
            <path d="M51 74 Q60 80 69 74" stroke="#3B82F6" stroke-width="4" stroke-linecap="round" fill="none"/>
            <rect x="10" y="48" width="10" height="26" rx="5" fill="#1E293B"/>
            <rect x="100" y="48" width="10" height="26" rx="5" fill="#1E293B"/>
            <rect x="28" y="92" width="20" height="14" rx="6" fill="#1E293B"/>
            <rect x="72" y="92" width="20" height="14" rx="6" fill="#1E293B"/>
          </svg>
        </div>

        <h1 class="login-title">RoboQuest 3D</h1>
        <p class="login-subtitle">Code your 3D robot &amp; explore awesome worlds!</p>

        ${
          props.isDevBypass
            ? `<div class="dev-bypass-banner">🛠️ Local Dev Mode — Type any username to test offline</div>`
            : ''
        }

        <form class="login-form" novalidate>
          <label class="field-label">
            <span>Username or Email</span>
            <input
              type="text"
              name="identifier"
              class="field-input"
              placeholder="e.g. alex"
              autocomplete="username"
              required
            />
          </label>

          <label class="field-label">
            <span>Password</span>
            <input
              type="password"
              name="password"
              class="field-input"
              placeholder="Enter your secret password"
              autocomplete="current-password"
              required
            />
          </label>

          <div class="login-error hidden" role="alert"></div>

          <button type="submit" class="btn-primary login-submit">
            🚀 Launch Robot Lab!
          </button>
        </form>

        <p class="login-teacher-note">
          Need help signing in? Ask your teacher for your student login!
        </p>
      </div>
    `;

    this.form = this.element.querySelector('.login-form') as HTMLFormElement;
    this.identifierInput = this.element.querySelector('input[name="identifier"]') as HTMLInputElement;
    this.passwordInput = this.element.querySelector('input[name="password"]') as HTMLInputElement;
    this.submitBtn = this.element.querySelector('.login-submit') as HTMLButtonElement;
    this.errorBox = this.element.querySelector('.login-error') as HTMLElement;

    this.form.addEventListener('submit', async (e) => {
      e.preventDefault();
      this.setError(null);
      this.setLoading(true);
      try {
        const err = await props.onSubmit(
          this.identifierInput.value,
          this.passwordInput.value,
        );
        if (err) {
          this.setError(err);
        }
      } finally {
        this.setLoading(false);
      }
    });
  }

  private setError(message: string | null): void {
    if (!message) {
      this.errorBox.textContent = '';
      this.errorBox.classList.add('hidden');
    } else {
      this.errorBox.textContent = message;
      this.errorBox.classList.remove('hidden');
    }
  }

  private setLoading(loading: boolean): void {
    this.submitBtn.disabled = loading;
    this.submitBtn.textContent = loading ? '⏳ Starting Robot Lab...' : '🚀 Launch Robot Lab!';
  }

  focus(): void {
    this.identifierInput.focus();
  }
}
