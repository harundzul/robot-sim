import { isDevBypassAuthEnabled } from '../auth/supabaseClient';
import { LocalStorageProgressService } from './LocalStorageProgressService';
import type { ProgressService } from './ProgressService';
import { SupabaseProgressService } from './SupabaseProgressService';

export * from './ProgressService';
export { SupabaseProgressService } from './SupabaseProgressService';
export { LocalStorageProgressService } from './LocalStorageProgressService';

export function createProgressService(): ProgressService {
  if (isDevBypassAuthEnabled()) {
    return new LocalStorageProgressService();
  }
  return new SupabaseProgressService();
}
