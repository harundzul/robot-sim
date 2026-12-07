import type { WorldSceneConfig } from '../sim/types';

export const marsCanyonScene: WorldSceneConfig = {
  id: 'mars_canyon',
  name: 'Mars Explorer Canyon',
  subtitle: 'Navigate red Martian craters, collect glowing energy crystals, and dock on the landing pad!',
  difficulty: 'Explorer',
  badgeColor: '#F97316',
  cardGradient: 'linear-gradient(135deg, #c2410c 0%, #ea580c 48%, #f59e0b 100%)',
  arenaHalfSize: 6.4,
  startPose: {
    x: -4,
    z: 4,
    heading: 0, // Facing North (-Z)
  },
  mission: {
    missionId: 'mission_1',
    title: 'Crystal Recovery Run',
    objective: 'Collect all 3 glowing energy crystals and reach the Mars Landing Pad!',
    hint: 'Grid lines are 100 cm apart! Try driving forward 300 cm to the first crystal, then turn right 90°.',
    parBlockCount: 8,
  },
  obstacles: [
    // Boulders & Martian mesa formations framing a clean, fun canyon route
    { id: 'mars_rock_1', x: -4.0, z: -1.7, width: 1.5, depth: 1.4, height: 1.35, kind: 'rock', color: 0x9a3412 },
    { id: 'mars_mesa_1', x: 2.7, z: 1.3, width: 1.9, depth: 1.8, height: 1.9, kind: 'mesa', color: 0xb45309 },
    { id: 'mars_rock_2', x: -2.1, z: -3.9, width: 1.4, depth: 1.4, height: 1.15, kind: 'rock', color: 0x7c2d12 },
    { id: 'mars_mesa_2', x: 3.9, z: 3.9, width: 2.1, depth: 1.9, height: 2.1, kind: 'mesa', color: 0x9a3412 },
    { id: 'mars_rock_3', x: -1.3, z: 4.1, width: 1.3, depth: 1.2, height: 1.0, kind: 'rock', color: 0xb45309 },
  ],
  movingObstacles: [],
  pressurePlates: [],
  gates: [],
  boostPads: [],
  collectibles: [
    { id: 'mars_c1', x: -4, z: 1, kind: 'crystal', color: 0x38bdf8 },
    { id: 'mars_c2', x: 0, z: 1, kind: 'crystal', color: 0x22d3ee },
    { id: 'mars_c3', x: 0, z: -3, kind: 'crystal', color: 0xfacc15 },
  ],
  goal: {
    x: 4,
    z: -3,
    radius: 1.05,
    kind: 'landing_pad',
    label: 'Mars Landing Pad',
  },
  introCameraFrom: [-11.5, 11.5, 13.0],
  introCameraTo: [-4.0, 5.2, 9.2],
  starterWorkspace: {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'event_when_run',
          id: 'starter_mars_flag',
          x: 36,
          y: 36,
          next: {
            block: {
              type: 'fun_set_led',
              id: 'starter_mars_led',
              fields: { COLOR: '#38bdf8' },
              next: {
                block: {
                  type: 'robot_drive',
                  id: 'starter_mars_drive1',
                  fields: { DIR: 'forward' },
                  inputs: {
                    DIST: {
                      shadow: {
                        type: 'math_number',
                        fields: { NUM: 300 },
                      },
                    },
                  },
                  next: {
                    block: {
                      type: 'robot_turn',
                      id: 'starter_mars_turn1',
                      fields: { DIR: 'right' },
                      inputs: {
                        ANGLE: {
                          shadow: {
                            type: 'math_number',
                            fields: { NUM: 90 },
                          },
                        },
                      },
                      next: {
                        block: {
                          type: 'robot_drive',
                          id: 'starter_mars_drive2',
                          fields: { DIR: 'forward' },
                          inputs: {
                            DIST: {
                              shadow: {
                                type: 'math_number',
                                fields: { NUM: 400 },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      ],
    },
  },
};
