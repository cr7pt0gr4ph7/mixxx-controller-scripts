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
controls.library.search.clear();
controls.library.selection.addToAutoDJQueue.top.now();
controls.library.selection.addToAutoDJQueue.bottom.now();
controls.library.selection.addToAutoDJQueue.replace.now();
controls.library.table.sortDirection.set("ascending");
controls.library.table.sortBy.set("artist");
controls.library.table.toggleSortBy.now("artist");
controls.library.table.toggleSortBy("artist");
controls.library.table.focusedColumn.toggleSortBy()
