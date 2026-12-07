import type { SceneId, WorldSceneConfig } from '../sim/types';
import { cyberParkScene } from './cyberPark';
import { marsCanyonScene } from './marsCanyon';
import { toyFactoryScene } from './toyFactory';

export const SCENE_LIST: WorldSceneConfig[] = [
  marsCanyonScene,
  toyFactoryScene,
  cyberParkScene,
];

export const SCENES_BY_ID: Record<SceneId, WorldSceneConfig> = {
  mars_canyon: marsCanyonScene,
  toy_factory: toyFactoryScene,
  cyber_park: cyberParkScene,
};

export function getSceneConfig(sceneId: SceneId): WorldSceneConfig {
  return SCENES_BY_ID[sceneId] ?? marsCanyonScene;
}
