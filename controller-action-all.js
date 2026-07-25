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

//////////////////
// App Controls //
//////////////////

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
controls.app.playback.audioStatus.dump();
controls.app.playback.audioLatency.overload.dump();
controls.app.playback.audioLatency.overloadCount.dump();
controls.app.playback.audioLatency.usage.dump();
controls.app.playback.keylockEngine.dump();
controls.app.playback.microphones.latencyCompensation.dump();
controls.app.playback.bufferSizeMs.dump();
controls.app.playback.sampleRate.dump();
controls.mixer.main.gain

///////////////////////////////////////
// Recording & Broadcasting Controls //
///////////////////////////////////////

controls.recording.status.dump();
controls.recording.toggle.now();

controls.liveStreaming.enabled.on();
controls.liveStreaming.enabled.off();
controls.liveStreaming.status.dump();

//////////////////////
// Library Controls //
//////////////////////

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
controls.library.search.history.move(+1);
controls.library.search.history.move(-3);
controls.library.search.history.prev();
controls.library.search.history.next();

controls.library.selection.goToSelectedItem();
controls.library.selection.addToAutoDJQueue.top.now();
controls.library.selection.addToAutoDJQueue.bottom.now();
controls.library.selection.addToAutoDJQueue.replace.now();

controls.library.table.sortDirection.set("ascending");
controls.library.table.sortBy.set("artist");
controls.library.table.toggleSortBy.now("artist");
controls.library.table.toggleSortBy("artist");
controls.library.table.focusedColumn.toggleSortBy()

//////////////////////
// Auto DJ Controls //
//////////////////////

controls.autoDJ.enable();
controls.autoDJ.disable();
controls.autoDJ.toggle();
controls.autoDJ.active.dump();
controls.autoDJ.active.on();

controls.autoDJ.fade.now();
controls.autoDJ.fadeTime.dump();

controls.autoDJ.queue.duration.dump();
controls.autoDJ.queue.length.dump();
controls.autoDJ.queue.shuffle();
controls.autoDJ.queue.skipNext();

/////////////////////
// External Inputs //
/////////////////////

controls.auxiliary(1).configured.dump();
controls.auxiliary(1).crossfaderOrientation.setToLeft();
controls.auxiliary(1).pregain.dump();
controls.auxiliary(1).volume.dump();
controls.auxiliary(1).pfl.on();
controls.auxiliary(1).pfl.off();
controls.auxiliary(1).mute.on();
controls.auxiliary(1).mute.off();
controls.auxiliary(1).enabled.on();
controls.auxiliary(1).enabled.off();
controls.auxiliary(1).peakIndicator.both.dump();
controls.auxiliary(1).peakIndicator.left.dump();
controls.auxiliary(1).peakIndicator.right.dump();
controls.auxiliary(1).vuMeter.both.dump();
controls.auxiliary(1).vuMeter.left.dump();
controls.auxiliary(1).vuMeter.right.dump();

controls.microphone(1).configured.dump();
controls.microphone(1).crossfaderOrientation.setToLeft();
controls.microphone(1).pregain.dump();
controls.microphone(1).volume.dump();
controls.microphone(1).pfl.on();
controls.microphone(1).pfl.off();
controls.microphone(1).mute.on();
controls.microphone(1).mute.off();
controls.microphone(1).enabled.on();
controls.microphone(1).enabled.off();
controls.microphone(1).peakIndicator.both.dump();
controls.microphone(1).peakIndicator.left.dump();
controls.microphone(1).peakIndicator.right.dump();
controls.microphone(1).vuMeter.both.dump();
controls.microphone(1).vuMeter.left.dump();
controls.microphone(1).vuMeter.right.dump();

///////////////////
// Preview Decks //
///////////////////

controls.previewDeck.track.loadFrom.library();
controls.previewDeck.controls.stop();

controls.previewDeck(2).track.loadFrom.library();
controls.previewDeck(2).controls.stop();

///////////////////
// Stem Controls //
///////////////////

controls.deck(1).stemCount.dump();
controls.deck(1).stem(1).color.dump();
controls.deck(1).stem(1).mute.on();
controls.deck(1).stem(1).mute.off();
controls.deck(1).stem(1).volume.setToDefault();
controls.deck(1).stem(1).volume.dump();
controls.deck(1).stem(1).vuMeter.both.dump();
controls.deck(1).stem(1).vuMeter.left.dump();
controls.deck(1).stem(1).vuMeter.right.dump();
controls.deck(1).stem(1).quickEffect.effect(1).effect.current.dump();

////////////////////
// Vinyl Controls //
////////////////////

