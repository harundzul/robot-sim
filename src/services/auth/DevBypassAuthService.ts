import {
  type AuthResult,
  type AuthService,
  type AuthSession,
  type AuthStateChangeCallback,
  formatDisplayName,
  normalizeIdentifierToEmail,
} from './AuthService';

const DEV_SESSION_STORAGE_KEY = 'roboquest_dev_bypass_session_v1';
const DEFAULT_DEV_USER_ID = '00000000-0000-4000-8000-000000000001';

/**
 * Offline local-dev AuthService active ONLY when VITE_DEV_BYPASS_AUTH=true.
 * Lets developers test the entire simulator and localStorage progress flow
 * before Supabase keys are configured.
 */
export class DevBypassAuthService implements AuthService {
  private listeners = new Set<AuthStateChangeCallback>();
  private currentSession: AuthSession | null = null;

  constructor() {
    this.currentSession = this.readStoredSession();
    if (!this.currentSession) {
      this.currentSession = this.createSession('explorer');
      this.writeStoredSession(this.currentSession);
    }
  }

  private createSession(identifier: string): AuthSession {
    const email = normalizeIdentifierToEmail(identifier || 'explorer');
    return {
      user: {
        id: DEFAULT_DEV_USER_ID,
        email,
        displayName: formatDisplayName(email),
        isDevBypass: true,
      },
      accessToken: 'dev-bypass-token',
    };
  }

  private readStoredSession(): AuthSession | null {
    try {
      const raw = localStorage.getItem(DEV_SESSION_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AuthSession;
    } catch {
      return null;
    }
  }

  private writeStoredSession(session: AuthSession | null): void {
    try {
      if (session) {
        localStorage.setItem(DEV_SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(DEV_SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener(this.currentSession);
    }
  }

  async login(identifier: string, _password: string): Promise<AuthResult> {
    const cleaned = identifier.trim();
    if (!cleaned) {
      return {
        session: null,
        error: 'Please type a username (e.g., alex) to enter dev mode!',
      };
    }
    this.currentSession = this.createSession(cleaned);
    this.writeStoredSession(this.currentSession);
    this.notify();
    return { session: this.currentSession, error: null };
  }

  async logout(): Promise<void> {
    this.currentSession = null;
    this.writeStoredSession(null);
    this.notify();
  }

  async getSession(): Promise<AuthSession | null> {
    return this.currentSession;
  }

  onAuthStateChange(cb: AuthStateChangeCallback): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }
}
