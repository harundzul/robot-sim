export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  isDevBypass?: boolean;
}

export interface AuthSession {
  user: AuthUser;
  accessToken?: string;
}

export interface AuthResult {
  session: AuthSession | null;
  error: string | null;
}

export type AuthStateChangeCallback = (session: AuthSession | null) => void;

/**
 * Clean backend-agnostic Authentication interface.
 * Swap SupabaseAuthService for a custom self-hosted API implementation
 * without changing any UI, Blockly, or simulator code.
 */
export interface AuthService {
  login(identifier: string, password: string): Promise<AuthResult>;
  logout(): Promise<void>;
  getSession(): Promise<AuthSession | null>;
  onAuthStateChange(cb: AuthStateChangeCallback): () => void;
}

export const STUDENT_EMAIL_DOMAIN = 'students.local';

/**
 * Email-or-Username Login Rule:
 * - Trim and lowercase input.
 * - If it contains '@', use it directly as an email address.
 * - Otherwise, map it to `${identifier}@students.local`.
 */
export function normalizeIdentifierToEmail(identifier: string): string {
  const cleaned = identifier.trim().toLowerCase();
  if (!cleaned) return '';
  if (cleaned.includes('@')) {
    return cleaned;
  }
  return `${cleaned}@${STUDENT_EMAIL_DOMAIN}`;
}

/**
 * Derive a friendly display name for the HUD:
 * - Strip '@students.local' if present.
 * - Otherwise show the portion before '@' for real email addresses.
 */
export function formatDisplayName(email: string): string {
  const cleaned = email.trim();
  if (!cleaned) return 'Explorer';
  const suffix = `@${STUDENT_EMAIL_DOMAIN}`;
  if (cleaned.toLowerCase().endsWith(suffix)) {
    return cleaned.slice(0, cleaned.length - suffix.length) || 'Explorer';
  }
  const atIndex = cleaned.indexOf('@');
  if (atIndex > 0) {
    return cleaned.slice(0, atIndex);
  }
  return cleaned;
}

/**
 * Map raw authentication errors to friendly, kid-safe messages.
 */
export function mapAuthErrorToKidMessage(rawMessage?: string | null): string {
  const msg = (rawMessage ?? '').toLowerCase();

  if (
    msg.includes('invalid login credentials') ||
    msg.includes('invalid_credentials') ||
    msg.includes('invalid email or password') ||
    msg.includes('wrong password')
  ) {
    return 'Wrong username or password. Please check with your teacher!';
  }

  if (msg.includes('email not confirmed')) {
    return 'Your account is waiting to be activated. Please ask your teacher!';
  }

  if (msg.includes('too many requests') || msg.includes('rate limit')) {
    return 'Whoa, slow down! Too many tries. Wait a moment and try again.';
  }

  if (
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('timeout')
  ) {
    return 'Could not reach the robot lab server. Check your internet connection and try again!';
  }

  if (msg.includes('supabase is not configured')) {
    return 'Robot lab login is not set up yet. Ask your teacher or admin to configure the server keys.';
  }

  return 'Oops! Something went wrong signing in. Please ask your teacher for help.';
}
