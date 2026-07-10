/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/engine-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />
/// <reference path='common-controller-actions-0.0.js' />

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

    /////////////////////////////////////////////////////////////////
    // Base Classes
    /////////////////////////////////////////////////////////////////

    class ControlOptions {
        constructor() {
            /**
             * The MIDI channel number.
             *
             * @type {number}
             */
            this.channel = 0;

            /**
             * The MIDI control number.
             *
             * @type {number}
             */
            this.control = 0;

            /**
             * The MIDI status byte.
             *
             * @type {number}
             */
            this.status = 0;

            /**
             * The resolved MIDI status byte.
             *
             * @type {number}
             */
            this.rawStatus = 0;
        }

        /**
         * @param {Partial<ControlOptions>} options
         */
        static from(options) {
            return {
                channel: options.channel ?? 0,
                control: options.control ?? 0,
                status: options.status ?? 0,
                rawStatus: options.rawStatus ?? (options.status ?? 0) + (options.channel ?? 0),
            }
        }
    }

    /**
     * A physical control on a MIDI controller (e.g., button, knob, fader, LED, ...).
     */
    class Control {
        /**
         * @param {Partial<ControlOptions>} options
         */
        constructor(options) {
            this.options = ControlOptions.from(options);
            this.midiOutput = new MidiOutput(this.options);

            /** @type {ScriptConnection | undefined} */
            this.guiConnection = undefined;

            /** @type {controls.Control | undefined} */
            this.guiControl = undefined;

            /** @type {MidiInputHandlerController | undefined} */
            this.midiConnection = undefined;
        }

        /**
         * Bind this MIDI control to the specified GUI control.
         *
         * @param {controls.Control} control
         * @returns {void}
         */
        bind(control) {
            if (!control) {
                throw new Error(`GUI control to bind to must not be null or undefined.`);
            }

            // Prevent unintentional rebinding of controls by forcing the user to be explicit with their intent.
            if (this.guiConnection) {
                throw new Error(
                    `Cannot bind MIDI control ${this} to GUI control ${control} as it has already `
                    + `been bound to ${this.guiControl}. Use rebind() or unbind() instead.`
                );
            }

            // Use indirection via lambda instead of Function.bind to allow
            // easy redefinition of this.output and/or this.input without
            // having to care about the execution order.
            this.guiConnection = control.onChange(
                (value, group, control) => this.output(value, group, control)
            );

            this.midiConnection = midi.makeInputHandler(
                this.options.rawStatus,
                this.options.control,
                (channel, control, value, status) => this.input(channel, control, value, status)
            );

            // TODO: Automatically update the GUI/MIDI control on connect? If yes: In which direction?
        }

        /**
         * Unbind this MIDI control from any logical GUI controls that have previously been bound.
         *
         * @returns {void}
         */
        unbind() {
            if (this.guiConnection) {
                this.guiConnection.disconnect();
                this.guiConnection = undefined;
            }
            this.guiControl = undefined;
        }

        /**
         * Rebind this MIDI control to the specified GUI control.
         *
         * @param {controls.Control} control
         * @returns {void}
         */
        rebind(control) {
            if (!control) {
                throw new Error(`GUI control to bind to must not be null or undefined.`);
            }
            this.unbind();
            this.bind(control);
        }

        /**
         * Callback for MIDI messages received from the controller.
         *
         * @param {number} channel The MIDI channel number.
         * @param {number} control The MIDI control number.
         * @param {number} value The MIDI value.
         * @param {number} status The MIDI status byte.
         * @returns {void}
         */
        input(channel, control, value, status) {
            // TODO: Conversion
            this.guiControl?.setValue(value);
        }

        /**
         * Sends a MIDI message to the controller with the specified value.
         *
         * @param {number} value The MIDI value to be sent.
         */
        output(value) {
            this.midiOutput?.send(value);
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
