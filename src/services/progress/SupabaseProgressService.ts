import { getSupabaseClient } from '../auth/supabaseClient';
import {
  AUTOSAVE_PROGRAM_NAME,
  type ProgressService,
  type SaveMissionResultInput,
  type SceneId,
  type StudentProgramRecord,
  type StudentProgressRecord,
  type WorkspaceJson,
  mergeProgressValues,
} from './ProgressService';

export class SupabaseProgressService implements ProgressService {
  readonly isCloudBacked = true;

  async fetchAllProgress(userId: string): Promise<StudentProgressRecord[]> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('student_progress')
      .select('user_id, scene_id, mission_id, stars, best_block_count, completed, updated_at')
      .eq('user_id', userId);

    if (error) {
      throw new Error(`Failed to fetch progress: ${error.message}`);
    }

    return (data ?? []) as StudentProgressRecord[];
  }

  async upsertMissionProgress(input: SaveMissionResultInput): Promise<StudentProgressRecord> {
    const supabase = getSupabaseClient();

    // Read existing progress first so we never downgrade a higher star rating or better block count
    const { data: existingRow } = await supabase
      .from('student_progress')
      .select('user_id, scene_id, mission_id, stars, best_block_count, completed, updated_at')
      .eq('user_id', input.userId)
      .eq('scene_id', input.sceneId)
      .eq('mission_id', input.missionId)
      .maybeSingle();

    const merged = mergeProgressValues(
      (existingRow as StudentProgressRecord | null) ?? null,
      input,
    );

    const payload = {
      ...merged,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('student_progress')
      .upsert(payload, {
        onConflict: 'user_id,scene_id,mission_id',
      })
      .select('user_id, scene_id, mission_id, stars, best_block_count, completed, updated_at')
      .single();

    if (error) {
      throw new Error(`Failed to save progress: ${error.message}`);
    }

    return data as StudentProgressRecord;
  }

  async loadAutosave(userId: string, sceneId: SceneId): Promise<StudentProgramRecord | null> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('student_programs')
      .select('id, user_id, scene_id, program_name, workspace_json, is_autosave, updated_at')
      .eq('user_id', userId)
      .eq('scene_id', sceneId)
      .eq('program_name', AUTOSAVE_PROGRAM_NAME)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to load autosave: ${error.message}`);
    }

    return (data as StudentProgramRecord | null) ?? null;
  }

  async saveAutosave(
    userId: string,
    sceneId: SceneId,
    workspaceJson: WorkspaceJson,
  ): Promise<StudentProgramRecord> {
    return this.upsertProgram(userId, sceneId, AUTOSAVE_PROGRAM_NAME, workspaceJson, true);
  }

  async listPrograms(userId: string, sceneId: SceneId): Promise<StudentProgramRecord[]> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('student_programs')
      .select('id, user_id, scene_id, program_name, workspace_json, is_autosave, updated_at')
      .eq('user_id', userId)
      .eq('scene_id', sceneId)
      .order('is_autosave', { ascending: false })
      .order('updated_at', { ascending: false });

    if (error) {
      throw new Error(`Failed to list programs: ${error.message}`);
    }

    return (data ?? []) as StudentProgramRecord[];
  }

  async saveNamedProgram(
    userId: string,
    sceneId: SceneId,
    programName: string,
    workspaceJson: WorkspaceJson,
  ): Promise<StudentProgramRecord> {
    const cleaned = programName.trim();
    if (!cleaned) {
      throw new Error('Program name cannot be empty.');
    }
    const isAutosave = cleaned.toLowerCase() === AUTOSAVE_PROGRAM_NAME.toLowerCase();
    return this.upsertProgram(
      userId,
      sceneId,
      isAutosave ? AUTOSAVE_PROGRAM_NAME : cleaned,
      workspaceJson,
      isAutosave,
    );
  }

  async deleteProgram(userId: string, sceneId: SceneId, programId: string): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from('student_programs')
      .delete()
      .eq('id', programId)
      .eq('user_id', userId)
      .eq('scene_id', sceneId);

    if (error) {
      throw new Error(`Failed to delete program: ${error.message}`);
    }
  }

  private async upsertProgram(
    userId: string,
    sceneId: SceneId,
    programName: string,
    workspaceJson: WorkspaceJson,
    isAutosave: boolean,
  ): Promise<StudentProgramRecord> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('student_programs')
      .upsert(
        {
          user_id: userId,
          scene_id: sceneId,
          program_name: programName,
          workspace_json: workspaceJson,
          is_autosave: isAutosave,
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: 'user_id,scene_id,program_name',
        },
      )
      .select('id, user_id, scene_id, program_name, workspace_json, is_autosave, updated_at')
      .single();

    if (error) {
      throw new Error(`Failed to save program: ${error.message}`);
    }

    return data as StudentProgramRecord;
  }
}
