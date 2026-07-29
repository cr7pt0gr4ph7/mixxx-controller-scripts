/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/engine-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />

/** @readonly */
var controls = (function () {
    "use strict";

    /////////////////////////////////////////////////////////////////
    // Debug Options
    /////////////////////////////////////////////////////////////////

    /**
     * Various debugging flags that can be set via {@link controls.debug}.
     */
    const debugOptions = {
        /**
         * Enable or disable additional debug logging for virtual controls.
         *
         * @type {boolean}
         */
        virtualControls: true,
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

    /**
     * Alternative syntax for `keyof T`.
     *
     * @template T
     * @typedef {keyof T} Keys
     */

    /**
     * Alternative syntax for `T[keyof T]`.
     *
     * @template T
     * @typedef {T[keyof T]} Values
     */

    /////////////////////////////////////////////////////////////////
    // Utilities
    /////////////////////////////////////////////////////////////////

    /**
     * Turn `[NameInBrackets]` into `NameInBrackets`.
     *
     * @param {string} group
     * @returns {string}
     */
    function groupNameWithoutBrackets(group) {
        if (!group) {
            return group;
        }
        if (group.startsWith('[')) {
            if (group.endsWith(']')) {
                return group.substring(1, group.length - 1)
            } else {
                throw new Error(`Inconsistent group name: ${group}`)
            }
        } else {
            return group;
        }
    }

    /**
     * @template {{__call: Function}} T
     * @typedef {T & T["__call"]} AsCallable
     */

    /**
     * @template {{__call: Function}} T
     * @param {T} obj
     * @returns {AsCallable<T>}
     */
    function AsCallable(obj) {
        return /** @type {any} */(obj);
    }

    /**
     * @template {new (...args: any) => any} T
     * @typedef {T extends (new (...args: infer P) => infer R) ? R extends {__call: Function} ? (new (...args: P) => R & R["__call"]) : never : never} AsCallableConstructor
     */

    /**
     * @template {abstract new (...args: any) => any} T
     * @param {T} ctor
     * @returns {AsCallableConstructor<T>}
     */
    function AsCallableConstructor(ctor) {
        return /** @type {any} */(ctor);
    }

    /**
     * Utility class that makes ordinary objects that derive from it callable.
     */
    class Callable {
        constructor() {
            if (/** @type {any} */(this).__call !== undefined) {
                const fn = function () {
                    return /** @type {Function} */(/** @type {any} */(fn).__call).call(fn, arguments);
                };
                // Remove Function fields that would cause us problems later
                delete /** @type {any} */(fn).name;
                delete /** @type {any} */(fn).displayName;
                delete /** @type {any} */(fn).length;
                Object.setPrototypeOf(fn, Object.getPrototypeOf(this));
                return /** @type {any} */(fn);
            }
        }
    }

    /////////////////////////////////////////////////////////////////
    // Symbols
    /////////////////////////////////////////////////////////////////

    // We use Symbols to avoid controls in a control group from
    // shadowing internal properties associated with bookkeeping.

    const SYM_NAME = Symbol.for("controls.sym.name");
    const SYM_IS_CONTROL = Symbol.for("controls.sym.isControl");
    const SYM_IS_CONTROL_GROUP = Symbol.for("controls.sym.isControlGroup");
    const SYM_IS_TEMPLATE = Symbol.for("controls.sym.isTemplate");

    const sym = /** @type {const} */({
        name: SYM_NAME,
        isControl: SYM_IS_CONTROL,
        isControlGroup: SYM_IS_CONTROL_GROUP,
        isTemplate: SYM_IS_TEMPLATE,
    });

    /////////////////////////////////////////////////////////////////
    // Metadata types
    /////////////////////////////////////////////////////////////////

    ///////////////////////
    // Interaction Types //
    ///////////////////////

    const interactionTypes = /** @type {const} */({
        /////////////
        // Actions //
        /////////////

        Actions: {
            /** Setting to `1` does something. */
            press: 'press',

            /** Setting to a non-zero values does something. */
            parameterizedPress: 'parameterizedPress',

            /**
             * Hold style (i.e. hold to enable temporarily, release to disable).
             *
             * The underlying engine control has the same behavior as for `toggle` (and thus also `powerWindow`),
             * but might benefit from a different representation in the UI.
             */
            hold: 'hold',

            /** Encoder knob `+/-1` */
            encoder: 'encoder',

            /** Encoder knob `+/-N` */
            sizedEncoder: 'sizedEncoder',
        },

        //////////////
        // Controls //
        //////////////

        Controls: {
            /** On/Off toggle. */
            toggle: 'toggle',

            /**
             * Power window style (i.e. press shortly to toggle on, hold to enable temporarily).
             *
             * The underlying engine control has the same behavior as for `toggle` (and thus also `hold`),
             * but might benefit from a different representation in the UI.
             */
            toggleOrHold: 'toggleOrHold',

            /**
             * Long-press latching style (i.e. press shortly to enable temporarily, press longer to enable permanently).
             *
             * The underlying engine control has the same behavior as for `toggle` (and thus also `hold`),
             * but might benefit from a different representation in the UI.
             */
            pressOrLatch: 'pressOrLatch',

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
        },

        ////////////////
        // Indicators //
        ////////////////

        Indicators: {
            /** Read-only indicator. */
            indicator: 'indicator',
        },
    });

    /**
     * Represents how a given control is usually interacted with.
     *
     * @typedef {Keys<typeof interactionTypes.Actions> | Keys<typeof interactionTypes.Controls> | Keys<typeof interactionTypes.Indicators>} InteractionType
     */
    const InteractionType = Object.assign(
        {
            All: Object.assign({},
                interactionTypes.Actions,
                interactionTypes.Controls,
                interactionTypes.Indicators,
            ),
            Actions: interactionTypes.Actions,
            Controls: interactionTypes.Controls,
            Indicators: interactionTypes.Indicators,

            /**
             * @param {InteractionType} type
             * @returns {boolean}
             */
            isAction(type) {
                return type in InteractionType.Actions;
            },

            /**
             * @param {InteractionType} type
             * @returns {boolean}
             */
            isControl(type) {
                return type in InteractionType.Controls;
            },

            /**
             * @param {InteractionType} type
             * @returns {boolean}
             */
            isIndicator(type) {
                return type in InteractionType.Indicators;
            },
        },
        interactionTypes.Actions,
        interactionTypes.Controls,
        interactionTypes.Indicators,
    );

    for (let key in ["Actions", "Controls", "Indicators", "isAction", "isIndicator", "isControl"]) {
        Object.defineProperty(InteractionType, key, {
            value: InteractionType[key],
            enumerable: false,
        });
    }

    /////////////////
    // Value Types //
    /////////////////

    /**
     * Represents the base set of permissible values for a control.
     *
     * @typedef {keyof typeof ValueType} ValueType
     */
    const ValueType = /** @type {const} */({
        /** The control is either `1` (on) or `0` (off). */
        boolean: 'boolean',

        /** The control represents a floating-point number. */
        float: 'float',

        /** The control represents an integer number. */
        integer: 'integer',

        /** The control represents a discrete set of values. */
        enum: 'enum',
    });

    ///////////////////////
    // Measurement Units //
    ///////////////////////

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
        hertz: 'hertz',
        beats: 'beats',
        beats_per_minute: 'beats_per_minute',
        frames: 'frames',
        count: 'count',
        index: 'index',
        color: 'color',
        semitones: 'semitones',
    });

    const UnitToShorthand = /** @type {const} */({
        percent: '%',
        seconds: 's',
        milliseconds: 'ms',
        decibel: 'dB',
        hertz: 'Hz',
    });

    const ShorthandToUnit = /** @type {const} */({
        '%': 'percent',
        's': 'seconds',
        'ms': 'milliseconds',
        'dB': 'decibel',
        'Hz': 'hertz',
    });

    /**
     * Shorthand measurement unit of a control value.
     *
     * @typedef {keyof typeof ShortUnit} ShortUnit
     */
    const ShortUnit = Object.assign({}, Unit, ShorthandToUnit);

    /////////////////////
    // Parameter Types //
    /////////////////////

    /**
     * @typedef {{
     *      name?: string;
     *      alias?: string;
     *      type?: ValueType;
     *      unit?: Unit;
     *      min?: number | (() => number | Control<any, any>);
     *      max?: number | (() => number | Control<any, any>);
     *      possibleValues?: any;
     * }} ParameterTypeMetadata.Options
     */
    class ParameterTypeMetadata {
        /** @param {ParameterTypeMetadata.Options} options */
        constructor(options) {
            /** @type {string | undefined} */
            this.name = options.name ?? undefined;

            /** @type {string | undefined} */
            this.alias = options.alias ?? undefined;

            /** @type {ValueType | undefined} */
            this.type = options.type ?? undefined;

            /** @type {Unit | undefined} */
            this.unit = options.unit ?? undefined;

            const min = options.min;
            if (typeof min === 'function') {
                Object.defineProperty(this, "min", {
                    get: () => {
                        const v = min();
                        if (v === undefined || typeof v === 'number') {
                            return v;
                        }
                        return v.getValue();
                    },
                    enumerable: true,
                });
            } else {
                /** @type {number | undefined} */
                this.min = min ?? undefined;;
            }

            const max = options.max;
            if (typeof max === 'function') {
                Object.defineProperty(this, "max", {
                    get: () => {
                        const v = max();
                        if (v === undefined || typeof v === 'number') {
                            return v;
                        }
                        return v.getValue();
                    },
                    enumerable: true,
                });
            } else {
                /** @type {number | undefined} */
                this.max = max ?? undefined;
            }
        }

        /**
         * @param {Partial<ParameterTypeMetadata.Options> | undefined} option1
         * @param {Partial<ParameterTypeMetadata.Options> | undefined} option2
         * @returns {Partial<ParameterTypeMetadata.Options>}
         */
        static merge(option1, option2) {
            if (option1 && option2) {
                return Object.assign({}, option1, option2);
            } else {
                return option1 ?? option2;
            }
        }
    }

    /**
     * @template [From=any]
     * @template [To=any]
     * @typedef {ParameterType<From, To> | (new () => ParameterType<From, To>)} ParameterTypeSpec
     */

    /**
     * @template {ParameterTypeSpec} T
     * @typedef {T extends new () => infer R ? R : T} ParameterType.Resolve
     */

    /**
     * Extract the parameter type of {@link ParameterType.from} from the provided parameter type specification.
     * @template {ParameterTypeSpec} T
     * @typedef {Parameters<ParameterType.Resolve<T>["from"]>[0]} ParameterType.From
     */

    /**
     * Extract the result type of {@link ParameterType.from} from the provided parameter type specification.
     *
     * @template {ParameterTypeSpec} T
     * @typedef {ReturnType<ParameterType.Resolve<T>["from"]>} ParameterType.To
     */

    /**
     * @template [From=any]
     * @template [To=any]
     */
    class ParameterType {
        constructor() {
            /** @type {ParameterTypeMetadata} */
            this.meta;
        }

        get placeholder() {
            return new ParameterType.Placeholder(this);
        }

        /**
         * @param {From} value
         * @returns {To}
         * @abstract
         */
        from(value) {
            throw new Error("Not implemented");
        }

        /**
         * @template From
         * @template To
         * @param {ParameterTypeSpec<From, To>} spec
         * @returns {ParameterType<From, To>}
         */
        static resolve(spec) {
            const resolved = ParameterType.tryResolve(spec);
            if (resolved === undefined) {
                throw new Error(`Failed to resolve ParameterTypeSpec '${spec}'.`)
            }
            return resolved;
        }

        /**
         * @template From
         * @template To
         * @param {ParameterTypeSpec<From, To> | any | undefined} spec
         * @returns {ParameterType<From, To> | undefined}
         */
        static tryResolve(spec) {
            if (spec instanceof ParameterType) {
                return spec;
            }
            if (spec instanceof Function) {
                return spec.prototype;
            }
            return undefined;
        }

        /**
         * @param {ParameterTypeMetadata | ParameterTypeMetadata.Options} options
         * @returns {void}
         */
        static setMetadata(options) {
            this.prototype.meta = options instanceof ParameterTypeMetadata
                ? options
                : new ParameterTypeMetadata(options);

            if (options.name !== undefined) {
                Object.defineProperty(this, "name", {
                    value: options.name,
                    writable: false,
                    enumerable: false,
                    configurable: true,
                });
            }
        }
    }

    ParameterType.Placeholder = class Placeholder {
        /** @param {ParameterType} type */
        constructor(type) {
            this.type = type;
        }

        toString() {
            return this.type.meta.alias ?? this.type.meta.name;
        }
    };

    /** @type {<From, To>(this: new () => ParameterType<From, To>, value: From) => To} */
    ParameterType.from = function (value) {
        return this.prototype.from(value);
    };

    ///////////////////////////////
    // Primitive Parameter Types //
    ///////////////////////////////

    /**
     * @augments ParameterType<0 | 1 | 'on' | 'off' | boolean, boolean>
     */
    ParameterType.Boolean = class BooleanParameterType extends ParameterType {
        /**
         * @param {0 | 1 | 'on' | 'off' | boolean} value
         * @returns {boolean}
         */
        from(value) {
            if (typeof value === 'number') {
                return value > 0;
            } else if (typeof value === 'boolean') {
                return value;
            } else if (value === 'on') {
                return true;
            } else if (value === 'off') {
                return false;
            } else {
                throw new Error(`Invalid value passed to ParameterType.Boolean.from: ${value}`)
            }
        }
    };

    /**
     * @augments ParameterType<number, number>
     */
    ParameterType.Integer = class IntegerParameterType extends ParameterType {
        /**
         * @param {number} value
         * @returns {value}
         */
        from(value) { return value; }
    };

    /**
     * @augments ParameterType<number, number>
     */
    ParameterType.Float = class FloatParameterType extends ParameterType {
        /**
         * @param {number} value
         * @returns {value}
         */
        from(value) { return value; }
    };

    ParameterType.Boolean.setMetadata({ name: "ParameterType.Boolean", type: ValueType.boolean });
    ParameterType.Integer.setMetadata({ name: "ParameterType.Integer", type: ValueType.integer });
    ParameterType.Float.setMetadata({ name: "ParameterType.Float", type: ValueType.float });

    ////////////////////////////////////////////
    // Deck / External Input / Hotcue Numbers //
    ////////////////////////////////////////////

    const Deck_ = { Number: class Deck_Number extends ParameterType.Integer { } };
    const PreviewDeck_ = { Number: class PreviewDeck_Number extends ParameterType.Integer { } };
    const Sampler_ = { Number: class Sampler_Number extends ParameterType.Integer { } };
    const Microphone_ = { Number: class Microphone_Number extends ParameterType.Integer { } };
    const Auxiliary_ = { Number: class Auxiliary_Number extends ParameterType.Integer { } };
    const Stem_ = { Number: class Stem_Number extends ParameterType.Integer { } };
    const Hotcue_ = { Number: class Hotcue_Number extends ParameterType.Integer { } };

    Deck_.Number.setMetadata({
        name: "Deck.Number",
        alias: "<DECK>",
        type: ValueType.integer,
        unit: Unit.index,
        min: 1,
        max: () => root.app.num.numDecks,
    });

    PreviewDeck_.Number.setMetadata({
        name: "PreviewDeck.Number",
        alias: "<PREVIEW_DECK>",
        type: ValueType.integer,
        unit: Unit.index,
        min: 1,
        max: () => root.app.num.numPreviewDecks,
    });

    Sampler_.Number.setMetadata({
        name: "Sampler.Number",
        alias: "<SAMPLER>",
        type: ValueType.integer,
        unit: Unit.index,
        min: 1,
        max: () => root.app.num.numSamplers,
    });

    Microphone_.Number.setMetadata({
        name: "Microphone.Number",
        alias: "<MICROPHONE>",
        type: ValueType.integer,
        unit: Unit.index,
        min: 1,
        max: () => root.app.num.numMicrophones,
    });

    Auxiliary_.Number.setMetadata({
        name: "Auxiliary.Number",
        alias: "<AUXILIARY>",
        type: ValueType.integer,
        unit: Unit.index,
        min: 1,
        max: () => root.app.num.numAuxiliaries,
    });

    Stem_.Number.setMetadata({
        name: "Stem.Number",
        alias: "<STEM>",
        type: ValueType.integer,
        unit: Unit.index,
        min: 1,
    });

    Hotcue_.Number.setMetadata({
        name: "Hotcue.Number",
        alias: "<HOTCUE>",
        type: ValueType.integer,
        unit: Unit.index,
        min: 1,
        max: () => root.app.num.numMaxHotcues
    });

    /////////////////////////////////////
    // Effect Unit & Parameter Numbers //
    /////////////////////////////////////

    const EffectRack_ = { Number: class EffectRack_Number extends ParameterType.Integer { } };
    const EffectUnit_ = { Number: class EffectUnit_Number extends ParameterType.Integer { } };
    const EffectSlot_ = { Number: class EffectSlot_Number extends ParameterType.Integer { } };
    const EffectParameter_ = { Number: class EffectParameter_Number extends ParameterType.Integer { } };
    const EffectButtonParameter_ = { Number: class EffectButtonParameter_Number extends ParameterType.Integer { } };

    EffectRack_.Number.setMetadata({
        name: "EffectRack.Number",
        alias: "<EFFECT_RACK>",
        type: ValueType.integer,
        unit: Unit.index,
        min: 1,
        max: () => root.app.num.numEffectRacks,
    });

    EffectUnit_.Number.setMetadata({
        name: "EffectUnit.Number",
        alias: "<EFFECT_UNIT>",
        type: ValueType.integer,
        unit: Unit.index,
        min: 1,
        max: () => root.app.num.numEffectUnitsPerRack,
    });

    EffectSlot_.Number.setMetadata({
        name: "EffectSlot.Number",
        alias: "<EFFECT_SLOT>",
        type: ValueType.integer,
        unit: Unit.index,
        min: 1,
    });

    EffectParameter_.Number.setMetadata({
        name: "EffectParameter.Number",
        alias: "<EFFECT_PARAMETER>",
        type: ValueType.integer,
        unit: Unit.index,
        min: 1,
        max: 16,
    });

    EffectButtonParameter_.Number.setMetadata({
        name: "EffectButtonParameter.Number",
        alias: "<EFFECT_BUTTON_PARAMETER>",
        type: ValueType.integer,
        unit: Unit.index,
        min: 1,
        max: 16,
    });

    ////////////////
    // Time Units //
    ////////////////

    const Time = {
        Beats: class Beats extends ParameterType.Float { },
        Seconds: class Seconds extends ParameterType.Float { },
        Milliseconds: class Milliseconds extends ParameterType.Float { },
        Frames: class Frames extends ParameterType.Float { },
        Samplerate: class Samplerate extends ParameterType.Integer { },
    };

    Time.Beats.setMetadata({ name: "Time.Beats", type: "float", unit: "beats" });
    Time.Seconds.setMetadata({ name: "Time.Seconds", type: "float", unit: "seconds" });
    Time.Milliseconds.setMetadata({ name: "Time.Milliseconds", type: "float", unit: "milliseconds" });
    Time.Frames.setMetadata({ name: "Time.Frames", type: "float", unit: "milliseconds" });
    Time.Samplerate.setMetadata({ name: "Time.Samplerate", type: "integer", unit: "hertz" });

    //////////////////
    // Musical Keys //
    //////////////////

    /** @typedef {Values<typeof KeyNotation>} KeyNotation */
    const KeyNotation = /** @type {const} */({
        OpenKey: 'openKey',
        Lancelot: 'lancelot',
        Traditional: 'traditional',
    });

    const KEY_NOTATIONS = /** @type {const} */([
        { index: 1, openKey: "1d", lancelot: "8b", traditional: "C" },
        { index: 2, openKey: "8d", lancelot: "3b", traditional: "D♭" },
        { index: 3, openKey: "3d", lancelot: "10b", traditional: "D" },
        { index: 4, openKey: "10d", lancelot: "b", traditional: "E♭" },
        { index: 5, openKey: "5d", lancelot: "12b", traditional: "E" },
        { index: 6, openKey: "12d", lancelot: "b", traditional: "F" },
        { index: 7, openKey: "7d", lancelot: "2b", traditional: "F♯" },
        { index: 8, openKey: "2d", lancelot: "9b", traditional: "G" },
        { index: 9, openKey: "9d", lancelot: "4b", traditional: "A♭" },
        { index: 10, openKey: "4d", lancelot: "11b", traditional: "A" },
        { index: 11, openKey: "11d", lancelot: "b", traditional: "B♭" },
        { index: 12, openKey: "6d", lancelot: "1b", traditional: "B" },
        { index: 13, openKey: "10m", lancelot: "a", traditional: "Cm" },
        { index: 14, openKey: "5m", lancelot: "12a", traditional: "C♯m" },
        { index: 15, openKey: "12m", lancelot: "a", traditional: "Dm" },
        { index: 16, openKey: "7m", lancelot: "2a", traditional: "D♯m" },
        { index: 17, openKey: "2m", lancelot: "9a", traditional: "Em" },
        { index: 18, openKey: "9m", lancelot: "4a", traditional: "Fm" },
        { index: 19, openKey: "4m", lancelot: "11a", traditional: "F♯m" },
        { index: 20, openKey: "11m", lancelot: "a", traditional: "Gm" },
        { index: 21, openKey: "6m", lancelot: "1a", traditional: "G♯m" },
        { index: 22, openKey: "1m", lancelot: "8a", traditional: "Am" },
        { index: 23, openKey: "8m", lancelot: "3a", traditional: "B♭m" },
        { index: 24, openKey: "3m", lancelot: "10a", traditional: "Bm" },
    ]);

    class MusicalKey {
        /**
         * @param {number} index
         */
        constructor(index) {
            /** @type {number} */
            this.index = index;

            /** @type {string} */
            this.openKey = KEY_NOTATIONS[index - 1]?.openKey;

            /** @type {string} */
            this.lancelot = KEY_NOTATIONS[index - 1]?.lancelot;

            /** @type {string} */
            this.traditional = KEY_NOTATIONS[index - 1]?.traditional;
        }

        toString() {
            return `MusicalKey[${this.index}, OpenKey=${this.openKey}, Lancelot=${this.lancelot}, Traditional=${this.traditional}]`;
        }

        /**
         * @overload
         * @param {number} index
         * @returns {MusicalKey | undefined}
         */
        /**
         * @overload
         * @param {typeof KeyNotation.OpenKey} notation
         * @param {(typeof KEY_NOTATIONS)[number][typeof KeyNotation.OpenKey] | string} key
         * @returns {MusicalKey | undefined}
         */
        /**
         * @overload
         * @param {typeof KeyNotation.Lancelot} notation
         * @param {(typeof KEY_NOTATIONS)[number][typeof KeyNotation.Lancelot] | string} key
         * @returns {MusicalKey | undefined}
         */
        /**
         * @overload
         * @param {typeof KeyNotation.Traditional} notation
         * @param {(typeof KEY_NOTATIONS)[number][typeof KeyNotation.Traditional] | string} key
         * @returns {MusicalKey | undefined}
         */
        /**
         * @param {number | KeyNotation} indexOrNotation
         * @param {string} [key]
         * @returns {MusicalKey | undefined}
         */
        static from(indexOrNotation, key) {
            if (indexOrNotation === undefined && key === undefined) {
                return undefined;
            }
            if (typeof indexOrNotation === 'number') {
                if (key !== undefined) {
                    throw new Error(`Invalid argument combination for MusicalKey.from: (${indexOrNotation}, ${key})`);
                }
                return new MusicalKey(indexOrNotation);
            }
            if (typeof key === 'string' &&
                (indexOrNotation === KeyNotation.OpenKey
                    || indexOrNotation === KeyNotation.Lancelot
                    || indexOrNotation === KeyNotation.Traditional)) {
                const normalizedKey = key.toLowerCase();
                for (let info of KEY_NOTATIONS) {
                    if (info[indexOrNotation] === normalizedKey) {
                        return new MusicalKey(info.index);
                    }
                }
                throw new Error(`Cannot parse as ${indexOrNotation} notation: ${key}`);
            }
            throw new Error(`Invalid argument combination for MusicalKey.from: (${indexOrNotation}, ${key})`);
        }
    }

    ////////////////
    // Beat Sizes //
    ////////////////

    const BEAT_SIZE_DECIMALS = /** @type {const} */({
        "1/32": "0.03125",
        "1/16": "0.0625",
        "1/8": "0.125",
        "1/4": "0.25",
        "1/2": "0.5",
        "1": "1",
        "2": "2",
        "4": "4",
        "8": "8",
        "16": "16",
        "32": "32",
        "64": "64",
        "128": "128",
        "256": "256",
        "512": "512",
    });

    const BEAT_SIZE_FLOATS = /** @type {const} */({
        "1/32": 0.03125,
        "1/16": 0.0625,
        "1/8": 0.125,
        "1/4": 0.25,
        "1/2": 0.5,
        "1": 1,
        "2": 2,
        "4": 4,
        "8": 8,
        "16": 16,
        "32": 32,
        "64": 64,
        "128": 128,
        "256": 256,
        "512": 512,
    });

    const BEAT_SIZE_FRACTIONS = /** @type {const} */([
        "1/32",
        "1/16",
        "1/8",
        "1/4",
        "1/2",
        "1",
        "2",
        "4",
        "8",
        "16",
        "32",
        "64",
        "128",
        "256",
        "512",
    ]);

    class BeatSize {
        /**
         * @param {string} fraction
         * @param {string} decimal
         */
        constructor(fraction, decimal) {
            this.fraction = fraction;
            this.decimal = decimal;
            this.size = Number.parseFloat(decimal);
        }

        /**
         * @param {keyof typeof BEAT_SIZE_DECIMALS} value
         * @returns {BeatSize}
         */
        static from(value) {
            return new BeatSize(value, BEAT_SIZE_DECIMALS[value]);
        }
    }

    /**
     * @augments ParameterType<keyof typeof BEAT_SIZE_DECIMALS, BeatSize>
     */
    BeatSize.PowerOfTwo = class PowerOfTwo extends ParameterType {
        /**
         * @param {keyof typeof BEAT_SIZE_DECIMALS} loopSize
         * @returns {number}
         */
        static getSizeInBeats(loopSize) {
            return Math.pow(2, this.getExponent(loopSize));
        }


        /**
         * @param {keyof typeof BEAT_SIZE_DECIMALS} loopSize
         * @returns {number}
         */
        static getExponent(loopSize) {
            const index = BEAT_SIZE_FRACTIONS.indexOf(loopSize);
            if (index === -1) {
                throw new Error(`Invalid loop size name: ${loopSize}`);
            }
            return index - BEAT_SIZE_DECIMALS.indexOf("1");
        }

        /**
         * @param {keyof typeof BEAT_SIZE_DECIMALS} baseLoopSize
         * @param {number} offset
         * @returns {keyof typeof BEAT_SIZE_DECIMALS}
         */
        static relativeTo(baseLoopSize, offset) {
            const index = BEAT_SIZE_DECIMALS.indexOf(baseLoopSize);
            if (index === -1) {
                throw new Error(`Invalid loop size name: ${baseLoopSize}`);
            }
            const newIndex = index + offset;
            if (newIndex < 0 || newIndex >= BEAT_SIZE_DECIMALS.length) {
                throw new Error(`Loop size index out of range: ${newIndex}`);
            }
            return BEAT_SIZE_DECIMALS[newIndex];
        }
    };
    BeatSize.PowerOfTwo.prototype.from = BeatSize.from;
    BeatSize.Any = Time.Beats;

    BeatSize.PowerOfTwo.setMetadata({
        name: "BeatSize.PowerOfTwo",
        alias: "<BEAT_SIZE_POWER_OF_TWO>",
    });

    ///////////////////
    // Table Columns //
    ///////////////////

    const SORT_COLUMNS = /** @type {const} */({
        /** Virtual column that maps to the currently focused column. */
        focused: 0,
        artist: 1,
        title: 2,
        album: 3,
        album_artist: 4,
        year: 5,
        genre: 6,
        composer: 7,
        grouping: 8,
        track_number: 9,
        file_type: 10,
        native_location: 11,
        comment: 12,
        duration: 13,
        bitrate: 14,
        bpm: 15,
        replay_gain: 16,
        datetime_added: 17,
        times_played: 18,
        rating: 19,
        key: 20,
        preview: 21,
        cover_art: 22,
        position: 23,
        playlist_id: 24,
        location: 25,
        file_name: 26,
        file_modified_time: 27,
        file_creation_time: 28,
        sample_rate: 29,
        track_color: 30,
        last_played: 31,
    });

    class SortColumn {
        /**
         * @param {string} name Unique name of this library table column.
         * @param {number} number Unique index of this library table column.
         */
        constructor(name, number) {
            /**
             * The unique name of this library table column.
             *
             * @type {Keys<typeof SORT_COLUMNS> | string}
             * @see {@link SORT_COLUMNS}
             */
            this.name = name;

            /**
             * The unique number of this library table column.
             *
             * @type {number}
             * @see {@link SORT_COLUMNS}
             */
            this.number = number;
        }

        /**
         * Returns a string representation of this object.
         *
         * @returns {string}
         */
        toString() {
            return `Column[%{this.name}=${this.number}]`;
        }
    }

    SortColumn.Number = class Column_Number extends ParameterType.Integer {
        /**
         * @param {keyof SORT_COLUMNS | number} value
         * @returns {number}
         */
        from(value) {
            if (value === undefined || value === null) {
                return /** @type {undefined | null} */(value);
            } else if (typeof value === 'number') {
                return value;
            } else if (typeof value === 'string') {
                const result = SORT_COLUMNS[value];
                if (result !== undefined) {
                    return result;
                }
            }
            throw new Error(`Invalid sort column: ${value}`)
        }
    };

    SortColumn.Number.setMetadata({
        name: "Column.Number",
        alias: "<COLUMN>",
        type: ValueType.integer,
        unit: Unit.index,
    });

    ////////////
    // Colors //
    ////////////

    class Color {
        /** @param {number | { r: number, g: number, b: number} | { red: number, green: number, blue: number }} color 3-Byte RGB color code */
        constructor(color) {
            if (color === -1 || color === undefined) {
                this.colorCode = undefined;
            } else if (typeof color === 'number') {
                this.colorCode = color;
            } else if ("r" in color) {
                this.colorCode = ((color.r & 0xFF) << 16 | (color.g & 0xFF) << 8 | (color.b & 0xFF));
            } else if ("red" in color) {
                this.colorCode = ((color.red & 0xFF) << 16 | (color.green & 0xFF) << 8 | (color.blue & 0xFF));
            } else {
                throw new Error(`Invalid color specification: ${color}`);
            }
        }

        toString() {
            if (this.colorCode === undefined) {
                return "-1";
            } else {
                return
            }
        }

        toColorCode() {
            return this.colorCode ?? -1;
        }

        toShorthandObject() {
            if (this.colorCode === undefined) {
                return undefined;
            }

            return {
                r: (this.colorCode >> 16) & 0xFF,
                g: (this.colorCode >> 8) & 0xFF,
                b: this.colorCode & 0xFF,
            };
        }

        toObject() {
            return {
                red: (this.colorCode >> 16) & 0xFF,
                green: (this.colorCode >> 8) & 0xFF,
                blue: this.colorCode & 0xFF,
            };
        }
    }

    /**
     * Represents a 3-Byte RGB color code (or -1 for an invalid/unset color).
     */
    Color.RGBColorCode = class RGBColor extends ParameterType.Integer {
        /**
         * @param {number | { r: number, g: number, b: number} | { red: number, green: number, blue: number }} value
         * @returns {number}
         */
        from(value) {
            if (typeof value === 'number') {
                return value;
            }
            return new Color(value).toColorCode();
        }
    };

    Color.RGBColorCode.setMetadata({
        name: "Color.RGBCode",
        alias: "<COLOR>",
        type: ValueType.integer,
        unit: 'color',
    });

    /////////////////////////////////////////////////////////////////
    // Base Control Classes
    /////////////////////////////////////////////////////////////////

    /** Used for virtual controls not backed by a Mixxx engine control. */
    const VIRTUAL_GROUP = /** @type {const} */('[Virtual]');

    /**
     * Internal. Backend implementation for virtual controls.
     */
    class VirtualControlImpl {
        /** @param {number} [value=0] Initial value of the control. */
        constructor(value) {
            /**
             * Current value if this is a virtual control.
             *
             * @type {number}
             * @private
             */
            this.value = value ?? 0.0;

            /**
             * @type {(ScriptConnection & { callback: (value: number) => void })[]}
             * @private
             */
            this.connections = [];
        }


        /**
         * Get the control's value.
         *
         * @returns {number} Value of the control
         */
        getValue() {
            return this.value;
        }

        /**
         * Set the control's value.
         *
         * @param {number} newValue Value to be set
         */
        setValue(newValue) {
            this.value = newValue;
            for (let connection of this.connections) {
                connection.callback(newValue);
            }
        }

        /**
         * @param {(value: number) => void} callback
         * @returns {ScriptConnection & { callback: (value: number) => void }}
         */
        onChange(callback) {
            const id = `<virtual-${Math.random()}>`;
            let connected = false;

            const connection = {
                /** @type {string} */
                id: id,

                /** @type {(value: number) => void} */
                callback: callback,

                /** @type {boolean} */
                get isConnected() { return connected; },

                /** @returns {boolean} */
                disconnect: () => {
                    const wasConnected = connected;
                    if (wasConnected) {
                        connected = false;
                        this.connections = this.connections.filter((item) => item !== connection);
                    }
                    return wasConnected;
                },

                /** @returns {void} */
                trigger: () => {
                    // Pass the control's value (not the parameter value or the representation)
                    // to mirror the behavior of Mixxx's engine code.
                    callback(this.value);
                },
            }
            this.connections.push(connection);
            return connection;
        }
    }

    /**
     * Represents a control that can be manipulated.
     *
     * @template {number} [T=any]
     * @template [R=any]
     * @template {number} [TOut=T]
     * @template [ROut=R]
     */
    class Control extends Callable {
        /**
         * Construct a new reference to the specified Mixxx engine control.
         *
         * @param {string | undefined} group Group of the control e.g. '[Channel1]'
         * @param {string | undefined} name Name of the control e.g. 'play_indicator'
         */
        constructor(group, name) {
            super();

            if (group !== undefined) {
                /**
                 * Group of the control e.g. '[Channel1]'.
                 *
                 * @type {string}
                 */
                this.group = group;

                /**
                 * True if this control does not correspond to an actual Mixxx engine control.
                 *
                 * @type {boolean}
                 * @readonly
                 */
                this.virtual = this.group == VIRTUAL_GROUP;

                if (this.virtual) {
                    this.__virtual = new VirtualControlImpl();
                }
            }

            if (name !== undefined) {
                /**
                 * Name of the control e.g. 'play_indicator'
                 *
                 * @type {string}
                 */
                this.name = name;
            }

            /**
             * A suitable interaction type for this control.
             *
             * @type {InteractionType}
             */
            this.interactionType;

            /**
             * The underlying type of this control's values.
             *
             * @type {ValueType}
             */
            this.valueType;

            /**
             * The measurement unit of this control's values.
             *
             * @type {Unit | undefined}
             */
            this.valueUnit;

            /**
             * The set of possible values if {@link Control.valueType} is `enum` or `boolean`.
             *
             * @type {Readonly<Record<string, number>> | undefined}
             */
            this.possibleValues;

            /**
             * Whether subscriptions to this control use unbuffered connections
             * instead of the usual FIFO queues.
             *
             * @type {boolean}
             */
            this.unbuffered;
        }

        /**
         * Returns a string representation of this {@link Control}.
         *
         * @returns {string}
         */
        toString() {
            const tag = this[Symbol.toStringTag]?.call(this) ?? this.constructor?.name ?? "Control";
            return `${tag}(${this.group},${this.name})`;
        }

        ///////////////
        // Utilities //
        ///////////////

        /**
         * @param {ValueType | ShortUnit | ParameterTypeSpec | ParameterTypeMetadata | undefined | null} [unitOrType=undefined]
         * @protected
         */
        __setUnitOrType(unitOrType) {
            if (unitOrType === undefined || unitOrType === null) {
                return;
            } else if (unitOrType["resolve"] !== undefined || unitOrType instanceof ParameterTypeMetadata) {
                let parameterType = unitOrType instanceof ParameterTypeMetadata
                    ? unitOrType
                    : ParameterType.resolve(/** @type {ParameterTypeSpec} */(unitOrType)).meta;

                if (parameterType.type) {
                    this.valueType = parameterType.type;
                }
                if (parameterType.unit) {
                    this.valueUnit = parameterType.unit;
                }
            } else if (typeof unitOrType === "string" && unitOrType in ValueType) {
                this.valueType = /** @type {ValueType} */(unitOrType);
            } else if (typeof unitOrType === "string" && unitOrType in ShortUnit) {
                this.valueUnit = ShortUnit[/** @type {ShortUnit} */(unitOrType)];
            } else {
                throw new Error(`Invalid unitOrType: ${unitOrType}`)
            }
        }

        /**
         * Dump the current value of this control to the console.
         *
         * Useful while debugging your controller mappings.
         *
         * @param {'debug' | 'info' | 'warn' | 'error'} [level]
         * @returns {void}
         */
        dump(level) {
            console[level ?? 'log'](`${this.group},${this.name} Typed=${this.get()} Value=${this.getValue()} Parameter=${this.getParameter()} (${this.constructor.name})`)
        }

        //////////////////////
        // Change Callbacks //
        //////////////////////

        /**
         * Register a callback to be invoked when the control's value changes.
         *
         * If {@link Control.unbuffered} is `false`:
         * The connection has a First-in-First-out (FIFO) buffer - i.e. all value
         * change events are processed in serial order, and no events are lost.
         *
         * If {@link Control.unbuffered} is `true`:
         * The connection is unbuffered - when value change events occur faster
         * than the controller mapping/JS engine can process them,
         * only the last value set for the control is processed.
         *
         * @param {(value: TOut) => void} callback Function to be called when the control's value changes
         * @returns {ScriptConnection}
         */
        onChange(callback) {
            const rawCallback = /** @type {(value: number) => void} */(callback);
            if (this.virtual) {
                // There is no difference between buffered and unbuffered
                // for virtual controls, as they are always set on the
                // JS engine thread anyway.
                return this.__virtual.onChange(rawCallback);
            } else if (this.unbuffered) {
                return engine.makeUnbufferedConnection(this.group, this.name, rawCallback);
            } else {
                return engine.makeConnection(this.group, this.name, rawCallback);
            }
        }

        /**
         * Returns a copy of this control that uses the specified callback mode.
         *
         * @param {'buffered' | 'unbuffered'} type Callback mode for the control (FIFO vs. unbuffered)
         * @returns {this}
         */
        useMode(type) {
            if (this.virtual) {
                // There is no difference between buffered and unbuffered
                // for virtual controls, as they are always set on the
                // JS engine thread anyway.
                return this;
            } else {
                const newUnbuffered = type === 'unbuffered';
                if (this.unbuffered === newUnbuffered) {
                    // Same buffer mode
                    return this;
                } else {
                    // Other buffer mode
                    /** @type {Control<T, R, TOut, ROut>} */
                    const result = Object.assign(Object.create(this.constructor.prototype), this);
                    result.unbuffered = newUnbuffered;
                    return /** @type {any} */(result);
                }
            }
        }

        //////////////////////////
        // Typed Value Accessor //
        //////////////////////////

        /**
         * Get an accessor object for {@link get}/{@link set}.
         *
         * @see {@link get}
         * @see {@link set}
         */
        get typedValue() {
            return {
                /** @type {() => ROut} */
                get: this.get.bind(this),
                /** @type {(newValue: R) => void} */
                set: this.set.bind(this),
            };
        }

        /**
         * Get the control's value.
         *
         * @returns {ROut} Value of the control (within it's range according Mixxx Controls manual page:
         *                 https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         */
        get() {
            return this.toRepr(/** @type {any} */(this.getValue()));
        }

        /**
         * Set the control's value.
         *
         * @param {NoInfer<T | R>} newValue Value to be set (within it's range according Mixxx Controls manual page:
         *                                  https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         * @returns {void}
         */
        set(newValue) {
            this.setValue(/** @type {any} */(this.fromRepr(newValue)));
        }

        /**
         * @param {NoInfer<TOut>} value
         * @returns {NoInfer<ROut>}
         */
        toRepr(value) {
            return /** @type {any} */(value)
        }

        /**
         * @param {NoInfer<T | R>} value
         * @returns {TOut}
         */
        fromRepr(value) {
            return /** @type {any} */(value)
        }

        //////////////////////////
        // Float Value Accessor //
        //////////////////////////

        /**
         * Get an accessor object for {@link getValue}/{@link setValue}.
         *
         * @see {@link getValue}
         * @see {@link setValue}
         */
        get value() {
            return {
                /** @type {() => TOut} */
                get: this.getValue.bind(this),
                /** @type {(newValue: T) => void} */
                set: this.setValue.bind(this),
            };
        }

        /**
         * Get the control's value.
         *
         * @returns {TOut} Value of the control (within it's range according Mixxx Controls manual page:
         *                 https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         */
        getValue() {
            if (this.virtual) {
                return /** @type {TOut} */(this.__virtual.getValue());
            } else {
                return /** @type {TOut} */(engine.getValue(this.group, this.name));
            }
        }

        /**
         * Set the control's value.
         *
         * @param {T} newValue Value to be set (within it's range according Mixxx Controls manual page:
         *                     https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         * @returns {void}
         */
        setValue(newValue) {
            if (this.virtual) {
                if (debugOptions.virtualControls) {
                    console.debug(`[Virtual Control] ${this.name} set to ${newValue} via setValue`);
                }
                this.__virtual.setValue(newValue);
            } else {
                engine.setValue(this.group, this.name, newValue);
            }
        }

        ///////////////////////////////
        // Normalized Value Accessor //
        ///////////////////////////////

        /**
         * Get an accessor object for {@link getParameter}/{@link setParameter}.
         *
         * @see {@link getParameter}
         * @see {@link setParameter}
         */
        get parameter() {
            return {
                /** @type {() => number} */
                get: this.getParameter.bind(this),
                /** @type {(newValue: number) => void} */
                set: this.setParameter.bind(this),
            };
        }

        /**
         * Normalizes a specified value using the range of this given control, to the range of 0..1
         *
         * @param {number} value The value to normalize.
         * @returns {number} Normalized value in the range `[0.0, 1.0]`
         */
        parameterForValue(value) {
            if (this.virtual) {
                return value;
            } else {
                return engine.getParameterForValue(this.group, this.name, value);
            }
        }

        /**
         * Get the control's value normalized to a range of `0`..`1`.
         *
         * @returns {number} Value of the control normalized to the range of `0`..`1`
         */
        getParameter() {
            if (this.virtual) {
                return this.__virtual.getValue();
            } else {
                return engine.getParameter(this.group, this.name);
            }
        }

        /**
         * Set the control's value with a normalized range of `0`..`1`.
         *
         * @param {number} newValue Value to be set, normalized to a range of `0`..`1`
         * @returns {void}
         */
        setParameter(newValue) {
            if (this.virtual) {
                if (controls.debug.virtualControls) {
                    console.debug(`[Virtual Control] ${this.name} set to ${newValue} via setParameter`);
                }
                this.__virtual.setValue(newValue);
            } else {
                engine.setParameter(this.group, this.name, newValue);
            }
        }
    }

    Control.prototype[sym.isControl] = /** @type {const} */(true);
    Control.prototype.interactionType = undefined;
    Control.prototype.valueType = undefined;
    Control.prototype.valueUnit = undefined;
    Control.prototype.possibleValues = undefined;
    Control.prototype.min = undefined;
    Control.prototype.max = undefined;
    Control.prototype.unbuffered = false;

    /////////////////////////////////////////////////////////////////
    // Read/Write Controls //////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    const toggleValues = /** @type {const} */({
        off: 0,
        on: 1,
    });

    /** @augments Control<0 | 1, boolean> */
    class ToggleControl extends Control {
        /**
         * Invert the behavior of this toggle control.
         *
         * @returns {ToggleControl}
         */
        inverted() {
            return new InvertedToggleControl(this);
        }

        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to `on` when triggered.
         *
         * Also aliased as {@link enable}.
         */
        get on() {
            return new TriggerAction(this, 1);
        }

        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to `on` when triggered.
         *
         * Alias for {@link on}.
         */
        get enable() {
            return new TriggerAction(this, 1);
        }

        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to `off` when triggered.
         *
         * Also aliased as {@link disable}.
         */
        get off() {
            return new TriggerAction(this, 0);
        }

        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to `off` when triggered.
         *
         * Alias for {@link off}.
         */
        get disable() {
            return new TriggerAction(this, 0);
        }

        /**
         * Returns a new {@link TriggerAction} that toggles this {@link Control}
         * between `on` and `off` when triggered.
         */
        get toggle() {
            return new TriggerAction(this, [0, 1]);
        }

        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to the specified value when triggered.
         *
         * @param {boolean | 0 | 1 | 'on' | 'off' | 'enabled' | 'disabled'} valueToSet
         * @returns {TriggerAction}
         */
        setTo(valueToSet) {
            return new TriggerAction(this, this.fromRepr(valueToSet));
        }

        __call() {
            return this.now();
        }

        now() {
            this.value.set(1);
            this.value.set(0);
        }

        /**
         * Set the control's value.
         *
         * @param {boolean | 0 | 1 | 'on' | 'off' | 'enabled' | 'disabled'} newValue
         * @returns {void}
         */
        set(newValue) {
            this.setValue(/** @type {any} */(this.fromRepr(newValue)));
        }

        /**
         * @param {number} value
         * @returns {boolean}
         */
        toRepr(value) {
            return value > 0;
        }

        /**
         * @param {boolean | 0 | 1 | 'on' | 'off' | 'enabled' | 'disabled'} value
         * @returns {0 | 1}
         */
        fromRepr(value) {
            if (typeof value === 'number') {
                return value;
            } else if (typeof value === 'boolean') {
                return value ? 1 : 0
            } else if (typeof value === 'string') {
                if (value === 'on' || value === 'enabled') {
                    return 1;
                } else if (value === 'off' || value === 'disabled') {
                    return 0;
                } else {
                    throw new Error(`Invalid value passed to ToggleControl.fromRepr: ${value}`);
                }
            } else {
                return value;
            }
        }
    }

    ToggleControl.prototype.valueType = ValueType.boolean;

    class InvertedToggleControl extends ToggleControl {
        /**
         * @param {ToggleControl} underlyingControl
         */
        constructor(underlyingControl) {
            super(undefined, undefined);
            this.group = underlyingControl.group;
            this.name = underlyingControl.name;
            this.underlyingControl = underlyingControl;
        }

        toString() {
            return `Inverted[${this.underlyingControl}]`;
        }

        /**
         * Invert the behavior of this toggle control.
         *
         * @returns {ToggleControl}
         */
        inverted() {
            return this.underlyingControl;
        }

        /** @returns {0 | 1} */
        getValue() {
            return this.underlyingControl.getValue() > 0 ? 0 : 1;
        }

        /** @param {0 | 1} newValue */
        setValue(newValue) {
            return newValue > 0 ? this.underlyingControl.setValue(0) : this.underlyingControl.setValue(1);
        }

        /** @returns {number} */
        getParameter() {
            return this.underlyingControl.getParameter() > 0 ? 0 : 1;
        }

        /** @param {number} newValue */
        setParameter(newValue) {
            return newValue > 0 ? this.underlyingControl.setParameter(0) : this.underlyingControl.setParameter(1);
        }

        /**
         * @param {number} value
         * @returns {number}
         */
        parameterForValue(value) {
            return value;
        }
    }

    /** @type {typeof InteractionType.toggle | typeof InteractionType.toggleOrHold | typeof InteractionType.pressOrLatch} */
    ToggleControl.prototype.interactionType = InteractionType.toggle;
    ToggleControl.prototype.valueType = ValueType.boolean;

    /**
     * A power window style control (i.e. press shortly to toggle on, hold to enable temporarily).
     *
     * This is basically a hybrid between {@link ToggleControl} (for short presses)
     * and {@link HoldAction} for long presses. The underlying engine control
     * behaves the same as for {@link ToggleControl}, with the UI handling
     * the difference between short vs. long presses.
     *
     */
    class PowerWindowToggleControl extends ToggleControl {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            super(group, name);
        }
    }

    PowerWindowToggleControl.prototype.interactionType = InteractionType.toggleOrHold;

    /**
     * A long-press latching control (i.e. press shortly to enable temporarily, press longer to enable permanently).
     *
     * This is basically a hybrid between {@link ToggleControl} (for long presses)
     * and {@link HoldAction} for short presses. The underlying engine control
     * behaves the same as for {@link ToggleControl}, with the UI handling
     * the difference between short vs. long presses.
     */
    class LongPressLatchingToggleControl extends ToggleControl {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            super(group, name);
        }
    }

    LongPressLatchingToggleControl.prototype.interactionType = InteractionType.pressOrLatch;

    /**
     * A read-write control with a discrete set of possible values.
     *
     * Base class for {@link DiscreteControl} and {@link OrientationControl}.
     *
     * @template {Readonly<Record<string, number>>} const ValueMap
     * @augments Control<Values<ValueMap>, (Keys<ValueMap> & string) |number>
     */
    class BaseDiscreteControl extends Control {
        /**
         * @param {string} group
         * @param {string} name
         * @param {ValueMap} values
         */
        constructor(group, name, values) {
            super(group, name);

            if (typeof values !== "undefined") {
                this.possibleValues = /** @type {Readonly<Record<string, Values<ValueMap>>>} */(/** @type {any} */(values));
            }
        }

        /**
         * @param {number} value
         * @returns {(Keys<ValueMap> & string) | number}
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
         * @param {(Keys<ValueMap> & string) | number} value
         * @returns {number & Values<ValueMap>}
         */
        fromRepr(value) {
            if (typeof value === "number") {
                return /** @type {Values<ValueMap>} */(value);
            } else if (typeof value === "string" && this.possibleValues !== undefined && value in this.possibleValues) {
                return /** @type {number & Values<ValueMap>} */(this.possibleValues[value]);
            } else {
                return /** @type {any} */(value);
            }
        }
    }

    /** @type {typeof InteractionType.discrete | typeof InteractionType.cycle} */
    BaseDiscreteControl.prototype.interactionType = InteractionType.discrete;
    BaseDiscreteControl.prototype.valueType = ValueType.enum;

    /**
     * A read-write control with a discrete set of possible values.
     *
     * @see {@link ToggleControl} for writable boolean values
     * @see {@link ToggleIndicator} for readonly boolean values
     * @see {@link DiscreteIndicator} for readonly enum values
     * @see {@link CyclicControl} if the values should be cycled through on interaction
     *
     * @template {Readonly<Record<string, number>>} const ValueMap
     * @augments BaseDiscreteControl<ValueMap>
     */
    class DiscreteControl extends BaseDiscreteControl {
        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to the specified value when triggered.
         *
         * @param {(Keys<ValueMap> & string) | number} valueToSet
         * @returns {TriggerAction}
         */
        setTo(valueToSet) {
            return new TriggerAction(this, this.fromRepr(valueToSet));
        }
    }

    /** @type {typeof InteractionType.discrete | typeof InteractionType.cycle} */
    DiscreteControl.prototype.interactionType = InteractionType.discrete;
    DiscreteControl.prototype.valueType = ValueType.enum;

    /**
     * A control with a discrete set of possible values that can be cycled through.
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

    CyclicControl.prototype.interactionType = InteractionType.cycle;
    CyclicControl.prototype.valueType = ValueType.enum;

    /**
     * A control that represents a musical key.
     *
     * @see {@link KeyIndicator} for readonly key values
     * @augments Control<number, MusicalKey>
     */
    class KeyControl extends Control {
        /**
         * @returns {MusicalKey}
         * @override
         */
        get() {
            return MusicalKey.from(this.getValue());
        }

        /**
         * @param {number | MusicalKey} newValue
         * @returns {void}
         * @override
         */
        set(newValue) {
            if (typeof newValue === 'number') {
                this.setValue(newValue);
            } else {
                this.setValue(newValue.index);
            }
        }
    }

    KeyControl.prototype.interactionType = InteractionType.discrete;
    KeyControl.prototype.valueType = ValueType.enum;

    /**
     * A read-write {@link Control} that represents a float or integer number.
     *
     * Base class for {@link IntegerControl} and {@link FloatControl}.
     *
     * @see {@link NumericIndicator} for the read-only variant corresponding to {@link NumericControl}
     * @see {@link IntegerControl} and its subtypes for representing integer controls
     * @see {@link FloatControl} and its subtypes for representing floating point controls
     *
     * @template {ValueType | ShortUnit | ParameterTypeSpec | ParameterTypeMetadata | undefined} Parameter
     * @augments Control<number, number | (Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : never)>
     */
    class NumericControl extends Control {
        /**
         * @param {string} group
         * @param {string} name
         * @param {Parameter} [unitOrType=undefined]
         * @param {number | undefined} [min=undefined]
         * @param {number | undefined} [max=undefined]
         */
        constructor(group, name, unitOrType, min, max) {
            super(group, name);
            this.__setUnitOrType(unitOrType);

            // Allow the properties below to be set via the prototype
            // by passing in undefined for each property that should
            // be inherited from the prototype.
            if (min !== undefined) { this.min = min; }
            if (max !== undefined) { this.max = max; }
            if (unitOrType !== undefined) {
                /** @type {ParameterType<Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : number, number> | undefined} */
                this.parameterType = /** @type {any} */(ParameterType.tryResolve(unitOrType));
            }
        }

        /**
         * @param {number} value
         * @returns {number | (Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : never)}
         */
        toRepr(value) {
            return value;
        }

        /**
         * @param {number | (Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : never)} value
         * @returns {number}
         */
        fromRepr(value) {
            if (typeof value === 'number') {
                return value;
            } else if (this.parameterType !== undefined) {
                return this.parameterType.from(value);
            } else {
                return /** @type {any} */(value);
            }
        }
    }

    /** @type {typeof InteractionType.continuous} */
    NumericControl.prototype.interactionType = InteractionType.continuous;

    /** @type {typeof ValueType.float | typeof ValueType.integer} */
    NumericControl.prototype.valueType = undefined;

    /**
     * A read-write {@link Control} that represents an integer value.
     *
     * @see {@link IntegerControl} for a readonly integer values
     *
     * @template {ValueType | ShortUnit | ParameterTypeSpec | ParameterTypeMetadata | undefined} Parameter
     * @augments NumericControl<Parameter>
     */
    class IntegerControl extends NumericControl {
    }

    /** @type {typeof ValueType.integer} */
    IntegerControl.prototype.valueType = ValueType.integer;

    /**
     * @template {ValueType | ShortUnit | ParameterTypeSpec | ParameterTypeMetadata | undefined} Parameter
     * @augments IntegerControl<Parameter>
     */
    class SelectorControl extends IntegerControl {
    }

    /**
     * A read-write {@link Control} that represents a float value.
     *
     * @see {@link FloatIndicator} for a readonly float values
     * @see {@link FloatControlGroup} for writable float values with auxiliary actions (for "`ControlPotMeter`" controls)
     *
     * @template {ValueType | ShortUnit | ParameterTypeSpec | ParameterTypeMetadata | undefined} Parameter
     * @augments NumericControl<Parameter>
     */
    class FloatControl extends NumericControl {
    }

    /** @type {typeof InteractionType.float} */
    FloatControl.prototype.valueType = ValueType.float;

    /**
     * @augments FloatControl<ParameterType.Float>
     */
    class PercentControl extends FloatControl {
        /**
         * @param {string} group
         * @param {string} name
         * @param {number | undefined} [min=undefined]
         * @param {number | undefined} [max=undefined]
         */
        constructor(group, name, min, max) {
            super(group, name, undefined, min, max);
        }
    }

    PercentControl.prototype.parameterType = ParameterType.resolve(ParameterType.Float);

    /**
     * A read-write floating-point {@link Control} that offers a set of auxiliary actions for changing the controls value.
     *
     * Use this to map float-valued `ControlPotMeter` Mixxx engine controls.
     *
     * @template {ValueType | ShortUnit | ParameterTypeSpec | ParameterTypeMetadata | undefined} Parameter
     * @augments FloatControl<Parameter>
     */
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

    /**
     * A percent-valued {@link Control} that offers a set of auxiliary actions for changing the controls value.
     *
     * Use this to map percent-valued `ControlPotMeter` Mixxx engine controls.
     *
     * @see {@link PercentIndicator} for readonly percent values
     */
    class PercentControlGroup extends PercentControl {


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

    /** @type {typeof Unit.percent} */
    PercentControlGroup.prototype.valueUnit = Unit.percent;
    PercentControlGroup.prototype.min = 0.0;
    PercentControlGroup.prototype.max = 1.0;

    const orientationValues = /** @type {const} */({
        left: 0,
        center: 1,
        right: 2,
    });

    /** @augments BaseDiscreteControl<typeof orientationValues> */
    class OrientationControl extends BaseDiscreteControl {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            super(group, name, undefined);
        }
    }

    OrientationControl.prototype.valueType = ValueType.enum;
    OrientationControl.prototype.possibleValues = orientationValues;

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

    /**
     * @augments FloatControl<typeof BeatSize.Any>
     */
    class BeatSizeControlGroup extends FloatControl {
        /**
         * @param {string} group
         * @param {string} name
         * @param {Partial<Pick<BeatSizeControlGroup, "double" | "halve" | "scale">>} options
         */
        constructor(group, name, options) {
            super(group, name);

            /** @type {ToggleAction} */
            this.double = options.double ?? (() => {
                const action = new ToggleAction(VIRTUAL_GROUP, `${name}_double`);
                action.onChange(value => {
                    if (value > 0) {
                        this.setValue(this.getValue() * 2);
                    }
                });
                return action;
            })();

            /** @type {ToggleAction} */
            this.halve = options.halve ?? (() => {
                const action = new ToggleAction(VIRTUAL_GROUP, `${name}_halve`);
                action.onChange(value => {
                    if (value > 0) {
                        this.setValue(this.getValue() * 2);
                    }
                });
                return action;
            })();

            /** @type {FloatAction} */
            this.scale = options.scale ?? (() => {
                const action = new FloatAction(VIRTUAL_GROUP, `${name}_scale`);
                action.onChange(value => {
                    this.setValue(this.getValue() * value);
                });
                return action;
            })();

        }
    }

    /////////////////////////////////////////////////////////////////
    // Indicators (Read-Only Controls) //////////////////////////////
    /////////////////////////////////////////////////////////////////

    /**
     * Indicators are read-only controls that provide status information.
     *
     * @template {number} [T=number]
     * @template [R=T]
     * @augments Control<T, R>
     *
     * @see {@link IntegerIndicator} for integer values
     * @see {@link CountIndicator} for integer counts
     * @see {@link FloatIndicator} for floating-point values
     * @see {@link PercentIndicator} for percentage values
     * @see {@link ToggleIndicator} for boolean values
     * @see {@link DiscreteIndicator} for enum values
     */
    class Indicator extends Control {
    }

    /** @type {typeof InteractionType.indicator} */
    Indicator.prototype.interactionType = InteractionType.indicator;

    /////////////////////////
    // Discrete Indicators //
    /////////////////////////

    /**
     * An indicator with a discrete set of possible values.
     *
     * @template {Record<string, number>} const ValueMap
     * @template {number} [T=any]
     * @template [R=any]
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
            this.possibleValues = /** @type {Record<String, T>} */(/** @type {any} */(values));
        }
    }

    /** @type {typeof ValueType.enum | typeof ValueType.boolean} */
    BaseDiscreteIndicator.prototype.valueType = ValueType.enum;

    /**
     * An indicator with a discrete set of possible values.
     *
     * @template {Record<string, number>} const ValueMap
     * @augments BaseDiscreteIndicator<ValueMap, Values<ValueMap>, (Keys<ValueMap> & string) | number>
     */
    class DiscreteIndicator extends BaseDiscreteIndicator {
        /**
         * @param {number} value
         * @returns {(Keys<ValueMap> & string) | number}
         */
        toRepr(value) {
            throw new Error("Not implemented");
        }

        /**
         * @param {(Keys<ValueMap> & string) | number} value
         * @returns {number & Values<ValueMap>}
         */
        fromRepr(value) {
            throw new Error("Not implemented");
        }
    }

    /** @type {typeof ValueType.enum} */
    DiscreteIndicator.prototype.valueType = ValueType.enum;
    DiscreteIndicator.prototype.toRepr = DiscreteControl.prototype.toRepr;
    DiscreteIndicator.prototype.fromRepr = DiscreteControl.prototype.fromRepr;

    /**
     * An indicator with two possible values (0=off or 1=on).
     *
     * @augments BaseDiscreteIndicator<typeof toggleValues, 0 | 1, boolean>
     */
    class ToggleIndicator extends BaseDiscreteIndicator {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            super(group, name, toggleValues);
        }

        /**
         * Invert the behavior of this toggle indicator.
         *
         * @returns {ToggleIndicator}
         */
        inverted() {
            return new InvertedToggleIndicator(this);
        }
    }

    /** @type {typeof ValueType.boolean} */
    ToggleIndicator.prototype.valueType = ValueType.boolean;
    ToggleIndicator.prototype.toRepr = ToggleControl.prototype.toRepr;
    ToggleIndicator.prototype.fromRepr = ToggleControl.prototype.fromRepr;

    class InvertedToggleIndicator extends ToggleIndicator {
        /**
         * @param {ToggleIndicator} underlyingControl
         */
        constructor(underlyingControl) {
            super(undefined, undefined);
            this.group = underlyingControl.group;
            this.name = underlyingControl.name;
            this.underlyingControl = underlyingControl;
        }

        toString() {
            return `Inverted[${this.underlyingControl}]`;
        }

        /**
         * Invert the behavior of this toggle indicator.
         *
         * @returns {ToggleIndicator}
         */
        inverted() {
            return this.underlyingControl;
        }

        /** @returns {0 | 1} */
        getValue() {
            return this.underlyingControl.getValue() > 0 ? 0 : 1;
        }

        /** @param {0 | 1} newValue */
        setValue(newValue) {
            return newValue > 0 ? this.underlyingControl.setValue(0) : this.underlyingControl.setValue(1);
        }

        /** @returns {number} */
        getParameter() {
            return this.underlyingControl.getParameter() > 0 ? 0 : 1;
        }

        /** @param {number} newValue */
        setParameter(newValue) {
            return newValue > 0 ? this.underlyingControl.setParameter(0) : this.underlyingControl.setParameter(1);
        }

        /**
         * @param {number} value
         * @returns {number}
         */
        parameterForValue(value) {
            return value;
        }
    }

    ////////////////////////////
    // Musical Key Indicators //
    ////////////////////////////

    /**
     * An indicator that represents a musical key.
     *
     * @augments Indicator<number, MusicalKey>
     */
    class KeyIndicator extends Indicator {
        /**
         * @returns {MusicalKey}
         * @override
         */
        get() {
            return MusicalKey.from(this.getValue());
        }

        /**
         * @param {number | MusicalKey} newValue
         * @returns {void}
         * @override
         */
        set(newValue) {
            if (typeof newValue === 'number') {
                this.setValue(newValue);
            } else {
                this.setValue(newValue.index);
            }
        }
    }

    KeyIndicator.prototype.valueType = ValueType.enum;
    // KeyIndicator.prototype.valueUnit = Unit.key;

    //////////////////////////
    // Numerical Indicators //
    //////////////////////////

    /**
     * A readonly {@link Control} that represents a float or integer number.
     *
     * Base class for {@link IntegerIndicator} and {@link FloatIndicator}.
     *
     * @augments Indicator<number, number>
     */
    class NumericIndicator extends Indicator {
        /**
         * @param {string} group
         * @param {string} name
         * @param {ValueType | ShortUnit | ParameterTypeSpec} [unitOrType=undefined]
         * @param {number | undefined} [min=undefined]
         * @param {number | undefined} [max=undefined]
         */
        constructor(group, name, unitOrType, min, max) {
            super(group, name);
            this.__setUnitOrType(unitOrType);

            if (min !== undefined) {
                /**
                 * Minimum value of this control.
                 *
                 * @type {number | undefined}
                 */
                this.min = min;
            }

            if (max !== undefined) {
                /**
                 * Maximum value of this control.
                 *
                 * @type {number | undefined}
                 */
                this.max = max;
            }

            /**
             * The underlying type of this control's values.
             *
             * @type {typeof ValueType.integer | typeof ValueType.float}
             */
            this.valueType;
        }
    }

    ////////////////////////////////////
    // Numerical Indicators: Integers //
    ////////////////////////////////////

    /**
     * A readonly {@link Control} that returns integers.
     *
     * @see {@link CountIndicator} for the special case of readonly integer counts
     * @see {@link IntegerControl} for writable integer values
     */
    class IntegerIndicator extends NumericIndicator {
    }

    IntegerIndicator.prototype.valueType = ValueType.integer;

    /**
     * A readonly {@link Control} that represents an integer count,
     * e.g. the number of available decks or effect types, the number
     * of defined hotcues or the number of track stems.
     */
    class CountIndicator extends IntegerIndicator {
    }

    CountIndicator.prototype.valueType = ValueType.integer;
    CountIndicator.prototype.valueUnit = Unit.count;
    CountIndicator.prototype.min = 0;
    CountIndicator.prototype.max = +Infinity;

    //////////////////////////////////
    // Numerical Indicators: Floats //
    //////////////////////////////////

    /**
     * A readonly {@link Control} that returns floating-point numbers.
     *
     * @see {@link PercentIndicator} for readonly percent values
     * @see {@link FloatControl} / {@link FloatControlGroup} for writable float values
     * @see {@link PercentControl} / {@link PercentControlGroup} for writable percent values
     */
    class FloatIndicator extends NumericIndicator {
    }

    FloatIndicator.prototype.valueType = ValueType.float;

    /**
     * A {@link FloatIndicator} (and thus, a readonly {@link Control})
     * that represents a percent value.
     *
     * @see {@link PercentControl} / {@link PercentControlGroup} for writable percent values
     */
    class PercentIndicator extends FloatIndicator {
        /**
         * @param {string} group
         * @param {string} name
         * @param {number | undefined} [min=0.0]
         * @param {number | undefined} [max=1.0]
         */
        constructor(group, name, min, max) {
            super(group, name, undefined, min, max);
        }
    }

    PercentIndicator.prototype.valueType = ValueType.float;
    PercentIndicator.prototype.valueUnit = Unit.percent;
    PercentIndicator.prototype.min = 0;
    PercentIndicator.prototype.max = 1.0;

    /////////////////////////////////////////////////////////////////
    // Actions
    /////////////////////////////////////////////////////////////////

    /**
     * Actions are edge-triggered controls (like play, pause, eject)
     * that perform a side-effect while (for {@link HoldAction}) /
     * when (for everything else) they are set to a non-zero value.
     *
     * Behaviorwise, this means that they are automatically reset to zero
     * once a user (or script) stops interacting with them.
     * This is opposed to normal controls that should usually keep
     * their value after a user (or script) stops interacting with them.
     *
     * For example, a controller button bound to a {@link ToggleAction}
     * should trigger the associated action every time it is pressed,
     * while a controller bound to a {@link ToggleControl} should toggle
     * the value from `on` to `off` (and vice versa) every time it is
     * pressed.
     *
     * @template {number} [T=any]
     * @template [R=any]
     * @augments Control<T, R>
     */
    class Action extends Control {
    }

    /** @type {typeof InteractionType.press | typeof InteractionType.parameterizedPress | typeof InteractionType.hold | typeof InteractionType.encoder | typeof InteractionType.sizedEncoder | undefined} */
    Action.prototype.interactionType = undefined;

    /** @typedef {InstanceType<typeof TriggerAction>} TriggerAction */
    const TriggerAction = AsCallableConstructor(class TriggerAction extends Action {
        /**
         * @param {Control} underlyingControl
         * @param {number | [number, number] | 'on' | 'off' | 'toggle'} valueToSet The value to set the underlying control to on the rising resp. falling edge.
         * @param {boolean} [risingEdge=true] Whether to trigger this action on a rising (`true`) or falling edge (`false`).
         */
        constructor(underlyingControl, valueToSet, risingEdge) {
            super(undefined, undefined);
            this.group = underlyingControl.group;
            this.name = underlyingControl.name;
            this.underlyingControl = underlyingControl;

            /** @type {number | [number, number]} */
            this.valueToSet;

            if (typeof valueToSet === 'number') {
                this.valueToSet = valueToSet;
            } else if (Array.isArray(valueToSet)) {
                this.valueToSet = valueToSet;
            } else if (valueToSet === 'on') {
                this.valueToSet = 1;
            } else if (valueToSet === 'off') {
                this.valueToSet = 0;
            } else if (valueToSet === 'toggle') {
                this.valueToSet = [0, 1]; // Special value to indicate toggle behavior
            } else {
                throw new Error(`Invalid valueToSet: ${valueToSet}`);
            }

            this.risingEdge = risingEdge ?? true;
        }

        toString() {
            return `Trigger[${this.underlyingControl}]`;
        }

        /**
         * @param {(value: 0 | 1) => void} callback Function to be called when the control's value changes
         * @returns {ScriptConnection}
         * @override
         */
        onChange(callback) {
            return this.underlyingControl.onChange((value) => {
                const valueOn = typeof this.valueToSet === 'number' ? this.valueToSet : this.valueToSet[1];
                const myValue = value == valueOn ? 1 : 0;
                return callback(myValue);
            });
        }

        /** @returns {0 | 1} */
        getValue() {
            const valueOn = typeof this.valueToSet === 'number' ? this.valueToSet : this.valueToSet[1];
            return this.underlyingControl.getValue() == valueOn ? 1 : 0;
        }

        /** @param {0 | 1} newValue */
        setValue(newValue) {
            // Only trigger on a rising resp. falling edge, depending on the configuration
            if ((newValue > 0) === this.risingEdge) {
                if (typeof this.valueToSet === 'number') {
                    // Option 1: Set to fixed value
                    this.underlyingControl.setValue(this.valueToSet);
                } else {
                    // Option 2: Toggle between two values
                    const [value1, value2] = this.valueToSet;
                    const currentValue = this.underlyingControl.getValue();
                    this.underlyingControl.setValue(currentValue === value2 ? value1 : value2);
                }
            }
        }

        /** @returns {number} */
        getParameter() {
            return this.getValue();
        }

        /** @param {number} newValue */
        setParameter(newValue) {
            return this.setValue(/** @type {0 | 1} */(newValue));
        }

        /**
         * @param {number} value
         * @returns {number}
         */
        parameterForValue(value) {
            return value;
        }

        //
        // Call Signature
        //

        __call() {
            this.now();
        }

        now() {
            this.setValue(1);
            this.setValue(0);
        }

        //
        // Transformations
        //

        /**
         * Trigger on a rising resp. falling edge.
         *
         * @group Transformations
         * @param {'rising' | 'falling' | 'pressed' | 'released'} edge When to trigger this action.
         * @returns {TriggerAction}
         */
        when(edge) {
            /** @type {boolean} */
            let risingEdge;
            if (edge === 'rising' || edge === 'pressed') {
                risingEdge = true;
            } else if (edge === 'falling' || edge === 'released') {
                risingEdge = false;
            } else {
                throw new Error(`Invalid edge type: ${edge}`);
            }

            if (risingEdge === this.risingEdge) {
                return this;
            } else {
                return new TriggerAction(this.underlyingControl, this.valueToSet, risingEdge);
            }
        }

        /**
         * Trigger on a rising edge.
         *
         * @group Transformations
         * @returns {TriggerAction}
         */
        whenPressed() {
            return this.when('pressed');
        }

        /**
         * Trigger on a falling edge.
         *
         * @group Transformations
         * @returns {TriggerAction}
         */
        whenReleased() {
            return this.when('released');
        }
    });

    /**
     * @borrows ToggleControl.on as on
     * @augments Action<0 | 1, boolean>
     */
    const ToggleAction_ = class ToggleAction extends Action {
        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to `on` when triggered.
         *
         * Also aliased as {@link enable}.
         */
        get on() {
            return new TriggerAction(this, 1);
        }

        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to `on` when triggered.
         *
         * Alias for {@link on}.
         */
        get enable() {
            return new TriggerAction(this, 1);
        }

        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to `off` when triggered.
         *
         * Also aliased as {@link disable}.
         */
        get off() {
            return new TriggerAction(this, 0);
        }

        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to `off` when triggered.
         *
         * Alias for {@link off}.
         */
        get disable() {
            return new TriggerAction(this, 0);
        }

        /**
         * Returns a new {@link TriggerAction} that toggles this {@link Control}
         * between `on` and `off` when triggered.
         */
        get toggle() {
            return new TriggerAction(this, [0, 1]);
        }

        /**
         * Trigger this action by setting the underlying control to 1,
         * and then back to 0 again.
         */
        __call() {
            this.now();
        }

        /**
         * Trigger this action by setting the underlying control to 1,
         * and then back to 0 again.
         */
        now() {
            this.value.set(1);
            this.value.set(0);
        }
    }

    ToggleAction_.prototype.interactionType = InteractionType.press;
    ToggleAction_.prototype.valueType = ValueType.boolean;
    ToggleAction_.prototype.possibleValues = toggleValues;
    ToggleAction_.prototype.set = ToggleControl.prototype.set;
    ToggleAction_.prototype.fromRepr = ToggleControl.prototype.fromRepr;
    ToggleAction_.prototype.toRepr = ToggleControl.prototype.toRepr;
    ToggleAction_.prototype.setTo = ToggleControl.prototype.setTo;

    /**
     * An edge-triggered parameterless {@link Action} that does something
     * when pressed, e.g. play, pause, eject.
     *
     * See {@link HoldAction} instead for level-triggered parameterless actions.
     *
     * @typedef {InstanceType<typeof ToggleAction>} ToggleAction
     */
    const ToggleAction = AsCallableConstructor(ToggleAction_);

    /**
     * A level-triggered parameterless {@link Action} that does something
     * while being held down, e.g. fast-forward, fast-rewind, pitch bend up / down.
     *
     * @see {@link ToggleAction} for edge-triggered parameterless actions
     * @augments Action<0 | 1, boolean>
     */
    class HoldAction extends Action {
        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to `on` when triggered.
         *
         * Also aliased as {@link enable}.
         */
        get on() {
            return new TriggerAction(this, 1);
        }

        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to `on` when triggered.
         *
         * Alias for {@link on}.
         */
        get enable() {
            return new TriggerAction(this, 1);
        }

        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to `off` when triggered.
         *
         * Also aliased as {@link disable}.
         */
        get off() {
            return new TriggerAction(this, 0);
        }

        /**
         * Returns a new {@link TriggerAction} that sets this {@link Control}
         * to `off` when triggered.
         *
         * Alias for {@link off}.
         */
        get disable() {
            return new TriggerAction(this, 0);
        }

        /**
         * Returns a new {@link TriggerAction} that toggles this {@link Control}
         * between `on` and `off` when triggered.
         */
        get toggle() {
            return new TriggerAction(this, [0, 1]);
        }
    }

    HoldAction.prototype.interactionType = InteractionType.hold;
    HoldAction.prototype.valueType = ValueType.boolean;
    HoldAction.prototype.possibleValues = toggleValues;
    HoldAction.prototype.set = ToggleControl.prototype.set;
    HoldAction.prototype.fromRepr = ToggleControl.prototype.fromRepr;
    HoldAction.prototype.toRepr = ToggleControl.prototype.toRepr;
    HoldAction.prototype.setTo = ToggleControl.prototype.setTo;

    /**
     * @template {ParameterTypeSpec} Parameter
     * @augments Action<number, number | (Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : never)>
     */
    const ParameterizedAction_ = class ParameterizedAction extends Action {
        /**
         * @param {string} group
         * @param {string} name
         * @param {Parameter} [unitOrType=undefined]
         */
        constructor(group, name, unitOrType) {
            super(group, name);
            this.__setUnitOrType(unitOrType)
            /** @type {ParameterType<Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : number, number> | undefined} */
            this.parameterType = /** @type {any} */(ParameterType.tryResolve(unitOrType));
        }

        /**
         * @param {number | (Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : never)} value
         */
        __call(value) {
            this.now(value);
        }

        /**
         * @param {number | (Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : never)} value
         */
        now(value) {
            this.set(value);
        }

        /**
         * Returns a {@link TriggerAction} that invokes this {@link ParameterizedAction}
         * with the specified parameter when triggered.
         *
         * @param {number | (Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : never)} value
         * @returns {TriggerAction}
         */
        defer(value) {
            return new TriggerAction(this, value);
        }

        /**
         * @param {number} value
         * @returns {number | (Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : never)}
         */
        toRepr(value) {
            return value;
        }

        /**
         * @param {number | (Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : never)} value
         * @returns {number}
         */
        fromRepr(value) {
            if (typeof value === 'number') {
                return value;
            } else if (this.parameterType !== undefined) {
                return this.parameterType.from(value);
            } else {
                return /** @type {any} */(value);
            }
        }
    }

    /** @type {typeof InteractionType.parameterizedPress | typeof InteractionType.encoder | typeof InteractionType.sizedEncoder} */
    ParameterizedAction_.prototype.interactionType = InteractionType.parameterizedPress;

    /**
     * @template {ParameterTypeSpec} Parameter
     * @typedef {InstanceType<typeof ParameterizedAction_<Parameter>>} ParameterizedAction
     */
    const ParameterizedAction = /** @type {new <Parameter extends ParameterTypeSpec>(group: string, name: string, parameter?: Parameter) => AsCallable<ParameterizedAction_<Parameter>>} */(/** @type {any} */(ParameterizedAction_));

    /**
     * @template {ParameterTypeSpec} Parameter
     * @augments ParameterizedAction<Parameter>
     */
    class IntegerAction extends ParameterizedAction { }

    /**
     * @template {ParameterTypeSpec} [Parameter=typeof ParameterType.Integer]
     * @augments IntegerAction<Parameter>
     */
    class EncoderAction extends IntegerAction {
        /**
         * Invert the behavior of this encoder control.
         *
         * @returns {EncoderAction<Parameter>}
         */
        inverted() {
            return new InvertedEncoderAction(this);
        }
    }

    /**
     * @template {ParameterTypeSpec} [Parameter=typeof ParameterType.Integer]
     * @augments EncoderAction<Parameter>
     */
    class SizedEncoderAction extends EncoderAction { }

    /**
     * @template {ParameterTypeSpec} [Parameter=typeof ParameterType.Integer]
     * @augments EncoderAction<Parameter>
     */
    class InvertedEncoderAction extends EncoderAction {
        /**
         * @param {EncoderAction<Parameter>} underlyingControl
         */
        constructor(underlyingControl) {
            super(undefined, undefined);
            this.group = underlyingControl.group;
            this.name = underlyingControl.name;
            this.interactionType = underlyingControl.interactionType;
            this.valueType = underlyingControl.valueType;
            this.valueUnit = underlyingControl.valueUnit;
            this.underlyingControl = underlyingControl;
        }

        toString() {
            return `Inverted[${this.underlyingControl}]`;
        }

        /**
         * @param {number} value
         * @returns {number | (Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : never)}
         */
        toRepr(value) {
            return this.underlyingControl.toRepr(value);
        }

        /**
         * @param {number | (Parameter extends ParameterTypeSpec ? ParameterType.From<ParameterType.Resolve<Parameter>> : never)} value
         * @returns {number}
         */
        fromRepr(value) {
            return this.underlyingControl.fromRepr(value);
        }

        /**
         * Invert the behavior of this encoder control.
         *
         * @returns {EncoderAction<Parameter>}
         */
        inverted() {
            return this.underlyingControl;
        }

        /** @returns {number} */
        getValue() {
            return -this.underlyingControl.getValue();
        }

        /** @param {number} newValue */
        setValue(newValue) {
            return this.underlyingControl.setValue(-newValue);
        }

        /** @returns {number} */
        getParameter() {
            return -this.underlyingControl.getParameter();
        }

        /** @param {number} newValue */
        setParameter(newValue) {
            return this.underlyingControl.setParameter(-newValue);
        }

        /**
         * @param {number} value
         * @returns {number}
         */
        parameterForValue(value) {
            return this.underlyingControl.parameterForValue(value);
        }
    }

    IntegerAction.prototype.parameterType = ParameterType.resolve(ParameterType.Integer);
    IntegerAction.prototype.valueType = ValueType.integer;
    IntegerAction.prototype.min = 0;
    IntegerAction.prototype.max = +Infinity;

    /** @type {typeof InteractionType.encoder | typeof InteractionType.sizedEncoder} */
    EncoderAction.prototype.interactionType = InteractionType.encoder;
    EncoderAction.prototype.min = -1;
    EncoderAction.prototype.max = +1;

    SizedEncoderAction.prototype.interactionType = InteractionType.sizedEncoder;
    SizedEncoderAction.prototype.min = -Infinity;
    SizedEncoderAction.prototype.max = +Infinity;

    /**
     * @template {ParameterTypeSpec} [Parameter=typeof ParameterType.Float]
     * @augments ParameterizedAction<Parameter>
     */
    class FloatAction extends ParameterizedAction { }

    /**
     * @augments FloatAction<typeof BeatSize.Any>
     */
    class BeatSizeAction extends FloatAction { }

    FloatAction.prototype.parameterType = ParameterType.resolve(ParameterType.Float);
    FloatAction.prototype.valueType = ValueType.float;

    BeatSizeAction.prototype.parameterType = ParameterType.resolve(BeatSize.Any);
    BeatSizeAction.prototype.valueUnit = Unit.beats;

    /////////////////////////////////////////////////////////////////
    // Control Groups
    /////////////////////////////////////////////////////////////////

    /**
     * @typedef {Control<any, any> | ControlGroup | Template<any, any>} ControlGroup.Item
     */
    /**
     * @template T
     * @typedef {T extends ControlGroup.Item ? T : never} ControlGroup.ItemOnly
     */
    /**
     * @template {Record<string, any>} T
     * @typedef {ControlGroup.ItemOnly<T[keyof T]>} ControlGroup.ItemType
     */
    /**
     * @template {Record<string, ControlGroup.Item | Function>} T
     * @typedef {ControlGroup<ControlGroup.ItemType<T>> & T} ControlGroup.From
     */
    /**
     * @template [ItemType=Control<any, any> | ControlGroup<any> | Template<any, any>]
     */
    class ControlGroup {
        /**
         * @param {string} [name]
         */
        constructor(name) {
            /** @type {any} */(this)[sym.name] = name;
        }

        /**
         * @returns {IterableIterator<{ key: string | number, item: ItemType }>}
         */
        *getChildren() {
            for (let key in this) {
                yield { key: key, item: /** @type {ItemType} */(/** @type {any} */(this[key])) };
            }
        }
    }

    ControlGroup.prototype[sym.isControlGroup] = /** @type {const} */(true);

    /**
     * @template {Record<string, ControlGroup.Item | Function>} Controls
     * @param {Controls} controls
     * @returns {ControlGroup.From<Controls>}
    */
    function Group(controls) {
        const newGroup = /** @type {ControlGroup.From<Controls>} */(new ControlGroup());
        for (const key in controls) {
            const control = controls[key];
            if (control instanceof Function) {
                Object.defineProperty(newGroup, key, {
                    value: control,
                    enumerable: false,
                });
            } else {
                newGroup[key] = /** @type {any} */(control);
                if (control instanceof Control || control instanceof ControlGroup) {
                    control[sym.name] = key;
                }
            }
        }
        return newGroup;
    }

    const ActionGroup = Group;


    /**
     * @template {Record<string, ControlGroup.Item | Function>} Controls
     * @param {(group: string) => Controls} factory
     * @returns {(group: string) => ControlGroup<ControlGroup.ItemType<Controls>> & Controls}
     */
    function SubGroup(factory) {
        return group => Group(factory(group));
    }

    /**
     * @template Index
     * @template {ControlGroup<any>} Group
     * @typedef {((index: Index) => Group) & { parameter: ParameterType<Index, any>; template: Group; }} Template
     */
    const Template_ = class Template extends Function {
    };
    Template_.prototype[sym.isTemplate] = true;
    const Template = Template_;

    /**
     * @template {Record<string, ControlGroup.Item | Function>} Controls
     * @template {ParameterTypeSpec} Parameter
     * @param {Parameter} parameter
     * @param {(index: ParameterType.To<Parameter>) => Controls} factory
     * @returns {Template<ParameterType.From<Parameter>, ControlGroup.From<Controls>>}
    */
    function GroupTemplate(parameter, factory) {
        /** @typedef {ControlGroup.From<Controls>} Group */
        const newGroup = /** @type {Group} */(new ControlGroup());
        const wrappedFactory = /** @type {Template<ParameterType.From<Parameter>, Group>} */(function (index) {
            const controls = factory(index);
            for (const key in controls) {
                controls[key][sym.name] = key;
            }
            return newGroup;
        });
        Object.setPrototypeOf(wrappedFactory, Template.prototype);
        wrappedFactory.parameter = ParameterType.resolve(parameter);
        wrappedFactory.template = newGroup;
        const templateControls = wrappedFactory(wrappedFactory.parameter.placeholder);
        for (const key in templateControls) {
            templateControls[key][sym.name] = key;
        }
        return wrappedFactory;
    }

    /**
     * @template {Record<string, ControlGroup.Item | Function>} Controls
     * @template {ParameterTypeSpec} Parameter
     * @param {Parameter} parameter
     * @param {(group: string, index: ParameterType.To<Parameter>) => Controls} factory
     * @returns {(group: string) => Template<ParameterType.From<Parameter>, ControlGroup.From<Controls>>}
    */
    function SubGroupTemplate(parameter, factory) {
        /** @typedef {ParameterType.To<Parameter>} Index */
        return group => GroupTemplate(parameter, (/** @type {Index} */ index) => factory(group, index));
    }

    /**
     * @template {ControlGroup} T
     * @overload
     * @param {(num: number) => T} factory
     * @param {false} isConstructor
     * @param {ParameterTypeSpec<number, number>} parameter
     * @returns {Template<number, T>}
     */
    /**
     * @template {ControlGroup} T
     * @overload
     * @param {new (num: number) => T} factory
     * @param {true} isConstructor
     * @param {ParameterTypeSpec<number, number>} [parameter=undefined]
     * @returns {Template<number, T>}
     */
    /**
     * @template {ControlGroup} T
     * @param {(new (num: number) => T) | ((num: number) => T)} factory
     * @param {boolean} [isConstructor=false]
     * @param {ParameterTypeSpec<number, number>} [parameter=undefined]
     * @returns {Template<number, T>}
     */
    function IndexedGroup(factory, isConstructor = false, parameter = undefined) {
        const wrappedFactory = /** @type {Template<number, T>} */(function (num) {
            // @ts-expect-error
            return isConstructor ? new factory(num) : factory(num);
        });
        Object.setPrototypeOf(wrappedFactory, Template.prototype);
        wrappedFactory.parameter = ParameterType.resolve(parameter ?? /** @type {any} */(factory).Number);
        wrappedFactory.template = wrappedFactory(/** @type {any} */(wrappedFactory.parameter.placeholder));
        return wrappedFactory;
    }

    /**
     * @typedef {object} DirectionNames
     * @property {'left' | 'up' | 'backward' | 'prev' | 'earlier'} backward Name of the action to move backward
     * @property {'right' | 'down' | 'forward' | 'next' | 'later'} forward Name of the action to move forward
     * @property {'move'} move Name of the action to move (without direction)
     */

    /**
     * @template {{
     *      up?: ToggleAction;
     *      left?: ToggleAction;
     *      earlier?: ToggleAction;
     *      backward?: ToggleAction;
     *      prev?: ToggleAction;
     *      down?: ToggleAction;
     *      right?: ToggleAction;
     *      later?: ToggleAction;
     *      forward?: ToggleAction;
     *      next?: ToggleAction;
     *      move?: EncoderAction | SizedEncoderAction;
     * }} Controls
     * @param {Controls} controls
     * @returns {ControlGroup.From<Controls>}
     */
    function DirectionalActions(controls) {
        return ActionGroup(controls);
    }

    /////////////////////////////////////////////////////////////////
    // Mixxx controls ///////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    // The following classes define the controls that are available
    // within Mixxx, and exposes them for easy use within controller
    // script files.

    /////////////////////////////////////////////////////////////////
    // Skin controls ////////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    /** @see {@link SkinControls} */
    const SKIN_GROUP = "[Skin]";

    /**
     * The [Skin] group contains controls that are used to selective show and hide parts of the graphical user interface of Mixxx to suit your needs.
     *
     * Use {@link RootControls.skin|controls.skin} to get an instance.
     */
    class SkinControls extends ControlGroup {
        constructor() {
            super("skin");

            /**
             * Toggle the display of the effect rack in the user interface.
             *
             * @since New in version 2.4.0: Replaces the deprecated `[EffectRack1],show` control.
             */
            this.showEffectRack = new ToggleControl(SKIN_GROUP, "show_effectrack");

            /**
             * Toggle the display of cover art in the library section of the user interface.
             *
             * @since New in version 2.4.0: Replaces the deprecated `[Library],show_coverart` control.
             */
            this.showLibraryCoverArt = new ToggleControl(SKIN_GROUP, "show_library_coverart");

            /**
             * Toggle maximized view of library section of the user interface.
             *
             * @since New in version 2.4.0: Replaces the deprecated [Master],maximize_library control.
             */
            this.showMaximizedLibrary = new ToggleControl(SKIN_GROUP, "show_maximized_library");

            /**
             * Toggle the display of sampler banks in the user interface.
             *
             * @since New in version 2.4.0: Replaces the deprecated `[Samplers],show_samplers` control.
             */
            this.showSamplers = new ToggleControl(SKIN_GROUP, "show_samplers");

            /**
             * Toggle the track stem control section.
             *
             * @since New in version 2.6.0.
             */
            this.showStemControls = new ToggleControl(SKIN_GROUP, "show_stem_controls");

            /**
             * Toggle the vinyl control section in the user interface.
             *
             * @feedback Vinyl controls are shown/hidden.
             * @since New in version 2.4.0: Replaces the deprecated `[VinylControl],show_vinylcontrol` control.
             */
            this.showVinylControl = new ToggleControl(SKIN_GROUP, "show_vinylcontrol");
        }

        /**
         * Get additional skin-specific controls.
         *
         * @template {"toggle"} [Type="toggle"]
         * @param {string} name
         * @param {Type} [type="toggle"]
         * @returns {{toggle: ToggleControl}[Type]}
         */
        get(name, type) {
            if (type === "toggle" || type === undefined) {
                return new ToggleControl(SKIN_GROUP, name);
            } else {
                throw new Error(`Invalid type value: ${type}`);
            }
        }
    }

    /////////////////////////////////////////////////////////////////
    // App controls /////////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    /**
     * The `[App]` group contains controls that do not belong to a specific channel, the mixer or the effects engine.
     *
     * Use {@link RootControls.app|controls.app} to get an instance.
     */
    class AppControls extends ControlGroup {
        constructor() {
            super('app');

            const APP_GROUP = '[App]';
            const SOUND_MANAGER_GROUP = '[SoundManager]';
            const MASTER_GROUP = '[Master]';
            const LIBRARY_GROUP = '[Library]';
            const CONTROLS_GROUP = '[Controls]';

            this.indicators = Group({
                /**
                 * Read only. Toggles between 0 and 1 every 250 milliseconds.
                 *
                 * This control may be used to implement a blinking LED in JavaScript and is
                 * guaranteed to light up at the same time as `[ChannelN],cue_indicator` and
                 * `[ChannelN],play_indicator` when these are blinking (depending
                 * on the currently chosen {@link MainCueControls.mode|cue mode}).
                 *
                 * @since New in version 2.4.0.
                 */
                '250ms': new ToggleIndicator(APP_GROUP, 'indicator_250ms'),

                /**
                 * Read only. Toggles between 0 and 1 every 500 milliseconds.
                 *
                 * This control may be used to implement a blinking LED in JavaScript and is
                 * guaranteed to light up at the same time as `[ChannelN],cue_indicator` and
                 * `[ChannelN],play_indicator` when these are blinking (depending
                 * on the currently chosen {@link MainCueControls.mode|cue mode}).
                 *
                 * @since New in version 2.4.0.
                 */
                '500ms': new ToggleIndicator(APP_GROUP, 'indicator_500ms'),
            });

            this.guiTick = Group({
                /**
                 * Read only. A throttled timer that provides the time elapsed in seconds since Mixxx was started.
                 *
                 * Only available when using the legacy GUI (not the QML interface).
                 *
                 * This control is updated at a rate of 20 Hz (every 50 milliseconds).
                 * It is the preferred timer for scripting animations in controller mappings
                 * (like VU meters or spinning animations) as it provides a smooth visual result
                 * without the performance overhead of `AppControls.guiTick.full`.
                 *
                 * @since New in version 2.4.0.
                 */
                '50ms': new FloatIndicator(APP_GROUP, 'gui_tick_50ms', Time.Seconds),

                /**
                 * Read only. A high-resolution timer that provides the elapsed time in seconds since Mixxx was started.
                 *
                 * Only available when using the legacy GUI (not the QML interface).
                 *
                 * This control is updated on every GUI tick, which corresponds to the waveform rendering
                 * frame rate. It is suitable for very smooth, high-framerate animations in scripts.
                 * However, for most use cases like VU meters, consider using `AppControls.guiTick["50ms"]`
                 * to improve performance by reducing the script execution rate.
                 *
                 * @since New in version 2.4.0.
                 */
                'full': new FloatIndicator(APP_GROUP, 'gui_tick_full_period_s', Time.Seconds),
            });

            /** Group. Playback-related application-wide settings. */
            this.playback = Group({
                /** Indicator. The current output sample rate (default: 44100 Hz). */
                sampleRate: new IntegerIndicator(APP_GROUP, 'sample_rate', Time.Samplerate),

                /** Control. The time-stretching engine that is being used. */
                keylockEngine: new DiscreteControl(APP_GROUP, 'keylock_engine', {
                    /** Use the Soundtouch time-stretching engine (lower quality but faster). */
                    soundtouch: 0,
                    /** Use the Rubberband time-stretching engine (better quality but slower). */
                    rubberband: 1,
                    /** Use the Rubberband R3 time-stretching engine (near hi-fi quality, slowest). */
                    rubberband_r3: 2,
                }),

                /** Control. Adjust the latency setting (sound buffer size) in milliseconds (default 64). */
                bufferSizeMs: new IntegerIndicator(APP_GROUP, 'output_latency_ms', Time.Milliseconds),

                /** Group. Microphone-related application-wide settings. */
                microphones: Group({
                    /** Control. Adjust the microphone latency compensation setting (given in milliseconds). */
                    latencyCompensation: new FloatControlGroup(MASTER_GROUP, 'microphoneLatencyCompensation', Time.Milliseconds),
                }),

                /** Indicator. The current status of the sound manager. */
                audioStatus: new DiscreteIndicator(SOUND_MANAGER_GROUP, 'status', {
                    /** Not connected to any audio inputs or outputs. */
                    disconnected: 0,
                    /** A connection to the audio inputs and outputs is currently being established. */
                    connecting: 1,
                    /** Sucessfully connected to all configured autio inputs and outputs. */
                    connected: 2,
                }),

                /** Indicators. Audio latency indicators. */
                audioLatency: Group({
                    /**
                     * Indicator. Indicates a buffer underflow or overflow. Resets after 500 ms.
                     *
                     * @since New in version 2.4.0: Replaces the deprecated [Master],audio_latency_overload control.
                     */
                    overload: new ToggleIndicator(APP_GROUP, 'audio_latency_overload'),

                    /**
                     * Indicator. Counts buffer over and under-flows, maximum one per 500 ms.
                     * The count is displayed in Preferences -> Sound Hardware.
                     *
                     * @since New in version 2.4.0: Replaces the deprecated [Master],audio_latency_overload_count control.
                     */
                    overloadCount: new IntegerIndicator(APP_GROUP, 'audio_latency_overload_count'),

                    /**
                     * Indicator. Reflects fraction of latency, given by the audio buffer size,
                     * spent for audio processing inside Mixxx. At value near 25 % there is a
                     * high risk of buffer underflows.
                     *
                     * @since New in version 2.4.0: Replaces the deprecated [Master],audio_latency_usage control.
                     */
                    usage: new PercentIndicator(APP_GROUP, 'audio_latency_usage', 0.0, 1.0),
                }),
            });

            this.appearance = Group({
                /** Control. How the remaining/elpased play time of tracks should be displayed. */
                durationDisplayMode: new CyclicControl(CONTROLS_GROUP, "ShowDurationRemaining", {
                    /** Show time elapsed since the start of the track. */
                    elapsed: 0,
                    /** Show time remaining until the end of the track. */
                    remaining: 1,
                    /** Show both relapsed and remaining time. */
                    elapsedAndRemaining: 2,
                }),

                /** Control. How the keys of tracks should be displayed in the UI. */
                keyNotation: new DiscreteControl(LIBRARY_GROUP, "key_notation", {
                    invalid: 0,
                    custom: 1,
                    openKey: 2,
                    lancelot: 3,
                    traditional: 4,
                    openKeyAndTraditional: 5,
                    lancelotAndTraditional: 6,
                    id3v2: 7,
                }),

                /** Control. How time durations should be displayed in the UI. */
                timeFormat: new DiscreteControl(CONTROLS_GROUP, "TimeFormat", {
                    traditional: 0,
                    traditionalCoarse: 1,
                    seconds: 2,
                    secondsLong: 3,
                    kiloSeconds: 4,
                    hectoSeconds: 5,
                }),

                /** Group. Control the size of the library font. */
                fontSize: Group({
                    /**
                     * Increase the size of the library font.
                     *
                     * If the row height is smaller than the font size, the larger of the two is used.
                     *
                     * @since New in version 2.0.0.
                     */
                    increment: new ToggleAction(LIBRARY_GROUP, 'font_size_increment'),

                    /**
                     * Decrease the size of the library font.
                     *
                     * @since New in version 2.0.0.
                     */
                    decrement: new ToggleAction(LIBRARY_GROUP, 'font_size_decrement'),

                    /**
                     * Increase or decrease the size of the library font.
                     *
                     * @since New in version 2.0.0.
                     */
                    change: new SizedEncoderAction(LIBRARY_GROUP, 'font_size_knob'),
                }),
            });

            /**
             * @param {string} name
             * @param {number} value
             * @returns {CountIndicator}
             */
            function newFixedIndicator(name, value) {
                const result = new CountIndicator(VIRTUAL_GROUP, "num_effect_racks");
                result.setValue(value);
                return result;
            }

            this.num = Group({
                /** Indicator. The number of auxiliary inputs that can be configured. */
                numAuxiliaries: new CountIndicator(APP_GROUP, 'num_auxiliaries'),

                /** Indicator. The number of decks currently enabled. */
                numDecks: new CountIndicator(APP_GROUP, 'num_decks'),

                /** Indicator. The number of preview decks currently enabled. */
                numPreviewDecks: new CountIndicator(APP_GROUP, 'num_preview_decks'),

                /** Indicator. The number of samplers currently enabled. */
                numSamplers: new CountIndicator(APP_GROUP, 'num_samplers'),

                /** Indicator. The number of microphone inputs that can be configured. */
                numMicrophones: new CountIndicator(APP_GROUP, 'num_microphones'),

                /** Indicator. The number of effect types that are available. */
                numEffectTypes: new CountIndicator(MASTER_GROUP, 'num_effectsavailable'),

                // The following settings logically belong here but are currently
                // not exposed as engine controls, so we simulate them using virtual
                // controls instead to allow for flexibility in the future.
                numMaxHotcues: newFixedIndicator("num_max_hotcues", 37), // TODO: Detect max hotcue count at runtime by checking which controls are present?
                numEffectRacks: newFixedIndicator("num_effect_racks", 2),
                numEffectUnitsPerRack: newFixedIndicator("num_effect_units_per_rack", 3),

                // numEffectSlotsPerUnit => See effectRack(...).effectUnit(...).numEffectSlots
                // numEffectParameterSlotsPerEffect => See effectRack(...).effectUnit(...).effect(...).maxParameterCount
                // numEffectButtonParameterSlotsPerEffect => See effectRack(...).effectUnit(...).maxButtonParameterCount
            });
        }
    }

    const appControls = new AppControls();

    /////////////////////////////////////////////////////////////////
    // Recording Controls ///////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    /**
     * The controls in the `[Recording]` group can be used to query
     * and control the recording of your mix.
     *
     * Use {@link RootControls.recording|controls.recording} to get an instance.
     */
    class RecordingControls extends ControlGroup {
        constructor() {
            super('recording');

            const RECORDING_GROUP = '[Recording]';

            /**
             * Indicator. Indicates whether Mixxx is currently recording.
             *
             * Note: Setting this from 0 directly to 2 via `engine.setValue`
             * produces a crash in Mixxx 2.5.0, and possibly later versions
             * as well.
             */
            this.status = new DiscreteIndicator(RECORDING_GROUP, 'status', {
                /** Recording is stopped. */
                disabled: 0,
                /** Recording is currently being initialized. */
                starting: 1,
                /** Recording is active. */
                active: 2,
            });

            /** Action. Turns recording on or off. */
            this.toggle = new ToggleAction(RECORDING_GROUP, 'toggle_recording');

            // TODO: Define a merged 'enabled' control that pulls the status
            // from [Recording],status and manipulates [Recording],toggle_recording
            // accordingly.
            // this.enabled = new ToggleControl(VIRTUAL, 'recording_enabled')
        }
    }

    /////////////////////////////////////////////////////////////////
    // Live Broadcasting Controls ///////////////////////////////////
    /////////////////////////////////////////////////////////////////

    /**
     * The `[Shoutcast]` group contains controls for broadcasting to a
     * Shoutcast/Icecast/... server.
     *
     * Use {@link RootControls.liveStreaming|controls.liveStreaming} to get an instance.
     */
    class BroadcastControls extends ControlGroup {
        constructor() {
            super('liveStreaming');

            const SHOUTCAST_GROUP = '[Shoutcast]';

            /**
             * Control. Whether live internet broadcasting is enabled.
             */
            this.enabled = new ToggleControl(SHOUTCAST_GROUP, 'enabled');

            /**
             * Indicator. Whether the broadcasting connection to the Shoutcast/Icecast/...
             * server(s) was successfully established.
             */
            this.status = new DiscreteIndicator(SHOUTCAST_GROUP, 'status', {
                /** Idle state, no error. */
                unconnected: 0,

                /** Currently connecting. Present for at most 30s before transitioning to another state. */
                connecting: 1,

                /** On Air: All broadcast connections are established. */
                connected: 2,

                /** Failure: No broadcast connections could be established, i.e. all connections failed. */
                failure: 3,

                /** Warning: At least one (but not all) broadcast connection(s) failed. */
                warning: 4,
            });
        }
    }

    /////////////////////////////////////////////////////////////////
    // Auto-DJ controls /////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    /**
     * The `[AutoDJ]` controls allow interacting with AutoDJ.
     *
     * Use {@link RootControls.autoDJ|controls.autoDJ} to get an instance
     */
    class AutoDJControls extends ControlGroup {
        constructor() {
            super('autoDJ');

            const AUTODJ_GROUP = '[AutoDJ]';

            /** Read/Write. Indicates whether Auto DJ is active (1) or inactive (0). */
            this.active = new ToggleControl(AUTODJ_GROUP, 'enabled');

            /** Action. Immediately trigger the transition to the next track in the Auto DJ queue. */
            this.fade = new ToggleAction(AUTODJ_GROUP, 'fade_now');

            /**
             * Control. The fade time between tracks in seconds.
             *
             * Positive values cause a crossfade of that duration,
             * negative values cause that many seconds of silence between tracks.
             *
             * @since New in version NEXT.
             */
            this.fadeTime = new FloatControlGroup(AUTODJ_GROUP, 'fade_time', Time.Seconds);

            /** Controls that interact with the Auto DJ queue. */
            this.queue = Group({
                /**
                 * Read only. Number of tracks in the Auto DJ queue.
                 *
                 * @since New in version NEXT.
                 */
                length: new CountIndicator(AUTODJ_GROUP, 'queue_length'),

                /**
                 * Read only. Total duration of the Auto DJ queue in seconds.
                 *
                 * @since New in version NEXT.
                 */
                duration: new FloatIndicator(AUTODJ_GROUP, 'queue_duration', Time.Seconds),

                /** Action. Shuffle the content of the Auto DJ queue. */
                shuffle: new ToggleAction(AUTODJ_GROUP, 'shuffle_playlist'),

                /** Action. Append a random track to the Auto DJ queue. */
                addRandomTrack: new ToggleAction(AUTODJ_GROUP, 'add_random_track'),

                /** Action. Skip the next track in the Auto DJ playlist. */
                skipNext: new ToggleAction(AUTODJ_GROUP, 'skip_next'),
            });
        }

        /** Action. Set {@link active} to 1. */
        get enable() {
            return this.active.on;
        }

        /** Action. Set {@link active} to 0. */
        get disable() {
            return this.active.off;
        }

        /** Action. Toggle {@link active} between 0 and 1. */
        get toggle() {
            return this.active.toggle;
        }
    }

    /////////////////////////////////////////////////////////////////
    // Library controls /////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    const LIBRARY_GROUP = '[Library]';

    /**
     * Controls that switch focus between the different GUI panes.
     */
    class LibraryFocusControls extends ControlGroup {
        constructor() {
            super();

            /**
             * Control. Which widget in the Mixxx UI is currently focused.
             *
             * @since New in version 2.4.0.
             */
            this.focusedWidget = new DiscreteControl(LIBRARY_GROUP, 'focused_widget', {
                /* No widget has focus. */
                none: 0,
                /** Search bar. */
                search: 1,
                /** Tree view. */
                panel: 2,
                /** Tracks table or root views of library features. */
                table: 3,
                /** Context menu (menus of library widgets or other editable widgets, or main menu bar). */
                popup: 4,
                /** Dialog (any confirmation or error popup, preferences, track properties or cover art window). */
                modal: 5,
                /**
                 * Unknown (widgets that don’t fit into any of the above categories).
                 * Includes the widgets inside the decks.
                 */
                unknown: 6,
            });

            /** Action Group. Move the focus between the different GUI panes/widgets. */
            this.move = DirectionalActions({
                /**
                 * Action. Focus the previous pane. Equivalent to pressing the Shift + Tab key on the keyboard.
                 *
                 * Note that this emulates a real keypress, and thus only works
                 * if the Mixxx window is currently focused.
                 *
                 * @since New in version 2.1.0.
                 */
                backward: new ToggleAction(LIBRARY_GROUP, 'MoveFocusBackward'),

                /**
                 * Action. Focus the next pane. Equivalent to pressing the Tab key on the keyboard.
                 *
                 * Note that this emulates a real keypress, and thus only works
                 * if the Mixxx window is currently focused.
                 *
                 * @since New in version 2.1.0.
                 */
                forward: new ToggleAction(LIBRARY_GROUP, 'MoveFocusForward'),

                /**
                 * Action. Move focus the specified number of panes forward or backwards.
                 * Intended to be mapped to an encoder knob.
                 *
                 * @since New in version 2.1.0.
                 */
                move: new SizedEncoderAction(LIBRARY_GROUP, 'MoveFocus'),
            });
        }
    }

    /**
     * Controls for the library search.
     */
    class LibrarySearchControls extends ControlGroup {
        constructor() {
            super('search');

            /**
             * Action. Clear the current search query.
             *
             * @since New in version 2.4.0.
             */
            this.clear = new ToggleAction(LIBRARY_GROUP, 'clear_search');

            /** Group. Controls to interact with the search history. */
            this.history = DirectionalActions({
                /**
                 * Select another saved search query. `<0` goes up the list,
                 * `>0` goes down. Wraps around at the top and bottom.
                 *
                 * @since New in version 2.4.0.
                 */
                move: new SizedEncoderAction(LIBRARY_GROUP, 'search_history_selector'),

                /**
                 * Action. Select the previous saved search query.
                 * Wraps around at the top to the last item.
                 *
                 * @since New in version 2.4.0.
                 */
                prev: new ToggleAction(LIBRARY_GROUP, 'search_history_prev'),

                /**
                 * Action. Select the next saved search query.
                 * Wraps around at the last item to the empty search.
                 *
                 * @since New in version 2.4.0.
                 */
                next: new ToggleAction(LIBRARY_GROUP, 'search_history_next'),
            });
        }

    }

    /**
     * Controls that configure the sorting order of the library table.
     */
    class LibraryTableControls extends ControlGroup {
        constructor() {
            super('table');

            /**
             * Read/Write. Whether sorting is done in ascending or descending order.
             *
             * @since New in version 2.3.0.
             */
            this.sortDirection = new DiscreteControl(LIBRARY_GROUP, 'sort_order', {
                ascending: 0,
                descending: 1,
            });

            /**
             * Control. Column by which the library is currently sorted.
             *
             * @since New in version 2.3.0.
             */
            this.sortBy = new IntegerControl(LIBRARY_GROUP, 'sort_column', SortColumn.Number);

            /**
             * Action. Toggle the sort order of the specified column.
             *
             * Makes the specified column the primary sort column if it is not already.
             * Toggles between ascending and descending order when the specified column is already the primary sort column.
             *
             * @since New in version 2.3.0.
             */
            this.toggleSortBy = new IntegerAction(LIBRARY_GROUP, 'sort_column_toggle', SortColumn.Number);

            this.focusedColumn = Group({
                /**
                 * Action. Toggle the sort order of the currently focused column.
                 *
                 * Makes the currently focused column the primary sort column if it is not already.
                 * Toggles between ascending and descending order when the focused column is already the primary sort column.
                 *
                 * Equivalent to setting `[Library],sort_column_toggle` to 0.
                 *
                 * @since New in version 2.4.0.
                 */
                toggleSortBy: new ToggleAction(LIBRARY_GROUP, 'sort_focused_column'),
            });
        }
    }

    /**
     * Controls that interact with the currently selected tracks in the library table.
     */
    class LibrarySelectionControls extends ControlGroup {
        constructor() {
            super('selection');

            /**
             * Action. Trigger different actions, depending on which interface element currently has keyboard focus:
             *
             * | Focused Element          | Action when focused                                  |
             * | ------------------------ | ---------------------------------------------------- |
             * | Search box: Text box     | Move focus to tracks table                           |
             * | Search box: Clear button | Clear search text                                    |
             * | Sidebar: Collapsed node  | Expand the selected item (except Tracks and Auto DJ) |
             * | Sidebar: Leaf node       | Move focus to tracks table                           |
             * | Tracks Table             | Perform the default Track Double-Click Action[^1]    |
             * | Context Menu             | Press Enter                                          |
             * | Dialogs / Popups         | Press Enter[^2]                                      |
             *
             * [^1]: As selected in `Preferences ‣ Library ‣ Track Double-Click Action` (default is “Load selected track”).
             * Also see `Preferences ‣ Decks ‣ Playing track protection`.
             *
             * [^2]: Note: The `Move..` controls allow to move button focus within dialogs and popups.
             *
             * @since New in version 2.1.0.
             */
            this.goToSelectedItem = new ToggleAction(LIBRARY_GROUP, 'GoToItem');

            /**
             * Action. Load the track selected in the tracks table into the first stopped deck.
             */
            this.loadSelectedIntoFirstStopped = new ToggleAction(LIBRARY_GROUP, 'LoadSelectedIntoFirstStopped');

            /**
             * Action. Load the track selected into the preview deck and start playing.
             *
             * If selected track is already loaded into the preview deck, toggle play/pause.
             *
             * Same as {@link TrackControls.loadAndPlayFrom|controls.previewDeck.track.loadAndPlayFrom.library}.
             */
            this.loadSelectedIntoPreviewDeckAndPlay = new ToggleAction(LIBRARY_GROUP, 'LoadSelectedIntoFirstStopped');

            this.addToAutoDJQueue = ActionGroup({
                /** Action. Add the currently selected tracks to the top of the Auto DJ queue. */
                top: new ToggleAction(LIBRARY_GROUP, 'AutoDjAddTop'),

                /** Action. Add the currently selected tracks to the bottom of the Auto DJ queue. */
                bottom: new ToggleAction(LIBRARY_GROUP, 'AutoDjAddBottom'),

                /** Action. Replace the Auto DJ queue with the currently selected tracks. */
                replace: new ToggleAction(LIBRARY_GROUP, 'AutoDjAddReplace'),
            });
        }
    }

    const libraryScrollControls = DirectionalActions({
        /**
         * Action. Equivalent to pressing the PageUp key on the keyboard
         *
         * @since New in version 2.1.0.
         */
        up: new ToggleAction(LIBRARY_GROUP, 'ScrollUp'),

        /**
         * Action. Equivalent to pressing the PageDown key on the keyboard
         *
         * @since New in version 2.1.0.
         */
        down: new ToggleAction(LIBRARY_GROUP, 'ScrollDown'),

        /**
         * Action. Scroll the specified number of pages up or down.
         * Intended to be mapped to an encoder knob.
         *
         * @since New in version 2.1.0.
         */
        vertical: new SizedEncoderAction(LIBRARY_GROUP, 'ScrollVertical'),
    });

    const libraryMoveControls = DirectionalActions({
        /**
         * Action. Equivalent to pressing the Left key on the keyboard
         *
         * @since New in version 2.1.0.
         */
        left: new ToggleAction(LIBRARY_GROUP, 'MoveLeft'),

        /**
         * Action. Equivalent to pressing the Right key on the keyboard
         *
         * @since New in version 2.1.0.
         */
        right: new ToggleAction(LIBRARY_GROUP, 'MoveRight'),

        /**
         * Action. Equivalent to pressing the Up key on the keyboard
         *
         * @since New in version 2.1.0.
         */
        up: new ToggleAction(LIBRARY_GROUP, 'MoveUp'),

        /**
         * Action. Equivalent to pressing the PageDown key on the keyboard
         *
         * @range Binary
         * @feedback Currently selected item changes
         * @since New in version 2.1.0.
         */
        down: new ToggleAction(LIBRARY_GROUP, 'ScrollDown'),

        /**
         * Action. Move the specified number of locations left or right.
         * Intended to be mapped to an e-ncoder knob.
         *
         * @since New in version 2.1.0.
         */
        horizontal: new SizedEncoderAction(LIBRARY_GROUP, 'MoveHorizontal'),

        /**
         * Action. Move the specified number of locations up or down.
         * Intended to be mapped to an encoder knob.
         *
         * @since New in version 2.1.0.
         */
        vertical: new SizedEncoderAction(LIBRARY_GROUP, 'MoveVertical'),
    });

    /**
     * The controls in the `[Library]` group can be used to navigate the library.
     *
     * Note that `[Library],MoveUp` and other `Move` and `Scroll` controls emulate keypresses
     * and therefore require the Mixxx window to be focused.
     *
     * Use {@link RootControls.library|controls.library} to get an instance.
     */
    class LibraryControls extends ControlGroup {
        constructor() {
            super('library');

            /** Controls that switch focus between the different GUI panes. */
            this.focus = new LibraryFocusControls();

            /** Controls for the library search. */
            this.search = new LibrarySearchControls();

            /** Controls that configure the sorting order of the library table. */
            this.table = new LibraryTableControls();

            /** Controls that interact with the currently selected tracks in the library table. */
            this.selection = new LibrarySelectionControls();

            /** Group. Scroll the table view. */
            this.scroll = libraryScrollControls;

            /** Group. Move focus between table cells. */
            this.move = libraryMoveControls;
        }
    }

    /////////////////////////////////////////////////////////////////
    // FX controls //////////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    /**
     * @param {string} group
     * @param {string} name
     * @param {IntegerIndicator | undefined} [count=undefined]
     */
    function PresetSelectorGroup(group, name, count) {
        // TODO: Use DirectionalActions?
        return Group({
            count: count ?? new IntegerIndicator(group, `num_${name}s`),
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

    const parameterLinkValues = /** @type {const} */({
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
    });

    class EffectButtonParameter extends ControlGroup {
        /**
         * @param {string} group
         * @param {number} number Parameter number (1..16)
         */
        constructor(group, number) {
            super('buttonParameter');

            /** Indicator. Whether the currently loaded {@link effectSlotControls.effect} uses this parameter slot. */
            this.loaded = new ToggleIndicator(group, `button_parameter${number}_loaded`);

            /** Indicator. The type of this effect parameter. Depends on the currently loaded {@link effectSlotControls.effect}. */
            this.type = new DiscreteIndicator(group, `button_parameter${number}_type`, parameterTypeValues);

            /** Control. The current value of this effect parameter. */
            this.value = new ToggleControl(group, `button_parameter${number}`);
        }
    }

    class EffectParameter extends ControlGroup {
        /**
         * @param {string} group
         * @param {number} number Parameter number (1..16)
         */
        constructor(group, number) {
            super('parameter');

            /** Indicator. Whether the currently loaded {@link effectSlotControls.effect} uses this parameter slot. */
            this.loaded = new ToggleIndicator(group, `parameter${number}_loaded`);

            /** Indicator. The type of this effect parameter. Depends on the currently loaded {@link effectSlotControls.effect}. */
            this.type = new DiscreteIndicator(group, `parameter${number}_type`, parameterTypeValues);

            /** Control. The current value of this effect parameter. */
            this.value = new PercentControlGroup(group, `parameter${number}`);

            /** Controls. How this parameter is linked to the meta knob. */
            this.link = Group({
                inverted: new ToggleControl(group, `parameter${number}_link_inverse`),
                type: new DiscreteControl(group, `parameter${number}_link_type`, parameterLinkValues),
            });
        }
    }

    /**
     * The [EffectRack1_EffectUnitN_EffectM] group contains controls for a single effect slot within an effects unit.
     *
     * Use {@link EffectUnit.effect|controls.effectRack(i).effectUnit(j).effect(k)} to get an instance.
     */
    class EffectSlot extends ControlGroup {
        /**
         * @param {string} group
         */
        constructor(group) {
            super('effect');

            this.loaded = new ToggleIndicator(group, 'loaded');
            this.clear = new ToggleAction(group, 'clear');
            this.effect = PresetSelectorGroup(group, 'effect', appControls.num.numEffectTypes);
            this.enabled = new ToggleControl(group, 'enabled');
            this.meta = new PercentControlGroup(group, 'meta');
            this.maxButtonParameterCount = new CountIndicator(group, 'num_button_parameterslots');
            this.buttonParameterCount = new CountIndicator(group, 'num_button_parameters');
            this.buttonParameter = IndexedGroup(num => new EffectButtonParameter(group, num), false, EffectButtonParameter.Number);
            this.maxParameterCount = new CountIndicator(group, 'num_parameterslots');
            this.parameterCount = new CountIndicator(group, 'num_parameters');
            this.parameter = IndexedGroup(num => new EffectParameter(group, num), false, EffectParameter.Number);
        }
    }

    /////////////////////////////////////////////////////////////////
    // Effect Unit controls
    /////////////////////////////////////////////////////////////////


    /**
     * The [EffectRack1_EffectUnitN] group contains controls for an individual effects unit.
     *
     * Use {@link EffectRack.effectUnit|controls.effectRack(i).effectUnit(j)} to get an instance.
     */
    class EffectUnit extends ControlGroup {
        /**
         * @param {string} group
         * @param {(slotNumber: number) => string} [slotGroup=undefined]
         */
        constructor(group, slotGroup) {
            super('effectUnit');

            const baseGroup = groupNameWithoutBrackets(group);
            slotGroup = slotGroup ?? (slotNumber => `[${baseGroup}_Effect${slotNumber}]`);

            /**
             * Control. Select an effect chain preset for this effect unit.
             */
            this.preset = PresetSelectorGroup(group, 'chain_preset');

            /**
             * Action. Clear currently loaded {@link EffectChain} in this effect unit.
             *
             * Equivalent to invoking {@link effectSlotControls.clear} on each effect slot.
             */
            this.clear = new ToggleAction(group, 'clear');

            /**
             * Control. Super parameter knob which controls the meta knobs of the effects in this chain.
             */
            this.super1 = new PercentControlGroup(group, 'super1');

            /**
             * Control. Toggle this effect chain on or off.
             */
            this.enabled = new ToggleControl(group, 'enabled');

            /**
             * Control. Adjust the mixing of the dry (input) signal with the wet (output) signal of the effect unit.
             */
            this.mix = new PercentControlGroup(group, 'mix');

            /**
             * Control. Adjust how the dry (input) signal is mixed with the wet (output) signal of the effect unit.
             */
            this.mixMode = new CyclicControl(group, 'mix_mode', {
                /** `mix` crossfades between dry and wet. */
                "dry/wet": 0,
                /** `mix` adds progressively more wet signal to the unchanged dry signal. */
                "dry+wet": 1,
            });

            /** Read only. The number of effect slots available in this effect unit. */
            this.effectCount = new IntegerIndicator(group, 'num_effectslots');
            this.effect = IndexedGroup(num => new EffectSlot(slotGroup(num)), false, EffectSlot.Number);

            ////////////////
            // Appearance //
            ////////////////

            /**
             * Control. Whether this effect unit is currently focused.
             */
            this.hasFocus = new ToggleControl(group, 'controller_input_active');

            /**
             * Control. Whether to show focus buttons and draw a border around the
             * focused effect in skins. This should not be manipulated by skins;
             * it should only be changed by controller mappings.
             */
            this.showFocus = new ToggleControl(group, 'show_focus');

            /**
             * Control. Whether to show all the parameters of each effect in skins,
             * instead of only showing metaknobs.
             */
            this.showParameters = new ToggleControl(group, 'show_parameters');

            /**
             * Control. 0 indicates no effect is focused; >0 indicates the index of the focused effect.
             * Focusing an effect only does something if a controller mapping changes
             * how it behaves when an effect is focused.
             */
            this.focusedEffect = new SelectorControl(group, 'focused_effect', EffectSlot_.Number);
        }
    }

    /////////////////////////////////////////////////////////////////
    // Effect Rack controls
    /////////////////////////////////////////////////////////////////

    /**
     * The [EffectRackN] group contains global controls for the effects rack.
     *
     * Use {@link RootControls.effectRack|controls.effectRack(i)} to get an instance.
     */
    class EffectRack extends ControlGroup {
        /** @param {number} rackNumber */
        constructor(rackNumber) {
            super('effectRack');

            this.effectUnit = IndexedGroup(unitNumber => new EffectUnit(`[EffectRack${rackNumber}_EffectUnit${unitNumber}]`), false, EffectUnit.Number);
        }
    }

    EffectButtonParameter.Number = EffectButtonParameter_.Number;
    EffectParameter.Number = EffectParameter_.Number;
    EffectSlot.Number = EffectSlot_.Number;
    EffectUnit.Number = EffectUnit_.Number;
    EffectRack.Number = EffectRack_.Number;

    /////////////////////////////////////////////////////////////////
    // Main / Booth / Headphone output controls /////////////////////
    /////////////////////////////////////////////////////////////////

    const MAIN_GROUP = "[Main]";
    const MASTER_GROUP = "[Master]";

    /**
     * Common base class for {@link MainOutput}, {@link BoothOutput} and {@link HeadphoneOutput}.
     */
    class ExternalOutput extends ControlGroup {
        /** @param {string} [name] */
        constructor(name) {
            super(name);

            /**
             * Indicator. Whether this output has been associated with an output device.
             *
             * @type {ToggleIndicator}
             */
            this.configured;

            /**
             * Control. Adjust the gain for this output.
             */
            this.gain = new FloatControlGroup(MASTER_GROUP, 'gain', undefined, 0.0, 5.0);

            /**
             * Control. Adjust the delay for this output.
             */
            this.delay = new FloatControlGroup(MASTER_GROUP, 'delay');
        }
    }

    /**
     * The `[Main]` group contains controls for the main mix output meters and clipping indicators.
     *
     * Use {@link MixerControls.main|controls.mixer.main} to get an instance.
     */
    class MainOutput extends ExternalOutput {
        constructor() {
            super('main');

            /**
             * Indicator. Whether the main output has been associated with an output device.
             *
             * @since New in version 2.0.0.
             */
            this.configured = new ToggleIndicator(MASTER_GROUP, 'enabled');

            /**
             * Control. Adjusts the left/right channel balance on the Main output.
             *
             * @range -1.0..1.0
             */
            this.balance = new FloatControlGroup(MASTER_GROUP, 'balance');

            /**
             * Control. Adjusts the gain for the main output as well as recording and broadcasting signal.
             *
             * @range 0.0..1.0..5.0
             * @since New in version 2.0.0.
             */
            this.gain = new FloatControlGroup(MASTER_GROUP, 'gain');

            /**
             * Control. Adjust the main output delay.
             */
            this.delay = new FloatControlGroup(MASTER_GROUP, 'delay');

            /**
             * Indicators. Peak level indicator for the main output.
             *
             * Indicates when the signal is clipping (too loud for the hardware and is being distorted)
             * for one or more of the stereo channels.
             */
            this.peakIndicator = Group({
                both: new ToggleIndicator(MAIN_GROUP, 'peak_indicator'),
                left: new ToggleIndicator(MAIN_GROUP, 'peak_indicator_left'),
                right: new ToggleIndicator(MAIN_GROUP, 'peak_indicator_right'),
            });

            /**
             * Indicators. Volume level indicator for the main output.
             *
             * Outputs the current instantaneous main volume for one or more
             * of the stereo channels.
             */
            this.vuMeter = Group({
                both: new FloatIndicator(MAIN_GROUP, 'vu_meter'),
                left: new FloatIndicator(MAIN_GROUP, 'vu_meter_left'),
                right: new FloatIndicator(MAIN_GROUP, 'vu_meter_right'),
            });
        }
    }

    /**
     * Controls related to the booth output channel.
     */
    class BoothOutput extends ExternalOutput {
        constructor() {
            super('booth');

            /**
             * Indicator. Whether the booth output has been associated with an output device.
             *
             * @since New in version 2.1.0.
             */
            this.configured = new ToggleIndicator(MASTER_GROUP, 'booth_enabled');

            /**
             * Control. Adjusts the gain of the Booth output.
             * This is a `ControlPotMeter` control.
             *
             * @range 0.0…1.0…5.0
             * @since New in version 2.1.0.
             */
            this.gain = new FloatControlGroup(MASTER_GROUP, 'booth_gain');

            /**
             * Control. Adjust the booth output delay.
             */
            this.delay = new FloatControlGroup(MASTER_GROUP, 'boothDelay');
        }
    }

    /**
     * Controls related to the headphone output channel.
     */
    class HeadphoneOutput extends ExternalOutput {
        constructor() {
            super('headphone');

            /**
             * Read only. Whether the headphone output has been associated with an output device.
             *
             * @since New in version 2.0.0.
             */
            this.configured = new ToggleIndicator(MASTER_GROUP, 'headEnabled');

            /**
             * Control. Adjust the headphone output gain.
             * This is a `ControlPotMeter` control.
             *
             * @since New in version 2.0.0.
             */
            this.gain = new FloatControlGroup(MASTER_GROUP, 'headGain', undefined, 0.0, 5.0);

            /**
             * Control. Adjust the headphone output delay.
             */
            this.delay = new FloatControlGroup(MASTER_GROUP, 'headDelay');

            /**
             * Control. Adjust the cue/main mix in the headphone output.
             * This is a `ControlPotMeter` control.
             */
            this.headMix = new FloatControlGroup(MASTER_GROUP, 'headMix');

            /**
             * Control. Split headphone stereo cueing into right (main mono) and left (PFL mono).
             *
             * @since New in version 2.0.0.
             */
            this.headSplit = new PowerWindowToggleControl(MASTER_GROUP, 'headSplit');
        }
    }

    /////////////////////////////////////////////////////////////////
    // Mixer controls ///////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////


    class MixerProfileControls extends ControlGroup {
        constructor() {
            super('profile');

            const MIXER_PROFILE_GROUP = "[Mixer Profile]";

            this.equalizer = Group({
                highEQFrequency: new FloatControlGroup(MIXER_PROFILE_GROUP, 'HiEQFrequency'),
                lowEQFrequency: new FloatControlGroup(MIXER_PROFILE_GROUP, 'LoEQFrequency'),
            });

            this.crossfader = Group({
                calibration: new FloatControlGroup(MIXER_PROFILE_GROUP, 'xFaderCalibration'),
                curve: new FloatControlGroup(MIXER_PROFILE_GROUP, 'xFaderCurve'),
                mode: new DiscreteControl(MIXER_PROFILE_GROUP, 'xFaderMode', {
                    additive: 0,
                    constantPower: 1,
                }),
                reverse: new ToggleControl(MIXER_PROFILE_GROUP, 'xFaderReverse'),
            });
        }
    }

    /**
     * The `[Master]` group generally corresponds to controls that affect the mixing engine.
     * This will bear some similarity to what you will find on a DJ mixer (e.g. crossfader controls, headphone cueing controls, etc.).
     *
     * Use {@link RootControls.mixer|controls.mixer} to get an instance.
     */
    class MixerControls extends ControlGroup {
        constructor() {
            super('mixer');

            /** Get the configuration controls for the mixer & equalizer profiles. */
            this.profile = new MixerProfileControls();

            /** Get the controls for the main output. */
            this.main = new MainOutput();

            /** Get the controls for the booth output. */
            this.booth = new BoothOutput();

            /** Get the controls for the headphone output. */
            this.headphone = new HeadphoneOutput();

            /**
             * Control. Adjust the crossfader between players/decks
             * (-1.0 is all the way left, +1.0 is all the way right).
             */
            this.crossfader = new PercentControlGroup(MASTER_GROUP, 'crossfader', -1.0, 1.0);

            /** Control. Microphone ducking strength. */
            this.duckStrength = new PercentControlGroup(MASTER_GROUP, 'duckStrength');

            /** Control. Toggle microphone ducking mode (OFF, AUTO, MANUAL). */
            this.duckMode = new CyclicControl(MASTER_GROUP, 'talkoverDucking', {
                /** Disable ducking, i.e. do not reduce music volume. */
                off: 0,

                /**
                 * Automatic. Automatically reduce music volume when the volume of
                 * the active microphones rises above a threshold.
                 */
                auto: 1,

                /** Reduce music volume by a fixed amount set via {@link MixerControls.duckStrength}. */
                manual: 2,
            });

            // TODO: Duplicates AppControls.playback.microphones.latencyCompensation
            this.microphoneLatencyCompensation = new FloatControlGroup(MASTER_GROUP, 'microphoneLatencyCompensation');
            this.talkoverMix = new ToggleAction(MASTER_GROUP, 'talkover_mix'); // TODO: Check Mixxx source code
        }

    }

    /////////////////////////////////////////////////////////////////
    // Auxiliary input controls /////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    /**
     * Common base class for {@link Auxiliary} and {@link Microphone} channels.
     *
     * Use {@link RootControls.auxiliary|controls.auxiliary(i)} or {@link RootControls.microphone|controls.microphone(i)} to get an instance.
     *
     * @see {@link Auxiliary}
     * @see {@link Microphone}
     */
    class ExternalInput extends ControlGroup {
        /**
         * @param {string} group
         * @param {string} type
         */
        constructor(group, type) {
            super(type);

            /** Indicator. Whether this external input has been associated with an input device. */
            this.configured = new ToggleIndicator(group, 'input_configured');

            /** Control. Toggles headphone cueing (aka. Pre-fader listen aka. PFL) for this external input. */
            this.pfl = new ToggleControl(group, 'pfl');

            /** Control. Mute this channel. */
            this.mute = new ToggleControl(group, 'mute');

            /** Control. Pregain for this external input. */
            this.pregain = new FloatControlGroup(group, 'pregain', undefined, 0.0, 4.0);

            /** Control. Volume for this external input. */
            this.volume = new FloatControlGroup(group, 'volume');

            /** Control. The crossfader side this external input is associated with. */
            this.crossfaderOrientation = new OrientationControlGroup(group, 'orientation');

            /** Indicator. Peak level indicator for this external input. */
            this.peakIndicator = Group({
                both: new ToggleIndicator(group, 'peak_indicator'),
                left: new ToggleIndicator(group, 'peak_indicator_left'),
                right: new ToggleIndicator(group, 'peak_indicator_right'),
            });

            /** Indicator. Volume level indicator for this auxiliary. */
            this.vuMeter = Group({
                both: new FloatIndicator(group, 'vu_meter'),
                left: new FloatIndicator(group, 'vu_meter_left'),
                right: new FloatIndicator(group, 'vu_meter_right'),
            });

            /**
             * Control. Hold value at 1 to mix channel input into the main output.
             *
             * @type {PowerWindowToggleControl}
             */
            this.enabled;
        }

        get talkover() {
            return this.enabled;
        }
    }

    /**
     * The [AuxiliaryN] group contains controls for auxiliary input channels.
     *
     * Use {@link RootControls.auxiliary|controls.auxiliary(1..4)} to get an instance.
     */
    class Auxiliary extends ExternalInput {
        /**
         * @param {number} number
         */
        constructor(number) {
            const group = Auxiliary.getGroup(number);
            super(group, 'auxiliary');

            /**
             * Control. Hold value at 1 to mix channel input into the main output.
             *
             * Note that this also takes {@link ExternalInput.orientation} into account.
             */
            this.enabled = new PowerWindowToggleControl(group, 'main_mix');
        }

        /**
         * @param {number} auxNumber The number of the auxiliary input ranging between 1 and `[App],num_auxiliaries`.
         * @returns {string}
         */
        static getGroup(auxNumber) {
            // [Auxiliary1], [Auxiliary2], ...
            return `[Auxiliary${auxNumber}]`;
        }
    }

    Auxiliary.Number = Auxiliary_.Number;

    /////////////////////////////////////////////////////////////////
    // Microphone input controls ////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    /**
     * The [MicrophoneN] group contains controls for microphone input channels, including talkover and monitoring.
     *
     * Use {@link RootControls.microphone|controls.microphone(i)} to get an instance.
     */
    class Microphone extends ExternalInput {
        /**
         * @param {number} number
         */
        constructor(number) {
            const group = Microphone.getGroup(number);
            super(group, 'microphone');

            /**
             * Control. Hold value at 1 to mix channel input into the main output.
             */
            this.enabled = new PowerWindowToggleControl(group, 'talkover');
        }

        /**
         * @param {number} microphoneNumber The number of the microphone input ranging between 1 and `[App],num_microphones`.
         * @returns {string}
         */
        static getGroup(microphoneNumber) {
            // [Microphone](!), [Microphone2], ...
            if (microphoneNumber === 1) {
                return '[Microphone]';
            } else {
                return `[Microphone${microphoneNumber}]`;
            }
        }
    }

    Microphone.Number = Microphone_.Number;

    /////////////////////////////////////////////////////////////////
    // Deck controls ////////////////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    /////////////////////////////////////////////////////////////////
    // Vinyl controls
    /////////////////////////////////////////////////////////////////

    /**
     * The `[VinylControl]` group can toggle the vinyl control feature.
     */
    class GlobalVinylControlControls extends ControlGroup {
        constructor() {
            super('vinylControl');

            const VINYLCONTROL_GROUP = '[VinylControl]';

            /**
             * Control. Allows to amplify the “phono” level of attached turntables to “line” level.
             *
             * This is equivalent to setting the turntable boost in `Options ‣ Preferences ‣ Vinyl Control`.
             */
            this.gainBoost = new ToggleControl(VINYLCONTROL_GROUP, 'gain');

            /**
             * Control Moves control by a vinyl control signal from one deck to
             * another if using the single deck vinyl control (VC) feature.
             *
             * - If VC isn’t enabled on any decks, enable it on the first one we’re receiving samples for.
             *
             * - If VC is enabled on a single (exclusive) deck, and another deck is setup to receive samples,
             *   disable it on the former deck and enable it on the next eligible deck (ordered by deck number).
             *
             * - If VC is enabled on multiple decks, don’t do anything.
             */
            this.toggle = new ToggleAction(VINYLCONTROL_GROUP, 'Toggle');
        }
    }

    class VinylControlControls extends ControlGroup {
        /** @param {string} group */
        constructor(group) {
            super('vinylControl');

            /**
             * Indicator. Provides visual feedback with regards to vinyl control status.
             */
            this.status = new DiscreteIndicator(group, 'vinylcontrol_status', {
                /** Off: Vinyl control is disabled. */
                off: 0,
                /** OK/Green: Vinyl control is enabled. */
                ok: 1,
                /** Warning/Blinking yellow: Needle reaches the end of the vinyl record. */
                warning: 2,
                /** Error/Red: Needle skip detected. */
                error: 3,
            });

            /**
             * Control. Toggles whether a deck is being controlled by digital vinyl.
             */
            this.enabled = new ToggleControl(group, 'vinylcontrol_enabled');

            /**
             * Control. Connect the vinyl control input for vinyl control on that deck to the
             * channel output. Allows to mix external media into DJ sets.
             */
            this.passThrough = new ToggleControl(group, 'passthrough');

            /**
             * Control. Adjust how vinyl control interprets needle information.
             */
            this.mode = new DiscreteControl(group, 'vinylcontrol_mode', {
                /** Absolute Mode (track position equals needle position and speed). */
                absolute: 0,
                /** Relative Mode (track tempo equals needle speed regardless of needle position). */
                relative: 1,
                /** Constant Mode (track tempo equals last known-steady tempo regardless of needle input. */
                constant: 2,
            });

            /**
             * Control. Adjust how cue points are treated in vinyl control relative mode.
             */
            this.cueMode = new DiscreteControl(group, 'vinylcontrol_cueing', {
                /** Cue points are ignored. */
                ignore: 0,
                /** One Cue: If needle is dropped after the main cue point, the track will seek to that cue point. */
                main: 1,
                /** Hot Cue: If needle is dropped, the track will seek to the nearest previous hotcue. */
                hotcue: 2,
            });
        }

        /** Action. Set {@link enabled} to 1. */
        get enable() {
            return this.enabled.on;
        }

        /** Action. Set {@link enabled} to 0. */
        get disable() {
            return this.enabled.off;
        }

        /** Action. Toggle {@link enabled} between 0 and 1. */
        get toggle() {
            return this.enabled.toggle;
        }
    }

    /////////////////////////////////////////////////////////////////
    // Track controls
    /////////////////////////////////////////////////////////////////

    class TrackControls extends ControlGroup {
        /** @param {string} group */
        constructor(group) {
            super('track');

            /////////////
            // Actions //
            /////////////

            /**
             * Action. Eject the currently loaded track from the deck.
             *
             * If no track is currently loaded, the last-ejected track (of any deck)
             * is reloaded. Double-press to reload the last replaced track.
             * If no track is loaded the second-last ejected track is reloaded.
             *
             * Same as {@link PlayControls.eject}.
             *
             * @see {@link PlayControls.eject}
             */
            this.eject = new ToggleAction(group, 'eject');

            /** Action group. Clone the track, play state, position, rate and key from another deck or sampler. */
            this.cloneFrom = ActionGroup({
                /** Action. Clone the track, play state, position, rate and key state from another deck. */
                deck: new IntegerAction(group, 'CloneFromDeck', Deck_.Number),

                /** Action. Clone the track, play state, position, rate and key state from a sampler. */
                sampler: new IntegerAction(group, 'CloneFromSampler', Sampler_.Number),
            });

            /** Action group. Load a track from the library, another deck, or a sampler. */
            this.loadFrom = ActionGroup({
                /** Action. Load the track currently selected in the library. */
                library: new ToggleAction(group, 'LoadSelectedTrack'),

                /** Action. Load the track currently loaded on another deck. */
                deck: new IntegerAction(group, 'LoadTrackFromDeck', Deck_.Number),

                /** Action. Load the track currently loaded on a sampler. */
                sampler: new IntegerAction(group, 'LoadTrackFromSampler', Sampler_.Number),

                /**
                 * Action. Load the track currently loaded to the given preview deck.
                 *
                 * @since New in version 2.6.0.
                 */
                previewDeck: new IntegerAction(group, 'LoadTrackFromPreviewDeck', PreviewDeck_.Number),
            });

            /** Action group. Load & immediately start playing a track. */
            this.loadAndPlayFrom = ActionGroup({
                /**
                 * Action. Load the track currently selected in the library, and start playing it immediately.
                 * If the player is a preview deck and the selected track is already loaded, toggle play/pause.
                 */
                library: new ToggleAction(group, 'LoadSelectedTrackAndPlay'),
            });

            /////////////////
            // Information //
            /////////////////

            /**
             * Indicator. Whether a track is loaded in this deck.
             *
             * @see {@link indicatorControls.loaded}
             */
            this.loaded = new ToggleIndicator(group, 'track_loaded');

            /**
             * Indicator. The length of the current song in seconds.
             *
             * This does not take into account playback speed adjustments.
             */
            this.duration = new FloatIndicator(group, 'duration', Time.Seconds);

            /**
             * Indicator. Sample rate of the track loaded on the specified deck in Hertz.
             */
            this.sampleRate = new IntegerIndicator(group, 'track_samplerate', Time.Samplerate);

            /**
             * Indicator. Number of sound samples in the track loaded on the specified deck
             */
            this.samples = new IntegerIndicator(group, 'track_samples', Time.Frames);

            /**
             * Indicator. The detected BPM of the loaded track.
             *
             * This may differ from {@link PlaybackControls.bpm}, as the latter
             * takes into account tempo adjustments made using {@link PlaybackControls.rate}.
             *
             * Same as {@link PlaybackBpmControls.original}.
             */
            this.bpm = new IntegerIndicator(group, 'file_bpm', Unit.beats_per_minute);

            /**
             * Action. When tapped repeatedly, adjusts the BPM of the track on the deck
             * (not the tempo slider!) to match the taps.
             *
             * Same as {@link PlaybackControls.bpmTap}.
             */
            this.bpmTap = new ToggleAction(group, 'bpm_tap');

            /**
             * Indicator. The detected key of the loaded track.
             *
             * This may differ from {@link PlaybackControls.key}, as the latter
             * takes into account pitch adjustments made using {@link RateControl.pitch}
             * and {@link PlaybackControls.pitchAdjust}.
             *
             * Same as {@link PlaybackKeyControls.original}.
             */
            this.key = new KeyIndicator(group, 'file_key');

            /**
             * Control. The color of the currently loaded track,
             * or -1 if no track is loaded or the track has no color.
             */
            this.color = new IntegerControl(group, 'track_color', Color.RGBColorCode);

            /**
             * The current star rating of the loaded track.
             */
            this.stars = DirectionalActions({
                /**
                 * Control. The current star rating of the track.
                 *
                 * @since New in version 2.7.0.
                 */

                /**
                 * Action. Increase the rating of the currently loaded track (if the skin has star widgets in the decks section).
                 *
                 * @since New in version 2.3.0.
                 */
                up: new ToggleAction(group, 'stars_up'),

                /**
                 * Action. Decrease the rating of the currently loaded track (if the skin has star widgets in the decks section).
                 *
                 * @since New in version 2.3.0.
                 */
                down: new ToggleAction(group, 'stars_down'),

                /**
                 * Give the currently loaded track a rating of 1 star.
                 *
                 * @since New in version 2.7.0.
                 */
                //? 'stars_one'

                /**
                 * Give the currently loaded track a rating of 2 stars.
                 *
                 * @since New in version 2.7.0.
                 */
                //? 'stars_two'

                /**
                 * Give the currently loaded track a rating of 3 stars.
                 *
                 * @since New in version 2.7.0.
                 */
                //? 'stars_three'

                /**
                 * Give the currently loaded track a rating of 4 stars.
                 *
                 * @since New in version 2.7.0.
                 */
                //? 'stars_four'

                /**
                 * Give the currently loaded track a rating of 5 stars.
                 *
                 * @since New in version 2.7.0.
                 */
                //? 'stars_five'
            });
        }
    }

    /////////////////////////////////////////////////////////////////
    // Play controls
    /////////////////////////////////////////////////////////////////

    /**
     * Per-deck controls for controlling the playback by starting or
     * stopping playback, fast forwarding, rewinding, playing in reverse....
     */
    class PlayControls extends ControlGroup {
        /** @param {string} group  */
        constructor(group) {
            super();

            /**
             * Control. Toggles playing or pausing the track.
             *
             * The value is set to 1 when the track is playing or when previewing
             * from cue points, and when the play command is adopted and track will
             * be played after loading.
             *
             * This control is usually bound to the play/pause button on DJ controllers.
             * See `controls.deck(...).play()` instead when you want to programmmatically
             * trigger playback of the track.
             */
            this.playButton = new ToggleControl(group, 'play');

            /**
             * Indicator. Whether the tag is currently playing or previewing.
             *
             * The value is set to 1 when the track is playing or when previewing
             * from cue points, and when the play command is adopted and track will
             * be played after loading
             */
            this.playing = new ToggleIndicator(group, 'play');

            /**
             * Action. Start playing the track when pressed.
             */
            this.play = new TriggerAction(new ToggleControl(group, 'play'), 1);

            /**
             * Action. A play button without pause.
             *
             * Pushing while playing starts play at the cue point again (Stutter).
             *
             * @since New in version 2.0.0.
             */
            this.playStutter = new ToggleAction(group, 'play_stutter');

            /**
             * Action. Pauses playback of this deck.
             */
            this.stop = new ToggleAction(group, 'stop');

            /**
             * Action. Jump to the start of the track.
             */
            this.gotoStart = new ToggleAction(group, 'start');

            /**
             * Action. Start playback from the beginning of the deck.
             */
            this.gotoStartAndPlay = new ToggleAction(group, 'start_play');

            /**
             * Action. Seek to the start of the track and then stop.
             */
            this.gotoStartAndStop = new ToggleAction(group, 'start_stop');

            /**
             * Action. Seek to the end of the track.
             */
            this.gotoEnd = new ToggleAction(group, 'end');

            /**
             * Control. Toggle repeat-mode for this deck.
             */
            this.repeat = new ToggleControl(group, 'repeat');

            /**
             * Action. Fast forward through the track while held down.
             *
             * @see {@link PlaybackControls.searchRate} for fast-forwarding with a configurable seek rate
             */
            this.fastForward = new HoldAction(group, 'fwd');

            /**
             * Action. Fast rewind through the track while held down.
             *
             * @see {@link PlaybackControls.searchRate} for fast-rewinding with a configurable seek rate
             */
            this.fastRewind = new HoldAction(group, 'back');

            /**
             * Action. Toggles playing the track backwards while held.
             */
            this.reverse = new HoldAction(group, 'reverse');

            /**
             * Action. Enables reverse and slip mode while held (Censor).
             *
             * @since New in version 2.0.0.
             */
            this.reverseRoll = new HoldAction(group, 'reverseroll');

            /**
             * Action. Eject the currently loaded track from the deck.
             *
             * If no track is currently loaded, the last-ejected track (of any deck)
             * is reloaded. Double-press to reload the last replaced track.
             * If no track is loaded the second-last ejected track is reloaded.
             *
             * Same as {@link TrackControls.eject}.
             *
             * @see {@link TrackControls.eject}
             */
            this.eject = new ToggleAction(group, 'eject');
        }
    }

    const indicatorControls = SubGroup(group => ({
        /**
         * Indicator. Provides information to be bound with the Play/Pause button, e.g blinking when play is possible
         */
        play: new ToggleIndicator(group, 'play_indicator'),

        /**
         * Indicator. Set to 1 when the track is playing, but not when previewing.
        */
        playLatched: new ToggleIndicator(group, 'play_latched'),

        /**
         * Indicator. Switches to 1 if the play position is within the end range defined
         * in Preferences ‣ Waveforms ‣ End of track warning.
         */
        endOfTrack: new ToggleIndicator(group, 'end_of_track'),

        /**
         * Indicator. Indicates the blinking pattern of the CUE button
         * (i.e. 1 if the button is illuminated, 0 otherwise),
         * depending on the chosen cue mode (see {@link MainCueControls.mode}).
         *
         * @see {@link MainCueControls.indicator}
         */
        cue: new ToggleIndicator(group, 'cue_indicator'),

        /**
         * Indicator. Whether a track is loaded in this deck.
         *
         * @see {@link TrackControls.loaded}
         */
        trackLoaded: new ToggleIndicator(group, 'track_loaded'),
    }));

    /////////////////////////////////////////////////////////////////
    // Playback rate controls
    /////////////////////////////////////////////////////////////////

    /**
     * Provides controls to manipulate the musical key the track is played in.
     */
    class PlaybackKeyControls extends ControlGroup {
        /** @param {string} group */
        constructor(group) {
            super('key');

            /**
             * Control. Enable key-lock for this deck (i.e. rate changes only affect tempo, not key).
             */
            this.lock = new ToggleControl(group, 'keylock');

            /**
             * Control. Current musical key of the track.
             *
             * This may differ from {@link original}/{@link TrackControls.key},
             * as the latter does not take into account pitch adjustments made using
             * {@link RateControls.pitch} and {@link RateControls.pitchAdjust}.
             *
             * @see {@link original}
             */
            this.adjusted = new KeyControl(group, 'key');

            /**
             * Control. Current musical key after pitch shifting to display in the
             * GUI using the notation selected in the preferences.
             */
            this.visual = new KeyControl(group, 'visual_key');

            /**
             * Control. The distance of the {@link adjusted|adjusted key} to the {@link visual|nearest key} measured in cents.
             */
            this.distanceToNearestKey = new FloatControlGroup(group, 'visual_key_distance', Unit.semitones, -0.5, 0.5);

            /**
             * Indicator. The detected key of the loaded track.
             *
             * This may differ from {@link adjusted}, as the latter
             * takes into account pitch adjustments made using {@link RateControl.pitch}
             * and {@link PlaybackControls.pitchAdjust}.
             *
             * Same as {@link TrackControls.key}.
             *
             * @see {@link adjusted}
             */
            this.original = new KeyIndicator(group, 'file_key');

            /**
             * Action. Resets the key to the {@link original|original track key}.
             */
            this.resetToOriginal = new ToggleAction(group, 'reset_key');

            /**
             * Action. Match the musical key of the other deck.
             */
            this.syncToOtherDeck = new ToggleAction(group, 'sync_key');
        }
    }

    /**
     * Provides controls to manipulate the BPM the track is played at.
     */
    class PlaybackBpmControls extends ControlGroup {
        /** @param {string} group */
        constructor(group) {
            super('bpm');

            /**
             * Control. Toggle the beatgrid/BPM lock state.
             *
             * Same as {@link BeatGridControls.lock}.
             *
             * @since New in version 2.5.0.
             */
            this.lock = new ToggleControl(group, 'bpmlock');

            /**
             * Control. Reflects the perceived (rate-adjusted) BPM of the loaded file.
             *
             * This may differ from {@link TrackControls.bpm}, as the latter
             * does not take into account tempo adjustments, and returns the
             * original, unchanged BPM of the track file instead.
             *
             * @see {@link local}
             * @see {@link visual}
             * @see {@link TrackControls.bpm}
             */
            this.adjusted = new FloatControlGroup(group, 'bpm', Unit.beats_per_minute);

            /**
             * Indicator. Reflects the average BPM around the current play position of the loaded file.
             *
             * @see {@link adjusted}
             */
            this.local = new FloatIndicator(group, 'local_bpm', Unit.beats_per_minute);

            /**
             * Indicator. BPM to display in the GUI (updated more slowly than the actual BPM).
             *
             * @see {@link adjusted}
             */
            this.visual = new FloatIndicator(group, 'visual_bpm', Unit.beats_per_minute);

            /**
             * Indicator. The detected BPM of the loaded track.
             *
             * This may differ from {@link adjusted}, as the latter
             * takes into account tempo adjustments made using {@link PlaybackControls.rate}.
             *
             * @see {@link adjusted}
             */
            this.original = new IntegerIndicator(group, 'file_bpm', Unit.beats_per_minute);

            /**
             * Action. When tapped repeatedly, adjusts the BPM of the track on the deck
             * (not the tempo slider!) to match the taps (i.e. updates {@link adjusted}
             * and {@link original} without changing {@link PlaybackControls.rate}).
             *
             * Same as {@link TrackControls.bpmTap}.
             *
             * @see {@link tempoTap}
             */
            this.bpmTap = new ToggleAction(group, 'bpm_tap');

            /**
             * Action. When tapped repeatedly, adjusts the rate/tempo of the deck
             * to match the taps (i.e. updates {@link adjusted} and thus
             * {@link PlaybackControls.rate} without changing {@link original}).
             *
             * @since New in version 2.5.0.
             * @see {@link bpmTap}
             */
            this.tempoTap = new ToggleAction(group, 'tempo_tap');
        }

        /**
         * Action. Reset the playback speed to the original BPM from the track file.
         */
        get resetToOriginal() {
            return this.adjusted.setToDefault();
        }
    }

    class PlaybackControls extends ControlGroup {
        /** @param {string} group */
        constructor(group) {
            super('rate');

            ///////////////////
            // Play Position //
            ///////////////////

            /**
             * Sets the absolute position in the track.
             *
             * Range: -0.14 to 1.14 (0 = beginning -> Midi 14, 1 = end -> Midi 114)
             *
             * Defaults to unbuffered mode to avoid overloading the JS engine.
             * Use {@link Control.useMode} to switch to buffered mode.
             */
            this.position = new FloatControlGroup(group, 'playposition', Unit.percent, -0.14, 1.14)
                .useMode("unbuffered");

            ///////////////
            // Slip Mode //
            ///////////////

            /**
             * Control. When active, the playback continues muted in the background during a loop, reverse, scratch etc.
             * Once disabled, the audible playback will resume where the track would have been.
             */
            this.slipMode = new ToggleControl(group, 'slip_enabled');

            //////////////////////////////////////
            // Quantization / Snap to beat grid //
            //////////////////////////////////////

            /**
             * Control. Whether to auto-align hotcues, loop-in, loop-out and other
             * cue points to the next beat from the current position.
             */
            this.quantize = new ToggleControl(group, 'quantize');

            //////////
            // Sync //
            //////////

            /**
             * Control. Whether this deck is a sync leader or sync follower,
             * or not synced to the other decks at all.
             */
            this.syncMode = new DiscreteControl(group, 'sync_mode', {
                /** Sync lock is disabled for the deck. */
                disabled: 0,

                /** Deck is a sync follower. */
                follower: 1,

                /** Deck is the sync leader. */
                leader: 2,
            });

            /**
             * Syncs the tempo and phase (depending on quantize) to that of the other track
             * (if BPM is detected on both). Click and hold for at least one second to activate
             * sync lock on this deck.
             */
            this.syncEnabled = new LongPressLatchingToggleControl(group, 'sync_enabled');

            /**
             * Control. Sets this deck as the sync leader.
             */
            this.syncLeader = new ToggleControl(group, 'sync_leader');

            /**
             * Action Group. One-shot beat sync actions.
             */
            this.syncNow = new BeatSyncControls(group);

            /////////
            // Key //
            /////////

            /** Group. Controls to manipulate the musical key the track is played in. */
            this.key = new PlaybackKeyControls(group);

            /////////
            // BPM //
            /////////

            /** Group. Controls to manipulate the BPM the track is played at. */
            this.bpm = new PlaybackBpmControls(group);

            ///////////
            // Pitch //
            ///////////

            /**
             * Control. The total adjustment to the track’s pitch, including changes from
             * the rate slider if {@link keyLock} is off as well as from {@link pitchAdjust}.
             *
             * It is reset to 0 after loading a new track when “Key/Pitch” is ticked in
             * `Options ‣ Preferences ‣ Decks ‣ Reset On Track Load` and when
             * “Keylock mode” is “Current key”.
             *
             * This is a `ControlPotMeter` control.
             */
            this.pitch = new FloatControlGroup(group, 'pitch', Unit.semitones, -6.0, 6.0);

            /**
             * Control. Adjusts the pitch in addition to the tempo slider pitch and keylock.
             *
             * It is reset to 0 after loading a new track when “Key/Pitch” is ticked in
             * `Options ‣ Preferences ‣ Decks ‣ Reset On Track Load`
             * and when “Keylock mode” is “Original key”.
             *
             * This is a `ControlPotMeter` control.
             */
            this.pitchAdjust = new FloatControlGroup(group, 'pitch_adjust', Unit.semitones, -3.0, 3.0);

            /////////////////////////////
            // Seek forward / backward //
            /////////////////////////////

            /**
             * Control. Seeks forward (positive values) or backward (negative values)
             * if non-zero, at a speed determined by the value.
             * Basically like {@link PlayControls.fastForward}/{@link PlayControls.fastRewind},
             * but with a configurable seek rate.
             *
             * The percentage is interpreted relative to the original speed
             * of the track, and not relative to the current playback speed.
             * Overrides all other speed changes while set to a non-zero value.
             *
             * Set to 0 to exit seek mode.
             */
            this.searchRate = new PercentControlGroup(group, 'rateSearch', -300, 300);

            ///////////////////
            // Playback Rate //
            ///////////////////

            /** Control. Speed control slider. */
            this.rate = new PercentControlGroup(group, 'rate', -1.0, 1.0);

            /** Indicator. Actual rate (used in visuals, not for control). */
            this.rateEngine = new PercentIndicator(group, 'rateEngine');

            /**
             * Control. Set the visual orientation of the {@link rate|speed slider}.
             *
             * This does not modify the behavior of {@link rate} itself, but should
             * be used by controller mappings when translating the physical position
             * of a controller's pitch slider to a logical value.
             */
            this.rateDir = new DiscreteControl(group, 'rate_dir', {
                /** Down increases speed. */
                down: -1,

                /** Unset/unknown. */
                unset: 0,

                /** Up increases speed. */
                up: +1,
            });

            /** Control. Set the range of the Speed slider (0.08 = 8%). */
            this.rateRange = new PercentControlGroup(group, 'rateRange', 0.0, 4.0);

            /** Group. Actions for modifying the playback speed. */
            this.rateChange = Group({
                /** Action group. Tempo change actions. */
                permanent: ActionGroup({
                    /** Action. Set the speed one step higher (4 % default). */
                    up: new ToggleAction(group, 'rate_perm_up'),

                    /** Action. Set the speed one small step higher (1 % default). */
                    upSmall: new ToggleAction(group, 'rate_perm_up_small'),

                    /** Action. Set the speed one step lower (4 % default) lower. */
                    down: new ToggleAction(group, 'rate_perm_down'),

                    /** Action. Set the speed one small step lower (1 % default). */
                    downSmall: new ToggleAction(group, 'rate_perm_down_small'),
                }),

                /** Action group. Tempo bend actions. */
                temporary: ActionGroup({
                    /** Action. Hold the speed one step higher while active. */
                    up: new HoldAction(group, 'rate_temp_up'),

                    /** Action. Hold the speed one small step higher while active. */
                    upSmall: new HoldAction(group, 'rate_temp_up_small'),

                    /** Action. Hold the speed one step lower while active. */
                    down: new HoldAction(group, 'rate_temp_down'),

                    /** Action. Hold the speed one small step lower while active. */
                    downSmall: new HoldAction(group, 'rate_temp_down_small'),
                }),
            });

            /////////////////////////
            // Jog-Wheels & Wheels //
            /////////////////////////

            /**
             * Control. Affects relative playback speed and direction for short instances
             * (additive & is automatically reset to 0).
             *
             * Use it in controller mappings to do pitch-bend with jog wheels.
             * See the example in the `Mixxx Wiki ‣ Controller Scripting  ‣ Scratching and jog wheels`.
             *
             * @see {@link wheel} for additive offset that must be undone manually.
             */
            this.jog = new FloatControl(group, 'jog', undefined, -3.0, 3.0);

            /**
             * Affects relative playback speed and direction persistently
             * (additive offset & must manually be undone).
             *
             * @see {@link jog} for additive offset that is automatically reset to 0
             */
            this.wheel = new FloatControl(group, 'wheel', undefined, -3.0, 3.0);

            /**
             * Affects absolute play speed & direction, whether currently playing or not,
             * when `[ChannelN],scratch2_enable` is active. (multiplicative).
             *
             * Use JavaScript functions `engine.scratchEnable`, `engine.scratchDisable`,
             * `engine.isScratching` and `engine.isScratching` to manipulate in controller mappings.
             *
             * See the example in the `Mixxx Wiki ‣ Controller Scripting  ‣ Scratching and jog wheels`.
             */
            this.scratch2 = new FloatControl(group, 'scratch2', undefined, -3.0, 3.0);

            /**
             * Takes over play speed & direction for `[ChannelN],scratch2.`
             */
            this.scratch2Enable = new ToggleControl(group, 'scratch2_enable');

            /**
             * Affects absolute play speed & direction, whether currently playing or not.
             * when `[ChannelN],scratch_position_enable` is active.
             *
             * This is used for scratching with scrolling waveforms and spinning vinyl widgets,
             * but can also be used in mappings for controllers with jogwheels that send absolute
             * or relative position values.
             *
             * Like with `[ChannelN],scratch2` and `engine.scratchTick()`, input values need
             * to be scaled in order to achieve the desired wheel/waveform scratch ratio.
             * Consider that waveforms, spinnies and scratch_position mappings of a specific
             * deck use the same control.
             */
            this.scratchPosition = new FloatControl(group, 'scratch_position');

            /**
             * When active this enables scratching with `[ChannelN],scratch_position`.
             */
            this.scratchPositionEnable = new ToggleControl(group, 'scratch_position_enable');
        }
    }

    /////////////////////////////////////////////////////////////////
    // Beat grid controls
    /////////////////////////////////////////////////////////////////

    /** Action Group. One-shot beat sync actions. */
    class BeatSyncControls extends ControlGroup {
        /** @param {string} group */
        constructor(group) {
            super('beatSync');

            /** Action. One-time beat sync tempo (and phase with quantize enabled). */
            this.tempoAndMaybePhase = new ToggleAction(group, 'beatsync');

            /** Action. One-time beat sync (tempo only). */
            this.tempo = new ToggleAction(group, 'beatsync_tempo');

            /** Action. One-time beat sync (phase only). */
            this.phase = new ToggleAction(group, 'beatsync_phase');
        }
    }

    class BeatControls extends ControlGroup {
        /** @param {string} group */
        constructor(group) {
            super('beat');

            /** Read only. Whether we have just passed a beat during playback. */
            this.active = new DiscreteIndicator(group, 'beat_active', {
                none: 0,
                forward: 1,
                backward: 2
            });

            /** Read only. How far along the play position is between the previous and the next beat. */
            this.relativeDistance = new PercentIndicator(group, 'beat_distance', 0.0, 1.0);

            /** Read only. Frame position of the closest beat. */
            this.closestBeat = new FloatIndicator(group, 'beat_closest', Time.Frames);

            /** Read only. Frame position of the closest next beat. */
            this.nextBeat = new FloatIndicator(group, 'beat_next', Time.Frames);

            /** Read only. Frame position of the closest previous beat. */
            this.prevBeat = new FloatIndicator(group, 'beat_previous', Time.Frames);

            /** Action Group. One-shot beat sync actions. */
            this.beatSync = new BeatSyncControls(group);
        }
    }

    class BeatGridControls extends ControlGroup {
        /** @param {string} group */
        constructor(group) {
            super('beatGrid');

            /**
             * Control. Toggle the beatgrid/BPM lock state.
             *
             * Same as {@link PlaybackBpmControls.lock}.
             *
             * @since New in version 2.5.0.
             */
            this.lock = new ToggleControl(group, 'bpmlock');

            this.alignTo = Group({
                /** Action. Adjust the beatgrid to align the closest beat to the current play position. */
                currentPosition: new ToggleAction(group, 'beats_translate_curpos'),

                /** Action. Adjust the beatgrid to match another playing deck. */
                otherDeck: new ToggleAction(group, 'beats_translate_match_alignment'),
            });

            this.translate = DirectionalActions({
                /** Move beatgrid to an earlier position (i.e. shift beatgrid left by 10ms). */
                earlier: new ToggleAction(group, 'beats_translate_earlier'),

                /** Move beatgrid to a later position (i.e. shift beatgrid left by 10ms). */
                later: new ToggleAction(group, 'beats_translate_later'),

                /** Move beatgrid to an earlier or later position by `value * 10ms`. */
                move: new SizedEncoderAction(group, 'beats_translate_move'),
            });

            /** @since New in version 2.5.0. */
            this.undo = Group({
                /** Read only. Whether an undo for the last beatgrid adjustment is possible. */
                available: new ToggleIndicator(group, 'beats_undo_possible'),

                /** Action. Undo the last beatgrid adjustment made. */
                lastAdjustment: new ToggleAction(group, 'beats_undo_adjustment'),
            });
        }
    }

    /////////////////////////////////////////////////////////////////
    // Beatjump / Beatloop / Beatroll controls
    /////////////////////////////////////////////////////////////////

    /**
     * Controls for jumping forward or backward by some number of beats.
     */
    class BeatJumpControls extends ControlGroup {
        /** @param {string} group */
        constructor(group) {
            super();

            /**
             * Action. Jump forward (positive) or backward (negative) by the specified number of beats.
             *
             * If the loaded track has no beat grid then seconds are used instead of beats.
             *
             * @since New in version 2.0.0.
             */
            this.by = new BeatSizeAction(group, 'beatjump', BeatSize.Any);

            /**
             * Action Group. Jump forward or backward by a configurable number of beats.
             */
            // TODO: Use DirectionalActions?
            this.default = ActionGroup({
                /**
                 * Control. The current number of beats (or seconds if
                 * the track has no beat grid) to jump forward/backward.
                 *
                 * @since New in version 2.1.0.
                 */
                size: new BeatSizeControlGroup(group, 'beatjump_size', {
                    /**
                     * Action. Double the value of `beatjump_size`.
                     *
                     * @since New in version 2.4.0.
                     */
                    double: new ToggleAction(group, 'beatjump_size_double'),

                    /**
                     * Action. Halve the value of `beatjump_size`.
                     *
                     * @since New in version 2.4.0.
                     */
                    halve: new ToggleAction(group, 'beatjump_size_halve'),
                }),

                /**
                 * Jump forward by `beatjump_size`.
                 *
                 * If a loop is active, the loop is moved forward by X beats.
                 * If the loaded track has no beat grid, seconds are used instead of beats.
                 *
                 * @since New in version 2.1.0.
                 */
                forward: new ToggleAction(group, 'beatjump_forward'),

                /**
                 * Jump backward by `beatjump_size`.
                 *
                 * If a loop is active, the loop is moved backward by X beats.
                 * If the loaded track has no beat grid, seconds are used instead of beats.
                 *
                 * @since New in version 2.1.0.
                 */
                backward: new ToggleAction(group, 'beatjump_backward'),
            });

            /**
             * Action Group. Jump forward or backward by a fixed number of beats.
             */
            // TODO: Use DirectionalActions?
            this.fixed = GroupTemplate(BeatSize.PowerOfTwo, (size) => ({
                /**
                 * Action. Jump forward by the specified number of beats (or seconds if the track has no beat grid).
                 * If a loop is active, the loop is moved backward by X beats.
                 *
                 * @since New in version 2.0.0.
                 */
                forward: new ToggleAction(group, `beatjump_${size.decimal}_forward`),

                /**
                 * Action. Jump backward by the specified number of beats (or seconds if the track has no beat grid).
                 * If a loop is active, the loop is moved backward by X beats.
                 *
                 * @since New in version 2.0.0.
                 */
                backward: new ToggleAction(group, `beatjump_${size.decimal}_backward`),
            }));
        }
    }

    class BeatLoopEnabledControl extends ToggleControl {
        /** @param {0 | 1} newValue */
        setValue(newValue) {
            if (newValue !== 0) {
                super.setValue(newValue);
            } else if (this.getValue() !== 0) {
                // Write 0 only if our beatloop is still active.
                // This avoids accidentally disabling other beatloops
                // that have been enabled in the meantime.
                //
                // It could make sense to fix this in the Mixxx core,
                // as it is kind of a bug - writing 0 again should not
                // cause a state change.
                super.setValue(newValue);
            }
        }

        /** @param {number} newValue */
        setParameter(newValue) {
            if (newValue !== 0) {
                super.setParameter(newValue);
            } else if (this.getParameter() !== 0) {
                // Write 0 only if our beatloop is still active.
                // This avoids accidentally disabling other beatloops
                // that have been enabled in the meantime.
                //
                // It could make sense to fix this in the Mixxx core,
                // as it is kind of a bug - writing 0 again should not
                // cause a state change.
                super.setParameter(newValue);
            }
        }
    }

    // TODO: The "backward"/"reverse" variants always use LoopAnchor::End
    // while the default variant uses LoopAnchor::None (instead of LoopAnchor::Start)
    const beatloopControls = SubGroupTemplate(BeatSize.PowerOfTwo, (group, size) => ({
        /** Control. 1 if beatloop of length X is enabled, 0 if not. */
        enabled: new BeatLoopEnabledControl(group, `beatloop_${size.decimal}_enabled`),

        /**
         * Action. Activate a loop over the specified number of beats
         * (or seconds if the track has no beat grid).
         *
         * Depending on the state of {@link LoopControls.anchor} the loop is
         * created forwards or backwards from the current position.
         *
         * If there is a rolling beatloop active (`beatlooproll_X_activate` or `beatlooproll_X_activate`),
         * adopt that loop and quit slip mode. Releasing the rolling beatloop controls will have
         * no effect on the play position or loop state.
         */
        activate: new ToggleAction(group, `beatloop_${size.decimal}_activate`),

        /**
         * Action. Toggle a loop over X beats
         *
         * If the loaded track has no beat grid, seconds are used instead of beats.
         * Depending on the state of `loop_anchor`, the loop is created forwards
         * or backwards from the current position.
         */
        toggle: new ToggleAction(group, `beatloop_${size.decimal}_toggle`),

        backward: Group({
            enabled: new BeatLoopEnabledControl(group, `beatloop_r${size.decimal}_enabled`),
            activate: new ToggleAction(group, `beatloop_r${size.decimal}_activate`),
            toggle: new ToggleAction(group, `beatloop_r${size.decimal}_toggle`),
        }),
    }));

    // TODO: The "backward"/"reverse" variants always use LoopAnchor::End
    // while the default variant uses LoopAnchor::None (instead of LoopAnchor::Start)
    const beatlooprollControls = SubGroupTemplate(BeatSize.PowerOfTwo, (group, size) => ({
        /** Action. Activate a loop over X beats (or seconds if the track has no beat grid) from the current position. */
        activate: new ToggleAction(group, `beatlooproll_${size.decimal}_activate`),

        reverse: Group({
            /** Action. Activate a loop over X backwards (or seconds if the track has no beat grid) from the current position. */
            activate: new ToggleAction(group, `beatlooproll_r${size.decimal}_activate`),
        }),
    }));

    /////////////////////////////////////////////////////////////////
    // Loop controls
    /////////////////////////////////////////////////////////////////

    class LoopControls extends ControlGroup {
        /** @param {string} group */
        constructor(group) {
            super('loop');

            /** Control. Whether we are currently looping. */
            this.active = new ToggleControl(group, 'loop_enabled');

            this.activate = new ToggleAction(group, 'beatloop_activate');

            /** Action. Remove the stored loop (and disable it if it is active). */
            this.clear = new ToggleAction(group, 'loop_remove');

            /** Action. Disable looping if a loop is currently active. */
            this.exit = new ToggleAction(group, 'loop_exit');

            /**
             * Control. Define whether the loop is created and adjusted from its starting point or ending point.
             *
             * @since New in version 2.5.0.
             */
            this.anchor = new CyclicControl(group, 'loop_anchor', {
                start: 0,
                end: 1,
            });

            /**
             * Action. Toggle loop on/off and jump to loop-in point if loop is behind play position.
             *
             * @since New in version 2.1.0
             */
            this.reloop = new ToggleAction(group, 'reloop_toggle');

            /**
             * Action. Enable loop, jump to loop-in point and stop playback.
             *
             * @since New in version 2.1.0
             */
            this.reloopAndStop = new ToggleAction(group, 'reloop_andstop');

            /** Group. Get and adjust the loop-in point. */
            this.start = Group({
                /** Control. The player loop-in position in samples, or -1 if not set. */
                position: new IntegerControl(group, 'loop_start_position', Time.Frames),

                /** Action. Seek to the loop-in point. */
                goto: new ToggleAction(group, 'loop_in_goto'),

                /**
                 * Action. Set the loop-in point.
                 *
                 * If loop is disabled, sets the loop-in position to the current play position.
                 * If loop is enabled, press and hold to move loop-in position to the current play position.
                 * If quantize is enabled, {@link LoopControls.size} will be updated to reflect the new loop size.
                 */
                set: new HoldAction(group, 'loop_in'),

                /** Action. Clear the loop-in point. */
                clear: new TriggerAction(new IntegerControl(group, 'loop_start_position', Time.Frames), -1),
            });

            /** Group. Get and adjust the loop-out point. */
            this.end = Group({
                /** Control. The player loop-out position in samples, or -1 if not set. */
                position: new IntegerControl(group, 'loop_end_position', Time.Frames),

                /** Action. Seek to the loop-out point. */
                goto: new ToggleAction(group, 'loop_out_goto'),

                /**
                 * Action. Set the loop-out point.
                 *
                 * If loop is disabled, sets the loop-out position to the current play position.
                 * If loop is enabled, press and hold to move loop-out position to the current play position.
                 * If quantize is enabled, {@link LoopControls.size} will be updated to reflect the new loop size.
                 */
                set: new HoldAction(group, 'loop_out'),

                /** Action. Clear the loop-in point. */
                clear: new TriggerAction(new IntegerControl(group, 'loop_end_position', Time.Frames), -1),
            });

            /**
             * Control. The length of the loop in beats (or seconds if the track has no beat grid)
             * that will get set on `beatloop_activate`/`beatlooproll_activate`.
             *
             * Changing this will resize an existing loop if the length
             * of the loop matches `beatloop_size`.
             *
             * @since New in version 2.1.0.
             */
            this.size = new BeatSizeControlGroup(group, 'beatloop_size', {
                double: new ToggleAction(group, 'loop_double'),
                halve: new ToggleAction(group, 'loop_halve'),
                scale: new FloatAction(group, 'loop_scale'),
            });

            this.move = Group({
                /**
                 * Move loop forward by X beats (positive) or backward by X beats (negative).
                 * Seconds are used instead of beats if the loaded track has no beat grid.
                 *
                 * If a saved loop is currently enabled, the modification is saved to the hotcue slot immediately.
                 */
                by: new BeatSizeAction(group, 'loop_move'),

                // TODO: Use DirectionalActions?
                fixed: GroupTemplate(BeatSize.PowerOfTwo, size => ({
                    /**
                     * Move loop in and out points backward by X beats.
                     * Seconds are used instead of beats if the loaded track has no beat grid.
                     *
                     * If a saved loop is currently enabled, the modification is saved to the hotcue slot immediately.
                     */
                    backward: new ToggleAction(group, `loop_move_${size.decimal}_backward`),

                    /**
                     * Move loop in and out points forward by X beats.
                     * Seconds are used instead of beats if the loaded track has no beat grid.
                     *
                     * If a saved loop is currently enabled, the modification is saved to the hotcue slot immediately.
                     */
                    forward: new ToggleAction(group, `loop_move_${size.decimal}_forward`),
                })),
            });
        }
    }

    /////////////////////////////////////////////////////////////////
    // Intro / Outro controls
    /////////////////////////////////////////////////////////////////

    class SimpleCuePointControls extends ControlGroup {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            super();

            /**
             * Action. Unset this cue point.
             */
            this.clear = new ToggleAction(group, `${name}_clear`);

            /**
             * Indicator. Whether this cue point has been set.
             */
            this.enabled = new ToggleIndicator(group, `${name}_enabled`);

            /**
             * Action. Jump to this cue point.
             */
            this.goto = new ToggleAction(group, `${name}_goto`);

            /**
             * Control. The position of this cue point in samples, or -1 if not set.
             */
            this.position = new IntegerControl(group, `${name}_position`, Time.Frames);

            /**
             * Action. Set cue point to the current play position.
             * Snaps to nearest beat if quantize is enabled.
             */
            this.set = new ToggleAction(group, `${name}_set`);

            /**
             * Action. If cue point is set, jumps to the cue point, else set the cue point to
             * the current play position. Snaps to nearest beat if quantize is enabled.
             */
            this.setOrGoto = new ToggleAction(group, `${name}_activate`);
        }
    }

    class SimpleCueRangeControls extends ControlGroup {
        /**
         * @param {string} group
         * @param {string} start
         * @param {string} end
         */
        constructor(group, start, end) {
            super();

            /** The start of this range. */
            this.start = new SimpleCuePointControls(group, start);

            /** The end of this range. */
            this.end = new SimpleCuePointControls(group, end);
        }
    }

    /////////////////////////////////////////////////////////////////
    // Cue controls
    /////////////////////////////////////////////////////////////////


    /**
     * @template R
     * @augments Control<number, R>
     */
    class ToggleActionWithVelocity extends Action {
        /**
         * @param {Control<0 | 1, R>} toggleControl
         * @param {Control<number, any>} velocityControl
         */
        constructor(toggleControl, velocityControl) {
            super(undefined, undefined);

            this.toggleControl = toggleControl;
            this.velocityControl = velocityControl;

            this.group = toggleControl.group;
            this.name = toggleControl.name;

            this.valueType = velocityControl.valueType;
            this.valueUnit = velocityControl.valueUnit;
            this.possibleValues = velocityControl.possibleValues;
        }

        /**
         * Trigger this action by setting the underlying control to 1,
         * and then back to 0 again.
         *
         * @param {number} velocity
         */
        __call(velocity) {
            this.now(velocity);
        }

        /**
         * Trigger this action by setting the underlying control to 1,
         * and then back to 0 again.
         *
         * @param {number} velocity
         */
        now(velocity) {
            this.value.set(velocity);
            this.value.set(0);
        }

        /**
         * @param {(value: number) => void} callback Function to be called when the control's value changes
         * @returns {ScriptConnection}
         */
        onChange(callback) {
            const id = `<virtual-${Math.random()}>`;

            /** @type {ScriptConnection & { callback: (value: number) => void }} */
            let connection;
            let lastToggle = this.toggleControl.getValue();
            let lastVelocity = this.velocityControl.getValue();

            /** @type {ScriptConnection | undefined} */
            let toggleConnection = this.toggleControl.onChange(value => {
                lastToggle = value;
                if (lastToggle > 0) {
                    connection.callback(value);
                } else {
                    connection.callback(0);
                }
            });

            /** @type {ScriptConnection | undefined} */
            let velocityConnection = this.toggleControl.onChange(value => {
                lastVelocity = value;
                if (lastToggle > 0) {
                    connection.callback(value);
                } else {
                    connection.callback(0);
                }
            });


            let connected = false;
            connection = {
                /** @type {string} */
                id: id,

                /** @type {(value: number) => void} */
                callback: callback,

                /** @type {boolean} */
                get isConnected() { return connected; },

                /** @returns {boolean} */
                disconnect: () => {
                    const wasConnected = connected;
                    if (wasConnected) {
                        connected = false;
                        toggleConnection?.disconnect();
                        velocityConnection?.disconnect();
                        toggleConnection = undefined;
                        velocityConnection = undefined;
                    }
                    return wasConnected;
                },

                /** @returns {void} */
                trigger: () => {
                    // Pass the control's value (not the parameter value or the representation)
                    // to mirror the behavior of Mixxx's engine code.
                    lastToggle = this.toggleControl.getValue();
                    lastVelocity = this.velocityControl.getValue();
                    if (lastToggle > 0) {
                        connection.callback(lastVelocity);
                    } else {
                        connection.callback(0);
                    }
                },
            }
            return connection;
        }

        /** @returns {number} */
        getValue() {
            if (this.toggleControl.getParameter() > 0) {
                return this.velocityControl.getValue();
            } else {
                return 0;
            }
        }

        /** @param {number} newValue */
        setValue(newValue) {
            if (newValue > 0) {
                this.velocityControl.setValue(newValue);
                this.toggleControl.setParameter(1);
            } else {
                this.toggleControl.setParameter(0);
            }
        }

        /** @returns {number} */
        getParameter() {
            if (this.toggleControl.getParameter() > 0) {
                return this.velocityControl.getParameter();
            } else {
                return 0;
            }
        }

        /** @param {number} newValue */
        setParameter(newValue) {
            if (newValue > 0) {
                this.velocityControl.setParameter(newValue);
                this.toggleControl.setParameter(1);
            } else {
                this.toggleControl.setParameter(0);
            }
        }

        /**
         * @param {number} value
         * @returns {number}
         */
        parameterForValue(value) {
            return this.velocityControl.parameterForValue(value);
        }
    }

    ToggleActionWithVelocity.prototype.interactionType = InteractionType.press;
    ToggleActionWithVelocity.prototype.setTo = ToggleControl.prototype.setTo;

    class MainCueControls extends ControlGroup {
        /**
         * @param {string} group
         */
        constructor(group) {
            super('cue');

            /**
             * Control. The current position of the cue point in samples.
             * -1 if the cue point is not set.
             *
             * See also {@link Hotcue.start}.
             */
            this.point = new NumericControl(group, 'cue_point', Time.Frames);

            /**
             * Action. Set a cue point at the current location.
             *
             * See also {@link Hotcue.set}
             */
            this.set = new ToggleAction(group, 'cue_set');

            /**
             * Action. Delete the already set cue point.
             *
             * See also {@link Hotcue.clear}.
             */
            this.clear = new ToggleAction(group, 'cue_clear');

            /**
             * Action. If the cue point is set, seek to the cue point.
             *
             * See also {@link Hotcue.goto}.
             */
            this.goto = new ToggleAction(group, 'cue_goto');

            /**
             * Action: If the cue point is set, seek to the cue point and start playback.
             *
             * See also {@link Hotcue.gotoAndPlay}.
             *
             * @since New in version 1.11.0.
             */
            this.gotoAndPlay = new ToggleAction(group, 'cue_gotoandplay');


            /**
             * Action. If the cue point is set, seek to the cue point and start playback.
             * The parameter value is used to set the volume of this channel.
             */
            this.gotoAndPlayWithVolume = new ToggleActionWithVelocity(
                new ToggleAction(group, 'cue_gotoandplay'),
                new FloatControlGroup(group, 'volume'),
            );

            /**
             * Action. If the cue point is set, seek to the cue point and stop playback.
             *
             * See also {@link Hotcue.gotoAndStop}.
             *
             * @since New in version 1.11.0.
             */
            this.gotoAndStop = new ToggleAction(group, 'cue_gotoandstop');

            /**
             * Action. Play from the cue point until released (set to 0).
             * Press Play/Pause while previewing to exit preview mode.
             *
             * See also {@link Hotcue.activatePreview}.
             */
            this.preview = new HoldAction(group, 'cue_preview');

            /**
             * Control. Represents the currently chosen cue mode.
             * This is a global setting that always applies to all decks.
             */
            this.mode = new DiscreteControl(group, 'cue_mode', {
                /**
                 * If playing, return to cue point and stop playback.
                 * If stopped, set cue point at the current location.
                 * If stopped and at cue point, play from that point until released (set to 0).
                 */
                mixxx: 0,

                /**
                 * Same as default `mixxx` mode, but the buttons are more flashy matching a Pioneer CDJ player.
                 * Sometimes referred to as "CDJ" mode.
                 */
                pioneer: 1,

                /**
                 * If playing, return to cue point and stop playback (same as `mixxx` mode).
                 * If stopped, tap Cue button to jump to the cue point, or press Play/Pause
                 * to set the cue point at the current location and start playback.
                 * If stopped and at cue point, play from that point until released (set to 0) (same as `mixxx` mode).
                 */
                denon: 2,

                /**
                 * Same as `denon` mode, but without a flashing Play/Pause button.
                 */
                numark: 3,

                /**
                 * Same as default `mixxx` mode, but without blinking indicators.
                 */
                mixxx_no_blinking: 4,

                /**
                 * Stop playback, go to cue point and play after release.
                 * If already stopped, set a cue point at the current location.
                 */
                cue_and_play: 5,
            });

            /**
             * Indicator. Indicates the blinking pattern of the CUE button
             * (i.e. 1 if the button is illuminated, 0 otherwise),
             * depending on the chosen cue mode (see {@link MainCueControls.mode}).
             *
             * @since New in version 2.0.0.
             * @see {@link indicatorControls.cue}
             */
            this.indicator = new ToggleIndicator(group, 'cue_indicator');

            /**
             * Action. Represents a Cue button with the user-configured cue button mode.
             *
             * See also {@link MainCueControls.mode}.
             */
            this.default = new Control(group, 'cue_default');

            /**
             * Action. Represents a Cue button that is always in CDJ (aka. Mixxx/Pioneer) mode.
             *
             * If playing, return to cue point and stop playback.
             * If stopped, set cue point at the current location.
             * If stopped and at cue point, plays from that point until released (set to 0).
             *
             * @since New in version 1.10.0.
             */
            this.cdj = new HoldAction(group, 'cue_cdj');

            /**
             * Action. Stop playback, go to cue point and play after release (CUP button behavior).
             * If already stopped, set a cue point at the current location.
             *
             * @since New in version 2.1.0.
             */
            this.play = new HoldAction(group, 'cue_play');
        }
    }

    /////////////////////////////////////////////////////////////////
    // Hotcue controls
    /////////////////////////////////////////////////////////////////

    const hotcueTypeValues = /** @type {const} */({
        /** Hotcue is not set. */
        invalid: 0,
        /** A hotcue that represents a regular cue point. */
        hotcue: 1,
        /** A hotcue that represents a saved loop. */
        loop: 4,
        /** A hotcue that represents a saved jump. */
        jump: 5,
        /** The main cue point (not used for hotcues). */
        main: 2,
        /** Unused (not used for hotcues). */
        beat: 3,
        /** The intro range (not used for hotcues). */
        intro: 6,
        /** The outro range (not used for hotcues). */
        outro: 7,
        /** The range that covers the beginning and end of audible sound; not shown to user. */
        "-60dB sound": 8,
    });

    /** @typedef {keyof typeof hotcueTypeValues}  */
    /** @satisfies {Record<string, HotcueType>} */
    const HotcueType = /** @type {const} */({
        /** Hotcue is not set. */
        Invalid: 'invalid',
        /** A hotcue that represents a regular cue point. */
        Regular: 'hotcue',
        /** A hotcue that represents a saved loop. */
        Loop: 'loop',
        /** A hotcue that represents a saved jump. */
        Jump: 'jump',
    });

    class Hotcue extends ControlGroup {
        /**
         * @param {string} group
         * @param {number} hotcue
         */
        constructor(group, hotcue) {
            super('hotcue');

            ////////////
            // Status //
            ////////////

            /** Indicator. Whether this hotcue slot is set, active or empty. */
            this.status = new DiscreteIndicator(group, `hotcue_${hotcue}_status`, {
                /** Hotcue is not set. */
                empty: 0,
                /** Hotcue is set and can be used. */
                set: 1,
                /** Hotcue is currently active (this only applies to {@link HotcueType.Loop} hotcues while their loop is enabled). */
                active: 2,
            });

            /** Indicator. The type of the hotcue in this slot (i.e. “Hotcue”, “Loop”, “Jump”, ...). */
            this.type = new DiscreteIndicator(group, `hotcue_${hotcue}_type`, hotcueTypeValues);

            /** Control. The color of the hotcue, or -1 if the hotcue is not set. y*/
            this.color = new IntegerControl(group, `hotcue_${hotcue}_color`, Color.RGBColorCode);

            /** Control. The start position of this hotcue in samples, or -1 if not set. */
            this.start = new NumericControl(group, `hotcue_${hotcue}_position`, Time.Frames);

            /** Control. The end position of this hotcue in samples, or -1 if not set. */
            this.end = new NumericControl(group, `hotcue_${hotcue}_endposition`, Time.Frames);

            //////////////
            // Activate //
            //////////////

            /**
             * Action. "Activate" this hotcue slot, which has a different effect depending on the current state:
             *
             * If hotcue X is **not** set:
             *
             * - Set a {@link HotcueType.Regular} hotcue at the current play position.
             *
             * - In case a loop is currently {@link LoopControls.active|enabled},
             *   the loop will be saved as a {@link HotcueType.Loop} hotcue instead.
             *
             * If hotcue X is **set**, the deck is currently **playing** and {@link Hotcue.type}...:
             *
             * - ...is {@link HotcueType.Regular}, the player seeks to the saved play position.
             *
             * - ...is {@link HotcueType.Loop}, looping will be enabled and the loop controls (i.e.
             *   {@link LoopControls.start}, {@link LoopControls.end} and {@link LoopControls.size})
             *   will be set accordingly.
             *
             *   Just like {@link LoopControls.reloop}, the player seeks back to the loop start when
             *   the current play position is behind the loop, andenabled without a seek when it is
             *   in front of or inside the loop. This allows a loop catching behavior on one hand and
             *   a jump back when the loop has been exited by just triggering this control.
             *
             * - ...is {@link HotcueType.Jump}, the jump will be “armed” when set to 1, meaning that
             *    the deck will perform the jump to the hotcue when the play position reaches the
             *    hotcue’s {@link start|“from” position} (marked with a circular arrow on the waveform).
             *
             *    If the play position is after the saved jump positions (both {@link start|“from”}
             *    and {@link end|“to”}), it will bring the playback to the {@link end|“to”} position.
             *
             * If hotcue X is **set** and the deck is currently **stopped**:
             *
             * - Setting the control to 1 when the track is currently not playing (i.e.
             *   {@link PlayControls.playing} is set to 0) will start **hotcue previewing**.
             *
             *   After resetting the control to 0, playback will usually be stopped and the player
             *   will seek to the hotcue position. If {@link PlayControls.playing} is set
             *   to 1 while previewing is active, the playback will continue and no seek occurs.
             *
             * @see {@link Hotcue.activateCue} for explicitly setting a regular cue point
             * @see {@link Hotcue.activateLoop} for explicitly setting a saved loop
             */
            this.activate = new ToggleAction(group, `hotcue_${hotcue}_activate`);

            /**
             * Action. Identical to {@link activate}, but always sets a regular cue point,
             * regardless of whether a loop is enabled or not. This control can be used for
             * controllers that have dedicated hotcue/saved loop pad modes.
             *
             * @see {@link HotcueType.Regular}
             * @see {@link Hotcue.activateLoop} for explicitly setting a saved loop
             */
            this.activateCue = new ToggleAction(group, `hotcue_${hotcue}_activatecue`);

            /**
             * Action. Identical to {@link activate}, but always sets a saved loop,
             * regardless of whether a loop is enabled or not. This control can be used for
             * controllers that have dedicated hotcue/saved loop pad modes.
             *
             * If no loop is available, this sets and enables a beat loop of {@link LoopControls.size}.
             * Seconds are used instead of beats if the loaded track has no beat grid.
             *
             * @see {@link HotcueType.Loop}
             * @see {@link Hotcue.activateCue} for explicitly setting a regular cue point
             */
            this.activateLoop = new ToggleAction(group, `hotcue_${hotcue}_activateloop`);

            /**
             * Action. Start previewing this hotcue. Identical to {@link activate}, but
             * forces the player into preview mode even when it is already playing.
             *
             * After resetting the control to 0, playback will be stopped and the player
             * will seek to the hotcue position. If {@link PlayControls.playing} is set
             * to 1 while previewing is active, the playback will continue and no seek occurs.
             */
            this.activatePreview = new HoldAction(group, `hotcue_${hotcue}_activate_preview`);

            /**
             * Action. Enables or disables a loop from the position of hotcue X.

             * If X is a saved loop, that loop will be used, otherwise it will set a
             * beatloop of {@link LoopControls.size} (i.e. `beatloop_size`) from the cue position.
             * Seconds are used instead of beats when the loaded track has no beat grid.
             *
             * In case the hotcue is not set, this control will set a regular cue point at the
             * current position and start a beatloop. This control can be used to map the primary
             * action of the **“Cue Loop”** performance pad mode on Serato-style controllers.
             *
             * @see {@link Hotcue.gotoAndLoop}
             * @since New in version 2.4.0.
             */
            this.cueLoop = new ToggleControl(group, `hotcue_${hotcue}_cueloop`);

            /////////
            // Set //
            /////////

            /**
             * Action. Set a hotcue of {@link type} {@link HotcueType.Regular} at the current play position.
             * In case a loop is currently {@link LoopControls.active|enabled},
             * the loop will be saved as a hotcue of {@link type} {@link HotcueType.Loop} instead.
             */
            this.set = new ToggleAction(group, `hotcue_${hotcue}_set`);

            /**
             * Action. Identical to {@link Hotcue.set}, but always sets a regular cue point (i.e. {@link HotcueType.Regular}),
             * regardless of whether a loop is enabled or not. This control can be used for
             * controllers that have dedicated hotcue/saved loop pad modes.
             *
             * @see {@link Hotcue.activateLoop} for explicitly setting a saved loop
             */
            this.setCue = new ToggleAction(group, `hotcue_${hotcue}_setcue`);

            /**
             * Identical to {@link Hotcue.set}, but this always saves a loop (i.e. {@link Hotcue.type} is {@link HotcueType.Loop}),
             * regardless of whether a loop is enabled or not. This control can be used for
             * controllers that have dedicated hotcue/saved loop pad modes.
             *
             * If no loop is available, this sets and enables a beat loop of {@link LoopControls.size} (i.e. `beatloop_size`).
             * Seconds are used instead of beats if the loaded track has no beat grid.
             *
             */
            this.setLoop = new ToggleAction(group, `hotcue_${hotcue}_setloop`);

            //////////
            // Goto //
            //////////

            /** Action. Seek the player to the hotcue’s position. */
            this.goto = new ToggleAction(group, `hotcue_${hotcue}_goto`);

            /**
             * Action. Seek the player to the hotcue’s position, enable looping and start playback.
             *
             * If the hotcue is a saved loop (i.e. of {@link type} {@link HotcueType.Loop}),
             * the loop is enabled, otherwise a beatloop of {@link LoopControls.size}
             * (i.e. `beatloop_size`) is set from the hotcue’s position.
             *
             * This control can be used to map the secondary action of the
             * **“Cue Loop”** performance pad mode on Serato-style controllers.
             *
             * @see {@link Hotcue.cueLoop}
             * @since New in version 2.4.0.
             */
            this.gotoAndLoop = new ToggleAction(group, `hotcue_${hotcue}_gotoandloop`);

            /** Action. Seek the player to the hotcue’s position and start playback. */
            this.gotoAndPlay = new ToggleAction(group, `hotcue_${hotcue}_gotoandplay`);

            /** Action. Seek the player to the hotcue’s position and stop playback. */
            this.gotoAndStop = new ToggleAction(group, `hotcue_${hotcue}_gotoandstop`);

            ///////////
            // Clear //
            ///////////

            /** Action. Remove this hotcue. */
            this.clear = new ToggleAction(group, `hotcue_${hotcue}_clear`);

            //////////
            // Swap //
            //////////

            /**
             * Action. Swap the numbers of this hotcue with the specified, second hotcue.
             *
             * @since New in version 2.6.0.
             */
            this.swap = new IntegerAction(group, `hotcue_${hotcue}_swap`, Hotcue.Number);
        }
    }

    Hotcue.Number = Hotcue_.Number;

    /////////////////////////////////////////////////////////////////
    // Cue controls
    /////////////////////////////////////////////////////////////////

    class CueControls extends ControlGroup {
        /** @param {string} group */
        constructor(group) {
            super('cues');

            /**
             * Group. Actions for sorting cue points.
             */
            this.sort = Group({
                /**
                 * Action group. Sort hotcues by their position in the track.
                 */
                hotcues: ActionGroup({
                    /**
                     * Action. Sort hotcues by their position in the track.
                     * Unset hotcue slots remain as-is.
                     *
                     * @since New in version 2.6.0.
                     */
                    keepEmpty: new ToggleAction(group, 'sort_hotcues'),

                    /**
                     * Action. Sort hotcues by their position in the track.
                     * Unset hotcue slots are filled.
                     *
                     * @since New in version 2.6.0.
                     */
                    removeEmpty: new ToggleAction(group, 'sort_hotcues_remove_offsets'),
                })
            });

            /**
             * Action group. Shift all cue points forward or backward.
             */
            this.shift = DirectionalActions({
                /**
                 * Shift all cue markers left by 10ms.
                 *
                 * @since New in version 2.3.0.
                 */
                earlier: new ToggleAction(group, 'shift_cues_earlier'),

                /**
                 * Shift all cue markers left by 1ms.
                 *
                 * @since New in version 2.3.0.
                 */
                earlierSmall: new ToggleAction(group, 'shift_cues_earlier_small'),

                /**
                 * Shift all cue markers right by 10ms.
                 *
                 * @since New in version 2.3.0.
                 */
                later: new ToggleAction(group, 'shift_cues_later'),

                /**
                 * Shift all cue markers right by 1ms.
                 *
                 * @since New in version 2.3.0.
                 */
                laterSmall: new ToggleAction(group, 'shift_cues_later_small'),
            });

            /**
             * Group. The main cue point for the song.
             */
            this.mainCue = new MainCueControls(group);

            /**
             * Group. The position or range of the song's intro section.
             *
             * @since New in version 2.3.0.
             */
            this.intro = new SimpleCueRangeControls(group, 'intro_start', 'intro_end');

            /**
             * Group. The position or range of the song's outro section.
             *
             * @since New in version 2.3.0.
             */
            this.outro = new SimpleCueRangeControls(group, 'outro_start', 'outro_end');

            /**
             * Group. The position and other information of the specified hotcue.
             */
            this.hotcue = IndexedGroup(num => new Hotcue(group, num), false, Hotcue.Number);
        }
    }

    /////////////////////////////////////////////////////////////////
    // Waveform controls
    /////////////////////////////////////////////////////////////////

    class WaveformZoomControl extends FloatControl {
        /** Action. Waveform Zoom Out. */
        get up() {
            return new ToggleAction(this.group, `${this.name}_up`);
        }

        /** Action. Waveform Zoom In. */
        get down() {
            return new ToggleAction(this.group, `${this.name}_down`);
        }

        /** Action. Waveform Zoom Out. */
        get out() {
            return this.up();
        }

        /** Action. Waveform Zoom In. */
        get in() {
            return this.down();
        }

        /** Action. Return to default waveform zoom level */
        get setToDefault() {
            return new ToggleAction(this.group, `${this.name}_set_default`);
        }
    }

    /**
     * Provides controls for manipulating the waveform display.
     */
    class PlayerWaveformControls extends ControlGroup {
        /** @param {string} group */
        constructor(group) {
            super('waveform');

            /** Group. Get and/or manipulate the current waveform zoom level. */
            this.zoom = new WaveformZoomControl(group, 'waveform_zoom', Unit.percent, 1.0, 10.0);
        }
    }

    /////////////////////////////////////////////////////////////////
    // Stem controls
    /////////////////////////////////////////////////////////////////

    /**
     * Stem decks, as represented by `[ChannelN_StemM]`, are per-stem subgroups
     * for a stem track loaded in `[ChannelN]`.
     *
     * M ranges from 1 to `[ChannelN],stem_count` (usually 2-4) and refers to one stem
     * (for example vocals, drums, bass, or other) with its own controls.
     *
     * @since New in version 2.6.0.
     */
    class Stem extends ControlGroup {
        /**
         * @param {number} deckNumber
         * @param {number} stemNumber
         */
        constructor(deckNumber, stemNumber) {
            const group = Stem.getGroup(deckNumber, stemNumber);
            super('stem');
            this.number = stemNumber;
            this.index = stemNumber - 1;

            /** Control. The color assigned to this stem. */
            this.color = new IntegerControl(group, 'color', Color.RGBColorCode);

            /** Control. Mute this channel. */
            this.mute = new ToggleControl(group, 'mute');

            /** Control. Volume for this channel. */
            this.volume = new FloatControlGroup(group, 'volume');

            /**
             * Indicators. Volume level indicator for this channel.
             *
             * Outputs the current instantaneous volume for one or more
             * of the stereo channels.
             */
            this.vuMeter = Group({
                both: new FloatIndicator(group, 'vu_meter'),
                left: new FloatIndicator(group, 'vu_meter_left'),
                right: new FloatIndicator(group, 'vu_meter_right'),
            });

            /** Group. Configure the quick effects applied to this channel. */
            this.quickEffect = new EffectUnit(`[QuickEffectRack1_${group}]`);
        }

        /**
         * @param {number} deckNumber The number of the deck ranging between 1 and `[App],num_decks`.
         * @param {number} stemNumber The number of the stem raning between 1 and `[Channel{deckNumber}],stem_count`.
         * @returns {string}
         */
        static getGroup(deckNumber, stemNumber) {
            return `[Channel${deckNumber}Stem]`; // [Channel1Stem1], [Channel2Stem5], ...
        }
    }

    Stem.Number = Stem_.Number;

    /////////////////////////////////////////////////////////////////
    // Deck / PreviewDeck / Sampler controls
    /////////////////////////////////////////////////////////////////

    class Player extends ControlGroup {
        /**
         * @param {string} group
         * @param {string} type
         */
        constructor(group, type) {
            super(type);

            this.indicators = indicatorControls(group);
            this.controls = new PlayControls(group);
            this.playback = new PlaybackControls(group);
            this.track = new TrackControls(group);
            this.waveform = new PlayerWaveformControls(group);
            this.vinylControl = new VinylControlControls(group);

            this.beat = new BeatControls(group);
            this.beatGrid = new BeatGridControls(group);
            this.beatjump = new BeatJumpControls(group);
            this.beatloop = beatloopControls(group);
            this.beatlooproll = beatlooprollControls(group);
            this.loop = new LoopControls(group);
            this.cues = new CueControls(group);

            /** Group. Configure the equalizer effects applied to this channel/player. */
            this.equalizer = new EffectUnit(`[EqualizerRack1_${group}]`);

            /** Group. Configure the quick effects applied to this channel. */
            this.quickEffect = new EffectUnit(`[QuickEffectRack1_${group}]`);

            /** Control. Mute this channel/player. */
            this.mute = new ToggleControl(group, 'mute');

            /** Control. The crossfader side this channel/player is associated with. */
            this.crossfaderOrientation = new OrientationControlGroup(group, 'orientation');

            /** Control. Adjust the pre-fader gain of the track (to avoid clipping). */
            this.pregain = new FloatControlGroup(group, 'pregain', undefined, 0.0, 4.0);

            /** Control. Volume for this channel. */
            this.volume = new FloatControlGroup(group, 'volume');

            /**
             * Indicators. Peak level indicator for this channel/player.
             *
             * Indicates when the signal is clipping (too loud for the hardware and is being distorted)
             * for one or more of the stereo channels.
             */
            this.peakIndicator = Group({
                both: new ToggleIndicator(group, 'peak_indicator'),
                left: new ToggleIndicator(group, 'peak_indicator_left'),
                right: new ToggleIndicator(group, 'peak_indicator_right'),
            });

            /**
             * Indicators. Volume level indicator for this channel/player.
             *
             * Outputs the current instantaneous volume for one or more
             * of the stereo channels.
             */
            this.vuMeter = Group({
                both: new FloatIndicator(group, 'vu_meter'),
                left: new FloatIndicator(group, 'vu_meter_left'),
                right: new FloatIndicator(group, 'vu_meter_right'),
            });
        }
    }

    /**
     * Each deck in Mixxx corresponds to a [ChannelN] group.
     * Whenever you see [ChannelN], think “Deck N”.
     * N can range from 1 to the number of active decks in Mixxx.
     *
     * Use {@link RootControls.deck|controls.deck(i)} to get an instance.
     */
    class Deck extends Player {
        /** @param {number} number */
        constructor(number) {
            const group = Deck.getGroup(number);
            super(group, 'deck');
            this.number = number;
            this.index = number - 1;

            /**
             * Indicator. The number of stems available for the loaded track.
             * 0 means the deck is not a stem deck.
             *
             * @since New in version 2.6.0.
             */
            this.stemCount = new CountIndicator(group, 'stem_count');

            /**
             * Group. Access controls for the specified stem.
             *
             * @since New in version 2.6.0
             */
            this.stem = IndexedGroup(stemNumber => new Stem(number, stemNumber), false, Stem.Number);
        }

        /**
         * @param {number} number The number of the deck ranging between 1 and `[App],num_decks`.
         * @returns {string}
         */
        static getGroup(number) {
            return `[Channel${number}]`; // [Channel1], [Channel2], ...
        }
    }

    /**
     * Preview decks are identical to regular decks, but are used for previewing tracks;
     * their controls mirror {@link Deck|regular decks}.
     *
     * Use {@link RootControls.previewDeck|controls.previewDeck} to get the default preview deck,
     * or  {@link RootControls.previewDeck|controls.previewDeck(i)} to get another preview deck instance.
     */
    class PreviewDeck extends Player {
        /** @param {number} [number = 1] */
        constructor(number = 1) {
            super(PreviewDeck.getGroup(number), 'previewDeck');
            this.number = number;
            this.index = number - 1;
        }

        /**
         * @param {number} [number=1] The number of the preview deck ranging between 1 and `[App],num_preview_decks`.
         * @returns {string}
         */
        static getGroup(number = 1) {
            return `[PreviewDeck${number}]`; // [PreviewDeck1], [PreviewDeck2], ...
        }
    }

    const DefaultPreviewDeck_ = class DefaultPreviewDeck extends PreviewDeck {
        /**
         * Retrieve a non-default preview deck.
         *
         * @param {number} number The number of the deck ranging between 1 and `[App],num_decks`.
         * @returns {PreviewDeck}
         */
        __call(number) {
            return new PreviewDeck(number);
        }
    }

    /** @typedef {InstanceType<typeof DefaultPreviewDeck>} DefaultPreviewDeck */
    const DefaultPreviewDeck = AsCallableConstructor(DefaultPreviewDeck_);

    /**
     * Sample decks are identical to regular decks, but are used for playing samples;
     * their controls mirror {@link Deck|regular decks}.
     *
     * Use {@link RootControls.sampler|controls.sampler(i)} to get an instance.
     */
    class Sampler extends Player {
        /** @param {number} number */
        constructor(number) {
            super(Sampler.getGroup(number), 'sampler');
            this.number = number;
            this.index = number - 1;
        }

        /**
         * @param {number} number The number of the sampler ranging between 1 and `[App],num_samplers`.
         * @returns {string}
         */
        static getGroup(number) {
            return `[Sampler${number}]`; // [Sampler1], [Sampler2], ...
        }
    }

    Deck.Number = Deck_.Number;
    PreviewDeck.Number = PreviewDeck_.Number;
    Sampler.Number = Sampler_.Number;

    /////////////////////////////////////////////////////////////////
    // Root controls
    /////////////////////////////////////////////////////////////////

    class RootControls extends ControlGroup {
        constructor() {
            super('ROOT');

            this.app = appControls;
            this.skin = new SkinControls();
            this.autoDJ = new AutoDJControls();
            this.library = new LibraryControls();
            this.mixer = new MixerControls();
            this.recording = new RecordingControls();
            this.liveStreaming = new BroadcastControls();
            this.vinylControl = new GlobalVinylControlControls();
            this.effectRack = IndexedGroup(EffectRack, true);
            this.auxiliary = IndexedGroup(Auxiliary, true);
            this.microphone = IndexedGroup(Microphone, true);
            this.deck = IndexedGroup(Deck, true);
            this.previewDeck = new DefaultPreviewDeck(1);
            this.sampler = IndexedGroup(Sampler, true);
        }
    }

    const root = new RootControls();

    return {
        // Debug flags
        debug: debugOptions,

        // Utilities
        sym: sym,

        // Virtual Controls
        /**
         * Use this as the group for virtual controls that aren't actually backed
         * by a Mixxx engine control. This is useful e.g. for shift buttons,
         * as well as for prototyping.
         *
         * @readonly
         */
        VIRTUAL: VIRTUAL_GROUP,

        // Metadata types
        InteractionType: InteractionType,
        ValueType: ValueType,
        Unit: Unit,
        ShortUnit: ShortUnit,
        ParameterType: ParameterType,
        ParameterTypeMetadata: ParameterTypeMetadata,
        Time: Time,

        // Data types
        BeatSize: BeatSize,
        MusicalKey: MusicalKey,
        KeyNotation: KeyNotation,
        SortColumn: SortColumn,
        Color: Color,

        // Controls
        Control: Control,
        ToggleControl: ToggleControl,
        DiscreteControl: DiscreteControl,
        CyclicControl: CyclicControl,
        NumericControl: NumericControl,
        IntegerControl: IntegerControl,
        FloatControl: FloatControl,

        SelectorControl: SelectorControl,
        FloatControlGroup: FloatControlGroup,
        PercentControlGroup: PercentControlGroup,
        OrientationControl: OrientationControl,
        OrientationControlGroup: OrientationControlGroup,

        // Indicators
        Indicator: Indicator,
        DiscreteIndicator: DiscreteIndicator,
        ToggleIndicator: ToggleIndicator,
        NumericIndicator: NumericIndicator,
        IntegerIndicator: IntegerIndicator,
        FloatIndicator: FloatIndicator,

        CountIndicator: CountIndicator,
        PercentIndicator: PercentIndicator,
        KeyIndicator: KeyIndicator,

        // Actions
        Action: Action,
        ToggleAction: ToggleAction,
        HoldAction: HoldAction,
        ParameterizedAction: ParameterizedAction,
        IntegerAction: IntegerAction,
        FloatAction: FloatAction,
        BeatSizeAction: BeatSizeAction,
        EncoderAction: EncoderAction,
        SizedEncoderAction: SizedEncoderAction,

        // Control Groups
        ControlGroup: ControlGroup,
        Group: Group,
        SubGroupTemplate: SubGroupTemplate,
        Template: Template,

        // Specific controls
        all: root,
        app: root.app,
        skin: root.skin,
        autoDJ: root.autoDJ,
        library: root.library,
        mixer: root.mixer,
        recording: root.recording,
        liveStreaming: root.liveStreaming,
        vinylControl: root.vinylControl,
        effectRack: root.effectRack,
        auxiliary: root.auxiliary,
        microphone: root.microphone,
        deck: root.deck,
        previewDeck: root.previewDeck,
        sampler: root.sampler,

        ExternalInput: ExternalInput,
        Auxiliary: Auxiliary,
        Microphone: Microphone,
        Player: Player,
        Deck: Deck,
        Stem: Stem,
        PreviewDeck: PreviewDeck,
        Sampler: Sampler,
        ExternalOutput: ExternalOutput,
        MainOutput: MainOutput,
        BoothOutput: BoothOutput,
        HeadphoneOutput: HeadphoneOutput,
    };
})();

