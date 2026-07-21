/////////////////////////////////////////////////////////////////////
// Type Hints
/////////////////////////////////////////////////////////////////////
/// <reference path='lib/console-api.d.ts' />
/// <reference path='lib/engine-api.d.ts' />
/// <reference path='lib/midi-controller-api.d.ts' />
/// <reference path='common-controller-actions-0.0.js' />

/////////////////////////////////////////////////////////////////////
// All controls ever
/////////////////////////////////////////////////////////////////////

controls.app.appearance.durationDisplayMode.dump();
controls.app.appearance.keyNotation.dump();
controls.app.appearance.timeFormat.dump();
controls.app.guiTick["50ms"].dump();
controls.app.guiTick.full.dump();
controls.app.indicators["250ms"].dump();
controls.app.indicators["500ms"].dump();
controls.app.num.numDecks.dump();
controls.app.num.numSamplers.dump();
controls.app.num.numPreviewDecks.dump();
controls.app.num.numAuxiliaries.dump();
controls.app.num.numMicrophones.dump();
controls.app.num.numEffectRacks.dump();
controls.app.num.numEffectTypes.dump();
controls.app.num.numEffectUnitsPerRack.dump();
controls.app.num.numMaxHotcues.dump();
controls.app.playback.audioLatency.dump();
controls.app.playback.audioStatus.dump();
controls.app.playback.keylockEngine.dump();
controls.app.playback.microphoneLatencyCompensation.dump();
controls.app.playback.outputLatency.dump();
controls.app.playback.sampleRate.dump();
controls.library.focus.focusedWidget.dump();
controls.library.focus.move.backward();
controls.library.focus.move.forward();
controls.library.focus.move.by(+1);
controls.library.scroll.down();
controls.library.scroll.up();
controls.library.scroll.now(+1);
controls.library.scroll.vertical.inverted().now(+1);
controls.library.move.left.now();
controls.library.move.right.now();
controls.library.move.up();
controls.library.move.down();
controls.library.move.left();
controls.library.move.right();
controls.library.move.vertical(+2);
controls.library.move.vertical.now(-1);
controls.library.move.horizontal(+5);
controls.library.move.horizontal.now(-3);
controls.library.search.clear();
controls.library.selection.addToAutoDJQueue.top.now();
controls.library.selection.addToAutoDJQueue.bottom.now();
controls.library.selection.addToAutoDJQueue.replace.now();
controls.library.table.sortDirection.set("ascending");
controls.library.table.sortBy.set("artist");
controls.library.table.toggleSortBy.now("artist");
controls.library.table.toggleSortBy("artist");
controls.library.table.focusedColumn.toggleSortBy()

controls.deck(1).beat.active.dump();
controls.deck(1).beat.beatSync.tempo();
controls.deck(1).beat.beatSync.tempo.now();
controls.deck(1).beat.beatSync.phase();
controls.deck(1).beat.beatSync.phase.phase();
controls.deck(1).beat.beatSync.tempoAndMaybePhase();
controls.deck(1).beat.beatSync.tempoAndMaybePhase.now();
controls.deck(1).beat.relativeDistance.dump();
controls.deck(1).beat.closestBeat.dump();
controls.deck(1).beat.nextBeat.dump();
controls.deck(1).beat.prevBeat.dump();

controls.deck(1).beatGrid;
controls.deck(1).beatjump;
controls.deck(1).beatloop;
controls.deck(1).beatlooproll("1").reverse.activate();
controls.deck(1).loop.activate();
controls.deck(1).loop.exit();
controls.deck(1).loop.clear();
controls.deck(1).loop.active.dump();
controls.deck(1).loop.anchor.dump();
controls.deck(1).loop.anchor.set("start");
controls.deck(1).loop.anchor.set("end");
controls.deck(1).loop.start.position.dump();
controls.deck(1).loop.start.set();
controls.deck(1).loop.start.clear();
controls.deck(1).loop.start.goto();
controls.deck(1).loop.end.position.dump();
controls.deck(1).loop.end.set();
controls.deck(1).loop.end.clear();
controls.deck(1).loop.end.goto();
controls.deck(1).loop.move.fixed("1/16").forward();
controls.deck(1).loop.move.by(1/16);
controls.deck(1).loop.move.by.defer(1/16).now();
controls.deck(1).loop.reloop();
controls.deck(1).loop.reloopAndStop();
controls.deck(1).loop.size.dump();
controls.deck(1).loop.size.double();
controls.deck(1).loop.size.double.now();
controls.deck(1).loop.size.halve();
controls.deck(1).loop.size.halve.now();
