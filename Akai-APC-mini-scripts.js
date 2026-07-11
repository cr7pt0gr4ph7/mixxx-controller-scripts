/// <reference path="lib/color-mapper-api.d.ts"/>
/// <reference path="lib/common-controller-scripts.js"/>
/// <reference path="lib/console-api.d.ts"/>
/// <reference path="lib/engine-api.d.ts"/>
/// <reference path="lib/midi-components-0.0.js"/>
/// <reference path="lib/midi-controller-api.d.ts"/>
/// <reference path="common-controller-actions-0.0.js"/>
/// <reference path="common-controller-bindings-0.0.js"/>
const NUM_FADERS = 9;
const NUM_GRID_ROWS = 8;
const NUM_GRID_COLS = 8;

const RGB_LED_BEHAVIOR = {
    Solid: {
        "10%": 0x90,
        "25%": 0x91,
        "50%": 0x92,
        "65%": 0x93,
        "75%": 0x94,
        "90%": 0x95,
        "100%": 0x96,
    },
    Pulse: {
        "1/16": 0x97,
        "1/8": 0x98,
        "1/4": 0x99,
        "1/2": 0x9A,
    },
    Blink: {
        "1/24": 0x9B,
        "1/16": 0x9C,
        "1/8": 0x9D,
        "1/4": 0x9E,
        "1/2": 0x9F
    },
};

const SINGLE_LED_BEHAVIOR = {
    Off: 0x00,
    On: 0x01,
    Blink: 0x02,
};

// The APC mini supports both a 7-bit color palette via standard messages
// as well as the full 24-bit RGB space via SysEx messages.
const RGB_COLOR_MAPPER = new ColorMapper({
    0x000000: 0,
    0x1E1E1E: 1,
    0x7F7F7F: 2,
    0xFFFFFF: 3,
    0xFF4C4C: 4,
    0xFF0000: 5,
    0x590000: 6,
    0x190000: 7,
    0xFFBD6C: 8,
    0xFF5400: 9,
    0x591D00: 0,
    0x271B00: 1,
    0xFFFF4C: 2,
    0xFFFF00: 3,
    0x595900: 4,
    0x191900: 5,
    0x88FF4C: 6,
    0x54FF00: 7,
    0x1D5900: 8,
    0x142B00: 9,
    0x4CFF4C: 0,
    0x00FF00: 1,
    0x005900: 2,
    0x001900: 3,
    0x4CFF5E: 4,
    0x00FF19: 5,
    0x00590D: 6,
    0x001902: 7,
    0x4CFF88: 8,
    0x00FF55: 9,
    0x00591D: 0,
    0x001F12: 1,
    0x4CFFB7: 2,
    0x00FF99: 3,
    0x005935: 4,
    0x001912: 5,
    0x4CC3FF: 6,
    0x00A9FF: 7,
    0x004152: 8,
    0x001019: 9,
    0x4C88FF: 0,
    0x0055FF: 1,
    0x001D59: 2,
    0x000819: 3,
    0x4C4CFF: 4,
    0x0000FF: 5,
    0x000059: 6,
    0x000019: 7,
    0x874CFF: 8,
    0x5400FF: 9,
    0x190064: 0,
    0x0F0030: 1,
    0xFF4CFF: 2,
    0xFF00FF: 3,
    0x590059: 4,
    0x190019: 5,
    0xFF4C87: 6,
    0xFF0054: 7,
    0x59001D: 8,
    0x220013: 9,
    0xFF1500: 0,
    0x993500: 1,
    0x795100: 2,
    0x436400: 3,
    0x033900: 4,
    0x005735: 5,
    0x00547F: 6,
    0x0000FF: 7,
    0x00454F: 8,
    0x2500CC: 9,
    0x7F7F7F: 0,
    0x202020: 1,
    0xFF0000: 2,
    0xBDFF2D: 3,
    0xAFED06: 4,
    0x64FF09: 5,
    0x108B00: 6,
    0x00FF87: 7,
    0x00A9FF: 8,
    0x002AFF: 9,
    0x3F00FF: 0,
    0x7A00FF: 1,
    0xB21A7D: 2,
    0x402100: 3,
    0xFF4A00: 4,
    0x88E106: 5,
    0x72FF15: 6,
    0x00FF00: 7,
    0x3BFF26: 8,
    0x59FF71: 9,
    0x38FFCC: 0,
    0x5B8AFF: 1,
    0x3151C6: 2,
    0x877FE9: 3,
    0xD31DFF: 4,
    0xFF005D: 5,
    0xFF7F00: 6,
    0xB9B000: 7,
    0x90FF00: 8,
    0x835D07: 9,
    0x392b00: 0,
    0x144C10: 1,
    0x0D5038: 2,
    0x15152A: 3,
    0x16205A: 4,
    0x693C1C: 5,
    0xA8000A: 6,
    0xDE513D: 7,
    0xD86A1C: 8,
    0xFFE126: 9,
    0x9EE12F: 0,
    0x67B50F: 1,
    0x1E1E30: 2,
    0xDCFF6B: 3,
    0x80FFBD: 4,

    0x9A99FF: 5,
    0x8E66FF: 6,
    0x404040: 7,
    0x757575: 8,
    0xE0FFFF: 9,
    0xA00000: 0,
    0x350000: 1,
    0x1AD000: 2,
    0x074200: 3,
    0xB9B000: 4,
    0x3F3100: 5,
    0xB35F00: 6,
    0x4B1502: 7
});