/////////////////////////////////////////////////////////////////
// Exported types ///////////////////////////////////////////////
/////////////////////////////////////////////////////////////////

// Due to limitations in how namespacing is supported inside of
// JS files by TypeScript, we have to redeclare all types that
// we want to be accessible by other files.

////////////////////
// Metadata types //
////////////////////

/**
 * @typedef {keyof typeof controls.InteractionType.All} controls.InteractionType
 * @typedef {keyof typeof controls.ValueType} controls.ValueType
 * @typedef {keyof typeof controls.Unit} controls.Unit
 * @typedef {keyof typeof controls.ShortUnit} controls.ShortUnit
 */
/**
 * @template [From=any]
 * @template [To=any]
 * @typedef {InstanceType<typeof controls.ParameterType<From, To>>} controls.ParameterType
 */
/**
 * @typedef {InstanceType<typeof controls.ParameterTypeMetadata>} controls.ParameterTypeMetadata
 */
/**
 * @template [From=any]
 * @template [To=any]
 * @typedef {controls.ParameterType<From, To> | (new () => controls.ParameterType<From, To>)} controls.ParameterTypeSpec
 */
/**
 * @typedef {controls.ValueType | controls.ShortUnit | controls.ParameterTypeSpec | controls.ParameterTypeMetadata} controls.UnitOrType
 */
