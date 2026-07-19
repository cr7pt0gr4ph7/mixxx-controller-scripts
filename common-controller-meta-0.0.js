/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/engine-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />

var controls = (function () {
    "use strict";

    /////////////////////////////////////////////////////////////////
    // Meta variables
    /////////////////////////////////////////////////////////////////

    const Meta = {
        str(strings) {
            const insertions = Array.from(arguments).slice(1);
            let result = strings[0];
            for (let i = 1; i < strings.length; i++) {
                result += `${insertions[i - 1]}`;
                result += strings[i];
            }
            return result;
        },

        /**
         * Defer a calculation until the meta variable has been resolved.
         *
         * @template {string | number | MetaVariable} Value
         * @template Result
         * @param {Value} value
         * @param {(value: Value) => Result} fn
         * @returns {Result}
         */
        use(value, fn) {
            if (value instanceof MetaVariable) {
                // TODO: Defer resolution
            }
            return fn(value);
        }
    };

    class MetaVariable {
        /**
         * @param {string} [name]
         */
        constructor(name) {
            /** @readonly */
            this.symbol = Symbol(name);

            /** @type {ValueType | undefined} */
            this.type;

            /** @type {Unit | undefined} */
            this.unit;
        }

        /**
         * @param {{
         *      alias: string;
         *      type?: ValueType;
         *      unit?: Unit;
         *      min?: any;
         *      max?: any;
         *      possibleValues?: any;
         * }} options
         * @returns {MetaVariable}
         */
        static create(options) {
            return Object.assign(new MetaVariable(options.alias), options);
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
            // if (value instanceof TemplatedControlGroup) {
            //     // TODO: Templating logic
            //     return value;
            // }
            return value;
        }
    }

    class MetaObject_ /*extends Proxy*/ {
        /**
         * @param {any} target
         * @param {MetaVariable[]} [variables]
         */
        constructor(target, variables) {
            // super(target, new MetaObjectHandler(variables));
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

    return {
        // Meta Objects
        MetaVariable: MetaVariable,
        MetaObject: MetaObject,
    };
})();

//////////////////
// Meta Objects //
//////////////////

/**
 * @typedef {InstanceType<typeof controls.MetaVariable>} controls.MetaVariable
 */
/**
 * @template T
 * @typedef {{[Key in keyof T]: controls.MetaObject<T[Key]>} & {[controls.sym.resolve]: ((vars: Map<controls.MetaVariable, number>) => T)}} controls.MetaObject
 */
