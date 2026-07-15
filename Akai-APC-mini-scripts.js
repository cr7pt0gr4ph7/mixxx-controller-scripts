/// <reference path="lib/color-mapper-api.d.ts"/>
/// <reference path="lib/common-controller-scripts.js"/>
/// <reference path="lib/console-api.d.ts"/>
/// <reference path="lib/engine-api.d.ts"/>
/// <reference path="lib/midi-components-0.0.js"/>
/// <reference path="lib/midi-controller-api.d.ts"/>
/// <reference path="common-controller-actions-0.0.js"/>
/// <reference path="common-controller-bindings-0.0.js"/>
/// <reference path="common-controller-overlays-0.0.js"/>
/// <reference path="common-grid-regions-0.0.js"/>
const NUM_FADERS = 9;
const NUM_GRID_ROWS = 8;
const NUM_GRID_COLS = 8;

bindable.debug.bindings = true;
bindable.debug.midi = true;

const RGB_LED_BEHAVIOR = /** @type {const} */({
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
});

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
    0x591D00: 10,
    0x271B00: 11,
    0xFFFF4C: 12,
    0xFFFF00: 13,
    0x595900: 14,
    0x191900: 15,
    0x88FF4C: 16,
    0x54FF00: 17,
    0x1D5900: 18,
    0x142B00: 19,
    0x4CFF4C: 20,
    0x00FF00: 21,
    0x005900: 22,
    0x001900: 23,
    0x4CFF5E: 24,
    0x00FF19: 25,
    0x00590D: 26,
    0x001902: 27,
    0x4CFF88: 28,
    0x00FF55: 29,
    0x00591D: 30,
    0x001F12: 31,
    0x4CFFB7: 32,
    0x00FF99: 33,
    0x005935: 34,
    0x001912: 35,
    0x4CC3FF: 36,
    0x00A9FF: 37,
    0x004152: 38,
    0x001019: 39,
    0x4C88FF: 40,
    0x0055FF: 41,
    0x001D59: 42,
    0x000819: 43,
    0x4C4CFF: 44,
    0x0000FF: 45,
    0x000059: 46,
    0x000019: 47,
    0x874CFF: 48,
    0x5400FF: 49,
    0x190064: 50,
    0x0F0030: 51,
    0xFF4CFF: 52,
    0xFF00FF: 53,
    0x590059: 54,
    0x190019: 55,
    0xFF4C87: 56,
    0xFF0054: 57,
    0x59001D: 58,
    0x220013: 59,
    0xFF1500: 60,
    0x993500: 61,
    0x795100: 62,
    0x436400: 63,
    0x033900: 64,
    0x005735: 65,
    0x00547F: 66,
    0x0000FF: 67,
    0x00454F: 68,
    0x2500CC: 69,
    0x7F7F7F: 70,
    0x202020: 71,
    0xFF0000: 72,
    0xBDFF2D: 73,
    0xAFED06: 74,
    0x64FF09: 75,
    0x108B00: 76,
    0x00FF87: 77,
    0x00A9FF: 78,
    0x002AFF: 79,
    0x3F00FF: 80,
    0x7A00FF: 81,
    0xB21A7D: 82,
    0x402100: 83,
    0xFF4A00: 84,
    0x88E106: 85,
    0x72FF15: 86,
    0x00FF00: 87,
    0x3BFF26: 88,
    0x59FF71: 89,
    0x38FFCC: 90,
    0x5B8AFF: 91,
    0x3151C6: 92,
    0x877FE9: 93,
    0xD31DFF: 94,
    0xFF005D: 95,
    0xFF7F00: 96,
    0xB9B000: 97,
    0x90FF00: 98,
    0x835D07: 99,
    0x392b00: 100,
    0x144C10: 101,
    0x0D5038: 102,
    0x15152A: 103,
    0x16205A: 104,
    0x693C1C: 105,
    0xA8000A: 106,
    0xDE513D: 107,
    0xD86A1C: 108,
    0xFFE126: 109,
    0x9EE12F: 110,
    0x67B50F: 111,
    0x1E1E30: 112,
    0xDCFF6B: 113,
    0x80FFBD: 114,
    0x9A99FF: 115,
    0x8E66FF: 116,
    0x404040: 117,
    0x757575: 118,
    0xE0FFFF: 119,
    0xA00000: 120,
    0x350000: 121,
    0x1AD000: 122,
    0x074200: 123,
    0xB9B000: 124,
    0x3F3100: 125,
    0xB35F00: 126,
    0x4B1502: 127,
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

