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
        process(rawMidiValue) {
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
        }
    }

    const Direction = /** @type {const} */({
        None: undefined,
        Forward: true,
        Backward: false,

        isForward(direction) { return direction === Direction.Forward; },
        isBackward(direction) { return direction === Direction.Backward; },
    });

    class JogWheelState {
        constructor() {
            /**
             * How far the wheel has moved during the current tick.
             *
             * @type {number}
             */
            this.delta = 0;

            /**
             * The direction the wheel is currently moving in.
             *
             * @type {boolean}
             */
            this.direction = Direction.None;

            /**
             * Whether the direction of the wheel has changed since the previous tick.
             *
             * @type {boolean}
             */
            this.directionChanged = false;

            /**
             * Whether the jog wheel is currently being touched.
             *
             * @type {boolean}
             */
            this.touching = false;
        }
    }

    /** @interface */
    class JogWheelMode {
        /**
         * Called when switching to this mode.
         *
         * @returns {void}
         */
        start() { }

        /**
         * Called when switching away from this mode.
         *
         * @returns {void}
         */
        stop() { }

        /**
         * Called when the wheel is touched or released while this mode is active.
         *
         * @param {JogWheelState} state
         * @returns {boolean | void}
         */
        touch(state) { }

        /**
         * Called when the wheel is moving while this mode is active.
         *
         * @param {JogWheelState} state
         * @returns {boolean | void}
         */
        tick(state) { }
    }

    class AfterTouchMode extends JogWheelMode {
        // These functions track if the user has let go of the jog wheel
        // but it is still spinning, and stop scratching only when it
        // has slowed to a stop (or nearly so).

        /**
         * @param {() => void} wheelStopped
         * @param {object} options
         * @param {number} options.forwardThreshold
         * @param {number} options.backwardThreshold
         */
        constructor(wheelStopped, options) {
            this.wheelStopped = wheelStopped;
            this.options = options;

            /**
             * The last detected wheel speed.
             *
             * @type {number}
             */
            this.speed = 0;

            /**
             * The 20ms periodic interval timer for checking the wheel speed.
             *
             * @type {number | undefined}
             */
            this.timer = undefined;
        }

        start() {
            if (this.timer) return;
            this.speed = 0;
            this.timer = engine.beginTimer(20, () => this.intervalExpired());
        }

        stop() {
            if (!this.timer) return;
            engine.stopTimer(this.timer);
            this.speed = 0;
            this.timer = undefined;
        }

        intervalExpired() {
            // Here we see if the platter is still physically moving even though the
            // platter is not being touched. For forward motion, we stop scratching
            // before the platter has physically stopped  and delay a little longer
            // when moving back. This is to mimic actual vinyl better.
            const threshold = this.speed > 0
                ? this.options.forwardThreshold
                : this.options.backwardThreshold;

            if (Math.abs(this.speed) > threshold) {
                // Reset last detected speed, and check again in 20ms
                this.speed = 0;
                return;
            } else {
                // Platter has slowed down below the threshold
                this.wheelStopped?.();
            }
        }

        /** @param {JogWheelState} state */
        tick({ delta }) {
            if (!this.timer) return;
            this.speed = delta;
        }
    }

    class SearchMode extends JogWheelMode {
        /**
         * @param {Deck}
         * @param {object} options
         * @param {number} options.factor
         */
        constructor(deck, options) {
            this.deck = deck;
            this.options = options;
        }

        /** @param {JogWheelState} state */
        tick({ delta }) {
            const position = this.deck.playback.position;
            position.set(clamp(position.get(), 0, 1) + delta * this.options.factor);
        }
    }

    class PitchBendMode extends JogWheelMode {
        /**
         * @param {Deck}
         * @param {object} options
         * @param {number} options.factor
         */
        constructor(deck, options) {
            this.deck = deck;
            this.options = options;
        }

        /** @param {JogWheelState} state */
        tick({ delta }) {
            this.deck.playback.jog.set(delta * this.options.factor);
        }
    }

    class BeatJumpMode extends JogWheelMode {
        /**
         * @param {Deck}
         * @param {object} options
         * @param {number} options.threshold
         */
        constructor(deck, options) {
            this.deck = deck;
            this.options = options;
            this.accumulator = 0;
        }

        start() {
            this.accumulator = 0;
        }

        stop() {
            this.accumulator = 0;
        }

        /** @param {JogWheelState} state */
        tick({ delta, direction, directionChanged }) {
            if (directionChanged) { this.accumulator = 0; }
            this.accumulator += Math.abs(delta);

            while (this.accumulator > this.options.threshold) {
                this.accumulator -= this.options.threshold;
                this.step(direction);
            }
        }

        /** @param {boolean} direction */
        step(direction) {
            this.deck.beatjump.by(direction ? +1 : -1);
        }
    }

    class ScratchMode extends JogWheelMode {
        /**
         * @param {Deck}
         * @param {object} options
         * @param {number} options.intervalsPerRevolution
         * @param {number} options.rpm
         * @param {number} options.alpha
         * @param {number} options.beta
         * @param {boolean} options.rampOnStart
         * @param {boolean} options.rampOnEnd
         */
        constructor(deck, options) {
            this.deck = deck;
            this.options = options;
        }

        start() {
            engine.scratchEnable(
                this.deck,
                this.options.scratching.intervalsPerRevolution,
                this.options.scratching.rpm,
                this.options.scratching.alpha,
                this.options.scratching.beta,
                this.options.scratching.rampOnStart,
            );
        }

        stop() {
            engine.scratchDisable(
                this.deck,
                this.options.scratching.rampOnEnd,
            );
        }

        /** @param {JogWheelState} state */
        tick({ delta, directionChanged, touching }) {
            // Stop scratching if the wheel direction changes
            // and the platter is not being touched
            if (directionChanged && !touching) {
                this.stop();
                return false;
            }

            engine.scratchTick(deckNumber, delta);
            return true;
        }
    }

    class JogWheelController {
        /**
         * @param {number | controls.Deck} deck
         */
        constructor(deck) {
            super();

            this.deck = typeof deck === 'number' ? controls.deck(deck) : deck;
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
                    factor: 0.0001,
                },
                beatjump: {
                    enabled: true,
                    threshold: 61,
                },
                pitchBend: {
                    enabled: true,
                    factor: 0.1,
                },
            };

            /** @type {JogWheelState} */
            this.lastState = {
                delta: 0,
                direction: undefined,
                directionChanged: false,
                touching: false,
            };

            /** @type {"scratch" | "search" | "beatjump" | "jog" | undefined} */
            this.mode = undefined;
            this.afterTouch = new AfterTouchMode(() => {
                this.mode = undefined;
                this.scratch.stop();
            });
            this.search = new SearchMode(deck, this.options.searching);
            this.scratch = new ScratchMode(deck, this.options.scratching);
            this.beatjump = new BeatJumpMode(deck, this.options.beatjump);
            this.pitchBend = new PitchBendMode(deck, this.options.pitchBend);
            this.filter = new JogWheelFilter();
        }

        /////////////////////////////////////////////////////////////////
        // Touch Detection
        /////////////////////////////////////////////////////////////////

        /** @param {number} value */
        wheelTouchMIDI(value) {
            this.lastState.touching = value > 0;
            this.wheelTouch();
        }

        /** @param {number} value */
        wheelTouch() {
            // [Scratch/Search]: Stop scratching/searching after the wheel has slowed down
            if (!this.touching) {
                if (this.options.afterTouch.enabled) {
                    // ...
                    this.afterTouch.start();
                } else {
                    // ...immediately when the wheel is not touched anymore
                    this.mode = undefined;
                    this.scratch.stop();
                }
                return;
            } else {
                // Stop the after-touch timer when the wheel is touched again
                this.afterTouch.stop();
            }

            // [Search]: Start scrubbing
            if (this.touching && (this.options.searching.enabled || this.mode === "search")) {
                this.scratch.stop();
                this.mode = "search";
            }

            if (this.touching && this.options.scratching.enabled) {
                // [Scratch]: Start scratching
                this.scratch.start();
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
            this.filter.process(midiValue);
            this.lastState.delta = this.filter.delta;
            this.lastState.direction = this.filter.direction;
            this.lastState.directionChanged = this.filter.directionChanged;
            this.wheelTurn()
        }

        /** @param {JogWheelState} state  */
        wheelTurn(state) {
            const deckNumber = this.deck.number;

            /** @type {JogWheelState} */


            // Keep track of wheel speed for after-touch behavior
            this.tick(state);

            /** @type {JogWheelMode} */
            let mode = undefined;
            if (this.mode === "search") {
                mode = this.search;
            }
            else if (this.mode === "scratch") {
                mode = this.scratch;
            }
            else if (this.options.beatjump.enabled) {
                this.mode = "beatjump";
                mode = this.beatjump;
            }
            else if (this.options.pitchBend.enabled) {
                this.mode = "jog";
                mode = this.pitchBend;
            }

            mode?.tick(state);
        }
    }

    class JogWheelImpl {
        /** @param {number | controls.Deck} deck */
        constructor(deck) {
            this.controller = new JogWheelController(deck);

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
