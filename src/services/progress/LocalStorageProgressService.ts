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

const PROGRESS_KEY = 'roboquest_local_progress_v1';
const PROGRAMS_KEY = 'roboquest_local_programs_v1';

function generateLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Automatic localStorage fallback active when VITE_DEV_BYPASS_AUTH=true.
 * Mirrors the exact upsert and conflict semantics of SupabaseProgressService.
 */
export class LocalStorageProgressService implements ProgressService {
  readonly isCloudBacked = false;

  private readProgressStore(): StudentProgressRecord[] {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StudentProgressRecord[]) : [];
    } catch {
      return [];
    }
  }

  private writeProgressStore(rows: StudentProgressRecord[]): void {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(rows));
    } catch {
      // Ignore quota errors
    }
  }

  private readProgramsStore(): StudentProgramRecord[] {
    try {
      const raw = localStorage.getItem(PROGRAMS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as StudentProgramRecord[]) : [];
    } catch {
      return [];
    }
  }

  private writeProgramsStore(rows: StudentProgramRecord[]): void {
    try {
      localStorage.setItem(PROGRAMS_KEY, JSON.stringify(rows));
    } catch {
      // Ignore quota errors
    }
  }

  async fetchAllProgress(userId: string): Promise<StudentProgressRecord[]> {
    return this.readProgressStore().filter((row) => row.user_id === userId);
  }

  async upsertMissionProgress(input: SaveMissionResultInput): Promise<StudentProgressRecord> {
    const rows = this.readProgressStore();
    const index = rows.findIndex(
      (r) =>
        r.user_id === input.userId &&
        r.scene_id === input.sceneId &&
        r.mission_id === input.missionId,
    );

    const existing = index >= 0 ? rows[index] : null;
    const merged = mergeProgressValues(existing, input);
    const updated: StudentProgressRecord = {
      ...merged,
      updated_at: new Date().toISOString(),
    };

    if (index >= 0) {
      rows[index] = updated;
    } else {
      rows.push(updated);
    }

    this.writeProgressStore(rows);
    return updated;
  }

  async loadAutosave(userId: string, sceneId: SceneId): Promise<StudentProgramRecord | null> {
    const rows = this.readProgramsStore();
    return (
      rows.find(
        (r) =>
          r.user_id === userId &&
          r.scene_id === sceneId &&
          r.program_name === AUTOSAVE_PROGRAM_NAME,
      ) ?? null
    );
  }

  async saveAutosave(
    userId: string,
    sceneId: SceneId,
    workspaceJson: WorkspaceJson,
  ): Promise<StudentProgramRecord> {
    return this.upsertProgram(userId, sceneId, AUTOSAVE_PROGRAM_NAME, workspaceJson, true);
  }

  async listPrograms(userId: string, sceneId: SceneId): Promise<StudentProgramRecord[]> {
    return this.readProgramsStore()
      .filter((r) => r.user_id === userId && r.scene_id === sceneId)
      .sort((a, b) => {
        if (a.is_autosave !== b.is_autosave) return a.is_autosave ? -1 : 1;
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      });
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
    const rows = this.readProgramsStore().filter(
      (r) => !(r.id === programId && r.user_id === userId && r.scene_id === sceneId),
    );
    this.writeProgramsStore(rows);
  }

  private upsertProgram(
    userId: string,
    sceneId: SceneId,
    programName: string,
    workspaceJson: WorkspaceJson,
    isAutosave: boolean,
  ): StudentProgramRecord {
    const rows = this.readProgramsStore();
    const index = rows.findIndex(
      (r) =>
        r.user_id === userId && r.scene_id === sceneId && r.program_name === programName,
    );

    const record: StudentProgramRecord = {
      id: index >= 0 ? rows[index].id : generateLocalId(),
      user_id: userId,
      scene_id: sceneId,
      program_name: programName,
      workspace_json: workspaceJson,
      is_autosave: isAutosave,
      updated_at: new Date().toISOString(),
    };

    if (index >= 0) {
      rows[index] = record;
    } else {
      rows.push(record);
    }

    this.writeProgramsStore(rows);
    return record;
  }
}