const HOTCUE_COLOR_MAPPER = new ColorMapper({
    0xC50A08: 72, // Red
    0x32BE44: 122, // Green
    0x42D4F4: 77 || 78 || 90, // Cyan
    0xF8D200: 126 || 13, // Yellow
    0x0044FF: 67 || 79, // Blue
    0xAF00CC: 49 || 69 || 53 || 67, // Violet
    0xFCA6D7: 57 || 56, // Pink
    0xF2F2FF: 3, // White
    0xFF8000: 9 || 60 // Orange
});

const BEAT_SIZES = {
    "512": "512",
    "256": "256",
    "128": "128",
    "64": "64",
    "32": "32",
    "16": "16",
    "8": "8",
    "4": "4",
    "2": "2",
    "1": "1",
    "1/2": "0.5",
    "1/4": "0.25",
    "1/8": "0.125",
    "1/16": "0.0625",
    "1/32": "0.03125",
}

/**
 * @template [T=unknown]
 * @param {T[]} array
 * @param {number} count
 * @returns {T[]}
 */
const sliceOrPad = function (array, count) {
    if (array.length === count) {
        return array;
    }
    let result = [...array];
    result.length = count;
    return result;
};

AkaiAPCMini = {};

//
// Generic components
//

// This should be a static property, so make it one
components.Button.types = components.Button.prototype.types;

AkaiAPCMini.VirtualButton = function (options) {
    components.Button.call(this, options);
};

AkaiAPCMini.VirtualButton.InMixin = {
    inSetValue: function (value) {
        this.setPressed(!!value);
    },
    inSetParameter: function (value) {
        this.setPressed(!!value);
    },
    inGetValue: function () {
        return this.isPressed() ? 1 : 0
    },
    inGetParameter: function () {
        return this.isPressed() ? 0 : 1;
    },
};

AkaiAPCMini.VirtualButton.OutMixin = {
    outSetValue: function (value) {
        this.setPressed(!!value);
    },
    outSetParameter: function (value) {
        this.setPressed(!!value);
    },
    outGetValue: function () {
        return this.isPressed() ? 0 : 1;
    },
    outGetParameter: function () {
        return this.isPressed() ? 0 : 1;
    },
};

AkaiAPCMini.VirtualButton.prototype = Object.assign(Object.create(components.Button.prototype), {
    pressed: false,
    isPressed: function () {
        return this.pressed;
    },
    setPressed: function (pressed) {
        this.pressed = !!pressed;
        this.output(this.outGetValue());
    },
});

Object.assign(AkaiAPCMini.VirtualButton.prototype, AkaiAPCMini.VirtualButton.InMixin);
Object.assign(AkaiAPCMini.VirtualButton.prototype, AkaiAPCMini.VirtualButton.OutMixin);

AkaiAPCMini.PadButton = class PadButton extends bindable.Pad {
    input(channel, control, value, status) {
        super.input(channel, control, value, status);
        this.output(value);
    }
};

AkaiAPCMini.GridButton = class GridButton extends AkaiAPCMini.PadButton {
    output(value) {
        // TODO: This is just here for demo purposes and can probably be removed
        if (value > 0) {
            midi.sendShortMsg(RGB_LED_BEHAVIOR.Solid["100%"], this.options.control, 1 + Math.floor(Math.random() * 126));
        } else {
            midi.sendShortMsg(RGB_LED_BEHAVIOR.Solid["100%"], this.options.control, 0);
        }
    }
};

