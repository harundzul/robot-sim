export type SceneId = 'sandbox_arena' | 'mars_canyon' | 'toy_factory' | 'cyber_park';

export type WorkspaceJson = Record<string, unknown>;

export type SyncStatus = 'saved' | 'saving' | 'local' | 'offline';

export interface StudentProgressRecord {
  user_id: string;
  scene_id: SceneId;
  mission_id: string;
  stars: number; // 0..3
  best_block_count: number;
  completed: boolean;
  updated_at: string;
}

export interface StudentProgramRecord {
  id: string;
  user_id: string;
  scene_id: SceneId;
  program_name: string;
  workspace_json: WorkspaceJson;
  is_autosave: boolean;
  updated_at: string;
}

export interface SaveMissionResultInput {
  userId: string;
  sceneId: SceneId;
  missionId: string;
  stars: number;
  blockCount: number;
  completed: boolean;
}

export const AUTOSAVE_PROGRAM_NAME = 'Autosave';

/**
 * Clean backend-agnostic Progress & Blockly Storage interface.
 * - SupabaseProgressService is active when logged into Supabase.
 * - LocalStorageProgressService is the automatic fallback when VITE_DEV_BYPASS_AUTH=true.
 */
export interface ProgressService {
  readonly isCloudBacked: boolean;

  fetchAllProgress(userId: string): Promise<StudentProgressRecord[]>;

  /**
   * Upsert mission progress without ever downgrading a previously higher star rating
   * or replacing a better (lower) best_block_count.
   */
  upsertMissionProgress(input: SaveMissionResultInput): Promise<StudentProgressRecord>;

  loadAutosave(userId: string, sceneId: SceneId): Promise<StudentProgramRecord | null>;

  saveAutosave(
    userId: string,
    sceneId: SceneId,
    workspaceJson: WorkspaceJson,
  ): Promise<StudentProgramRecord>;

  listPrograms(userId: string, sceneId: SceneId): Promise<StudentProgramRecord[]>;

  saveNamedProgram(
    userId: string,
    sceneId: SceneId,
    programName: string,
    workspaceJson: WorkspaceJson,
  ): Promise<StudentProgramRecord>;

  deleteProgram(userId: string, sceneId: SceneId, programId: string): Promise<void>;
}

/**
 * Helper to merge new mission stats with an existing row while enforcing:
 * - stars never decrease
 * - completed never reverts from true to false
 * - best_block_count keeps the fewest positive blocks used
 */
export function mergeProgressValues(
  existing: StudentProgressRecord | null,
  input: SaveMissionResultInput,
): Omit<StudentProgressRecord, 'updated_at'> {
  const clampedStars = Math.max(0, Math.min(3, Math.round(input.stars)));
  const mergedStars = existing ? Math.max(existing.stars, clampedStars) : clampedStars;
  const mergedCompleted = existing ? existing.completed || input.completed : input.completed;

  const incomingBlocks = Math.max(0, Math.round(input.blockCount));
  let mergedBestBlocks = incomingBlocks;
  if (existing && existing.best_block_count > 0) {
    if (incomingBlocks > 0 && input.completed) {
      mergedBestBlocks = Math.min(existing.best_block_count, incomingBlocks);
    } else {
      mergedBestBlocks = existing.best_block_count;
    }
  }

  return {
    user_id: input.userId,
    scene_id: input.sceneId,
    mission_id: input.missionId,
    stars: mergedStars,
    best_block_count: mergedBestBlocks,
    completed: mergedCompleted,
  };
}
