import type { AuthService } from './AuthService';
import { DevBypassAuthService } from './DevBypassAuthService';
import { SupabaseAuthService } from './SupabaseAuthService';
import { isDevBypassAuthEnabled } from './supabaseClient';

export * from './AuthService';
export { isDevBypassAuthEnabled, isSupabaseConfigured, getSupabaseClient } from './supabaseClient';
export { SupabaseAuthService } from './SupabaseAuthService';
export { DevBypassAuthService } from './DevBypassAuthService';

export function createAuthService(): AuthService {
  if (isDevBypassAuthEnabled()) {
    return new DevBypassAuthService();
  }
  return new SupabaseAuthService();
}
