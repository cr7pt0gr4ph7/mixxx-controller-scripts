/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/engine-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />

var bindable = (function () {
    /**
     * Represents how a given control is usually interacted with.
     *
     * @typedef {keyof typeof ControlType} ControlType
     */
    const ControlType = /** @type {const} */({
        button: 'button',
        toggle: 'toggle',
        knob: 'knob',
        fader: 'fader',
        pad: 'pad',
        encoder: 'encoder',
        sizedEncoder: 'sizedEncoder',
    });

    const ControlSubType = /** @type {const} */({
        button: { name: 'button', type: 'boolean' },
        pad: { name: 'pad', base: 'button' },
        toggle: { name: 'toggle', type: 'boolean' },
        multiToggle: { name: 'multiToggle', type: 'enum' },
        knob: { name: 'knob' },
        fader: { name: 'fader' },
        encoder: { name: 'encoder' },
        sizedEncoder: { name: 'sizedEncoder' },
    });

    /**
     * Represents the base set of values for a control.
     *
     * @typedef {keyof typeof UnderlyingType} UnderlyingType
     */
    const UnderlyingType = /** @type {const} */({
        /**
         * The control has two possible values (e.g. `0` and `127`)
         * that correspond to an "on" resp. "off" state.
         *
         * Used for buttons, binary toggle switches, etc.
         *
         * Use `enum` for controls with more than one state (e.g. tri-state switches),
         * and for two-state controls that have no natural mapping to `true`/`false`
         * (e.g. a `left`/`right` toggle switch).
         */
        boolean: 'boolean',

        /**
         * The control can take on multiple discrete values from a predefined set.
         *
         * Used for multi-position switches, orientation switches etc.
         *
         * Use `boolean` instead for two-state controls that have a natural mapping to `true`/`false`.
         */
        enum: 'enum',

        /**
         * The control can take on a continuous range of values.
         */
        number: 'number',
    });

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
     * @augments Output<boolean>
     */
    Output.Boolean = class BooleanOutput extends Output {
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
            midi.sendShortMsg(midiValue);
        }
    };

    /**
     * @augments Output<number>
     */
    Output.Number = class NumberOutput extends Output {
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
            midi.sendShortMsg(midiValue);
        }
    };

    /**
     * @template const T
     * @template {Record<T, number>} const ValueMap
     */
    Output.Enum = class EnumOutput extends Output {
        /** @param {Partial<EnumOutput>} options */
        constructor(options) {
            super();
            Object.assign(this, options);

            /** @type {ValueMap} */
            this.values = this.values ?? /** @type {ValueMap} */ ({});
        }
    };

    /////////////////////////////////////////////////////////////////
    // Base Classes
    /////////////////////////////////////////////////////////////////

    /**
     * A physical control on a MIDI controller (e.g., button, knob, fader).
     */
    class Control {
        /**
         * Bind this physical control to the specified logical control in the Mixxx GUI.
         */
        bind(control) {
            console.log(`Binding ${this} to ${control}`);
        }

        /**
         * Callback for MIDI messages received from the controller.
         *
         * @param {number} channel The MIDI channel number.
         * @param {number} control The MIDI control number.
         * @param {number} value The MIDI value.
         * @param {number} _status The MIDI status byte.
         * @param {string} _group The group of the control e.g. "[Channel1]", as specified in the mapping XML.
         * @returns {void}
         */
        input(channel, control, value, _status, _group) {
        }

        /**
         * Sends a MIDI message to the controller with the specified value.
         *
         * @param {number} value The MIDI value to be sent.
         * @param {string} _group The group of the control e.g. "[Channel1]".
         * @param {string} _control The name of the control e.g. "play_indicator".
         */
        output(value, _group, _control) {
        }
    }

    class Button extends Control {
    }

    class Pad extends Control {
    }

    class Toggle extends Control {
    }

    class Knob extends Control {
    }

    class Fader extends Control {
    }


    class Encoder extends Control {
    }

    class SizedEncoder extends Control {
    }

    return {
        Control: Control,
        Button: Button,
        Pad: Pad,
        Toggle: Toggle,
        Knob: Knob,
        Fader: Fader,
        Encoder: Encoder,
        SizedEncoder: SizedEncoder,

        ControlType: ControlType,
        ControlSubType: ControlSubType,
        UnderlyingType: UnderlyingType,

        Converter: Converter,
        Input: Input,
        Output: Output,
    };
})();
