/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/engine-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />
/// <reference path='common-controller-actions-0.0.js' />
/// <reference path='common-controller-bindings-0.0.js' />
/// <reference path='common-controller-overlays-0.0.js' />


var utils = (function () {
    /////////////////////////////////////////////////////////////////
    // Utilities
    /////////////////////////////////////////////////////////////////

    /**
     * @param {number} value
     * @param {number} lowerBound
     * @param {number} upperBound
     * @returns {number}
     */
    function clamp(value, lowerBound, upperBound) {
        if (value < lowerBound) {
            return lowerBound;
        }
        if (value > upperBound) {
            return upperBound;
        }
        return value;
    }

    class Timer {
        /**
         * @param {number} interval
         * @param {() => void} callback
         */
        constructor(interval, callback) {
            this.interval = interval;
            this.callback = callback;
            /** @type {number | undefined} */
            this.timerId = undefined;
        }

        /** @returns {"running" | "stopped"} */
        get status() {
            return this.timerId !== undefined ? "running" : "stopped";
        }

        restart() {
            this.stop();
            this.start();
        }

        start() {
            if (this.timerId) return;
            this.timerId = engine.beginTimer(this.interval, this.callback);
        }

        stop() {
            if (this.timerId) {
                engine.stopTimer(this.timerId);
                this.timerId = undefined;
            }
        }
    }

    /////////////////////////////////////////////////////////////////
    // Jog Wheel / Scratching controls
    /////////////////////////////////////////////////////////////////

    /** @typedef {{type: "beatjump", threshold: number}} BeatJumpOptions */
    /** @typedef {{type: "search", factor: number }} SearchOptions */
    /** @typedef {{type: "jog", factor: number }} JogOptions */
    /** @typedef {{type: "scratch", alpha: number, beta: number, intervalsPerRevolution: number, rpm: number }} ScratchOptions */
    /** @typedef {BeatJumpOptions | SearchOptions | JogOptions | ScratchOptions} BehaviorOptions */

    class ScratchController {
        constructor() {
            this.wheel = new controls.FloatControl(controls.VIRTUAL, 'wheel');
            this.wheelTouch = new controls.HoldAction(controls.VIRTUAL, 'wheelTouch');
            this.wheelToggle = new controls.ToggleControl(controls.VIRTUAL, 'wheelToggle');
        }

        jogMode() {
            this.wheel = new overlays.Scale(0.1, controls.deck(1).playback.jog);
        }
    }

    ///////////////////////////////
    // Utilities for the example //
    ///////////////////////////////

    class JogWheelFilter {
        constructor() {
            /** The last MIDI value that has been received. */
            this.midiValue = 0;

            /** How far the wheel has moved during the current tick. */
            this.delta = 0;

            /** The direction the wheel is currently moving in. */
            this.direction = /** @type {boolean | undefined} */(undefined);

            /** Whether the direction of the wheel has changed since the previous tick. */
            this.directionChanged = false;

            /** How far the wheel has moved over the last ticks. */
            this.accumulator = 0;
        }

        /**
         * Reset the jog wheel state. Call this when scratching has stopped.
         */
        reset() {
            this.midiValue = 0;
            this.delta = 0;
            this.direction = undefined;
            this.directionChanged = false;
            this.accumulator = 0;
        }

        /**
         * Process a MIDI delta message from the jog wheel.
         *
         * @param {number} rawMidiValue
         */
        wheelTurnMIDI(rawMidiValue) {
            let direction = rawMidiValue < 64;

            // If the platter is spun fast enough, value will wrap past the 64 midpoint
            // but the platter will be spinning in the opposite direction we expect it
            // to be
            const speedDelta = Math.abs(this.midiValue - rawMidiValue);
            if (this.direction !== undefined && this.direction !== direction && speedDelta < 64) {
                direction = !direction;
            }
            this.midiValue = rawMidiValue;

            if (this.direction === undefined) {
                this.direction = direction;
                this.directionChanged = false;
            }
            else if (this.direction !== direction) {
                this.direction = direction;
                this.directionChanged = true;
                this.accumulator = 0;
            } else {
                this.directionChanged = false;
            }

            this.delta = direction ? rawMidiValue : rawMidiValue - 128;
            this.accumulator += Math.abs(this.delta);

            this.wheelTurnMIDI(this.delta);
        }

        /** @param {number} delta */
        wheelTurnMIDI(delta) {
        }
    }

    class JogWheelController extends JogWheelFilter {
        /**
         * @param {controls.Deck} deck
         */
        constructor(deck) {
            super();

            this.deck = deck;
            this.filter = new JogWheelFilter();
            /** @type {"scratch" | "search" | "beatjump" | "jog" | undefined} */
            this.mode = undefined;
            this.options = {
                afterTouch: {
                    enabled: true,
                    forwardThreshold: 2,
                    backwardTreshold: 1,
                },
                scratching: {
                    enabled: true,
                    intervalsPerRevolution: 1240,
                    rpm: 100 / 3,
                    alpha: 1.0 / 8,
                    beta: alpha / 32,
                    rampOnStart: true,
                    rampOnEnd: false,
                },
                searching: {
                    enabled: true,
                },
                beatjump: {
                    enabled: true,
                    threshold: 61,
                },
                pitchBend: {
                    enabled: true,
                },
            };
        }

        /////////////////////////////////////////////////////////////////
        // After-Touch Behavior
        /////////////////////////////////////////////////////////////////

        // These functions track if the user has let go of the jog wheel
        // but it is still spinning, and stop scratching only when it
        // has slowed to a stop (or nearly so).

        /**
         * @param {number} delta
         * @protected
         */
        afterTouchWheelMove(delta) {
            if (!this.afterTouchTimerCallback) return;
            this.afterTouchSpeed = delta;
        }

        /** @protected */
        afterTouchStart() {
            if (this.afterTouchTimerCallback) return;
            this.afterTouchSpeed = 0;
            this.afterTouchTimer = engine.beginTimer(
                20,
                () => this.afterTouchTimerCallback(),
            );
        }

        /** @protected */
        afterTouchStop() {
            if (this.afterTouchTimerCallback) {
                engine.stopTimer(this.afterTouchTimerCallback);
            }
            this.afterTouchTimer = null;
        }

        /** @protected */
        afterTouchTimerCallback() {
            // Here we see if the platter is still physically moving even though the
            // platter is not being touched. For forward motion, we stop scratching
            // before the platter has physically stopped  and delay a little longer
            // when moving back. This is to mimic actual vinyl better.
            if ((this.direction && Math.abs(this.afterTouchSpeed) > this.options.afterTouch.forwardThreshold)
                || (!this.direction && Math.abs(this.afterTouchSpeed) > this.options.afterTouch.backwardTreshold)) {
                // Reset last detected speed, and check again in 20ms
                this.afterTouchSpeed = 0;
                return;
            }

            this.scratchStop();
        }

        scratchStart() {
            engine.scratchEnable(
                this.deck,
                this.options.scratching.intervalsPerRevolution,
                this.options.scratching.rpm,
                this.options.scratching.alpha,
                this.options.scratching.beta,
                this.options.scratching.rampOnStart,
            );
        }

        scratchStop() {
            this.mode = undefined;
            engine.scratchDisable(
                this.deck,
                this.options.scratching.rampOnEnd,
            );
        }

        /////////////////////////////////////////////////////////////////
        // Touch Detection
        /////////////////////////////////////////////////////////////////

        /**
         * Called when the jog wheel is touched or released.
         *
         * @param {number} value
         */
        wheelTouch(value) {
            this.touching = value > 0;

            // [Scratch/Search]: Stop scratching/searching...
            if (!this.touching) {
                if (this.options.afterTouch.enabled) {
                    // ...after the wheel has slowed down
                    this.afterTouchStart();
                } else {
                    // ...immediately when the wheel is not touched anymore
                    this.scratchStop();
                }
                return;
            } else {
                // Stop the after-touch timer when the wheel is touched again
                this.afterTouchStop();
            }

            // [Search]: Start scrubbing
            if (this.touching && (this.options.searching.enabled || this.mode === "search")) {
                this.scratchStop();
                this.mode = "search";
            }

            if (this.touching && this.options.scratching.enabled) {
                // [Scratch]: Start scratching
                this.scratchStart();
                this.mode = "scratch";
            }
        }

        /////////////////////////////////////////////////////////////////
        // Wheel Movement Detection
        /////////////////////////////////////////////////////////////////

        /**
         * Called when the jog wheel is being moved.
         *
         * @param {number} midiValue
         */
        wheelTurnMIDI(midiValue) {
            let direction = midiValue < 64;

            // If the platter is spun fast enough, value will wrap past the 64 midpoint
            // but the platter will be spinning in the opposite direction we expect it
            // to be
            let speedDelta = Math.abs(this.midiValueAtLastTick - midiValue);
            if (this.direction !== undefined && this.direction !== direction && speedDelta < 64) {
                direction = !direction;
            }
            this.midiValueAtLastTick = midiValue;

            if (this.direction === undefined) {
                this.direction = direction;
                this.directionChanged = false;
            }
            else if (this.direction !== direction) {
                this.direction = direction;
                this.directionChanged = true;
                this.accumulator = 0;
            } else {
                this.directionChanged = false;
            }

            const delta = direction ? midiValue : midiValue - 128;
            this.accumulator += Math.abs(delta);

            this.wheelTurn(delta)
        }

        /**
         * Called when the jog wheel is being moved.
         *
         * @param {number} delta
         */
        wheelTurn(delta) {
            const deckNumber = this.deck.number;

            // Keep track of wheel speed for after-touch behavior
            this.afterTouchWheelMove(delta);

            if (this.mode === "search") {
                // MODE: Search
                const position = this.deck.playback.position;
                position.set(clamp(position.get(), 0, 1) + delta * 0.0001);
            }
            else if (this.mode === "scratch") {
                // Stop scratching if the wheel direction changes
                // and the platter is not being touched
                if (this.directionChanged && !this.touching) {
                    this.scratchStop();
                }

                // MODE: Scratch
                engine.scratchTick(deckNumber, delta);
            }
            else if (this.options.beatjump.enabled) {
                // MODE: Beatjump
                this.mode = "beatjump";
                while (this.accumulator > this.options.beatjump.threshold) {
                    this.accumulator -= this.options.beatjump.threshold;
                    this.deck.beatjump.by(direction ? +1 : -1);;
                }
            }
            else if (this.options.pitchBend.enabled) {
                // MODE: Pitch Bend
                this.mode = "jog";
                this.deck.playback.jog.set(delta * 0.1);
            }
        }
    }

    class JogWheelImpl extends JogWheelController {
        constructor() {
            super();

            ///////////////////////
            // Physical controls //
            ///////////////////////

            this.wheelToggle_ = new bindable.Button({
                alias: "wheelToggle",
                status: 0x90,
                channel: deck.index,
                control: 0x07,
                dir: "in+out",
            });

            this.wheelTouch_ = new bindable.Button({
                // NOTE / Controller Quirks: For whatever reason, the MIDI behavior of the
                // wheel touch "button" also differs from "normal" buttons: The controller
                // sends a NOTE_ON 127 notification when pressed, and a **NOTE_ON 0** notification
                // when released (instead of a proper NOTE_OFF notification).
                alias: "wheelTouch",
                status: 0x90,
                channel: deck.index,
                control: 0x06,
                dir: "in",
            });

            this.wheel_ = new bindable.Analog({
                alias: "wheel",
                status: 0xB0,
                channel: deck.index,
                control: 0x06,
                dir: "in",
            });

            /** Called when the jog wheel scratch on/off button is pressed. */
            this.wheelToggle = this.wheelToggle_.input;

            /** Called when the jog wheel is touched or released. */
            this.wheelTouch = this.wheelTouch_.input;

            /** Called when the jog wheel is being moved. */
            this.wheelTurnMIDI = this.wheel_.input;

            this.wheelToggle_.bind({
                color: { on: 0x7F, off: 0x01 },
                input: this.wheelEnabled,
                output: this.wheelEnabled,
            });
        }
    }

    const controller = {
        shiftControl: new controls.ToggleControl(controls.VIRTUAL, "shift"),
        shift: new bindable.Button({ alias: "shift" }),
        wheel: new bindable.Analog({ alias: "wheel" }),
        wheelTouch: new bindable.Button({ alias: "wheelTouch" }),
        jogWheel: new JogWheelImpl(),
    };

    controller.shift.bind(controller.shiftControl);
    controller.wheel.bind(controller.jogWheel.wheel);
    controller.wheelTouch.bind(controller.jogWheel.wheelTouch);

    return {};
})();
