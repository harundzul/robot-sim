import type { WorldSceneConfig } from '../sim/types';

export const toyFactoryScene: WorldSceneConfig = {
  id: 'toy_factory',
  name: 'Toy Factory Floor',
  subtitle: 'Roll onto color-coded pressure plates to open security gates, dodge crates, and deliver to the Shipping Bay!',
  difficulty: 'Builder',
  badgeColor: '#0EA5E9',
  cardGradient: 'linear-gradient(135deg, #0284c7 0%, #2563eb 52%, #7c3aed 100%)',
  arenaHalfSize: 6.4,
  startPose: {
    x: -4,
    z: 4,
    heading: 0, // Facing North (-Z)
  },
  mission: {
    missionId: 'mission_1',
    title: 'Security Gate Delivery',
    objective: 'Activate the Blue & Orange pressure plates to open the gates, grab 3 stars, and reach the Shipping Bay!',
    hint: 'Drive forward 600 cm to hit the Blue Plate and Star 1, then turn right 90° to cruise through the opened Blue Gate!',
    parBlockCount: 8,
  },
  obstacles: [
    // Flanking crate walls around Blue Gate at (-1.5, -2)
    { id: 'tf_wall_b1', x: -1.5, z: -4.7, width: 1.1, depth: 2.8, height: 1.5, kind: 'crate', color: 0xf59e0b },
    { id: 'tf_wall_b2', x: -1.5, z: 1.8, width: 1.1, depth: 4.8, height: 1.4, kind: 'crate', color: 0xfbbf24 },

    // Flanking crate walls around Orange Gate at (2.5, 1)
    { id: 'tf_wall_o1', x: 2.5, z: -2.0, width: 1.0, depth: 3.4, height: 1.45, kind: 'crate', color: 0xfb7185 },
    { id: 'tf_wall_o2', x: 2.5, z: 4.3, width: 1.0, depth: 3.8, height: 1.45, kind: 'crate', color: 0xf59e0b },

    // Decorative warehouse conveyor belts near North & South edges (out of main path)
    { id: 'tf_conv_north', x: 3.8, z: -5.3, width: 4.4, depth: 1.2, height: 0.5, kind: 'conveyor', color: 0x334155 },
    { id: 'tf_conv_south', x: -4.2, z: 5.5, width: 3.6, depth: 1.1, height: 0.5, kind: 'conveyor', color: 0x334155 },
  ],
  movingObstacles: [],
  pressurePlates: [
    {
      id: 'plate_blue',
      x: -4,
      z: 1,
      radius: 0.72,
      color: 0x38bdf8,
      gateId: 'gate_blue',
      label: 'Blue Security Gate',
    },
    {
      id: 'plate_orange',
      x: 1,
      z: 1,
      radius: 0.72,
      color: 0xf97316,
      gateId: 'gate_orange',
      label: 'Orange Security Gate',
    },
  ],
  gates: [
    {
      id: 'gate_blue',
      x: -1.5,
      z: -2,
      width: 0.36,
      depth: 2.7,
      height: 1.7,
      color: 0x38bdf8,
      openSlideAxis: 'y',
      openSlideDistance: 2.2,
    },
    {
      id: 'gate_orange',
      x: 2.5,
      z: 1,
      width: 0.36,
      depth: 2.7,
      height: 1.7,
      color: 0xf97316,
      openSlideAxis: 'y',
      openSlideDistance: 2.2,
    },
  ],
  boostPads: [],
  collectibles: [
    { id: 'tf_s1', x: -4, z: -2, kind: 'star', color: 0xfacc15 },
    { id: 'tf_s2', x: 1, z: -2, kind: 'star', color: 0xfacc15 },
    { id: 'tf_s3', x: 3.6, z: 1, kind: 'star', color: 0xfacc15 },
  ],
  goal: {
    x: 5,
    z: 1,
    radius: 1.05,
    kind: 'shipping_bay',
    label: 'Shipping Bay',
  },
  introCameraFrom: [-11.5, 12.0, 12.0],
  introCameraTo: [-4.0, 5.4, 9.2],
  starterWorkspace: {
    blocks: {
      languageVersion: 0,
      blocks: [
        {
          type: 'event_when_run',
          id: 'starter_tf_flag',
          x: 36,
          y: 36,
          next: {
            block: {
              type: 'robot_drive',
              id: 'starter_tf_drive1',
              fields: { DIR: 'forward' },
              inputs: {
                DIST: {
                  shadow: {
                    type: 'math_number',
                    fields: { NUM: 600 },
                  },
                },
              },
              next: {
                block: {
                  type: 'robot_turn',
                  id: 'starter_tf_turn1',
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
                      id: 'starter_tf_drive2',
                      fields: { DIR: 'forward' },
                      inputs: {
                        DIST: {
                          shadow: {
                            type: 'math_number',
                            fields: { NUM: 500 },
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