AkaiAPCMini.RowButton = class RowButton extends AkaiAPCMini.PadButton {
    output(value) {
        // TODO: This is just here for demo purposes and can probably be removed
        if (value > 0) {
            midi.sendShortMsg(0x90, this.options.control, SINGLE_LED_BEHAVIOR.On);
        } else {
            midi.sendShortMsg(0x90, this.options.control, SINGLE_LED_BEHAVIOR.Off);
        }
    }
};

AkaiAPCMini.ColumnButton = class ColumnButton extends AkaiAPCMini.PadButton {
    output(value) {
        console.log("Column", value);
        // TODO: This is just here for demo purposes and can probably be removed
        if (value > 0) {
            midi.sendShortMsg(0x90, this.options.control, SINGLE_LED_BEHAVIOR.Blink);
        } else {
            midi.sendShortMsg(0x90, this.options.control, SINGLE_LED_BEHAVIOR.Off);
        }
    }
};

AkaiAPCMini.BeatLoopButton = class BeatloopButton extends components.Button {
    constructor(options) {
        super(options);
    }
};

AkaiAPCMini.HotcueButton = class HotcueButton extends components.HotcueButton {
    constructor(options) {
        super(options);
    }

    send(value) {
        if (this.midi === undefined || this.midi[0] === undefined || this.midi[1] === undefined) {
            return;
        }
        midi.sendShortMsg(this.getChannel(), this.midi[1], value);
    }

    getChannel() {
        const status = engine.getValue(this.group, this.outKey);
        if (status == 2) {
            return RGB_LED_BEHAVIOR.Pulse["1/4"];
        }
        return RGB_LED_BEHAVIOR.Solid["100%"];
    }
};

AkaiAPCMini.LoopModifyButton = class LoopModifyButton extends components.Button {
    constructor(options) {
        super(options);
        this.outKey = "loop_anchor";
    }

    shift() {
        this.inKey = "loop_anchor";
        this.invert = this.isHalve;
    }

    unshift() {
        this.inKey = this.isHalve ? "loop_halve" : "loop_double";
        this.invert = false;
    }

    inSetValue(value) {
        components.Button.prototype.inSetValue.call(this, this.invert ? (value > 0 ? 1 : 0) : value);
    }
};

//
// Decks
//

AkaiAPCMini.Deck = class Deck extends components.Deck {
    constructor(number) {
        super(number);

        // Number is the deck number as a 1-based index
        // Channel is the deck number as a 0-based index
        const deck = this;
        const channel = number - 1;
        const group = "[Channel" + number + "]";
        let d = controls.deck(number);

        this.hotcueButtons = [];
        for (let i = 0; i < 32; i++) {
            this.hotcueButtons[i] = new AkaiAPCMini.HotcueButton({
                group,
                number: i + 1,
                colorMapper: HOTCUE_COLOR_MAPPER
            });
        }

        this.playButton = new components.PlayButton({
            group,
        });

        this.loopButton = new components.LoopToggleButton({
            group,
        });

        this.loopHalveButton = new AkaiAPCMini.LoopModifyButton({
            group,
            isHalve: true,
        })

        this.loopDoubleButton = new AkaiAPCMini.LoopModifyButton({
            group,
            isHalve: false,
        });

        this.beatLoopButtons = [
            "8",
            "4",
            "2",
            "1"
        ].map(loopSize => new AkaiAPCMini.BeatLoopButton({
            group,
            loopSize,
        }));
    }

    getButtons(layout, count) {
        if (layout == "hotcues") {
            return sliceOrPad(this.hotcueButtons, count);
        }
        if (layout == "controls") {
            return sliceOrPad([
                this.playButton,
                this.loopButton,
                this.loopHalveButton,
                this.loopDoubleButton,
            ], count);
        }
        if (layout == "beatloops") {
            return sliceOrPad(this.beatLoopButtons, count);
        }
        throw new Error(`Unsupported layout name "${layout}"`);
    }
};

AkaiAPCMini.Decks = new components.ComponentContainer();

//
// Generic mappings
//

AkaiAPCMini.gridIndices = new regions.Interval(0, NUM_GRID_ROWS - 1).map(row => {
    return new regions.Interval(0, NUM_GRID_COLS - 1).map(col => {
        return (NUM_GRID_ROWS - 1 - row) * NUM_GRID_COLS + col;
    });
});

