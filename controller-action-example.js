/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/engine-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />
/// <reference path='common-controller-actions-0.0.js' />

/////////////////////////////////////////////////////////////////////
// Example Usage of Common Controller Actions
/////////////////////////////////////////////////////////////////////

// Start & stop playback on deck 1
controls.deck(1).controls.play.now();
controls.deck(1).controls.stop.now();

// Eject the track on deck 2
controls.deck(2).track.eject.now();

// Eject track from the sampler slot 1
controls.sampler(1).track.eject.now();

// Passing a deck object around
/** @param {controls.Deck} deck */
function testDeckActions(deck) {
    // Start & stop playback on deck
    deck.controls.play.now();
    deck.controls.stop.now();

    // Eject track from deck
    deck.track.eject.now();

    // Enable slip mode on deck
    deck.rateControls.slip.set(true);
    deck.rateControls.slip.on();

    // Subscribe to change events
    deck.indicators.play.onChange((value) => {
        console.log(`[Deck ${deck.number}] Play Indicator changed: ${value}`);
    });
}

// Passing a deck object around
/** @param {controls.PreviewDeck} previewDeck */
function testPreviewDeckActions(previewDeck) {
    // Start & stop playback on preview deck
    previewDeck.controls.play.now();
    previewDeck.controls.stop.now();

    // Eject track from preview deck
    previewDeck.track.eject.now();

    // Subscribe to change events
    previewDeck.indicators.play.onChange((value) => {
        console.log(`[Preview Deck] Play Indicator changed: ${value}`);
    });
}

// Passing a sampler object around
/** @param {controls.Sampler} sampler */
function testSamplerActions(sampler) {
    // Eject track from sampler
    sampler.track.eject.now();
}

/////////////////////////////////////////////////////////////////////
// Example Usage of beat sizes
/////////////////////////////////////////////////////////////////////

controls.deck(1).beatjump.fixed("1/32").forward();

/////////////////////////////////////////////////////////////////////
// Example Usage of effect parameters
/////////////////////////////////////////////////////////////////////

// Access the quick effect slot 1 on deck 1
const effectSlot1Deck1 = controls.deck(1).quickEffect.effect(1);

// Access the effect parameter 1 in this effect slot
const effectParam1 = effectSlot1Deck1.parameter(1);

// Check if effect parameter 1 is loaded
if (effectParam1.loaded.get()) {
    console.log('Effect Parameter 1 is loaded.');
} else {
    console.log('Effect Parameter 1 is not loaded.');
}

// Log the current value of effect parameter 1
console.log(`Effect Parameter 1 Value: ${effectParam1.value.get()}`);

// Set the value of effect parameter 1 to 75%
effectParam1.value.set(0.75);

// Access button parameter 1 in the same effect slot
const buttonParam1 = effectSlot1Deck1.buttonParameter(1);

// Toggle the value of button parameter 1
buttonParam1.value.set(!buttonParam1.value.get());

// Log the type of button parameter 1
console.log(`Button Parameter 1 Type: ${buttonParam1.type.get()}`);

/////////////////////////////////////////////////////////////////////
// Example control tree traversal
/////////////////////////////////////////////////////////////////////

function visit(target) {
    if (target instanceof controls.Control) {
        return { $type: target.constructor.name, group: target.group, name: target.name };
    } else if (target instanceof controls.ControlGroup) {
        const result = {};
        for (let key in target) {
            let child = visit(target[key]);
            if (child !== undefined) {
                result[key] = child;
            }
        }
        return result;
    } else if (target instanceof controls.Template) {
        return { $type: "Template", $template: visit(target) };
    } else {
        return undefined;
    }
}

const structure = visit(controls.all);
