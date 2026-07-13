/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path="lib/console-api.d.ts" />
/// <reference path="lib/engine-api.d.ts" />
/// <reference path="lib/midi-controller-api.d.ts" />

var controls = (function () {
    /////////////////////////////////////////////////////////////////
    // Base Control Classes
    /////////////////////////////////////////////////////////////////

    class ControlRef {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            this.group = group;
            this.name = name;
        }
    }

    /**
     * @template T
     */
    class Control {
        /**
         * @param {string} group
         * @param {string} name
         * @param {ControlGroup} [parent=undefined]
         */
        constructor(group, name, parent) {
            this.group = group;
            this.name = name;
        }

        value() {
            return {
                get() {
                    return engine.getValue(this.group, this.name);
                },
                set(value) {
                    engine.setValue(this.group, this.name, value);
                }
            };
        }

        parameter() {
            return {
                get() {
                    return engine.getValue(this.group, this.name);
                },
                set(value) {
                    engine.setValue(this.group, this.name, value);
                }
            };
        }

        getValue() {
            return engine.getValue(this.group, this.name);
        }

        setValue(value) {
            engine.setValue(this.group, this.name, value);
        }

        getParameter() {
            return engine.getParameter(this.group, this.name);
        }

        setParameter(value) {
            engine.setParameter(this.group, this.name, value);
        }
    }

    /////////////////////////////////////////////////////////////////
    // Indicators
    /////////////////////////////////////////////////////////////////

    /**
     * Indicators are read-only controls that provide status information.
     */
    class Indicator extends Control {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            super(group, name);
        }
    }

    const ToggleIndicator = Indicator;
    const IntegerIndicator = Indicator;
    const PositiveIntegerIndicator = Indicator;

    /**
     * Actions are controls that can be manipulated.
     */
    class Action extends Control {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            super(group, name);
        }
    }

    class ToggleAction extends Action {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            super(group, name);
        }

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
            console.log(`Action executed: ${this.group} -> ${this.name}`);
        }
    }

    class ToggleControl extends ToggleAction {
        /**
         * @param {string} group
         * @param {string} name
         */
        constructor(group, name) {
            super(group, name);
        }
    }

    /////////////////////////////////////////////////////////////////
    // Base Entity Classes
    /////////////////////////////////////////////////////////////////

    /**
     * @template {Record<string, Control | ControlGroup>} T
     */
    class ControlGroup {
        /**
         * @param {string} name
         * @param {ControlGroup} [parent=undefined]
         * @param {((parent: ControlGroup) => T) | T | undefined} [controls=undefined]
         */
        constructor(name, parent, controls) {
            this.name = name;
            this.parent = parent;
            this.controls = controls instanceof Function ? controls(this) : controls;
        }
    }

    /**
     * @template {Record<string, Control | ControlGroup>} T
     * @param {((parent: ControlGroup) => T) | T} controls
     * @returns {ControlGroup & T}
    */
    function Group(controls) {
        return new ControlGroup('', parent, controls);
    }

    class EntityClass {
        /**
         * @param {string} name
         * @param {EntityClass} [parent=undefined]
         * @param {boolean} [multiple=false]
         */
        constructor(name, parent = undefined, multiple = false) {
            this.name = name;
            this.parent = parent;
            this.multiple = !!multiple;
        }
    }

    const root = Group({
        app: Group({
            indicators: Group({
                /** Readonly. Toggles between 0 and 1 every 250 milliseconds. */
                "250ms": new ToggleIndicator('[App]', 'indicator_250ms'),

                /** Readonly. Toggles between 0 and 1 every 500 milliseconds. */
                "500ms": new ToggleIndicator('[App]', 'indicator_500ms'),
            })
        }),

        autoDJ: Group({
            /** Read/Write. Indicates whether Auto DJ is active (1) or inactive (0). */
            active: new ToggleControl('[AutoDJ]', 'enabled'),

            get enable() { return this.active.actionOn(); },
            get disable() { return this.active.actionOff(); },
            get toggle() { return this.active.actionToggle(); },

            /** Action. Shuffle the content of the Auto DJ queue. */
            shuffle: new ToggleAction('[AutoDJ]', 'shuffle_playlist'),

            /** Action. Immediate trigger  */
        }),
    });

    root.autoDJ.enable.now();
    root.autoDJ.disable.now();
    root.autoDJ.toggle.now();

    root.autoDJ.shuffle.now();

});
