var NumarkNS4FX = {};

//
// CONFIG OPTIONS
//

// Should the jog wheel be enabled on startup?
NumarkNS4FX.enableWheelOnStartup = false;

// Enable/disable updating the jog wheel (useful
// for preventing MIDI "noise" when debugging)
NumarkNS4FX.enableWheelDisplay = false;

// Enable/disable updating the vumeters (useful
// for preventing MIDI "noise" when debugging)
NumarkNS4FX.enableVuMeter = false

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

NumarkNS4FX.ShortOrLongPressButton = function (options) {
    components.Button.call(this, options);
};

NumarkNS4FX.ShortOrLongPressButton.prototype = new components.Button({
    shortPress: function (_channel, _control, _value, _status, _group) {
    },
    longPress: function (_channel, _control, _value, _status, _group) {
    },
    input: function (channel, control, value, status, group) {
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
    },
});

NumarkNS4FX.timeMs = function (_deck, position, duration) {
    return Math.round(duration * position * 1000);
};

NumarkNS4FX.encodeNumToArray = function (number) {
    var number_array = [
        (number >> 28) & 0x0F,
        (number >> 24) & 0x0F,
        (number >> 20) & 0x0F,
        (number >> 16) & 0x0F,
        (number >> 12) & 0x0F,
        (number >> 8) & 0x0F,
        (number >> 4) & 0x0F,
        number & 0x0F,
    ];

    if (number < 0) number_array[0] = 0x07;
    else number_array[0] = 0x08;

    return number_array;
};

NumarkNS4FX.sendScreenDurationMidi = function (deck, duration) {
    if (duration < 1) {
        duration = 1;
    }
    durationArray = NumarkNS4FX.encodeNumToArray(duration - 1);

    var bytePrefix = [0xF0, 0x00, 0x20, 0x7F, deck, 0x03];
    var bytePostfix = [0xF7];
    var byteArray = bytePrefix.concat(durationArray, bytePostfix);
    midi.sendSysexMsg(byteArray, byteArray.length);
};

NumarkNS4FX.sendScreenTimeMidi = function (deck, time) {
    var timeArray = NumarkNS4FX.encodeNumToArray(time);

    var bytePrefix = [0xF0, 0x00, 0x20, 0x7F, deck, 0x04];
    var bytePostfix = [0xF7];
    var byteArray = bytePrefix.concat(timeArray, bytePostfix);
    midi.sendSysexMsg(byteArray, byteArray.length);
};

NumarkNS4FX.sendScreenBpmMidi = function (deck, bpm) {
    bpmArray = NumarkNS4FX.encodeNumToArray(bpm);
    bpmArray.shift();
    bpmArray.shift();

    var bytePrefix = [0xF0, 0x00, 0x20, 0x7F, deck, 0x01];
    var bytePostfix = [0xF7];
    var byteArray = bytePrefix.concat(bpmArray, bytePostfix);
    midi.sendSysexMsg(byteArray, byteArray.length);
};

NumarkNS4FX.init = function () {
    NumarkNS4FX.Decks = new components.ComponentContainer();;
    for (var i = 1; i <= 4; i++) {
        // Array indexing is based on 1 because it makes more sense in the XML
        NumarkNS4FX.Decks[i] = new NumarkNS4FX.Deck(i);
        NumarkNS4FX.Decks[i].startup();
    }

    NumarkNS4FX.browse = new NumarkNS4FX.BrowseKnob();

    // Query controller for component status
    midi.sendSysexMsg(NumarkNS4FX.ControllerStatusSysex, NumarkNS4FX.ControllerStatusSysex.length);

    // Zero vu meters
    midi.sendShortMsg(0xBF, 0x44, 0);
    midi.sendShortMsg(0xBF, 0x45, 0);

    // Setup vumeter tracking
    if (NumarkNS4FX.enableVuMeter) {
        engine.makeUnbufferedConnection("[Channel1]", "vu_meter", NumarkNS4FX.vuCallback);
        engine.makeUnbufferedConnection("[Channel2]", "vu_meter", NumarkNS4FX.vuCallback);
        engine.makeUnbufferedConnection("[Channel3]", "vu_meter", NumarkNS4FX.vuCallback);
        engine.makeUnbufferedConnection("[Channel4]", "vu_meter", NumarkNS4FX.vuCallback);
        engine.makeUnbufferedConnection("[Main]", "vu_meter_left", NumarkNS4FX.vuCallback);
        engine.makeUnbufferedConnection("[Main]", "vu_meter_right", NumarkNS4FX.vuCallback);
    }
};

