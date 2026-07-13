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
    // Base Classes
    /////////////////////////////////////////////////////////////////

    /**
     * @template T
     */
    class ValueGetter {
        /** @returns {T} */
        get() {
            throw new Error("Not implemented");
        }
    }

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
             * @type {(ScriptConnection & { callback: (value: number) => void })[] | undefined}
             * @protected
             */
            this.__connections;

            /**
             * @type {(ScriptConnection & { callback: (value: number) => void })[] | undefined}
             * @protected
             */
            this.__connectionsUnbuffered;

            /**
             * @type {ScriptConnection | undefined}
             * @private
             */
            this.__connection;

            /**
             * @type {ScriptConnection | undefined}
             * @private
             */
            this.__connectionUnbuffered;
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
            if (type === 'buffered') {
                if (this.__connection === undefined) {
                    this.__connection = this.currentControl?.onChange(value => {
                        this.__connections?.forEach(conn => conn.callback(value));
                    });
                }
            } else if (type === 'unbuffered') {
                if (this.__connectionUnbuffered === undefined) {
                    this.__connectionUnbuffered = this.currentControl?.onChange(value => {
                        this.__connectionsUnbuffered?.forEach(conn => conn.callback(value));
                    });
                }
            }
        }

        /**
         * Invoked when the last connection of the specified type is disconnected.
         *
         * @param {'buffered' | 'unbuffered'} type
         * @protected
         */
        __disconnect(type) {
            if (type === 'buffered') {
                this.__connection?.disconnect();
                this.__connection = undefined;
            } else if (type === 'unbuffered') {
                this.__connectionUnbuffered?.disconnect();
                this.__connectionUnbuffered = undefined;
            }
        }


        /**
         * Register a callback to be invoked when the control's value changes.
         *
         * @param {'buffered' | 'unbuffered'} type Callback mode (FIFO vs. unbuffered)
         * @param {(parameterValue: T) => void} callback Function to be called when the control's value changes
         * @returns {ScriptConnection}
         * @protected
         */
        __onChange(type, callback) {
            /** @type {typeof this.__connections} */
            let connectionList;
            if (type === 'buffered') {
                connectionList = this.__connections = this.__connections ?? [];
            } else if (type === 'unbuffered') {
                connectionList = this.__connectionsUnbuffered = this.__connectionsUnbuffered ?? [];
            } else {
                throw new Error(`Invalid connection type: ${type}`);
            }

            const id = `<virtual-${type}-${Math.random()}>`
            let connected = false;

            const connection = {
                callback: callback,

                /** @returns {boolean} */
                disconnect: () => {
                    const wasConnected = connected;
                    if (wasConnected) {
                        connected = false;
                        const hadConnections = connectionList.length > 0;
                        const index = connectionList.findIndex((item) => item !== connection);
                        if (index !== -1) {
                            connectionList.splice(index, 1);
                            if (hadConnections && connectionList.length === 0) {
                                this.__disconnect(type);
                            }
                        }
                    }
                    return wasConnected;
                },

                /** @returns {void} */
                trigger: () => {
                    // TODO: Review what should be passed to the callback (representation, value or parameter)
                    callback(this.getValue());
                },

                /** @type {string} */
                get id() {
                    return id;
                },

                /** @type {boolean} */
                get isConnected() { return connected; },
            }
            connectionList.push(connection);
            if (connectionList.length === 1) {
                this.__connect(type);
            }
            return connection;
        }

        /**
         * Register a callback to be invoked when the control's value changes.
         *
         * This connection has a First-in-First-out (FIFO) buffer - i.e. all value
         * change events are processed in serial order, and no events are lost.
         *
         * @param {(parameterValue: T) => void} callback Function to be called when the control's value changes
         * @returns {ScriptConnection}
         */
        onChange(callback) {
            return this.__onChange('buffered', callback);
        }

        /**
         * Register a callback to be invoked when the control's value changes.
         *
         * This connection is unbuffered - i.e. when value change events occur faster than the
         * mapping can process them, only the last value set for the control is processed.
         *
         * Use this for fast-changing controls where only the latest value matters (e.g. track play position).
         *
         * @param {(parameterValue: T) => void} callback Function to be called when the control's value changes
         * @returns {ScriptConnection}
         */
        onChangeUnbuffered(callback) {
            return this.__onChange('unbuffered', callback);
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

    // class Buffered extends Wrap {
    //     /**
    //      * @param {controls.Control<T, R>} [underlyingControl=undefined]
    //      */
    //     constructor(underlyingControl) {
    //         super(underlyingControl);
    //         this.lastValue = undefined;
    //     }
    // }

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
            if (type === 'buffered') {
                this.lastValue1 = this.control1?.getValue();
                this.control1BufferedConnection = this.control1?.onChange(value => {
                    const bufferedValue = this.lastValue1 = value;
                    if (this.__isShiftPressed(this.lastShift)) {
                        // Ignore - Other control is active
                    } else {
                        this.__connections?.forEach(conn => conn.callback(bufferedValue));
                    }
                });

                this.lastValue2 = this.control2?.getValue();
                this.control2BufferedConnection = this.control2?.onChange(value => {
                    const bufferedValue = this.lastValue2 = value;
                    if (this.__isShiftPressed(this.lastShift)) {
                        this.__connections?.forEach(conn => conn.callback(bufferedValue));
                    } else {
                        // Ignore - Other control is active
                    }
                });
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
