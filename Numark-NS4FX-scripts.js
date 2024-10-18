var NumarkNS4FX = {};

NumarkNS4FX.init = function () {
    NumarkNS4FX.Decks = [];
    for (var i = 1; i <= 4; i++) {
        // Array indexing is based on 1 because it makes more sense in the XML
        NumarkNS4FX.Decks[i] = new NumarkNS4FX.Deck(i);
    }
};

NumarkNS4FX.Deck = function (number) {
    // Number is the deck number as a 1-based index
    // Channel is the deck number as a 0-based index
    var channel = number - 1;
    components.Deck.call(this, number);
    this.group = "[Channel" + number + "]";
    this.playButton = new components.PlayButton({
        midi: [0x90 + channel, 0x11, 0xB0 + channel, 0x09],
    });
};