NumarkNS4FX.HotcueButton = function (options) {
    var optionsWithOverrides = Object.assign({
        outKey: this.outKey || "hotcue_" + options.number + "_type",
        valueMap: this.valueMap || {
            off: this.off,
            loop: this.on,
            normal: this.on,
            other: this.on,
        },
    }, options);
    components.HotcueButton.call(this, optionsWithOverrides);
};

NumarkNS4FX.HotcueButton.prototype = Object.assign(Object.create(components.HotcueButton.prototype), {
    enabled: false,
    output: function (value) {
        if (this.enabled) {
            components.HotcueButton.prototype.output.call(this, value);
        }
    },
    outValueScale: function (value) {
        console.info("Hotcue value", value, this.outKey);
        if (value == 0) {
            console.info("Hotcue type OFF")
            return this.valueMap.off || this.off;
        } else if (value == 1) {
            console.info("Hotcue type NORMAL")
            return this.valueMap.normal || this.on;
        } else if (value == 4) {
            console.info("Hotcue type LOOP")
            return this.valueMap.loop || this.on;
        } else {
            console.info("Hotcue type OTHER")
            // Unknown hotcue type...
            return this.valueMap.other || this.on;
        }
    },
});

NumarkNS4FX.HotcueBank = function (options) {
    var bank = this;
    var deck = options.deck;
    this.active = false;
    this.number = options.number;
    this.hotcues = new components.ComponentContainer();

    this.switchButton = new components.Button({
        midi: options.switchButtonMidi,
        on: 0x7F,
        off: 0x01,
        type: components.Button.prototype.types.toggle,
        inGetValue: function () {
            return deck.hotcueBanks.activeNumber == bank.number;
        },
        inSetValue: function (value) {
            deck.hotcueBanks.setActive(bank.number);
        },
        trigger: function () {
            var value = this.inGetValue();
            this.send(this.outValueScale(value));
        },
    });

    this.setActive = function (value) {
        if (bank.active == value) {
            return;
        }
        bank.active = value;
        bank.hotcues.forEachComponent(function (component) {
            component.enabled = value;
        });
    };

    this.trigger = function () {
        this.forEachComponent(function (component) {
            component.trigger();
        }, true);
    };

    components.ComponentContainer.call(this, {});
};

NumarkNS4FX.HotcueBank.prototype = Object.create(components.ComponentContainer.prototype);

NumarkNS4FX.JogWheel = function (options) {
    this.deck = options.deck;
    this.deck_channel = this.deck - 1;
    Object.assign(this, options);
};

