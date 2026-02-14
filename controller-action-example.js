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
controls.deck.get(1).controls.play.now();
controls.deck.get(1).controls.stop.now();

// Eject the track on deck 2
controls.deck.get(2).track.eject.now();

// Enable slip mode on deck 3
controls.deck.get(3).rateControls.slip.set(true);

// Eject track from the sampler slot 1
controls.sampler.get(1).track.eject.now();

controls.deck.get(1).indicators.play.onChange((value) => {
    console.log(`Deck 1 Play Indicator changed: ${value}`);
});

// controls.deck.get(1).indicators.play.connect({ auto: true }, controller.padBank[1 - 1].pads.get(1 - 1));
// controls.deck.get(1).indicators.play.connect()

/////////////////////////////////////////////////////////////////////
// Example Usage of effect parameters
/////////////////////////////////////////////////////////////////////

// Access the quick effect slot 1 on deck 1
const effectSlot1Deck1 = controls.deck.get(1).quickEffect.effects.get(1);

// Access the effect parameter 1 in this effect slot
const effectParam1 = effectSlot1Deck1.parameter.get(1);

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
const buttonParam1 = effectSlot1Deck1.buttonParameter.get(1);

// Toggle the value of button parameter 1
buttonParam1.value.set(!buttonParam1.value.get());

// Log the type of button parameter 1
console.log(`Button Parameter 1 Type: ${buttonParam1.type.get()}`);