/**
 * @typedef {InstanceType<typeof controls.BeatSize>} controls.BeatSize
 * @typedef {InstanceType<typeof controls.MusicalKey>} controls.MusicalKey
 * @typedef {keyof typeof controls.KeyNotation} controls.KeyNotation
 * @typedef {InstanceType<typeof controls.SortColumn>} controls.SortColumn
 * @typedef {InstanceType<typeof controls.Color>} controls.Color
 */

////////////////////
// Control groups //
////////////////////

/**
 * @template [ItemType=controls.Control<any, any> | controls.ControlGroup<any> | controls.Template<any, any>]
 * @typedef {InstanceType<typeof controls.ControlGroup>} controls.ControlGroup
 */
/**
 * @template Index
 * @template {controls.ControlGroup<any>} Group
 * @typedef {((index: Index) => Group) & { parameter: controls.ParameterType<Index, any>; template: Group; }} controls.Template
 */

//////////////
// Controls //
//////////////

/**
 * @template {number} [T=any]
 * @template [R=any]
 * @template {number} [TOut=T]
 * @template [ROut=R]
 * @typedef {InstanceType<typeof controls.Control<T, R, TOut, ROut>>} controls.Control
 */
/**
 * @typedef {InstanceType<typeof controls.ToggleControl>} controls.ToggleControl
 * @typedef {InstanceType<typeof controls.PowerWindowToggleControl>} controls.PowerWindowToggleControl
 * @typedef {InstanceType<typeof controls.LongPressLatchingToggleControl>} controls.LongPressLatchingToggleControl
*/
/**
 * @template {Record<string, number>} ValueMap
 * @typedef {InstanceType<typeof controls.DiscreteControl<ValueMap>>} controls.DiscreteControl
 */