NumarkNS4FX.JogWheel.prototype = {
    // These functions track if the user has let go of the jog wheel but it is still spinning
    scratch_timer: null, // initialized before use (null is an acceptable value)
    scratch_tick: null,  // initialized before use

    resetScratchTimer: function (tick) {
        if (!this.scratch_timer) return;
        this.scratch_tick = tick;
    },
    startScratchTimer: function () {
        if (this.scratch_timer) return;
        this.scratch_tick = 0;
        this.scratch_timer = engine.beginTimer(20, () => this.scratchTimerCallback());
    },
    stopScratchTimer: function () {
        if (this.scratch_timer) {
            engine.stopTimer(this.scratch_timer);
        }
        this.scratch_timer = null;
    },
    scratchTimerCallback: function () {
        // Here we see if the platter is still physically moving even though the
        // platter is not being touched. For forward motion, we stop scratching
        // before the platter has physically stopped  and delay a little longer
        // when moving back. This is to mimic actual vinyl better.
        if ((this.scratch_direction // forward
            && Math.abs(this.scratch_tick) > 2)
            || (!this.scratch_direction // backward|
                && Math.abs(this.scratch_tick) > 1)) {
            // reset tick detection
            this.scratch_tick = 0;
            return;
        }

        this.scratchDisable();
    }, scratchDisable: function () {
        this.searching = false;
        this.stopScratchTimer();
        engine.scratchDisable(this.deck, false);
    },
    scratchEnable: function () {
        var alpha = 1.0 / 8;
        var beta = alpha / 32;

        engine.scratchEnable(this.deck, 1240, 33 + 1 / 3, alpha, beta);
        this.stopScratchTimer();
    },

    // The button that enables/disables scratching
    touching: false,
    searching: false,

    wheelTouch: function (channel, control, value, status, group) {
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
    },

    // The wheel that actually controls the scratching
    scratch_direction: null, // true == forward
    scratch_accumulator: 0,
    last_scratch_tick: 0,

    wheelTurn: function (channel, _control, value, _status, group) {
        var deck = channel + 1;
        var direction;
        var newValue;
        if (value < 64) {
            direction = true;
        } else {
            direction = false;
        }

        // If the platter is spun fast enough, value will wrap past the 64 midpoint
        // but the platter will be spinning in the opposite direction we expect it
        // to be
        var delta = Math.abs(this.last_scratch_tick - value);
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
            var position = engine.getValue(group, 'playposition');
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
    },

    wheelEnabled: NumarkNS4FX.enableWheelOnStartup, // initialized in the MixtrackPlatinum.init() function
    wheelToggle: function (channel, _control, value, _status, _group) {
        if (value != 0x7F) return;
        this.wheelEnabled = !this.wheelEnabled;
        var on_off = 0x01;
        if (this.wheelEnabled) on_off = 0x7F;
        midi.sendShortMsg(0x90 + channel, 0x07, on_off);
    },
};

