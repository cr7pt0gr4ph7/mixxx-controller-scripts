const NUM_FADERS = 9;

AkaiAPCMini = {};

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


AkaiAPCMini.gridButton = function (rowIndex, columnIndex) {
    return {
        input() {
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

AkaiAPCMini.shiftButton = new AkaiAPCMini.VirtualButton({

});

AkaiAPCMini.fader = new Array(NUM_FADERS);

for (let i = 0; i < NUM_FADERS; i++) {
    AkaiAPCMini.fader[i] = new components.Pot({
        key: "xyz",
    });
}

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
