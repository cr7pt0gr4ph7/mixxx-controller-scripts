var NumarkNS4FX = {};

// Enables the ability to do a reverse roll while shift-pressing the cue button
NumarkNS4FX.cueReverseRoll = true;

//
// CONSTANTS DO NOT CHANGE (if you don't know what you are doing)
//
NumarkNS4FX.ControllerStatusSysex = [0xF0, 0x00, 0x20, 0x7F, 0x03, 0x01, 0xF7];

components.Component.prototype.send = function (value) {
    // This Override is supposed to make integration automatic assignment of elements easier.
    // Right now it just allows specifying the input and output bytes (even though the input bytes dont do anything right now.)
    if (this.midi === undefined || this.midi[0] === undefined || this.midi[1] === undefined) {
        return;
    }
    if (this.midi[2] === undefined) { // check if output channel/type not explicitly defined
        this.midi[2] = this.midi[0];
    }
    if (this.midi[3] === undefined) { // check if output control not explicitly defined
        this.midi[3] = this.midi[1];
    }
    midi.sendShortMsg(this.midi[2], this.midi[3], value);
    if (this.sendShifted) {
        if (this.shiftChannel) {
            midi.sendShortMsg(this.midi[2] + this.shiftOffset, this.midi[3], value);
        } else if (this.shiftControl) {
            midi.sendShortMsg(this.midi[2], this.midi[3] + this.shiftOffset, value);
        }
    }
};

NumarkNS4FX.init = function () {
    NumarkNS4FX.Decks = [];
    for (var i = 1; i <= 4; i++) {
        // Array indexing is based on 1 because it makes more sense in the XML
        NumarkNS4FX.Decks[i] = new NumarkNS4FX.Deck(i);
    }

    // Query controller for component status
    midi.sendSysexMsg(NumarkNS4FX.ControllerStatusSysex, NumarkNS4FX.ControllerStatusSysex.length);
};

NumarkNS4FX.Deck = function (number) {
    // Number is the deck number as a 1-based index
    // Channel is the deck number as a 0-based index
    var channel = number - 1;
    components.Deck.call(this, number);
    this.group = "[Channel" + number + "]";

    // Mixxx maps the crossfader assignment switch ("orientation" COs)
    // as 0=LEFT, 1=CENTER, 2=RIGHT, while the controller uses
    // 1=LEFT, 0=CENTER, 2=RIGHT, so we have to map values accordingly.
    this.orientationSwitch = new components.Component({
        key: "orientation",
        inValueScale: function (value) {
            if (value == 1) {
                return 0;
            } else if (value == 2) {
                return 2;
            } else if (value == 0) {
                return 1;
            }
            return 1;
        },
    });

    this.playButton = new components.PlayButton({
        midi: [0x90 + channel, 0x00],
    });

    this.cueButton = new components.CueButton({
        midi: [0x90 + channel, 0x01],
        reverseRollOnShift: NumarkNS4FX.cueReverseRoll,
    });

    this.syncButton = new components.SyncButton({
        midi: [0x90 + channel, 0x02],
    });

    this.pflButton = new components.Button({
        midi: [0x90 + channel, 0x1B],
        key: "pfl",
    });

    this.rateFader = new components.Pot({
        key: "rate",
        invert: true,
    });

    this.loopButton = new components.Button({
        midi: [0x94 + channel, 0x40],
        inKey: "beatloop_activate",
        outKey: "loop_enabled",
    });

    // The "Loop x 1/2" button doubles as the "Loop In" button using
    // Shift, so we also use it to indicate the loop anchor mode.
    this.loopHalveButton = new components.Button({
        midi: [0x94 + channel, 0x34, 0x94 + channel, 0x34],
        inKey: "loop_halve",
        outKey: "loop_anchor",
        outValueScale: function (value) {
            return value == 0 ? 127 : 0;
        },
    });

    // The "Loop x 2" button doubles as the "Loop Out" button using
    // Shift, so we also use it to indicate the loop anchor mode.
    this.loopDoubleButton = new components.Button({
        midi: [0x94 + channel, 0x35],
        inKey: "loop_double",
        outKey: "loop_anchor",
        outValueScale: function (value) {
            return value == 1 ? 127 : 0;
        },
    });

    this.reconnectComponents(function (c) {
        if (c.group === undefined) {
            // 'this' inside a function passed to reconnectComponents refers to the ComponentContainer
            // so 'this' refers to the custom Deck object being constructed
            c.group = this.currentDeck;
        }
    });

    this.shutdown = function () {
        this.playButton.send(0);
        this.cueButton.send(0);
        this.syncButton.send(0);
        this.pflButton.send(0);
        this.loopButton.send(0);
        this.loopHalveButton.send(0);
        this.loopDoubleButton.send(0);
    };
};

NumarkNS4FX.Deck.prototype = new components.Deck();

NumarkNS4FX.shutdown = function () {
    for (var i = 1; i <= 4; i++) {
        // Array indices are 1-based here, see init method for explanation.
        NumarkNS4FX.Decks[i].shutdown();
    }
};