NumarkNS4FX.Deck = function (number) {
    // Number is the deck number as a 1-based index
    // Channel is the deck number as a 0-based index
    var deck = this;
    var channel = number - 1;
    components.Deck.call(this, number);
    this.number = number;
    this.channel = channel;
    this.group = "[Channel" + number + "]";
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

    this.setActive = function (active) {
        this.active = active;

        if (!active) {
            // trigger soft takeover on the pitch control
            this.pitch.disconnect();
        }
    };

    this.wheel = new NumarkNS4FX.JogWheel({
        deck: number,
        group: this.group,
    });

    this.bpm = new components.Component({
        outKey: "bpm",
        output: function (value, group, control) {
            if (!NumarkNS4FX.enableWheelDisplay) {
                return;
            }

            // BPM is displayed as NNN.N for 0 <= BPM < 200, and as
            // NNN for 200 <= BPM <= 250 (display value caps out at 250)
            NumarkNS4FX.sendScreenBpmMidi(number, Math.round(value * 100));
        },
    });

    this.duration = new components.Component({
        outKey: "duration",
        output: function (duration, group, control) {
            if (!NumarkNS4FX.enableWheelDisplay) {
                return;
            }

            // Update duration
            var durationMs = NumarkNS4FX.timeMs(number, 1.0, duration);
            NumarkNS4FX.sendScreenDurationMidi(number, durationMs);

            // When the duration changes, we need to update the play position
            deck.position.trigger();
        },
    });

    this.position = new components.Component({
        outKey: "playposition",
        output: function (playposition, group, control) {
            if (!NumarkNS4FX.enableWheelDisplay) {
                return;
            }

            // The controller appears to expect a value in the range of 0-51
            // representing the position of the track. Here we send a message to the
            // controller to update the position display with our current position.
            var pos = Math.round(playposition * 52);
            if (pos < 0) {
                pos = 0;
            }
            midi.sendShortMsg(0xB0 + channel, 0x3F, pos);

            // Get the current duration
            duration = deck.duration.outGetValue();

            // Update the time display
            var timeMs = NumarkNS4FX.timeMs(number, playposition, duration);
            NumarkNS4FX.sendScreenTimeMidi(number, timeMs);

            // Update the spinner (range 64-115, 52 values)
            //
            // the visual spinner in the Mixxx interface takes 1.8 seconds to loop
            // (60 seconds/min divided by 33 1/3 revolutions per min)
            var period = 60 / (33 + 1 / 3);
            var midiResolution = 52; // the controller expects a value range of 64-115
            var timeElapsed = duration * playposition;
            var spinner = Math.round(timeElapsed % period * (midiResolution / period));
            if (spinner < 0) {
                spinner += 115;
            } else {
                spinner += 64;
            }

            midi.sendShortMsg(0xB0 + channel, 0x06, spinner);
        },
    });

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
        off: 0x01,
        sendShifted: true,
        shiftControl: true,
        shiftOffset: 4,
    });

    this.cueButton = new components.CueButton({
        midi: [0x90 + channel, 0x01],
        off: 0x01,
        sendShifted: true,
        shiftControl: true,
        shiftOffset: 4,
        reverseRollOnShift: NumarkNS4FX.cueReverseRoll,
    });

    this.syncButton = new components.SyncButton({
        midi: [0x90 + channel, 0x02],
        off: 0x01,
        sendShifted: true,
        shiftControl: true,
        shiftOffset: 1
    });

    this.pflButton = new components.Button({
        midi: [0x90 + channel, 0x1B],
        key: "pfl",
        off: 0x01,
        output: function (value, group, control) {
            components.Button.prototype.output.call(this, value, group, control);
            NumarkNS4FX.pflToggle(value, group, control);
        },
    });

    // Number of hotcues per bank
    var hotcueBankSize = 4;

    // For some strange reason, there is no particular order
    // to the MIDI indices of the first row of pad buttons
    // as well as their shifted versions.
    var hotcueSwitchOffsets = [
        0x00, 0x0D, 0x07, 0x0B,
        0x02, 0x06, 0x0E, 0x0F
    ];

    // Array indexing is based on 1 because it makes more sense in the XML
    this.hotcueBanks = new components.ComponentContainer({
        activeNumber: 1,
        setActive: function (bankNumber) {
            this.activeNumber = bankNumber;
            this.forEachComponentContainer(function (container) {
                if (container instanceof NumarkNS4FX.HotcueBank) {
                    container.setActive(container.number == bankNumber);
                    container.trigger();
                }
            });
        },
        currentActive: function () {
            return this[this.activeNumber];
        },
        trigger: function () {
            this.forEachComponentContainer(function (container) {
                if (container instanceof NumarkNS4FX.HotcueBank) {
                    container.trigger();
                }
            });
        },
    });

    console.error(new NumarkNS4FX.HotcueBank({ deck: deck }) instanceof NumarkNS4FX.HotcueBank);

    for (var i = 0; i < hotcueSwitchOffsets.length; i++) {
        this.hotcueBanks[i + 1] = new NumarkNS4FX.HotcueBank({
            group: this.group,
            deck: deck,
            number: i + 1,
            switchButtonMidi: [0x94 + deck.channel, hotcueSwitchOffsets[i]],
        })
    }

    // Number of hotcues accessible via the controller
    var hotcueCount = Math.min(32, 4 * hotcueBankSize);

    // Array indexing is based on 1 because it makes more sense in the XML
    var hotcues = new components.ComponentContainer();
    for (var i = 0; i < hotcueCount; i++) {
        var number = i + 1;
        var bankNumber = 1 + Math.floor(i / hotcueBankSize);
        var indexInBank = i % hotcueBankSize;
        var numberInBank = 1 + indexInBank;

        // Multiple virtual hotcue buttons share a single real
        // button - that's why we have to use banks.
        // TODO: Show hotcueType using backlight strength:
        // 1 = OFF
        // 6/7 = NORMAL
        // 127 = LOOP
        this.hotcueBanks[bankNumber].hotcues[numberInBank] = new NumarkNS4FX.HotcueButton({
            midi: [0x94 + channel, 0x14 + indexInBank],
            sendShifted: true,
            shiftControl: true,
            shiftOffset: 8,
            valueMap: {
                off: 0,
                normal: 3,
                loop: 127
            },
            group: this.group,
            number: number,
            numberInBank: numberInBank,
        });
    }

    this.pitch = new components.Pot({
        key: "rate",
        invert: true,
        type: components.Button.prototype.types.toggle,
    });

    var pitch_or_keylock = function (channel, control, value, status, group) {
        if (this.other.inGetValue() > 0.0 && this.isPress(channel, control, value, status)) {
            // Toggle keylock, both keys are pressed
            script.toggleControl(this.group, "keylock");
        }
        else {
            components.Button.prototype.input.call(this, channel, control, value, status, group);
        }
    };

    this.pitchBendUpButton = new components.Button({
        inKey: 'rate_temp_up',
        input: pitch_or_keylock,
    });

    this.pitchBendDownButton = new components.Button({
        inKey: 'rate_temp_down',
        input: pitch_or_keylock,
    });

    this.pitchBendUpButton.other = this.pitchBendDownButton;
    this.pitchBendDownButton.other = this.pitchBendUpButton;

    const key_up_or_down = function (channel, control, value, status, group) {
        this.is_pressed = this.isPress(channel, control, value, status);
        if (this.is_pressed) {
            if (this.other.is_pressed) {
                // reset if both buttons are pressed
                engine.setValue(deck.currentDeck, "pitch_adjust", 0.0);
            }
            else {
                this.inSetValue(1.0);
            }
        }
    };

    this.keyUpButton = new components.Button({
        inKey: 'pitch_up',
        direction: 1,
        input: key_up_or_down,
    });

    this.keyDownButton = new components.Button({
        inKey: 'pitch_down',
        direction: -1,
        input: key_up_or_down,
    });

    this.keyUpButton.other = this.keyDownButton;
    this.keyDownButton.other = this.keyUpButton;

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
        this.hotcueBanks.setActive(1);
        this.hotcueBanks.trigger();
    };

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