/**
 * @type {bindable.Pad[][]}
 */
AkaiAPCMini.grid;

/**
 * @type {bindable.Pad[]}
 */
AkaiAPCMini.rows;

/**
 * @type {bindable.Pad[]}
 */
AkaiAPCMini.columns;

AkaiAPCMini.resetInputBindings = function () {
    AkaiAPCMini.grid = [];

    for (let row = 0; row < NUM_GRID_ROWS; row++) {
        AkaiAPCMini.grid[row] = new Array(NUM_GRID_COLS);
    }

    AkaiAPCMini.rows = new Array(NUM_GRID_ROWS);
    AkaiAPCMini.columns = new Array(NUM_GRID_COLS);
}

AkaiAPCMini.resetInputBindings();

AkaiAPCMini.gridButtons = /** @type {bindable.ControlArray<AkaiAPCMini.GridButton>} */(new bindable.ControlArray());
AkaiAPCMini.rowButtons = /** @type {bindable.ControlArray<AkaiAPCMini.RowButton>} */(new bindable.ControlArray());
AkaiAPCMini.columnButtons = /** @type {bindable.ControlArray<AkaiAPCMini.ColumnButton>} */(new bindable.ControlArray());

for (let i = 0; i < NUM_GRID_ROWS * NUM_GRID_COLS; i++) {
    const rowIndexFromTop = NUM_GRID_ROWS - Math.trunc(i / NUM_GRID_COLS) - 1;
    const columnIndexFromLeft = i % NUM_GRID_COLS;
    AkaiAPCMini.gridButtons[i] = new AkaiAPCMini.GridButton({ status: 0x90, channel: 0, control: i })
    AkaiAPCMini.grid[rowIndexFromTop][columnIndexFromLeft] = AkaiAPCMini.gridButtons[i];
    AkaiAPCMini.gridButtons[i].bind(controls.makeVirtualToggleControl());
}

for (let i = 0; i < NUM_GRID_ROWS; i++) {
    const rowIndexFromTop = NUM_GRID_ROWS - i;
    AkaiAPCMini.rowButtons[i] = new AkaiAPCMini.RowButton({ status: 0x90, channel: 0, control: i + 112 })
    AkaiAPCMini.rows[rowIndexFromTop] = AkaiAPCMini.rowButtons[i];
    AkaiAPCMini.rowButtons[i].bind(controls.makeVirtualToggleControl());
}

for (let i = 0; i < NUM_GRID_COLS; i++) {
    AkaiAPCMini.columnButtons[i] = new AkaiAPCMini.ColumnButton({ status: 0x90, channel: 0, control: i + 100 })
    AkaiAPCMini.columns[i] = AkaiAPCMini.columnButtons[i];
    AkaiAPCMini.columnButtons[i].bind(controls.makeVirtualToggleControl());
}

AkaiAPCMini.gridButton = function (rowIndex, columnIndex) {
    let x = AkaiAPCMini.grid[rowIndex][columnIndex];
    return {
        input(channel, control, value, status) {
            let fn = x.input.toString();
            console.log("??", channel, control, value, status, fn, x.constructor);
            x.input(channel, control, value, status);
        }
    };
};

AkaiAPCMini.rowButton = function (rowIndex) {
    return AkaiAPCMini.rows[rowIndex];
};

AkaiAPCMini.columnButton = function (columnIndex) {
    return AkaiAPCMini.columns[columnIndex];
};

AkaiAPCMini.shiftButton = new AkaiAPCMini.VirtualButton({
    setPressed(pressed) {
        AkaiAPCMini.VirtualButton.prototype.setPressed.call(this, pressed);
        if (pressed) {
            // TODO: This is just here for demo purposes and can probably be removed
            midi.sendShortMsg(0x90, 0x7A, SINGLE_LED_BEHAVIOR.On);
            AkaiAPCMini.Decks.shift();
        } else {
            midi.sendShortMsg(0x90, 0x7A, SINGLE_LED_BEHAVIOR.Off);
            AkaiAPCMini.Decks.unshift();
        }
    }
});

AkaiAPCMini.fader = new bindable.ControlGroup();

for (let i = 0; i < NUM_FADERS; i++) {
    AkaiAPCMini.fader[i] = new bindable.Fader({ status: 0xB0, channel: 0, control: 48 + i });
}

