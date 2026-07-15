/**
 * Components JS library for Mixxx
 * Documentation is on the Mixxx wiki at
 * http://mixxx.org/wiki/doku.php/components_js
 *
 * Copyright (C) 2017 Be <be.0@gmx.com>
 *
 * This program is free software; you can redistribute it and/or
 * modify it under the terms of the GNU General Public License
 * as published by the Free Software Foundation; either version 2
 * of the License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program; if not, write to the Free Software
 * Foundation, Inc., 51 Franklin Street, Fifth Floor, Boston, MA  02110-1301, USA.
 *
 *
 *
 * This library depends on Lodash, which is copyright JS Foundation
 * and other contributors and licensed under the MIT license. Refer to
 * the lodash.mixxx.js file in this directory for details.
 */
/// <reference path="color-mapper-api.d.ts" />
/// <reference path="console-api.d.ts" />
/// <reference path="common-controller-scripts.js" />
/// <reference path="engine-api.d.ts" />
/// <reference path="midi-controller-api.d.ts" />

var components = (function() {
    /**
     * @template T
     * @template Y
     * @template N
     * @typedef {0 extends (1 & T) ? Y : N} IfAny
    */
    const NO_TIMER = 0;
    /**
     * @typedef {_Component} Component
     * @typedef {_Component} components.Component
     */
    class _Component {
        /** @type {number[] | undefined} */
        midi = undefined;

        /** @type {string} */
        key = undefined;

        /** @type {string} */
        group = undefined;

        unshift() {
        }

        shift() {
        }

        shutdown() {
        }

        /** @param {Partial<Component>} [options] */
        constructor(options) {
            if (Array.isArray(options) && typeof options[0] === "number") {
                this.midi = options;
            } else {
                Object.assign(this, options);
            }

            if (typeof this.unshift === "function") {
                this.unshift();
            }
            // These cannot be in the prototype; they must be unique to each instance.
            this.isShifted = false;

            /** @type {ScriptConnection[]} */
            this.connections = [];

            if (options !== undefined && typeof options.key === "string") {
                /** @type {string} */
                this.inKey = options.key;
                /** @type {string} */
                this.outKey = options.key;
            }

            if (this.outConnect && this.group !== undefined && this.outKey !== undefined) {
                this.connect();
                if (this.outTrigger) {
                    this.trigger();
                }
            }
        }

        // default attributes
        // You should probably overwrite at least some of these.
        /**
         * @param {number} value
         * @returns {number}
         */
        inValueScale(value) {
            // Hack to get exact center of pots to return 0.5
            if (value > (this.max / 2)) {
                return (value - 1) / (this.max - 1);
            } else {
                return value / (this.max + 1);
            }
        }
        // map input in the XML file, not inValueScale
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
            this.inSetParameter(this.inValueScale(value));
        }
        /**
         * @param {number} value
         * @returns {number}
         */
        outValueScale(value) { return value * this.max; }
        /**
         * Sends a MIDI message to the controller with the specified value.
         *
         * @param {number} value The MIDI value to be sent.
         * @param {string} _group The group of the control e.g. "[Channel1]".
         * @param {string} _control The name of the control e.g. "play_indicator".
         */
        output(value, _group, _control) {
            this.send(this.outValueScale(value));
        }

        outConnect = true;
        outTrigger = true;

        max = 127; // for MIDI. When adapting for HID this may change.

        // Common functions
        // In most cases, you should not overwrite these.
        /**
         * Gets the control value normalized to a range of 0..1
         *
         * @param group Group of the control e.g. "[Channel1]"
         * @param name Name of the control e.g. "play_indicator"
         * @returns {number} Value of the control normalized to range of 0..1
         */
        inGetParameter() {
            return engine.getParameter(this.group, this.inKey);
        }

        /**
         * Sets the control value specified by {@code this.group} and {@code this.inKey}
         * with normalized range of 0..1.
         *
         * @param {number} value Value to be set, normalized to a range of 0..1.
         */
        inSetParameter(value) {
            engine.setParameter(this.group, this.inKey, value);
        }
        /**
         * Gets the value of the control specified by {@code this.group} and {@code this.inKey}.
         * @returns {number} */
        inGetValue() {
            return engine.getValue(this.group, this.inKey);
        }
        /**
         * Sets the value of the control specified by {@code this.group} and {@code this.inKey}.
         *
         * @param {number} value Value to be set (within it's range according to the Mixxx Controls manual page:
         *                       https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         */
        inSetValue(value) {
            engine.setValue(this.group, this.inKey, value);
        }
        inToggle() {
            this.inSetValue(Boolean(this.inGetValue()) ? 0 : 1);
        }

        /** @returns {number} */
        outGetParameter() {
            return engine.getParameter(this.group, this.outKey);
        }
        /** @param {number} value */
        outSetParameter(value) {
            engine.setParameter(this.group, this.outKey, value);
        }
        /** @returns {number} */
        outGetValue() {
            return engine.getValue(this.group, this.outKey);
        }
        /** @param {number} value */
        outSetValue(value) {
            engine.setValue(this.group, this.outKey, value);
        }
        outToggle() {
            this.outSetValue(Boolean(this.outGetValue()) ? 0 : 1);
        }

        connect() {
            /**
            Override this method with a custom one to connect multiple Mixxx COs for a single Component.
            Add the connection objects to the this.connections array so they all get disconnected just
            by calling this.disconnect(). This can be helpful for multicolor LEDs that show a
            different color depending on the state of different Mixxx COs. Refer to
            SamplerButton.connect() and SamplerButton.output() for an example.
             */
            if (undefined !== this.group &&
                undefined !== this.outKey &&
                undefined !== this.output &&
                typeof this.output === "function") {
                this.connections[0] = engine.makeConnection(this.group, this.outKey, this.output.bind(this));
            }
        }
        disconnect() {
            if (this.connections[0] !== undefined) {
                this.connections.forEach(function(conn) {
                    conn.disconnect();
                });
            }
        }
        trigger() {
            if (this.connections[0] !== undefined) {
                this.connections.forEach(function(conn) {
                    conn.trigger();
                });
            }
        }
        shiftOffset = 0;
        sendShifted = false;
        shiftChannel = false;
        shiftControl = false;
        /** @param {number} value */
        send(value) {
            if (this.midi === undefined || this.midi[0] === undefined || this.midi[1] === undefined) {
                return;
            }
            midi.sendShortMsg(this.midi[0], this.midi[1], value);
            if (this.sendShifted) {
                if (this.shiftChannel) {
                    midi.sendShortMsg(this.midi[0] + this.shiftOffset, this.midi[1], value);
                } else if (this.shiftControl) {
                    midi.sendShortMsg(this.midi[0], this.midi[1] + this.shiftOffset, value);
                }
            }
        }
    }
    const Component = /** @type {typeof _Component & (new <T extends Partial<Component> & {[key: string]: any} = any>(options: T & ThisType<T & _Component>) => IfAny<T, _Component, _Component & T>)} */ (_Component);

    /**
     * @typedef {_Button} Button
     * @typedef {_Button} components.Button
     */
    class _Button extends Component {
        // Custom hack
        /** @type {{push: 0, toggle: 1, powerWindow: 2}} */
        static types

        /** @param {Partial<Button>} [options] */
        constructor(options) {
            super(options);
        }
        types = /** @type {const} */ ({
            push: 0,
            toggle: 1,
            powerWindow: 2,
        });
        type = 0;
        on = 127;
        off = 0;
        // Time in milliseconds to distinguish a short press from a long press.
        // It is recommended to refer to it (as this.longPressTimeout)
        // in any Buttons that act differently with short and long presses
        // to keep the timeouts uniform.
        longPressTimeout = 275;
        isLongPressed = false;
        longPressTimer = NO_TIMER;
        /**
         * @param {number} channel
         * @param {number} control
         * @param {number} value
         * @param {number} _status
         */
        isPress(channel, control, value, _status) {
            return value > 0;
        }
        /**
         * @param {number} channel
         * @param {number} control
         * @param {number} value
         * @param {number} status
         * @param {string} _group
         * @override
         */
        input(channel, control, value, status, _group) {
            if (this.type === undefined || this.type === this.types.push) {
                this.inSetValue(this.isPress(channel, control, value, status) ? 1 : 0);
            } else if (this.type === this.types.toggle) {
                if (this.isPress(channel, control, value, status)) {
                    this.inToggle();
                }
            } else if (this.type === this.types.powerWindow) {
                if (this.isPress(channel, control, value, status)) {
                    this.inToggle();
                    this.isLongPressed = false;
                    this.longPressTimer = engine.beginTimer(this.longPressTimeout, () => {
                        this.isLongPressed = true;
                        this.longPressTimer = NO_TIMER;
                    }, true);
                } else {
                    if (this.isLongPressed) {
                        this.inToggle();
                    }
                    if (this.longPressTimer !== NO_TIMER) {
                        engine.stopTimer(this.longPressTimer);
                        this.longPressTimer = NO_TIMER;
                    }
                    this.isLongPressed = false;
                }
            }
        }
        outValueScale(value) {
            return (value > 0) ? this.on : this.off;
        }
        shutdown() {
            this.send(this.off);
        }
    };
    const Button = /** @type {typeof _Button & (new <T extends Partial<_Button> & {[key: string]: any} = any>(options: T & ThisType<T & _Button>) => IfAny<T, _Button, _Button & T>)} */ (_Button);


    /**
     * @typedef {_PlayButton} PlayButton
     * @typedef {_PlayButton} components.PlayButton
     */
    class _PlayButton extends Button {
        /** @param {Partial<PlayButton>} options */
        constructor(options) {
            super(options);
        }
        unshift() {
            this.inKey = "play";
        }
        shift() {
            this.inKey = "reverse";
        }
        type = Button.prototype.types.toggle;
        outKey = "play_indicator";
    }
    const PlayButton = /** @type {typeof _PlayButton & (new <T extends Partial<PlayButton> & {[key: string]: any} = any>(options: T & ThisType<T & _PlayButton>) => IfAny<T, _PlayButton, _PlayButton & T>)} */ (_PlayButton);

    /**
     * @typedef {_CueButton} CueButton
     * @typedef {_CueButton} components.CueButton
     */
    class _CueButton extends Button {
        /** @param {Partial<CueButton>} options */
        constructor(options) {
            super(options);
        }
        reverseRollOnShift = false;
        unshift() {
            this.inKey = "cue_default";
        }
        shift() {
            if (this.reverseRollOnShift) {
                this.inKey = "reverseroll";
            } else {
                this.inKey = "start_stop";
            }
        }
        outKey = "cue_indicator";
    }
    const CueButton = /** @type {typeof _CueButton & (new <T extends Partial<CueButton> & {[key: string]: any} = any>(options: T & ThisType<T & _CueButton>) => IfAny<T, _CueButton, _CueButton & T>)} */ (_CueButton);

    /**
     * @typedef {_SyncButton} SyncButton
     * @typedef {_SyncButton} components.SyncButton
     */
    class _SyncButton extends Button {
        /** @param {Partial<SyncButton>} options */
        constructor(options) {
            super(options);
        }
        unshift() {
            /**
             * @param {number} channel
             * @param {number} control
             * @param {number} value
             * @param {number} status
             * @param {string} _group
             * @this {SyncButton}
             */
            this.input = function(channel, control, value, status, _group) {
                if (this.isPress(channel, control, value, status)) {
                    if (engine.getValue(this.group, "sync_enabled") === 0) {
                        engine.setValue(this.group, "beatsync", 1);
                        this.longPressTimer = engine.beginTimer(this.longPressTimeout, () => {
                            engine.setValue(this.group, "sync_enabled", 1);
                            this.longPressTimer = NO_TIMER;
                        }, true);
                    } else {
                        engine.setValue(this.group, "sync_enabled", 0);
                    }
                } else {
                    if (this.longPressTimer !== NO_TIMER) {
                        engine.stopTimer(this.longPressTimer);
                        this.longPressTimer = NO_TIMER;
                    }
                }
            };
        }
        shift() {
            this.inKey = "quantize";
            this.type = Button.prototype.types.toggle;
            this.input = Button.prototype.input;
        }
        outKey = "sync_enabled";
    }
    const SyncButton = /** @type {typeof _SyncButton & (new <T extends Partial<SyncButton> & {[key: string]: any} = any>(options: T & ThisType<T & _SyncButton>) => IfAny<T, _SyncButton, _SyncButton & T>)} */ (_SyncButton);

    /**
     * @typedef {_LoopToggleButton} LoopToggleButton
     * @typedef {_LoopToggleButton} components.LoopToggleButton
     */
    class _LoopToggleButton extends Button {
        /** @param {Partial<LoopToggleButton>} options */
        constructor(options) {
            super(options);
        }
        inKey = "reloop_exit";
        inValueScale() {
            return 1;
        }
        outKey = "loop_enabled";
    }
    const LoopToggleButton = /** @type {typeof _LoopToggleButton & (new <T extends Partial<LoopToggleButton> & {[key: string]: any} = any>(options: T & ThisType<T & _LoopToggleButton>) => IfAny<T, _LoopToggleButton, _LoopToggleButton & T>)} */ (_LoopToggleButton);

    /**
     * @typedef {_HotcueButton} HotcueButton
     * @typedef {_HotcueButton} components.HotcueButton
     */
    class _HotcueButton extends Button {
        /** @type {ColorMapper | undefined} */
        colorMapper = undefined;

        /** @param {Partial<HotcueButton>} options */
        constructor(options) {
            if (options.number === undefined) {
                console.warn("ERROR: No hotcue number specified for new HotcueButton.");
                return;
            }
            super(options);
            if (options.colorMapper !== undefined || options.sendRGB !== undefined) {
                this.colorKey = "hotcue_" + options.number + "_color";
            }
            /** @type {number} */
            this.number = options.number;
            this.outKey = "hotcue_" + options.number + "_status";
        }

        unshift() {
            this.inKey = "hotcue_" + this.number + "_activate";
        }

        shift() {
            this.inKey = "hotcue_" + this.number + "_clear";
        }

        output(value) {
            const outval = this.outValueScale(value);
            // NOTE: outputColor only handles hotcueColors
            // and there is no hotcueColor for turning the LED
            // off. So the `send()` function is responsible for turning the
            // actual LED off.
            if (this.colorKey !== undefined && outval !== this.off) {
                this.outputColor(engine.getValue(this.group, this.colorKey));
            } else {
                this.send(outval);
            }
        }

        /**
         * @param {number} colorCode
         * @returns {void}
         */
        outputColor(colorCode) {
            // Sends the color from the colorCode to the controller. This
            // method will not be called if no colorKey has been specified.
            if (colorCode === undefined || colorCode < 0 || colorCode > 0xFFFFFF) {
                console.warn("Ignoring invalid color code '" + colorCode + "' in outputColor()");
                return;
            }

            if (this.colorMapper !== undefined) {
                // This HotcueButton holds a reference to a ColorMapper. This means
                // that the controller only supports a fixed set of colors, so we
                // get the MIDI value for the nearest supported color and send it.
                const nearestColorValue = this.colorMapper.getValueForNearestColor(colorCode);
                this.send(nearestColorValue);
            } else {
                // Since outputColor has been called but no ColorMapper is
                // available, we can assume that controller supports arbitrary
                // RGB color output.
                this.sendRGB(colorCodeToObject(colorCode));
            }
        }

        /**
         * @param {{red: number; green: number; blue: number}} _colorObject
         * @returns {void}
         */
        sendRGB(_colorObject) {
            // This method needs to be overridden in controller mappings,
            // because the procedure is controller-dependent.
            throw Error("sendRGB(colorObject) not implemented - unable to send RGB colors!");
        }

        connect() {
            Button.prototype.connect.call(this); // call parent connect
            if (undefined !== this.group && this.colorKey !== undefined) {
                this.connections[1] = engine.makeConnection(this.group, this.colorKey, function(color) {
                    if (engine.getValue(this.group, this.outKey)) {
                        this.outputColor(color);
                    }
                }.bind(this));
            }
        }
    }
    const HotcueButton = /** @type {typeof _HotcueButton & (new <T extends Partial<HotcueButton> & {[key: string]: any} = any>(options: T & ThisType<T & _HotcueButton>) => IfAny<T, _HotcueButton, _HotcueButton & T>)} */ (_HotcueButton);

    /**
     * @typedef {_SamplerButton} SamplerButton
     * @typedef {_SamplerButton} components.SamplerButton
     */
    class _SamplerButton extends Button {
        /** @type {number | undefined} */
        loaded = undefined;
        /** @type {number | undefined} */
        looping = undefined;
        /** @type {number | undefined} */
        playing = undefined;
        /** @type {number | undefined} */
        empty = undefined;

        /** @param {Partial<SamplerButton>} options */
        constructor(options) {
            if (options.number === undefined) {
                console.warn("ERROR: No sampler number specified for new SamplerButton.");
                return;
            }
            super(options);
            /** @type {boolean} */
            this.volumeByVelocity = options.volumeByVelocity;
            const samNum = options.number;
            if (engine.getValue("[App]", "num_samplers") < samNum) {
                console.warn("Mapping tried to connect to non-existent sampler.");
                engine.setValue("[App]", "num_samplers", samNum);
            }
            /** @type {number} */
            this.number = samNum;
            this.group = "[Sampler" + this.number + "]";
        }
        unshift() {
            /**
             * @param {number} channel
             * @param {number} control
             * @param {number} value
             * @param {number} status
             * @param {string} _group
             * @this {SamplerButton}
             */
            this.input = function(channel, control, value, status, _group) {
                if (this.isPress(channel, control, value, status)) {
                    if (engine.getValue(this.group, "track_loaded") === 0) {
                        engine.setValue(this.group, "LoadSelectedTrack", 1);
                    } else {
                        if (this.volumeByVelocity) {
                            engine.setValue(this.group, "volume", this.inValueScale(value));
                        }
                        engine.setValue(this.group, "cue_gotoandplay", 1);
                    }
                }
            };
        }
        shift() {
            /**
             * @param {number} channel
             * @param {number} control
             * @param {number} value
             * @param {number} status
             * @param {string} _group
             * @this {SyncButton}
             */
            this.input = function(channel, control, value, status, _group) {
                if (this.isPress(channel, control, value, status)) {
                    if (engine.getValue(this.group, "play") === 1) {
                        engine.setValue(this.group, "play", 0);
                    } else {
                        engine.setValue(this.group, "eject", 1);
                    }
                } else {
                    if (engine.getValue(this.group, "play") === 0) {
                        engine.setValue(this.group, "eject", 0);
                    }
                }
            };
        }
        /**
         * @param {number} _value
         * @param {string} _group
         * @param {string} _control
         * @override
         */
        output(_value, _group, _control) {
            if (engine.getValue(this.group, "track_loaded") === 1) {
                if (this.loaded === undefined) {
                    this.send(this.on);
                } else {
                    if (engine.getValue(this.group, "play") === 1) {
                        if (this.looping !== undefined &&
                            engine.getValue(this.group, "repeat") === 1) {
                            this.send(this.looping);
                        } else {
                            this.send(this.playing);
                        }
                    } else {
                        this.send(this.loaded);
                    }
                }
            } else {
                if (this.empty === undefined) {
                    this.send(this.off);
                } else {
                    this.send(this.empty);
                }
            }
        }
        connect() {
            this.connections[0] = engine.makeConnection(this.group, "track_loaded", this.output.bind(this));
            if (this.playing !== undefined) {
                this.connections[1] = engine.makeConnection(this.group, "play", this.output.bind(this));
            }
            if (this.looping !== undefined) {
                this.connections[2] = engine.makeConnection(this.group, "repeat", this.output.bind(this));
            }
        }
        outKey = null; // hack to get Component constructor to call connect()
    }
    const SamplerButton = /** @type {typeof _SamplerButton & (new <T extends Partial<SamplerButton> & {[key: string]: any} = any>(options: T & ThisType<T & _SamplerButton>) => IfAny<T, _SamplerButton, _SamplerButton & T>)} */ (_SamplerButton);

    /**
     * @typedef {_EffectAssignmentButton} EffectAssignmentButton
     * @typedef {_EffectAssignmentButton} components.EffectAssignmentButton
     */
    class _EffectAssignmentButton extends Button {
        /** @type {string} */
        effectUnit = undefined;

        /** @param {Partial<EffectAssignmentButton>} options */
        constructor(options) {
            options.key = "group_" + options.group + "_enable";
            options.group = "[EffectRack1_EffectUnit" + options.effectUnit + "]";
            super(options);
        }
        type = Button.prototype.types.toggle;
    }
    const EffectAssignmentButton = /** @type {typeof _EffectAssignmentButton & (new <T extends Partial<EffectAssignmentButton> & {[key: string]: any} = any>(options: T & ThisType<T & _EffectAssignmentButton>) => IfAny<T, _EffectAssignmentButton, _EffectAssignmentButton & T>)} */ (_EffectAssignmentButton);

    /**
     * @typedef {_Pot} Pot
     * @typedef {_Pot} components.Pot
     */
    class _Pot extends Component {
        /** @param {Partial<Pot>} [options] */
        constructor(options) {
            super(options);

            this.firstValueReceived = false;
        }
        invert = false;
        relative = false;
        softTakeover = true;
        /**
         * @param {number} channel
         * @param {number} control
         * @param {number} value
         * @param {number} _status
         * @param {string} _group
         * @override
         */
        input(channel, control, value, _status, _group) {
            if (this.MSB !== undefined) {
                value = (this.MSB << 7) + value;
            }
            let newValue = this.inValueScale(value);
            if (this.invert) {
                newValue = 1 - newValue;
            }
            this.inSetParameter(newValue);
            if (!this.firstValueReceived) {
                this.firstValueReceived = true;
                this.connect();
            }
        }
        // Input handlers for 14 bit MIDI
        /**
         * Input handler for upper byte of 14 bit MIDI
         *
         * @param {number} channel
         * @param {number} control
         * @param {number} value
         * @param {number} status
         * @param {string} group
         */
        inputMSB(channel, control, value, status, group) {
            // For the first messages, disregard the LSB in case
            // the first LSB is received after the first MSB.
            if (this.MSB === undefined) {
                // a flaw in the Pot API does not mandate consumers
                // to supply an accurate max value when using
                // this with non-7-bit inputs. We cannot detect
                // that in the constructor so set the max
                // appropriately here
                if (this.max === Component.prototype.max) {
                    this.max = (1 << 14) - 1;
                }
                this.input(channel, control, (value << 7) + (this._firstLSB ? this._firstLSB : 0), status, group);
            }
            this.MSB = value;
        }
        /**
         * Input handler for lower byte of 14 bit MIDI
         *
         * @param {number} channel
         * @param {number} control
         * @param {number} value
         * @param {number} status
         * @param {string} group
         */
        inputLSB(channel, control, value, status, group) {
            // Make sure the first MSB has been received
            if (this.MSB !== undefined) {
                this.input(channel, control, value, status, group);
            } else {
                this._firstLSB = value;
            }
        }
        connect() {
            if (this.firstValueReceived && !this.relative && this.softTakeover) {
                engine.softTakeover(this.group, this.inKey, true);
            }
        }
        disconnect() {
            if (!this.relative) {
                engine.softTakeoverIgnoreNextValue(this.group, this.inKey);
            }
        }
        trigger() {}
    }
    const Pot = /** @type {typeof _Pot & (new <T extends Partial<Pot> & {[key: string]: any} = any>(options: T & ThisType<T & _Pot>) => IfAny<T, _Pot, _Pot & T>)} */ (_Pot);

    /**
     * The generic Component code provides everything to implement an Encoder. This Encoder Component
     * exists so instanceof can be used to separate Encoders from other Components.
     *
     * @typedef {_Encoder} Encoder
     * @typedef {_Encoder} components.Encoder
     */
    class _Encoder extends Component {
        /** @param {Partial<Encoder>} options */
        constructor(options) {
            super(options);
        }
    }
    const Encoder = /** @type {typeof _Encoder & (new <T extends Partial<Encoder> & {[key: string]: any} = any>(options: T & ThisType<T & _Encoder>) => IfAny<T, _Encoder, _Encoder & T>)} */ (_Encoder);

    /**
     * @template {Component | _ComponentContainer} [T=Component | _ComponentContainer]
     * @typedef {_ComponentContainer<T>} ComponentContainer
     */
    /**
     * @template {Component | _ComponentContainer} T
     * @template S
     */
    class _ComponentContainer {
        /** @param {S} [initialLayer] */
        constructor(initialLayer) {
            if (typeof initialLayer === "object") {
                this.applyLayer(initialLayer);
            }
        }
        /**
         * Visits each {@link Component} contained within this {@link ComponentContainer}.
         *
         * @param {(obj: T extends ComponentContainer ? never : T) => void} operation The callback function to apply to each Component.
         * @param {boolean} [recursive=false] Whether to recurse into child ComponentContainers.
         */
        forEachComponent(operation, recursive) {
            if (typeof operation !== "function") {
                console.warn("ERROR: ComponentContainer.forEachComponent requires a function argument");
                return;
            }
            if (recursive === undefined) { recursive = true; }

            const that = this;
            var applyOperationTo = function(obj) {
                if (obj instanceof Component) {
                    operation.call(that, obj);
                } else if (recursive && obj instanceof ComponentContainer) {
                    obj.forEachComponent(operation);
                } else if (Array.isArray(obj)) {
                    obj.forEach(function(element) {
                        applyOperationTo(element);
                    });
                }
            };

            for (const memberName in this) {
                if (ComponentContainer.prototype.hasOwnProperty.call(this, memberName)) {
                    applyOperationTo(this[memberName]);
                }
            }
        }
        /**
         * Visits each {@link ComponentContainer} contained within this {@link ComponentContainer}.
         *
         * @param {(obj: T extends ComponentContainer ? T : never) => void} operation The callback function to apply to each ComponentContainer.
         * @param {boolean} [recursive=false] Whether to recurse into child ComponentContainers.
         * @returns
         */
        forEachComponentContainer(operation, recursive) {
            if (typeof operation !== "function") {
                console.warn("ERROR: ComponentContainer.forEachComponentContainer requires a function argument");
                return;
            }
            if (recursive === undefined) { recursive = true; }

            const that = this;
            var applyOperationTo = function(obj) {
                if (obj instanceof ComponentContainer) {
                    operation.call(that, obj);

                    if (recursive) {
                        obj.forEachComponentContainer(operation);
                    }
                } else if (Array.isArray(obj)) {
                    obj.forEach(function(element) {
                        applyOperationTo(element);
                    });
                }
            };

            for (const memberName in this) {
                if (ComponentContainer.prototype.hasOwnProperty.call(this, memberName)) {
                    applyOperationTo(this[memberName]);
                }
            }
        }
        /**
         * @param {(obj: T extends ComponentContainer ? never : T) => void} [operation]
         * @param {boolean} [recursive=false]
         */
        reconnectComponents(operation, recursive) {
            this.forEachComponent(function(component) {
                component.disconnect();
                if (typeof operation === "function") {
                    operation.call(this, component);
                }
                component.connect();
                component.trigger();
            }, recursive);
        }
        isShifted = false;
        shift() {
            // Shift direct child Components
            this.forEachComponent(function(component) {
                // Controls for push type Buttons depend on getting reset to 0 when the
                // Button is released for correct behavior. If there is a skin button
                // that lights up with the inKey, the skin button would stay lit if the
                // inKey does not get reset to 0. So, if a push type Button is held down
                // when shift is pressed, when the Button is released, the MIDI signal
                // for the Button release will be processed when the Button is in the
                // shifted state, and the unshifted inKey would not get reset to 0.
                // To work around this, reset push Buttons' inKey to 0 when the shift
                // button is pressed.
                if (typeof component.shift === "function") {
                    if (component instanceof Button
                        && (component.type === Button.prototype.types.push
                            || component.type === undefined)
                        && component.input === Button.prototype.input
                        && typeof component.inKey === "string"
                        && typeof component.group === "string") {
                        if (engine.getValue(component.group, component.inKey) !== 0) {
                            engine.setValue(component.group, component.inKey, 0);
                        }
                    }
                    component.shift();
                }
            }, false);

            // Shift child ComponentContainers
            this.forEachComponentContainer(function(container) {
                container.shift();
            }, false);

            // Set isShifted for each ComponentContainer recursively
            this.isShifted = true;
        }
        unshift() {
            // Unshift direct child Components
            this.forEachComponent(function(component) {
                // Refer to comment in ComponentContainer.shift() above for explanation
                if (typeof component.unshift === "function") {
                    if (component instanceof Button
                        && (component.type === Button.prototype.types.push
                            || component.type === undefined)
                        && component.input === Button.prototype.input
                        && typeof component.inKey === "string"
                        && typeof component.group === "string") {
                        if (engine.getValue(component.group, component.inKey) !== 0) {
                            engine.setValue(component.group, component.inKey, 0);
                        }
                    }
                    component.unshift();
                }
            }, false);

            // Unshift child ComponentContainers
            this.forEachComponentContainer(function(container) {
                container.unshift();
            }, false);

            // Unset isShifted for each ComponentContainer recursively
            this.isShifted = false;
        }
        /**
         * @param {any} newLayer
         * @param {boolean} [reconnectComponents=true]
         */
        applyLayer(newLayer, reconnectComponents) {
            if (reconnectComponents !== false) {
                reconnectComponents = true;
            }
            if (reconnectComponents === true) {
                this.forEachComponent(function(component) {
                    component.disconnect();
                });
            }

            Object.assign(this, newLayer);

            if (reconnectComponents === true) {
                this.forEachComponent(function(component) {
                    component.connect();
                    component.trigger();
                });
            }
        }
        shutdown() {
            this.forEachComponent(function(component) {
                if (component.shutdown !== undefined
                    && typeof component.shutdown === "function") {
                    component.shutdown();
                }
            });
        }
    }
    const ComponentContainer = /** @type {typeof _ComponentContainer<Component | _ComponentContainer, ComponentContainer> & (new <T extends Component | _ComponentContainer = Component | _ComponentContainer, S = any>(initialLayer: S & ThisType<S & _ComponentContainer<T, S>>) => IfAny<S, _ComponentContainer<T, S>, _ComponentContainer<T, S> & S>)} */ (_ComponentContainer);

    class Deck extends _ComponentContainer {
        /** @param {number[] | number} deckNumbers */
        constructor(deckNumbers) {
            super();

            if (deckNumbers !== undefined && Array.isArray(deckNumbers)) {
                // These must be unique to each instance,
                // so they cannot be in the prototype.
                /** @type {number[]} */
                this.deckNumbers = deckNumbers;
            } else if (deckNumbers !== undefined && typeof deckNumbers === "number" &&
                Math.floor(deckNumbers) === deckNumbers &&
                isFinite(deckNumbers)) {
                this.deckNumbers = [deckNumbers];
            } else {
                console.warn("ERROR! new Deck() called without specifying any deck numbers");
                return;
            }
            this.currentDeck = "[Channel" + this.deckNumbers[0] + "]";
        }
        /** @param {string} newGroup */
        setCurrentDeck(newGroup) {
            this.currentDeck = newGroup;
            this.reconnectComponents(function(component) {
                if (component.group === undefined
                      || component.group.search(script.channelRegEx) !== -1) {
                    component.group = newGroup;
                } else if (component.group.search(script.eqRegEx) !== -1) {
                    component.group = "[EqualizerRack1_" + newGroup + "_Effect1]";
                } else if (component.group.search(script.quickEffectRegEx) !== -1) {
                    component.group = "[QuickEffectRack1_" + newGroup + "]";
                }
                // Do not alter the Component's group if it does not match any of those RegExs.

                if (component instanceof EffectAssignmentButton) {
                    // The ControlObjects for assigning decks to effect units
                    // indicate the effect unit with the group and the deck with the key,
                    // so change the key here instead of the group.
                    component.inKey = "group_" + newGroup + "_enable";
                    component.outKey = "group_" + newGroup + "_enable";
                }
            });
        }
        toggle() {
            // cycle through deckNumbers array
            let index = this.deckNumbers.indexOf(parseInt(
                script.channelRegEx.exec(this.currentDeck)[1]
            ));
            if (index === (this.deckNumbers.length - 1)) {
                index = 0;
            } else {
                index += 1;
            }
            this.setCurrentDeck("[Channel" + this.deckNumbers[index] + "]");
        }
    }

    /**
     * @typedef {_JogWheelBasic} JogWheelBasic
     * @typedef {_JogWheelBasic} components.JogWheelBasic
     */
    class _JogWheelBasic extends Component {
        /** @type {number} */
        wheelResolution = undefined;
        /** @type {number} */
        alpha = undefined;
        /** @type {number} */
        beta = undefined;
        /** @type {number} */
        rpm = undefined;
        /** @type {number} */
        deck = undefined;

        /** @param {Partial<JogWheelBasic>} options */
        constructor(options) {
            super(options);

            if (!Number.isInteger(this.deck)) {
                console.warn("missing scratch deck");
                return;
            }
            if (this.deck <= 0) {
                console.warn("invalid deck number: " + this.deck);
                return;
            }
            if (!Number.isInteger(this.wheelResolution)) {
                console.warn("missing jogwheel resolution");
                return;
            }
            if (!Number.isFinite(this.alpha)) {
                console.warn("missing alpha scratch parameter value");
                return;
            }
            if (!Number.isFinite(this.beta)) {
                this.beta = this.alpha / 32;
            }
            if (!Number.isFinite(this.rpm)) {
                this.rpm = 33 + 1 / 3;
            }
            if (this.group === undefined) {
                this.group = "[Channel" + this.deck + "]";
            }
            this.inKey = "jog";
        }
        vinylMode = true;
        isPress = Button.prototype.isPress;
        inValueScale(value) {
            // default implementation for converting signed ints
            return value < 0x40 ? value : value - (this.max + 1);
        }
        inputWheel(_channel, _control, value, _status, _group) {
            value = this.inValueScale(value);
            if (engine.isScratching(this.deck)) {
                engine.scratchTick(this.deck, value);
            } else {
                this.inSetValue(value);
            }
        }
        inputTouch(channel, control, value, status, _group) {
            if (this.isPress(channel, control, value, status) && this.vinylMode) {
                engine.scratchEnable(this.deck,
                    this.wheelResolution,
                    this.rpm,
                    this.alpha,
                    this.beta);
            } else {
                engine.scratchDisable(this.deck);
            }
        }
        input(_channel, control, _value, status, _group) {
            throw "Called wrong input handler for " + status + ": " + control + ".\n" +
                "Please bind jogwheel-related messages to inputWheel and inputTouch!\n";
        }
        // this is needed for features such as "deck switching" that work
        // by changing the component group. It is assumed they call `connect`
        // afterwards.
        connect() {
            Component.prototype.connect.call(this);
            this.deck = parseInt(script.channelRegEx.exec(this.group)[1]);
        }
    }
    const JogWheelBasic = /** @type {typeof _JogWheelBasic & (new <T extends Partial<JogWheelBasic> & {[key: string]: any} = any>(options: T) => IfAny<T, _JogWheelBasic, _JogWheelBasic & T>)} */ (_JogWheelBasic);

    class EffectUnit extends ComponentContainer {
        /** @type {number | undefined} */
        previouslyFocusedEffect = undefined;
        /** @type {ScriptConnection | undefined} */
        showParametersConnection = undefined;
        /** @type {number} */
        currentUnitNumber = undefined;
        hasInitialized = true;

        /**
         * @param {number[] | number} unitNumbers
         * @param {boolean} allowFocusWhenParametersHidden
         * @param {Partial<Record<"focused" | "unfocused" | "focusChooseMode", {red: number, green: number, blue: number}>>} [colors]
         */
        constructor(unitNumbers, allowFocusWhenParametersHidden, colors) {
            super();
            const eu = this;
            this.focusChooseModeActive = false;

            // This is only connected if allowFocusWhenParametersHidden is false.
            /**
             * @param {number} value
             * @this {EffectUnit}
             */
            this.onShowParametersChange = function (value) {
                if (value === 0) {
                    // Prevent this from getting called twice (on button down and button up)
                    // when show_parameters button is clicked in skin.
                    // Otherwise this.previouslyFocusedEffect would always be set to 0
                    // on the second call.
                    if (engine.getValue(eu.group, "show_focus") > 0) {
                        engine.setValue(eu.group, "show_focus", 0);
                        eu.previouslyFocusedEffect = engine.getValue(eu.group,
                            "focused_effect");
                        engine.setValue(eu.group, "focused_effect", 0);
                    }
                } else {
                    engine.setValue(eu.group, "show_focus", 1);
                    if (eu.previouslyFocusedEffect !== undefined) {
                        engine.setValue(eu.group, "focused_effect",
                            eu.previouslyFocusedEffect);
                    }
                }
                if (eu.enableButtons !== undefined) {
                    eu.enableButtons.reconnectComponents(function (button) {
                        button.stopEffectFocusChooseMode();
                    });
                }
            };

            /**
             * @param {number} newNumber
             * @this {EffectUnit}
             */
            this.setCurrentUnit = function (newNumber) {
                this.currentUnitNumber = newNumber;
                this.group = "[EffectRack1_EffectUnit" + newNumber + "]";

                if (allowFocusWhenParametersHidden) {
                    engine.setValue(this.group, "show_focus", 0);
                } else {
                    if (this.showParametersConnection !== undefined) {
                        this.showParametersConnection.disconnect();
                    }
                    delete this.previouslyFocusedEffect;
                }
                engine.setValue(this.group, "controller_input_active", 0);

                if (allowFocusWhenParametersHidden) {
                    engine.setValue(this.group, "show_focus", 1);
                } else {
                    // Connect a callback to show_parameters changing instead of
                    // setting show_focus when effectFocusButton is pressed so
                    // show_focus is always in the correct state, even if the user
                    // presses the skin button for show_parameters.
                    this.showParametersConnection = engine.makeConnection(this.group,
                        "show_parameters",
                        this.onShowParametersChange.bind(this));
                    this.showParametersConnection.trigger();
                }
                engine.setValue(this.group, "controller_input_active", 1);

                // Do not enable soft takeover upon EffectUnit construction
                // so initial values can be loaded from knobs.
                if (this.hasInitialized === true) {
                    for (let n = 1; n <= 3; n++) {
                        const effect = "[EffectRack1_EffectUnit" + this.currentUnitNumber +
                            "_Effect" + n + "]";
                        engine.softTakeover(effect, "meta", true);
                        engine.softTakeover(effect, "parameter1", true);
                        engine.softTakeover(effect, "parameter2", true);
                        engine.softTakeover(effect, "parameter3", true);
                    }
                }

                this.reconnectComponents(function (component) {
                    // update [EffectRack1_EffectUnitX] groups
                    const unitMatch = component.group.match(script.effectUnitRegEx);
                    if (unitMatch !== null) {
                        component.group = eu.group;
                    } else {
                        // update [EffectRack1_EffectUnitX_EffectY] groups
                        const effectMatch = component.group.match(script.individualEffectRegEx);
                        if (effectMatch !== null) {
                            component.group = "[EffectRack1_EffectUnit" +
                                eu.currentUnitNumber +
                                "_Effect" + effectMatch[2] + "]";
                        }
                    }
                });
            };

            /** @this {EffectUnit} */
            this.toggle = function () {
                // cycle through unitNumbers array
                let index = this.unitNumbers.indexOf(this.currentUnitNumber);
                if (index === (this.unitNumbers.length - 1)) {
                    index = 0;
                } else {
                    index += 1;
                }
                this.setCurrentUnit(this.unitNumbers[index]);
            };

            if (unitNumbers !== undefined && Array.isArray(unitNumbers)) {
                this.unitNumbers = unitNumbers;
            } else if (unitNumbers !== undefined && typeof unitNumbers === "number" &&
                Math.floor(unitNumbers) === unitNumbers &&
                isFinite(unitNumbers)) {
                this.unitNumbers = [unitNumbers];
            } else {
                console.warn("ERROR! new EffectUnit() called without specifying any unit numbers!");
                return;
            }

            this.group = "[EffectRack1_EffectUnit" + this.unitNumbers[0] + "]";
            this.setCurrentUnit(this.unitNumbers[0]);

            this.dryWetKnob = new Pot({
                group: this.group,
                unshift() {
                    this.inKey = "mix";
                    // for soft takeover
                    this.disconnect();
                    this.connect();
                },
                shift() {
                    this.inKey = "super1";
                    // for soft takeover
                    this.disconnect();
                    this.connect();
                    // engine.softTakeoverIgnoreNextValue is called
                    // in the knobs' onFocusChange function
                    eu.knobs.forEachComponent(function (knob) {
                        knob.trigger();
                    });
                },
                outConnect: false,
            });

            this.enableOnChannelButtons = new ComponentContainer({
                /** @param {string} channel */
                addButton(channel) {
                    this[channel] = new Button({
                        group: eu.group,
                        key: "group_[" + channel + "]_enable",
                        type: Button.prototype.types.toggle,
                        outConnect: false,
                    });
                }
            });

            class EffectUnitKnob extends Pot {
                /** @type {number | undefined} */
                previousValueReceived = undefined;
                /** @type {number | undefined} */
                valueAtLastEffectSwitch = undefined;
                /** @type {number | undefined} */
                changeThreshold = undefined;

                /** @param {number} number */
                constructor(number) {
                    super();
                    this.number = number;
                }
                group = eu.group;
                number = eu.currentUnitNumber;
                unshift() {
                    /**
                     * @param {number} channel
                     * @param {number} control
                     * @param {number} value
                     * @param {number} _status
                     * @param {string} _group
                     * @this {EffectUnitKnob}
                     */
                    this.input = function (channel, control, value, _status, _group) {
                        if (this.MSB !== undefined) {
                            value = (this.MSB << 7) + value;
                        }
                        this.inSetParameter(this.inValueScale(value));

                        if (this.previousValueReceived === undefined) {
                            const effect = "[EffectRack1_EffectUnit" + eu.currentUnitNumber +
                                "_Effect" + this.number + "]";
                            engine.softTakeover(effect, "meta", true);
                            engine.softTakeover(effect, "parameter1", true);
                            engine.softTakeover(effect, "parameter2", true);
                            engine.softTakeover(effect, "parameter3", true);
                        }
                        this.previousValueReceived = value;
                    };
                }
                shift() {
                    engine.softTakeoverIgnoreNextValue(this.group, this.inKey);
                    this.valueAtLastEffectSwitch = this.previousValueReceived;
                    // Floor the threshold to ensure that every effect can be selected
                    this.changeThreshold = Math.floor(this.max /
                        engine.getValue("[Master]", "num_effectsavailable"));

                    /**
                     * @param {number} channel
                     * @param {number} control
                     * @param {number} value
                     * @param {number} _status
                     * @param {string} _group
                     * @this {EffectUnitKnob}
                     */
                    this.input = function (channel, control, value, _status, _group) {
                        if (this.MSB !== undefined) {
                            value = (this.MSB << 7) + value;
                        }

                        // Prevent attempt to set the effect_selector CO to NaN
                        if (this.valueAtLastEffectSwitch === undefined) {
                            this.valueAtLastEffectSwitch = value;
                            this.previousValueReceived = value;
                            return;
                        }

                        const change = value - this.valueAtLastEffectSwitch;
                        if (Math.abs(change) >= this.changeThreshold
                            // this.valueAtLastEffectSwitch can be undefined if
                            // shift was pressed before the first MIDI value was received.
                            || this.valueAtLastEffectSwitch === undefined) {
                            const effectGroup = "[EffectRack1_EffectUnit" +
                                eu.currentUnitNumber + "_Effect" +
                                this.number + "]";
                            engine.setValue(effectGroup, "effect_selector", change);
                            this.valueAtLastEffectSwitch = value;
                        }

                        this.previousValueReceived = value;
                    };
                }
                outKey = "focused_effect";
                connect() {
                    this.connections[0] = engine.makeConnection(eu.group, "focused_effect",
                        this.onFocusChange.bind(this));
                }
                disconnect() {
                    engine.softTakeoverIgnoreNextValue(this.group, this.inKey);
                    this.connections[0].disconnect();
                }
                trigger() {
                    this.connections[0].trigger();
                }
                onFocusChange(value, _group, _control) {
                    if (value === 0) {
                        this.group = "[EffectRack1_EffectUnit" +
                            eu.currentUnitNumber + "_Effect" +
                            this.number + "]";
                        this.inKey = "meta";
                    } else {
                        this.group = "[EffectRack1_EffectUnit" + eu.currentUnitNumber +
                            "_Effect" + value + "]";
                        this.inKey = "parameter" + this.number;
                    }
                    engine.softTakeoverIgnoreNextValue(this.group, this.inKey);
                }
            }

            class EffectEnableButton extends Button {
                /** @param {number} number */
                constructor(number) {
                    super();
                    this.number = number;
                    this.group = "[EffectRack1_EffectUnit" + eu.currentUnitNumber +
                        "_Effect" + this.number + "]";
                }
                type = Button.prototype.types.powerWindow;
                // NOTE: This function is only connected when not in focus choosing mode.
                /**
                 * @param {string | number} value
                 * @param {string} _group
                 * @param {string} _control
                 */
                onFocusChange(value, _group, _control) {
                    if (value === 0) {
                        if (colors !== undefined) {
                            this.color = colors.unfocused;
                        }
                        this.group = "[EffectRack1_EffectUnit" +
                            eu.currentUnitNumber + "_Effect" +
                            this.number + "]";
                        this.inKey = "enabled";
                        this.outKey = "enabled";
                    } else {
                        if (colors !== undefined) {
                            this.color = colors.focused;
                        }
                        this.group = "[EffectRack1_EffectUnit" + eu.currentUnitNumber +
                            "_Effect" + value + "]";
                        this.inKey = "button_parameter" + this.number;
                        this.outKey = "button_parameter" + this.number;
                    }
                }
                stopEffectFocusChooseMode() {
                    this.type = Button.prototype.types.powerWindow;
                    this.input = Button.prototype.input;
                    this.output = Button.prototype.output;
                    if (colors !== undefined) {
                        this.color = colors.unfocused;
                    }

                    /** @this {EffectEnableButton} */
                    this.connect = function () {
                        this.connections[0] = engine.makeConnection(eu.group, "focused_effect",
                            this.onFocusChange.bind(this));
                        // this.onFocusChange sets this.group and this.outKey, so trigger it
                        // before making the connection for LED output
                        this.connections[0].trigger();
                        this.connections[1] = engine.makeConnection(this.group, this.outKey, this.output.bind(this));
                    };

                    /** @this {EffectEnableButton} */
                    this.unshift = function () {
                        this.disconnect();
                        this.connect();
                        this.trigger();
                    };
                    /** @this {EffectEnableButton} */
                    this.shift = function () {
                        this.group = "[EffectRack1_EffectUnit" +
                            eu.currentUnitNumber + "_Effect" +
                            this.number + "]";
                        this.inKey = "enabled";
                    };
                    if (this.isShifted) {
                        this.shift();
                    }
                }
                startEffectFocusChooseMode() {
                    if (colors !== undefined) {
                        this.color = colors.focusChooseMode;
                    }
                    /**
                     * @param {number} channel
                     * @param {number} control
                     * @param {number} value
                     * @param {number} status
                     * @param {string} _group
                     * @this {EffectEnableButton}
                     */
                    this.input = function (channel, control, value, status, _group) {
                        if (this.isPress(channel, control, value, status)) {
                            if (engine.getValue(eu.group, "focused_effect") === this.number) {
                                // unfocus and make knobs control metaknobs
                                engine.setValue(eu.group, "focused_effect", 0);
                            } else {
                                // focus this effect
                                engine.setValue(eu.group, "focused_effect", this.number);
                            }
                        }
                    };
                    /**
                     * @param {number} value
                     * @param {string} _group
                     * @param {string} _control
                     * @this {EffectEnableButton}
                     */
                    this.output = function (value, _group, _control) {
                        this.send((value === this.number) ? this.on : this.off);
                    };
                    /** @this {EffectEnableButton} */
                    this.connect = function () {
                        // Outside of focus choose mode, the this.connections array
                        // has two members. Connections can be triggered when they
                        // are disconnected, so overwrite the whole array here instead
                        // of assigning to this.connections[0] to avoid
                        // Component.prototype.trigger() triggering the disconnected connection.
                        this.connections = [engine.makeConnection(eu.group,
                            "focused_effect",
                            this.output.bind(this))];
                    };
                }
            }

            this.EffectUnitKnob = EffectUnitKnob;
            this.EffectEnableButton = EffectEnableButton

            this.knobs = new ComponentContainer();
            /** @type {ComponentContainer<EffectEnableButton>} */
            this.enableButtons = new ComponentContainer();
            for (let n = 1; n <= 3; n++) {
                this.knobs[n] = new this.EffectUnitKnob(n);
                this.enableButtons[n] = new this.EffectEnableButton(n);
            }

            /**
             * @typedef {_EffectFocusButton} EffectFocusButton
             */
            class _EffectFocusButton extends Button {
                /** @param {Partial<EffectFocusButton>} options */
                constructor(options) {
                    super(options);
                }
                pressedWhenParametersHidden = false;
                previouslyFocusedEffect = 0;
                startEffectFocusChooseMode() {
                    if (colors !== undefined) {
                        this.color = colors.focusChooseMode;
                    }
                    this.send(this.on);
                    eu.focusChooseModeActive = true;
                    eu.enableButtons.reconnectComponents(function (button) {
                        // @ts-ignore
                        button.startEffectFocusChooseMode();
                    });
                }
                setColor() {
                    if (colors !== undefined) {
                        if (engine.getValue(this.group, "focused_effect") === 0) {
                            this.color = colors.unfocused;
                        } else {
                            this.color = colors.focused;
                        }
                    }
                }
                unshift() {
                    /**
                     * @param {number} channel
                     * @param {number} control
                     * @param {number} value
                     * @param {number} status
                     * @param {string} _group
                     * @this {EffectFocusButton}
                     */
                    this.input = function (channel, control, value, status, _group) {
                        const showParameters = engine.getValue(this.group, "show_parameters");
                        if (this.isPress(channel, control, value, status)) {
                            this.longPressTimer = engine.beginTimer(this.longPressTimeout, () => {
                                this.startEffectFocusChooseMode();
                                this.longPressTimer = NO_TIMER;
                            }, true);
                            if (!showParameters) {
                                if (!allowFocusWhenParametersHidden) {
                                    engine.setValue(this.group, "show_parameters", 1);
                                    // eu.onShowParametersChange will refocus the
                                    // previously focused effect and show focus in skin
                                }
                                this.pressedWhenParametersHidden = true;
                            }
                        } else {
                            if (this.longPressTimer !== NO_TIMER) {
                                engine.stopTimer(this.longPressTimer);
                                this.longPressTimer = NO_TIMER;
                            }

                            if (eu.focusChooseModeActive) {
                                this.setColor();
                                this.trigger();
                                eu.enableButtons.reconnectComponents(function (button) {
                                    button.stopEffectFocusChooseMode();
                                });
                                eu.focusChooseModeActive = false;
                            } else {
                                if (!showParameters && allowFocusWhenParametersHidden) {
                                    engine.setValue(this.group, "show_parameters", 1);
                                } else if (showParameters && !this.pressedWhenParametersHidden) {
                                    engine.setValue(this.group, "show_parameters", 0);
                                    // eu.onShowParametersChange will save the focused effect,
                                    // unfocus, and hide focus buttons in skin
                                }
                            }
                            this.pressedWhenParametersHidden = false;
                        }
                    };
                }
                shift() {
                    /** @this {EffectFocusButton} */
                    this.input = function (channel, control, value, status, _group) {
                        if (this.isPress(channel, control, value, status)) {
                            eu.toggle();
                        }
                    };
                }
                outKey = "focused_effect";
                /**
                 * @param {number} value
                 * @param {string} _group
                 * @param {string} _control
                 * @override
                 */
                output(value, _group, _control) {
                    this.send((value > 0) ? this.on : this.off);
                }
                outConnect = false;
            }
            const EffectFocusButton = /** @type {typeof _EffectFocusButton & (new <T extends Partial<EffectFocusButton> & {[key: string]: any} = any>(options: T & ThisType<T & _EffectFocusButton>) => IfAny<T, _EffectFocusButton, _EffectFocusButton & T>)} */ (_EffectFocusButton);

            this.effectFocusButton = new EffectFocusButton({
                group: this.group,
            });
            this.effectFocusButton.setColor();

            /** @this {EffectUnit} */
            this.init = function () {
                this.knobs.reconnectComponents();
                this.enableButtons.reconnectComponents(function (button) {
                    button.stopEffectFocusChooseMode();
                });
                this.effectFocusButton.connect();
                this.effectFocusButton.trigger();

                this.enableOnChannelButtons.forEachComponent(function (button) {
                    if (button.midi !== undefined) {
                        button.disconnect();
                        button.connect();
                        button.trigger();
                    }
                });

                this.forEachComponent(function (component) {
                    if (component.group === undefined) {
                        component.group = eu.group;
                    }
                });

                /** @type {boolean} */
                this.hasInitialized = true;
            };
        }
    }

    const exports = {
        Component: Component,
        Button: Button,
        PlayButton: PlayButton,
        CueButton: CueButton,
        SyncButton: SyncButton,
        LoopToggleButton: LoopToggleButton,
        HotcueButton: HotcueButton,
        SamplerButton: SamplerButton,
        EffectAssignmentButton: EffectAssignmentButton,
        Pot: Pot,
        Encoder: Encoder,
        ComponentContainer: ComponentContainer,
        _ComponentContainer: _ComponentContainer,
        Deck: Deck,
        JogWheelBasic: JogWheelBasic,
        EffectUnit: EffectUnit,
    };
    return exports;
}());