controls.vinylControl.gainBoost.set("off");
controls.vinylControl.toggle.now();

controls.deck(1).vinylControl.enable();
controls.deck(1).vinylControl.disable();
controls.deck(1).vinylControl.toggle();
controls.deck(1).vinylControl.enabled.off();
controls.deck(1).vinylControl.status.dump();
controls.deck(1).vinylControl.mode.dump();
controls.deck(1).vinylControl.cueMode.dump();
controls.deck(1).vinylControl.passThrough.on();
controls.deck(1).vinylControl.passThrough.off();

///////////////////
// Beat Controls //
///////////////////

controls.deck(1).beat.active.dump();
controls.deck(1).beat.beatSync.phase.phase();
controls.deck(1).beat.beatSync.phase();
controls.deck(1).beat.beatSync.tempo.now();
controls.deck(1).beat.beatSync.tempo();
controls.deck(1).beat.beatSync.tempoAndMaybePhase.now();
controls.deck(1).beat.beatSync.tempoAndMaybePhase();
controls.deck(1).beat.closestBeat.dump();
controls.deck(1).beat.nextBeat.dump();
controls.deck(1).beat.prevBeat.dump();
controls.deck(1).beat.relativeDistance.dump();
controls.deck(1).beatGrid;
controls.deck(1).beatjump;
controls.deck(1).beatloop;
controls.deck(1).beatlooproll("1").reverse.activate();

///////////////////////
// Playback Controls //
///////////////////////

controls.deck(1).controls.eject();
controls.deck(1).controls.fastForward();
controls.deck(1).controls.fastRewind();
controls.deck(1).controls.gotoStart();
controls.deck(1).controls.gotoStartAndPlay();
controls.deck(1).controls.gotoStartAndStop();
controls.deck(1).controls.play();
controls.deck(1).controls.playStutter();
controls.deck(1).controls.repeat.on();;
controls.deck(1).controls.repeat.set(true);
controls.deck(1).controls.reverse();
controls.deck(1).controls.reverseRoll();
controls.deck(1).controls.stop();

//////////////////
// Cue Controls //
//////////////////

controls.deck(1).cues.mainCue.cdj();
controls.deck(1).cues.mainCue.clear();
controls.deck(1).cues.mainCue.default();
controls.deck(1).cues.mainCue.goto();
controls.deck(1).cues.mainCue.gotoAndPlay();
controls.deck(1).cues.mainCue.gotoAndStop();
controls.deck(1).cues.mainCue.indicator.dump();
controls.deck(1).cues.mainCue.mode.set("mixxx");
controls.deck(1).cues.mainCue.play.set(1);
controls.deck(1).cues.mainCue.play.set(0);
controls.deck(1).cues.mainCue.point.dump();
controls.deck(1).cues.mainCue.preview.set(1);
controls.deck(1).cues.mainCue.preview.set(0);
controls.deck(1).cues.mainCue.set();
controls.deck(1).cues.shift.earlier();
controls.deck(1).cues.shift.earlierSmall();
controls.deck(1).cues.shift.later();
controls.deck(1).cues.shift.laterSmall();
controls.deck(1).cues.sort.hotcues.keepEmpty.now();
controls.deck(1).cues.sort.hotcues.removeEmpty.now();
// controls.deck(1).cues.focusedHotcue.color();
controls.deck(1).cues.hotcue(1).activate();
controls.deck(1).cues.hotcue(1).activateCue();
controls.deck(1).cues.hotcue(1).activateLoop();
controls.deck(1).cues.hotcue(1).activatePreview();
controls.deck(1).cues.hotcue(1).clear();
controls.deck(1).cues.hotcue(1).color.dump();
controls.deck(1).cues.hotcue(1).cueLoop();

////////////////
// Indicators //
////////////////

controls.deck(1).indicators.cue.dump();
controls.deck(1).indicators.endOfTrack.dump();
controls.deck(1).indicators.play.dump();
controls.deck(1).indicators.playLatched.dump();

///////////////////
// Loop Controls //
///////////////////

controls.deck(1).loop.anchor.dump();
controls.deck(1).loop.anchor.set("end");
controls.deck(1).loop.anchor.set("start");

controls.deck(1).loop.start.set();
controls.deck(1).loop.start.goto();
controls.deck(1).loop.start.position.dump();
controls.deck(1).loop.start.clear();

controls.deck(1).loop.end.set();
controls.deck(1).loop.end.goto();
controls.deck(1).loop.end.position.dump();
controls.deck(1).loop.end.clear();

controls.deck(1).loop.move.by.defer(1 / 16).now();
controls.deck(1).loop.move.by(1 / 16);
controls.deck(1).loop.move.fixed("1/16").forward();

