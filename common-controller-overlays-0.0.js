/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/engine-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />
/// <reference path='common-controller-actions-0.0.js' />
/// <reference path='common-controller-bindings-0.0.js' />

/** @readonly */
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
            this.forEach(item => item.callback(value));
        }

        /**
         * Remove the specified item from this list.
         *
         * @param {ScriptConnection} item
         * @returns {boolean} Whether the item was found and removed.
         */
        remove(item) {
            const index = this.findIndex(x => x !== item);
            if (index === -1) {
                return false;
            }
            this.splice(index, 1);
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
    // Overlay Control Classes //////////////////////////////////////
    /////////////////////////////////////////////////////////////////

    //////////////
    // Constant //
    //////////////

    /**
     * Always returns a constant value, and ignores attempts to set the value.
     *
     * @template {number} [T=number]
     */
    class Constant extends controls.Control {
        /**
         * @param {string} group
         * @param {string} name
         * @param {T} value
         * @param {number | undefined} [parameterValue]
         */
        constructor(group, name, value, parameterValue) {
            super(undefined, undefined);
            this.group = group;
            this.name = name;
            this.constantValue = value;
            this.constantParameterValue = parameterValue ?? value;
        }

        getValue() {
            return this.constantValue;
        }

        /** @param {number} _newValue */
        setValue(_newValue) {
        }

        getParameter() {
            return this.constantParameterValue;
        }

        /** @param {number} _newValue */
        setParameter(_newValue) {
        }
    }

    //////////////
    // Delegate //
    //////////////

    const Delegate_ = class Delegate extends controls.Control {
        /** @param {{ alias?: string; input(value: number): void }} options */
        constructor(options) {
            super(controls.VIRTUAL, options?.alias);
            this.delegateOptions = options;
        }

        /** @param {number} newValue */
        setValue(newValue) {
            this.delegateOptions.input(newValue);
            super.setValue(newValue);
        }

        /** @param {number} newValue */
        setParameter(newValue) {
            this.delegateOptions.input(newValue);
            super.setParameter(newValue);
        }
    };

    /** @typedef {ConstructorParameters<typeof Delegate_>[0]} DelegateOptions */
    const Delegate = /** @type {typeof Delegate_ & (new <T extends DelegateOptions & {[key: string]: any}>(options: T & ThisType<T>) => Delegate_)} */ (Delegate_);

    ////////////////////////////////
    // Control Wrapper Base Class //
    ////////////////////////////////

    /**
     * Wraps an underlying control.
     *
     * @template {number} [T=any]
     * @template [R=any]
     * @template {number} [TOut=T]
     * @template [ROut=R]
     * @augments controls.Control<T, R, TOut, ROut>
     */
    class Wrap extends controls.Control {
        /**
         * @param {controls.Control<T, R, TOut, ROut> | undefined} [underlyingControl=undefined]
         */
        constructor(underlyingControl) {
            super(undefined, undefined);

            if (underlyingControl !== undefined) {
                /**
                 * The underlying control instance.
                 *
                 * @type {controls.Control<T, R, TOut, ROut>}
                 */
                this.currentControl = underlyingControl;
            }

            /**
             * @type {ManagedScriptConnectionList | undefined}
             * @protected
             */
            this.ourConnections;

            /**
             * @type {ScriptConnection | undefined}
             * @private
             */
            this.baseConnection;
        }

        toString() {
            return `Wrap[${this.currentControl}]`;
        }


        /**
         * Group of the control e.g. '[Channel1]'.
         *
         * @type {string}
         */
        // @ts-ignore
        get group() {
            return this.currentControl?.group;
        }

        /**
         * Name of the control e.g. 'play_indicator'
         *
         * @type {string}
         */
        // @ts-ignore
        get name() {
            return this.currentControl?.name;
        }

        /**
         * A suitable interaction type for this control.
         *
         * @type {controls.InteractionType}
         */
        // @ts-ignore
        get interactionType() {
            return this.currentControl?.interactionType;
        }

        /**
         * The underlying type of this control's values.
         *
         * @type {controls.ValueType}
         */
        // @ts-ignore
        get valueType() {
            return this.currentControl?.valueType;
        }

        /**
         * The measurement unit of this control's values.
         *
         * @type {controls.Unit | undefined}
         */
        // @ts-ignore
        get valueUnit() {
            return this.currentControl?.valueUnit;
        }

        /**
         * The set of possible values if {@link Control.valueType} is `enum` or `boolean`.
         *
         * @type {Record<string, number> | undefined}
         */
        // @ts-ignore
        get possibleValues() {
            return this.currentControl?.possibleValues;
        }

        /**
         * True if this control does not correspond to an actual Mixxx engine control.
         *
         * @type {boolean}
         */
        // @ts-ignore
        get virtual() {
            return this.currentControl?.virtual;
        }

        /**
         * Whether subscriptions to this control use unbuffered connections
         * instead of the usual FIFO queues.
         *
         * @type {boolean}
         */
        // @ts-ignore
        get unbuffered() {
            return this.currentControl?.unbuffered;
        };

        /**
         * Invoked when the first connection is made.
         *
         * @returns {void}
         * @protected
         */
        __connect() {
            if (this.baseConnection === undefined) {
                this.baseConnection = this.currentControl?.onChange(value => {
                    this.ourConnections?.emit(value)
                });
            }
        }

        /**
         * Invoked when the last connection is disconnected.
         *
         * @returns {void}
         * @protected
         */
        __disconnect() {
            this.baseConnection?.disconnect();
            this.baseConnection = undefined;
        }


        /**
         * Register a callback to be invoked when the control's value changes.
         *
         * @param {(value: TOut) => void} callback Function to be called when the control's value changes
         * @returns {ScriptConnection}
         * @override
         */
        onChange(callback) {
            /** @type {ManagedScriptConnectionList} */
            if (this.ourConnections === undefined) {
                this.ourConnections = new ManagedScriptConnectionList({
                    connect: this.__connect.bind(this),
                    disconnect: this.__disconnect.bind(this),
                    valueForTrigger: this.getValue.bind(this),
                });
            }
            return this.ourConnections.add(callback);;
        }

        /**
         * @param {TOut} value
         */
        __emit(value) {
            return this.ourConnections?.emit(value);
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
         * @returns {ROut} Value of the control (within it's range according Mixxx Controls manual page:
         *                 https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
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
         * @param {NoInfer<TOut>} value
         * @returns {ROut}
         */
        toRepr(value) {
            return this.currentControl?.toRepr(value);
        }

        /**
         * @param {T | R} value
         * @returns {TOut}
         */
        fromRepr(value) {
            return this.currentControl?.fromRepr(value);
        }

        //////////////////////////
        // Float Value Accessor //
        //////////////////////////

        /** @inheritdoc */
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
         * @returns {TOut} Value of the control (within it's range according Mixxx Controls manual page:
         *                 https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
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
         * Normalizes a specified value using the range of this given control, to the range of 0..1
         *
         * @param {number} value The value to normalize.
         * @returns {number} Normalized value in the range `[0.0, 1.0]`
         */
        parameterForValue(value) {
            return this.currentControl?.parameterForValue(value) ?? value;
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
     * @augments Wrap<T, R>
     */
    class Rebindable extends Wrap {
        /**
         * @param {controls.Control<T, R>} control
         * @returns {void}
         */
        bind(control) {
            if (!control) {
                throw new Error("Control to bind to must not be null or undefined.");
            }
            if (this.underlyingControl) {
                throw new Error("Cannot bind overlays.Delegate that has already been bound to another control.");
            }
            this.underlyingControl = control;
        }

        /**
         * @param {controls.Control<T, R> | undefined} control
         * @returns {void}
         */
        rebind(control) {
            this.unbind();
            if (control) {
                this.bind(control);
            }
        }

        /** @returns {void} */
        unbind() {
            this.underlyingControl = undefined;
        }
    }

    /** @augments Wrap<number, number> */
    class Scale extends Wrap {
        /**
         * @param {number} scaleFactor
         * @param {controls.Control<any, any>} underlyingControl
         */
        constructor(scaleFactor, underlyingControl) {
            super(underlyingControl);
            this.scaleFactor = scaleFactor;
        }

        /**
         * @param {(value: number) => void} callback
         * @returns {ScriptConnection}
         * @override
         */
        onChange(callback) {
            return super.onChange(value => callback(value / this.scaleFactor));
        }

        /** @returns {number} */
        getValue() {
            return super.getValue() / this.scaleFactor;
        }

        /** @param {number} newValue */
        setValue(newValue) {
            return super.setValue(newValue * this.scaleFactor);
        }

        /**
         * @param {number} value
         * @returns {number}
         */
        parameterForValue(value) {
            return super.parameterForValue(value) / this.scaleFactor;
        }

        /** @returns {number} */
        getParameter() {
            return super.getParameter() / this.scaleFactor;
        }

        /** @param {number} newValue */
        setParameter(newValue) {
            return super.setParameter(newValue * this.scaleFactor);
        }
    }

    ///////////
    // Shift //
    ///////////

    /**
     * @template {number} [T=any]
     * @template [R=any]
     * @template {number} [TOut=T]
     * @template [ROut=R]
     */
    class ControlConnection {
        /**
         * @param {controls.Control<T, R, TOut, ROut> | undefined} control
         * @param {(value: TOut, prevValue: TOut | undefined) => void} callback
         */
        constructor(control, callback) {
            /** @type {controls.Control<T, R, TOut, ROut>} */
            this.control = control;

            /** @type {(value: number, prevValue: number) => void} */
            this.callback = callback;

            /** @type {TOut | undefined} */
            this.lastValue;

            /** @type {ScriptConnection | undefined} */
            this.connection;
        }

        /**
         * Connect to the source control. Does nothing if already connected.
         *
         * @returns {void}
         */
        connect() {
            if (this.connection === undefined) {
                this.lastValue = this.control?.getValue();
                this.connection = this.control?.onChange(value => {
                    const prevValue = this.lastValue;
                    this.lastValue = value;
                    this.callback(value, prevValue);
                });
            }
        }

        /**
         * Disconnect from the source control. Does nothing if already disconnected.
         *
         * @returns {void}
         */
        disconnect() {
            this.connection?.disconnect();
            this.connection = undefined;
            this.lastValue = undefined;
        }

        /**
         * Whether we are currently connected to the source control.
         *
         * @type {boolean}
         */
        get isConnected() {
            return this.connection !== undefined;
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
     * Wrapper control that binds to one of two underlying controls ({@link control1} and {@link control2}),
     * depending on the state of a third control ({@link shift}).
     *
     * @template {number} T1
     * @template R1
     * @template {T1} T1Out
     * @template {R1} R1Out
     * @template {number} T2
     * @template R2
     * @template {T2} T2Out
     * @template {R2} R2Out
     * @augments Wrap<T1 | T2, R1 | R2, T1Out & T2Out, R1Out & R2Out>
     */
    class Shift extends Wrap {
        /**
         * @param {controls.Control<T1, R1, T1Out, R1Out> | undefined} control1
         * @param {controls.Control<T2, R2, T2Out, R2Out> | undefined} control2
         * @param {controls.Control<any, any>} shift
         */
        constructor(control1, control2, shift) {
            super(undefined);

            this.control1 = control1;
            this.control2 = control2;
            this.shift = shift;

            // Workaround: The Qt JS engine seemingly does not bind the "this" identifier within
            // arrow functions inside a class constructor, so we force an explicit binding instead.
            const self = this;

            this.control1Connection = new ControlConnection(control1, (value) => {
                if (!isPressedState(self.shiftConnection.lastValue)) {
                    self.__emit(value);
                }
            });

            this.control2Connection = new ControlConnection(control2, (value) => {
                if (isPressedState(self.shiftConnection.lastValue)) {
                    self.__emit(value);
                }
            });

            this.shiftConnection = new ControlConnection(shift, (value, prevValue) => {
                const shiftPressed = isPressedState(value);
                const shiftWasPressed = isPressedState(prevValue);
                if (shiftWasPressed === shiftPressed) {
                    // No relevant change to the shift button
                    return;
                }

                const activeConnection = shiftPressed ? self.control2Connection : self.control1Connection;
                self.__emit(activeConnection?.lastValue);
            });
        }

        toString() {
            return `Shift[control1=${this.control1}, control2=${this.control2}, shift=${this.shift}]`;
        }

        /**
         * Gets the currently active control.
         *
         * @type {controls.Control<T1 & T2, R1 & T2>}
         * @override
         */
        // @ts-ignore
        get currentControl() {
            if (isPressedState(this.shift?.getValue())) {
                return /** @type {any} */(this.control2);
            } else {
                return /** @type {any} */(this.control1);
            }
        }

        __connect() {
            this.control1Connection.connect();
            this.control2Connection.connect();
            this.shiftConnection.connect();
        }

        __disconnect() {
            this.control1Connection.disconnect();
            this.control2Connection.disconnect();
            this.shiftConnection.connect();
        }
    }

    //////////////
    // Selector //
    //////////////

    /**
     * Generalized version of {@link Shift} that allows choosing between more than two controls.
     *
     * @template {number} [T=any]
     * @template [R=any]
     */
    class Selector extends Wrap {
        /**
         * @param {controls.Control<T, R>[]} controls
         * @param {controls.Control<any, any>} selector
         */
        constructor(controls, selector) {
            super(undefined);

            /** @type {controls.Control<T, R>[]} */
            this.controls = controls;

            /** @type {controls.Control<any, any>} */
            this.selector = selector;

            // Workaround: The Qt JS engine seemingly does not bind the "this" identifier within
            // arrow functions inside a class constructor, so we force an explicit binding instead.
            const self = this;

            this.controlConnections = this.controls.map((control, index) => new ControlConnection(control, (value) => {
                if (self.selectorConnection.lastValue === index) {
                    self.__emit(value);
                }
            }));

            this.selectorConnection = new ControlConnection(this.selector, (value, prevValue) => {
                if (value === prevValue) {
                    // No relevant change to the shift button
                    return;
                }

                const activeConnection = this.controlConnections[value];
                self.__emit(activeConnection?.lastValue);
            });
        }

        toString() {
            return `Selector[controls=${this.controls}, selector=${this.selector}]`;
        }

        /**
         * Gets the currently active control.
         *
         * @type {controls.Control<T, R> | undefined}
         * @override
         */
        // @ts-ignore
        get currentControl() {
            return this.controls[this.selector.getValue()]
        }

        __connect() {
            this.controlConnections?.forEach(c => c.connect());
            this.selectorConnection.connect();
        }

        __disconnect() {
            this.controlConnections?.forEach(c => c.disconnect());
            this.selectorConnection.connect();
        }
    }

    class Binding {
        /**
         * @param {bindable.Control} midiControl
         * @param {controls.Control} guiControl
         */
        constructor(midiControl, guiControl) {
            this.midiControl = midiControl;
            this.guiControl = guiControl;
        }

        toString() {
            return `${this.midiControl} => ${this.guiControl}`;
        }
    }

    class LayerBase {
        constructor() {
            /** @type {Binding[]} */
            this.bindings;
        }

        /** Bind all bindings in this layer. */
        bind() {
            this.bindings.forEach(({ midiControl, guiControl }) => midiControl.bind(guiControl));
        }

        /** Unbind all bindings in this layer. */
        unbind() {
            this.bindings.forEach(({ midiControl }) => midiControl.unbind());
        }

        /** Rebind all bindings in this layer. */
        rebind() {
            this.bindings.forEach(({ midiControl, guiControl }) => midiControl.rebind(guiControl));
        }
    }

    /**
     * @implements {ProxyHandler<any>}
     */
    class LayerHandler extends LayerBase {
        /**
         * @param {Binding[] | undefined} [bindings=undefined]
         */
        constructor(bindings) {
            super();
            /** @type {Binding[]} */
            this.bindings = bindings ?? [];
            this.bind = this.bind.bind(this);
            this.unbind = this.unbind.bind(this);
            this.rebind = this.rebind.bind(this);
        }

        /**
         * @param {any} target
         * @param {string | symbol} propertyKey
         * @param {any} _receiver
         * @returns {any}
         */
        get(target, propertyKey, _receiver) {
            if (propertyKey === "bind" || propertyKey === "unbind" || propertyKey === "rebind" || propertyKey === "bindings") {
                return Reflect.get(this, propertyKey, this);
            }

            const midiControl = Reflect.get(target, propertyKey, target);
            return new Proxy(midiControl, new LayerItemHandler(midiControl, this.bindings));
        }
    }

    /**
     * @implements {ProxyHandler<any>}
     */
    class LayerItemHandler {
        /**
         * @param {bindable.Control} midiControl;
         * @param {Binding[] | undefined} [bindings=undefined]
         */
        constructor(midiControl, bindings) {
            /** @type {bindable.Control} */
            this.midiControl = midiControl;

            /** @type {Binding[]} */
            this.bindings = bindings ?? [];

            this.bind = this.bind.bind(this);
            this.unbind = this.unbind.bind(this);
            this.rebind = this.rebind.bind(this);
        }

        bind(control) {
            this.bindings.push(new Binding(this.midiControl, control));
        }

        rebind(control) {
            this.bindings.push(new Binding(this.midiControl, control));
        }

        unbind() {
            throw new Error("Unbinding is not supported for children of overlays.Layer.");
        }

        /**
         * @param {any} target
         * @param {string | symbol} propertyKey
         * @param {any} _receiver
         * @returns {any}
         */
        get(target, propertyKey, _receiver) {
            if (propertyKey === "bind" || propertyKey === "unbind" || propertyKey === "rebind" || propertyKey === "bindings") {
                return Reflect.get(this, propertyKey, this);
            }

            const midiControl = Reflect.get(target, propertyKey, target);
            const handler = new LayerItemHandler(midiControl, this.bindings);
            return new Proxy(midiControl, handler);
        }
    }

    /**
     * @template T
     * @param {T} base
     * @returns {Omit<LayerHandler, "get"> & T}
     */
    function LayerCtor(base) {
        const handler = new LayerHandler();
        return /** @type {any} */(new Proxy(base, handler));
    }

    /**
     * @typedef {InstanceType<typeof Layer>} Layer
     */
    /**
     * @type {new <T>(base: T) => Omit<LayerHandler, "get"> & T}
     */
    const Layer = /** @type {any} */(/** @type {<T>(base: T) => Omit<LayerHandler, "get"> & T} */(LayerCtor));

    class LayerSelector extends LayerBase {
        /**
         * @param {controls.Control} selector
         * @param {Layer[]} layers
         */
        constructor(selector, layers) {
            super();
            this.selector = selector;
            this.layers = layers;
        }

        /** @type {Binding[]} */
        // @ts-ignore
        get bindings() {
            /** @type {Map<bindable.Control, {index: number, control: controls.Control}[]>} */
            const bindingMap = new Map();

            let layerIndex = 0;
            for (let layer of this.layers) {
                for (let binding of layer.bindings) {
                    let list = bindingMap.get(binding.midiControl);
                    if (list === undefined) {
                        list = [];
                        bindingMap.set(binding.midiControl, list)
                    }
                    list.push({ index: layerIndex, control: binding.guiControl });
                }
            }

            /** @type {Binding[]} */
            const result = [];
            for (let [midiControl, guiControlsByIndex] of bindingMap.entries()) {
                let controls = [];
                for (let { index, control: guiControl } of guiControlsByIndex) {
                    controls.length = Math.max(guiControlsByIndex.length, index);
                    controls[index] = guiControl;
                }
                result.push(new Binding(midiControl, new Selector(controls, this.selector)));
            }
            return result;
        }
    }

    class LayerSwitcher {
        /**
         * @param {controls.Control} selector
         * @param {Layer[]} layers
         */
        constructor(selector, layers) {
            this.selector = selector;
            this.layers = layers;

            /** @type {Layer | undefined} */
            this.activeLayer;

            /** @type {ScriptConnection | undefined} */
            this.selectorConnection;
        }

        bind() {
            if (this.selectorConnection === undefined) {
                this.selectorConnection = this.selector.onChange(value => {
                    this.activeLayer?.unbind();
                    this.activeLayer = this.layers[value];
                    this.activeLayer?.bind();
                });
                this.selectorConnection.trigger();
            }
        }

        rebind() {
            this.bind();
        }

        unbind() {
            this.selectorConnection?.disconnect();
            this.selectorConnection = undefined;
            this.activeLayer?.unbind();
            this.activeLayer = undefined;
        }
    }

    return {
        Constant: Constant,
        Delegate: Delegate,
        Wrap: Wrap,
        Rebindable: Rebindable,
        Scale: Scale,
        Shift: Shift,
        Selector: Selector,
        Layer: Layer,
        LayerSelector: LayerSelector,
        LayerSwitcher: LayerSwitcher,
    };
})();

/**
 * @typedef {InstanceType<typeof overlays.Constant>} overlays.Constant
 * @typedef {InstanceType<typeof overlays.Delegate<{ alias?: string; input(value: number): void }>>} overlays.Delegate
 * @typedef {InstanceType<typeof overlays.Wrap>} overlays.Wrap
 * @typedef {InstanceType<typeof overlays.Rebindable>} overlays.Rebindable
 * @typedef {InstanceType<typeof overlays.Scale>} overlays.Scale
 * @typedef {InstanceType<typeof overlays.Shift>} overlays.Shift
 * @typedef {InstanceType<typeof overlays.Selector>} overlays.Selector
 * @typedef {InstanceType<typeof overlays.Layer>} overlays.Layer
 * @typedef {InstanceType<typeof overlays.LayerSelector>} overlays.LayerSelector
 * @typedef {InstanceType<typeof overlays.LayerSwitcher>} overlays.LayerSwitcher
 */
