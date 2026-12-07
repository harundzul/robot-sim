import * as Blockly from 'blockly';

let blocksRegistered = false;

export const LED_COLOR_OPTIONS: Array<[string, string]> = [
  ['🩵 Sky Cyan', '#38bdf8'],
  ['🩷 Neon Pink', '#ec4899'],
  ['💚 Cyber Green', '#22c55e'],
  ['💛 Sunny Gold', '#facc15'],
  ['🧡 Mars Orange', '#f97316'],
  ['💜 Galaxy Purple', '#a855f7'],
  ['❤️ Turbo Red', '#ef4444'],
  ['🤍 Starlight White', '#f8fafc'],
];

/**
 * Registers all custom kid-friendly RoboQuest Blockly blocks once.
 */
export function registerRobotBlocks(): void {
  if (blocksRegistered) return;
  blocksRegistered = true;

  Blockly.defineBlocksWithJsonArray([
    // ==================== MOVEMENT ====================
    {
      type: 'robot_drive',
      message0: '🚀 Drive %1 by %2 cm',
      args0: [
        {
          type: 'field_dropdown',
          name: 'DIR',
          options: [
            ['forward', 'forward'],
            ['backward', 'backward'],
          ],
        },
        {
          type: 'input_value',
          name: 'DIST',
          check: 'Number',
        },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'movement_blocks',
      tooltip: 'Drive the robot straight forward or backward by a distance in centimeters.',
    },
    {
      type: 'robot_turn',
      message0: '🔄 Turn %1 by %2 degrees',
      args0: [
        {
          type: 'field_dropdown',
          name: 'DIR',
          options: [
            ['left', 'left'],
            ['right', 'right'],
          ],
        },
        {
          type: 'input_value',
          name: 'ANGLE',
          check: 'Number',
        },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'movement_blocks',
      tooltip: 'Spin the robot left or right in place by an angle in degrees.',
    },
    {
      type: 'robot_wheel_speeds',
      message0: '⚙️ Set wheels L: %1 %%  R: %2 %% for %3 s',
      args0: [
        {
          type: 'input_value',
          name: 'LEFT',
          check: 'Number',
        },
        {
          type: 'input_value',
          name: 'RIGHT',
          check: 'Number',
        },
        {
          type: 'input_value',
          name: 'SECS',
          check: 'Number',
        },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'movement_blocks',
      tooltip: 'Set Left and Right wheel speeds (-100% to 100%) to drive curves or spins!',
    },
    {
      type: 'robot_stop',
      message0: '🛑 Stop robot',
      previousStatement: null,
      nextStatement: null,
      style: 'movement_blocks',
      tooltip: 'Immediately stop both robot wheels.',
    },

    // ==================== SENSORS ====================
    {
      type: 'sensor_distance',
      message0: '📡 Distance ahead (cm)',
      output: 'Number',
      style: 'sensor_blocks',
      tooltip: 'Measures distance in centimeters from the front ultrasonic sensor to the nearest obstacle.',
    },
    {
      type: 'sensor_obstacle_closer',
      message0: '👀 Is obstacle closer than %1 cm?',
      args0: [
        {
          type: 'input_value',
          name: 'DIST',
          check: 'Number',
        },
      ],
      inputsInline: true,
      output: 'Boolean',
      style: 'sensor_blocks',
      tooltip: 'True if the ultrasonic sensor detects an obstacle closer than the given cm.',
    },
    {
      type: 'sensor_compare',
      message0: '%1 %2 %3',
      args0: [
        {
          type: 'input_value',
          name: 'A',
          check: 'Number',
        },
        {
          type: 'field_dropdown',
          name: 'OP',
          options: [
            ['<', 'LT'],
            ['≤', 'LTE'],
            ['>', 'GT'],
            ['≥', 'GTE'],
            ['=', 'EQ'],
          ],
        },
        {
          type: 'input_value',
          name: 'B',
          check: 'Number',
        },
      ],
      inputsInline: true,
      output: 'Boolean',
      style: 'sensor_blocks',
      tooltip: 'Compare two numbers (great for Distance ahead!).',
    },

    // ==================== CONTROL ====================
    {
      type: 'control_repeat',
      message0: '🔁 Repeat %1 times',
      args0: [
        {
          type: 'input_value',
          name: 'TIMES',
          check: 'Number',
        },
      ],
      message1: 'do %1',
      args1: [
        {
          type: 'input_statement',
          name: 'DO',
        },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'control_blocks',
      tooltip: 'Repeat the blocks inside a chosen number of times.',
    },
    {
      type: 'control_if_else',
      message0: '❓ If %1',
      args0: [
        {
          type: 'input_value',
          name: 'COND',
          check: 'Boolean',
        },
      ],
      message1: 'do %1',
      args1: [
        {
          type: 'input_statement',
          name: 'DO',
        },
      ],
      message2: 'else %1',
      args2: [
        {
          type: 'input_statement',
          name: 'ELSE',
        },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'control_blocks',
      tooltip: 'Check a sensor condition: run the first branch if true, or else the second branch.',
    },
    {
      type: 'control_if',
      message0: '❓ If %1',
      args0: [
        {
          type: 'input_value',
          name: 'COND',
          check: 'Boolean',
        },
      ],
      message1: 'do %1',
      args1: [
        {
          type: 'input_statement',
          name: 'DO',
        },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'control_blocks',
      tooltip: 'Run the blocks inside only when the condition is true.',
    },
    {
      type: 'control_wait',
      message0: '⏱️ Wait %1 seconds',
      args0: [
        {
          type: 'input_value',
          name: 'SECS',
          check: 'Number',
        },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'control_blocks',
      tooltip: 'Pause the robot in place for the given number of seconds.',
    },

    // ==================== FUN / LIGHTS ====================
    {
      type: 'fun_set_led',
      message0: '💡 Set LED color to %1',
      args0: [
        {
          type: 'field_dropdown',
          name: 'COLOR',
          options: LED_COLOR_OPTIONS,
        },
      ],
      previousStatement: null,
      nextStatement: null,
      style: 'fun_blocks',
      tooltip: 'Change the color of your robot beacon and glowing LED eyes!',
    },
    {
      type: 'fun_horn',
      message0: '📯 Play horn beep',
      previousStatement: null,
      nextStatement: null,
      style: 'fun_blocks',
      tooltip: 'Honk a cheerful robot horn beep!',
    },
  ]);
}

export function createKidFriendlyTheme(): Blockly.Theme {
  return Blockly.Theme.defineTheme('roboquest_theme', {
    name: 'roboquest_theme',
    base: Blockly.Themes.Zelos,
    blockStyles: {
      movement_blocks: {
        colourPrimary: '#3B82F6',
        colourSecondary: '#2563EB',
        colourTertiary: '#1D4ED8',
      },
      sensor_blocks: {
        colourPrimary: '#06B6D4',
        colourSecondary: '#0891B2',
        colourTertiary: '#0E7490',
      },
      control_blocks: {
        colourPrimary: '#F59E0B',
        colourSecondary: '#D97706',
        colourTertiary: '#B45309',
      },
      fun_blocks: {
        colourPrimary: '#A855F7',
        colourSecondary: '#9333EA',
        colourTertiary: '#7E22CE',
      },
      math_blocks: {
        colourPrimary: '#10B981',
        colourSecondary: '#059669',
        colourTertiary: '#047857',
      },
    },
    categoryStyles: {
      movement_category: { colour: '#3B82F6' },
      sensor_category: { colour: '#06B6D4' },
      control_category: { colour: '#F59E0B' },
      fun_category: { colour: '#A855F7' },
    },
    componentStyles: {
      workspaceBackgroundColour: '#F8FAFC',
      toolboxBackgroundColour: '#EEF2FF',
      toolboxForegroundColour: '#1E293B',
      flyoutBackgroundColour: '#F1F5F9',
      flyoutForegroundColour: '#334155',
      flyoutOpacity: 0.96,
      scrollbarColour: '#CBD5E1',
      insertionMarkerColour: '#6366F1',
      insertionMarkerOpacity: 0.45,
    },
    fontStyle: {
      family: 'Nunito, system-ui, sans-serif',
      weight: '700',
      size: 13,
    },
  });
}

export const ROBOT_TOOLBOX: Blockly.utils.toolbox.ToolboxDefinition = {
  kind: 'categoryToolbox',
  contents: [
    {
      kind: 'category',
      name: '🚀 Movement',
      categorystyle: 'movement_category',
      contents: [
        {
          kind: 'block',
          type: 'robot_drive',
          inputs: {
            DIST: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 200 },
              },
            },
          },
        },
        {
          kind: 'block',
          type: 'robot_turn',
          inputs: {
            ANGLE: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 90 },
              },
            },
          },
        },
        {
          kind: 'block',
          type: 'robot_wheel_speeds',
          inputs: {
            LEFT: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 70 },
              },
            },
            RIGHT: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 40 },
              },
            },
            SECS: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 1.5 },
              },
            },
          },
        },
        {
          kind: 'block',
          type: 'robot_stop',
        },
      ],
    },
    {
      kind: 'category',
      name: '📡 Sensors',
      categorystyle: 'sensor_category',
      contents: [
        {
          kind: 'block',
          type: 'sensor_obstacle_closer',
          inputs: {
            DIST: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 120 },
              },
            },
          },
        },
        {
          kind: 'block',
          type: 'sensor_distance',
        },
        {
          kind: 'block',
          type: 'sensor_compare',
          inputs: {
            A: {
              block: {
                type: 'sensor_distance',
              },
            },
            B: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 100 },
              },
            },
          },
        },
        {
          kind: 'block',
          type: 'math_number',
          fields: { NUM: 100 },
        },
      ],
    },
    {
      kind: 'category',
      name: '🔁 Control',
      categorystyle: 'control_category',
      contents: [
        {
          kind: 'block',
          type: 'control_repeat',
          inputs: {
            TIMES: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 3 },
              },
            },
          },
        },
        {
          kind: 'block',
          type: 'control_if_else',
          inputs: {
            COND: {
              block: {
                type: 'sensor_obstacle_closer',
                inputs: {
                  DIST: {
                    shadow: {
                      type: 'math_number',
                      fields: { NUM: 120 },
                    },
                  },
                },
              },
            },
          },
        },
        {
          kind: 'block',
          type: 'control_if',
          inputs: {
            COND: {
              block: {
                type: 'sensor_obstacle_closer',
                inputs: {
                  DIST: {
                    shadow: {
                      type: 'math_number',
                      fields: { NUM: 120 },
                    },
                  },
                },
              },
            },
          },
        },
        {
          kind: 'block',
          type: 'control_wait',
          inputs: {
            SECS: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 1 },
              },
            },
          },
        },
      ],
    },
    {
      kind: 'category',
      name: '✨ Fun / Lights',
      categorystyle: 'fun_category',
      contents: [
        {
          kind: 'block',
          type: 'fun_set_led',
        },
        {
          kind: 'block',
          type: 'fun_horn',
        },
      ],
    },
  ],
};
