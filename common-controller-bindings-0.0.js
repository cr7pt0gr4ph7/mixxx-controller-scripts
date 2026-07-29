/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />

/** @readonly */
var bindable = (function () {
    "use strict";

    /////////////////////////////////////////////////////////////////
    // Debug Options
    /////////////////////////////////////////////////////////////////

    /**
     * Various debugging flags that can be set via {@link bindable.debug}.
     */
    const debugOptions = {
        /**
         * Set to true to enable additional debug logging for bindings. Defaults to false.
         *
         * @type {boolean}
         */
        bindings: false,

        /**
         * Set to true to enable additional debug logging for MIDI messages. Defaults to false.
         *
         * @type {boolean}
         */
        midi: false,
    };

    /////////////////////////////////////////////////////////////////
    // Utility Types
    /////////////////////////////////////////////////////////////////

    /**
     * This type takes a union of types and returns an intersection of those types.
     *
     * For example, given the union type `A | B | C`, it will return the intersection type `A & B & C`.
     *
     * @template Union
     * @typedef {(Union extends any ? (_: Union) => void : never) extends ((_: infer Component) => void) ? Component : never} UnionToIntersection
     */

    /**
     * Utility type used by {@link Merge}.
     *
     * @template Union
     * @template {keyof any} Properties
     * @typedef {Union extends (infer Component) ? { [P in keyof Union]: Union[P] } & { [P in Exclude<Properties, keyof Union>]?: never } : never} AddOptionalProperties
     */

    /**
     * This type takes a union of types and returns a new type that has all the properties of the union,
     * but with optional properties for any properties that are not present in all members of the union.
     *
     * @template Union
     * @typedef {AddOptionalProperties<Union, keyof UnionToIntersection<Union>>} Merge
     */

    /////////////////////////////////////////////////////////////////
    // Metadata Types
    /////////////////////////////////////////////////////////////////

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

    /**
     * Represents the base set of values for a control.
     *
     * @typedef {keyof typeof ValueType} ValueType
     */
    const ValueType = /** @type {const} */({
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

    /**
     * Represents how a control behaves once the user stops interacting with it.
     *
     * @typedef {keyof typeof ReleaseBehavior} ReleaseBehavior
     */
    const ReleaseBehavior = /** @type {const} */({
        /**
         * The control `keep`s its current value on release (e.g. knobs, faders, physical switches and toggle buttons).
         */
        keep: 'keep',

        /**
         * The control immediately `reset`s to a zero value on release (e.g. buttons, pads).
         */
        reset: 'reset',

        /**
         * The control slowly `return`s to a zero value on release
         * (e.g. a spring-loaded pitch bend wheel) while emitting
         * intermediate values.
         *
         * "Slowly" in this context just means that intermediate values are emitted for a short time
         * (from some fractions of a second to a few seconds) once the user has stopped touching the control,
         * instead of instantenously returning to 0, but the control will eventually return to 0 when left to itself.
         */
        return: 'return',

        /**
         * The control `ignore`s the release event but start at zero anyway on the next event (e.g. encoders).
         */
        ignore: 'ignore',
    });

    /**
     * Represents how the control's data is transmitted via the MIDI protocol.
     *
     * @typedef {(typeof ProtocolMode)[keyof typeof ProtocolMode]} ProtocolMode
     */
    const ProtocolMode = /** @type {const} */({
        /**
         * The control's data is transmitted via the second data byte
         * of a Note On, Note Off or Control Change (CC) message,
         * restricting it to 7 bits of precision.
         */
        Single7Bit: '7bit',

        /**
         * The control's data is transmitted via the second data byte
         * of two separate Note On, Note Off or Control Change (CC)
         * messages, restricting it to 14 bits of precision.
         */
        Split14Bit: '2x7bit',

        /**
         * The control's data is transmitted via the two data bytes
         * of a Pitch Wheel (PW) message, restricting it to 14 bits
         * of precision.
         */
        Single14Bit: '14bit',
    });

    /////////////////////////////////////////////////////////////////
    // MIDI Constants
    /////////////////////////////////////////////////////////////////

    // MIDI Message Data
    const NOTE_NUMBER = "Note Number";
    const CONTROLLER_NUMBER = "Controller Number";
    const PROGRAM_NUMBER = "Program Number";

    const VALUE = "Value";
    const VELOCITY = "Velocity";
    const PRESSURE = "Pressure";
    const UNUSED = "Unused";
    const SYSEX_DATA = "SysEx Data";

    const PITCH_LSB = "Pitch (LSB)";
    const PITCH_MSB = "Pitch (MSB)";

    // MIDI Message Types
    const MIDI_OPERATIONS = /** @type {const} */({
        0x8: { op: 0x8, shorthand: "NX", name: "Note Off", data: [NOTE_NUMBER, VELOCITY] },
        0x9: { op: 0x9, shorthand: "NO", name: "Note On", data: [NOTE_NUMBER, VELOCITY] },
        0xA: { op: 0xA, shorthand: "PA", name: "Polyphonic Aftertouch", data: [NOTE_NUMBER, PRESSURE] },
        0xB: { op: 0xB, shorthand: "CC", name: "Control Change", data: [CONTROLLER_NUMBER, VALUE] },
        0xC: { op: 0xC, shorthand: "PC", name: "Program Change", data: [PROGRAM_NUMBER, UNUSED] },
        0xD: { op: 0xD, shorthand: "CA", name: "Channel Aftertouch", data: [PRESSURE, UNUSED] },
        0xE: { op: 0xE, shorthand: "PW", name: "Pitch Wheel", data: [PITCH_LSB, PITCH_MSB] },
        0xF: { op: 0xF, shorthand: "EX", name: "SysEx Message", data: [SYSEX_DATA] },
    });

    const MidiOperation = /** @type {const} */({
        NOTE_OFF: 0x80,
        NOTE_ON: 0x90,
        POLYPHONIC_AFTERTOUCH: 0xA0,
        CC: 0xB0,
        CONTROL_CHANGE: 0xB0,
        PROGRAM_CHANGE: 0xC0,
        CHANNEL_AFTERTOUCH: 0xD0,
        PITCH_WHEEL: 0xE0,
        SYSEX: 0xF0,
    });

    const MidiVirtualOperation = /** @type {const} */({
        NOTE_ON_OR_OFF: 0xFF9080,
    });

    /////////////////////////////////////////////////////////////////
    // Controls
    /////////////////////////////////////////////////////////////////

    class MidiChannelOptions {
        constructor() {
            /////////////////////////////
            // MIDI Connection Options //
            /////////////////////////////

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

            /**
             * @type {'note_on_or_off' | undefined}
             */
            this.extended = undefined;/**

            /**
             * @type {{ channelOffset?: number; controlOffset?: number } | undefined}
             */
            this.sendShifted = undefined;
        }

        /**
         * @overload
         * @param {Partial<MidiChannelOptions>} options
         * @returns {MidiChannelOptions}
         */
        /**
         * @overload
         * @param {Partial<MidiChannelOptions> | undefined} options
         * @returns {MidiChannelOptions | undefined}
         */
        /**
         * @param {Partial<MidiChannelOptions> | undefined} options
         * @returns {MidiChannelOptions | undefined}
         */
        static from(options) {
            if (options === undefined) {
                return undefined;
            }

            if (options.status === MidiVirtualOperation.NOTE_ON_OR_OFF) {
                if (options.rawStatus !== undefined) {
                    throw new Error(`rawStatus must not be set when NOTE_ON_OR_OFF is used.`);
                }
                const rawStatus = options.rawStatus ?? (MidiOperation.NOTE_ON + (options.channel ?? 0));
                return {
                    rawStatus: rawStatus,
                    status: rawStatus & 0xF0,
                    channel: rawStatus & 0x0F,
                    control: options.control ?? 0,
                    sendShifted: options.sendShifted,
                    extended: 'note_on_or_off',
                };
            }

            // Compute the status byte from the provided information,
            // then extract the channel & opcode information from that.
            const rawStatus = options.rawStatus ?? ((options.status ?? 0) + (options.channel ?? 0));
            return {
                rawStatus: rawStatus,
                status: rawStatus & 0xF0,
                channel: rawStatus & 0x0F,
                control: options.control ?? 0,
                sendShifted: options.sendShifted,
                extended: undefined,
            };
        }

        /**
         * @param {MidiChannelOptions} options
         * @param {midi.InputCallback} callback
         * @returns {MidiInputHandlerController}
         */
        static connect(options, callback) {
            if (options.extended === "note_on_or_off" && options.sendShifted !== null) {
                const channelShiftOffset = options.sendShifted.channelOffset ?? 0;
                const controlShiftOffset = options.sendShifted.controlOffset ?? 0;

                const conn1 = midi.makeInputHandler(MidiOperation.NOTE_ON + options.channel, options.control, callback);
                const conn2 = midi.makeInputHandler(MidiOperation.NOTE_OFF + options.channel, options.control, callback);
                const conn3 = midi.makeInputHandler(MidiOperation.NOTE_ON + options.channel + channelShiftOffset, options.control + controlShiftOffset, callback);
                const conn4 = midi.makeInputHandler(MidiOperation.NOTE_OFF + options.channel + channelShiftOffset, options.control + controlShiftOffset, callback);

                return {
                    disconnect() {
                        const r1 = conn1.disconnect();
                        const r2 = conn2.disconnect();
                        return r1 && r2;
                    }
                };
            } else if (options.extended === "note_on_or_off") {
                const conn1 = midi.makeInputHandler(MidiOperation.NOTE_ON + options.channel, options.control, callback);
                const conn2 = midi.makeInputHandler(MidiOperation.NOTE_OFF + options.channel, options.control, callback);

                return {
                    disconnect() {
                        const r1 = conn1.disconnect();
                        const r2 = conn2.disconnect();
                        return r1 && r2;
                    }
                };
            } else if (options.sendShifted !== null) {
                const channelShiftOffset = options.sendShifted.channelOffset ?? 0;
                const controlShiftOffset = options.sendShifted.controlOffset ?? 0;

                const conn1 = midi.makeInputHandler(options.rawStatus, options.control, callback);
                const conn2 = midi.makeInputHandler(options.rawStatus + channelShiftOffset, options.control + controlShiftOffset, callback);

                return {
                    disconnect() {
                        const r1 = conn1.disconnect();
                        const r2 = conn2.disconnect();
                        return r1 && r2;
                    }
                };
            } else {
                return midi.makeInputHandler(options.rawStatus, options.control, callback);
            }
        }
    }

    class ControlOptions extends MidiChannelOptions {
        constructor() {
            super();

            /**
             * The least significant byte for 2x7bit controls.
             *
             * @type {MidiChannelOptions | undefined}
             */
            this.lsb;

            /**
             * The most significant byte for 2x7bit controls.
             *
             * @type {MidiChannelOptions | undefined}
             */
            this.msb;

            /**
             * How the MIDI data is being sent by the control.
             *
             * @type {ProtocolMode}
             */
            this.mode = ProtocolMode.Single7Bit;

            /**
             * Whether to automatically connect to the MIDI controller using {@link midi.makeInputHandler}
             * instead of requiring a manual MIDI XML mapping. Defaults to `false`.
             *
             * @type {boolean}
             */
            this.autoConnect = false;

            ///////////////////////
            // Debugging Options //
            ///////////////////////

            /**
             * Human readable alias for the physical control on the MIDI controller
             * that this MIDI channel corresponds to. Only used for debugging.
             *
             * @type {string | undefined}
             */
            this.alias = undefined;

            /////////////////////
            // Mapping Options //
            /////////////////////

            /**
             * Represents the mapping from RGB colors to device specific color codes.
             *
             * @type {ColorMapper | undefined}
             */
            this.colorMapper = undefined;

            /**
             * @type {(value: number) => number}
             */
            this.inValueScale;

            /**
             * @type {(value: number) => number}
             */
            this.outValueScale;

            //////////////////////
            // Behavior Options //
            //////////////////////

            /**
             * What happens when the user stops interacting with the physical control:
             *
             * Some controls `keep` their current value (e.g. knobs, faders, physical switches and toggle buttons),
             * while others immediately `reset` to a zero value (e.g. buttons, pads),
             * slowly `return` to a zero value (e.g. pitch bend wheel) while emitting intermediate values,
             * or simply `ignore` the release event but start at zero anyway on the next event (e.g. encoders).
             *
             * @type {ReleaseBehavior | undefined}
             */
            this.releaseBehavior = undefined;

            /**
             * Specifies whether this control can show visible feedback to the user,
             * receive input from the user, or both.
             *
             * @type {'in' | 'out' | 'in+out'}
             */
            this.dir = 'in+out';

            /**
             * Whether this control can show visible feedback to the user.
             *
             * Normally configured via {@link ControlOptions.dir}.
             *
             * @type {boolean}
             */
            this.output = true;

            /**
             * Whether this control can receive input from the user.
             *
             * Normally configured via {@link ControlOptions.dir}.
             *
             * @type {boolean}
             */
            this.input = true;
        }

        /**
         * @param {Partial<Omit<ControlOptions, "lsb" | "msb"> & { lsb: Partial<ControlOptions["lsb"]>; msb: Partial<ControlOptions["msb"]> }>} options
         * @returns {ControlOptions}
         */
        static from(options) {
            const dir = options.dir ?? 'in+out';

            return Object.assign(MidiChannelOptions.from(options), {
                lsb: MidiChannelOptions.from(options.lsb),
                msb: MidiChannelOptions.from(options.msb),
                mode: options.mode ?? ProtocolMode.Single7Bit,
                autoConnect: options.autoConnect ?? false,
                alias: options.alias ?? undefined,
                colorMapper: options.colorMapper ?? undefined,
                releaseBehavior: options.releaseBehavior ?? undefined,
                dir: dir,
                output: options.output ?? (dir === 'out' || dir === 'in+out'),
                input: options.input ?? (dir === 'in' || dir === 'in+out'),
                inValueScale: options.inValueScale,
                outValueScale: options.outValueScale,
            });
        }

        /**
         * @param {Partial<ControlOptions> | undefined} option1
         * @param {Partial<ControlOptions> | undefined} option2
         * @returns {Partial<ControlOptions> | undefined}
         */
        static merge(option1, option2) {
            if (option1 && option2) {
                return Object.assign({}, option1, option2);
            } else {
                return option1 ?? option2;
            }
        }
    }

    class BindingTarget {
        /**
         * @param {bindable.Target} control
         * @returns {bindable.InputGuiControl | undefined}
         */
        static getInputControl(control) {
            const spec = /** @type {(bindable.GuiControl & Partial<Merge<bindable.TargetSpec>>) | Merge<bindable.TargetSpec>} */(control);
            const inputControl = spec?.input ?? spec?.control ?? /** @type {bindable.InputGuiControl} */(spec);
            if (inputControl === "ignore") {
                return undefined;
            }
            return inputControl;
        }

        /**
         * @param {bindable.Target} control
         * @returns {bindable.OutputGuiControl | undefined}
         */
        static getOutputControl(control) {
            const spec = /** @type {(bindable.GuiControl & Partial<Merge<bindable.TargetSpec>>) | Merge<bindable.TargetSpec>} */(control);
            const outputControl = spec?.output ?? spec?.control ?? /** @type {bindable.OutputGuiControl} */(spec);
            if (outputControl === "ignore") {
                return undefined;
            }
            return outputControl;
        }
    }

    /**
     * Interface for GUI controls that we can bind to.
     *
     * @typedef {bindable.Target} GuiControl
     */

    class ControlBase {
        /**
         * @param {Partial<ControlOptions>} options
         */
        constructor(options) {
            this.options = ControlOptions.from(ControlOptions.merge(this.defaultOptions, options));

            /** @type {ScriptConnection | undefined} */
            this.guiConnection = undefined;

            /** @type {GuiControl | undefined} */
            this.guiControl = undefined;

            /** @type {MidiInputHandlerController | undefined} */
            this.midiConnection = undefined;

            /** @type {Partial<ControlOptions>} */
            this.defaultOptions;
        }

        /**
         * @param {Partial<ControlOptions>} options
         * @param {{inherit: boolean}} [mergeOptions=undefined]
         */
        static setDefaultOptions(options, mergeOptions) {
            /** @type {(typeof Control)["prototype"]} */
            if (mergeOptions?.inherit !== false) {
                const basePrototype = Object.getPrototypeOf(this.prototype);

                /** @type {Partial<ControlOptions>} */
                const baseOptions = basePrototype.defaultOptions;

                this.prototype.defaultOptions = ControlOptions.merge(baseOptions, options);
            } else {
                this.prototype.defaultOptions = options;
            }
        }

        toString() {
            // TODO: Print 0-based or 1-based channel index?
            const tag = this.options.alias;
            const midiStatus = this.options.rawStatus;
            const midiOp = MIDI_OPERATIONS[(this.options.status & 0xF0) >> 4]?.name ?? "Unknown";
            const midiChannel = this.options.channel;
            const midiControl = this.options.control;
            const midi = `op=0x${midiStatus.toString(16)}/${midiStatus}/${midiOp}, ch=0x${midiChannel.toString(16)}/idx:${midiChannel}/num:${midiChannel + 1}, ctrl=0x${midiControl.toString(16)}/idx:${midiControl}/num:${midiControl + 1}`;
            if (tag) {
                return `${tag} (${midi})`;
            } else {
                return midi;
            }
        }

        /**
         * Bind this MIDI control to the specified GUI control.
         *
         * @param {GuiControl} control
         * @returns {this}
         */
        bind(control) {
            if (!control) {
                throw new Error(`GUI control to bind to must not be null or undefined.`);
            }

            // Prevent unintentional rebinding of controls by forcing the user to be explicit with their intent.
            if (this.guiControl) {
                throw new Error(
                    `Cannot bind MIDI control ${this} to GUI control ${control} as it has already `
                    + `been bound to ${this.guiControl} (connection = ${this.guiConnection}). Use rebind() or unbind() instead.`
                );
            }

            if (debugOptions.bindings) {
                console.debug(`Binding MIDI control ${this} to GUI control ${control}`);
            }

            /** @type {bindable.OutputGuiControl | "ignore"} */
            const outputControl = BindingTarget.getOutputControl(control);
            if (this.options.output && outputControl) {
                // Use indirection via lambda instead of Function.bind to allow
                // easy redefinition of this.output and/or this.input without
                // having to care about the execution order.
                this.guiConnection = outputControl.onChange(
                    (value) => this.output(value)
                );
            }

            this.guiControl = control;

            if (this.options.autoConnect && this.options.input) {
                this.connectToMidi();
            }

            return this;
        }

        connectToMidi() {
            this.midiConnection = MidiChannelOptions.connect(
                this.options,
                (channel, control, value, status) => this.input(channel, control, value, status)
            );
        }

        /**
         * Unbind this MIDI control from any logical GUI controls that have previously been bound.
         *
         * @returns {this}
         */
        unbind() {
            if (this.guiConnection) {
                this.guiConnection.disconnect();
                this.guiConnection = undefined;
            }
            this.guiControl = undefined;
            if (this.midiConnection) {
                this.midiConnection.disconnect();
                this.midiConnection = undefined;
            }
            return this;
        }

        trigger() {
            this.guiConnection?.trigger();
        }

        /**
         * Rebind this MIDI control to the specified GUI control.
         *
         * @param {GuiControl | undefined} control
         * @returns {this}
         */
        rebind(control) {
            this.unbind();
            if (control !== undefined) {
                this.bind(control);
            }
            return this;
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
            const inputControl = BindingTarget.getInputControl(this.guiControl);
            inputControl?.setParameter(this.inValueScale(value));
        }

        /**
         * Sends a MIDI message to the controller with the specified value.
         *
         * @param {number} value The parameter value to be sent (0.0 .. 1.0)
         * @returns {void}
         */
        output(value) {
            this.send(this.outValueScale(value));
        }

        /**
         * @param {number} value
         * @returns {number}
         */
        inValueScale(value) {
            return value;
        }

        /**
         * @param {number} value
         * @returns {number}
         */
        outValueScale(value) {
            return value;
        }

        /**
         * Send a MIDI message to the controller with the specified raw MIDI value.
         *
         * @param {number} value Raw MIDI value to send (0 .. 127)
         * @returns {void}
         */
        send(value) {
            midi.sendShortMsg(this.options.rawStatus, this.options.control, value);
        }
    }

    /**
     * @template {new (...args: any) => ControlBase} Ctor
     * @param {Ctor} baseType
     */
    function WithInOutScale(baseType) {
        return class WithInOutScale extends baseType {
            /**  */
            constructor(...args) {
                super(...args);

                if (this.options.inValueScale !== undefined) {
                    this.inValueScale = this.options.inValueScale;
                }

                if (this.options.outValueScale !== undefined) {
                    this.outValueScale = this.options.outValueScale;
                }
            }
        };
    }

    /**
     * @template {new (...args: any) => ControlBase} Ctor
     * @param {Ctor} baseType
     */
    function WithSendShifted(baseType) {
        return class WithSendShifted extends baseType {
            /**
             * Send a MIDI message to the controller with the specified raw MIDI value.
             *
             * @param {number} value Raw MIDI value to send (0 .. 127)
             * @returns {void}
             */
            send(value) {
                midi.sendShortMsg(
                    this.options.rawStatus,
                    this.options.control,
                    value,
                );

                if (this.options.sendShifted) {
                    midi.sendShortMsg(
                        this.options.rawStatus + (this.options.sendShifted?.channelOffset ?? 0),
                        this.options.control + (this.options.sendShifted?.controlOffset ?? 0),
                        value,
                    );
                }
            }
        };
    }

    /**
     * @template {ControlBase} T
     * @param {new (...args: any) => T} baseType
     */
    function WithAdaptiveBehavior(baseType) {
        return class WithAdaptiveBehavior extends ControlBase {
            /**
             * Gets the interaction behavior of this control.
             *
             * @returns {'normal' | 'toggleOnPress' | 'toggleOnRelease' | 'powerWindow' | 'triggerOnPress' | 'triggerOnRelease'}
             */
            getBehavior() {
                const releaseBehavior = this.options.releaseBehavior;
                const inputControl = BindingTarget.getInputControl(this.guiControl);
                const interactionType = inputControl?.interactionType;

                if (releaseBehavior === 'reset' && interactionType === "toggle") {
                    return 'toggleOnPress';
                }

                return 'normal';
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
                const behavior = this.getBehavior();
                const scaledValue = this.inValueScale(value);

                let inputControl = BindingTarget.getInputControl(this.guiControl);
                if (inputControl === undefined) {
                    return;
                }

                if (behavior === 'normal') {
                    inputControl?.setParameter(scaledValue);
                } else if (behavior === 'triggerOnPress') {
                    if (scaledValue > 0) {
                        inputControl?.setParameter(scaledValue);
                        inputControl?.setParameter(0.0);
                    }
                } else if (behavior === 'triggerOnRelease') {
                    if (scaledValue <= 0) {
                        inputControl?.setParameter(1.0);
                        inputControl?.setParameter(0.0);
                    }
                } else if (behavior === 'toggleOnPress') {
                    if (scaledValue > 0 && inputControl) {
                        inputControl.setParameter(inputControl.getParameter() > 0 ? 0 : 1);
                    }
                } else if (behavior === 'toggleOnRelease') {
                    if (scaledValue <= 0 && inputControl) {
                        inputControl.setParameter(inputControl.getParameter() > 0 ? 0 : 1);
                    }
                } else {
                    throw new Error(`Unsupported control behavior: ${behavior}`);
                }
            }
        };
    }

    /**
     * @template {new (...args: any) => ControlBase} Ctor
     * @param {Ctor} baseType
     */
    function WithColorMapper(baseType) {
        return class WithColorMapper extends baseType {
            /**
            * @param {number} value
            * @returns {number}
            */
            outValueScale(value) {
                const colorMapper = this.options.colorMapper;
                const colorInfo = this.guiControl?.color;
                if (colorInfo !== undefined) {
                    // Allow <color> or { on: <color>, off: <color> }
                    /** @type {HexColor | RGBColor | { getParameter(): number }} */
                    let colorOrControl;
                    if (typeof colorInfo === 'object'
                        && (("on" in colorInfo && colorInfo.on !== undefined)
                            || ("off" in colorInfo && colorInfo.off !== undefined))) {
                        colorOrControl = (value > 0) ? (colorInfo?.on ?? 0) : (colorInfo?.off ?? 0);
                    } else {
                        colorOrControl = (value > 0) ? /** @type {bindable.ColorSpec} */(colorInfo) : 0;
                    }

                    // Allow <color> or controls.Control
                    /** @type {HexColor | RGBColor | { getParameter(): number }} */
                    let color;
                    if (typeof colorOrControl === 'object'
                        && "getParameter" in colorOrControl
                        && colorOrControl?.getParameter !== undefined) {
                        color = colorOrControl.getParameter();
                    } else {
                        color = colorOrControl;
                    }

                    // Return color value as-is if no color mapper is defined
                    if (colorMapper === undefined) {
                        if (typeof color !== 'number') {
                            throw new Error(`Invalid color - only numbers are allowed when no color mapper is set: ${color}`);
                        }
                        return color;
                    }

                    // Allow 0xRRGGBB or { r: 0xRR, g: 0xGG, b: 0xBB }
                    if (typeof color === 'number') {
                        return colorMapper.getValueForNearestColor(color)
                    } else if (typeof color === 'object'
                        && (("r" in color && typeof color.r === 'number')
                            || ("g" in color && typeof color.g === 'number')
                            || ("b" in color && typeof color.b === 'number'))) {
                        const r = (color.r ?? 0) & 0xFF;
                        const g = (color.g ?? 0) & 0xFF;
                        const b = (color.b ?? 0) & 0xFF;
                        const rgbColor = (r << 16) | (g << 8) | b;
                        return colorMapper.getValueForNearestColor(rgbColor);
                    } else {
                        throw new Error(`Invalid color: ${color}`)
                    }
                }
                return super.outValueScale(value);
            }
        };
    }

    /**
     * @template {new (...args: any) => ControlBase} Ctor
     * @param {Ctor} baseType
     */
    function With14Bit(baseType) {
        return class With14Bit extends baseType {
            /**
             * @param {any[]} args
             */
            constructor(...args) {
                super(...args);

                /** @type {number | undefined} */
                this._mostRecentLSB;

                /** @type {number | undefined} */
                this._mostRecentMSB;
            }

            connectToMidi() {
                if (this.options.mode === '2x7bit') {
                    const lsbConnection = MidiChannelOptions.connect(
                        this.options.lsb,
                        (channel, control, value, status) => this.inputLSB(channel, control, value, status)
                    );
                    const msbConnection = MidiChannelOptions.connect(
                        this.options.msb,
                        (channel, control, value, status) => this.inputMSB(channel, control, value, status)
                    );
                    this.midiConnection = {
                        disconnect() {
                            const r1 = lsbConnection.disconnect();
                            const r2 = msbConnection.disconnect();
                            return r1 && r2;
                        }
                    };
                } else {
                    super.connectToMidi();
                }
            }

            /**
             * Input handler for upper byte of {@link ProtocolMode.Split14Bit|14 bit MIDI}.
             *
             * @param {number} channel The MIDI channel number.
             * @param {number} control The MIDI control number.
             * @param {number} value The MIDI value.
             * @param {number} status The MIDI status byte.
             */
            inputMSB(channel, control, value, status) {
                if (this.options.mode !== ProtocolMode.Split14Bit) {
                    throw new Error(`Control.inputMSB can only be used if MIDI mode is '2x7bit', but actual mode is ${this.options.mode}.`)
                }

                // For the first messages, disregard the LSB in case
                // the first LSB is received (via inputLSB) before the first MSB,
                // and sent it (via inputMSB) once we get our first MSB.
                if (this._mostRecentMSB === undefined && this._mostRecentLSB !== undefined) {
                    this.input(channel, control, (value << 7) + this._mostRecentLSB, status);
                }
                this._mostRecentMSB = value;
            }

            /**
             * Input handler for lower byte of {@link ProtocolMode.Split14Bit|14 bit MIDI}.
             *
             * @param {number} channel The MIDI channel number.
             * @param {number} control The MIDI control number.
             * @param {number} value The MIDI value.
             * @param {number} status The MIDI status byte.
             */
            inputLSB(channel, control, value, status) {
                if (this.options.mode !== ProtocolMode.Split14Bit) {
                    throw new Error(`Control.inputLSB can only be used if MIDI mode is '2x7bit', but actual mode is ${this.options.mode}.`)
                }

                // The expected protocol is for the controller to always
                // send the most-significant byte (MSB) first, and then
                // send the least-significant byte (LSB) afterward.
                //
                // We might have missed out on a few messages, though,
                // if the controller mapping is (re-)initialized while
                // the controller is already sending data.
                //
                // Therefore, for the first messages, disregard the LSB in case
                // the first LSB is received (via inputLSB) before the first MSB,
                // and sent it (via inputMSB) once we get our first MSB.
                //
                // Otherwise, update the control whenever we receive the LSB.
                this._mostRecentLSB = value;
                if (this._mostRecentMSB !== undefined) {
                    this.input(channel, control, (this._mostRecentMSB << 7) + value, status);
                }
            }

            /**
             * Send a MIDI message to the controller with the specified raw MIDI value.
             *
             * @param {number} value Raw MIDI value to send (0 .. 127)
             * @returns {void}
             */
            send(value) {
                if (this.options.mode === ProtocolMode.Split14Bit) {
                    const lsb = value & 0x7F;
                    const msb = (value >> 7) & 0x7F;
                    midi.sendShortMsg(this.options.msb.rawStatus, this.options.msb.control, msb);
                    midi.sendShortMsg(this.options.lsb.rawStatus, this.options.lsb.control, lsb);
                } else if (this.options.mode === ProtocolMode.Single14Bit) {
                    const lsb = value & 0x7F;
                    const msb = (value >> 7) & 0x7F;
                    midi.sendShortMsg(this.options.rawStatus, lsb, msb);
                } else {
                    super.send(value);
                }
            }
        };
    }

    /**
     * A physical control on a MIDI controller (e.g., button, knob, fader, LED, ...).
     */
    class Control extends With14Bit(WithAdaptiveBehavior(WithColorMapper(WithSendShifted(WithInOutScale(ControlBase))))) {
    }

    ////////////////////////
    // Buttons & Switches //
    ////////////////////////

    /**
     * A button that returns to 0 when released.
     *
     * Logically the same as a {@link Pad}, so the distinction is for informational purposes only.
     *
     * As a simple guideline, use {@link Pad} for those RGB-backlit rubber pads as well as controls that
     * are referred to as "pads" in a DJ controller's manual, and {@link Button} for everything else.
     */
    class Button extends Control {
    }

    /**
     * A pad button that returns to 0 when released.
     *
     * Logically the same as a {@link Pad}, so the distinction is for informational purposes only.
     *
     * As a simple guideline, use {@link Pad} for those RGB-backlit rubber pads as well as controls that
     * are referred to as "pads" in a DJ controller's manual, and {@link Button} for everything else.
     */
    class Pad extends Control {
    }

    /**
     * A physical toggle button (e.g. PFL button) that keeps its position once released.
     */
    class Toggle extends Control {
    }

    /**
     * A physical switch (e.g. orientation switch) that keeps its position once released.
     */
    class Switch extends Control {
    }

    Toggle.setDefaultOptions({ dir: 'in', releaseBehavior: 'keep' });
    Switch.setDefaultOptions({ dir: 'in', releaseBehavior: 'keep' });
    Pad.setDefaultOptions({ status: 0x90, dir: 'in+out', releaseBehavior: 'reset' });
    Button.setDefaultOptions({ status: 0x90, dir: 'in+out', releaseBehavior: 'reset' });

    ////////////////////
    // Knobs & Faders //
    ////////////////////

    /**
     * An analog control with a continuous value range, like a fader, knob/pot or bend wheel.
     */
    class Analog extends Control {
        /**
         * @param {Partial<ControlOptions & { max: number }>} options
         */
        constructor(options) {
            super(options);

            const MAX_FOR_7_BIT = 127;
            const MAX_FOR_14_BIT = (2 << (14 - 1)) - 1;

            if (options.max !== undefined) {
                this.max = options.max;
            } else if (this.options.mode === ProtocolMode.Split14Bit || this.options.mode === ProtocolMode.Single14Bit) {
                this.max = MAX_FOR_14_BIT;
            } else {
                this.max = MAX_FOR_7_BIT;
            }
        }

        inValueScale(value) {
            // Hack to get exact center of pots to return 0.5
            // Also relevant for crossfaders
            if (value > (this.max / 2)) {
                return (value - 1) / (this.max - 1);
            } else {
                return value / (this.max + 1);
            }
        }

        outValueScale(value) {
            return value * this.max;
        }
    }

    /**
     * A physical knob that keeps its position once released.
     *
     * @see {@link Fader} for linear fader controls
     * @see {@link MotorizedKnob} for motorized knobs
     */
    class Knob extends Analog {
    }

    /**
     * A physical knob that keeps its position once released,
     * and can change its physical position using a motor.
     *
     * @see {@link Knob} for non-motorized knobs
     */
    class MotorizedKnob extends Knob {
    }

    /**
     * A physical fader that keeps its position once released.
     *
     * @see {@link Knob} for rotary knob controls
     * @see {@link MotorizedFader} for motorized faders
     */
    class Fader extends Analog {
    }

    /**
     * A physical fader that keeps its position once released,
     * and can change its physical position using a motor.
     *
     * @see {@link Fader} for non-motorized faders
     */
    class MotorizedFader extends Fader {
    }

    /**
     * A pitch bend wheel, modulation wheel or similar control
     * that automatically returns to the zero position once release.
     */
    class BendWheel extends Analog {
    }

    //
    // Most knobs and faders aren't motorized, so default to that.
    // Motorized knobs and faders should use dir: 'in+out'.
    //

    Knob.setDefaultOptions({ dir: 'in', releaseBehavior: 'keep' });
    Fader.setDefaultOptions({ dir: 'in', releaseBehavior: 'keep' });
    BendWheel.setDefaultOptions({ dir: 'in', releaseBehavior: 'return' });
    MotorizedKnob.setDefaultOptions({ dir: 'in+out', releaseBehavior: 'keep' });
    MotorizedFader.setDefaultOptions({ dir: 'in+out', releaseBehavior: 'keep' });

    //////////////
    // Encoders //
    //////////////

    /**
     * A binary encoder that emits `+1`/`-1` events.
     */
    class Encoder extends Control {
    }

    /**
     * An encoder that emits `+N`/`-N` events (where potentially `N>1`).
     */
    class SizedEncoder extends Control {
    }

    /**
     * A jog wheel that functions as a {@link SizedEncoder} but has physical momentum.
     */
    class JogWheel extends SizedEncoder {
    }

    /**
     * A motorized jog wheel that functions as a {@link SizedEncoder}
     * but has physical momentum as well as a motor driving it.
     */
    class MotorizedJogWheel extends JogWheel {
    }

    //
    // Encoders usually can't show feedback to the user.
    //

    Encoder.setDefaultOptions({ dir: 'in', releaseBehavior: 'ignore' });
    SizedEncoder.setDefaultOptions({ dir: 'in', releaseBehavior: 'ignore' });
    JogWheel.setDefaultOptions({ dir: 'in', releaseBehavior: 'ignore' });
    MotorizedJogWheel.setDefaultOptions({ dir: 'in+out', releaseBehavior: 'ignore' });

    /////////////////////////////////////////////////////////////////
    // Control Groups
    /////////////////////////////////////////////////////////////////

    /**
     * @template {Control | ControlGroup} [T=Control | ControlGroup<any>]
     */
    class ControlGroup {
        /** @param {any} instance */
        static [Symbol.hasInstance](instance) {
            // ControlArray and ControlGrid inherit from Array but
            // should also be considered subtypes of ControlGroup.
            const isInstanceOf = Function.prototype[Symbol.hasInstance];
            return isInstanceOf.call(ControlGroup, instance)
                || isInstanceOf.call(ControlArray, instance)
                || isInstanceOf.call(ControlGrid, instance);
        }

        /**
         * Visits each {@link Control} contained within this {@link ControlGroup}.
         *
         * @param {(obj: T extends ControlGroup ? never : T) => void} operation The callback function to apply to each Control.
         * @param {boolean} [recursive=false] Whether to recurse into child ControlGroups.
         */
        forEachControl(operation, recursive) {
            if (typeof operation !== "function") {
                console.warn("ERROR: ControlGroup.forEachControl requires a function argument");
                return;
            }
            if (recursive === undefined) { recursive = true; }

            const that = this;
            var applyOperationTo = function (obj) {
                if (obj instanceof Control) {
                    operation.call(that, obj);
                } else if (recursive && obj instanceof ControlGroup) {
                    obj.forEachControl(operation);
                } else if (Array.isArray(obj)) {
                    obj.forEach(function (element) {
                        applyOperationTo(element);
                    });
                }
            };

            for (const memberName in this) {
                if (ControlGroup.prototype.hasOwnProperty.call(this, memberName)) {
                    applyOperationTo(this[memberName]);
                }
            }
        }

        /**
         * Visits each {@link ControlGroup} contained within this {@link ControlGroup}.
         *
         * @param {(obj: T extends ControlGroup ? T : never) => void} operation The callback function to apply to each ControlGroup.
         * @param {boolean} [recursive=false] Whether to recurse into child ControlGroups.
         * @returns
         */
        forEachControlGroup(operation, recursive) {
            if (typeof operation !== "function") {
                console.warn("ERROR: ControlGroup.forEachControlGroup requires a function argument");
                return;
            }
            if (recursive === undefined) { recursive = true; }

            const that = this;
            var applyOperationTo = function (obj) {
                if (obj instanceof ControlGroup) {
                    operation.call(that, obj);

                    if (recursive) {
                        obj.forEachControlGroup(operation);
                    }
                } else if (Array.isArray(obj)) {
                    obj.forEach(function (element) {
                        applyOperationTo(element);
                    });
                }
            };

            for (const memberName in this) {
                if (ControlGroup.prototype.hasOwnProperty.call(this, memberName)) {
                    applyOperationTo(this[memberName]);
                }
            }
        }

        /**
         * Compatibility alias for {@link ControlGroup.forEachControl}.
         *
         * @param {(obj: T extends ControlGroup ? never : T) => void} operation The callback function to apply to each Control.
         * @param {boolean} [recursive=false] Whether to recurse into child ControlGroups.
         */
        forEachComponent(operation, recursive) {
            return this.forEachControl(operation, recursive);
        }

        /**
         * Compatibility alias for {@link ControlGroup.forEachControlGroup}.
         *
         * @param {(obj: T extends ControlGroup ? T : never) => void} operation The callback function to apply to each ControlGroup.
         * @param {boolean} [recursive=false] Whether to recurse into child ControlGroups.
         * @returns
         */
        forEachComponentContainer(operation, recursive) {
            return this.forEachControlGroup(operation, recursive);
        }
    }

    /**
     * A one-dimensional list of controls.
     *
     * @template {Control | ControlGroup} [T=Control | ControlGroup]
     * @augments Array<T>
     * @satisfies {ControlGroup<T>}
     */
    class ControlArray extends Array {
        /**
         * @param {number | undefined} [arrayLength]
         * @param {(index: number) => T | undefined} [factory]
         */
        constructor(arrayLength, factory) {
            super(arrayLength ?? 0);

            if (factory !== undefined && factory !== null) {
                for (let i = 0; i < this.length; i++) {
                    this[i] = factory(i);
                }
            }
        }

        /**
         * @param {number} index
         * @returns {T}
         */
        get(index) {
            return this[index];
        }

        /** Returns {@link get} bound to this instance. */
        get boundGet() {
            return this.get.bind(this);
        }
    }

    ControlArray.prototype.forEachControl = ControlGroup.prototype.forEachControl;
    ControlArray.prototype.forEachControlGroup = ControlGroup.prototype.forEachControlGroup;
    ControlArray.prototype.forEachComponent = ControlGroup.prototype.forEachComponent;
    ControlArray.prototype.forEachComponentContainer = ControlGroup.prototype.forEachComponentContainer;

    /**
     * A two-dimensional list of controls. By convention, the index `(0, 0)`
     * should correspond to the control in the top-left corner of the grid.
     *
     * Useful for representing e.g. the main grid of a RGB pad controller.
     *
     * @template {Control | ControlGroup} [T=Control | ControlGroup]
     * @augments Array<ControlArray<T>>
     * @satisfies {ControlGroup<T>}
     */
    class ControlGrid extends Array {
        /**
         * @param {number} rowCount The number of rows in the grid.
         * @param {number} columnCount The number of columns in the grid.
         * @param {(row: number, column: number) => T | undefined} [factory=undefined] Factory function for the grid cells.
         */
        constructor(rowCount, columnCount, factory) {
            super(rowCount);

            /**
             * The number of rows in the grid.
             *
             * @type {number}
             * @readonly
             */
            this.rowCount;

            /**
             * The number of columns in the grid.
             *
             * @type {number}
             * @readonly
             */
            this.columnCount;

            Object.defineProperty(this, "rowCount", {
                value: rowCount,
                writable: false,
                // Prevent rowCount from showing up in "for ... in ..." loops.
                enumerable: false,
            });

            Object.defineProperty(this, "columnCount", {
                value: columnCount,
                writable: false,
                // Prevent columnCount from showing up in "for ... in ..." loops.
                enumerable: false,
            });

            for (let row = 0; row < rowCount; row++) {
                this[row] = new /** @type {typeof ControlArray<T>} */(ControlArray)(columnCount);
            }

            if (factory !== undefined && factory !== null) {
                for (let row = 0; row < rowCount; row++) {
                    for (let column = 0; column < columnCount; column++) {
                        this[row][column] = factory(row, column);
                    }
                }
            }
        }

        /**
         * @param {number} row
         * @param {number} column
         * @returns {T}
         */
        get(row, column) {
            return this[row][column];
        }

        /** Returns {@link get} bound to this instance. */
        get boundGet() {
            return this.get.bind(this);
        }
    }

    ControlGrid.prototype.forEachControl = ControlGroup.prototype.forEachControl;
    ControlGrid.prototype.forEachControlGroup = ControlGroup.prototype.forEachControlGroup;
    ControlGrid.prototype.forEachComponent = ControlGroup.prototype.forEachComponent;
    ControlGrid.prototype.forEachComponentContainer = ControlGroup.prototype.forEachComponentContainer;

    return {
        /**
         * Set one or more flags to enable additional debug logging.
         */
        debug: debugOptions,

        ControlType: ControlType,
        ValueType: ValueType,
        ReleaseBehavior: ReleaseBehavior,
        ProtocolMode: ProtocolMode,

        /** @readonly */
        NOTE_OFF: MidiOperation.NOTE_OFF,

        /** @readonly */
        NOTE_ON: MidiOperation.NOTE_ON,

        /** @readonly */
        NOTE_ON_OR_OFF: MidiVirtualOperation.NOTE_ON_OR_OFF,

        /** @readonly */
        CC: MidiOperation.CC,

        /** @readonly */
        CONTROL_CHANGE: MidiOperation.CONTROL_CHANGE,

        /** @readonly */
        PROGRAM_CHANGE: MidiOperation.PROGRAM_CHANGE,

        /** @readonly */
        CHANNEL_AFTERTOUCH: MidiOperation.CHANNEL_AFTERTOUCH,

        /** @readonly */
        POLYPHONIC_AFTERTOUCH: MidiOperation.POLYPHONIC_AFTERTOUCH,

        /** @readonly */
        PITCH_WHEEL: MidiOperation.PITCH_WHEEL,

        /** @readonly */
        SYSEX: MidiOperation.SYSEX,

        Control: Control,
        ControlGroup: ControlGroup,
        ControlArray: ControlArray,
        ControlGrid: ControlGrid,

        Button: Button,
        Pad: Pad,
        Toggle: Toggle,
        Switch: Switch,
        Analog: Analog,
        Knob: Knob,
        Fader: Fader,
        BendWheel: BendWheel,
        MotorizedKnob: MotorizedKnob,
        MotorizedFader: MotorizedFader,
        Encoder: Encoder,
        SizedEncoder: SizedEncoder,
        JogWheel: JogWheel,
        MotorizedJogWheel: MotorizedJogWheel,
    };
})();

/**
 * @template T
 * @typedef {T extends Function ? T : { [K in keyof T]: T[K] }} __Resolve
 */
/** @typedef {{ r: number; g: number; b: number }} RGBColor */
/** @typedef {number} HexColor */
/**
 * Interface for GUI controls that we can bind to.
 *
 * @typedef {{
 *      onChange(callback: (value: number) => void): ScriptConnection;
 *      parameterForValue(value: number): number;
 *      getParameter(): number;
 * }} bindable.OutputGuiControl
 *
 * @typedef {{
 *      interactionType?: controls.InteractionType;
 *      getParameter(): number;
 *      setParameter(newValue: number): void;
 * }} bindable.InputGuiControl
 *
 * @typedef {bindable.OutputGuiControl & bindable.InputGuiControl} bindable.GuiControl
 *
 * @typedef {HexColor | RGBColor | bindable.OutputGuiControl} bindable.ColorSpec
 *
 * @typedef {{
 *      color?: bindable.ColorSpec | undefined | {
 *          on?: bindable.ColorSpec | undefined;
 *          off?: bindable.ColorSpec | undefined;
 *      };
 *      control: bindable.GuiControl | "ignore" | undefined;
 *  } | {
 *      color?: bindable.ColorSpec | undefined | {
 *          on?: bindable.ColorSpec | undefined;
 *          off?: bindable.ColorSpec | undefined;
 *      };
 *      input: bindable.InputGuiControl | "ignore" | undefined;
 *      output: bindable.OutputGuiControl | "ignore" | undefined;
 *  }
 * } bindable.TargetSpec
 *
 * @typedef {__Resolve<
 *      (bindable.GuiControl & Partial<bindable.TargetSpec>)
 *      | bindable.TargetSpec
 * >} bindable.Target
 */
/**
 * @typedef {keyof typeof bindable.ControlType} bindable.ControlType
 * @typedef {keyof typeof bindable.ValueType} bindable.ValueType
 * @typedef {keyof typeof bindable.ReleaseBehavior} bindable.ReleaseBehavior
 * @typedef {keyof typeof bindable.ProtocolMode} bindable.ProtocolMode
 * @typedef {InstanceType<typeof bindable.Control>} bindable.Control
 * @typedef {InstanceType<typeof bindable.ControlGroup>} bindable.ControlGroup
 * @typedef {InstanceType<typeof bindable.ControlArray>} bindable.ControlArray
 * @typedef {InstanceType<typeof bindable.ControlGrid>} bindable.ControlGrid
 * @typedef {InstanceType<typeof bindable.Button>} bindable.Button
 * @typedef {InstanceType<typeof bindable.Pad>} bindable.Pad
 * @typedef {InstanceType<typeof bindable.Toggle>} bindable.Toggle
 * @typedef {InstanceType<typeof bindable.Switch>} bindable.Switch
 * @typedef {InstanceType<typeof bindable.Analog>} bindable.Analog
 * @typedef {InstanceType<typeof bindable.Knob>} bindable.Knob
 * @typedef {InstanceType<typeof bindable.Fader>} bindable.Fader
 * @typedef {InstanceType<typeof bindable.BendWheel>} bindable.BendWheel
 * @typedef {InstanceType<typeof bindable.MotorizedKnob>} bindable.MotorizedKnob
 * @typedef {InstanceType<typeof bindable.MotorizedFader>} bindable.MotorizedFader
 * @typedef {InstanceType<typeof bindable.Encoder>} bindable.Encoder
 * @typedef {InstanceType<typeof bindable.SizedEncoder>} bindable.SizedEncoder
 * @typedef {InstanceType<typeof bindable.JogWheel>} bindable.JogWheel
 * @typedef {InstanceType<typeof bindable.JogWheel>} bindable.MotorizedJogWheel
 */
