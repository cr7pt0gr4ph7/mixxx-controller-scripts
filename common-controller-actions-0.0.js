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
    }

    return {
        Control: Control,
    }
});