AkaiAPCMini.fader[0].bind(controls.effectRack(1).effectUnit(1).effect(1).meta);
AkaiAPCMini.fader[1].bind(controls.effectRack(1).effectUnit(1).effect(2).meta);
AkaiAPCMini.fader[2].bind(controls.effectRack(1).effectUnit(1).effect(3).meta);
AkaiAPCMini.fader[3].bind(controls.effectRack(1).effectUnit(1).mix);
AkaiAPCMini.fader[4].bind(controls.effectRack(1).effectUnit(2).effect(1).meta);
AkaiAPCMini.fader[5].bind(controls.effectRack(1).effectUnit(2).effect(2).meta);
AkaiAPCMini.fader[6].bind(controls.effectRack(1).effectUnit(2).effect(3).meta);
AkaiAPCMini.fader[7].bind(controls.effectRack(1).effectUnit(2).mix);
AkaiAPCMini.fader[8].bind(controls.mixer.crossfader);

//
// Mapping of generic controls to specific functions
//

AkaiAPCMini.RootRegion = new regions.Rect([0, 7], [0, 7]);

//
// Initialization and Shutdown
//

AkaiAPCMini.setLayout = function (layout) {
    console.debug(`Switching to controller layout "${layout}"`);

    const positions = AkaiAPCMini.RootRegion
        .buildLayout()
        .sections(2, 2, _ => _.rows())
        .rows()
        .map((row, column) => ({ row, column }));

    const buttons = [];
    AkaiAPCMini.Decks.forEachComponentContainer(deck => buttons.push(...deck.getButtons(layout, 16)));
    const maxButtons = Math.min(positions.length, buttons.length);

    AkaiAPCMini.Decks.forEachComponentContainer(deck => {
        deck.hotcueButtons.forEach(btn => { btn.midi = undefined; });
    });

    // AkaiAPCMini.resetInputBindings();

    // for (let i = 0; i < maxButtons; i++) {
    //     const position = positions[i];
    //     const hwIndex = AkaiAPCMini.gridIndices[position.row][position.column];
    //     AkaiAPCMini.grid[position.row][position.column] = buttons[i];
    //     buttons[i].midi = [0x00, hwIndex];
    //     buttons[i].trigger();
    // }
}

AkaiAPCMini.init = function () {
    const numDecks = engine.getValue("[App]", "num_decks");

    for (let i = 0; i < numDecks; i++) {
        // Array indexing is based on 1 because it makes more sense in the XML
        AkaiAPCMini.Decks[i] = new AkaiAPCMini.Deck(i + 1);
        AkaiAPCMini.Decks[i].reconnectComponents();
    }

    AkaiAPCMini.setLayout("hotcues");

    // for (let i = 0; i < 64; i++) {
    //     midi.sendShortMsg(0x96, i, i);
    // }
    // for(let i = 0; i < 64; i++) {
    //     midi.sendShortMsg(0x96, i, i + 64);
    // }

    // Send introductory message as per the manual
    midi.sendSysexMsg([
        0xF0, // MIDI SysEx Message start
        0x47, // Manufacturers ID
        0x7F, // System Exclusive Device ID
        0x4F, // Product Model ID
        0x60, // Message Type Identifier
        0x00, // Number of data bytes to follow (MSB)
        0x04, // Number of data bytes to follow (LSB)
        0x00, // Application/Configuration identifier
        0x00, // Application software major version
        0x00, // Application software minor version
        0x00, // Application software bugfix version
        0xF7 // MIDI SysEx Message terminator
    ]);
};

AkaiAPCMini.incomingData = function (data, _length) {
    // Handle the devices response to the introduction message sent by init().
    if (data.length == 17 &&
        data[0] == 0xF0 && // MIDI SysEx Message start
        data[1] == 0x47 && // Manufacturers ID
        data[2] == 0x7F && // System Exclusive Device ID
        data[3] == 0x4F && // Product Model ID
        data[4] == 0x61 && // Message Type Identifier
        data[5] == 0x00 && // Number of data bytes to follow (MSB)
        data[6] == 0x04 && // Number of data bytes to follow (LSB)
        data[16] == 0xF7 // MIDI SysEx Message terminator
    ) {
        for (let i = 0; i < 9; i++) {
            AkaiAPCMini.fader[i].input(0x00, 0x30 + i, data[7 + i], 0xB0, "[Faders]");
        }
    }
}

AkaiAPCMini.shutdown = function () {
    AkaiAPCMini.Decks.shutdown();
};