/**
 * @template {Record<string, number>} ValueMap
 * @typedef {InstanceType<typeof controls.CyclicControl<ValueMap>>} controls.CyclicControl
 */
/**
 * @template {controls.UnitOrType | undefined} Parameter
 * @typedef {InstanceType<typeof controls.NumericControl<Parameter>>} controls.NumericControl
 */
/**
 * @template {controls.UnitOrType | undefined} Parameter
 * @typedef {InstanceType<typeof controls.IntegerControl<Parameter>>} controls.IntegerControl
 */
/**
 * @template {controls.UnitOrType | undefined} Parameter
 * @typedef {InstanceType<typeof controls.FloatControl<Parameter>>} controls.FloatControl
 */
/**
 * @template {controls.UnitOrType | undefined} Parameter
 * @typedef {InstanceType<typeof controls.SelectorControl<Parameter>>} controls.SelectorControl
 */
/**
 * @template {controls.UnitOrType | undefined} Parameter
 * @typedef {InstanceType<typeof controls.FloatControlGroup<Parameter>>} controls.FloatControlGroup
 */
/**
 * @typedef {InstanceType<typeof controls.PercentControlGroup>} controls.PercentControlGroup
 * @typedef {InstanceType<typeof controls.OrientationControl>} controls.OrientationControl
 * @typedef {InstanceType<typeof controls.OrientationControlGroup>} controls.OrientationControlGroup
 */

