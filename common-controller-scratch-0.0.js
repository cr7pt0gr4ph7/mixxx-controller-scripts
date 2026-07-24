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
         * @param {number} string
         */
        onWheelTouch(value) {
            // Ignore touch events if not in vinyl mode
            if (!this.shift.get()
                && !this.searching
                && !this.wheelEnabled.get()
                && value != 0) {
                return;
            }

            this.touching = 0x7F == value;

            // Don't start scratching if shift is pressed
            if (value === 0x7F
                && !this.shift.get()
                && !this.searching) {
                this.scratchEnable();
            }
            else if (value === 0x7F
                && (this.shift.get() || this.searching)) {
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
         * @param {number} value
         */
        onWheelTurn(value) {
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