AkaiAPCMini.options = {
    randomColors: false,
};

//
// Generic components
//

AkaiAPCMini.PadButton = class PadButton extends bindable.Pad {
    input(channel, control, value, status) {
        super.input(channel, control, value, status);
    }
};

AkaiAPCMini.RGBButton = class RGBButton extends AkaiAPCMini.PadButton {
    output(value) {
        const scaled = this.outValueScale(value);
        if (!AkaiAPCMini.randomColors) {
            midi.sendShortMsg(RGB_LED_BEHAVIOR.Solid["100%"], this.options.control, scaled);
        } else if (value > 0) {
            midi.sendShortMsg(RGB_LED_BEHAVIOR.Solid["100%"], this.options.control, 1 + Math.floor(Math.random() * 126));
        } else {
            midi.sendShortMsg(RGB_LED_BEHAVIOR.Solid["100%"], this.options.control, 0);
        }
    }
};

AkaiAPCMini.RGBButton.setDefaultOptions({
    colorMapper: RGB_COLOR_MAPPER,
});

AkaiAPCMini.SingleLEDButton = class SingleLEDButton extends AkaiAPCMini.PadButton {
    output(value) {
        // TODO: This is just here for demo purposes and can probably be removed
        if (value > 0) {
            midi.sendShortMsg(0x90, this.options.control, 0x02);
        } else {
            midi.sendShortMsg(0x90, this.options.control, SINGLE_LED_BEHAVIOR.Off);
        }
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

//
// Decks
//

AkaiAPCMini.Deck = class Deck {
    /** @param {number} number The deck number as a 1-based index */
    constructor(number) {
        const myDeck = controls.deck(number);

        this.hotcueButtons = [];
        for (let i = 0; i < 32; i++) {
            const hotcue = myDeck.cues.hotcue(i + 1);
            this.hotcueButtons[i] = {
                color: hotcue.color,
                input: new overlays.Shift(
                    hotcue.activate,
                    hotcue.clear,
                    AkaiAPCMini.shiftControl,
                ),
                output: hotcue.status,
            };
        }

        this.playButton = {
            color: { on: 0x00FF00, off: 0x008800 },
            input: myDeck.controls.playStatus,
            output: myDeck.indicators.play,
        };
        this.loopButton = myDeck.loop.activate;
        this.loopHalveButton = {
            input: new overlays.Shift(
                myDeck.loop.size.halve,
                myDeck.loop.anchor.off.whenPressed(),
                AkaiAPCMini.shiftControl,
            ),
            output: myDeck.loop.anchor.off,
        };
        this.loopDoubleButton = {
            input: new overlays.Shift(
                myDeck.loop.size.double,
                myDeck.loop.anchor.on.whenPressed(),
                AkaiAPCMini.shiftControl,
            ),
            output: myDeck.loop.anchor.on
        };
        this.beatLoopButtons = ["8", "4", "2", "1"].map(loopSize => myDeck.beatloop(loopSize).activate);
    }

    getButtons(layout, count) {
        console.log("getButtons", layout, count);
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

/** @type {InstanceType<typeof AkaiAPCMini.Deck>[]} */
AkaiAPCMini.Decks = [];

//
// Generic mappings
//

AkaiAPCMini.gridIndices = new regions.Interval(0, NUM_GRID_ROWS - 1).map(row => {
    return new regions.Interval(0, NUM_GRID_COLS - 1).map(col => {
        return (NUM_GRID_ROWS - 1 - row) * NUM_GRID_COLS + col;
    });
});

AkaiAPCMini.grid = new bindable.ControlGrid(NUM_GRID_ROWS, NUM_GRID_COLS);
AkaiAPCMini.rows = new bindable.ControlArray(NUM_GRID_ROWS);
AkaiAPCMini.columns = new bindable.ControlArray(NUM_GRID_COLS);

for (let i = 0; i < NUM_GRID_ROWS * NUM_GRID_COLS; i++) {
    const row = NUM_GRID_ROWS - Math.trunc(i / NUM_GRID_COLS) - 1; // 1-based row index (counted from the top)
    const col = i % NUM_GRID_COLS; // 1-based column index (counted from the list)

    const button = new AkaiAPCMini.RGBButton({ status: 0x90, channel: 0, control: i, alias: `Pad(${row},${col})`, dir: 'in+out' })
    button.bind(new controls.ToggleControl(controls.VIRTUAL, `Pad(${row},${col})`));
    AkaiAPCMini.grid[row][col] = button;
}

for (let i = 0; i < NUM_GRID_ROWS; i++) {
    const row = i + 1; // 1-based row index (counted from the top)
    const button = new AkaiAPCMini.SingleLEDButton({ status: 0x90, channel: 0, control: i + 112, alias: `Row${row}`, dir: 'in+out' })
    button.bind(new controls.ToggleControl(controls.VIRTUAL, `Row${row}`));
    AkaiAPCMini.rows[i] = button;
}

for (let i = 0; i < NUM_GRID_COLS; i++) {
    const col = i + 1; // 1-based column index (counted from the left )
    const button = new AkaiAPCMini.SingleLEDButton({ status: 0x90, channel: 0, control: i + 100, alias: `Column${col}`, dir: 'in+out' })
    button.bind(new controls.ToggleControl(controls.VIRTUAL, `Column${col}`));
    AkaiAPCMini.columns[i] = button;
}

AkaiAPCMini.gridButton = (rowIndex, columnIndex) => AkaiAPCMini.grid[rowIndex][columnIndex];
AkaiAPCMini.rowButton = (rowIndex) => AkaiAPCMini.rows[rowIndex];
AkaiAPCMini.columnButton = (columnIndex) => AkaiAPCMini.columns[columnIndex];

AkaiAPCMini.shiftControl = new controls.HoldAction(controls.VIRTUAL, "shift");
AkaiAPCMini.shiftButton = new AkaiAPCMini.SingleLEDButton({ status: 0x90, channel: 0, control: 0x7A, alias: "Shift", dir: 'in' });
AkaiAPCMini.shiftButton.bind(AkaiAPCMini.shiftControl);

AkaiAPCMini.fader = new bindable.ControlGroup();

for (let i = 0; i < NUM_FADERS; i++) {
    AkaiAPCMini.fader[i] = new bindable.Fader({ status: 0xB0, channel: 0, control: 48 + i, alias: `Fader${i + 1}`, dir: 'in' });
}

const mainFaders = new overlays.Layer(AkaiAPCMini);
mainFaders.fader[0].bind(controls.effectRack(1).effectUnit(1).effect(1).meta);
mainFaders.fader[1].bind(controls.effectRack(1).effectUnit(1).effect(2).meta);
mainFaders.fader[2].bind(controls.effectRack(1).effectUnit(1).effect(3).meta);
mainFaders.fader[3].bind(controls.effectRack(1).effectUnit(1).mix);
mainFaders.fader[4].bind(controls.effectRack(1).effectUnit(2).effect(1).meta);
mainFaders.fader[5].bind(controls.effectRack(1).effectUnit(2).effect(2).meta);
mainFaders.fader[6].bind(controls.effectRack(1).effectUnit(2).effect(3).meta);
mainFaders.fader[7].bind(controls.effectRack(1).effectUnit(2).mix);
mainFaders.fader[8].bind(controls.mixer.crossfader);
mainFaders.rebind();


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

    /** @type {controls.Control[]} */
    const buttons = [];
    AkaiAPCMini.Decks.forEach(deck => buttons.push(...deck.getButtons(layout, 16)));

    for (let i = 0; i < positions.length; i++) {
        const position = positions[i];
        const physicalControl = /** @type {bindable.Control} */(AkaiAPCMini.grid[position.row][position.column]);
        physicalControl.rebind(buttons[i]);
        physicalControl.trigger();
    }
}

AkaiAPCMini.init = function () {
    const numDecks = controls.app.num.numDecks.get();

    for (let i = 0; i < numDecks; i++) {
        AkaiAPCMini.Decks[i] = new AkaiAPCMini.Deck(i + 1);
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
    AkaiAPCMini.Decks?.shutdown?.();
};
