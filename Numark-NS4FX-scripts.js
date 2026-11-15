/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path="lib/console-api.d.ts" />
/// <reference path="lib/engine-api.d.ts" />
/// <reference path="lib/midi-components-0.0.js" />
/// <reference path="lib/midi-controller-api.d.ts" />

/////////////////////////////////////////////////////////////////////
// Controller Object
/////////////////////////////////////////////////////////////////////

var NumarkNS4FX = {};

/////////////////////////////////////////////////////////////////////
// Config Options
/////////////////////////////////////////////////////////////////////

/**
 * @typedef {"noop" | "eject" | "load" | "load+play" | "load_to_both"} NumarkNS4FX.DeckLoadAction
 * @typedef {"noop" | "load" | "preview" | "focus" | "toggle" | "add_to_autodj_top" | "add_to_autodj_bottom" | "add_to_autodj_replace"} NumarkNS4FX.BrowseKnobAction
 * @typedef {"noop" | "move" | "move_vertical" | "move_horizontal" | "move_track"  | "move_sidebar_cursor" | "move_track_cursor" | "scroll" | "focus" | "jump_seconds" | "jump_percent" | "jump_beats" | "jump_hotcues"} NumarkNS4FX.BrowseKnobTurnAction
 */

NumarkNS4FX.config = {
    /////////////////////////////////////////////////////////////////
    // Default Behavior on Startup
    /////////////////////////////////////////////////////////////////

    /** Should the jog wheel be enabled on startup? */
    enableWheelOnStartup: !!engine.getSetting("enableWheelOnStartup"),

    /////////////////////////////////////////////////////////////////
    // Customization Options
    /////////////////////////////////////////////////////////////////

    /** Keep LEDs dimmed instead of off when inactive. */
    inactiveLightsAlwaysBacklit: !!engine.getSetting("inactiveLightsAlwaysBacklit"),

    /** Maximum time between two consecutive shift button presses for it to be detected as a double press (in milliseconds). */
    shiftDoublePressTimeout: /** @type {number} */ (engine.getSetting("shiftDoublePressTimeout")),

    /** LED on value. */
    get ledOn() { return 0x7F; },

    /** LED off value based on inactiveLightsAlwaysBacklit setting. */
    get ledOff() { return this.inactiveLightsAlwaysBacklit ? 0x01 : 0x00; },

    /** Enables the ability to do a reverse roll while shift-pressing the cue button. */
    cueReverseRoll: !!engine.getSetting("cueReverseRoll"),

    /** Action to perform when the load button is pressed. */
    loadAction: /** @type {NumarkNS4FX.DeckLoadAction} */ (engine.getSetting('loadAction')),

    /** Should `Shift + Load` eject the track or load and play? */
    shiftLoadAction: /** @type {NumarkNS4FX.DeckLoadAction} */ (
        engine.getSetting('shiftLoadAction')),

    /** Action to perform when browse knob is pressed. */
    browseKnobAction: /** @type {NumarkNS4FX.BrowseKnobAction} */ (engine.getSetting("browseKnobAction")),

    /** Action to perform when browse knob + shift is pressed. */
    browseKnobShiftAction: /** @type {NumarkNS4FX.BrowseKnobAction} */ (engine.getSetting("browseKnobShiftAction")),

    /** Action to perform when browse knob + double-shift is pressed. */
    browseKnobDoubleShiftAction: /** @type {NumarkNS4FX.BrowseKnobAction} */ (engine.getSetting("browseKnobDoubleShiftAction")),

    /** Action to perform when browse knob is turned. */
    browseKnobTurnAction: /** @type {NumarkNS4FX.BrowseKnobTurnAction} */ (engine.getSetting("browseKnobTurnAction")),

    /** Action to perform when browse knob while shift is pressed. */
    browseKnobTurnShiftAction: /** @type {NumarkNS4FX.BrowseKnobTurnAction} */ (engine.getSetting("browseKnobTurnShiftAction")),

    /** Action to perform when browse knob while shift is double-pressed. */
    browseKnobTurnDoubleShiftAction: /** @type {NumarkNS4FX.BrowseKnobTurnAction} */ (engine.getSetting("browseKnobTurnDoubleShiftAction")),

    /** Increment when browse knob is turned. */
    browseKnobTurnIncrement: /** @type {number} */ (engine.getSetting("browseKnobTurnIncrement")),

    /** Increment when browse knob while shift is pressed. */
    browseKnobTurnShiftIncrement: /** @type {number} */ (engine.getSetting("browseKnobTurnShiftIncrement")),

    /** Increment when browse knob while shift is double-pressed. */
    browseKnobTurnDoubleShiftIncrement: /** @type {number} */ (engine.getSetting("browseKnobTurnDoubleShiftIncrement")),

    /////////////////////////////////////////////////////////////////
    // Layout Options
    /////////////////////////////////////////////////////////////////

    /** Number of hotcues per bank - either 4 or 8 */
    hotcueBankSize: engine.getSetting("hotcueBankSize") == "8" ? 8 : 4,

    /** Functions of the Pads. */
    padsMode: /** @type {"standard" | "hotcues_only"} */ (engine.getSetting("padsMode")),

    /** Enable workaround for unwanted "Fader Cuts" feature */
    faderCutsMode: /** @type {"disabled" | "top_pads" | "top_and_bottom_pads"} */ (engine.getSetting("faderCutsMode")),

    /////////////////////////////////////////////////////////////////
    // Debugging Options
    /////////////////////////////////////////////////////////////////

    /** Enable/disable updating the jog wheel (useful for preventing MIDI "noise" when debugging) */
    enableWheelDisplay: !!engine.getSetting("enableWheelDisplay"),

    /** Enable/disable updating the vumeters (useful for preventing MIDI "noise" when debugging) */
    enableVuMeter: !!engine.getSetting("enableVuMeter"),
};

/////////////////////////////////////////////////////////////////////
// Sysex Messages
/////////////////////////////////////////////////////////////////////

//
// CONSTANTS DO NOT CHANGE (if you don't know what you are doing)
//

/**
 * SysEx messages used for interacting with the Numark NS4FX controller.
 */
NumarkNS4FX.sysexMessages = {
    /** Exit demo mode on initialization. */
    exitDemoMode: [0xF0, 0x00, 0x01, 0x3F, 0x7F, 0x3A, 0x60, 0x00, 0x04, 0x04, 0x01, 0x00, 0x00, 0xF7],

    /** Shutdown message. */
    shutdown: [0xF0, 0x00, 0x20, 0x7F, 0x02, 0xF7],

    /** Request controller to send current status of controls. */
    controllerStatus: [0xF0, 0x00, 0x20, 0x7F, 0x03, 0x01, 0xF7],

    /** Initialize in "Pro" mode (with top + bottom pads enabled for the "Fader Cuts" bank). */
    initializeProMode: [0xF0, 0x00, 0x20, 0x7F, 0x03, 0xF7],

    /** Initialize in "Lite" mode (with only top pads enabled for the "Fader Cuts" bank). */
    initializeLiteMode: [0xF0, 0x00, 0x20, 0x7F, 0x13, 0xF7],

    /**
     * Set the BPM displayed on the deck screen.
     *
     * BPM is displayed as NNN.N for 0 <= BPM < 200, and as
     * NNN for 200 <= BPM <= 250 (display value caps out at 250)
     *
     * @param {number} deck Deck number (1-4)
     * @param {number} bpm BPM value as float
     * @returns
     */
    displayBpm: function (deck, bpm) {
        return [
            0xF0, 0x00, 0x20, 0x7F, deck, 0x01,
            ...this.encodeUInt24ToArray(Math.round(bpm * 100)),
            0xF7
        ]
    },

    /**
     * Set the speed percentage displayed on the deck screen.
     *
     * @param {number} deck Deck number (1-4)
     * @param {number} speed Speed as float (1.0 = 100%)
     * @returns
     */
    displaySpeed: function (deck, speed) {
        return [
            0xF0, 0x00, 0x20, 0x7F, deck, 0x02,
            ...this.encodeInt19ToArray(Math.round(speed * 10000)),
            0xF7
        ]
    },

    /**
     * Set the total song duration displayed on the deck screen.
     *
     * @param {number} deck Deck number (1-4)
     * @param {number} duration Duration in milliseconds
     */
    displayDuration: function (deck, duration) {
        if (duration < 1) {
            duration = 1;
        }
        return [
            0xF0, 0x00, 0x20, 0x7F, deck, 0x03,
            ...this.encodeInt29ToArray(duration - 1),
            0xF7
        ];
    },

    /**
     * Set the current song position displayed on the deck screen (time elapsed or time remaining).
     *
     * @param {number} deck Deck number (1-4)
     * @param {number} time Time in milliseconds
     */
    displayTime: function (deck, time) {
        return [
            0xF0, 0x00, 0x20, 0x7F, deck, 0x04,
            ...this.encodeInt29ToArray(time),
            0xF7
        ]
    },

    /**
     * Encode a 29-bit signed integer into an array of 8 nibbles (4-bit values).
     *
     * @param {number} number Number to encode (29-bit signed integer)
     * @returns {number[]} Encoded number as an array of 8 nibbles (4-bit values)
     */
    encodeInt29ToArray: function (number) {
        return [
            number < 0 ? 0x07 : 0x08,
            (number >> 24) & 0x0F,
            (number >> 20) & 0x0F,
            (number >> 16) & 0x0F,
            (number >> 12) & 0x0F,
            (number >> 8) & 0x0F,
            (number >> 4) & 0x0F,
            number & 0x0F,
        ];
    },

    /**
     * Encode a 24-bit unsigned integer into an array of 6 nibbles (4-bit values).
     *
     * @param {number} number Number to encode (28-bit signed integer)
     * @returns {number[]} Encoded number as an array of 8 nibbles (4-bit values)
     */
    encodeUInt24ToArray: function (number) {
        return [
            (number >> 20) & 0x0F,
            (number >> 16) & 0x0F,
            (number >> 12) & 0x0F,
            (number >> 8) & 0x0F,
            (number >> 4) & 0x0F,
            number & 0x0F,
        ];
    },

    /**
     * Encode a 19-bit signed integer into an array of 6 nibbles (4-bit values).
     *
     * @param {number} number Number to encode (28-bit signed integer)
     * @returns {number[]} Encoded number as an array of 8 nibbles (4-bit values)
     */
    encodeInt19ToArray: function (number) {
        return [
            number < 0 ? 0x07 : 0x08,
            (number >> 16) & 0x0F,
            (number >> 12) & 0x0F,
            (number >> 8) & 0x0F,
            (number >> 4) & 0x0F,
            number & 0x0F,
        ];
    },

}

