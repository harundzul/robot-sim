import type { Session } from '@supabase/supabase-js';
import {
  type AuthResult,
  type AuthService,
  type AuthSession,
  type AuthStateChangeCallback,
  formatDisplayName,
  mapAuthErrorToKidMessage,
  normalizeIdentifierToEmail,
} from './AuthService';
import { getSupabaseClient } from './supabaseClient';

function toAuthSession(session: Session | null): AuthSession | null {
  if (!session?.user) return null;
  const email = session.user.email ?? '';
  return {
    user: {
      id: session.user.id,
      email,
      displayName: formatDisplayName(email),
      isDevBypass: false,
    },
    accessToken: session.access_token,
  };
}

export class SupabaseAuthService implements AuthService {
  async login(identifier: string, password: string): Promise<AuthResult> {
    const email = normalizeIdentifierToEmail(identifier);
    if (!email) {
      return {
        session: null,
        error: 'Please type your username or email first!',
      };
    }
    if (!password) {
      return {
        session: null,
        error: 'Please type your secret password!',
      };
    }

    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error || !data.session) {
        return {
          session: null,
          error: mapAuthErrorToKidMessage(error?.message),
        };
      }

      return {
        session: toAuthSession(data.session),
        error: null,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        session: null,
        error: mapAuthErrorToKidMessage(msg),
      };
    }
  }

  async logout(): Promise<void> {
    try {
      const supabase = getSupabaseClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore errors on signOut when offline
    }
  }

  async getSession(): Promise<AuthSession | null> {
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.auth.getSession();
      if (error) return null;
      return toAuthSession(data.session);
    } catch {
      return null;
    }
  }

  onAuthStateChange(cb: AuthStateChangeCallback): () => void {
    try {
      const supabase = getSupabaseClient();
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        cb(toAuthSession(session));
      });
      return () => subscription.unsubscribe();
    } catch {
      return () => {};
    }
  }
}
