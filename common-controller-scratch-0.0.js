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

    class JogWheelController {
        /**
         * @param {controls.Deck} deck
         */
        constructor(deck) {
            this.deck = deck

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
            this.wheelTurn = this.wheel_.input;

            //////////////////////
            // Logical controls //
            //////////////////////

            this.shift = new controls.HoldAction(controls.VIRTUAL, "shift");
            this.wheelEnabled = new controls.ToggleControl(controls.VIRTUAL, "wheelEnabled");

            this.wheelToggle_.bind({
                color: { on: 0x7F, off: 0x01 },
                input: this.wheelEnabled,
                output: this.wheelEnabled,
            });

            this.options = {
                afterTouch: {
                    delayMs: 20,
                },
                scratch: {
                    intervalsPerRevolution: 1240,
                    rpm: 100 / 3,
                    alpha: 1.0 / 8,
                    beta: alpha / 32,
                    ramp: true,
                },
                beatjump: {
                    threshold: 61,
                },
            };
        }

        ////////////////////////////////////////////////////////////////
        // Scratch On/Off Button
        ////////////////////////////////////////////////////////////////

        startup() {
            // Initialize wheel mode
            this.wheelEnabled.set(NumarkNS4FX.config.enableWheelOnStartup);
        }

        /////////////////////////////////////////////////////////////////
        // After-Touch Delay
        /////////////////////////////////////////////////////////////////

        // These functions track if the user has let go of the jog wheel
        // but it is still spinning, and stop scratching only when it
        // has slowed to a stop (or nearly so).

        /** @param {number} tick */
        resetAfterTouchTimer(tick) {
            if (!this.afterTouchTimer) return;
            this.tick = tick;
        }
        startAfterTouchTimer() {
            if (this.afterTouchTimer) return;
            this.tick = 0;
            this.afterTouchTimer = engine.beginTimer(
                this.aftertouch.delayMs,
                () => this.afterTouchTimerCallback(),
            );
        }
        stopAfterTouchTimer() {
            if (this.afterTouchTimer) {
                engine.stopTimer(this.afterTouchTimer);
            }
            this.afterTouchTimer = null;
        }
        afterTouchTimerCallback() {
            // Here we see if the platter is still physically moving even though the
            // platter is not being touched. For forward motion, we stop scratching
            // before the platter has physically stopped  and delay a little longer
            // when moving back. This is to mimic actual vinyl better.
            if ((this.direction // forward
                && Math.abs(this.tick) > 2)
                || (!this.direction // backward
                    && Math.abs(this.tick) > 1)) {
                // Reset tick detection, and check again in 20ms
                this.tick = 0;
                return;
            }

            this.scratchDisable();
        }

        scratchDisable() {
            this.searching = false;
            this.stopAfterTouchTimer();
            engine.scratchDisable(this.deck, false);
        }

        scratchEnable() {
            engine.scratchEnable(
                this.deck,
                this.options.scratch.intervalsPerRevolution,
                this.options.scratch.rpm,
                this.options.scratch.alpha,
                this.options.scratch.beta,
                this.options.scratch.ramp,
            );
            this.stopAfterTouchTimer();
        }

        /////////////////////////////////////////////////////////////////
        // Touch Detection
        /////////////////////////////////////////////////////////////////

        /**
         * Called when the jog wheel is touched or released.
         *
         * @param {number} string
         */
        onWheelTouch(value) {
            // Ignore touch events if not in vinyl mode
            if (!this.shift.get()
                && !this.wheelEnabled.get()
                && this.mode !== "searching"
                && value > 0) {
                return;
            }

            this.touching = value > 0;

            // Don't start scratching if shift is pressed
            if (this.touching
                && !this.shift.get()
                && !this.searching) {
                this.scratchEnable();
            }
            else if (this.touching
                && (this.shift.get() || this.searching)) {
                this.scratchDisable();
                this.searching = true;
                this.stopAfterTouchTimer();
            }
            else { // If button up
                this.startAfterTouchTimer();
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
        onWheelTurn(midiValue) {
            let direction = midiValue < 64;

            // If the platter is spun fast enough, value will wrap past the 64 midpoint
            // but the platter will be spinning in the opposite direction we expect it
            // to be
            let delta = Math.abs(this.midiValueAtLastTick - midiValue);
            if (this.direction !== undefined && this.direction !== direction && delta < 64) {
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

            const interval = direction ? midiValue : midiValue - 128;

            this.onWheelTurn2(interval)
        }

        /**
         * Called when the jog wheel is being moved.
         *
         * @param {number} interval
         */
        onWheelTurn2(interval) {
            const deckNumber = this.deck.number;

            // [Search Mode]: Detect searching the track
            if (this.searching) {
                const position = this.deck.playback.position;
                position.set(clamp(position.get(), 0, 1) + interval * 0.0001);
                this.resetAfterTouchTimer(interval);
                return;
            }

            // Stop scratching if the wheel direction changes
            // and the platter is not being touched
            if (this.directionChanged && !this.touching) {
                this.scratchDisable();
            }

            // handle scratching
            if (engine.isScratching(deckNumber)) {
                engine.scratchTick(deckNumber, interval); // Scratch!
                this.resetAfterTouchTimer(interval);
            }
            // handle beat jumping
            else if (NumarkNS4FX.shift) {
                if (this.accumulator > this.options.beatjump.threshold) {
                    this.accumulator -= this.options.beatjump.threshold;

                    if (direction) { // forward
                        this.deck.beatjump.fixed("1").forward();
                    } else {
                        this.deck.beatjump.fixed("1").backward();
                    }
                }
            }
            // handle pitch bending
            else {
                this.deck.playback.jog.set(interval * 0.1); // Pitch bend
            }
        }
    }

    const controller = {
        shiftControl: new controls.ToggleControl(controls.VIRTUAL, "shift"),
        shift: new bindable.Button({ alias: "shift" }),
        wheel: new bindable.Analog({ alias: "wheel" }),
        wheelTouch: new bindable.Button({ alias: "wheelTouch" }),
        jogWheel: new JogWheelController(),
    };

    controller.shift.bind(controller.shiftControl);
    controller.wheel.bind(controller.scratch.wheel);
    controller.wheelTouch.bind(controller.scratch.wheelTouch);

    return {};
})();