////////////////
// Indicators //
////////////////

/**
 * @template {number} [T=number]
 * @template [R=T]
 * @typedef {InstanceType<typeof controls.Indicator<T, R>>} controls.Indicator
 */
/**
 * @template {Record<string, number>} ValueMap
 * @typedef {InstanceType<typeof controls.DiscreteIndicator<ValueMap>>} controls.DiscreteIndicator
 */
/**
 * @typedef {InstanceType<typeof controls.ToggleIndicator>} controls.ToggleIndicator
 * @typedef {InstanceType<typeof controls.NumericIndicator>} controls.NumericIndicator
 * @typedef {InstanceType<typeof controls.IntegerIndicator>} controls.IntegerIndicator
 * @typedef {InstanceType<typeof controls.FloatIndicator>} controls.FloatIndicator
 * @typedef {InstanceType<typeof controls.CountIndicator>} controls.CountIndicator
 * @typedef {InstanceType<typeof controls.PercentIndicator>} controls.PercentIndicator
 * @typedef {InstanceType<typeof controls.KeyIndicator>} controls.KeyIndicator
 */

/////////////
// Actions //
/////////////

/**
 * @template {number} [T=number]
 * @template [R=T]
 * @typedef {InstanceType<typeof controls.Action<T, R>>} controls.Action
 */
