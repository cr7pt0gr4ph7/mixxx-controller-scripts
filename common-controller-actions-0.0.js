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

    /**
     * Represents a control that can be manipulated.
     */
    class Control {
        /**
         * Constructs a new reference to the specified control.
         *
         * @param {string} group Group of the control e.g. "[Channel1]"
         * @param {string} name Name of the control e.g. "play_indicator"
         */
        constructor(group, name) {
            this.group = group;
            this.name = name;
        }

        get value() {
            return {
                get: () => {
                    return this.getValue();
                },
                set: (value) =>{
                    this.setValue(value);
                }
            };
        }

        get parameter() {
            return {
                get: () => {
                    return this.getParameter();
                },
                set: (value) =>{
                    this.setParameter(value);
                }
            };
        }

        /**
         * Gets the control's value.
         *
         * @returns Value of the control (within it's range according Mixxx Controls manual page:
         *          https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         */
        getValue() {
            return engine.getValue(this.group, this.name);
        }

        /**
         * Sets the control's value.
         *
         * @param newValue Value to be set (within it's range according Mixxx Controls manual page:
         *                 https://manual.mixxx.org/latest/chapters/appendix/mixxx_controls.html)
         */
        setValue(newValue) {
            engine.setValue(this.group, this.name, newValue);
        }

        /**
         * Gets the control's value normalized to a range of 0..1
         *
         * @returns Value of the control normalized to the range of 0..1
         */
        getParameter() {
            return engine.getParameter(this.group, this.name);
        }

        /**
         * Sets the control's value with a normalized range of 0..1
         *
         * @param newValue Value to be set, normalized to a range of 0..1
         */
        setParameter(newValue) {
            engine.setParameter(this.group, this.name, newValue);
        }
    }

    return {
        Control: Control,
    }
});
