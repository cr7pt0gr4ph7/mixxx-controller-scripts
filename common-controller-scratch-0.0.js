/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/engine-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />
/// <reference path='common-controller-actions-0.0.js' />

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

    ///////////////////////////////
    // Utilities for the example //
    ///////////////////////////////

    const controller = {

        jogMode() {
            this.wheel = new overlays.Scale(0.1, controls.deck(1).playback.jog);
        }
    }

    ///////////////////////////////
    // Utilities for the example //
    ///////////////////////////////

    const controller = {
        shiftControl: new controls.ToggleControl(controls.VIRTUAL, "shift"),
        shift: new bindable.Button({ alias: "shift" }),
        wheel: new bindable.Analog({ alias: "wheel" }),
        wheelTouch: new bindable.Button({ alias: "wheelTouch" }),
        scratch: new ScratchController(),
    };

    controller.shift.bind(controller.shiftControl);

    controller.scratch.jogMode();
    controller.wheel.bind(controller.scratch.wheel);
    controller.wheelTouch.bind(controller.scratch.wheelTouch);
        shift: new bindable.Button({ alias: "shift" }),
        wheel: new bindable.Analog({ alias: "wheel" }),
        wheelTouch: new bindable.Button({ alias: "wheelTouch" }),
    };

    controller.shift.bind(controller.shiftControl);

    // Jog only
    controller.wheel.bind(overlays.Scale(0.1, controls.deck(1).playback.jog));

    /** @satisfies {{modes: Record<string, BehaviorOptions>}} */
    const config = /** @type {const} */({
        modes: {
            search: { type: "search", factor: 0.0001 },
            beatjump: { type: "beatjump", threshold: 61 },
            scratch: { type: "scratch", alpha: 1 / 8, beta: 1 / 8 / 32, intervalsPerRevolution: 1240, rpm: 100 / 3 },
            jog: { type: "jog", factor: 0.1 },
        }
    });

    /**
     * @param {boolean} touching
     * @param {boolean} shift
     * @param {string} mode
     * @returns {string | {mode: string, untilReleased: boolean}}
     */
    function getJogWheelMode(touching, shift, mode) {
        if (touching && (shift || mode === "search")) {
            return "search";
        } else if (touching && !shift) {
            return "scratch";
        } else if (!touching && shift) {
            return "beatjump";
        } else if (!touching && !shift) {
            return "jog";
        }

        return undefined;
    }

    return {};
})();
