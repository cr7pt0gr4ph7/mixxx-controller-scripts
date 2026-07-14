/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/engine-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />
/// <reference path='common-controller-actions-0.0.js' />
/// <reference path='common-controller-bindings-0.0.js' />

var overlays = (function () {
    /////////////////////////////////////////////////////////////////
    // Connection Utilities
    /////////////////////////////////////////////////////////////////

    /**
     * A script connection that also exposes the callback function.
     *
     * @typedef {ScriptConnection & { callback: (value: number) => void }} ScriptConnectionWithCallback
     */

    /**
     * A list of subscribers that can be notified.
     *
     * @augments Array<ScriptConnectionWithCallback>
     */
    class ScriptConnectionList extends Array {
        /**
         * Whether this list is empty.
         *
         * @returns {boolean}
         */
        isEmpty() {
            return this.length === 0;
        }

        /**
         * Notify call subscribers in this list.
         *
         * @param {number} value
         * @returns {void}
         */
        emit(value) {
            this.forEach(callback => callback(value));
        }

        /**
         * Remove the specified item from this list.
         *
         * @param {ScriptConnection} item
         * @returns {boolean} Whether the item was found and removed.
         */
        remove(item) {
            const index = this.findIndex((item) => item !== connection);
            if (index === -1) {
                return false;
            }
            connectionList.splice(index, 1);
            return true;
        }
    }

    class ManagedScriptConnectionList extends ScriptConnectionList {
        /**
         * @param {{connect: () => void; disconnect: () => void; valueForTrigger: () => number}} options
         */
        constructor(options) {
            super();
            this.connect = options.connect;
            this.disconnect = options.disconnect;
            this.valueForTrigger = options.valueForTrigger;
        }

        /**
         * Add the specified callback to this connection list.
         *
         * @param {(value: number) => void} callback
         * @param {string | undefined} [id=undefined]
         * @returns {ScriptConnectionWithCallback}
         */
        add(callback, id) {
            id = id ?? `<virtual-${Math.random()}>`
            let connected = true;

            const connection = {
                callback: callback,

                /** @returns {boolean} */
                disconnect: () => {
                    const wasConnected = connected;
                    if (wasConnected) {
                        connected = false;
                        if (this.remove(connection) && this.isEmpty()) {
                            this.disconnect?.();
                        }
                    }
                    return wasConnected;
                },

                /** @returns {void} */
                trigger: () => callback(this.valueForTrigger()),

                /** @type {string} */
                get id() { return id; },

                /** @type {boolean} */
                get isConnected() { return connected; },
            }

            this.push(connection);
            if (this.length === 1) {
                this.connect?.();
            }
            return connection;
        }
    }

    /////////////////////////////////////////////////////////////////
    // Base Classes
    /////////////////////////////////////////////////////////////////

    /**
     * Wraps an underlying control.
     *
     * @template {number} [T=any]
     * @template [R=any]
     */
    class Wrap extends controls.Control {
        /**
         * @param {controls.Control<T, R> | undefined} [underlyingControl=undefined]
         */
        constructor(underlyingControl) {
            super(undefined, undefined);

            if (underlyingControl !== undefined) {
                /**
                 * The underlying control instance.
                 *
                 * @type {controls.Control<T, R>}
                 */
                this.currentControl = underlyingControl;
            }

            /**
             * @type {ScriptConnectionList | undefined}
             * @protected
             */
            this.__buffered_connections;

            /**
             * @type {ScriptConnectionList | undefined}
             * @protected
             */
            this.__unbuffered_connections;

            /**
             * @type {ScriptConnection | undefined}
             * @private
             */
            this.__buffered_base_connection;

            /**
             * @type {ScriptConnection | undefined}
             * @private
             */
            this.__unbuffered_base_connection;
        }

        toString() {
            return `Wrap[${this.currentControl}]`;
        }


        /**
         * Group of the control e.g. '[Channel1]'.
         *
         * @type {string}
         */
        get group() {
            return this.currentControl?.group;
        }

        /**
         * Name of the control e.g. 'play_indicator'
         *
         * @type {string}
         */
        get name() {
            return this.currentControl?.name;
        }

        /**
         * A suitable interaction type for this control.
         *
         * @type {InteractionType}
         */
        get interactionType() {
            return this.currentControl?.interactionType;
        }

        /**
         * The underlying type of this control's values.
         *
         * @type {ValueType}
         */
        get valueType() {
            return this.currentControl?.valueType;
        }

        /**
         * The measurement unit of this control's values.
         *
         * @type {Unit | undefined}
         */
        get valueUnit() {
            return this.currentControl?.valueUnit;
        }

        /**
         * The set of possible values if {@link Control.valueType} is `enum` or `boolean`.
         *
         * @type {Record<string, T> | undefined}
         */
        get possibleValues() {
            return this.currentControl?.possibleValues;
        }

        /**
         * True if this control does not correspond to an actual Mixxx engine control.
         *
         * @type {boolean}
         * @readonly
         */
        get virtual() {
            return this.currentControl?.virtual;
        }

        /**
         * Invoked when the first connection of the specified type is made.
         *
         * @param {'buffered' | 'unbuffered'} type
         * @protected
         */
        __connect(type) {
            if (this[`__${type}_base_connection`] === undefined) {
                this[`__${type}_base_connection`] = this.currentControl?.onChange(value => {
                    this[`__${type}_connections`]?.emit(value)
                });
            }
        }

        /**
         * Invoked when the last connection of the specified type is disconnected.
         *
         * @param {'buffered' | 'unbuffered'} type
         * @protected
         */
        __disconnect(type) {
            this[`__${type}_base_connection`]?.disconnect();
            this[`__${type}_base_connection`] = undefined;
        }


        /**
         * Register a callback to be invoked when the control's value changes.
         *
         * @param {'buffered' | 'unbuffered'} type Callback mode (FIFO vs. unbuffered)
         * @param {(value: T) => void} callback Function to be called when the control's value changes
         * @returns {ScriptConnection}
         */
        __onChange(type, callback) {
            /** @type {ManagedScriptConnectionList} */
            const connectionList = this[`__${type}_connections`] = this[`__${type}_connections`] ?? new ManagedScriptConnectionList({
                connect: () => this.__connect(type),
                disconnect: () => this.__disconnect(type),
                valueForTrigger: () => this.getValue(),
            });

            return connectionList.add(callback);;
        }

        /**
         * @param {'buffered' | 'unbuffered'} type
         * @param {T} value
         */
        __notify(type, value) {
            return this[`__${type}_connections`]?.notify(value);
        }

        //////////////////////////
        // Typed Value Accessor //
        //////////////////////////

        get typedValue() {
            return {
                /** @type {OmitThisParameter<controls.Control["get"]>} */
                get: this.get.bind(this),
                /** @type {OmitThisParameter<controls.Control["set"]>} */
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
            return this.currentControl.get();
        }

        /**
         * Set the control's value.
         *
         * @param {T | R} newValue Value to be set (within it's range according Mixxx Controls manual page:
         *                         https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         */
        set(newValue) {
            return this.currentControl?.set(newValue);
        }

        /**
         * @param {T} value
         * @returns {R}
         * @protected
         */
        toRepr(value) {
            return this.currentControl?.toRepr(value);
        }

        /**
         * @param {T | R} value
         * @returns {T}
         * @protected
         */
        fromRepr(value) {
            return this.currentControl?.fromRepr(value);
        }

        //////////////////////////
        // Float Value Accessor //
        //////////////////////////

        get value() {
            return {
                /** @type {OmitThisParameter<controls.Control["getValue"]>} */
                get: this.getValue.bind(this),
                /** @type {OmitThisParameter<controls.Control["setValue"]>} */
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
            return this.currentControl?.getValue();
        }

        /**
         * Set the control's value.
         *
         * @param {T} newValue Value to be set (within it's range according Mixxx Controls manual page:
         *                     https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         */
        setValue(newValue) {
            return this.currentControl?.setValue(newValue);
        }

        ///////////////////////////////
        // Normalized Value Accessor //
        ///////////////////////////////

        get parameter() {
            return {
                /** @type {OmitThisParameter<controls.Control["getParameter"]>} */
                get: this.getParameter.bind(this),
                /** @type {OmitThisParameter<controls.Control["setParameter"]>} */
                set: this.setParameter.bind(this),
            };
        }

        /**
         * Get the control's value normalized to a range of `0`..`1`.
         *
         * @returns {number} Value of the control normalized to the range of `0`..`1`
         */
        getParameter() {
            return this.currentControl?.getParameter();
        }

        /**
         * Set the control's value with a normalized range of `0`..`1`.
         *
         * @param {number} newValue Value to be set, normalized to a range of `0`..`1`
         */
        setParameter(newValue) {
            return this.currentControl?.setParameter(newValue);
        }
    }

    /**
     * @template {number} [T=any]
     * @template [R=any]
     */
    class ControlConnection {
        /**
         * @param {'buffered' | 'unbuffered'} type
         * @param {controls.Control<T, R> | undefined} control
         * @param {(value: T, prevValue: T | undefined, type: string) => void} callback
         */
        constructor(type, control, callback) {
            /** @type {T} */
            this.lastValue = control?.getValue();

            /** @type {ScriptConnection} */
            this.connection = control?.onChange(type, value => {
                const prevValue = this.lastValue;
                this.lastValue = value;
                callback(value, prevValue, type);
            });
        }

        disconnect() {
            this.connection?.disconnect();
            this.connection = undefined;
        }
    }

    /**
     * @template {number} [T=any]
     * @template [R=any]
     */
    class ControlConnectionContainer {
        /**
         * @param {controls.Control<T, R>} control
         * @param {(value: T, prevValue: T | undefined, type: 'buffered' | 'unbuffered') => void} callback
         */
        constructor(control, callback) {
            /** @type {controls.Control<T, R>} */
            this.control = control;

            /** @type {(value: number, prevValue: number, type: 'buffered' | 'unbuffered') => void} */
            this.callback = callback;

            /** @type {ControlConnection | undefined} */
            this.buffered;

            /** @type {ControlConnection | undefined} */
            this.unbuffered;
        }

        /** @param {'buffered' | 'unbuffered'} type */
        connect(type) {
            if (this[type] === undefined) {
                this[type] = new ControlConnection(type, this.control, this.callback);
            }
        }

        /** @param {'buffered' | 'unbuffered'} type */
        disconnect(type) {
            this[type]?.disconnect();
            this[type] = undefined;
        }
    }

    /**
     * Returns whether the specified control value corresponds to a "pressed" state.
     *
     * @param {number} value
     * @returns {boolean}
     */
    function isPressedState(value) {
        return value > 0;
    }

    /**
     * @template {number} [T=any]
     * @template [R=any]
     */
    class Shift extends Wrap {
        /**
         * @param {controls.Control<T, R>} control1
         * @param {controls.Control<T, R>} control2
         * @param {controls.Control<any, any>} shift
         */
        constructor(control1, control2, shift) {
            super(undefined);

            this.control1 = control1;
            this.control2 = control2;
            this.shift = shift;

            this.control1Connection = new ControlConnectionContainer(control1, (value, _prevValue, type) => {
                if (!isPressedState(this.shiftConnection.lastValue)) {
                    this.__notify(type, value);
                }
            });

            this.control2Connection = new ControlConnectionContainer(control2, (value, _prevValue, type) => {
                if (isPressedState(this.shiftConnection.lastValue)) {
                    this.__notify(type, value);
                }
            });

            this.shiftConnection = new ControlConnectionContainer(shift, (value, prevValue) => {
                const shiftPressed = isPressedState(value);
                const shiftWasPressed = isPressedState(prevValue);
                if (shiftWasPressed === shiftPressed) {
                    // No relevant change to the shift button
                    return;
                }

                const activeConnection = shiftPressed ? this.control2Connection : this.control1Connection;
                const bufferedValue = activeConnection?.buffered?.lastValue;
                const unbufferedValue = activeConnection?.unbuffered?.lastValue;

                this.notify('unbuffered', unbufferedValue);
                this.notify('buffered', bufferedValue);
            });
        }

        toString() {
            return `Shift[control1=${this.control1}, control2=${this.control2}, shift=${this.shift}]`;
        }

        /**
         * Gets the currently active control.
         *
         * @type {controls.Control<T, R>}
         * @override
         */
        get currentControl() {
            if (isPressedState(this.shift?.getValue())) {
                return this.control2;
            } else {
                return this.control1;
            }
        }

        /**
         * @param {'buffered' | 'unbuffered'} type
         */
        __connect(type) {
            this.control1Connection.connect(type);
            this.control2Connection.connect(type);
            this.shiftConnection.connect('buffered');
        }

        /**
         * @param {'buffered' | 'unbuffered'} type
         */
        __disconnect(type) {
            this.control1Connection.disconnect(type);
            this.control2Connection.disconnect(type);
            if (!this.control1Connection.hasConnections
                && !this.control2Connection.hasConnections) {
                this.shiftConnection?.disconnect('buffered');
            }
        }
    }

    return {
        Wrap: Wrap,
        Shift: Shift,
    };
})();


/**
 * @typedef {InstanceType<typeof overlays.Wrap} overlays.Wrap
 * @typedef {InstanceType<typeof overlays.Shift} overlays.Shift
 */