/**
 * @typedef {InstanceType<typeof components.Component<any>>} components.Component
 * @typedef {InstanceType<typeof components.Button<any>>} components.Button
 * @typedef {InstanceType<typeof components.PlayButton<any>>} components.PlayButton
 * @typedef {InstanceType<typeof components.CueButton<any>>} components.CueButton
 * @typedef {InstanceType<typeof components.SyncButton<any>>} components.SyncButton
 * @typedef {InstanceType<typeof components.LoopToggleButton<any>>} components.LoopToggleButton
 * @typedef {InstanceType<typeof components.HotcueButton<any>>} components.HotcueButton
 * @typedef {InstanceType<typeof components.SamplerButton<any>>} components.SamplerButton
 * @typedef {InstanceType<typeof components.EffectAssignmentButton<any>>} components.EffectAssignmentButton
 * @typedef {InstanceType<typeof components.Pot<any>>} components.Pot
 * @typedef {InstanceType<typeof components.Encoder<any>>} components.Encoder
 * @typedef {InstanceType<typeof components.Deck>} components.Deck
 * @typedef {InstanceType<typeof components.JogWheelBasic<any>>} components.JogWheelBasic
 * @typedef {InstanceType<typeof components.EffectUnit>} components.EffectUnit
 */

/**
 * @template {components.Component | InstanceType<typeof components.ComponentContainer<any>>} [T=components.Component | InstanceType<typeof components.ComponentContainer<any>>]
 * @typedef {InstanceType<typeof components.ComponentContainer<T>>} components.ComponentContainer
 */
