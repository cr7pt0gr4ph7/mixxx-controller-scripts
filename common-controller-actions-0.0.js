/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/engine-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />

var controls = (function () {
    "use strict";

    /////////////////////////////////////////////////////////////////
    // Symbols
    /////////////////////////////////////////////////////////////////

    // We use Symbols to avoid controls in a control group from
    // shadowing internal properties associated with bookkeeping.

    const SYM_GROUP = Symbol.for("controls.sym.group");
    const SYM_NAME = Symbol.for("controls.sym.name");
    const SYM_ACTIONS = Symbol.for("controls.sym.actions");
    const SYM_CONTROLS = Symbol.for("controls.sym.controls");
    const SYM_PARENT = Symbol.for("controls.sym.parent");
    const SYM_RESOLVE = Symbol.for("controls.sym.resolve");

    const sym = /** @type {const} */({
        group: SYM_GROUP,
        name: SYM_NAME,
        actions: SYM_ACTIONS,
        controls: SYM_CONTROLS,
        parent: SYM_PARENT,
        resolve: SYM_RESOLVE,
    });

    /////////////////////////////////////////////////////////////////
    // Metadata types
    /////////////////////////////////////////////////////////////////

    /**
     * Represents how a given control is usually interacted with.
     *
     * @typedef {keyof typeof InteractionType} InteractionType
     */
    const InteractionType = /** @type {const} */({
        /////////////
        // Actions //
        /////////////

        /** Setting to `1` does something. */
        press: 'press',

        /** Setting to a non-zero values does something. */
        parametrizedPress: 'parametrizedPress',

        /**
         * Hold style (i.e. hold to enable temporarily, release to disable).
         *
         * The underlying engine control has the same behavior as for `toggle` (and thus also `powerWindow`),
         * but might benefit from a different representation in the UI.
         */
        hold: 'hold',

        /** Encoder knob `+/-1` */
        encoder: 'encoder',

        //////////////
        // Controls //
        //////////////

        /** On/Off toggle. */
        toggle: 'toggle',

        /**
         * Power window style (i.e. press shortly to toggle on, hold to enable temporarily).
         *
         * The underlying engine control has the same behavior as for `toggle` (and thus also `hold`),
         * but might benefit from a different representation in the UI.
         */
        toggleOrHold: 'toggleOrHold',

        /** Select from a set of discrete values with no semantic ordering between them. */
        discrete: 'discrete',

        /**
         * Cycle between the members of a set of discrete values.
         *
         * The underlying engine control has the same behavior as for `discrete`,
         * but might benefit from a different representation in the UI.
         * Can logically be viewed as an extension of `toggle`.
         */
        cycle: 'cycle',

        /** Select from a contiuous range of numeric values. */
        continuous: 'continuous',

        ////////////////
        // Indicators //
        ////////////////

        /** Read-only indicator. */
        indicator: 'indicator',
    });

    /**
     * Represents the base set of permissible values for a control.
     *
     * @typedef {keyof typeof UnderlyingType} UnderlyingType
     */
    const UnderlyingType = /** @type {const} */({
        /** The control is either `1` (on) or `0` (off). */
        boolean: 'boolean',
        float: 'float',
        integer: 'integer',
        enum: 'enum',
    });

    /**
     * Measurement unit of a control value.
     *
     * @typedef {keyof typeof Unit} Unit
     */
    const Unit = /** @type {const} */({
        percent: 'percent',
        seconds: 'seconds',
        milliseconds: 'milliseconds',
        decibel: 'decibel',
        beats: 'beats',
        frames: 'frames',
        count: 'count',
        index: 'index',
    });

    /**
     * Shorthand measurement unit of a control value.
     *
     * @typedef {(typeof ShortUnit)[keyof typeof ShortUnit]} ShortUnit
     * @satisfies {Record<Unit, string>}
     */
    const ShortUnit = /** @type {const} */({
        ...Unit,
        percent: '%',
        seconds: 's',
        milliseconds: 'ms',
        decibel: 'dB',
    });

    /////////////////////////////////////////////////////////////////
    // Data Types
    /////////////////////////////////////////////////////////////////

    /** @satisfies {UnderlyingType} */
    const AnyFloat = "float";

    /** @satisfies {UnderlyingType} */
    const AnyInteger = "integer";

    const Deck = {
        Group: '[Channel<CHANNEL>]', // [Channel1], [Channel2], ...
        Count: AnyInteger,
        Number: class DeckNumber {
        },
    };

    const PreviewDeck = {
        Group: '[PreviewDeck<CHANNEL>]', // [PreviewDeck1], [PreviewDeck2], ...
        Count: AnyInteger,
        Number: class PreviewDeckNumber {
        },
    };

    const Sampler = {
        Group: "[Sampler<CHANNEL>]", // [Sampler1], [Sampler2], ...
        Count: AnyInteger,
        Number: class SamplerNumber {
        },
    };

    const Auxiliary = {
        Group: "[Auxiliary<CHANNEL>]", // [Auxiliary1], [Auxiliary2], ...
        Count: AnyInteger,
        Number: class AuxiliaryNumber {
        },
    };

    const Microphone = {
        Group: "[Microphone<CHANNEL>]", // [Microphone](!), [Microphone2], ...
        Count: AnyInteger,
        Number: class MicrophoneNumber {
        },
    };

    const Hotcue = {
        Number: class HotcueNumber {
        },
    };

    const Column = {
        Number: class ColumnNumber {
        },
    };

    const BeatSize = {
        PowerOfTwo: class PowerOfTwo { },
        Any: AnyFloat,
    }

    /** @satisfies {Record<string, {type: UnderlyingType, unit?: Unit}>} */
    const Time = {
        Beats: { type: "float", unit: "beats" },
        Seconds: { type: "float", unit: "seconds" },
        Milliseconds: { type: "float", unit: "milliseconds" },
        Frames: { type: "float", unit: "milliseconds" },
        Samplerate: { type: "integer" },
    };

    const EffectUnit = {
        Group: "Abstract",
    };

    const Effect = {
        Group: "Abstract",
        Number: AnyInteger,
        ButtonParameter: {
            Number: AnyInteger,
        },
        Parameter: {
            Number: AnyInteger,
        },
    };

    /////////////////////////////////////////////////////////////////
    // Meta variables
    /////////////////////////////////////////////////////////////////

    class MetaVariable {
        /**
         * @param {string} [name]
         */
        constructor(name) {
            /** @readonly */
            this.symbol = Symbol(name);
        }
    }

    /**
     * @implements {ProxyHandler<Control>}
     */
    class MetaObjectHandler {
        /**
         *
         * @param {MetaVariable[]} [variables]
         */
        constructor(variables) {
            this.variables = variables ?? [];
        }

        /**
         * @param {Control} target
         * @param {string | symbol} propertyKey
         * @param {MetaObject_} receiver
         * @returns {any}
         */
        get(target, propertyKey, receiver) {
            if (propertyKey === sym.resolve) {
                // TODO: Templating logic
                return undefined;
            }

            const value = Reflect.get(target, propertyKey, receiver);
            if (value instanceof TemplatedControlGroup) {
                // TODO: Templating logic
                return value;
            }
            return value;
        }
    }

    class MetaObject_ extends Proxy {
        /**
         * @param {any} target
         * @param {MetaVariable[]} [variables]
         */
        constructor(target, variables) {
            super(target, new MetaObjectHandler(variables));
        }
    }

    /**
     * @template T
     * @typedef {{[Key in keyof T]: MetaObject<T[Key]>} & {[sym.resolve]: ((vars: Map<MetaVariable, number>) => T)}} MetaObject
     */

    /**
     * @type {new <T>(target: T, variables?: MetaVariable[]) => MetaObject<T>}
     */
    const MetaObject = /** @type {any} */(MetaObject_);

    /////////////////////////////////////////////////////////////////
    // Base Control Classes
    /////////////////////////////////////////////////////////////////

    /**
     * Represents a control that can be manipulated.
     *
     * @template {number} [T=any]
     * @template [R=any]
     */
    class Control {
        /**
         * Constructs a new reference to the specified control.
         *
         * @param {string} group Group of the control e.g. '[Channel1]'
         * @param {string} name Name of the control e.g. 'play_indicator'
         */
        constructor(group, name) {
            Object.defineProperty(this, "group", { value: group });
            Object.defineProperty(this, "name", { value: name });

            /**
             * Group of the control e.g. '[Channel1]'.
             *
             * @type {string}
             * @readonly
             * @hidden
             */
            this.group;

            /**
             * Name of the control e.g. 'play_indicator'
             *
             * @type {string}
             * @readonly
             */
            this.name;

            /**
             * A suitable interaction type for this control.
             *
             * @type {InteractionType}
             * @readonly
             */
            this.interactionType;

            /**
             * The underlying type of this control's values.
             *
             * @type {UnderlyingType}
             * @readonly
             */
            this.valueType;

            /**
             * The measurement unit of this control's values.
             *
             * @type {Unit | undefined}
             * @readonly
             */
            this.valueUnit;

            /**
             * The set of possible values if {@link Control.valueType} is `enum` or `boolean`.
             *
             * @type {Record<string, T> | undefined}
             * @readonly
             */
            this.possibleValues;
        }

        /**
         * Register a callback to be invoked when the control's value changes.
         *
         * This connection has a First-in-First-out (FIFO) buffer - i.e. all value
         * change events are processed in serial order, and no events are lost.
         *
         * @param {(value: T) => void} callback Function to be called when the control's value changes
         */
        onChange(callback) {
            return engine.makeConnection(this.group, this.name, callback);
        }

        /**
         * Register a callback to be invoked when the control's value changes.
         *
         * This connection is unbuffered - i.e. when value change events occur faster than the
         * mapping can process them, only the last value set for the control is processed.
         *
         * Use this for fast-changing controls where only the latest value matters (e.g. track play position).
         *
         * @param {(value: T) => void} callback Function to be called when the control's value changes
         */
        onChangeUnbuffered(callback) {
            return engine.makeUnbufferedConnection(this.group, this.name, callback);
        }

        //////////////////////////
        // Typed Value Accessor //
        //////////////////////////

        get typedValue() {
            return {
                /** @type {OmitThisParameter<Control["get"]>} */
                get: this.get.bind(this),
                /** @type {OmitThisParameter<Control["set"]>} */
                set: this.set.bind(this),
            };
        }

        /**
         * Get the control's value.
         *
         * @returns {R} Value of the control (within it's range according Mixxx Controls manual page:
         *              https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         */
        get() {
            return this.toRepr(/** @type {T} */(engine.getValue(this.group, this.name)));
        }

        /**
         * Set the control's value.
         *
         * @param {T | R} newValue Value to be set (within it's range according Mixxx Controls manual page:
         *                         https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         */
        set(newValue) {
            engine.setValue(this.group, this.name, /** @type {any} */(this.fromRepr(newValue)));
        }

        /**
         * @param {T} value
         * @returns {R}
         * @protected
         */
        toRepr(value) {
            return /** @type {any} */(value)
        }

        /**
         * @param {T | R} value
         * @returns {T}
         * @protected
         */
        fromRepr(value) {
            return /** @type {any} */(value)
        }

        //////////////////////////
        // Float Value Accessor //
        //////////////////////////

        get value() {
            return {
                /** @type {OmitThisParameter<Control["getValue"]>} */
                get: this.getValue.bind(this),
                /** @type {OmitThisParameter<Control["setValue"]>} */
                set: this.setValue.bind(this),
            };
        }

        /**
         * Get the control's value.
         *
         * @returns {T} Value of the control (within it's range according Mixxx Controls manual page:
         *              https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         */
        getValue() {
            return /** @type {T} */(engine.getValue(this.group, this.name));
        }

        /**
         * Set the control's value.
         *
         * @param {T} newValue Value to be set (within it's range according Mixxx Controls manual page:
         *                     https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         */
        setValue(newValue) {
            engine.setValue(this.group, this.name, newValue);
        }

        ///////////////////////////////
        // Normalized Value Accessor //
        ///////////////////////////////

        get parameter() {
            return {
                /** @type {OmitThisParameter<Control["getParameter"]>} */
                get: this.getParameter.bind(this),
                /** @type {OmitThisParameter<Control["setParameter"]>} */
                set: this.setParameter.bind(this),
            };
        }

        /**
         * Get the control's value normalized to a range of `0`..`1`.
         *
         * @returns {number} Value of the control normalized to the range of `0`..`1`
         */
        getParameter() {
            return engine.getParameter(this.group, this.name);
        }

        /**
         * Set the control's value with a normalized range of `0`..`1`.
         *
         * @param {number} newValue Value to be set, normalized to a range of `0`..`1`
         */
        setParameter(newValue) {
            engine.setParameter(this.group, this.name, newValue);
        }
    }

    Object.defineProperty(Control.prototype, "interactionType", {
        /** @type {InteractionType | undefined} */
        value: undefined,
        writable: true,
    });

    Object.defineProperty(Control.prototype, "valueType", {
        /** @type {UnderlyingType | undefined} */
        value: undefined,
        writable: true,
    });


    Object.defineProperty(Control.prototype, "valueUnit", {
        /** @type {Unit | undefined} */
        value: undefined,
        writable: true,
    });

    Object.defineProperty(Control.prototype, "possibleValues", {
        /** @type {Record<string, number> | undefined} */
        value: undefined,
        writable: true,
    });

    Object.defineProperty(Control.prototype, "minValue", {
        /** @type {number | undefined} */
        value: undefined,
        writable: true,
    });

    /** @type {number | undefined} */
    Object.defineProperty(Control.prototype, "maxValue", {
        /** @type {number | undefined} */
        value: undefined,
        writable: true,
    });

    /////////////////////////////////////////////////////////////////
    // Indicators
    /////////////////////////////////////////////////////////////////

    /**
     * Indicators are read-only controls that provide status information.
     *
     * @template {number} [T=number]
     * @template [R=T]
     * @augments Control<T, R>
     */
    class Indicator extends Control {
    }

    Object.defineProperty(Indicator.prototype, "interactionType", {
        /** @type {typeof InteractionType.indicator} */
        value: InteractionType.indicator,
    });

    /**
     * An indicator with a discrete set of possible values.
     *
     * @template {Record<string, number>} const ValueMap
     * @template {number} [T=ValueMap[keyof ValueMap]]
     * @template [R=keyof ValueMap & string]
     * @augments Indicator<T, R>
     */
    class BaseDiscreteIndicator extends Indicator {
        /**
         * @param {string} group
         * @param {string} name
         * @param {ValueMap} values
         */
        constructor(group, name, values) {
            super(group, name);
            this.possibleValues = /** @type {any} */(values);
        }
    }

    Object.defineProperty(BaseDiscreteIndicator.prototype, "valueType", {
        /** @type {typeof UnderlyingType.enum | typeof UnderlyingType.boolean} */
        value: UnderlyingType.enum,
    });

    /**
     * An indicator with a discrete set of possible values.
     *
     * @template {Record<string, number>} const ValueMap
     *
     * @augments BaseDiscreteIndicator<ValueMap>
     */
    class DiscreteIndicator extends BaseDiscreteIndicator {
    }

    Object.defineProperty(DiscreteIndicator.prototype, "valueType", {
        /** @type {typeof UnderlyingType.enum} */
        value: UnderlyingType.enum,
    });

    /**
     * An indicator with two possible values (0=off or 1=on).
     *
     * @augments BaseDiscreteIndicator<{off: 0, on: 1}, 0 | 1, boolean>
     */
    class ToggleIndicator extends BaseDiscreteIndicator {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            super(group, name, {
                off: 0,
                on: 1,
            });
        }

        /**
         * @param {number} value
         * @returns {boolean}
         * @protected
         */
        toRepr(value) {
            return value > 0;
        }

        /**
         * @param {boolean | 0 | 1} value
         * @returns {0 | 1}
         * @protected
         */
        fromRepr(value) {
            if (typeof value === "number") {
                return value;
            } else if (typeof value === "boolean") {
                return value ? 1 : 0
            } else {
                return value;
            }
        }
    }

    Object.defineProperty(ToggleIndicator.prototype, "valueType", { value: UnderlyingType.boolean });

    class NumericIndicator extends Indicator {
        /**
         * @param {string} group
         * @param {string} name
         * @param {number | undefined} [min=undefined]
         * @param {number | undefined} [max=undefined]
         */
        constructor(group, name, min, max) {
            super(group, name);
            Object.defineProperty(this, "minValue", min);
            Object.defineProperty(this, "maxValue", min);

            /** @type {typeof UnderlyingType.integer | typeof UnderlyingType.float} */
            this.valueType;
        }
    }

    class IntegerIndicator extends NumericIndicator {
        /**
         * @param {string} group
         * @param {string} name
         * @param {any} [parameterType=undefined]
         * @param {number | undefined} [min=undefined]
         * @param {number | undefined} [max=undefined]
         */
        constructor(group, name, parameterType, min, max) {
            super(group, name, min, max);
            this.parameterType = parameterType;
        }
    }

    Object.defineProperty(IntegerIndicator.prototype, "valueType", { value: UnderlyingType.integer });
    Object.defineProperty(IntegerIndicator.prototype, "minValue", { value: 0, writable: true });

    class CountIndicator extends IntegerIndicator {
    }

    class FloatIndicator extends NumericIndicator {
        /**
         * @param {string} group
         * @param {string} name
         * @param {any} [parameterType=undefined]
         * @param {number | undefined} [min=undefined]
         * @param {number | undefined} [max=undefined]
         */
        constructor(group, name, parameterType, min, max) {
            super(group, name, min, max);
            this.parameterType = parameterType;
        }
    }

    Object.defineProperty(FloatIndicator.prototype, "valueType", { value: UnderlyingType.float });
    Object.defineProperty(FloatIndicator.prototype, "minValue", { value: 0, writable: true });

    class PercentageIndicator extends FloatIndicator {
        /**
         * @param {string} group
         * @param {string} name
         * @param {number | undefined} [min=0.0]
         * @param {number | undefined} [max=1.0]
         */
        constructor(group, name, min, max) {
            super(group, name, min ?? 0.0, max ?? 1.0);
        }
    }

    Object.defineProperty(PercentageIndicator.prototype, "valueType", { value: UnderlyingType.float, });
    Object.defineProperty(PercentageIndicator.prototype, "valueUnit", { value: Unit.percent, });
    Object.defineProperty(PercentageIndicator.prototype, "minValue", { value: 0 });
    Object.defineProperty(PercentageIndicator.prototype, "maxValue", { value: 0 });

    class TimeIndicator extends FloatIndicator {
        /**
         * @param {string} group
         * @param {string} name
         * @param {any} parameterType
         */
        constructor(group, name, parameterType) {
            super(group, name, undefined, undefined);
            this.valueUnit = parameterType;
        }
    }

    /////////////////////////////////////////////////////////////////
    // Actions
    /////////////////////////////////////////////////////////////////

    /**
     * Actions are controls that can be manipulated.
     */
    class Action extends Control {
    }

    /** @type {typeof InteractionType.press | typeof InteractionType.parametrizedPress | typeof InteractionType.hold | typeof InteractionType.encoder | undefined} */
    Action.prototype.interactionType = undefined;

    class ToggleAction extends Action {
        actionOn() {
            return { now: () => { this.value.set(1); } };
        }

        actionOff() {
            return { now: () => { this.value.set(0); } };
        }

        actionToggle() {
            return { now: () => { this.value.set(this.value.get() > 0 ? 0 : 1); } };
        }

        now() {
            this.value.set(1);
            this.value.set(0);
        }
    }

    ToggleAction.prototype.interactionType = InteractionType.press;
    ToggleAction.prototype.valueType = UnderlyingType.boolean;
    ToggleAction.prototype.possibleValues = /** @type {const} */({
        off: 0,
        on: 1,
    });

    class HoldAction extends Action {
    }

    HoldAction.prototype.interactionType = InteractionType.hold;
    HoldAction.prototype.valueType = UnderlyingType.boolean;
    HoldAction.prototype.possibleValues = /** @type {const} */({
        off: 0,
        on: 1,
    });

    class ParameterizedAction extends Action {
        /**
         * @param {string} group
         * @param {string} name
         * @param {any} [parameterType=undefined]
         */
        constructor(group, name, parameterType) {
            super(group, name);
            this.parameterType = parameterType;
        }
    }

    /** @type {typeof InteractionType.parametrizedPress | typeof InteractionType.encoder } */
    ParameterizedAction.prototype.interactionType = InteractionType.parametrizedPress;

    class IntegerAction extends ParameterizedAction {
    }

    Object.defineProperty(IntegerAction.prototype, "valueType", { value: UnderlyingType.integer });
    Object.defineProperty(IntegerAction.prototype, "min", { value: 0 });
    Object.defineProperty(IntegerAction.prototype, "max", { value: +Infinity });

    class SignedIntegerAction extends ParameterizedAction {
    }

    Object.defineProperty(SignedIntegerAction.prototype, "valueType", UnderlyingType.integer)
    Object.defineProperty(SignedIntegerAction.prototype, "min", { value: -Infinity });
    Object.defineProperty(SignedIntegerAction.prototype, "max", { value: +Infinity });

    class EncoderAction extends SignedIntegerAction {
    }

    EncoderAction.prototype.interactionType = InteractionType.encoder;

    class FloatAction extends ParameterizedAction {
    }

    Object.defineProperty(FloatAction.prototype, "valueType", { value: UnderlyingType.float });
    Object.defineProperty(FloatAction.prototype, "min", { value: 0 });
    Object.defineProperty(FloatAction.prototype, "max", { value: +Infinity });

    class SignedFloatAction extends ParameterizedAction {
    }

    Object.defineProperty(SignedFloatAction.prototype, "valueType", UnderlyingType.float)
    Object.defineProperty(SignedFloatAction.prototype, "min", { value: -Infinity });
    Object.defineProperty(SignedFloatAction.prototype, "max", { value: +Infinity });

    class BeatSizeAction extends FloatAction {
    }

    Object.defineProperty(BeatSizeAction.prototype, "valueUnit", Unit.beats)

    class SignedBeatSizeAction extends SignedFloatAction {
    }

    Object.defineProperty(SignedBeatSizeAction.prototype, "valueUnit", Unit.beats)

    /////////////////////////////////////////////////////////////////
    // Read/Write Controls
    /////////////////////////////////////////////////////////////////

    /** @augments Control<0 | 1, boolean> */
    class ToggleControl extends Control {
        actionOn() {
            return { now: () => { this.value.set(1); } };
        }

        actionOff() {
            return { now: () => { this.value.set(0); } };
        }

        actionToggle() {
            return { now: () => { this.value.set(this.value.get() > 0 ? 0 : 1); } };
        }

        /**
         * @param {number} value
         * @returns {boolean}
         * @protected
         */
        toRepr(value) {
            return value > 0;
        }

        /**
         * @param {boolean | 0 | 1} value
         * @returns {0 | 1}
         * @protected
         */
        fromRepr(value) {
            if (typeof value === "number") {
                return value;
            } else if (typeof value === "boolean") {
                return value ? 1 : 0
            } else {
                return value;
            }
        }
    }

    /** @type {InteractionType | undefined} */
    ToggleControl.prototype.interactionType = InteractionType.toggle;

    class PowerWindowToggleControl extends ToggleControl {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            super(group, name);
        }
    }

    /**
     * A control with a discrete set of possible values.
     *
     * @template {Record<string, number>} const ValueMap
     * @augments Control<ValueMap[string] & number, number | string>
     */
    class DiscreteControl extends Control {
        /**
         * @param {string} group
         * @param {string} name
         * @param {ValueMap & Record<string, ValueMap[string]>} values
         */
        constructor(group, name, values) {
            super(group, name);

            if (typeof values !== "undefined") {
                this.possibleValues = values;
            }
        }

        /**
         * @param {number} value
         * @returns {number | string}
         * @protected
         */
        toRepr(value) {
            if (this.possibleValues !== undefined) {
                for (const key in this.possibleValues) {
                    if (value === this.possibleValues[key]) {
                        return key;
                    }
                }
            }
            return `${value}`
        }

        /**
         * @param {number | string} value
         * @returns {number & ValueMap[string]}
         * @protected
         */
        fromRepr(value) {
            if (typeof value === "number") {
                return /** @type {ValueMap[string]} */(value);
            } else if (typeof value === "string" && this.possibleValues !== undefined && value in this.possibleValues) {
                return /** @type {number & ValueMap[string]} */(this.possibleValues[value]);
            } else {
                return /** @type {any} */(value);
            }
        }
    }

    /**
     * An indicator with a discrete set of possible values that can be cycled through.
     *
     * @template {Record<string, number>} const ValueMap
     * @augments DiscreteControl<ValueMap>
     */
    class CyclicControl extends DiscreteControl {
        /**
         * @param {string} group
         * @param {string} name
         * @param {ValueMap & Record<string, ValueMap[string]>} values
         */
        constructor(group, name, values) {
            super(group, name, values);
        }
    }

    class NumericControl extends Control {
        /**
         * @param {string} group
         * @param {string} name
         * @param {any} [parameterType=undefined]
         * @param {number | undefined} [min=undefined]
         * @param {number | undefined} [max=undefined]
         */
        constructor(group, name, parameterType, min, max) {
            super(group, name);
            this.parameterType = parameterType;
            this.min = min;
            this.max = max;
        }
    }

    class IntegerControl extends NumericControl {
    }

    class SelectorControl extends IntegerControl {
    }

    class FloatControl extends NumericControl {
    }

    class TimeControl extends FloatControl {
    }

    class FloatControlGroup extends FloatControl {
        get down() {
            return new ToggleAction(this.group, this.name + '_down');
        }

        get downSmall() {
            return new ToggleAction(this.group, this.name + '_down_small');
        }

        get up() {
            return new ToggleAction(this.group, this.name + '_up');
        }

        get upSmall() {
            return new ToggleAction(this.group, this.name + '_up_small');
        }

        get toggle() {
            return new ToggleAction(this.group, this.name + '_toggle');
        }

        get toggleMinus() {
            return new ToggleAction(this.group, this.name + '_minus_toggle');
        }

        get setToDefault() {
            return new ToggleAction(this.group, this.name + '_set_default');
        }

        get setToMinusOne() {
            return new ToggleAction(this.group, this.name + '_set_minus_one');
        }

        get setToOne() {
            return new ToggleAction(this.group, this.name + '_set_one');
        }

        get setToZero() {
            return new ToggleAction(this.group, this.name + '_set_zero');
        }
    }

    class SignedFloatControlGroup extends FloatControlGroup {
    }

    class PercentControlGroup extends FloatControlGroup {
    }

    class SignedPercentControlGroup extends SignedFloatControlGroup {
    }

    const orientationValues = /** @type {const} */({
        left: 0,
        center: 1,
        right: 2,
    });

    /** @augments DiscreteControl<typeof orientationValues> */
    class OrientationControl extends DiscreteControl {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            super(group, name, undefined);
        }
    }

    Object.defineProperty(OrientationControl.prototype, "possibleValues", {
        value: {
            left: 0,
            center: 1,
            right: 2,
        },
    })

    class OrientationControlGroup extends OrientationControl {
        /**
         * Action. Assign to the specified side of the crossfader.
         *
         * @param {"left" | "center" | "right"} orientation
         */
        setTo(orientation) {
            if (orientation === 'left') {
                return this.setToLeft;
            } else if (orientation === 'center') {
                return this.setToCenter;
            } else if (orientation === 'right') {
                return this.setToRight;
            } else {
                throw new Error(`Invalid orientation: ${orientation}`);
            }
        }

        /** Action. Assign to left side of crossfader. */
        get setToLeft() {
            return new ToggleAction(this.group, this.name + '_left');
        }

        /** Action. Assign to center of crossfader (i.e. not affected by crossfader). */
        get setToCenter() {
            return new ToggleAction(this.group, this.name + '_center');
        }

        /** Action. Assign to right side of crossfader. */
        get setToRight() {
            return new ToggleAction(this.group, this.name + '_right');
        }
    }

    /////////////////////////////////////////////////////////////////
    // Control Groups
    /////////////////////////////////////////////////////////////////

    /**
     * @template {Record<string, Control<any, any> | ControlGroup | Function>} Controls
     */
    class ControlGroup {
        /**
         * @param {string} name
         * @param {ControlGroup} [parent=undefined]
         * @param {Controls | undefined} [controls=undefined]
         */
        constructor(name, parent, controls) {
            /** @readonly */
            this[sym.name] = name;

            /** @readonly */
            this[sym.parent] = parent;

            if (controls === undefined) {
                /**
                 * @type {{[Key in keyof Controls]: Controls[Key] extends Function ? never : Controls[Key]}}
                 * @readonly
                 */
                this[sym.controls] = undefined;

                /**
                 * @type {{[Key in keyof Controls]: Controls[Key] extends Function ? Controls[Key] : never}}
                 * @readonly
                 */
                this[sym.actions] = undefined;
            } else {
                this[sym.actions] = /** @type {any} */({});
                this[sym.controls] = /** @type {any} */({});

                for (const key in controls) {
                    const value = controls[key];
                    if (value instanceof Function) {
                        this[sym.actions][key] = /** @type {any} */(value);
                    } else {
                        this[sym.controls][key] = /** @type {any} */(value);
                    }
                }
            }

            /** @readonly */
            this.key = '';
        }
    }

    // /**
    //  * @template {number | string | symbol} Index
    //  * @template {Record<string, Control | ControlGroup | Function>} T
    //  * @augments ControlGroup<T>
    //  */
    // class TemplatedControlGroup extends ControlGroup {
    //     /**
    //      * @template {TemplatedControlGroup<Index, T>} Self
    //      * @overload
    //      * @this {Self}
    //      * @param {MetaVariable} index
    //      * @returns {MetaObject<Self>}
    //      */

    //     /**
    //      * @template {TemplatedControlGroup<Index, T>} Self
    //      * @overload
    //      * @this {Self}
    //      * @param {Index} C
    //      * @returns {Self}
    //      */

    //     /**
    //      * @template {TemplatedControlGroup<Index, T>} Self
    //      * @this {Self}
    //      * @param {Index | MetaVariable} index
    //      * @returns {Self | MetaObject<Self>}
    //      */
    //     get(index) {
    //         if (index instanceof MetaVariable) {
    //             return new MetaObject(this, [index]);
    //         }
    //         return this;
    //     }
    // }

    /**
     * @template {Record<string, Control | ControlGroup | Function>} T
     * @param {T} controls
     * @returns {ControlGroup & T}
    */
    function Group(controls) {
        const newGroup = new ControlGroup('', undefined, controls);
        for (const key in controls) {
            const control = controls[key];
            if (control instanceof Function) {
                Object.defineProperty(newGroup, key, {
                    value: control,
                });
            } else {
                // @ts-expect-error
                newGroup[key] = control;
                if (control instanceof Control || control instanceof ControlGroup) {
                    // @ts-expect-error
                    control.key = key;
                    // @ts-expect-error
                    control.parent = newGroup;;
                }
            }
        }
        // @ts-ignore
        return newGroup;
    }

    const ActionGroup = Group;

    /**
     * @template {number | string | symbol} Index
     * @template {ControlGroup} Group
     * @typedef {{(index: Index): Group; (index: MetaVariable): MetaObject<Group>; template: Group;}} TemplatedControlGroup
     */


    /**
     * @template {Record<string, Control | ControlGroup | Function>} T
     * @param {any} templateParameter
     * @param {T} controls
     * @returns {TemplatedControlGroup<number, T>}
    */
    function GroupTemplate(templateParameter, controls) {
        const newGroup = new ControlGroup('', undefined, controls);
        for (const key in controls) {
            // @ts-ignore
            controls[key].key = key;
            // @ts-ignore
            controls[key].parent = newGroup;
        }
        const factory =  function(index) {
            if (index instanceof MetaVariable) {
                return new MetaObject(newGroup, [index]);
            }
            return newGroup;
        };
        factory.template = newGroup;
        // @ts-ignore
        return factory;
    }

    /**
     * @template {Record<string, Control | ControlGroup | Function>} T
     * @param {any} templateParameter
     * @param {(group: string) => T} controls
     * @returns {TemplatedControlGroup<number, T>}
    */
    function SubGroupTemplate(templateParameter, controls) {
        const newGroup = new ControlGroup('', undefined, controls("<PARENT_GROUP>"));
        for (const key in controls) {
            // @ts-ignore
            controls[key].key = key;
            // @ts-ignore
            controls[key].parent = newGroup;
        }
        const factory =  function(index) {
            if (index instanceof MetaVariable) {
                return new MetaObject(newGroup, [index]);
            }
            return newGroup;
        };
        factory.template = newGroup;
        // @ts-ignore
        return factory;
    }

    /**
     * @template {Record<string, Control | ControlGroup | Function>} T
     * @param {(group: string) => T} controls
     */
    function SubGroup(controls) {
        return GroupTemplate("<PARENT_GROUP>", controls("<PARENT_GROUP>"));
    }

    /**
     * @typedef {object} DirectionNames
     * @property {'left' | 'up' | 'backward' | 'prev'} backward Name of the action to move backward
     * @property {'right' | 'down' | 'forward' | 'next'} forward Name of the action to move forward
     * @property {'move'} move Name of the action to move (without direction)
     */

    /**
     * @template {string} Prev
     * @template {string} Next
     * @template {string} Encoder
     * @template {({up: Prev, down: Next, move: Encoder} | {left: Prev, right: Next, move: Encoder} | {prev: Prev, next: Next, move: Encoder} | {backward: Prev, forward: Next, move: Encoder} | {earlier: Prev, later: Next, move: Encoder})} Options
     * @param {string} group
     * @param {Options} options
     */
    function DirectionalActions(group, options) {
        return Group({
            backward: new Action(group, options?.up ?? options?.left ?? options?.prev ?? options?.backward ?? options?.earlier),
            forward: new Action(group, options?.down ?? options?.right ?? options?.next ?? options?.forward ?? options?.later),
            move: new Action(group, options.move),
        });
    }

    /////////////////////////////////////////////////////////////////
    // App controls /////////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    const appControls = Group({
        indicators: Group({
            /** Read only. Toggles between 0 and 1 every 250 milliseconds. */
            '250ms': new ToggleIndicator('[App]', 'indicator_250ms'),

            /** Read only. Toggles between 0 and 1 every 500 milliseconds. */
            '500ms': new ToggleIndicator('[App]', 'indicator_500ms'),
        }),

        guiTick: Group({
            '50ms': new TimeIndicator('[App]', 'gui_tick_50ms', Time.Seconds),
            'full': new TimeIndicator('[App]', 'gui_tick_full_period_s', Time.Seconds),
        }),

        playback: Group({
            keylockEngine: new DiscreteControl('[App]', 'keylock_engine', {}),
            outputLatency: new IntegerIndicator('[App]', 'output_latency', Time.Milliseconds),
            sampleRate: new IntegerIndicator('[App]', 'sample_rate', Time.Samplerate),
            audioStatus: new DiscreteIndicator('[SoundManager]', 'status', {
                disconnected: 0,
                connecting: 1,
                connected: 2,
            }),
            audioLatency: Group({
                overload: new ToggleIndicator('[App]', 'audio_latency_overload'),
                overloadCount: new IntegerIndicator('[App]', 'audio_latency_overload_count'),
                usage: new PercentageIndicator('[App]', 'audio_latency_usage', 0.0, 1.0),
            }),
            microphoneLatencyCompensation: new FloatControlGroup('[Master]', 'microphoneLatencyCompensation'),
        }),

        appearance: Group({
            durationDisplayMode: new DiscreteControl("[Controls]", "ShowDurationRemaining", {
                elapsed: 0,
                remaining: 1,
                elapsedAndRemaining: 2,
            }),
            keyNotation: new DiscreteControl("[Library]", "key_notation", {
                invalid: 0,
                custom: 1,
                openKey: 2,
                lancelot: 3,
                traditional: 4,
                openKeyAndTraditional: 5,
                lancelotAndTraditional: 6,
                id3v2: 7,
            }),
            timeFormat: new DiscreteControl("[Controls]", "TimeFormat", {
                traditional: 0,
                traditionalCoarse: 1,
                seconds: 2,
                secondsLong: 3,
                kiloSeconds: 4,
                hectoSeconds: 5,
            }),
        }),

        num: Group({
            auxiliaries: new IntegerIndicator('[App]', 'num_auxiliaries', Auxiliary.Count),
            decks: new IntegerIndicator('[App]', 'num_decks', Deck.Count),
            previewDecks: new IntegerIndicator('[App]', 'num_preview_decks', PreviewDeck.Count),
            samplers: new IntegerIndicator('[App]', 'num_samplers', Sampler.Count),
            microphones: new IntegerIndicator('[App]', 'num_microphones', Microphone.Count),
            effects: new IntegerIndicator('[Master]', 'num_effectsavailable', AnyInteger),
        }),
    });

    /////////////////////////////////////////////////////////////////
    // Auto-DJ controls /////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    const autoDJControls = Group({
        /** Read/Write. Indicates whether Auto DJ is active (1) or inactive (0). */
        active: new ToggleControl('[AutoDJ]', 'enabled'),

        /** Action. Immediately trigger the transition to the next track in the Auto DJ queue. */
        fade: new ToggleAction('[AutoDJ]', 'fade_now'),

        /** Controls that interact with the Auto DJ queue. */
        queue: Group({
            /** Read only. Number of tracks in the Auto DJ queue. */
            length: new IntegerIndicator('[AutoDJ]', 'queue_length'),

            /** Read only. Total duration of the Auto DJ queue in seconds. */
            duration: new TimeIndicator('[AutoDJ]', 'queue_duration', Time.Seconds),

            /** Action. Shuffle the content of the Auto DJ queue. */
            shuffle: new ToggleAction('[AutoDJ]', 'shuffle_playlist'),

            /** Action. Append a random track to the Auto DJ queue. */
            addRandomTrack: new ToggleAction('[AutoDJ]', 'add_random_track'),
        }),
    });

    /////////////////////////////////////////////////////////////////
    // Library controls /////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    /////////////////////////////////////////////////////////////////
    // Focus controls
    /////////////////////////////////////////////////////////////////

    const focusedWidget = new DiscreteControl('[Library]', 'focused_widget', {
        none: 0,
        search: 1,
        panel: 2,
        table: 3,
        popup: 4,
        modal: 5,
        decks: 6,
    });

    const focus = Group({
        move: DirectionalActions('[Library]', {
            backward: 'MoveFocusBackward',
            forward: 'MoveFocusForward',
            move: 'MoveFocus',
        }),
    });

    /////////////////////////////////////////////////////////////////
    // Table controls
    /////////////////////////////////////////////////////////////////

    const tableSorting = Group({
        /** Read/Write. Column by which the library is currently sorted. */
        sortedByColumn: new IntegerControl('[Library]', 'sort_column', Column.Number),

        /** Read/Write. Whether sorting is done in ascending or descending order. */
        direction: new DiscreteControl('[Library]', 'sort_order', {
            ascending: 0,
            descending: 1,
        }),
    });

    const tableColumn = Group({
        /**
         * Action. Toggle the sort order of the specified column.
         * Makes the specified column the primary sort column if it is not already.
         * Toggles between ascending and descending order when the specified column is already the primary sort column.
         */
        toggleSorting: new IntegerAction('[Library]', 'sort_column_toggle', Column.Number),
    });

    const focusedTableColumn = Group({
        /**
         * Action. Toggle the sort order of the currently focused column.
         * Makes the currently focused column the primary sort column if it is not already.
         * Toggles between ascending and descending order when the focused column is already the primary sort column.
         */
        toggleSorting: new ToggleAction('[Library]', 'sort_focused_column'),
    });

    /////////////////////////////////////////////////////////////////
    // Selection controls
    /////////////////////////////////////////////////////////////////

    const selection = Group({
        addToAutoDJQueue: ActionGroup({
            /** Action. Add the currently selected tracks to the top of the Auto DJ queue. */
            top: new ToggleAction('[Library]', 'AutoDjAddTop'),

            /** Action. Add the currently selected tracks to the bottom of the Auto DJ queue. */
            bottom: new ToggleAction('[Library]', 'AutoDjAddBottom'),

            /** Action. Replace the Auto DJ queue with the currently selected tracks. */
            replace: new ToggleAction('[Library]', 'AutoDjAddReplace'),
        }),
    });

    const libraryControls = Group({
        /** Read/Write. Which widget in the Mixxx UI is currently focused. */
        focusedWidget: focusedWidget,
        focus: focus,
        table: Group({
            column: tableColumn,
            focusedColumn: focusedTableColumn,
            sorting: tableSorting,
        }),
        /** Controls that interact with the currently selected tracks in the library table. */
        selection: selection,
    });

    /////////////////////////////////////////////////////////////////
    // FX controls //////////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    /**
     * @param {string} group
     * @param {string} name
     */
    function PresetSelectorGroup(group, name) {
        return Group({
            count: new IntegerIndicator(group, `num_${name}s`),
            current: new IntegerAction(group, `loaded_${name}`),
            prev: new ToggleAction(group, `prev_${name}`),
            next: new ToggleAction(group, `prev_${name}`),
            move: new EncoderAction(group, `${name}_selector`),
        })
    }

    /////////////////////////////////////////////////////////////////
    // Effect slot controls
    /////////////////////////////////////////////////////////////////

    const parameterTypeValues = /** @type {const} */({
        unknown: 0,
        linear: 1,
        linearInverse: 2,
        logarithmic: 3,
        logarithmicInverse: 4,
        /** A step rotary with integer steps arranged with equal distance on scale. */
        integral: 5,
        /// For button and enum controls, not accessible from many controllers,
        /// no linking to meta knob
        toggle: 6,
    });

    const effectSlotControls = SubGroup(group => ({
        loaded: new ToggleIndicator(group, 'loaded'),
        clear: new ToggleAction(group, 'clear'),
        effect: PresetSelectorGroup(group, 'effect'),
        enabled: new ToggleControl(group, 'enabled'),
        meta: new PercentControlGroup(group, 'meta'),
        maxButtonParameterCount: new CountIndicator(group, 'num_button_parameterslots'),
        buttonParameterCount: new CountIndicator(group, 'num_button_parameters'),
        buttonParameter: GroupTemplate(Effect.ButtonParameter.Number, {
            /** Whether the currently loaded {@link effectSlotControls.effect} uses this parameter slot. */
            loaded: new ToggleIndicator(group, 'button_parameter<PARAMETER:1-16>_loaded'),

            /** The type of this effect parameter. Depends on the currently loaded {@link effectSlotControls.effect}. */
            type: new DiscreteIndicator(group, 'button_parameter<PARAMETER:1-16>_type', parameterTypeValues),

            /** The current value of this effect parameter. */
            value: new ToggleControl(group, 'button_parameter<PARAMETER:1-16>'),
        }),
        maxParameterCount: new CountIndicator(group, 'num_parameterslots'),
        parameterCount: new CountIndicator(group, 'num_parameters'),
        parameter: GroupTemplate(Effect.Parameter.Number, {
            /** Whether the currently loaded {@link effectSlotControls.effect} uses this parameter slot. */
            loaded: new ToggleIndicator(group, 'parameter<PARAMETER:1-16>_loaded'),

            /** The type of this effect parameter. Depends on the currently loaded {@link effectSlotControls.effect}. */
            type: new DiscreteIndicator(group, 'parameter<PARAMETER:1-16>_type', parameterTypeValues),

            /** The current value of this effect parameter. */
            value: new PercentControlGroup(group, 'parameter<PARAMETER:1-16>'),

            /** How this parameter is linked to the meta knob. */
            link: Group({

                inverted: new ToggleIndicator(group, 'parameter<PARAMETER:1-16>_link_inverse'),
                type: new DiscreteIndicator(group, 'parameter<PARAMETER:1-16>_link_type', {
                    /** Not controlled by the meta knob. */
                    none: 0,
                    /** Controlled by the meta knob as it is. */
                    linked: 1,
                    /** Controlled by the left side of the meta knob. */
                    linkedLeft: 2,
                    /** Controlled by the right side of the meta knob. */
                    linkedRight: 3,
                    /** Controlled by both sides of the meta knob. */
                    linkedLeftRight: 4,
                }),
            }),
        }),
        /** @param {number} parameterNumber */
        getParameter(parameterNumber) {
            return this.parameter.get(parameterNumber);
        },
    }));

    /////////////////////////////////////////////////////////////////
    // Effect Unit controls
    /////////////////////////////////////////////////////////////////

    const effectUnitControls = SubGroup(group => ({
        /**
         * Control. Select an effect chain preset for this effect unit.
         */
        preset: PresetSelectorGroup(group, 'chain_preset'),

        /**
         * Action. Clear the effect unit.
         *
         * Equivalent to invoking {@link effectSlotControls.clear} on each effect slot.
         */
        clear: new ToggleAction(group, 'clear'),

        /**
         * Control. Super parameter knob which controls the meta knobs of the effects in this chain.
         */
        super1: new PercentControlGroup(group, 'super1'),

        /**
         * Control. Toggle this effect chain on or off.
         */
        enabled: new ToggleControl(group, 'enabled'),

        /**
         * Control. Adjust the mixing of the dry (input) signal with the wet (output) signal of the effect unit.
         */
        mix: new PercentControlGroup(group, 'mix'),

        /**
         * Control. Adjust how the dry (input) signal is mixed with the wet (output) signal of the effect unit.
         */
        mixMode: new CyclicControl(group, 'mix_mode', {
            /** `mix` crossfades between dry and wet. */
            "dry/wet": 0,
            /** `mix` adds progressively more wet signal to the unchanged dry signal. */
            "dry+wet": 1,
        }),

        /** Read only. The number of effect slots available in this effect unit. */
        effectCount: new IntegerIndicator(group, 'num_effectslots'),
        effects: effectSlotControls,

        focusedEffect: new SelectorControl(group, 'focused_effect'),
        hasFocus: new ToggleControl(group, 'controller_input_active'),
        showFocus: new ToggleControl(group, 'show_focus'),

        /** Toggle control. Show/hide parameters for effects in this unit. */
        showParameters: new ToggleControl(group, 'show_parameters'),
    }));

    /////////////////////////////////////////////////////////////////
    // Effect Rack controls
    /////////////////////////////////////////////////////////////////

    const effectRackControls = GroupTemplate('<EFFECT_UNIT>', {
    });


    /////////////////////////////////////////////////////////////////
    // Main / Booth / Headphone output controls /////////////////////
    /////////////////////////////////////////////////////////////////

    const mainOutputControls = Group({
        /** Read only. Whether the main output has been associated with an output device. */
        configured: new ToggleIndicator('[Master]', 'enabled'),

        balance: new FloatControlGroup('[Master]', 'balance'),
        gain: new FloatControlGroup('[Master]', 'gain'),
        delay: new FloatControlGroup('[Master]', 'delay'),

        /** Read only. Peak level indicator for the main output. */
        peakIndicator: Group({
            both: new ToggleIndicator('[Main]', 'peak_indicator'),
            left: new ToggleIndicator('[Main]', 'peak_indicator_left'),
            right: new ToggleIndicator('[Main]', 'peak_indicator_right'),
        }),

        /** Read only. Volume level indicator for the main output. */
        vuMeter: Group({
            both: new FloatIndicator('[Main]', 'vu_meter'),
            left: new FloatIndicator('[Main]', 'vu_meter_left'),
            right: new FloatIndicator('[Main]', 'vu_meter_right'),
        }),
    });

    const boothOutputControls = Group({
        /** Read only. Whether the booth output has been associated with an output device. */
        configured: new ToggleIndicator('[Master]', 'booth_enabled'),
        gain: new FloatControlGroup('[Master]', 'booth_gain'),
        delay: new FloatControlGroup('[Master]', 'boothDelay'),
    });

    const headphoneOutputControls = Group({
        /** Read only. Whether the headphone output has been associated with an output device. */
        configured: new ToggleIndicator('[Master]', 'headEnabled'),
        gain: new FloatControlGroup('[Master]', 'headGain'),
        delay: new FloatControlGroup('[Master]', 'headDelay'),
        headMix: new FloatControlGroup('[Master]', 'headMix'),
        headSplit: new PowerWindowToggleControl('[Master]', 'headSplit'),
    });

    /////////////////////////////////////////////////////////////////
    // Mixer controls ///////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    const mixerProfileControls = Group({
        equalizer: Group({
            highEQFrequency: new FloatControlGroup('[Mixer Profile]', 'HiEQFrequency'),
            lowEQFrequency: new FloatControlGroup('[Mixer Profile]', 'LoEQFrequency'),
        }),

        crossfader: Group({
            calibration: new FloatControlGroup('[Mixer Profile]', 'xFaderCalibration'),
            curve: new FloatControlGroup('[Mixer Profile]', 'xFaderCurve'),
            mode: new DiscreteControl('[Mixer Profile]', 'xFaderMode', {
                additive: 0,
                constantPower: 1,
            }),
            reverse: new ToggleControl('[Mixer Profile]', 'xFaderReverse'),
        }),
    });

    const mixerControls = Group({
        profile: mixerProfileControls,
        main: mainOutputControls,
        booth: boothOutputControls,
        headphone: headphoneOutputControls,

        duckStrength: new FloatControlGroup('[Master]', 'duckStrength'),
        duckMode: new CyclicControl('[Master]', 'talkoverDucking', {
            off: 0,
            auto: 1,
            manual: 2,
        }),
        microphoneLatencyCompensation: new FloatControlGroup('[Master]', 'microphoneLatencyCompensation'),
        talkoverMix: new ToggleAction('[Master]', 'talkover_mix'), // TODO: Check Mixxx source code
        // skinSettings: ?, // TODO: Check Mixxx source code
    });

    /////////////////////////////////////////////////////////////////
    // Auxiliary input controls /////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    const externalInputControls = {
        /** Read only. Whether this auxiliary has been associated with an input device. */
        configured: new ToggleIndicator('<CHANNEL>', 'input_configured'),

        /** Read/Write. Pre-fader listen (PFL) state for this auxiliary. */
        pfl: new ToggleControl('<CHANNEL>', 'pfl'),

        /** Read/Write. Talkover state for this auxiliary. */
        talkover: new PowerWindowToggleControl('<CHANNEL>', 'talkover'),

        /** Read/Write. Pregain for this auxiliary. */
        pregain: new FloatControlGroup('<CHANNEL>', 'pregain'),

        /** Read/Write. Volume for this auxiliary. */
        volume: new FloatControlGroup('<CHANNEL>', 'volume'),

        /** Read/Write. The crossfader side this auxiliary is associated with. */
        crossfaderOrientation: new OrientationControlGroup('<CHANNEL>', 'orientation'),

        /** Read only. Peak level indicator for this auxiliary. */
        peakIndicator: Group({
            both: new ToggleIndicator('<CHANNEL>', 'peak_indicator'),
            left: new ToggleIndicator('<CHANNEL>', 'peak_indicator_left'),
            right: new ToggleIndicator('<CHANNEL>', 'peak_indicator_right'),
        }),

        /** Read only. Volume level indicator for this auxiliary. */
        vuMeter: Group({
            both: new FloatIndicator('<CHANNEL>', 'vu_meter'),
            left: new FloatIndicator('<CHANNEL>', 'vu_meter_left'),
            right: new FloatIndicator('<CHANNEL>', 'vu_meter_right'),
        }),
    }

    const auxControls = GroupTemplate(Auxiliary, {
        ...externalInputControls
    });

    class ExternalInput_ {
    }

    class Auxiliary_ extends ExternalInput_ {
    }

    /////////////////////////////////////////////////////////////////
    // Microphone input controls ////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    const micControls = GroupTemplate(Microphone, {
        ...externalInputControls
    });

    class Microphone_ extends ExternalInput_ {
    }

    /////////////////////////////////////////////////////////////////
    // Deck controls ////////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    /////////////////////////////////////////////////////////////////
    // Track controls
    /////////////////////////////////////////////////////////////////

    const loadControls = {
        /** Action. Eject the currently loaded track from the deck. */
        eject: new ToggleAction(Deck.Group, 'Eject'),

        /** Action group. Clone the track & play state from another deck or sampler. */
        cloneFrom: Group({
            /** Action. Clone the track & play state from another deck. */
            deck: new IntegerAction(Deck.Group, 'CloneFromDeck', Deck.Number),

            /** Action. Clone the track & play state from a sampler. */
            sampler: new IntegerAction(Deck.Group, 'CloneFromSampler', Sampler.Number),
        }),

        /** Action group. Load a track from the library, another deck, or a sampler. */
        loadFrom: Group({
            /** Action. Load the track currently selected in the library. */
            library: new ToggleAction(Deck.Group, 'LoadSelectedTrack'),

            /** Action. Load the track currently loaded on another deck. */
            deck: new IntegerAction(Deck.Group, 'LoadTrackFromDeck', Deck.Number),

            /** Action. Load the track currently loaded on a sampler. */
            sampler: new IntegerAction(Deck.Group, 'LoadTrackFromSampler', Sampler.Number),
        }),

        /** Action group. Load & immediately start playing a track. */
        loadAndPlayFrom: Group({
            /** Action. Load the track currently selected in the library, and start playing it immediately. */
            library: new ToggleAction(Deck.Group, 'LoadSelectedTrackAndPlay'),
        }),
    };

    /////////////////////////////////////////////////////////////////
    // Play controls
    /////////////////////////////////////////////////////////////////

    const playControls = SubGroup(group => ({
        fastForward: new HoldAction(group, 'fwd'),
        fastRewind: new HoldAction(group, 'back'),
        play: new ToggleAction(group, 'play'),
        playStutter: new ToggleControl(group, 'play_stutter'),
        repeat: new ToggleControl(group, 'repeat'),
        stop: new ToggleAction(group, 'stop'),
        reverse: new HoldAction(group, 'reverse'),
        reverseRoll: new HoldAction(group, 'reverseroll'),
    }));

    const indicatorControls = SubGroup(group => ({
        play: new ToggleIndicator(group, 'play_indicator'),
        playLatched: new ToggleIndicator(group, 'play_latched'),
        endOfTrack: new ToggleIndicator(group, 'end_of_track'),
    }));

    /////////////////////////////////////////////////////////////////
    // Playback controls
    /////////////////////////////////////////////////////////////////

    const playbackControls = SubGroup(group => ({
    }));

    /////////////////////////////////////////////////////////////////
    // Playback rate controls
    /////////////////////////////////////////////////////////////////

    const rateControls = SubGroup(group => ({
        /**
         * Control. When active, the playback continues muted in the background during a loop, reverse, scratch etc.
         * Once disabled, the audible playback will resume where the track would have been.
         */
        slip: new ToggleControl(group, 'slip_enabled'),
    }));

    /////////////////////////////////////////////////////////////////
    // Beat grid controls
    /////////////////////////////////////////////////////////////////

    const beatControls = SubGroup(group => ({
        /** Read only. Whether we have just passed a beat during playback. */
        active: new DiscreteIndicator(group, 'beat_active', {
            none: 0,
            forward: 1,
            backward: 2
        }),

        /** Read only. How far along the play position is between the previous and the next beat. */
        distance: new PercentageIndicator(group, 'beat_distance'),

        /** Read only. Frame position of the closest beat. */
        closestBeat: new FloatIndicator(group, 'beat_closest', Time.Frames),

        /** Read only. Frame position of the closest next beat. */
        nextBeat: new FloatIndicator(group, 'beat_next', Time.Frames),

        /** Read only. Frame position of the closest previous beat. */
        prevBeat: new FloatIndicator(group, 'beat_previous', Time.Frames),

        /** Action Group. One-shot beat sync actions. */
        beatSync: ActionGroup({
            /** Action. One-time beat sync tempo (and phase with quantize enabled). */
            tempoAndMaybePhase: new ToggleAction(group, 'beatsync'),

            /** Action. One-time beat sync (tempo only). */
            tempo: new ToggleAction(group, 'beatsync_tempo'),

            /** Action. One-time beat sync (phase only). */
            phase: new ToggleAction(group, 'beatsync_phase'),
        }),
    }));

    const beatGridControls = SubGroup(group => ({
        alignTo: Group({
            /** Action. Adjust the beatgrid to align the closest beat to the current play position. */
            currentPosition: new ToggleAction(group, 'beatgrid_translate_curpos'),

            /** Action. Adjust the beatgrid to match another playing deck. */
            otherDeck: new ToggleAction(group, 'beatgrid_translate_match_alignment'),
        }),

        translate: DirectionalActions(group, {
            earlier: 'beatgrid_translate_earlier',
            later: 'beatgrid_translate_later',
            move: 'beatgrid_translate_move',
        }),

        undo: Group({
            /** Read only. Whether an undo for the last beatgrid adjustment is possible. */
            available: new ToggleIndicator(group, 'beatgrid_undo_possible'),

            /** Action. Undo the last beatgrid adjustment made. */
            lastAdjustment: new ToggleAction(group, 'beatgrid_undo_adjustment'),
        }),
    }));

    /////////////////////////////////////////////////////////////////
    // Beatjump / Beatloop / Beatroll controls
    /////////////////////////////////////////////////////////////////

    const beatjumpControls = GroupTemplate(BeatSize.PowerOfTwo, {
        /** Action. Jump backward by the specified number of beats. */
        backward: new ToggleAction('<CHANNEL>', 'beatjump_<SIZE>_backward'),

        /** Action. Jump forward by the specified number of beats. */
        forward: new ToggleAction('<CHANNEL>', 'beatjump_<SIZE>_forward'),
    });

    const beatloopControls = GroupTemplate(BeatSize.PowerOfTwo, {
        reverse: Group({
        })
    });

    const beatlooprollControls = GroupTemplate(BeatSize.PowerOfTwo, {
        reverse: Group({
        })
    });

    /////////////////////////////////////////////////////////////////
    // Loop controls
    /////////////////////////////////////////////////////////////////


    const loopControls = SubGroup(group => ({
        /** Control. Whether we are currently looping. */
        active: new ToggleControl(group, 'loop_enabled'),

        activate: new ToggleAction('<CHANNEL>', 'beatloop_activate'),


        /** Action. Remove the stored loop (and disable it if it is active). */
        clear: new ToggleAction(group, 'loop_remove'),

        /** Action. Disable looping if a loop is currently active. */
        exit: new ToggleAction(group, 'loop_exit'),

        /** Control. Define whether the loop is created and adjusted from its starting point or ending point. */
        anchor: new CyclicControl(group, 'loop_anchor', {
            start: 0,
            end: 1,
        }),

        // backward: new ToggleAction(group, 'loop_move_<BEATS:1/32-512>_backward'),
        // forward: new ToggleAction(group, 'loop_move_<BEATS:1/32-512>_forward'),
        // exactly: new SignedBeatSizeAction(group, 'loop_move'),

        /** Action. Toggle loop on/off and jump to Loop In point if loop is behind play position. */
        reloop: new ToggleAction(group, 'reloop_toggle'),

        /** Action. Enable loop, jump to Loop In point and stop playback. */
        reloopAndStop: new ToggleAction(group, 'reloop_andstop'),

        size: Group({
            current: new FloatControl(group, 'loop_size', Time.Beats),
            double: new ToggleAction(group, 'loop_double'),
            halve: new ToggleAction(group, 'loop_halve'),
            scale: new BeatSizeAction(group, 'loop_scale'),
        }),
    }));

    /////////////////////////////////////////////////////////////////
    // Cue point controls
    /////////////////////////////////////////////////////////////////

    /**
     * @param {string} group
     * @param {string} name
     */
    function SimpleCuePointControlGroup(group, name) {
        return Group({

            clear: new ToggleAction(group, name + '_clear'),
            enabled: new ToggleIndicator(group, name + '_enabled'),
            goto: new ToggleAction(group, name + '_goto'),
            position: new TimeControl(group, name + '_position'),

            /**
             * Action. Set cue point to the current play position.
             * Snaps to nearest beat if quantize is enabled.
             */
            set: new ToggleAction(group, name + '_set'),

            /**
             * Action. If cue point is set, jumps to the cue point, else set the cue point to
             * the current play position. Snaps to nearest beat if quantize is enabled.
             */
            setOrGoto: new ToggleAction(group, name + '_activate'),
        });
    }

    const cuePointControls = Group({
    });

    /////////////////////////////////////////////////////////////////
    // Intro / Outro controls
    /////////////////////////////////////////////////////////////////

    const introOutroControls = SubGroup(group => ({
        intro: Group({
            start: SimpleCuePointControlGroup(group, 'intro_start'),
            end: SimpleCuePointControlGroup(group, 'intro_end'),
        }),
        outro: Group({
            start: SimpleCuePointControlGroup(group, 'outro_start'),
            end: SimpleCuePointControlGroup(group, 'outro_end'),
        }),
    }));

    /////////////////////////////////////////////////////////////////
    // Cue controls
    /////////////////////////////////////////////////////////////////
    const cueControls = Group({
    });

    /////////////////////////////////////////////////////////////////
    // Hotcue controls
    /////////////////////////////////////////////////////////////////

    const hotcueControls = GroupTemplate(Hotcue, {
        status: new DiscreteIndicator('<CHANNEL>', 'hotcue_<HOTCUE>_status', {}),
        type: new DiscreteIndicator('<CHANNEL>', 'hotcue_<HOTCUE>_type', {}),
        color: new DiscreteControl('<CHANNEL>', 'hotcue_<HOTCUE>_color', {}),
        start: new NumericControl('<CHANNEL>', 'hotcue_<HOTCUE>_position', Time.Frames),
        end: new NumericControl('<CHANNEL>', 'hotcue_<HOTCUE>_endposition', Time.Frames),
        //
        activate: new ToggleAction('<CHANNEL>', 'hotcue_<HOTCUE>_activate'),
        activateCue: new ToggleAction('<CHANNEL>', 'hotcue_<HOTCUE>_activatecue'),
        activateLoop: new ToggleAction('<CHANNEL>', 'hotcue_<HOTCUE>_activateloop'),
        activatePreview: new ToggleAction('<CHANNEL>', 'hotcue_<HOTCUE>_activate_preview'),
        //
        set: new ToggleAction('<CHANNEL>', 'hotcue_<HOTCUE>_set'),
        setCue: new ToggleAction('<CHANNEL>', 'hotcue_<HOTCUE>_setcue'),
        setLoop: new ToggleAction('<CHANNEL>', 'hotcue_<HOTCUE>_setloop'),
        //
        goto: new ToggleAction('<CHANNEL>', 'hotcue_<HOTCUE>_goto'),
        gotoAndLoop: new ToggleAction('<CHANNEL>', 'hotcue_<HOTCUE>_gotoandloop'),
        gotoAndPlay: new ToggleAction('<CHANNEL>', 'hotcue_<HOTCUE>_gotoandplay'),
        gotoAndStop: new ToggleAction('<CHANNEL>', 'hotcue_<HOTCUE>_gotoandstop'),
        //
        clear: new ToggleAction('<CHANNEL>', 'hotcue_<HOTCUE>_clear'),
        cueloop: new ToggleControl('<CHANNEL>', 'hotcue_<HOTCUE>_cueloop'),
    });

    class Hotcue_ {
    }

    /////////////////////////////////////////////////////////////////
    // Deck / PreviewDeck / Sampler controls
    /////////////////////////////////////////////////////////////////

    const baseDeckControls = {
        track: Group({ ...loadControls }),
        beat: beatControls,
        beatGrid: beatGridControls,
        beatjump: beatjumpControls,
        beatloop: beatloopControls,
        beatlooproll: beatlooprollControls,
        loop: loopControls,
        cues: {
            ...cuePointControls,
            cue: cueControls,
            intro: introOutroControls.intro,
            outro: introOutroControls.outro,
            hotcue: hotcueControls,
        },
        equalizer: effectUnitControls,
        quickEffect: effectUnitControls,
        indicators: indicatorControls,
        controls: playControls,
        playbackControls: playbackControls,
        rateControls: rateControls,
    };

    const deckControls = GroupTemplate(Deck, {
        ...baseDeckControls,
    });

    const previewDeckControls = GroupTemplate(PreviewDeck, {
        ...baseDeckControls,
    });

    const samplerControls = GroupTemplate(Sampler, {
        ...baseDeckControls,
    });

    class Player_ {
        constructor() {
            /**
             * @type {typeof baseDeckControls.track}
             * @group Track controls
             */
            this.track;
            /** @type {typeof baseDeckControls.beat} */
            this.beat;
            /** @type {typeof baseDeckControls.beatGrid} */
            this.beatGrid;
            /** @type {typeof baseDeckControls.beatjump} */
            this.beatjump;
            /** @type {typeof baseDeckControls.beatloop} */
            this.beatloop;
            /** @type {typeof baseDeckControls.beatlooproll} */
            this.beatlooproll;
            /** @type {typeof baseDeckControls.loop} */
            this.loop;
            /** @type {typeof baseDeckControls.cues} */
            this.cues;
            /** @type {typeof baseDeckControls.equalizer} */
            this.equalizer;
            /** @type {typeof baseDeckControls.quickEffect} */
            this.quickEffect;
            /** @type {typeof baseDeckControls.indicators} */
            this.indicators;
            /**
             * @type {typeof baseDeckControls.controls}
             * @group Playback controls
             */
            this.controls;
            /** @type {typeof baseDeckControls.playbackControls} */
            this.playbackControls;
            /** @type {typeof baseDeckControls.rateControls} */
            this.rateControls;
        }
    }

    class Deck_ extends Player_ {
        /** @param {number} number */
        constructor(number) {
            super();

            /** @readonly */
            this.number = number;

            /** @readonly */
            this.index = number - 1;
        }
    }

    class PreviewDeck_ extends Player_ {
        /** @param {number} number */
        constructor(number = 1) {
            super();

            /** @readonly */
            this.number = number;

            /** @readonly */
            this.index = number - 1;
        }
    }

    class Sampler_ extends Player_ {
        /** @param {number} number */
        constructor(number) {
            super();

            /** @readonly */
            this.number = number;

            /** @readonly */
            this.index = number - 1;
        }
    }

    /////////////////////////////////////////////////////////////////
    // Root controls
    /////////////////////////////////////////////////////////////////

    const root = Group({
        app: appControls,
        autoDJ: autoDJControls,
        library: libraryControls,
        mixer: mixerControls,
        effectRack: effectRackControls,
        auxiliary: auxControls,
        microphone: micControls,
        deck: deckControls,
        previewDeck: previewDeckControls,
        sampler: samplerControls,
    });

    return {
        MetaVariable: MetaVariable,
        MetaObject: MetaObject,
        Control: Control,
        DiscreteControl: DiscreteControl,
        ToggleControl: ToggleControl,
        CyclicControl: CyclicControl,
        NumericControl: NumericControl,
        IntegerControl: IntegerControl,
        FloatControl: FloatControl,
        Indicator: Indicator,
        DiscreteIndicator: DiscreteIndicator,
        ToggleIndicator: ToggleIndicator,
        NumericIndicator: NumericIndicator,
        IntegerIndicator: IntegerIndicator,
        FloatIndicator: FloatIndicator,
        Action: Action,
        ToggleAction: ToggleAction,
        IntegerAction: IntegerAction,
        EncoderAction: EncoderAction,
        ControlGroup: ControlGroup,

        Group: Group,
        all: root,
        app: root.app,
        autoDJ: root.autoDJ,
        library: root.library,
        mixer: root.mixer,
        effectRack: root.effectRack,
        auxiliary: root.auxiliary,
        microphone: root.microphone,
        deck: root.deck,
        previewDeck: root.previewDeck,
        sampler: root.sampler,

        ExternalInput: ExternalInput_,
        Auxiliary: Auxiliary_,
        Microphone: Microphone_,
        Player: Player_,
        Deck: Deck_,
        PreviewDeck: PreviewDeck_,
        Sampler: Sampler_,

        /**
         * @param {number} auxNumber The number of the auxiliary input ranging between 1 and `[App],num_auxiliaries`.
         * @returns {Auxiliary_}
         */
        getAuxiliary(auxNumber) {
            return this.auxiliary.get(auxNumber);
        },

        /**
         * @param {number} microphoneNumber The number of the microphone input ranging between 1 and `[App],num_microphones`.
         * @returns {Microphone_}
         */
        getMicrophone(microphoneNumber) {
            return this.microphone.get(microphoneNumber);
        },

        /**
         * @param {number} deckNumber The number of the deck ranging between 1 and `[App],num_decks`.
         * @returns {Deck_}
         */
        getDeck(deckNumber) {
            return this.deck.get(deckNumber);
        },

        /**
         * @param {number} [previewDeckNumber=1] The number of the preview deck ranging between 1 and `[App],num_preview_decks`.
         * @returns {PreviewDeck_}
         */
        getPreviewDeck(previewDeckNumber) {
            return this.previewDeck.get(previewDeckNumber);
        },

        /**
         * @param {number} samplerNumber The number of the sampler ranging between 1 and `[App],num_samplers`.
         * @returns {Sampler_}
         */
        getSampler(samplerNumber) {
            return this.sampler.get(samplerNumber);
        },
    };
})();

/**
 * @typedef {InstanceType<typeof controls.ExternalInput>} controls.ExternalInput
 * @typedef {InstanceType<typeof controls.Auxiliary>} controls.Auxiliary
 * @typedef {InstanceType<typeof controls.Microphone>} controls.Microphone
 * @typedef {InstanceType<typeof controls.Player>} controls.Player
 * @typedef {InstanceType<typeof controls.Deck>} controls.Deck
 * @typedef {InstanceType<typeof controls.PreviewDeck>} controls.PreviewDeck
 * @typedef {InstanceType<typeof controls.Sampler>} controls.Sampler
 */
