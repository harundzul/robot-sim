import type { SceneId, WorldSceneConfig } from '../sim/types';
import { cyberParkScene } from './cyberPark';
import { marsCanyonScene } from './marsCanyon';
import { sandboxArenaScene } from './sandboxArena';
import { toyFactoryScene } from './toyFactory';

export const SCENE_LIST: WorldSceneConfig[] = [
  sandboxArenaScene,
  marsCanyonScene,
  toyFactoryScene,
  cyberParkScene,
];

export const MISSION_SCENES: WorldSceneConfig[] = SCENE_LIST.filter((s) => !s.isSandbox);

export const SCENES_BY_ID: Record<SceneId, WorldSceneConfig> = {
  sandbox_arena: sandboxArenaScene,
  mars_canyon: marsCanyonScene,
  toy_factory: toyFactoryScene,
  cyber_park: cyberParkScene,
};

export function getSceneConfig(sceneId: SceneId): WorldSceneConfig {
  return SCENES_BY_ID[sceneId] ?? sandboxArenaScene;
}