/////////////////////////////////////////////////////////////////////
// Fader Cuts Workaround
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.faderCutsWorkaround = {
    currentIndex: 0,
    shouldIgnoreCrossfaderInput: function (midiValue) {
        // The Numark NS4 FX controller has a firmware "feature" (yes, it's actually
        // an advertised feature, but in our case is more of an annoying bug)
        // where it simulates pre-programmed crossfader movements when
        // the "Fader Cuts" button was the last one activated for a given deck,
        // and one of the pad buttons in the middle row is pressed.
        //
        // If you do not want that, but still want to use the fader cuts button
        // for another purpose -- well, it seems you can't disable it in hardware
        // or via a config option, so the only other way is to ignore the
        // simulated crossfader movements here.
        //
        // We employ a number of strategies to distinguish the fader cuts
        // from user-initiated cross fader movement:
        //
        //     1) Only the fader cuts for deck 1 write to channel 16 like
        //        the actual crossfader, the other decks write to their
        //        associated deck channel instead -- this may actually be
        //        an implementation bug in the firmware. This gives use
        //        an easy detection method for decks 2, 3 & 4.
        //
        //     2) Our detection logic only kicks in when the "Fader Cuts"
        //        button is selected and one of the affected pads is being
        //        pressed.
        //
        //     3) Finally, we can use the fact that we always get the exact
        //        same sequence of values for a given fader cut to ignore
        //        just the values in that sequence, and pass everything else
        //        through.
        if (NumarkNS4FX.config.faderCutsMode === "disabled") {
            return false;
        }
        for (let i = 1; i <= 1 /* 4 */; i++) {
            let deck = NumarkNS4FX.Decks[i];
            let bank = deck.padBanks[3];
            if (bank.active) {
                for (let i = 1; i <= Math.min(4, NumarkNS4FX.config.hotcueBankSize); i++) {
                    let pad = bank.pads[i];
                    if (pad.inGetValue()) {
                        let curve = this.faderCutCurves[i - 1];
                        if (!curve || curve.length == 0) {
                            return true;
                        }

                        // The crossfader always follows a predictable sequence of values
                        // for each of the available fader cuts. We can utilize this fact
                        // to ignore these messages.
                        if (curve[this.currentIndex] == midiValue) {
                            console.debug("Temporarily ignoring crossfader movement as part of \"Fader Cuts\" workaround.");
                            this.currentIndex = (this.currentIndex + 1) % curve.length;
                            return true;
                        } else {
                            console.debug("Allowing crossfader movement by user.");
                            return false;
                        }
                    }
                }
            }
        }
        return false;
    },
    faderCutCurves: [
        [
            0x43, 0x45, 0x47, 0x4B, 0x4F, 0x54, 0x59, 0x5D, 0x61, 0x65,
            0x69, 0x6D, 0x73, 0x78, 0x7C, 0x7E, 0x7F, 0x7E, 0x7D, 0x7B,
            0x7A, 0x77, 0x75, 0x73, 0x71, 0x6E, 0x6C, 0x6A, 0x67, 0x66,
            0x64, 0x62, 0x61, 0x5F, 0x5E, 0x5C, 0x5B, 0x59, 0x58, 0x57,
            0x56, 0x55, 0x54, 0x53, 0x52, 0x51, 0x53, 0x55, 0x59, 0x5C,
            0x5F, 0x62, 0x65, 0x69, 0x6C, 0x72, 0x76, 0x7A, 0x7D, 0x7F,
            0x7E, 0x7D, 0x7C, 0x7B, 0x7A, 0x78, 0x76, 0x74, 0x72, 0x6F,
            0x6C, 0x6A, 0x67, 0x65, 0x63, 0x61, 0x5F, 0x5C, 0x5A, 0x57,
            0x54, 0x51, 0x4E, 0x4B, 0x49, 0x48, 0x46, 0x44, 0x43, 0x42,
            0x41, 0x40, 0x3F, 0x3E, 0x3D, 0x3E, 0x40, 0x42, 0x46, 0x4A,
            0x4F, 0x54, 0x59, 0x5F, 0x62, 0x67, 0x6C, 0x71, 0x77, 0x7B,
            0x7E, 0x7F, 0x7D, 0x7B, 0x78, 0x75, 0x71, 0x6D, 0x6A, 0x67,
            0x64, 0x61, 0x5F, 0x5C, 0x58, 0x55, 0x52, 0x4F, 0x4D, 0x4A,
            0x48, 0x46, 0x44, 0x43, 0x41, 0x40, 0x3F, 0x3E, 0x3D, 0x3C,
            0x3B, 0x3A, 0x3B, 0x3C, 0x3E, 0x42, 0x44, 0x49, 0x4D, 0x52,
            0x56, 0x5B, 0x5F, 0x63, 0x66, 0x6A, 0x6F, 0x73, 0x77, 0x7B,
            0x7E, 0x7F, 0x7E, 0x7D, 0x7C, 0x7A, 0x78, 0x76, 0x73, 0x6F,
            0x6D, 0x6A, 0x68, 0x66, 0x63, 0x61, 0x5F, 0x5D, 0x5B, 0x59,
            0x56, 0x54, 0x53, 0x51, 0x4F, 0x4D, 0x4C, 0x4B, 0x4A, 0x49,
            0x48, 0x47, 0x4A, 0x4E, 0x53, 0x59, 0x5D, 0x61, 0x65, 0x69,
            0x6F, 0x73, 0x79, 0x7D, 0x7F, 0x7E, 0x7C, 0x7A, 0x78, 0x75,
            0x73, 0x70, 0x6D, 0x6A, 0x68, 0x65, 0x63, 0x61, 0x5F, 0x5D,
            0x5B, 0x58, 0x56, 0x54, 0x51, 0x4F, 0x4E, 0x4C, 0x4B, 0x4A,
            0x49, 0x48, 0x47, 0x46, 0x45, 0x46, 0x47, 0x4A, 0x4C, 0x4F,
            0x54, 0x57, 0x5B, 0x5F, 0x62, 0x65, 0x68, 0x6C, 0x71, 0x75,
            0x78, 0x7C, 0x7E, 0x7F, 0x7D, 0x7C, 0x7A, 0x78, 0x76, 0x74,
            0x71, 0x6F, 0x6C, 0x6A, 0x67, 0x66, 0x64, 0x62, 0x61, 0x5F,
            0x5D, 0x5C, 0x5A, 0x58, 0x56, 0x54, 0x53, 0x51, 0x50, 0x4F,
            0x4E, 0x4D, 0x4C, 0x4B, 0x4A, 0x49, 0x48, 0x47, 0x46, 0x45,
            0x46, 0x47, 0x49, 0x4D, 0x51, 0x56, 0x5A, 0x5E, 0x62, 0x65,
            0x69, 0x6E, 0x75, 0x79, 0x7D, 0x7F, 0x7D, 0x7B, 0x79, 0x77,
            0x74, 0x71, 0x6F, 0x6C, 0x69, 0x66, 0x64, 0x62, 0x60, 0x5E,
            0x5B, 0x58, 0x55, 0x52, 0x50, 0x4E, 0x4C, 0x4A, 0x49, 0x48,
            0x47, 0x46, 0x45, 0x44, 0x43, 0x42, 0x41, 0x40, 0x3F, 0x41,
            0x43, 0x46, 0x49, 0x4C, 0x50, 0x55, 0x5A, 0x5F, 0x62, 0x65,
            0x69, 0x6E, 0x72, 0x78, 0x7B, 0x7E, 0x7F, 0x7E, 0x7C, 0x7A,
            0x78, 0x75, 0x73, 0x70, 0x6D, 0x6A, 0x68, 0x65, 0x63, 0x61,
            0x5F, 0x5C, 0x5A, 0x57, 0x54, 0x52, 0x4F, 0x4D, 0x4B, 0x49,
            0x48, 0x47, 0x46, 0x45, 0x44, 0x43, 0x42, 0x41, 0x42
        ],
        [
            0x4F, 0x54, 0x59, 0x5F, 0x63, 0x67, 0x6D, 0x74, 0x7B, 0x7F,
            0x7C, 0x78, 0x75, 0x73, 0x72, 0x74, 0x76, 0x78, 0x7A, 0x7C,
            0x7E, 0x7F, 0x7C, 0x79, 0x76, 0x72, 0x6E, 0x6B, 0x68, 0x65,
            0x62, 0x60, 0x5D, 0x5A, 0x57, 0x55, 0x51, 0x4F, 0x4D, 0x4A,
            0x48, 0x46, 0x45, 0x44, 0x43, 0x42, 0x41, 0x40, 0x3F, 0x3E,
            0x40, 0x45, 0x49, 0x50, 0x56, 0x5C, 0x60, 0x65, 0x6A, 0x6F,
            0x77, 0x7B, 0x7F, 0x7B, 0x76, 0x73, 0x6F, 0x6D, 0x6B, 0x6A,
            0x6C, 0x6D, 0x70, 0x72, 0x75, 0x79, 0x7C, 0x7E, 0x7F, 0x7D,
            0x7B, 0x78, 0x74, 0x70, 0x6D, 0x69, 0x66, 0x64, 0x60, 0x5D,
            0x5A, 0x56, 0x52, 0x4E, 0x4A, 0x47, 0x45, 0x43, 0x40, 0x3E,
            0x3C, 0x3A, 0x39, 0x37, 0x35, 0x34, 0x32, 0x31, 0x30, 0x2F,
            0x2E, 0x2D, 0x2C, 0x2B, 0x2E, 0x34, 0x39, 0x3F, 0x46, 0x4D,
            0x56, 0x5D, 0x63, 0x69, 0x73, 0x7A, 0x7F, 0x7E, 0x7C, 0x78,
            0x75, 0x72, 0x71, 0x70, 0x71, 0x72, 0x74, 0x76, 0x79, 0x7B,
            0x7E, 0x7F, 0x7D, 0x7B, 0x77, 0x74, 0x70, 0x6C, 0x69, 0x67,
            0x65, 0x63, 0x61, 0x5F, 0x5D, 0x5C, 0x5A, 0x58, 0x57, 0x55,
            0x54, 0x52, 0x51, 0x50, 0x4F, 0x4E, 0x4D, 0x51, 0x55, 0x59,
            0x5D, 0x61, 0x64, 0x68, 0x6E, 0x74, 0x79, 0x7E, 0x7F, 0x7E,
            0x7C, 0x7A, 0x78, 0x77, 0x76, 0x78, 0x79, 0x7B, 0x7D, 0x7E,
            0x7F, 0x7D, 0x7C, 0x79, 0x76, 0x74, 0x71, 0x6E, 0x6B, 0x68,
            0x66, 0x64, 0x62, 0x5F, 0x5D, 0x5A, 0x58, 0x55, 0x53, 0x51,
            0x4F, 0x4D, 0x4B, 0x49, 0x48, 0x47, 0x46, 0x45, 0x44, 0x43
        ],
        [
            0x2E, 0x30, 0x32, 0x35, 0x38, 0x3B, 0x3D, 0x40, 0x43, 0x46,
            0x49, 0x4E, 0x52, 0x55, 0x5A, 0x5D, 0x60, 0x63, 0x66, 0x68,
            0x6B, 0x6E, 0x73, 0x76, 0x79, 0x7C, 0x7D, 0x7F, 0x7E, 0x7D,
            0x7C, 0x7B, 0x7A, 0x79, 0x78, 0x75, 0x77, 0x79, 0x7B, 0x7D,
            0x7F, 0x7C, 0x7A, 0x79, 0x77, 0x76, 0x75, 0x73, 0x71, 0x6F,
            0x6D, 0x6F, 0x71, 0x74, 0x77, 0x7A, 0x7C, 0x7D, 0x7E, 0x7F,
            0x7B, 0x77, 0x71, 0x6D, 0x69, 0x65, 0x61, 0x5E, 0x5B, 0x59,
            0x56, 0x53, 0x50, 0x4D, 0x4B, 0x49, 0x47, 0x45, 0x43, 0x41,
            0x3F, 0x3E, 0x3C, 0x3B, 0x39, 0x37, 0x36, 0x34, 0x33, 0x31,
            0x30, 0x2F, 0x2E, 0x2D, 0x2E, 0x2F, 0x30, 0x32, 0x33, 0x34,
            0x36, 0x38, 0x39, 0x3B, 0x3D, 0x40, 0x42, 0x45, 0x48, 0x4B,
            0x4F, 0x52, 0x57, 0x5B, 0x5D, 0x60, 0x62, 0x65, 0x67, 0x6A,
            0x6C, 0x70, 0x72, 0x75, 0x77, 0x79, 0x7B, 0x7C, 0x7D, 0x7E,
            0x7F, 0x7E, 0x7D, 0x7C, 0x7B, 0x7A, 0x79, 0x78, 0x76, 0x74,
            0x75, 0x77, 0x7A, 0x7C, 0x7E, 0x7F, 0x7E, 0x7C, 0x7B, 0x7A,
            0x79, 0x77, 0x76, 0x74, 0x73, 0x71, 0x70, 0x6D, 0x6B, 0x6A,
            0x6B, 0x6C, 0x6E, 0x71, 0x73, 0x75, 0x77, 0x78, 0x7A, 0x7B,
            0x7C, 0x7A, 0x77, 0x73, 0x70, 0x6C, 0x69, 0x65, 0x61, 0x5D,
            0x57, 0x51, 0x4B, 0x45, 0x40, 0x3E, 0x3B, 0x38, 0x35, 0x31,
            0x2D, 0x2A, 0x27, 0x23, 0x21, 0x1F, 0x1D, 0x1B, 0x19, 0x17,
            0x15, 0x13, 0x12, 0x10, 0x0F, 0x0D, 0x0C, 0x0B, 0x0A, 0x0B,
            0x0C, 0x0D, 0x0F, 0x11, 0x13, 0x15, 0x17, 0x19, 0x1B, 0x1E,
            0x20, 0x22, 0x24, 0x27, 0x2A, 0x2F, 0x33, 0x37, 0x3A, 0x3E,
            0x42, 0x45, 0x49, 0x4D, 0x53, 0x57, 0x5C, 0x5F, 0x63, 0x66,
            0x69, 0x6D, 0x71, 0x75, 0x78, 0x7B, 0x7D, 0x7F, 0x7E, 0x7D,
            0x7B, 0x79, 0x7A, 0x7C, 0x7E, 0x7F, 0x7D, 0x7C, 0x7B, 0x7A,
            0x79, 0x77, 0x75, 0x74, 0x72, 0x71, 0x73, 0x75, 0x77, 0x79,
            0x7B, 0x7C, 0x7D, 0x7E, 0x7F, 0x7E, 0x7B, 0x78, 0x74, 0x70,
            0x6A, 0x65, 0x60, 0x5A, 0x55, 0x4F, 0x4A, 0x46, 0x43, 0x40,
            0x3D, 0x3A, 0x38, 0x35, 0x32, 0x30, 0x2E, 0x2C, 0x2A, 0x28,
            0x26, 0x25, 0x23, 0x22, 0x21, 0x20, 0x1F, 0x1E, 0x1F, 0x20,
            0x21, 0x22, 0x24, 0x25, 0x27, 0x29, 0x2B, 0x2D, 0x30, 0x34,
            0x37, 0x3B, 0x3E, 0x41, 0x44, 0x47, 0x4B, 0x4F, 0x54, 0x58,
            0x5C, 0x5F, 0x61, 0x64, 0x66, 0x69, 0x6C, 0x6F, 0x72, 0x76,
            0x78, 0x7B, 0x7D, 0x7F, 0x7E, 0x7D, 0x7E, 0x7F, 0x7E, 0x7D,
            0x7C, 0x7B, 0x79, 0x78, 0x76, 0x74, 0x71, 0x6F, 0x6B, 0x68,
            0x66, 0x67, 0x68, 0x6A, 0x6C, 0x6E, 0x71, 0x73, 0x75, 0x77,
            0x78, 0x75, 0x6F, 0x6B, 0x67, 0x63, 0x61, 0x5E, 0x58, 0x53,
            0x4C, 0x46, 0x41, 0x3D, 0x3B, 0x38, 0x35, 0x31, 0x2E, 0x2A,
            0x27, 0x25, 0x23, 0x21, 0x20, 0x1E, 0x1D, 0x1C, 0x1B, 0x1A,
            0x19, 0x18, 0x17, 0x16, 0x17, 0x18, 0x19
        ],
        [
            0x53, 0x57, 0x5A, 0x5D, 0x5F, 0x61, 0x64, 0x66, 0x67, 0x6A,
            0x6C, 0x6E, 0x71, 0x73, 0x76, 0x78, 0x7A, 0x7C, 0x7D, 0x7E,
            0x7F, 0x7E, 0x7D, 0x7C, 0x7B, 0x7A, 0x79, 0x77, 0x76, 0x74,
            0x73, 0x72, 0x70, 0x6E, 0x6F, 0x72, 0x75, 0x79, 0x7C, 0x7E,
            0x7F, 0x7C, 0x7B, 0x7A, 0x79, 0x78, 0x77, 0x79, 0x7A, 0x7C,
            0x7D, 0x7E, 0x7F, 0x7E, 0x7C, 0x79, 0x78, 0x77, 0x75, 0x74,
            0x72, 0x71, 0x70, 0x6E, 0x6D, 0x6C, 0x6B, 0x6A, 0x69, 0x68,
            0x67, 0x66, 0x65, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6A,
            0x6C, 0x6E, 0x70, 0x72, 0x74, 0x76, 0x79, 0x7B, 0x7C, 0x7D,
            0x7F, 0x7E, 0x7D, 0x7C, 0x7B, 0x7A, 0x78, 0x76, 0x74, 0x72,
            0x73, 0x75, 0x79, 0x7B, 0x7E, 0x7F, 0x7E, 0x7F, 0x7E, 0x7D,
            0x7C, 0x7B, 0x7A, 0x78, 0x77, 0x76, 0x75, 0x74, 0x73, 0x71,
            0x6F, 0x71, 0x73, 0x77, 0x79, 0x7C, 0x7E, 0x7F, 0x7E, 0x7C,
            0x79, 0x76, 0x72, 0x6E, 0x69, 0x66, 0x63, 0x61, 0x5F, 0x5D,
            0x5A, 0x57, 0x54, 0x50, 0x4D, 0x4B, 0x48, 0x46, 0x45, 0x43,
            0x41, 0x40, 0x3F, 0x3D, 0x3B, 0x3A, 0x39, 0x38, 0x37, 0x36,
            0x35, 0x36, 0x37, 0x38, 0x39, 0x3A, 0x3B, 0x3C, 0x3D, 0x3E,
            0x40, 0x41, 0x43, 0x44, 0x46, 0x49, 0x4B, 0x4E, 0x52, 0x55,
            0x58, 0x5C, 0x5E, 0x60, 0x63, 0x64, 0x67, 0x69, 0x6B, 0x6E,
            0x70, 0x72, 0x75, 0x76, 0x78, 0x7A, 0x7C, 0x7D, 0x7E, 0x7F,
            0x7E, 0x7D, 0x7C, 0x7B, 0x79, 0x77, 0x79, 0x7A, 0x7D, 0x7E,
            0x7F, 0x7D, 0x7C, 0x7B, 0x7A, 0x79, 0x78, 0x79, 0x7A, 0x7C,
            0x7E, 0x7F, 0x7C, 0x77, 0x73, 0x6F, 0x6B, 0x67, 0x65, 0x62,
            0x60, 0x5E, 0x5C, 0x5B, 0x59, 0x58, 0x57, 0x56, 0x55, 0x56,
            0x57, 0x58, 0x5A, 0x5C, 0x5D, 0x5F, 0x60, 0x62, 0x64, 0x66,
            0x68, 0x6A, 0x6C, 0x6F, 0x72, 0x74, 0x77, 0x79, 0x7B, 0x7C,
            0x7E, 0x7F, 0x7E, 0x7D, 0x7C, 0x7B, 0x7C, 0x7D, 0x7F, 0x7E,
            0x7C, 0x7B, 0x7A, 0x78, 0x77, 0x75, 0x73, 0x71, 0x6F, 0x71,
            0x74, 0x77, 0x7A, 0x7C, 0x7E, 0x7F, 0x7E, 0x7B, 0x79, 0x77,
            0x75, 0x73, 0x71, 0x6E, 0x6C, 0x6B, 0x69, 0x67, 0x66, 0x65,
            0x63, 0x62, 0x60, 0x5E, 0x5D, 0x5C, 0x5A, 0x59, 0x58, 0x57,
            0x56, 0x55, 0x54, 0x53, 0x52, 0x51, 0x50, 0x4F, 0x4E, 0x4D,
            0x4C, 0x4B, 0x4A, 0x49, 0x4B, 0x4C, 0x4E, 0x50, 0x53, 0x56,
            0x58, 0x5B, 0x5D, 0x5F, 0x62, 0x64, 0x66, 0x68, 0x6B, 0x6D,
            0x6F, 0x72, 0x74, 0x77, 0x78, 0x7A, 0x7C, 0x7D, 0x7E, 0x7F,
            0x7E, 0x7D, 0x7C, 0x7B, 0x79, 0x77, 0x78, 0x7A, 0x7C, 0x7F,
            0x7C, 0x7B, 0x7A, 0x79, 0x77, 0x75, 0x74, 0x72, 0x71, 0x6F,
            0x6E, 0x70, 0x72, 0x75, 0x78, 0x7A, 0x7D, 0x7E, 0x7F, 0x7D,
            0x7A, 0x77, 0x73, 0x6F, 0x6B, 0x69, 0x67, 0x66, 0x65, 0x64,
            0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6A, 0x6B, 0x6C,
            0x6E, 0x6F, 0x71, 0x73, 0x75, 0x78, 0x7A, 0x7C, 0x7E, 0x7F,
            0x7E, 0x7D, 0x7C, 0x7B, 0x7A, 0x79, 0x7B, 0x7D, 0x7F, 0x7E,
            0x7D, 0x7C, 0x7B, 0x7A, 0x79, 0x78, 0x76, 0x75, 0x72, 0x70,
            0x6F, 0x70, 0x73, 0x76, 0x79, 0x7B, 0x7E, 0x7F, 0x7D, 0x7B,
            0x78, 0x74, 0x70, 0x6D, 0x6A, 0x68, 0x67, 0x64, 0x63, 0x61,
            0x5F, 0x5D, 0x5B, 0x5A, 0x58, 0x56, 0x54, 0x53, 0x50, 0x4E,
            0x4C, 0x4A, 0x49, 0x47, 0x46, 0x44, 0x43, 0x42, 0x41, 0x40,
            0x3F, 0x3E, 0x3F, 0x40, 0x42, 0x44, 0x45, 0x47, 0x4A, 0x4D,
            0x51, 0x54, 0x58, 0x5B, 0x5E, 0x60, 0x63, 0x65, 0x67, 0x6A,
            0x6C, 0x6E, 0x71, 0x73, 0x75, 0x77, 0x79, 0x7A, 0x7B, 0x7C,
            0x7D, 0x7E, 0x7F, 0x7E, 0x7D, 0x7C, 0x7B, 0x7A, 0x7B, 0x7C,
            0x7E, 0x7F, 0x7E, 0x7C, 0x7B, 0x7A, 0x79, 0x78, 0x77, 0x76,
            0x75, 0x74, 0x76, 0x78, 0x7A, 0x7C, 0x7E, 0x7F, 0x7E, 0x7C,
            0x78, 0x74, 0x70, 0x6C, 0x69, 0x67, 0x64, 0x62, 0x61, 0x5F,
            0x5E, 0x5C, 0x59, 0x56, 0x53, 0x51, 0x4F, 0x4D, 0x4B, 0x4A,
            0x49, 0x48, 0x47, 0x48, 0x49, 0x4A, 0x4B, 0x4C, 0x4D, 0x4F,
            0x50, 0x52, 0x54, 0x56, 0x58, 0x5A, 0x5C, 0x5E, 0x60, 0x62,
            0x64, 0x66, 0x69, 0x6B, 0x6E, 0x72, 0x75, 0x78, 0x7B, 0x7D,
            0x7E, 0x7F, 0x7E, 0x7D, 0x7C, 0x7B, 0x7A, 0x78, 0x77, 0x76,
            0x74, 0x75, 0x78, 0x7A, 0x7D, 0x7F, 0x7D, 0x7C, 0x7B, 0x7A,
            0x79, 0x78, 0x77, 0x76, 0x74, 0x73, 0x71, 0x72, 0x75, 0x78,
            0x7B, 0x7D, 0x7F, 0x7E, 0x7C, 0x79, 0x75, 0x71, 0x6C, 0x68,
            0x65, 0x63, 0x61, 0x5F, 0x5D, 0x5B, 0x57, 0x54, 0x51, 0x4E,
            0x4B, 0x48, 0x46, 0x44, 0x42, 0x40, 0x3F, 0x3E, 0x3C, 0x3B,
            0x3A, 0x39, 0x38, 0x37, 0x36, 0x35, 0x34, 0x2A, 0x2C, 0x2E,
            0x31, 0x33, 0x36, 0x39, 0x3C, 0x3E, 0x42, 0x45, 0x49, 0x4C,
            0x51, 0x55, 0x5A, 0x5D, 0x60, 0x63, 0x65, 0x68, 0x6B, 0x6F,
            0x72, 0x75, 0x78, 0x7A, 0x7C, 0x7E, 0x7F, 0x7E, 0x7D, 0x7C,
            0x7B, 0x7A, 0x78, 0x77, 0x75, 0x74, 0x76, 0x7A, 0x7D, 0x7F,
            0x7E, 0x7D, 0x7C, 0x7B, 0x79, 0x77, 0x76, 0x77, 0x79, 0x7B,
            0x7D, 0x7F, 0x7E, 0x7C, 0x77, 0x71, 0x6D, 0x6A, 0x68, 0x66,
            0x64, 0x63, 0x62, 0x61, 0x62, 0x63, 0x64, 0x65, 0x66, 0x68,
            0x69, 0x6A, 0x6C, 0x6E, 0x6F, 0x71, 0x74, 0x76, 0x78, 0x7A,
            0x7B, 0x7D, 0x7E, 0x7F, 0x7E, 0x7D, 0x7C, 0x7B, 0x7A, 0x79,
            0x78, 0x7B, 0x7C, 0x7B, 0x7A, 0x79, 0x77, 0x75, 0x73, 0x72,
            0x71, 0x70, 0x6F, 0x71, 0x75, 0x79, 0x7C, 0x7F, 0x7D, 0x7C,
            0x7B, 0x79, 0x77, 0x75, 0x72, 0x71, 0x73, 0x75, 0x78, 0x7B,
            0x7D, 0x7F, 0x7C, 0x78, 0x72, 0x6A, 0x64, 0x5F, 0x59, 0x52,
            0x4D, 0x48, 0x43, 0x3F, 0x3B, 0x38, 0x34, 0x31, 0x2E, 0x2C,
            0x2A, 0x28, 0x27, 0x26, 0x25, 0x24, 0x23, 0x24, 0x25, 0x26,
            0x27, 0x28, 0x29, 0x2A, 0x2B, 0x2D, 0x2F, 0x31, 0x32, 0x34,
            0x35, 0x37, 0x39, 0x3B, 0x3C, 0x3E, 0x40, 0x42, 0x45, 0x47,
            0x4A, 0x4C, 0x50, 0x54, 0x58, 0x5B, 0x5E, 0x61, 0x63, 0x66,
            0x69, 0x6C, 0x6F, 0x73, 0x76, 0x79, 0x7C, 0x7D, 0x7F, 0x7E,
            0x7D, 0x7C, 0x7B, 0x7A, 0x79, 0x77, 0x78, 0x7A, 0x7D, 0x7F,
            0x7D, 0x7B, 0x7A, 0x78, 0x76, 0x73, 0x71, 0x6F, 0x71, 0x74,
            0x77, 0x7A, 0x7D, 0x7F, 0x7D, 0x78, 0x73, 0x6F, 0x6C, 0x69,
            0x67, 0x65, 0x64, 0x62, 0x61, 0x60, 0x5F, 0x60, 0x61, 0x62,
            0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6A, 0x6B, 0x6C,
            0x6D, 0x6E, 0x70, 0x72, 0x74, 0x76, 0x78, 0x7A, 0x7B, 0x7D,
            0x7E, 0x7F, 0x7E, 0x7D, 0x7E, 0x7F, 0x7E, 0x7D, 0x7B, 0x78,
            0x76, 0x73, 0x72, 0x75, 0x78, 0x7C, 0x7E, 0x7F, 0x7D, 0x7C,
            0x7B, 0x7A, 0x79, 0x78, 0x76, 0x74, 0x71, 0x70, 0x72, 0x75,
            0x78, 0x7B, 0x7D, 0x7F, 0x7E, 0x7D, 0x7C, 0x78, 0x72, 0x6C,
            0x67, 0x61, 0x5C, 0x56, 0x50, 0x4A, 0x46, 0x43, 0x3F, 0x3C,
            0x39, 0x37, 0x35, 0x32, 0x30, 0x2F, 0x2E, 0x2D, 0x2C, 0x2B,
            0x2C, 0x2D, 0x2F, 0x30, 0x31, 0x33, 0x34, 0x36, 0x37, 0x38,
            0x3A, 0x3B, 0x3D, 0x3E, 0x40, 0x42, 0x44, 0x46, 0x49, 0x4C,
            0x4F, 0x53, 0x57, 0x5A, 0x5D, 0x5F, 0x62, 0x64, 0x66, 0x69,
            0x6B, 0x6E, 0x71, 0x74, 0x76, 0x78, 0x7A, 0x7C, 0x7D, 0x7E,
            0x7F, 0x7E, 0x7D, 0x7C, 0x7A, 0x79, 0x78, 0x75, 0x74, 0x73,
            0x74, 0x77, 0x7A, 0x7C, 0x7F, 0x7E, 0x7B, 0x7A, 0x78, 0x75,
            0x72, 0x70, 0x6E, 0x6C, 0x6A, 0x68, 0x6A, 0x6C, 0x6F, 0x73,
            0x76, 0x7A, 0x7D, 0x7F, 0x7E, 0x7D, 0x7C, 0x7B, 0x7A, 0x78,
            0x73, 0x6D, 0x69, 0x66, 0x64, 0x62, 0x60, 0x5E, 0x5D, 0x5C,
            0x5B, 0x5C, 0x5D, 0x5E, 0x5F, 0x60, 0x61, 0x62, 0x63, 0x64,
            0x65, 0x66, 0x67, 0x68, 0x69, 0x6A, 0x6D, 0x6F, 0x71, 0x73,
            0x76, 0x78, 0x7A, 0x7C, 0x7D, 0x7E, 0x7F, 0x7E, 0x7D, 0x7C,
            0x7B, 0x7A, 0x79, 0x7A, 0x7D, 0x7C, 0x7B, 0x79, 0x77, 0x74,
            0x72, 0x71, 0x6F, 0x71, 0x75, 0x79, 0x7D, 0x7F, 0x7E, 0x7C,
            0x7B, 0x7A, 0x78, 0x77, 0x74, 0x72, 0x70, 0x71, 0x73, 0x76,
            0x79, 0x7B, 0x7D, 0x7E, 0x7F, 0x7E, 0x7D, 0x7C, 0x78, 0x72,
            0x6B, 0x65, 0x61, 0x5E, 0x5B, 0x57, 0x52, 0x4F, 0x4B, 0x48,
            0x47, 0x45, 0x44, 0x43, 0x42, 0x41, 0x42, 0x43, 0x44, 0x45,
            0x46, 0x48, 0x4A, 0x4C, 0x4F, 0x52, 0x55, 0x58, 0x5C, 0x5E,
            0x60, 0x63, 0x65, 0x67, 0x69, 0x6B, 0x6D, 0x70, 0x72, 0x75,
            0x77, 0x79, 0x7A, 0x7C, 0x7D, 0x7E, 0x7F, 0x7E, 0x7D, 0x7B,
            0x7A, 0x79, 0x77, 0x76, 0x75, 0x73, 0x72, 0x74, 0x78, 0x7B,
            0x7E, 0x7F, 0x7D, 0x7C, 0x7B, 0x7A, 0x79, 0x77, 0x76, 0x74,
            0x76, 0x78, 0x7B, 0x7E, 0x7F, 0x7C, 0x78, 0x76, 0x73, 0x70,
            0x6D, 0x6A, 0x68, 0x66, 0x64, 0x63, 0x64, 0x65, 0x66, 0x67,
            0x68, 0x69, 0x6A, 0x6B, 0x6C, 0x6D, 0x6E, 0x6F, 0x70, 0x71,
            0x73, 0x74, 0x76, 0x77, 0x79, 0x7B, 0x7C, 0x7D, 0x7E, 0x7F,
            0x7E, 0x7D, 0x7C, 0x7B, 0x7A, 0x79, 0x7A, 0x7B, 0x7C, 0x7B,
            0x7A, 0x79, 0x77, 0x74, 0x71, 0x6F, 0x6E, 0x6B, 0x6A, 0x6C,
            0x70, 0x75, 0x79, 0x7D, 0x7F, 0x7E, 0x7C, 0x7B, 0x7A, 0x79,
            0x78, 0x77, 0x76, 0x75, 0x73, 0x71, 0x6D, 0x6B, 0x69, 0x6A,
            0x6C, 0x6F, 0x72, 0x75, 0x77, 0x79, 0x7B, 0x7C, 0x7D, 0x7E,
            0x7F, 0x7C, 0x78, 0x72, 0x6C, 0x67, 0x61, 0x5C, 0x57, 0x52,
            0x4E, 0x4A, 0x46, 0x43, 0x41, 0x3E, 0x3C, 0x3B, 0x3A, 0x39
        ]
    ]
};