controls.deck(1).loop.size.double.now();
controls.deck(1).loop.size.double();
controls.deck(1).loop.size.dump();
controls.deck(1).loop.size.halve.now();
controls.deck(1).loop.size.halve();

controls.deck(1).loop.active.dump();
controls.deck(1).loop.activate();
controls.deck(1).loop.clear();
controls.deck(1).loop.exit();
controls.deck(1).loop.reloop();
controls.deck(1).loop.reloopAndStop();

////////////////////
// Track Controls //
////////////////////

controls.deck(1).track.loaded.dump();
controls.deck(1).track.duration.dump();
controls.deck(1).track.samples.dump();
controls.deck(1).track.sampleRate.dump();
controls.deck(1).track.key.dump();
controls.deck(1).track.bpm.dump();
controls.deck(1).track.bpmTap.now();
controls.deck(1).track.color.dump();
// controls.deck(1).track.stars.dump();
controls.deck(1).track.stars.up();
controls.deck(1).track.stars.down();

controls.deck(1).track.eject();
controls.deck(1).track.cloneFrom.deck(1);
controls.deck(1).track.cloneFrom.sampler(2);
controls.deck(1).track.loadFrom.library();
controls.deck(1).track.loadFrom.deck(2);
controls.deck(1).track.loadFrom.sampler(3);
controls.deck(1).track.loadAndPlayFrom.library();

///////////////////
// Rate Controls //
///////////////////

controls.deck(1).playback.slipMode.on();
controls.deck(1).playback.quantize.dump();
controls.deck(1).playback.syncMode.set("leader");
controls.deck(1).playback.syncEnabled.on();
controls.deck(1).playback.syncLeader.on();
controls.deck(1).playback.syncNow.tempoAndMaybePhase();
controls.deck(1).playback.syncNow.tempo();
controls.deck(1).playback.syncNow.phase();

controls.deck(1).playback.key.lock.on();
controls.deck(1).playback.key.lock.off();
controls.deck(1).playback.key.lock.dump();
controls.deck(1).playback.key.resetToOriginal();
controls.deck(1).playback.key.syncToOtherDeck();
controls.deck(1).playback.key.adjusted.dump();
controls.deck(1).playback.key.original.dump();
controls.deck(1).playback.key.visual.dump();
controls.deck(1).playback.key.distanceToNearestKey.dump();

controls.deck(1).playback.pitch.dump();
controls.deck(1).playback.pitch.upSmall();
controls.deck(1).playback.pitchAdjust.dump();

controls.deck(1).playback.bpm.bpmTap();
controls.deck(1).playback.bpm.tempoTap();
controls.deck(1).playback.bpm.resetToOriginal();
// controls.deck(1).playback.bpm.syncToOtherDeck();
controls.deck(1).playback.bpm.adjusted.dump();
controls.deck(1).playback.bpm.original.dump();
controls.deck(1).playback.bpm.local.dump();
controls.deck(1).playback.bpm.visual.dump();

controls.deck(1).playback.rate.up();
controls.deck(1).playback.rate.down();
controls.deck(1).playback.rate.downSmall();
controls.deck(1).playback.rate.dump();
controls.deck(1).playback.rateDir.dump();
controls.deck(1).playback.rateRange.dump();
controls.deck(1).playback.rateEngine.dump();
controls.deck(1).playback.rateSearch.set(-1);
controls.deck(1).playback.rateSearch.set(1);
controls.deck(1).playback.rateChange.temporary.up.on();
controls.deck(1).playback.rateChange.temporary.up.off();
controls.deck(1).playback.rateChange.temporary.upSmall.on();
controls.deck(1).playback.rateChange.temporary.upSmall.off();
controls.deck(1).playback.rateChange.temporary.down.on();
controls.deck(1).playback.rateChange.temporary.down.off();
controls.deck(1).playback.rateChange.temporary.downSmall.on();
controls.deck(1).playback.rateChange.temporary.downSmall.off();

controls.deck(1).playback.searchRate.set(0);
controls.deck(1).playback.jog.set(0);
controls.deck(1).playback.wheel.set(0);
controls.deck(1).playback.scratch2.dump();
controls.deck(1).playback.scratchPosition.dump();

///////////////////////
// Waveform Controls //
///////////////////////

controls.deck(1).waveform.zoom.dump();
controls.deck(1).waveform.zoom.in();
controls.deck(1).waveform.zoom.out();
// controls.deck(1).waveform.zoom.change(2);
// controls.deck(1).waveform.zoom.change(-3);
