import * as Blockly from 'blockly';

let blocksRegistered = false;
let scratchCategoryRegistered = false;

/**
 * Crisp Scratch-style GREEN FLAG inline SVG data URI for the Events hat block!
 */
export const GREEN_FLAG_SVG_URI =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="22" height="22">` +
      `<rect x="4" y="3" width="2.6" height="18" rx="1.3" fill="#14532D"/>` +
      `<path d="M6.4 4.2 C10 2.5, 14 6.2, 19.8 4.4 L19.8 13.6 C14 15.4, 10 11.7, 6.4 13.4 Z" fill="#22C55E" stroke="#15803D" stroke-width="1.3" stroke-linejoin="round"/>` +
      `</svg>`,
  );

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
 * Custom Scratch-style Blockly Toolbox Category:
 * Slim vertical rail with a vibrant colored circle on top and short label underneath,
 * giving students much more horizontal coding space!
 */
class ScratchToolboxCategory extends Blockly.ToolboxCategory {
  protected override createDom_(): HTMLDivElement {
    const dom = super.createDom_();
    dom.classList.add('scratch-toolbox-cat');
    return dom;
  }

  protected override createRowContentsContainer_(): HTMLDivElement {
    const container = document.createElement('div');
    container.className = 'scratch-cat-inner';
    return container;
  }

  protected override createIconDom_(): HTMLDivElement {
    const circle = document.createElement('div');
    circle.className = 'scratch-cat-circle';
    circle.style.backgroundColor = this.colour_;
    return circle;
  }

  protected override addColourBorder_(_colour: string): void {
    // We use the vibrant colored circle instead of a side border bar
  }

  override setSelected(isSelected: boolean): void {
    const row = this.rowDiv_;
    if (row) {
      row.classList.toggle('scratch-cat-selected', isSelected);
      row.style.backgroundColor = isSelected ? '#E0E7FF' : '';
    }
    Blockly.utils.aria.setState(
      this.htmlDiv_ as Element,
      Blockly.utils.aria.State.SELECTED,
      isSelected,
    );
  }
}

export function registerScratchToolboxCategory(): void {
  if (scratchCategoryRegistered) return;
  scratchCategoryRegistered = true;
  Blockly.registry.register(
    Blockly.registry.Type.TOOLBOX_ITEM,
    Blockly.ToolboxCategory.registrationName,
    ScratchToolboxCategory,
    true,
  );
}

/**
 * Registers all custom kid-friendly Scratch-inspired RoboQuest Blockly blocks once.
 */
export function registerRobotBlocks(): void {
  registerScratchToolboxCategory();
  if (blocksRegistered) return;
  blocksRegistered = true;

  Blockly.defineBlocksWithJsonArray([
    // ==================== EVENTS (Scratch Green Flag Hat!) ====================
    {
      type: 'event_when_run',
      message0: 'when %1 clicked',
      args0: [
        {
          type: 'field_image',
          src: GREEN_FLAG_SVG_URI,
          width: 22,
          height: 22,
          alt: 'Green Flag',
        },
      ],
      nextStatement: null,
      style: 'event_blocks',
      tooltip: 'Starts your robot program when you click the Green Flag Run button!',
    },

    // ==================== MOTION ====================
    {
      type: 'robot_drive',
      message0: 'drive %1 by %2 cm',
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
      message0: 'turn %1 by %2 degrees',
      args0: [
        {
          type: 'field_dropdown',
          name: 'DIR',
          options: [
            ['left ↺', 'left'],
            ['right ↻', 'right'],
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
      message0: 'set wheels L %1 %% R %2 %% for %3 s',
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
      message0: 'stop robot',
      previousStatement: null,
      nextStatement: null,
      style: 'movement_blocks',
      tooltip: 'Immediately stop both robot wheels.',
    },

    // ==================== SENSORS ====================
    {
      type: 'sensor_distance',
      message0: 'distance ahead (cm)',
      output: 'Number',
      style: 'sensor_blocks',
      tooltip: 'Measures distance in cm from the front ultrasonic sensor to the nearest wall or obstacle.',
    },
    {
      type: 'sensor_obstacle_closer',
      message0: 'obstacle closer than %1 cm?',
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
      tooltip: 'True when the front ultrasonic sensor sees an obstacle closer than the chosen cm.',
    },
    {
      type: 'sensor_path_clear',
      message0: 'path clear ahead (> %1 cm)?',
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
      tooltip: 'True when there is no obstacle within the given distance ahead.',
    },
    {
      type: 'sensor_stars_collected',
      message0: 'stars collected',
      output: 'Number',
      style: 'sensor_blocks',
      tooltip: 'How many stars or energy crystals your robot has collected so far.',
    },
    // Backwards-compatible alias for programs saved in v1
    {
      type: 'sensor_compare',
      message0: '%1 %2 %3',
      args0: [
        { type: 'input_value', name: 'A', check: 'Number' },
        {
          type: 'field_dropdown',
          name: 'OP',
          options: [
            ['<', 'LT'],
            ['≤', 'LTE'],
            ['>', 'GT'],
            ['≥', 'GTE'],
            ['=', 'EQ'],
            ['≠', 'NEQ'],
          ],
        },
        { type: 'input_value', name: 'B', check: 'Number' },
      ],
      inputsInline: true,
      output: 'Boolean',
      style: 'operator_blocks',
      tooltip: 'Compare two numbers.',
    },

    // ==================== CONTROL (Authentic Scratch phrasing!) ====================
    {
      type: 'control_forever',
      message0: 'forever',
      message1: '%1',
      args1: [
        {
          type: 'input_statement',
          name: 'DO',
        },
      ],
      previousStatement: null,
      style: 'control_blocks',
      tooltip: 'Repeats the blocks inside forever — great for wall following and sensor loops!',
    },
    {
      type: 'control_repeat',
      message0: 'repeat %1 times',
      args0: [
        {
          type: 'input_value',
          name: 'TIMES',
          check: 'Number',
        },
      ],
      message1: '%1',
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
      type: 'control_while',
      message0: 'repeat while %1',
      args0: [
        {
          type: 'input_value',
          name: 'COND',
          check: 'Boolean',
        },
      ],
      message1: '%1',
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
      tooltip: 'Keep repeating the blocks inside as long as the condition is TRUE!',
    },
    {
      type: 'control_repeat_until',
      message0: 'repeat until %1',
      args0: [
        {
          type: 'input_value',
          name: 'COND',
          check: 'Boolean',
        },
      ],
      message1: '%1',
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
      tooltip: 'Keep repeating the blocks inside until the condition becomes TRUE!',
    },
    {
      type: 'control_if',
      message0: 'if %1 then',
      args0: [
        {
          type: 'input_value',
          name: 'COND',
          check: 'Boolean',
        },
      ],
      message1: '%1',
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
      tooltip: 'If the condition is true, run the blocks underneath.',
    },
    {
      type: 'control_if_else',
      message0: 'if %1 then',
      args0: [
        {
          type: 'input_value',
          name: 'COND',
          check: 'Boolean',
        },
      ],
      message1: '%1',
      args1: [
        {
          type: 'input_statement',
          name: 'DO',
        },
      ],
      message2: 'else',
      message3: '%1',
      args3: [
        {
          type: 'input_statement',
          name: 'ELSE',
        },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'control_blocks',
      tooltip: 'If the condition is true, run the first blocks; otherwise run the else blocks.',
    },
    {
      type: 'control_wait',
      message0: 'wait %1 seconds',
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
    {
      type: 'control_wait_until',
      message0: 'wait until %1',
      args0: [
        {
          type: 'input_value',
          name: 'COND',
          check: 'Boolean',
        },
      ],
      inputsInline: true,
      previousStatement: null,
      nextStatement: null,
      style: 'control_blocks',
      tooltip: 'Pause the robot until the sensor condition becomes TRUE.',
    },

    // ==================== OPERATORS (Scratch Green!) ====================
    {
      type: 'op_compare',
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
            ['≠', 'NEQ'],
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
      style: 'operator_blocks',
      tooltip: 'Compare two numbers (e.g., distance ahead > 100).',
    },
    {
      type: 'op_math',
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
            ['+', 'ADD'],
            ['−', 'SUB'],
            ['×', 'MUL'],
            ['÷', 'DIV'],
          ],
        },
        {
          type: 'input_value',
          name: 'B',
          check: 'Number',
        },
      ],
      inputsInline: true,
      output: 'Number',
      style: 'operator_blocks',
      tooltip: 'Add, subtract, multiply, or divide two numbers.',
    },
    {
      type: 'op_logic_and_or',
      message0: '%1 %2 %3',
      args0: [
        {
          type: 'input_value',
          name: 'A',
          check: 'Boolean',
        },
        {
          type: 'field_dropdown',
          name: 'OP',
          options: [
            ['and', 'AND'],
            ['or', 'OR'],
          ],
        },
        {
          type: 'input_value',
          name: 'B',
          check: 'Boolean',
        },
      ],
      inputsInline: true,
      output: 'Boolean',
      style: 'operator_blocks',
      tooltip: 'Combine two true/false conditions with AND or OR.',
    },
    {
      type: 'op_logic_not',
      message0: 'not %1',
      args0: [
        {
          type: 'input_value',
          name: 'A',
          check: 'Boolean',
        },
      ],
      inputsInline: true,
      output: 'Boolean',
      style: 'operator_blocks',
      tooltip: 'Flips true to false, or false to true!',
    },
    {
      type: 'op_random',
      message0: 'pick random %1 to %2',
      args0: [
        {
          type: 'input_value',
          name: 'MIN',
          check: 'Number',
        },
        {
          type: 'input_value',
          name: 'MAX',
          check: 'Number',
        },
      ],
      inputsInline: true,
      output: 'Number',
      style: 'operator_blocks',
      tooltip: 'Picks a random whole number between the two values.',
    },

    // ==================== LIGHTS / FUN ====================
    {
      type: 'fun_set_led',
      message0: 'set LED color to %1',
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
      message0: 'play horn beep',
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
      event_blocks: {
        colourPrimary: '#FACC15',
        colourSecondary: '#EAB308',
        colourTertiary: '#CA8A04',
        hat: 'cap',
      },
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
      operator_blocks: {
        colourPrimary: '#10B981',
        colourSecondary: '#059669',
        colourTertiary: '#047857',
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
      event_category: { colour: '#FACC15' },
      movement_category: { colour: '#3B82F6' },
      sensor_category: { colour: '#06B6D4' },
      control_category: { colour: '#F59E0B' },
      operator_category: { colour: '#10B981' },
      fun_category: { colour: '#A855F7' },
    },
    componentStyles: {
      workspaceBackgroundColour: '#F8FAFC',
      toolboxBackgroundColour: '#FFFFFF',
      toolboxForegroundColour: '#334155',
      flyoutBackgroundColour: '#F1F5F9',
      flyoutForegroundColour: '#334155',
      flyoutOpacity: 0.96,
      scrollbarColour: '#94A3B8',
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
      name: 'Events',
      categorystyle: 'event_category',
      contents: [
        {
          kind: 'block',
          type: 'event_when_run',
        },
      ],
    },
    {
      kind: 'category',
      name: 'Motion',
      categorystyle: 'movement_category',
      contents: [
        {
          kind: 'block',
          type: 'robot_drive',
          inputs: {
            DIST: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 100 },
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
      name: 'Control',
      categorystyle: 'control_category',
      contents: [
        {
          kind: 'block',
          type: 'control_forever',
        },
        {
          kind: 'block',
          type: 'control_repeat',
          inputs: {
            TIMES: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 4 },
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
                      fields: { NUM: 100 },
                    },
                  },
                },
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
                      fields: { NUM: 100 },
                    },
                  },
                },
              },
            },
          },
        },
        {
          kind: 'block',
          type: 'control_while',
          inputs: {
            COND: {
              block: {
                type: 'sensor_path_clear',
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
          },
        },
        {
          kind: 'block',
          type: 'control_repeat_until',
          inputs: {
            COND: {
              block: {
                type: 'sensor_obstacle_closer',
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
        {
          kind: 'block',
          type: 'control_wait_until',
          inputs: {
            COND: {
              block: {
                type: 'sensor_path_clear',
                inputs: {
                  DIST: {
                    shadow: {
                      type: 'math_number',
                      fields: { NUM: 200 },
                    },
                  },
                },
              },
            },
          },
        },
      ],
    },
    {
      kind: 'category',
      name: 'Sensors',
      categorystyle: 'sensor_category',
      contents: [
        {
          kind: 'block',
          type: 'sensor_distance',
        },
        {
          kind: 'block',
          type: 'sensor_obstacle_closer',
          inputs: {
            DIST: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 100 },
              },
            },
          },
        },
        {
          kind: 'block',
          type: 'sensor_path_clear',
          inputs: {
            DIST: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 100 },
              },
            },
          },
        },
        {
          kind: 'block',
          type: 'sensor_stars_collected',
        },
      ],
    },
    {
      kind: 'category',
      name: 'Operators',
      categorystyle: 'operator_category',
      contents: [
        {
          kind: 'block',
          type: 'op_compare',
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
          type: 'op_math',
          inputs: {
            A: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 100 },
              },
            },
            B: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 50 },
              },
            },
          },
        },
        {
          kind: 'block',
          type: 'op_logic_and_or',
        },
        {
          kind: 'block',
          type: 'op_logic_not',
        },
        {
          kind: 'block',
          type: 'op_random',
          inputs: {
            MIN: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 50 },
              },
            },
            MAX: {
              shadow: {
                type: 'math_number',
                fields: { NUM: 200 },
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
      name: 'Lights',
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
