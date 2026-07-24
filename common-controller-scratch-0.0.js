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
    /** @typedef {{type: "search" }} SearchOptions */
    /** @typedef {{type: "scratch", alpha: number, beta: number }} ScratchOptions */
    /** @typedef {BeatJumpOptions | SearchOptions | ScratchOptions} BehaviorOptions */

    /** @satisfies {Record<string, BehaviorOptions>} */
    const config = /** @type {const} */({
        search: { type: "search" },
        beatjump: { type: "beatjump", threshold: 61 },
        scratch: { type: "scratch", alpha: 1 / 8, beta: 1 / 8 / 32 },
    });
    /** @type {BehaviorOptions[]} */
    const config = [
        { type: "beatjump", threshold: 61 },
        { type: "search" },
        { type: "scratch", alpha: 1 / 8, beta: 1 / 8 / 32 },
    ];

    return {};
})();
