/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/engine-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />
/// <reference path='common-controller-actions-0.0.js' />

var utils = (function () {
    /////////////////////////////////////////////////////////////////
    // Base Classes
    /////////////////////////////////////////////////////////////////

    class Converter {
    }

    /**
     * @template T
     */
    class Input {
    }

    /**
     * @template T
     * @abstract
     */
    class Output {
        /**
         * @type {T} value
         * @returns {void}
         */
        send(value) {
            throw new Error('Not implemented');
        }
    }

    /**
     * @template T
     * @augments Output<T>
     * @abstract
     */
    class MidiOutput extends Output {
        /** @param {Partial<MidiOutput>} options */
        constructor(options) {
            super();
            Object.assign(this, options);

            /**
             * The MIDI channel number.
             *
             * @type {number}
             */
            this.channel = this.channel ?? 0;

            /**
             * The MIDI control number.
             *
             * @type {number}
             */
            this.control = this.control ?? 0;

            /**
             * The MIDI status byte.
             *
             * @type {number}
             */
            this.status = this.status ?? 0;

            /**
             * The resolved MIDI status byte.
             *
             * @type {number}
             */
            this.rawStatus = options.rawStatus ?? (options.status ?? 0) + (options.channel ?? 0);
        }

        /**
         * @type {number} value
         * @returns {void}
         */
        sendRaw(value) {
            midi.sendShortMsg(this.rawStatus, this.control, value);
        }

        /**
         * @type {T} value
         * @returns {void}
         */
        send(value) {
            this.sendRaw(value);
        }
    }

    /**
     * @augments Output<boolean>
     */
    Output.Boolean = class MidiOutput extends Output {
        /** @param {Partial<BooleanOutput>} options */
        constructor(options) {
            super();
            Object.assign(this, options);

            /** @type {number} */
            this.on = this.on ?? 127;

            /** @type {number} */
            this.off = this.off ?? 0;
        }

        /**
         * @param {boolean} value
         * @returns {void}
         * @override
         */
        send(value) {
            const midiValue = value ? this.on : this.off;
            super.sendRaw(midiValue);
        }
    };

    /**
     * @augments Output<number>
     */
    Output.Number = class MidiOutput extends Output {
        /** @param {Partial<NumberOutput>} options */
        constructor(options) {
            super();
            Object.assign(this, options);

            this.scale = this.scale ?? 1;
            this.offset = this.offset ?? 0;
        }

        /**
         * @param {number} value
         * @returns {void}
         * @override
         */
        send(value) {
            const midiValue = value * this.scale + this.offset;
            super.sendRaw(midiValue);
        }
    };

    /**
     * @template const T
     * @template {Record<T, number>} const ValueMap
     */
    Output.Enum = class MidiOutput extends Output {
        /** @param {Partial<EnumOutput>} options */
        constructor(options) {
            super();
            Object.assign(this, options);

            /** @type {ValueMap} */
            this.values = this.values ?? /** @type {ValueMap} */ ({});
        }
    };

    return {
        Converter: Converter,
        Input: Input,
        Output: Output,
    };
})();
