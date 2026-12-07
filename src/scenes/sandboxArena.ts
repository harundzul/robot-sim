import type { WorldSceneConfig } from '../sim/types';

export const sandboxArenaScene: WorldSceneConfig = {
  id: 'sandbox_arena',
  name: 'Free Play Sandbox',
  subtitle: 'Wide-open training floor to explore every Movement, Loop, Sensor, Operator, and Lights block!',
  difficulty: 'Sandbox',
  badgeColor: '#10B981',
  cardGradient: 'linear-gradient(135deg, #059669 0%, #0ea5e9 55%, #6366f1 100%)',
  isSandbox: true,
  arenaHalfSize: 6.4,
  startPose: {
    x: 0,
    z: 0,
    heading: 0, // Center of arena, facing North (-Z)
  },
  mission: {
    missionId: 'sandbox_explore',
    title: 'Free Explore Lab',
    objective: 'Experiment freely! Test Movement, While Loops, Operators, LEDs, and aim at the Sensor Test Wall ahead!',
    hint: 'Try "Repeat while [Distance ahead (cm) > 100] -> Drive forward 25 cm" to watch your ultrasonic sensor stop right in front of the striped wall!',
    parBlockCount: 99,
  },
  obstacles: [
    // One clean Sensor Test Wall 400cm North so students can immediately test distance sensors,
    // while leaving almost the entire arena wide open for driving, turning, and loops!
    {
      id: 'sandbox_sensor_wall',
      x: 0,
      z: -4.4,
      width: 2.2,
      depth: 0.45,
      height: 1.15,
      kind: 'sensor_target',
      color: 0x0ea5e9,
    },
  ],
  movingObstacles: [],
  pressurePlates: [],
  gates: [],
  boostPads: [],
  collectibles: [],
  goal: null,
  introCameraFrom: [-9.5, 10.5, 11.5],
  introCameraTo: [0.0, 5.2, 6.2],
  starterWorkspace: {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'event_when_run',
          id: 'starter_sb_flag',
          x: 36,
          y: 36,
          next: {
            block: {
              type: 'fun_set_led',
              id: 'starter_sb_led',
              fields: { COLOR: '#22c55e' },
              next: {
                block: {
                  type: 'control_forever',
                  id: 'starter_sb_forever',
                  inputs: {
                    DO: {
                      block: {
                        type: 'control_if_else',
                        id: 'starter_sb_ifelse',
                        inputs: {
                          COND: {
                            block: {
                              type: 'sensor_obstacle_closer',
                              id: 'starter_sb_sensor',
                              inputs: {
                                DIST: {
                                  shadow: {
                                    type: 'math_number',
                                    fields: { NUM: 100 },
                                  },
                                },
                              },
                            },
                          },
                          DO: {
                            block: {
                              type: 'fun_set_led',
                              id: 'starter_sb_led_turn',
                              fields: { COLOR: '#facc15' },
                              next: {
                                block: {
                                  type: 'robot_turn',
                                  id: 'starter_sb_turn',
                                  fields: { DIR: 'right' },
                                  inputs: {
                                    ANGLE: {
                                      shadow: {
                                        type: 'math_number',
                                        fields: { NUM: 90 },
                                      },
                                    },
                                  },
                                },
                              },
                            },
                          },
                          ELSE: {
                            block: {
                              type: 'fun_set_led',
                              id: 'starter_sb_led_go',
                              fields: { COLOR: '#22c55e' },
                              next: {
                                block: {
                                  type: 'robot_drive',
                                  id: 'starter_sb_step',
                                  fields: { DIR: 'forward' },
                                  inputs: {
                                    DIST: {
                                      shadow: {
                                        type: 'math_number',
                                        fields: { NUM: 35 },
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
              },
            },
          },
        },
      ],
    },
  },
};