NumarkNS4FX.Deck.prototype = Object.create(components.Deck.prototype);

NumarkNS4FX.BrowseKnob = function () {
    this.knob = new components.Encoder({
        group: '[Library]',
        input: function (_channel, _control, value, _status, _group) {
            if (value === 1) {
                engine.setParameter(this.group, this.inKey + 'Down', 1);
            } else if (value === 127) {
                engine.setParameter(this.group, this.inKey + 'Up', 1);
            }
        },
        unshift: function () {
            this.inKey = 'Move';
        },
        shift: function () {
            this.inKey = 'Scroll';
        },
    });

    this.button = new components.Button({
        group: '[Library]',
        inKey: 'GoToItem',
        unshift: function () {
            this.inKey = 'GoToItem';
        },
        shift: function () {
            this.inKey = 'MoveFocusForward';
        },
    });
};

NumarkNS4FX.BrowseKnob.prototype = new components.ComponentContainer();

// Zero vu meters when toggling PFL
NumarkNS4FX.pflToggle = function (_value, _group, _control) {
    midi.sendShortMsg(0xB0, 0x1F, 0);
    midi.sendShortMsg(0xB1, 0x1F, 0);
};

NumarkNS4FX.vuCallback = function (value, group, control) {
    // The top LED lights up at 81
    var level = value * 80;

    // If any channel PFL is active, show channel levels
    // TODO: Check whether a different mapping would make more sense
    if (engine.getValue('[Channel1]', 'pfl')
        || engine.getValue('[Channel2]', 'pfl')
        || engine.getValue('[Channel3]', 'pfl')
        || engine.getValue('[Channel4]', 'pfl')) {
        if (engine.getValue(group, "peak_indicator")) {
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

// Track the state of the shift keys
NumarkNS4FX.shift = false;
NumarkNS4FX.shiftLeft = false;
NumarkNS4FX.shiftRight = false;
NumarkNS4FX.shiftLeftToggle = function (_channel, _control, value, _status, _group) {
    NumarkNS4FX.shiftLeft = value == 0x7F;
    NumarkNS4FX.updateShiftState();
};
NumarkNS4FX.shiftRightToggle = function (_channel, _control, value, _status, _group) {
    NumarkNS4FX.shiftRight = value == 0x7F;
    NumarkNS4FX.updateShiftState();
};
NumarkNS4FX.updateShiftState = function () {
    var lastShift = NumarkNS4FX.shift;
    NumarkNS4FX.shift = NumarkNS4FX.shiftLeft || NumarkNS4FX.shiftRight;
    if (lastShift == NumarkNS4FX.shift) {
        return;
    }

    if (NumarkNS4FX.shift) {
        NumarkNS4FX.Decks.shift();
        NumarkNS4FX.browse.shift();
    }
    else {
        NumarkNS4FX.Decks.unshift();
        NumarkNS4FX.browse.unshift();
    }
};

NumarkNS4FX.shutdown = function () {
    for (var i = 1; i <= 4; i++) {
        // Array indices are 1-based here, see init method for explanation.
        NumarkNS4FX.Decks[i].shutdown();
    }
};
