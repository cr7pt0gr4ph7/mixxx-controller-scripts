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
        console.log("inSetValue", value);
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

//
// Generic mappings
//

AkaiAPCMini.gridIndices = new regions.Interval(0, NUM_GRID_ROWS - 1).map(row => {
    new regions.Interval(0, NUM_GRID_COLS - 1).map(col => {
        return (NUM_GRID_ROWS - row) * NUM_GRID_COLS + col;
    });
});

AkaiAPCMini.gridButton = function (rowIndex, columnIndex) {
    return {
        input(_channel, control, value, _status, _group) {
            if (value > 0) {
                midi.sendShortMsg(0x96, control, 1 + Math.floor(Math.random() * 126));
            } else {
                midi.sendShortMsg(0x96, control, 0);
            }
        }
    }
};

AkaiAPCMini.rowButton = function (rowIndex) {
    return {
        input() {
        }
    }
};

AkaiAPCMini.columnButton = function (columnIndex) {
    return {
        input() {
        }
    }
};

AkaiAPCMini.shiftButton = new AkaiAPCMini.VirtualButton({});

AkaiAPCMini.fader = new Array(NUM_FADERS);

for (let i = 0; i < NUM_FADERS; i++) {
    AkaiAPCMini.fader[i] = new components.Pot({
        key: "xyz",
    });
}

//
// Mapping of generic controls to specific functions
//

AkaiAPCMini.RootRegion = new regions.Rect([0, 7], [0, 7]);

//
// Initialization and Shutdown
//

AkaiAPCMini.init = function () {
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
            // faderValue[i] = data[7 + i];
        }
    }
}

AkaiAPCMini.shutdown = function () {
};
