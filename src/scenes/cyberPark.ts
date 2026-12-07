import type { WorldSceneConfig } from '../sim/types';

export const cyberParkScene: WorldSceneConfig = {
  id: 'cyber_park',
  name: 'Neon Cyber Park',
  subtitle: 'Ride glowing boost pads, outsmart patrolling hover drones with your distance sensor, and reach the Cyber Portal!',
  difficulty: 'Pro Coder',
  badgeColor: '#EC4899',
  cardGradient: 'linear-gradient(135deg, #312e81 0%, #7e22ce 50%, #db2777 100%)',
  arenaHalfSize: 6.4,
  startPose: {
    x: -4,
    z: 4,
    heading: 0, // Facing North (-Z)
  },
  mission: {
    missionId: 'mission_1',
    title: 'Neon Speed Circuit',
    objective: 'Dodge the patrolling cyber drones, ride the boost pads, collect 3 neon stars, and cross the Cyber Portal!',
    hint: 'Use Wait or "If obstacle closer than 140 cm" to time your run past the patrolling drones! Boost pads double your speed!',
    parBlockCount: 9,
  },
  obstacles: [
    // Inner neon park median structures framing the glowing U-track
    { id: 'cp_pylon_center', x: 0.0, z: 0.2, width: 2.2, depth: 2.2, height: 2.0, kind: 'pylon', color: 0x6366f1 },
    { id: 'cp_barrier_w', x: -1.3, z: 3.3, width: 1.2, depth: 1.4, height: 1.2, kind: 'pylon', color: 0xa855f7 },
    { id: 'cp_barrier_e', x: 1.3, z: 3.3, width: 1.2, depth: 1.4, height: 1.2, kind: 'pylon', color: 0xec4899 },
  ],
  movingObstacles: [
    // Patrol Drone 1 sweeps across the West highway at z = -2.0
    {
      id: 'drone_west',
      startX: -5.4,
      startZ: -2.0,
      endX: -0.6,
      endZ: -2.0,
      width: 0.85,
      depth: 0.7,
      height: 0.9,
      speed: 0.68,
      phaseOffset: 0.3,
      color: 0xf43f5e,
    },
    // Patrol Drone 2 sweeps vertically across the North highway at x = 2.0
    {
      id: 'drone_north',
      startX: 2.0,
      startZ: -5.4,
      endX: 2.0,
      endZ: -0.6,
      width: 0.7,
      depth: 0.85,
      height: 0.9,
      speed: 0.72,
      phaseOffset: 2.2,
      color: 0xf43f5e,
    },
  ],
  pressurePlates: [],
  gates: [],
  boostPads: [
    {
      id: 'boost_west',
      x: -4,
      z: 2.0,
      width: 1.35,
      depth: 1.6,
      multiplier: 1.85,
      durationSec: 1.2,
      directionAngle: 0, // North
    },
    {
      id: 'boost_north',
      x: -1.5,
      z: -4,
      width: 1.6,
      depth: 1.35,
      multiplier: 1.85,
      durationSec: 1.2,
      directionAngle: -Math.PI / 2, // East
    },
  ],
  collectibles: [
    { id: 'cp_s1', x: -4, z: 0, kind: 'neon_star', color: 0x22d3ee },
    { id: 'cp_s2', x: 0, z: -4, kind: 'neon_star', color: 0xf472b6 },
    { id: 'cp_s3', x: 4, z: -1, kind: 'neon_star', color: 0xfacc15 },
  ],
  goal: {
    x: 4,
    z: 3,
    radius: 1.1,
    kind: 'cyber_portal',
    label: 'Cyber Finish Portal',
  },
  introCameraFrom: [-11.0, 11.5, 13.0],
  introCameraTo: [-4.0, 5.3, 9.2],
  starterWorkspace: {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'fun_set_led',
          id: 'starter_cp_led',
          x: 36,
          y: 36,
          fields: { COLOR: '#ec4899' },
          next: {
            block: {
              type: 'robot_drive',
              id: 'starter_cp_drive1',
              fields: { DIR: 'forward' },
              inputs: {
                DIST: {
                  shadow: {
                    type: 'math_number',
                    fields: { NUM: 400 },
                  },
                },
              },
              next: {
                block: {
                  type: 'control_if',
                  id: 'starter_cp_if',
                  inputs: {
                    COND: {
                      block: {
                        type: 'sensor_obstacle_closer',
                        id: 'starter_cp_sensor',
                        inputs: {
                          DIST: {
                            shadow: {
                              type: 'math_number',
                              fields: { NUM: 240 },
                            },
                          },
                        },
                      },
                    },
                    DO: {
                      block: {
                        type: 'control_wait',
                        id: 'starter_cp_wait',
                        inputs: {
                          SECS: {
                            shadow: {
                              type: 'math_number',
                              fields: { NUM: 1.5 },
                            },
                          },
                        },
                      },
                    },
                  },
                  next: {
                    block: {
                      type: 'robot_drive',
                      id: 'starter_cp_drive2',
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
      ],
    },
  },
};