/**
 * @typedef {InstanceType<typeof controls.ToggleAction>} controls.ToggleAction
 * @typedef {InstanceType<typeof controls.HoldAction>} controls.HoldAction
 */
/**
 * @template {controls.ParameterTypeSpec} Parameter
 * @typedef {InstanceType<typeof controls.ParameterizedAction<Parameter>>} controls.ParameterizedAction
 */
/**
 * @template {controls.ParameterTypeSpec} [Parameter=typeof controls.ParameterType.Integer]
 * @typedef {InstanceType<typeof controls.IntegerAction<Parameter>>} controls.IntegerAction
 */
/**
 * @template {controls.ParameterTypeSpec} [Parameter=typeof controls.ParameterType.Integer]
 * @typedef {InstanceType<typeof controls.EncoderAction<Parameter>>} controls.EncoderAction
 */
/**
 * @template {controls.ParameterTypeSpec} [Parameter=typeof controls.ParameterType.Integer]
 * @typedef {InstanceType<typeof controls.SizedEncoderAction<Parameter>>} controls.SizedEncoderAction
 */
/**
 * @template {controls.ParameterTypeSpec} [Parameter=typeof controls.ParameterType.Float]
 * @typedef {InstanceType<typeof controls.FloatAction<Parameter>>} controls.FloatAction
 */
/**
 * @typedef {InstanceType<typeof controls.BeatSizeAction>} controls.BeatSizeAction
 */

///////////////////////
// Specific controls //
///////////////////////

/**
 * @typedef {InstanceType<typeof controls.ExternalInput>} controls.ExternalInput
 * @typedef {InstanceType<typeof controls.Auxiliary>} controls.Auxiliary
 * @typedef {InstanceType<typeof controls.Microphone>} controls.Microphone
 * @typedef {InstanceType<typeof controls.Player>} controls.Player
 * @typedef {InstanceType<typeof controls.Deck>} controls.Deck
 * @typedef {InstanceType<typeof controls.Stem>} controls.Stem
 * @typedef {InstanceType<typeof controls.PreviewDeck>} controls.PreviewDeck
 * @typedef {InstanceType<typeof controls.Sampler>} controls.Sampler
 * @typedef {InstanceType<typeof controls.ExternalOutput>} controls.ExternalOutput
 * @typedef {InstanceType<typeof controls.MainOutput>} controls.MainOutput
 * @typedef {InstanceType<typeof controls.BoothOutput>} controls.BoothOutput
 * @typedef {InstanceType<typeof controls.HeadphoneOutput>} controls.HeadphoneOutput
 */