/////////////////////////////////////////////////////////////////////
// Base Component Overrides
/////////////////////////////////////////////////////////////////////

// This should be a static property, so make it one
components.Button.types = components.Button.prototype.types;

components.Component.prototype.send = function (/** @type {number} */ value) {
    // This Override is supposed to make integration of automatic assignment of elements easier.
    // Right now it just allows specifying the input and output bytes (even though the input bytes don't do anything right now.)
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

/////////////////////////////////////////////////////////////////////
// Base Components
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.Button = class Button extends components.Button {
    /** @param {Partial<NumarkNS4FX.Button>} options */
    constructor(options) {
        super(options);
    }
};

NumarkNS4FX.Button.prototype.on = NumarkNS4FX.config.ledOn;
NumarkNS4FX.Button.prototype.off = NumarkNS4FX.config.ledOff;

NumarkNS4FX.VirtualButton = class VirtualButton extends NumarkNS4FX.Button {
    /** @param {Partial<NumarkNS4FX.VirtualButton>} options */
    constructor(options) {
        super(options);
    }

    /** @returns {boolean} */
    isPressed() {
        return this.pressed;
    }

    /** @param {boolean} pressed */
    setPressed(pressed) {
        this.pressed = !!pressed;
        // @ts-ignore
        this.output(this.outGetValue());
    }
};

NumarkNS4FX.VirtualButton.prototype.pressed = false;

NumarkNS4FX.VirtualButton.InMixin = {
    inSetValue: function (/** @type {number} */ value) {
        console.log("inSetValue", value);
        this.setPressed(!!value);
    },
    inSetParameter: function (/** @type {number} */ value) {
        this.setPressed(!!value);
    },
    inGetValue: function () {
        return this.isPressed() ? 1 : 0
    },
    inGetParameter: function () {
        return this.isPressed() ? 0 : 1;
    },
};

NumarkNS4FX.VirtualButton.OutMixin = {
    outSetValue: function (/** @type {number} */ value) {
        this.setPressed(!!value);
    },
    outSetParameter: function (/** @type {number} */ value) {
        this.setPressed(!!value);
    },
    outGetValue: function () {
        return this.isPressed() ? 0 : 1;
    },
    outGetParameter: function () {
        return this.isPressed() ? 0 : 1;
    },
};

Object.assign(NumarkNS4FX.VirtualButton.prototype, NumarkNS4FX.VirtualButton.InMixin);
Object.assign(NumarkNS4FX.VirtualButton.prototype, NumarkNS4FX.VirtualButton.OutMixin);

NumarkNS4FX.ShiftableComponent = class ShiftableComponent extends components.Component {
    /** @param {Partial<NumarkNS4FX.ShiftableComponent>} options */
    constructor(options) {
        super(options);
        this.connect();
    }

    /**
     * @param {number} channel
     * @param {number} control
     * @param {number} value
     * @param {number} status
     * @param {string} group
     */
    input(channel, control, value, status, group) {
        if (this.isShifted) {
            this.shifted?.input(channel, control, value, status, group);
        } else {
            this.default?.input(channel, control, value, status, group);
        }
    }

    shift() {
        this.isShifted = true;
        if (this.isConnected) {
            this.default?.disconnect();
            this.shifted?.connect();
            this.shifted?.trigger();
        }
    }

    unshift() {
        this.isShifted = false;
        if (this.isConnected) {
            this.shifted?.disconnect();
            this.default?.connect();
            this.default?.trigger();
        }
    }

    connect() {
        this.isConnected = true;
        (this.isShifted ? this.shifted : this.default)?.connect();
    }

    disconnect() {
        console.log("disconnect() called");
        this.isConnected = false;
        (this.isShifted ? this.shifted : this.default)?.disconnect();
    }

    trigger() {
        console.log("trigger() called");
        (this.isShifted ? this.shifted : this.default)?.trigger();
    }
};

NumarkNS4FX.ShiftableComponent.prototype.outConnect = false;
NumarkNS4FX.ShiftableComponent.prototype.isConnected = false;
NumarkNS4FX.ShiftableComponent.prototype.isShifted = false;
/** @type {components.Component | undefined} */
NumarkNS4FX.ShiftableComponent.prototype.default = undefined;
/** @type {components.Component | undefined} */
NumarkNS4FX.ShiftableComponent.prototype.shifted = undefined;

NumarkNS4FX.ShortOrLongPressButton = class ShortOrLongPressButton extends components.Button {
    /** @param {Partial<ShortOrLongPressButton>} options */
    constructor(options) {
        super(options);
    }

    /**
     * @param {number} _channel
     * @param {number} _control
     * @param {number} _value
     * @param {number} _status
     * @param {string} _group
     */
    shortPress(_channel, _control, _value, _status, _group) {
    }

    /**
     * @param {number} _channel
     * @param {number} _control
     * @param {number} _value
     * @param {number} _status
     * @param {string} _group
     */
    longPress(_channel, _control, _value, _status, _group) {
    }

    /**
     * @param {number} channel
     * @param {number} control
     * @param {number} value
     * @param {number} status
     * @param {string} group
     * @override
     */
    input(channel, control, value, status, group) {
        if (this.isPress(channel, control, value, status)) {
            // Don't do anything yet, wait for either the long press
            // timer to expire or for the button to be released.
            this.isLongPressed = false;
            this.longPressTimer = engine.beginTimer(this.longPressTimeout, () => {
                this.isLongPressed = true;
                this.longPressTimer = 0;
                this.longPress(channel, control, value, status, group);
            }, true);
        } else {
            if (!this.isLongPressed) {
                this.shortPress(channel, control, value, status, group);
            }
            if (this.longPressTimer !== 0) {
                engine.stopTimer(this.longPressTimer);
                this.longPressTimer = 0;
            }
            this.isLongPressed = false;
        }
    }
};

NumarkNS4FX.SelectorButton = class SelectorButton extends NumarkNS4FX.Button {
    /** @param {Partial<NumarkNS4FX.SelectorButton>} options */
    constructor(options) {
        super(options);
    }

    /**
     * @param {number} value
     */
    inSetValue(value) {
        engine.setValue(this.group, this.inKey, value > 0 ? this.onValue : this.offValue);
    }

    /**
     * @returns {number}
     */
    inGetValue() {
        return engine.getValue(this.group, this.inKey) === this.onValue ? 1 : 0;
    }

    /**
     * @param {number} value
     * @returns {number}
     * @override
     */
    outValueScale(value) {
        return value === this.onValue ? this.on : this.off;
    }
};

NumarkNS4FX.SelectorButton.prototype.onValue = 0;
NumarkNS4FX.SelectorButton.prototype.offValue = 0;

/////////////////////////////////////////////////////////////////////
// Controller Screens
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.screen = {
    /**
     * @param {number} position - A value between 0.0 and 1.0 representing the position in the track
     * @param {number} duration - The total duration of the track in seconds
     * @returns {number} The time in milliseconds
     */
    timeMs: function (position, duration) {
        return Math.round(duration * position * 1000);
    },

    /**
     * Set the total song duration displayed on the deck screen.
     *
     * @param {number} deck Deck number (1-4)
     * @param {number} durationMs Duration in milliseconds
     */
    sendScreenDurationMidi: function (deck, durationMs) {
        midi.sendSysexMsg(NumarkNS4FX.sysexMessages.displayDuration(deck, durationMs));
    },

    /**
     * Set the current song position displayed on the deck screen (time elapsed or time remaining).
     *
     * @param {number} deck Deck number (1-4)
     * @param {number} timeMs Time in milliseconds
     */
    sendScreenTimeMidi: function (deck, timeMs) {
        midi.sendSysexMsg(NumarkNS4FX.sysexMessages.displayTime(deck, timeMs));
    },

    /**
     * Set the BPM displayed on the deck screen.
     *
     * BPM is displayed as NNN.N for 0 <= BPM < 200, and as
     * NNN for 200 <= BPM <= 250 (display value caps out at 250)
     *
     * @param {number} deck Deck number (1-4)
     * @param {number} bpm BPM value as float
     */
    sendScreenBpmMidi: function (deck, bpm) {
        midi.sendSysexMsg(NumarkNS4FX.sysexMessages.displayBpm(deck, bpm));
    },

    /**
     * Set the speed percentage displayed on the deck screen.
     *
     * @param {number} deck Deck number (1-4)
     * @param {number} speed Speed percentage as float
     * @returns
     */
    sendScreenSpeedMidi: function (deck, speed) {
        midi.sendSysexMsg(NumarkNS4FX.sysexMessages.displaySpeed(deck, speed));
    },
};

NumarkNS4FX.Decks = /** @type {components.ComponentContainer<NumarkNS4FX.Deck>} */ (/** @type {any} */ (new components.ComponentContainer()));

/**
 * @param {'left' | 'right'} side
 * @returns {NumarkNS4FX.Deck}
 */
NumarkNS4FX.getActiveDeck = function (/** @type {"left" | "right"} */ side) {
    if (side === "left") {
        if (NumarkNS4FX.Decks[1].active) {
            return NumarkNS4FX.Decks[1];
        } else {
            return NumarkNS4FX.Decks[3];
        }
    } else if (side === "right") {
        if (NumarkNS4FX.Decks[2].active) {
            return NumarkNS4FX.Decks[2];
        } else {
            return NumarkNS4FX.Decks[4];
        }
    }
};

NumarkNS4FX.init = function () {
    for (let i = 1; i <= 4; i++) {
        // Array indexing is based on 1 because it makes more sense in the XML
        NumarkNS4FX.Decks[i] = new NumarkNS4FX.Deck(i);
        NumarkNS4FX.Decks[i].startup();
    }

    NumarkNS4FX.topLevel = new NumarkNS4FX.TopLevelControls();
    NumarkNS4FX.topLevel.startup();

    NumarkNS4FX.beats = new NumarkNS4FX.BeatsKnob();
    NumarkNS4FX.browse = new NumarkNS4FX.BrowseKnob();

    let skipInit = false;

    if (!skipInit) {
        // Setup fader cut buttons
        if (NumarkNS4FX.config.faderCutsMode === "disabled" || NumarkNS4FX.config.faderCutsMode === "top_pads") {
            midi.sendSysexMsg(NumarkNS4FX.sysexMessages.initializeLiteMode);
        } else if (NumarkNS4FX.config.faderCutsMode === "top_and_bottom_pads") {
            midi.sendSysexMsg(NumarkNS4FX.sysexMessages.initializeProMode);
        }

        // Query controller for component status
        midi.sendSysexMsg(NumarkNS4FX.sysexMessages.controllerStatus);

        // Zero vu meters
        midi.sendShortMsg(0xBF, 0x44, 0);
        midi.sendShortMsg(0xBF, 0x45, 0);
    }

    // Setup vumeter tracking
    if (NumarkNS4FX.config.enableVuMeter) {
        engine.makeUnbufferedConnection("[Channel1]", "vu_meter", NumarkNS4FX.vuCallback);
        engine.makeUnbufferedConnection("[Channel2]", "vu_meter", NumarkNS4FX.vuCallback);
        engine.makeUnbufferedConnection("[Channel3]", "vu_meter", NumarkNS4FX.vuCallback);
        engine.makeUnbufferedConnection("[Channel4]", "vu_meter", NumarkNS4FX.vuCallback);
        engine.makeUnbufferedConnection("[Main]", "vu_meter_left", NumarkNS4FX.vuCallback);
        engine.makeUnbufferedConnection("[Main]", "vu_meter_right", NumarkNS4FX.vuCallback);
    }
};

NumarkNS4FX.shutdown = function () {
    for (let i = 1; i <= 4; i++) {
        // Array indices are 1-based here, see init method for explanation.
        NumarkNS4FX.Decks[i].shutdown();
    }
};

/////////////////////////////////////////////////////////////////////
// Pad Banks
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.PadBank = class PadBank extends components.ComponentContainer {
    /**
     * @param {object} options
     * @param {string} options.group
     * @param {NumarkNS4FX.Deck} options.deck
     * @param {number} options.number
     * @param {number[]} options.switchButtonMidi
     */
    constructor(options) {
        super({});

        let bank = this;
        let deck = options.deck;
        this.group = options.group;
        this.active = false;
        this.number = options.number;
        this.pads = /** @type {components.ComponentContainer<components.Button & {enabled: boolean}>} */ (new components.ComponentContainer());

        this.switchButton = new NumarkNS4FX.Button({
            midi: options.switchButtonMidi,
            type: components.Button.types.toggle,
            inGetValue: function () {
                return deck.padBanks.activeNumber == bank.number ? 1 : 0;
            },
            inSetValue: function (value) {
                deck.padBanks.setActive(bank.number);
            },
            trigger: function () {
                let value = this.inGetValue();
                this.send(this.outValueScale(value));
            },
        });
    }


    /**
     * @param {boolean} isShifted
     * @param {number} padNumber
     * @param {number} channel
     * @param {number} control
     * @param {number} value
     * @param {number} status
     * @param {string} group
     */
    padInput(isShifted, padNumber, channel, control, value, status, group) {
        this.pads[padNumber].input(channel, control, value, status, group);
    }

    /**
     * Enable/disable this pad bank.
     *
     * @param {boolean} value Whether to enable or disable the pad bank
     */
    setActive(value) {
        if (this.active == value) {
            return;
        }
        this.active = value;
        this.activeChanged(value);
    }

    /**
     * Invoked when this pad bank becomes active or inactive.
     *
     * @param {boolean} value Whether the pad bank is now active
     */
    activeChanged(value) {
        this.pads.forEachComponent(function (component) {
            component.enabled = value;
        });
    }

    trigger() {
        this.forEachComponent(function (component) {
            component.trigger();
        }, true);
    }
};

NumarkNS4FX.PadBanks = class PadBanks extends components.ComponentContainer {
    constructor(initialLayer) {
        super(initialLayer);
    }


    /**
     * @param {number} channel
     * @param {number} control
     * @param {number} value
     * @param {number} status
     * @param {string} group
     */
    padInput(channel, control, value, status, group) {
        if (control < 20 || control > 35) {
            console.error("Pad control number out of range:", control);
        }
        const isShifted = control >= 28;
        const padIndex = isShifted ? control - 28 : control - 20;
        const padNumber = padIndex + 1;
        this.currentActive().padInput(isShifted, padNumber, channel, control, value, status, group);
    }

    /** @param {number} bankNumber */
    setActive(bankNumber) {
        this.activeNumber = bankNumber;
        this.forEachComponentContainer(function (container) {
            if (container instanceof NumarkNS4FX.PadBank) {
                container.setActive(container.number == bankNumber);
                container.trigger();
            }
        });
    }

    /** @returns {NumarkNS4FX.PadBank} */
    currentActive() {
        return this[this.activeNumber];
    }

    trigger() {
        this.forEachComponentContainer(function (container) {
            if (container instanceof NumarkNS4FX.PadBank) {
                container.trigger();
            }
        });
    }
};

NumarkNS4FX.PadBanks.prototype.activeNumber = 1;

/////////////////////////////////////////////////////////////////////
// Hotcue Buttons
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.HotcueButton = class HotcueButton extends components.HotcueButton {
    /** @param {Partial<NumarkNS4FX.HotcueButton>} options */
    constructor(options) {
        let optionsWithOverrides = Object.assign({
            outKey: "hotcue_" + options.number + "_type",
            valueMap: Object.assign({
                off: options.off,
                loop: options.on,
                normal: options.on,
                other: options.on,
            }, options.valueMap ?? {}),
        }, options);

        super(optionsWithOverrides);

        // Type hints for TypeScript compiler - @member annotation isn't supported.
        if (false) {
            this.valueMap = { off: 0, normal: 0, loop: 0, other: 0 };
        }
    }

    /**
     * @param {number} value
     * @this {NumarkNS4FX.HotcueButton}
     */
    output(value) {
        if (this.enabled) {
            components.HotcueButton.prototype.output.call(this, value);
        }
    }

    /**
     * @param {number} value
     * @returns {number}
     * @this {NumarkNS4FX.HotcueButton}
     */
    outValueScale(value) {
        if (value == 0) {
            return this.valueMap.off || this.off;
        } else if (value == 1) {
            return this.valueMap.normal || this.on;
        } else if (value == 4) {
            return this.valueMap.loop || this.on;
        } else {
            // Unknown hotcue type...
            return this.valueMap.other || this.on;
        }
    }

    /**
     * @param {number} value
     * @this {NumarkNS4FX.HotcueButton}
     */
    inSetValue(value) {
        NumarkNS4FX.faderCutsWorkaround.currentIndex = 0;
        components.HotcueButton.prototype.inSetValue.call(this, value);
    }
};

NumarkNS4FX.HotcueButton.prototype.enabled = false;

NumarkNS4FX.HotcueBank = class HotcueBank extends NumarkNS4FX.PadBank {
    /**
     * @param {object} options
     * @param {string} options.group
     * @param {NumarkNS4FX.Deck} options.deck
     * @param {number} options.number
     * @param {number[]} options.switchButtonMidi
     * @param {number} options.bankOffset
     * @param {number} options.bankSize
     */
    constructor(options) {
        super(options);

        let hotcueOffset = options.bankOffset;
        let hotcueCount = options.bankSize;

        // Array indexing is based on 1 because it makes more sense in the XML
        for (let i = 0; i < hotcueCount; i++) {
            let hotcueNumber = i + 1 + hotcueOffset;
            let indexInBank = i;
            let numberInBank = 1 + indexInBank;

            // Multiple virtual hotcue buttons share a single real
            // button - that's why we have to use banks.
            this.pads[numberInBank] = new NumarkNS4FX.HotcueButton({
                midi: [0x94 + options.deck.channel, 0x14 + indexInBank],
                /* Connected Control */
                group: this.group,
                number: hotcueNumber,
                /* MIDI Mapping */
                sendShifted: true,
                shiftControl: true,
                shiftOffset: 8,
                valueMap: {
                    off: 0,
                    normal: 3,
                    loop: 127,
                    other: 10,
                },
            });
        }
    }
};

/////////////////////////////////////////////////////////////////////
// Pitch Play Buttons
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.PitchPlayBank = class PitchPlayBank extends NumarkNS4FX.PadBank {
    /**
     * @param {object} options
     * @param {string} options.group
     * @param {NumarkNS4FX.Deck} options.deck
     * @param {number} options.number
     * @param {number[]} options.switchButtonMidi
     * @param {number} options.bankSize
     * @param {"up" | "middle" | "down"} options.bankLayout
     */
    constructor(options) {
        super(options);

        const numButtons = options.bankSize;
        const pitchValues = NumarkNS4FX.PitchPlayBank.pitchLayouts[options.bankLayout];

        // Pitch play buttons
        for (let i = 0; i < numButtons; i++) {
            const pitchValue = pitchValues[i];
            this[i + 1] = new NumarkNS4FX.VirtualButton({
                midi: [0x94 + options.deck.channel, 0x14 + i],
                group: options.group,
            });
        }
    }
};

NumarkNS4FX.PitchPlayBank.pitchLayouts = {
    up: [4, 5, 6, 7, 0, 1, 2, 3],
    middle: [0, 1, 2, 3, -4, -3, -2, -1],
    down: [-3, -2, -1, 0, -7, -6, -5, -4],
};

/////////////////////////////////////////////////////////////////////
// Loop Button Helpers
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.loopSize = {
    values: [
        "1/64", "1/32", "1/16", "1/8", "1/4", "1/2",
        "1", "2", "4", "8", "16", "32", "64", "128",
        "256", "512", "1024"
    ],

    /**
     * @param {string} loopSize
     * @returns {number}
     */
    getSizeInBeats(loopSize) {
        return Math.pow(2, this.getExponent(loopSize));
    },


    /**
     * @param {string} loopSize
     * @returns {number}
     */
    getExponent(loopSize) {
        const index = this.values.indexOf(loopSize);
        if (index === -1) {
            throw new Error(`Invalid loop size name: ${loopSize}`);
        }
        return index - this.values.indexOf("1");
    },

    /**
     * @param {string} baseLoopSize
     * @param {number} offset
     * @returns {string}
     */
    relativeTo(baseLoopSize, offset) {
        const index = this.values.indexOf(baseLoopSize);
        if (index === -1) {
            throw new Error(`Invalid loop size name: ${baseLoopSize}`);
        }
        const newIndex = index + offset;
        if (newIndex < 0 || newIndex >= this.values.length) {
            throw new Error(`Loop size index out of range: ${newIndex}`);
        }
        return this.values[newIndex];
    },
};

NumarkNS4FX.LoopButton = class LoopButton extends components.Button {
    /** @param {Partial<NumarkNS4FX.LoopButton>} options */
    constructor(options) {
        super(Object.assign({
            key: `${options.roll ? "beatlooproll" : "beatloop"}_${options.reverse ? "r" : ""}${options.loopSize}`,
        }, options));

    }

    /**
     * @param {number} channel
     * @param {number} control
     * @param {number} value
     * @param {number} status
     * @param {string} group
     * @override
     */
    input(channel, control, value, status, group) {
        if (this.isPress(channel, control, value, status)) {
            this.inSetValue(1);
        } else if (this.inGetValue() > 0) {
            // Write 0 only if our beatloop is still active.
            // This avoids accidentally disabling other beatloops
            // that have been enabled in the meantime.
            //
            // It could make sense to fix this in the Mixxx core,
            // as it is kind of a bug - writing 0 again should not
            // cause a state change.
            this.inSetValue(0);
        }
    }
};

NumarkNS4FX.LoopButton.prototype.on = NumarkNS4FX.config.ledOn;
NumarkNS4FX.LoopButton.prototype.off = NumarkNS4FX.config.ledOff;
NumarkNS4FX.LoopButton.prototype.loopSize = 1;
NumarkNS4FX.LoopButton.prototype.reverse = false;
NumarkNS4FX.LoopButton.prototype.roll = false;

/////////////////////////////////////////////////////////////////////
// Auto Loop Buttons
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.AutoLoopBank = class AutoLoopBank extends NumarkNS4FX.PadBank {
    /**
     * @param {object} options
     * @param {string} options.group
     * @param {NumarkNS4FX.Deck} options.deck
     * @param {number} options.number
     * @param {number[]} options.switchButtonMidi
     * @param {number} options.bankSize
     * @param {boolean} [options.reverseOrder]
     */
    constructor(options) {
        super(options);

        const smallestLoopSize = "1";
        const numButtons = options.bankSize;

        // Auto loop buttons
        for (let i = 0; i < numButtons; i++) {
            let loopSizeIndex = (options.reverseOrder !== false ? i : numButtons - i - 1);
            let loopSizeBeats = NumarkNS4FX.loopSize.getSizeInBeats(
                NumarkNS4FX.loopSize.relativeTo(smallestLoopSize, loopSizeIndex));

            this.pads[i + 1] = new NumarkNS4FX.LoopButton({
                midi: [0x94 + options.deck.channel, 0x14 + i],
                /* Connected Control */
                group: options.group,
                loopSize: loopSizeBeats,
                roll: false,
                reverse: false,
            });
        }
    }
};

/////////////////////////////////////////////////////////////////////
// Loop Roll Buttons
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.LoopRollBank = class LoopRollBank extends NumarkNS4FX.PadBank {
    /**
     * @param {object} options
     * @param {string} options.group
     * @param {NumarkNS4FX.Deck} options.deck
     * @param {number} options.number
     * @param {number[]} options.switchButtonMidi
     * @param {number} options.bankSize
     * @param {boolean} [options.reverseOrder]
     */
    constructor(options) {
        super(options);

        const smallestLoopSize = "1";
        const numButtons = options.bankSize;

        // Auto loop rollbuttons
        for (let i = 0; i < numButtons; i++) {
            let loopSizeIndex = (options.reverseOrder !== false ? i : numButtons - i - 1);
            let loopSizeBeats = NumarkNS4FX.loopSize.getSizeInBeats(
                NumarkNS4FX.loopSize.relativeTo(smallestLoopSize, loopSizeIndex));

            this.pads[i + 1] = new NumarkNS4FX.LoopButton({
                midi: [0x94 + options.deck.channel, 0x14 + i],
                group: options.group,
                loopSize: loopSizeBeats,
                roll: true,
                reverse: false,
            });
        }
    }
};

/////////////////////////////////////////////////////////////////////
// Slicer Buttons
/////////////////////////////////////////////////////////////////////

// The slicer buttons currently do nothing, as that feature has not
// been implemented in Mixxx yet. This is just a placeholder implementation
// to light up the buttons when pressed.

NumarkNS4FX.SlicerBank = class SlicerBank extends NumarkNS4FX.PadBank {
    /**
     * @param {object} options
     * @param {string} options.group
     * @param {NumarkNS4FX.Deck} options.deck
     * @param {number} options.number
     * @param {number[]} options.switchButtonMidi
     * @param {number} options.bankSize
     */
    constructor(options) {
        super(options);

        // Slicer buttons
        for (let i = 0; i < options.bankSize; i++) {
            this.pads[i + 1] = new NumarkNS4FX.VirtualButton({
                midi: [0x94 + options.deck.channel, 0x14 + i],
                group: options.group,
            });
        }
    }
};

/////////////////////////////////////////////////////////////////////
// Fader Cut Buttons
/////////////////////////////////////////////////////////////////////

// The fader cuts are implemented by the controller firmware itself,
// so we don't need to do any actual work here, except for lighting
// up the button LED while it's pressed.

NumarkNS4FX.FaderCutsBank = class FaderCutBank extends NumarkNS4FX.PadBank {
    /**
     * @param {object} options
     * @param {string} options.group
     * @param {NumarkNS4FX.Deck} options.deck
     * @param {number} options.number
     * @param {number[]} options.switchButtonMidi
     * @param {number} options.bankSize
     */
    constructor(options) {
        super(options);

        // Fader Cut buttons
        for (let i = 0; i < options.bankSize; i++) {
            this.pads[i + 1] = new components.VirtualButton({
                midi: [0x94 + options.deck.channel, 0x14 + i],
                group: options.group,
            });
        }
    }
};

/////////////////////////////////////////////////////////////////////
// Sampler Buttons
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.SamplerButton = class SamplerButton extends components.SamplerButton {
    /** @param {Partial<NumarkNS4FX.SamplerButton>} options */
    constructor(options) {
        super(options);
    }
};

NumarkNS4FX.SamplerButton.prototype.on = NumarkNS4FX.config.ledOn;
NumarkNS4FX.SamplerButton.prototype.off = NumarkNS4FX.config.ledOff;

NumarkNS4FX.SamplerBank = class SamplerBank extends NumarkNS4FX.PadBank {
    /**
     * @param {object} options
     * @param {string} options.group
     * @param {NumarkNS4FX.Deck} options.deck
     * @param {number} options.number
     * @param {number[]} options.switchButtonMidi
     * @param {number} options.bankSize
     * @param {number} options.bankOffset
     */
    constructor(options) {
        super(options);

        // Sampler buttons
        for (let i = 0; i < options.bankSize; i++) {
            const numberInBank = i + 1;
            const samplerNumber = i + options.bankOffset + 1;

            this.pads[numberInBank] = new NumarkNS4FX.SamplerButton({
                midi: [0x94 + options.deck.channel, 0x14 + i],
                number: samplerNumber,
                volumeByVelocity: false,
            });
        }
    }
};

/////////////////////////////////////////////////////////////////////
// Scratch Bank Buttons
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.ScratchBank = class ScratchBank extends NumarkNS4FX.PadBank {
    /**
     * @param {object} options
     * @param {string} options.group
     * @param {NumarkNS4FX.Deck} options.deck
     * @param {number} options.number
     * @param {number[]} options.switchButtonMidi
     * @param {number} options.bankSize
     * @param {number} options.bankOffset
     */
    constructor(options) {
        super(options);

        // Possible modes: clone, load, move
        const cloneTrack = false

        // Scratch Bank buttons
        for (let i = 0; i < options.bankSize; i++) {
            let number = i + 1 + options.bankOffset;
            this.pads[i + 1] = new NumarkNS4FX.SelectorButton({
                midi: [0x94 + options.deck.channel, 0x14 + i],
                group: options.group,
                key: cloneTrack ? 'CloneFromSampler' : 'LoadTrackFromSampler',
                onValue: number,
                offValue: 0,
            });
        }
    }
};

/////////////////////////////////////////////////////////////////////
// Jog Wheel
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.JogWheel = class JogWheel {
    /**
     * @param {object} options
     * @param {number} options.deck
     * @param {string} options.group
     */
    constructor(options) {
        this.deck = options.deck;
        this.deck_channel = this.deck - 1;
        Object.assign(this, options);
    }

    ////////////////////////////////////////////////////////////////
    // Scratch On/Off Button
    ////////////////////////////////////////////////////////////////

    startup() {
        // Initialize wheel mode
        this.wheelEnabled = NumarkNS4FX.config.enableWheelOnStartup;
        midi.sendShortMsg(0x90 + this.deck_channel, 0x07, this.wheelEnabled ? 0x7F : 0x01);
    }

    /**
     * Called when the jog wheel scratch on/off button is pressed.
     *
     * @param {number} channel
     * @param {number} _control
     * @param {number} value
     * @param {number} _status
     * @param {string} _group
     */
    wheelToggle(channel, _control, value, _status, _group) {
        if (value != 0x7F) return;
        this.wheelEnabled = !this.wheelEnabled;
        let on_off = 0x01;
        if (this.wheelEnabled) on_off = 0x7F;
        midi.sendShortMsg(0x90 + channel, 0x07, on_off);
    }

    /////////////////////////////////////////////////////////////////
    // After-Touch Delay
    /////////////////////////////////////////////////////////////////

    // These functions track if the user has let go of the jog wheel
    // but it is still spinning, and stop scratching only when it
    // has slowed to a stop (or nearly so).

    /** @param {number} tick */
    resetScratchTimer(tick) {
        if (!this.scratch_timer) return;
        this.scratch_tick = tick;
    }
    startScratchTimer() {
        if (this.scratch_timer) return;
        this.scratch_tick = 0;
        this.scratch_timer = engine.beginTimer(20, () => this.scratchTimerCallback());
    }
    stopScratchTimer() {
        if (this.scratch_timer) {
            engine.stopTimer(this.scratch_timer);
        }
        this.scratch_timer = null;
    }
    scratchTimerCallback() {
        // Here we see if the platter is still physically moving even though the
        // platter is not being touched. For forward motion, we stop scratching
        // before the platter has physically stopped  and delay a little longer
        // when moving back. This is to mimic actual vinyl better.
        if ((this.scratch_direction // forward
            && Math.abs(this.scratch_tick) > 2)
            || (!this.scratch_direction // backward
                && Math.abs(this.scratch_tick) > 1)) {
            // Reset tick detection, and check again in 20ms
            this.scratch_tick = 0;
            return;
        }

        this.scratchDisable();
    }
    scratchDisable() {
        this.searching = false;
        this.stopScratchTimer();
        engine.scratchDisable(this.deck, false);
    }
    scratchEnable() {
        let alpha = 1.0 / 8;
        let beta = alpha / 32;

        engine.scratchEnable(this.deck, 1240, 33 + 1 / 3, alpha, beta);
        this.stopScratchTimer();
    }

    /////////////////////////////////////////////////////////////////
    // Touch Detection
    /////////////////////////////////////////////////////////////////

    /**
     * Called when the jog wheel is touched or released.
     *
     * @param {number} channel
     * @param {number} control
     * @param {number} value
     * @param {number} status
     * @param {string} group
     */
    wheelTouch(channel, control, value, status, group) {
        // Ignore touch events if not in vinyl mode
        if (!NumarkNS4FX.shift
            && !this.searching
            && !this.wheelEnabled
            && value != 0) {
            return;
        }

        this.touching = 0x7F == value;

        // Don't start scratching if shift is pressed
        if (value === 0x7F
            && !NumarkNS4FX.shift
            && !this.searching) {
            this.scratchEnable();
        }
        else if (value === 0x7F
            && (NumarkNS4FX.shift || this.searching)) {
            this.scratchDisable();
            this.searching = true;
            this.stopScratchTimer();
        }
        else { // If button up
            this.startScratchTimer();
        }
    }

    /////////////////////////////////////////////////////////////////
    // Wheel Movement Detection
    /////////////////////////////////////////////////////////////////

    /**
     * Called when the jog wheel is being moved.
     *
     * @param {number} channel
     * @param {number} _control
     * @param {number} value
     * @param {number} _status
     * @param {string} group
     */
    wheelTurn(channel, _control, value, _status, group) {
        let deck = channel + 1;
        let direction;
        let newValue;
        if (value < 64) {
            direction = true;
        } else {
            direction = false;
        }

        // If the platter is spun fast enough, value will wrap past the 64 midpoint
        // but the platter will be spinning in the opposite direction we expect it
        // to be
        let delta = Math.abs(this.last_scratch_tick - value);
        if (this.scratch_direction !== null && this.scratch_direction != direction && delta < 64) {
            direction = !direction;
        }

        if (direction) {
            newValue = value;
        } else {
            newValue = value - 128;
        }

        // Detect searching the track
        if (this.searching) {
            let position = engine.getValue(group, 'playposition');
            if (position <= 0) position = 0;
            if (position >= 1) position = 1;
            engine.setValue(group, 'playposition', position + newValue * 0.0001);
            this.resetScratchTimer(newValue);
            return;
        }

        // Stop scratching if the wheel direction changes
        // and the platter is not being touched
        if (this.scratch_direction === null) {
            this.scratch_direction = direction;
        }
        else if (this.scratch_direction != direction) {
            if (!this.touching) {
                this.scratchDisable();
            }
            this.scratch_accumulator = 0;
        }

        this.last_scratch_tick = value;
        this.scratch_direction = direction;
        this.scratch_accumulator += Math.abs(newValue);

        // handle scratching
        if (engine.isScratching(deck)) {
            engine.scratchTick(deck, newValue); // Scratch!
            this.resetScratchTimer(newValue);
        }
        // handle beat jumping
        else if (NumarkNS4FX.shift) {
            if (this.scratch_accumulator > 61) {
                this.scratch_accumulator -= 61;
                if (direction) { // forward
                    engine.setParameter(group, 'beatjump_1_forward', 1);
                } else {
                    engine.setParameter(group, 'beatjump_1_backward', 1);
                }
            }
        }
        // handle pitch bending
        else {
            engine.setValue(group, 'jog', newValue * 0.1); // Pitch bend
        }
    }
};

NumarkNS4FX.JogWheel.prototype.wheelEnabled = false;

/** @type {number | null} */
NumarkNS4FX.JogWheel.prototype.scratch_timer = null; // initialized before use (null is an acceptable value)
/** @type {number | null} */
NumarkNS4FX.JogWheel.prototype.scratch_tick = null;  // initialized before use

NumarkNS4FX.JogWheel.prototype.touching = false;
NumarkNS4FX.JogWheel.prototype.searching = false;

/** @type {boolean | null} */
NumarkNS4FX.JogWheel.prototype.scratch_direction = null; // true == forward
NumarkNS4FX.JogWheel.prototype.scratch_accumulator = 0;
NumarkNS4FX.JogWheel.prototype.last_scratch_tick = 0;

/////////////////////////////////////////////////////////////////////
// Deck Component
/////////////////////////////////////////////////////////////////////

/** @typedef {InstanceType<typeof NumarkNS4FX.Deck>} NumarkNS4FX.Deck */
NumarkNS4FX.Deck = class Deck extends components.Deck {
    /** @param {number} number */
    constructor(number) {
        super(number);

        // Number is the deck number as a 1-based index
        // Channel is the deck number as a 0-based index
        const deck = this;
        const channel = number - 1;

        this.number = number;
        this.channel = channel;
        this.group = "[Channel" + number + "]";

        //////////////////////////////////////////////////////////////////
        // Deck Switching (Left: Deck 1 <=> 3, Deck 2 <=> 4)
        //////////////////////////////////////////////////////////////////
        this.active = (number == 1 || number == 2);

        this.activeSwitch = new components.Button({
            input: function (channel, control, value, status, group) {
                if (value === 0) {
                    deck.setActive(false);
                } else if (value === 127) {
                    deck.setActive(true);
                }
            },
        });

        /**
         * @param {boolean} active
         * @this {NumarkNS4FX.Deck}
         */
        this.setActive = function (active) {
            this.active = active;

            if (!active) {
                // trigger soft takeover on the pitch control
                this.pitch.softTakeoverOnNextChange();
            }
        };

        //////////////////////////////////////////////////////////////////
        // Jog Wheel
        //////////////////////////////////////////////////////////////////

        this.wheel = new NumarkNS4FX.JogWheel({
            deck: number,
            group: this.group,
        });

        //////////////////////////////////////////////////////////////////
        // Controller Screen
        //////////////////////////////////////////////////////////////////

        this.bpm = new components.Component({
            outKey: "bpm",
            output: function (value, group, control) {
                if (!NumarkNS4FX.config.enableWheelDisplay) {
                    return;
                }

                // BPM is displayed as NNN.N for 0 <= BPM < 200, and as
                // NNN for 200 <= BPM <= 250 (display value caps out at 250)
                NumarkNS4FX.screen.sendScreenBpmMidi(number, value);
            },
        });

        this.duration = new components.Component({
            outKey: "duration",
            output: function (duration, group, control) {
                if (!NumarkNS4FX.config.enableWheelDisplay) {
                    return;
                }

                // Update duration
                let durationMs = NumarkNS4FX.screen.timeMs(1.0, duration);
                NumarkNS4FX.screen.sendScreenDurationMidi(number, durationMs);

                // When the duration changes, we need to update the play position
                deck.position.trigger();
            },
        });

        this.position = new components.Component({
            outKey: "playposition",
            connect() {
                if (undefined !== this.group &&
                    undefined !== this.outKey &&
                    undefined !== this.output &&
                    typeof this.output === "function") {
                    this.connections[0] = engine.makeUnbufferedConnection(this.group, this.outKey, this.output.bind(this));
                }
            },
            output: function (playposition, group, control) {
                if (!NumarkNS4FX.config.enableWheelDisplay) {
                    return;
                }

                // The controller appears to expect a value in the range of 0-51
                // representing the position of the track. Here we send a message to the
                // controller to update the position display with our current position.
                let pos = Math.round(playposition * 52);
                if (pos < 0) {
                    pos = 0;
                }
                midi.sendShortMsg(0xB0 + channel, 0x3F, pos);

                // Get the current duration
                let duration = deck.duration.outGetValue();

                // Update the time display
                let timeMs = NumarkNS4FX.screen.timeMs(playposition, duration);
                NumarkNS4FX.screen.sendScreenTimeMidi(number, timeMs);

                // Update the spinner (range 64-115, 52 values)
                //
                // the visual spinner in the Mixxx interface takes 1.8 seconds to loop
                // (60 seconds/min divided by 33 1/3 revolutions per min)
                let period = 60 / (33 + 1 / 3);
                let midiResolution = 52; // the controller expects a value range of 64-115
                let timeElapsed = duration * playposition;
                let spinner = Math.round(timeElapsed % period * (midiResolution / period));
                if (spinner < 0) {
                    spinner += 115;
                } else {
                    spinner += 64;
                }

                midi.sendShortMsg(0xB0 + channel, 0x06, spinner);
            },
        });

        //////////////////////////////////////////////////////////////////
        // Crossfader Assignment Switch
        //////////////////////////////////////////////////////////////////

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

        //////////////////////////////////////////////////////////////////
        // Play Controls
        //////////////////////////////////////////////////////////////////

        this.loadButton = new components.Button({
            isShifted: /** @type {boolean} */ (false),
            inSetValue: function (value) {
                if (this.isShifted) {
                    this.doAction(NumarkNS4FX.config.loadAction, value);
                } else {
                    this.doAction(NumarkNS4FX.config.shiftLoadAction, value);
                }
            },
            /**
             * @param {NumarkNS4FX.DeckLoadAction} action
             * @param {number} value
             * @returns {void}
             */
            doAction(action, value) {
                let group = deck.group;
                let inKey;
                if (action === 'eject') {
                    inKey = 'eject';
                } else if (action === 'load') {
                    inKey = 'LoadSelectedTrack';
                } else if (action === 'load+play') {
                    inKey = 'LoadSelectedTrackAndPlay';
                } else if (action == 'load_to_both') {
                    let leftDeck = NumarkNS4FX.getActiveDeck('left').group;
                    let rightDeck = NumarkNS4FX.getActiveDeck('right').group;
                    inKey = 'LoadSelectedTrack';
                    engine.setParameter(leftDeck, inKey, value);
                    engine.setParameter(rightDeck, inKey, value);
                    return;
                } else if (action == "noop") {
                    console.debug(`Load button was pressed but the selected load button action is "noop"`);
                    return;
                } else {
                    console.log(`Invalid load button action: ${action}`);
                    return;
                }

                engine.setParameter(group, inKey, value);
            },
            unshift: function () {
                this.isShifted = false;
            },
            shift: function () {
                this.isShifted = true;
            },
        });

        this.playButton = new components.PlayButton({
            midi: [0x90 + channel, 0x00],
            on: NumarkNS4FX.config.ledOn,
            off: NumarkNS4FX.config.ledOff,
            sendShifted: true,
            shiftControl: true,
            shiftOffset: 4,
        });

        this.cueButton = new components.CueButton({
            midi: [0x90 + channel, 0x01],
            on: NumarkNS4FX.config.ledOn,
            off: NumarkNS4FX.config.ledOff,
            sendShifted: true,
            shiftControl: true,
            shiftOffset: 4,
            reverseRollOnShift: NumarkNS4FX.config.cueReverseRoll,
        });

        this.syncButton = new components.SyncButton({
            midi: [0x90 + channel, 0x02],
            on: NumarkNS4FX.config.ledOn,
            off: NumarkNS4FX.config.ledOff,
            sendShifted: true,
            shiftControl: true,
            shiftOffset: 1
        });

        //////////////////////////////////////////////////////////////////
        // Pre-Fader Listen (PFL) / Quick Effect Enable Button
        //////////////////////////////////////////////////////////////////

        this.pflButton = new NumarkNS4FX.ShiftableComponent({
            group: deck.group,
            default: new components.Button({
                group: deck.group,
                midi: [0x90 + channel, 0x1B],
                type: components.Button.types.toggle,
                key: "pfl",
                // TODO: Review whether we should use ledOff/ledOn config values here
                off: 0x01,
                on: 0x0F,
                outConnect: false, // Connected manually by ShiftableComponent
            }),
            shifted: new components.Button({
                midi: [0x90 + channel, 0x1B],
                type: components.Button.types.toggle,
                group: `[QuickEffectRack1_${deck.group}]`,
                key: "enabled",
                off: 0x00,
                on: 0x08,
                outConnect: false, // Connected manually by ShiftableComponent
            }),
        });

        // We use the "Stutter" button (first pad in bottom row) as a kind
        // of secondary shift button to expand the usefulness of the other pads.
        this.secondaryShiftButton = new NumarkNS4FX.VirtualButton({
            midi: [0x94 + channel, 0x18],
            sendShifted: true,
            shiftControl: true,
            shiftOffset: 8,
            type: components.Button.types.powerWindow,
        });

        //////////////////////////////////////////////////////////////////
        // Pad Banks
        //////////////////////////////////////////////////////////////////

        // For some strange reason, there is no particular order
        // to the MIDI indices of the first row of pad buttons
        // as well as their shifted versions.
        let bankSwitchOffsets = [
            0x00, 0x0D, 0x07, 0x0B,
            0x02, 0x06, 0x0E, 0x0F
        ];

        // Array indexing is based on 1 because it makes more sense in the XML
        this.padBanks = new NumarkNS4FX.PadBanks();
        this.hotcueBanks = this.padBanks; // Legacy alias for compatibility

        // Number of hotcues accessible via the controller
        const bankSize = NumarkNS4FX.config.hotcueBankSize;
        let hotcueBankCount = 0;

        if (NumarkNS4FX.config.padsMode === 'hotcues_only') {
            for (let i = 0; i < bankSwitchOffsets.length; i++) {
                this.padBanks[i + 1] = new NumarkNS4FX.HotcueBank({
                    group: this.group,
                    deck: deck,
                    number: i + 1,
                    bankSize: bankSize,
                    bankOffset: hotcueBankCount * bankSize,
                    switchButtonMidi: [0x94 + deck.channel, bankSwitchOffsets[i]],
                });
                hotcueBankCount++;
            }
        } else {
            this.padBanks[1] = new NumarkNS4FX.HotcueBank({
                group: this.group,
                deck: deck,
                number: 1,
                bankSize: bankSize,
                bankOffset: 0 * bankSize,
                switchButtonMidi: [0x94 + deck.channel, bankSwitchOffsets[0]],
            });

            this.padBanks[2] = new NumarkNS4FX.AutoLoopBank({
                group: this.group,
                deck: deck,
                number: 2,
                bankSize: bankSize,
                switchButtonMidi: [0x94 + deck.channel, bankSwitchOffsets[1]],
            });

            this.padBanks[3] = new NumarkNS4FX.FaderCutsBank({
                group: this.group,
                deck: deck,
                number: 3,
                bankSize: bankSize,
                switchButtonMidi: [0x94 + deck.channel, bankSwitchOffsets[2]],
            });

            this.padBanks[4] = new NumarkNS4FX.SamplerBank({
                group: this.group,
                deck: deck,
                number: 4,
                bankSize: bankSize,
                bankOffset: 0 * bankSize,
                switchButtonMidi: [0x94 + deck.channel, bankSwitchOffsets[3]],
            });

            this.padBanks[5] = new NumarkNS4FX.PitchPlayBank({
                group: this.group,
                deck: deck,
                number: 5,
                bankSize: bankSize,
                bankLayout: "middle",
                switchButtonMidi: [0x94 + deck.channel, bankSwitchOffsets[4]],
            });

            this.padBanks[6] = new NumarkNS4FX.LoopRollBank({
                group: this.group,
                deck: deck,
                number: 6,
                bankSize: bankSize,
                reverseOrder: true,
                switchButtonMidi: [0x94 + deck.channel, bankSwitchOffsets[5]],
            });

            this.padBanks[7] = new NumarkNS4FX.SlicerBank({
                group: this.group,
                deck: deck,
                number: 7,
                bankSize: bankSize,
                switchButtonMidi: [0x94 + deck.channel, bankSwitchOffsets[6]],
            });

            this.padBanks[8] = new NumarkNS4FX.ScratchBank({
                group: this.group,
                deck: deck,
                number: 8,
                bankSize: bankSize,
                bankOffset: 0 * bankSize,
                switchButtonMidi: [0x94 + deck.channel, bankSwitchOffsets[7]],
            });
        }

        //////////////////////////////////////////////////////////////////
        // Pitch Fader
        //////////////////////////////////////////////////////////////////

        class PitchPot extends components.Pot {
            connect() {
                components.Component.prototype.connect.call(this);
                components.Pot.prototype.connect.call(this);
            }
            disconnect() {
                components.Component.prototype.disconnect.call(this);
                components.Pot.prototype.disconnect.call(this);
            }
            softTakeoverOnNextChange() {
                components.Pot.prototype.disconnect.call(this);
            }
            trigger() {
                components.Component.prototype.trigger.call(this);
            }
            /**
             * @param {number} value
             * @param {string} _group
             * @param {string} _control
             */
            output(value, _group, _control) {
                // Update deck screen
                let rateRange = engine.getValue(this.group, "rateRange");
                NumarkNS4FX.screen.sendScreenSpeedMidi(number, -1 * value * rateRange);
                midi.sendShortMsg(0x90 + channel, 9, value < 0 ? 127 : 0); // Down indicator
                midi.sendShortMsg(0x90 + channel, 10, value > 0 ? 127 : 0); // Up indicator
            }
        };

        PitchPot.prototype.outConnect = true;
        PitchPot.prototype.inConnect = true;

        this.pitch = new PitchPot({
            key: "rate",
            invert: true,
        });

        //////////////////////////////////////////////////////////////////
        // Pitch Bend Buttons
        //////////////////////////////////////////////////////////////////

        let bothPressedTimer = undefined;
        /**
         * @param {number} channel
         * @param {number} control
         * @param {number} value
         * @param {number} status
         * @param {string} group
         * @this {components.Button & {is_pressed: boolean, other: components.Button & {is_pressed: boolean}}}
         */
        let pitch_or_keylock = function (channel, control, value, status, group) {
            this.is_pressed = this.isPress(channel, control, value, status);
            if (this.is_pressed) {
                if (this.other.is_pressed) {
                    bothPressedTimer = engine.beginTimer(this.longPressTimeout, () => {
                        // Reset if both buttons are pressed
                        engine.setValue(this.group, "pitch_adjust", 0.0);
                        this.other.inSetValue(0.0)
                        this.inSetValue(0.0);
                        bothPressedTimer = undefined;
                    }, true);
                }
                else {
                    this.inSetValue(1.0);
                }
            } else {
                this.inSetValue(0.0);

                // Second button was released before timer expired:
                // Retroactively treat press of second button as normal pitch bend.
                if (bothPressedTimer) {
                    engine.stopTimer(bothPressedTimer);
                    bothPressedTimer = undefined;
                    if (this.other.is_pressed) {
                        this.other.inSetValue(1.0);
                    }
                }
            }
        };

        /** @type {components.Button & {other?: components.Button}} */
        this.pitchBendUpButton = new components.Button({
            inKey: 'rate_temp_up',
            input: pitch_or_keylock,
        });

        /** @type {components.Button & {other?: components.Button}} */
        this.pitchBendDownButton = new components.Button({
            inKey: 'rate_temp_down',
            input: pitch_or_keylock,
        });

        this.pitchBendUpButton.other = this.pitchBendDownButton;
        this.pitchBendDownButton.other = this.pitchBendUpButton;

        //////////////////////////////////////////////////////////////////
        // Key Up/Down Buttons
        //////////////////////////////////////////////////////////////////
        /**
         * @param {number} channel
         * @param {number} control
         * @param {number} value
         * @param {number} status
         * @param {string} group
         * @this {components.Button & {is_pressed: boolean, other: components.Button & {is_pressed: boolean}}}
         */
        const key_up_or_down = function (channel, control, value, status, group) {
            this.is_pressed = this.isPress(channel, control, value, status);
            if (this.is_pressed) {
                if (this.other.is_pressed) {
                    // Toggle keylock, both keys are pressed
                    script.toggleControl(this.group, "keylock");
                    this.other.inSetValue(0.0)
                    this.inSetValue(0.0);
                }
                else {
                    this.inSetValue(1.0);
                }
            } else {
                this.inSetValue(0.0);
            }
        };

        /** @type {components.Button & {other?: components.Button}} */
        this.keyUpButton = new components.Button({
            inKey: 'pitch_up',
            direction: 1,
            input: key_up_or_down,
        });

        /** @type {components.Button & {other?: components.Button}} */
        this.keyDownButton = new components.Button({
            inKey: 'pitch_down',
            direction: -1,
            input: key_up_or_down,
        });

        this.keyUpButton.other = this.keyDownButton;
        this.keyDownButton.other = this.keyUpButton;

        //////////////////////////////////////////////////////////////////
        // Loop Controls
        //////////////////////////////////////////////////////////////////
        this.loopButton = new components.Button({
            midi: [0x94 + channel, 0x40],
            inKey: "beatloop_activate",
            outKey: "loop_enabled",
            sendShifted: true,
            shiftControl: true,
            shiftOffset: 1,
        });

        this.loopHalveButton = new components.Button({
            inKey: "loop_halve",
        });

        this.loopDoubleButton = new components.Button({
            inKey: "loop_double",
        });

        // The "Loop x 1/2" button doubles as the "Loop In" button using
        // Shift, so we also use it to indicate the loop anchor mode.
        this.loopInButton = new NumarkNS4FX.ShortOrLongPressButton({
            midi: [0x94 + channel, 0x36],
            inKey: "loop_in",
            outKey: "loop_anchor",
            sendShifted: true,
            shiftControl: true,
            shiftOffset: -2,
            outValueScale: function (value) {
                return value == 0 ? 127 : 0;
            },
            shortPress: function (_channel, _control, _value, _status, _group) {
                this.inSetValue(1);
                this.inSetValue(0);
            },
            longPress: function (_channel, _control, _value, _status, _group) {
                this.outSetValue(0);
            },
        });

        // The "Loop x 2" button doubles as the "Loop Out" button using
        // Shift, so we also use it to indicate the loop anchor mode.
        this.loopOutButton = new NumarkNS4FX.ShortOrLongPressButton({
            midi: [0x94 + channel, 0x37],
            inKey: "loop_out",
            outKey: "loop_anchor",
            sendShifted: true,
            shiftControl: true,
            shiftOffset: -2,
            outValueScale: function (value) {
                return value == 1 ? 127 : 0;
            },
            shortPress: function (_channel, _control, _value, _status, _group) {
                this.inSetValue(1);
                this.inSetValue(0);
            },
            longPress: function (_channel, _control, _value, _status, _group) {
                this.outSetValue(1);
            },
        });

        this.reconnectComponents(function (c) {
            if (c.group === undefined) {
                // 'this' inside a function passed to reconnectComponents refers to the ComponentContainer
                // so 'this' refers to the custom Deck object being constructed
                c.group = this.currentDeck;
            }
        });

        this.startup = function () {
            this.padBanks.setActive(1);
            this.padBanks.trigger();
            this.wheel.startup();
        };
    }
};

/////////////////////////////////////////////////////////////////////
// Main Mixer Controls
/////////////////////////////////////////////////////////////////////

NumarkNS4FX.TopLevelControls = class TopLevelControls extends components.ComponentContainer {
    constructor() {
        super();

        this.headSplit = new components.Button({
            group: "[Master]",
            key: "headSplit",
            type: components.Button.types.toggle,
            midi: [0x88, 0x09],
            on: NumarkNS4FX.config.ledOn,
            off: NumarkNS4FX.config.ledOff,
        });

        this.crossfader = new components.Pot({
            group: "[Master]",
            inKey: "crossfader",
            shouldIgnoreInput: function (midiValue) {
                return NumarkNS4FX.faderCutsWorkaround.shouldIgnoreCrossfaderInput(midiValue);
            },
            input: function (channel, control, value, status, group) {
                if (!this.shouldIgnoreInput(value)) {
                    components.Pot.prototype.input.call(this, channel, control, value, status, group);
                }
            },
            inputLSB: function (channel, control, value, status, group) {
                if (!this.shouldIgnoreInput(value)) {
                    components.Pot.prototype.inputLSB.call(this, channel, control, value, status, group);
                }
            },
            inputMSB: function (channel, control, value, status, group) {
                if (!this.shouldIgnoreInput(value)) {
                    components.Pot.prototype.inputMSB.call(this, channel, control, value, status, group);
                }
            },
        });
    }

    startup() {
        // midi.sendShortMsg(0x88, 0x09, 0x00); // Tap button
        // midi.sendShortMsg(0x88, 0x00, 0x00); // HPF button
        // midi.sendShortMsg(0x88, 0x01, 0x00); // LPF button
        // midi.sendShortMsg(0x88, 0x02, 0x00); // Flanger button
        // midi.sendShortMsg(0x89, 0x03, 0x00); // Echo button
        // midi.sendShortMsg(0x89, 0x04, 0x00); // Reverb button
        // midi.sendShortMsg(0x89, 0x05, 0x00); // Phaser button
    }
};

/** @constructor */
NumarkNS4FX.BeatsKnob = class BeatsKnob extends components.ComponentContainer {
    constructor() {
        super();

        this.knob = new components.Encoder({
            input: function (_channel, _control, value, _status, _group) {
                let side;
                if (NumarkNS4FX.shiftLeft) {
                    side = /** @type {const} */("left");
                } else if (NumarkNS4FX.shiftRight) {
                    side = /** @type {const} */("right");
                } else {
                    // No side selected, ignore
                    return;
                }

                const activeDeck = NumarkNS4FX.getActiveDeck(side);
                if (!activeDeck) {
                    return;
                }

                let group = activeDeck.group;

                if (value == 1) { // forward
                    engine.setParameter(group, 'beatjump_1_forward', 1);
                } else if (value == 127) { // backward
                    engine.setParameter(group, 'beatjump_1_backward', 1);
                }
            },
            unshift: function () {
            },
            shift: function () {
            }
        });
    }
};

NumarkNS4FX.BrowseKnob = class BrowseKnob extends components.ComponentContainer {
    constructor() {
        super();

        this.knob = new components.Encoder({
            group: '[Library]',
            input: function (_channel, _control, value, _status, _group) {
                /** @type {number} */
                let direction;
                if (value === 127) {
                    // Turn Left / Move Up
                    direction = -1;
                } else if (value === 1) {
                    // Turn Right / Move Down
                    direction = 1;
                } else {
                    return;
                }

                if (!this.isShifted) {
                    this.doAction(
                        NumarkNS4FX.config.browseKnobTurnAction,
                        NumarkNS4FX.config.browseKnobTurnIncrement,
                        direction);
                } else if (NumarkNS4FX.shiftCounter == 1) {
                    this.doAction(
                        NumarkNS4FX.config.browseKnobTurnShiftAction,
                        NumarkNS4FX.config.browseKnobTurnShiftIncrement,
                        direction);
                } else {
                    this.doAction(
                        NumarkNS4FX.config.browseKnobTurnDoubleShiftAction,
                        NumarkNS4FX.config.browseKnobTurnDoubleShiftIncrement,
                        direction);
                }
            },
            /**
             * @param {NumarkNS4FX.BrowseKnobTurnAction} action
             * @param {number} increment
             * @param {number} direction
             * @returns {void}
             */
            doAction(action, increment, direction) {
                // Make sure increment has a sensible value
                if (increment == 0) {
                    increment = 1;
                } else if (increment < 0) {
                    increment = -increment;
                }
                const value = increment * direction;
                const isSearchInputFocused = engine.getValue('[Library]', 'focused_widget') == 1;

                let group, inKey;
                if (action === 'move' || action === 'move_vertical') {
                    group = '[Library]';
                    inKey = isSearchInputFocused ? 'MoveVertical' : 'search_history_selector';
                } else if (action === 'move_horizontal') {
                    group = '[Library]';
                    inKey = 'MoveHorizontal';
                } else if (action === 'move_track') {
                    group = '[Library]';
                    inKey = 'MoveTrack';
                } else if (action === 'move_sidebar_cursor') {
                    group = '[Playlist]';
                    inKey = 'SelectPlaylist';
                } else if (action === 'move_track_cursor') {
                    group = '[Playlist]';
                    inKey = 'SelectTrackKnob';
                } else if (action === 'scroll') {
                    group = '[Library]';
                    inKey = 'ScrollVertical';
                } else if (action === 'focus') {
                    group = '[Library]';
                    inKey = 'MoveFocus';
                } else if (action === 'jump_beats') {
                    group = '[PreviewDeck1]';
                    inKey = 'beatjump';
                } else if (action === 'jump_seconds' || action === 'jump_percent') {
                    group = '[PreviewDeck1]';
                    let position = engine.getValue(group, 'playposition');
                    if (action === 'jump_seconds') {
                        let duration = engine.getValue(group, 'duration');
                        position += value / duration;
                    } else if (action === 'jump_seconds') {
                        position += value / 100;
                    }
                    if (position <= 0) position = 0;
                    if (position >= 1) position = 1;
                    engine.setValue(group, 'playposition', position);
                    return;
                } else if (action === 'jump_hotcues') {
                    group = '[PreviewDeck1]';
                    /** @type {number[]} */
                    let hotcuePositions = [];
                    const maxHotcues = 36;
                    for (let i = 1; i <= maxHotcues; i++) {
                        if (engine.getValue(group, `hotcue_${i}_type`) != 0) {
                            hotcuePositions.push(engine.getValue(group, `hotcue_${i}_position`));
                        }
                    }
                    hotcuePositions.sort();
                    let position = engine.getValue(group, 'playposition');
                    let index = -1;
                    for (let pos of hotcuePositions) {
                        if (pos > position) {
                            break;
                        }
                        index++;
                    }
                    index += value;
                    if (index < 0) {
                        index = 0;
                    } else if (index >= hotcuePositions.length) {
                        index = hotcuePositions.length - 1;
                    }
                    if (index >= 0 && index < hotcuePositions.length) {
                        engine.setValue(group, 'playposition', hotcuePositions[index]);
                    }
                    return;
                } else if (action == "noop") {
                    console.debug(`Browse knob was turned but the selected browse knob action is "noop"`);
                    return;
                } else {
                    console.log(`Invalid browse knob turn action: ${action}`);
                    return;
                }

                engine.setParameter(group, inKey, value);
            },
            unshift: function () {
                this.isShifted = false;
            },
            shift: function () {
                this.isShifted = true;
            },
        });

        this.button = new components.Button({
            isShifted: /** @type {boolean} */ (false),
            inSetValue: function (value) {
                if (!this.isShifted) {
                    this.doAction(NumarkNS4FX.config.browseKnobAction, value);
                } else if (NumarkNS4FX.shiftCounter == 1) {
                    this.doAction(NumarkNS4FX.config.browseKnobShiftAction, value);
                } else {
                    this.doAction(NumarkNS4FX.config.browseKnobDoubleShiftAction, value);
                }
            },
            /**
             * @param {NumarkNS4FX.BrowseKnobAction} action
             * @param {number} value
             * @returns {void}
             */
            doAction(action, value) {
                const isTrackTableFocused = engine.getValue('[Library]', 'focused_widget') == 3;

                let group, inKey;
                if (action === 'focus') {
                    group = '[Library]';
                    inKey = 'MoveFocusForward';
                } else if (!isTrackTableFocused) {
                    group = '[Library]';
                    inKey = 'GoToItem';
                } else if (action === 'load') {
                    group = '[Playlist]'
                    inKey = 'LoadSelectedIntoFirstStopped';
                } else if (action === 'preview') {
                    group = '[PreviewDeck1]';
                    inKey = 'LoadSelectedTrackAndPlay';
                } else if (action === 'toggle') {
                    group = '[Track]';
                    inKey = 'ToggleSelectedSidebarItem';
                } else if (action === 'add_to_autodj_top') {
                    group = '[Library]';
                    inKey = 'AutoDjAddTop';
                } else if (action === 'add_to_autodj_bottom') {
                    group = '[Library]';
                    inKey = 'AutoDjAddBottom';
                } else if (action === 'add_to_autodj_replace') {
                    group = '[Library]';
                    inKey = 'AutoDjAddReplace';
                } else if (action == "noop") {
                    console.debug(`Browse knob was pressed but the selected browse knob action is "noop"`);
                    return;
                } else {
                    console.log(`Invalid browse knob action: ${action}`);
                    return;
                }

                engine.setParameter(group, inKey, value);
            },
            unshift: function () {
                this.isShifted = false;
            },
            shift: function () {
                this.isShifted = true;
            },
        });
    }
};

// Zero vu meters when toggling PFL
NumarkNS4FX.pflToggle = function (_value, _group, _control) {
    midi.sendShortMsg(0xB0, 0x1F, 0);
    midi.sendShortMsg(0xB1, 0x1F, 0);
};

NumarkNS4FX.vuCallback = function (value, group, control) {
    // The top LED lights up at 81
    let level = value * 80;

    // If any channel PFL is active, show channel levels
    // TODO: Check whether a different mapping would make more sense
    if (engine.getValue('[Channel1]', 'pfl')
        || engine.getValue('[Channel2]', 'pfl')
        || engine.getValue('[Channel3]', 'pfl')
        || engine.getValue('[Channel4]', 'pfl')) {
        if (engine.getValue(group, 'peak_indicator')) {
            level = 81;
        }

        if (group == '[Channel1]' && NumarkNS4FX.Decks[1].active) {
            midi.sendShortMsg(0xB0, 0x1F, level);
        }

        else if (group == '[Channel3]' && NumarkNS4FX.Decks[3].active) {
            midi.sendShortMsg(0xB0, 0x1F, level);
        }
        else if (group == '[Channel2]' && NumarkNS4FX.Decks[2].active) {
            midi.sendShortMsg(0xB1, 0x1F, level);
        }
        else if (group == '[Channel4]' && NumarkNS4FX.Decks[4].active) {
            midi.sendShortMsg(0xB1, 0x1F, level);
        }
    }
    else if (group == '[Main]' && control == 'vu_meter_left') {
        if (engine.getValue(group, "peak_indicator_left")) {
            level = 81;
        }
        midi.sendShortMsg(0xB0, 0x1F, level);
    }
    else if (group == '[Main]' && control == 'vu_meter_right') {
        if (engine.getValue(group, "peak_indicator_right")) {
            level = 81;
        }
        midi.sendShortMsg(0xB1, 0x1F, level);
    }
};

/////////////////////////////////////////////////////////////////////
// Shift Buttons
/////////////////////////////////////////////////////////////////////

// Track the state of the shift keys
NumarkNS4FX.shift = false;
NumarkNS4FX.shiftLeft = false;
NumarkNS4FX.shiftRight = false;
NumarkNS4FX.shiftCounter = 0;
NumarkNS4FX.shiftLeftCounter = 0;
NumarkNS4FX.shiftLeftTimer = /** @type {engine.TimerID | null} */ (null);
NumarkNS4FX.shiftRightCounter = 0;
NumarkNS4FX.shiftRightTimer = /** @type {engine.TimerID | null} */ (null);
NumarkNS4FX.shiftLeftToggle = function (_channel, _control, value, _status, _group) {
    NumarkNS4FX.shiftLeft = value == 0x7F;

    if (NumarkNS4FX.config.shiftDoublePressTimeout > 0) {
        if (NumarkNS4FX.shiftLeftTimer) {
            engine.stopTimer(NumarkNS4FX.shiftLeftTimer);
            NumarkNS4FX.shiftLeftTimer = null;
        } else {
            NumarkNS4FX.shiftLeftCounter = 0;
        }

        if (NumarkNS4FX.shiftLeft) {
            NumarkNS4FX.shiftLeftCounter++;
            NumarkNS4FX.shiftLeftTimer = engine.beginTimer(NumarkNS4FX.config.shiftDoublePressTimeout, () => {
                NumarkNS4FX.shiftLeftTimer = 0;
            }, true);
        } else {
            NumarkNS4FX.shiftLeftCounter = 0;
        }
    } else {
        NumarkNS4FX.shiftLeftCounter = NumarkNS4FX.shiftLeft ? 1 : 0;
    }

    NumarkNS4FX.updateShiftState();
};
NumarkNS4FX.shiftRightToggle = function (_channel, _control, value, _status, _group) {
    NumarkNS4FX.shiftRight = value == 0x7F;

    if (NumarkNS4FX.config.shiftDoublePressTimeout > 0) {
        if (NumarkNS4FX.shiftRightTimer) {
            engine.stopTimer(NumarkNS4FX.shiftRightTimer);
            NumarkNS4FX.shiftRightTimer = null;
        } else {
            NumarkNS4FX.shiftRightCounter = 0;
        }

        if (NumarkNS4FX.shiftRight) {
            NumarkNS4FX.shiftRightCounter++;
            NumarkNS4FX.shiftRightTimer = engine.beginTimer(NumarkNS4FX.config.shiftDoublePressTimeout, () => {
                NumarkNS4FX.shiftRightTimer = 0;
            }, true);
        } else {
            NumarkNS4FX.shiftRightCounter = 0;
        }
    } else {
        NumarkNS4FX.shiftRightCounter = NumarkNS4FX.shiftRight ? 1 : 0;
    }

    NumarkNS4FX.updateShiftState();
};
NumarkNS4FX.updateShiftState = function () {
    let lastShift = NumarkNS4FX.shift;
    NumarkNS4FX.shift = NumarkNS4FX.shiftLeft || NumarkNS4FX.shiftRight;
    NumarkNS4FX.shiftCounter = Math.max(NumarkNS4FX.shiftLeftCounter, NumarkNS4FX.shiftRightCounter);
    if (lastShift == NumarkNS4FX.shift) {
        return;
    }

    if (NumarkNS4FX.shift) {
        NumarkNS4FX.Decks.shift();
        NumarkNS4FX.topLevel.shift();
        NumarkNS4FX.beats.shift();
        NumarkNS4FX.browse.shift();
    }
    else {
        NumarkNS4FX.Decks.unshift();
        NumarkNS4FX.topLevel.unshift();
        NumarkNS4FX.beats.unshift();
        NumarkNS4FX.browse.unshift();
    }
};
