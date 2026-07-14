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
         * @param {(parameterValue: T) => void} callback Function to be called when the control's value changes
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
    class Shift extends Wrap {
        /**
         * @param {controls.Control<T, R>} control1
         * @param {controls.Control<T, R>} control2
         * @param {controls.Control<any, boolean>} shift
         */
        constructor(control1, control2, shift) {
            super(undefined);

            this.control1 = control1;
            this.control2 = control2;
            this.shift = shift;

            // Connections to the underlying controls
            this.control1BufferedConnection = undefined;
            this.control1UnbufferedConnection = undefined;
            this.control2BufferedConnection = undefined;
            this.control2UnbufferedConnection = undefined;
            this.shiftConnection = undefined;

            // Last values seen by the underlying controls' onChange events.
            this.lastValue1 = undefined;
            this.lastValue1Unbuffered = undefined;
            this.lastValue2 = undefined;
            this.lastValue2Unbuffered = undefined;
            this.lastShift = undefined;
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
            if (this.shift?.get()) {
                return this.control2;
            } else {
                return this.control1;
            }
        }

        /**
         * Returns whether the specified control value corresponds to a "pressed" state.
         *
         * @param {number} value
         * @returns {boolean}
         */
        __isShiftPressed(value) {
            return value > 0;
        }

        /**
         * @param {'buffered' | 'unbuffered'} type
         */
        __connect(type) {
            /** @param {controls.Control<T, R> | undefined} */
            function setupConnection(control) {
                return [
                    control?.getValue(),
                    control?.onChange(value => {
                        const bufferedValue = this.lastValue1 = value;
                        if (this.__isShiftPressed(this.lastShift)) {
                            // Ignore - Other control is active
                        } else {
                            this.__connections?.forEach(conn => conn.callback(bufferedValue));
                        }
                    }),
                ];
            }

            if (type === 'buffered') {
                [this.lastValue1, this.control1BufferedConnection] = setupConnection(this.control1);
                [this.lastValue2, this.control2BufferedConnection] = setupConnection(this.control2);
            } else if (type === 'unbuffered') {
                this.lastValue1Unbuffered = this.control1?.getValue();
                this.control1UnbufferedConnection = this.control1?.onChangeUnbuffered(value => {
                    const unbufferedValue = this.lastValue1Unbuffered = value;
                    if (this.__isShiftPressed(this.lastShift)) {
                        // Ignore - Other control is active
                    } else {
                        this.__connectionsUnbuffered?.forEach(conn => conn.callback(unbufferedValue));
                    }
                });

                this.lastValue2Unbuffered = this.control2?.getValue();
                this.control2UnbufferedConnection = this.control2?.onChangeUnbuffered(value => {
                    const unbufferedValue = this.lastValue2Unbuffered = value;
                    if (this.__isShiftPressed(this.lastShift)) {
                        this.__connectionsUnbuffered?.forEach(conn => conn.callback(unbufferedValue));
                    } else {
                        // Ignore - Other control is active
                    }
                });
            }

            if (this.shiftConnection === undefined) {
                this.lastShift = this.shift?.getValue();
                this.shiftConnection = this.shift?.onChange(value => {
                    const shiftPressed = this.__isShiftPressed(value);
                    const hasShiftChanged = this.__isShiftPressed(this.lastShift) !== shiftPressed;
                    this.lastShift = value;
                    if (!hasShiftChanged) {
                        // No relevant change to the shift button
                        return;
                    }

                    const bufferedValue = shiftPressed ? this.lastValue2 : this.lastValue1;
                    const unbufferedValue = shiftPressed ? this.lastValue2Unbuffered : this.lastValue1Unbuffered;

                    this.__connections?.forEach(conn => conn.callback(bufferedValue));
                    this.__connectionsUnbuffered?.forEach(conn => conn.callback(unbufferedValue));
                });
            }
        }

        /**
         * @param {'buffered' | 'unbuffered'} type
         */
        __disconnect(type) {
            if (type === 'buffered') {
                this.control1BufferedConnection?.disconnect();
                this.control1BufferedConnection = undefined;

                this.control2BufferedConnection?.disconnect();
                this.control2BufferedConnection = undefined;

                this.lastValue1 = undefined;
                this.lastValue2 = undefined;
            } else if (type === 'unbuffered') {
                this.control1UnbufferedConnection?.disconnect();
                this.control1UnbufferedConnection = undefined;

                this.control2UnbufferedConnection?.disconnect();
                this.control2UnbufferedConnection = undefined;

                this.lastValue1Unbuffered = undefined;
                this.lastValue2Unbuffered = undefined;
            }

            if (this.control1BufferedConnection === undefined
                && this.control1UnbufferedConnection === undefined
                && this.control2BufferedConnection === undefined
                && this.control2UnbufferedConnection === undefined) {
                this.shiftConnection?.disconnect();
                this.shiftConnection = undefined;
                this.lastShift = undefined;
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
