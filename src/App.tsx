import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Circle,
  ListMusic,
  Music,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  Timer,
  Play,
} from 'lucide-react';
import { audioEngine } from './lib/audioEngine';
import {
  BASS_PATTERNS,
  buildChordMidis,
  getBassTuning,
  getGuitarTuning,
  GUITAR_CHORDS,
  midiToNoteName,
} from './lib/music';
import {
  createEmptyDrumPattern,
  getPresetDrumPattern,
  loadDrumPattern,
  loadProgressions,
  loadSettings,
  loadTakes,
  makeProgId,
  makeTakeId,
  saveDrumPattern,
  saveProgressions,
  saveSettings,
  saveTakes,
  validateTakesArray,
} from './lib/storage';
import {
  AppSettings,
  BassTone,
  ChordProgression,
  DEFAULT_SETTINGS,
  DrumKit,
  DrumPadId,
  DrumPattern,
  GuitarTone,
  InstrumentId,
  PianoTone,
  RecordedEvent,
  SavedTake,
} from './types';
import { WaveformDisplay } from './components/WaveformDisplay';
import { PianoKeyboard } from './components/PianoKeyboard';
import { Fretboard } from './components/Fretboard';
import { DrumKitView } from './components/DrumKitView';
import { TakesDrawer } from './components/TakesDrawer';
import { SoundSheet } from './components/SoundSheet';
import { TunerAndChordsSheet } from './components/TunerAndChordsSheet';
import { PWAInstallButton } from './components/PWAInstallButton';

export default function App() {
  var _settings = useState<AppSettings>(function () {
    return loadSettings();
  });
  var settings = _settings[0];
  var setSettings = _settings[1];

  var _takes = useState<SavedTake[]>(function () {
    return loadTakes();
  });
  var takes = _takes[0];
  var setTakes = _takes[1];

  var _drumPattern = useState<DrumPattern>(function () {
    return loadDrumPattern();
  });
  var drumPattern = _drumPattern[0];
  var setDrumPattern = _drumPattern[1];

  var _progressions = useState<ChordProgression[]>(function () {
    return loadProgressions();
  });
  var progressions = _progressions[0];
  var setProgressions = _progressions[1];

  var _activeMidis = useState<number[]>([]);
  var activeMidis = _activeMidis[0];
  var setActiveMidis = _activeMidis[1];

  var _lastMidi = useState<number | null>(null);
  var lastMidi = _lastMidi[0];
  var setLastMidi = _lastMidi[1];

  var _showTakes = useState(false);
  var showTakes = _showTakes[0];
  var setShowTakes = _showTakes[1];

  var _showSound = useState(false);
  var showSound = _showSound[0];
  var setShowSound = _showSound[1];

  var _showTools = useState(false);
  var showTools = _showTools[0];
  var setShowTools = _showTools[1];

  var _toolsTab = useState<'chords' | 'tuner'>('chords');
  var toolsTab = _toolsTab[0];
  var setToolsTab = _toolsTab[1];

  var _activeTunerMidi = useState<number | null>(null);
  var activeTunerMidi = _activeTunerMidi[0];
  var setActiveTunerMidi = _activeTunerMidi[1];

  var _isDrumLoopPlaying = useState(false);
  var isDrumLoopPlaying = _isDrumLoopPlaying[0];
  var setIsDrumLoopPlaying = _isDrumLoopPlaying[1];

  var _drumStep = useState(0);
  var drumStep = _drumStep[0];
  var setDrumStep = _drumStep[1];

  var _playingProgId = useState<string | null>(null);
  var playingProgId = _playingProgId[0];
  var setPlayingProgId = _playingProgId[1];

  var _playingProgStep = useState(0);
  var playingProgStep = _playingProgStep[0];
  var setPlayingProgStep = _playingProgStep[1];

  var _isRecording = useState(false);
  var isRecording = _isRecording[0];
  var setIsRecording = _isRecording[1];

  var _recElapsedSec = useState(0);
  var recElapsedSec = _recElapsedSec[0];
  var setRecElapsedSec = _recElapsedSec[1];

  var _playingTakeId = useState<string | null>(null);
  var playingTakeId = _playingTakeId[0];
  var setPlayingTakeId = _playingTakeId[1];

  var _loopEnabled = useState(false);
  var loopEnabled = _loopEnabled[0];
  var setLoopEnabled = _loopEnabled[1];

  var _metronomeOn = useState(false);
  var metronomeOn = _metronomeOn[0];
  var setMetronomeOn = _metronomeOn[1];

  var _metroBeat = useState(0);
  var metroBeat = _metroBeat[0];
  var setMetroBeat = _metroBeat[1];

  var _isOnline = useState(function () {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });
  var isOnline = _isOnline[0];
  var setIsOnline = _isOnline[1];

  var _swReady = useState(false);
  var swReady = _swReady[0];
  var setSwReady = _swReady[1];

  var _notice = useState<string | null>(null);
  var notice = _notice[0];
  var setNotice = _notice[1];

  var _externalMidis = useState<number[]>([]);
  var externalMidis = _externalMidis[0];
  var setExternalMidis = _externalMidis[1];

  var settingsRef = useRef(settings);
  settingsRef.current = settings;

  var drumPatternRef = useRef(drumPattern);
  drumPatternRef.current = drumPattern;

  var isRecordingRef = useRef(isRecording);
  isRecordingRef.current = isRecording;

  var loopEnabledRef = useRef(loopEnabled);
  loopEnabledRef.current = loopEnabled;

  var recStartTimeRef = useRef(0);
  var recEventsRef = useRef<RecordedEvent[]>([]);
  var recOpenNotesRef = useRef<{ [midi: number]: number }>({});
  var playbackTimersRef = useRef<number[]>([]);
  var progTimerRef = useRef<number | null>(null);
  var progStepRef = useRef(0);
  var drumStepRef = useRef(0);
  var noteOffVisualTimersRef = useRef<{ [midi: number]: number }>({});
  var noticeTimerRef = useRef<number | null>(null);
  var metroBeatRef = useRef(0);

  var showNotice = function (msg: string) {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setNotice(msg);
    noticeTimerRef.current = window.setTimeout(function () {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 2600);
  };

  var settingsSaveTimerRef = useRef<number | null>(null);

  // Persist settings (debounced so slider drags don't block iOS flash storage)
  useEffect(
    function () {
      audioEngine.setVolume(settings.volume, settings.muted);
      audioEngine.setReverb(settings.reverb);
      audioEngine.setSustain(settings.sustain);
      if (settingsSaveTimerRef.current !== null) {
        window.clearTimeout(settingsSaveTimerRef.current);
      }
      settingsSaveTimerRef.current = window.setTimeout(function () {
        settingsSaveTimerRef.current = null;
        saveSettings(settingsRef.current);
      }, 250);
    },
    [settings]
  );

  useEffect(function () {
    return function () {
      if (settingsSaveTimerRef.current !== null) {
        window.clearTimeout(settingsSaveTimerRef.current);
        saveSettings(settingsRef.current);
      }
    };
  }, []);

  useEffect(
    function () {
      saveTakes(takes);
    },
    [takes]
  );

  useEffect(
    function () {
      saveDrumPattern(drumPattern);
    },
    [drumPattern]
  );

  useEffect(
    function () {
      saveProgressions(progressions);
    },
    [progressions]
  );

  // Track online/offline state and service worker readiness
  useEffect(function () {
    var onOnline = function () {
      setIsOnline(true);
    };
    var onOffline = function () {
      setIsOnline(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    try {
      if ('serviceWorker' in navigator && navigator.serviceWorker.ready) {
        navigator.serviceWorker.ready.then(function () {
          setSwReady(true);
        });
      }
    } catch (err) {
      // Ignore
    }

    return function () {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Unlock iOS Web Audio on first user interaction
  useEffect(function () {
    var unlockOnce = function () {
      audioEngine.unlock();
    };
    window.addEventListener('touchstart', unlockOnce, { passive: true, once: true });
    window.addEventListener('mousedown', unlockOnce, { once: true });
    return function () {
      window.removeEventListener('touchstart', unlockOnce);
      window.removeEventListener('mousedown', unlockOnce);
    };
  }, []);

  // Recording elapsed timer
  useEffect(
    function () {
      if (!isRecording) {
        setRecElapsedSec(0);
        return;
      }
      var id = window.setInterval(function () {
        setRecElapsedSec(Math.floor((Date.now() - recStartTimeRef.current) / 1000));
      }, 250);
      return function () {
        window.clearInterval(id);
      };
    },
    [isRecording]
  );

  // Synthesized metronome clock
  useEffect(
    function () {
      if (!metronomeOn) {
        metroBeatRef.current = 0;
        setMetroBeat(0);
        return;
      }
      audioEngine.unlock();
      var intervalMs = Math.round(60000 / Math.max(40, Math.min(200, settings.metronomeBpm)));
      var tick = function () {
        var b = metroBeatRef.current % 4;
        audioEngine.playMetronomeClick(b === 0);
        setMetroBeat(b + 1);
        metroBeatRef.current = b + 1;
      };
      tick();
      var id = window.setInterval(tick, intervalMs);
      return function () {
        window.clearInterval(id);
      };
    },
    [metronomeOn, settings.metronomeBpm]
  );

  // 16-Step Drum Sequencer Clock (keeps playing while you jam on Piano, Guitar, or Bass!)
  useEffect(
    function () {
      if (!isDrumLoopPlaying) {
        drumStepRef.current = 0;
        setDrumStep(0);
        return;
      }
      audioEngine.unlock();
      var stepMs = Math.round((60000 / Math.max(40, Math.min(200, settings.metronomeBpm))) / 4);
      var tracks: DrumPadId[] = ['kick', 'snare', 'hihat', 'openhat'];

      var playCurrentStep = function () {
        var step = drumStepRef.current % 16;
        var pat = drumPatternRef.current;
        var kit = settingsRef.current.drumKit;
        for (var i = 0; i < tracks.length; i++) {
          var tr = tracks[i];
          if (pat.steps[tr] && pat.steps[tr][step]) {
            audioEngine.playDrum(tr, kit, tr === 'hihat' ? 0.72 : 0.9);
          }
        }
        // Only trigger React re-render when the drum sequencer grid is actually visible
        if (settingsRef.current.instrument === 'drums') {
          setDrumStep(step);
        }
        drumStepRef.current = (step + 1) % 16;
      };

      playCurrentStep();
      var id = window.setInterval(playCurrentStep, stepMs);
      return function () {
        window.clearInterval(id);
      };
    },
    [isDrumLoopPlaying, settings.metronomeBpm]
  );

  var updateSettings = function (patch: Partial<AppSettings>) {
    setSettings(function (prev) {
      var next: AppSettings = {
        instrument: patch.instrument !== undefined ? patch.instrument : prev.instrument,
        volume: patch.volume !== undefined ? patch.volume : prev.volume,
        muted: patch.muted !== undefined ? patch.muted : prev.muted,
        reverb: patch.reverb !== undefined ? patch.reverb : prev.reverb,
        sustain: patch.sustain !== undefined ? patch.sustain : prev.sustain,
        pianoTone: patch.pianoTone !== undefined ? patch.pianoTone : prev.pianoTone,
        pianoOctave: patch.pianoOctave !== undefined ? patch.pianoOctave : prev.pianoOctave,
        pianoKeyCount: patch.pianoKeyCount !== undefined ? patch.pianoKeyCount : prev.pianoKeyCount,
        pianoHold: patch.pianoHold !== undefined ? patch.pianoHold : prev.pianoHold,
        guitarTone: patch.guitarTone !== undefined ? patch.guitarTone : prev.guitarTone,
        guitarTuningId: patch.guitarTuningId !== undefined ? patch.guitarTuningId : prev.guitarTuningId,
        guitarFrets: patch.guitarFrets !== undefined ? patch.guitarFrets : prev.guitarFrets,
        bassTone: patch.bassTone !== undefined ? patch.bassTone : prev.bassTone,
        bassTuningId: patch.bassTuningId !== undefined ? patch.bassTuningId : prev.bassTuningId,
        bassFrets: patch.bassFrets !== undefined ? patch.bassFrets : prev.bassFrets,
        drumKit: patch.drumKit !== undefined ? patch.drumKit : prev.drumKit,
        showLabels: patch.showLabels !== undefined ? patch.showLabels : prev.showLabels,
        scaleRoot: patch.scaleRoot !== undefined ? patch.scaleRoot : prev.scaleRoot,
        scaleId: patch.scaleId !== undefined ? patch.scaleId : prev.scaleId,
        metronomeBpm: patch.metronomeBpm !== undefined ? patch.metronomeBpm : prev.metronomeBpm,
      };
      return next;
    });
  };

  var addActiveMidiVisual = function (midi: number, autoExpireMs?: number) {
    setLastMidi(midi);
    setActiveMidis(function (prev) {
      if (prev.indexOf(midi) !== -1) return prev;
      return prev.concat([midi]);
    });
    if (noteOffVisualTimersRef.current[midi]) {
      window.clearTimeout(noteOffVisualTimersRef.current[midi]);
      delete noteOffVisualTimersRef.current[midi];
    }
    if (typeof autoExpireMs === 'number' && autoExpireMs > 0) {
      noteOffVisualTimersRef.current[midi] = window.setTimeout(function () {
        delete noteOffVisualTimersRef.current[midi];
        setActiveMidis(function (prev) {
          return prev.filter(function (m) {
            return m !== midi;
          });
        });
      }, autoExpireMs);
    }
  };

  var removeActiveMidiVisual = function (midi: number) {
    if (noteOffVisualTimersRef.current[midi]) {
      window.clearTimeout(noteOffVisualTimersRef.current[midi]);
      delete noteOffVisualTimersRef.current[midi];
    }
    setActiveMidis(function (prev) {
      return prev.filter(function (m) {
        return m !== midi;
      });
    });
  };

  var recordNoteStart = function (
    midi: number,
    instrument: InstrumentId,
    velocity: number,
    stringIndex?: number,
    fret?: number,
    drumPad?: DrumPadId
  ) {
    if (!isRecordingRef.current) return;
    var elapsed = Math.max(0, Date.now() - recStartTimeRef.current);
    var idx = recEventsRef.current.length;
    recEventsRef.current.push({
      midi: midi,
      instrument: instrument,
      timeMs: elapsed,
      durationMs: instrument === 'piano' ? 450 : instrument === 'drums' ? 240 : 650,
      velocity: velocity,
      stringIndex: stringIndex,
      fret: fret,
      drumPad: drumPad,
    });
    if (instrument !== 'drums') {
      recOpenNotesRef.current[midi] = idx;
    }
  };

  var recordNoteEnd = function (midi: number) {
    if (!isRecordingRef.current) return;
    var idx = recOpenNotesRef.current[midi];
    if (typeof idx === 'number' && recEventsRef.current[idx]) {
      var elapsed = Math.max(0, Date.now() - recStartTimeRef.current);
      var dur = Math.max(120, Math.min(4000, elapsed - recEventsRef.current[idx].timeMs));
      recEventsRef.current[idx].durationMs = dur;
      delete recOpenNotesRef.current[midi];
    }
  };

  var handlePianoNoteOn = useCallback(function (midi: number, velocity: number) {
    var st = settingsRef.current;
    audioEngine.playPianoNote(midi, st.pianoTone, velocity, st.pianoHold);
    addActiveMidiVisual(midi, st.pianoHold ? 1800 : undefined);
    recordNoteStart(midi, 'piano', velocity);
  }, []);

  var handlePianoNoteOff = useCallback(function (midi: number) {
    var st = settingsRef.current;
    audioEngine.releasePianoNote(midi, st.pianoHold);
    if (!st.pianoHold) {
      removeActiveMidiVisual(midi);
    }
    recordNoteEnd(midi);
  }, []);

  var handleGuitarPluck = useCallback(function (midi: number, stringIndex: number, fret: number, velocity: number) {
    var st = settingsRef.current;
    audioEngine.playGuitarNote(midi, st.guitarTone, velocity);
    addActiveMidiVisual(midi, 1100);
    recordNoteStart(midi, 'guitar', velocity, stringIndex, fret);
  }, []);

  var handleBassPluck = useCallback(function (midi: number, stringIndex: number, fret: number, velocity: number) {
    var st = settingsRef.current;
    audioEngine.playBassNote(midi, st.bassTone, velocity);
    addActiveMidiVisual(midi, 1150);
    recordNoteStart(midi, 'bass', velocity, stringIndex, fret);
  }, []);

  var handleDrumHit = useCallback(function (pad: DrumPadId, velocity: number) {
    var st = settingsRef.current;
    audioEngine.playDrum(pad, st.drumKit, velocity);
    var mapMidi: { [p: string]: number } = {
      kick: 36,
      snare: 38,
      hihat: 42,
      openhat: 46,
      lowtom: 45,
      hightom: 50,
      clap: 39,
      crash: 49,
    };
    recordNoteStart(mapMidi[pad] || 36, 'drums', velocity, undefined, undefined, pad);
  }, []);

  var handleToggleDrumStep = useCallback(function (pad: DrumPadId, idx: number) {
    setDrumPattern(function (prev) {
      var nextSteps: { [p: string]: boolean[] } = {};
      var ks = Object.keys(prev.steps);
      for (var i = 0; i < ks.length; i++) {
        nextSteps[ks[i]] = prev.steps[ks[i]].slice();
      }
      if (!nextSteps[pad]) {
        nextSteps[pad] = createEmptyDrumPattern().steps.kick;
      }
      nextSteps[pad][idx] = !nextSteps[pad][idx];
      return { steps: nextSteps };
    });
  }, []);

  var handleToggleDrumLoop = useCallback(function () {
    setIsDrumLoopPlaying(function (v) {
      return !v;
    });
  }, []);

  var handleLoadDrumPreset = useCallback(function (presetId: string) {
    if (presetId === 'clear') {
      setDrumPattern(createEmptyDrumPattern());
    } else {
      setDrumPattern(getPresetDrumPattern(presetId));
    }
  }, []);

  var stopPlayback = useCallback(function () {
    for (var i = 0; i < playbackTimersRef.current.length; i++) {
      window.clearTimeout(playbackTimersRef.current[i]);
    }
    playbackTimersRef.current = [];
    setPlayingTakeId(null);
    setExternalMidis([]);
  }, []);

  var stopProgression = useCallback(function () {
    if (progTimerRef.current !== null) {
      window.clearInterval(progTimerRef.current);
      progTimerRef.current = null;
    }
    setPlayingProgId(null);
    setPlayingProgStep(0);
    setExternalMidis([]);
  }, []);

  useEffect(function () {
    return function () {
      stopPlayback();
      stopProgression();
      audioEngine.stopReferenceTone();
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, [stopPlayback, stopProgression]);

  var playChordVoicing = function (rootPc: number, quality: string, durationMs: number) {
    var st = settingsRef.current;
    var baseOct = st.instrument === 'bass' ? 2 : 3;
    var midis = buildChordMidis(rootPc, quality, baseOct);

    if (st.instrument === 'bass') {
      // Root + 5th pulse for bass
      var bassNotes = [midis[0], midis[0] + 7];
      audioEngine.playBassNote(bassNotes[0], st.bassTone, 0.85);
      addActiveMidiVisual(bassNotes[0], Math.round(durationMs * 0.7));
      window.setTimeout(function () {
        audioEngine.playBassNote(bassNotes[1], st.bassTone, 0.65);
      }, Math.round(durationMs * 0.5));
      return;
    }

    if (st.instrument === 'guitar') {
      for (var g = 0; g < midis.length; g++) {
        (function (m: number, idx: number) {
          window.setTimeout(function () {
            audioEngine.playGuitarNote(m, st.guitarTone, 0.72);
            addActiveMidiVisual(m, Math.max(250, durationMs - 140));
          }, idx * 24);
        })(midis[g], g);
      }
      return;
    }

    // Default to Piano voicing (also used when Drums tab is active)
    for (var p = 0; p < midis.length; p++) {
      (function (m: number) {
        audioEngine.playPianoNote(m, st.pianoTone, 0.64, false);
        addActiveMidiVisual(m, Math.max(250, durationMs - 160));
        window.setTimeout(function () {
          audioEngine.releasePianoNote(m, false);
        }, Math.max(200, durationMs - 160));
      })(midis[p]);
    }
  };

  var playProgression = function (prog: ChordProgression) {
    stopProgression();
    stopPlayback();
    audioEngine.stopReferenceTone();
    setActiveTunerMidi(null);
    audioEngine.unlock();
    if (!prog.chords || prog.chords.length === 0) return;

    setPlayingProgId(prog.id);
    progStepRef.current = 0;
    var beatMs = 60000 / Math.max(40, Math.min(200, settingsRef.current.metronomeBpm));
    var chordMs = Math.round(beatMs * 4);

    var triggerStep = function () {
      var idx = progStepRef.current % prog.chords.length;
      var ch = prog.chords[idx];
      setPlayingProgStep(idx);
      playChordVoicing(ch.rootPc, ch.quality, chordMs);
      progStepRef.current = (idx + 1) % prog.chords.length;
    };

    triggerStep();
    progTimerRef.current = window.setInterval(triggerStep, chordMs);
  };

  var toggleTunerTone = function (midi: number) {
    if (activeTunerMidi === midi) {
      audioEngine.stopReferenceTone();
      setActiveTunerMidi(null);
    } else {
      stopProgression();
      stopPlayback();
      audioEngine.startReferenceTone(midi);
      setActiveTunerMidi(midi);
      setLastMidi(midi);
    }
  };

  var playTake = function (take: SavedTake) {
    stopPlayback();
    stopProgression();
    audioEngine.stopReferenceTone();
    setActiveTunerMidi(null);
    audioEngine.unlock();
    if (!take.events || take.events.length === 0) return;

    if (settingsRef.current.instrument !== take.instrument) {
      updateSettings({ instrument: take.instrument });
    }

    setPlayingTakeId(take.id);

    var scheduleRun = function () {
      playbackTimersRef.current = [];
      for (var i = 0; i < take.events.length; i++) {
        (function (ev: RecordedEvent) {
          var startTid = window.setTimeout(function () {
            var st = settingsRef.current;
            if (ev.instrument === 'piano') {
              audioEngine.playPianoNote(ev.midi, st.pianoTone, ev.velocity, false);
            } else if (ev.instrument === 'guitar') {
              audioEngine.playGuitarNote(ev.midi, st.guitarTone, ev.velocity);
            } else if (ev.instrument === 'bass') {
              audioEngine.playBassNote(ev.midi, st.bassTone, ev.velocity);
            } else if (ev.instrument === 'drums') {
              audioEngine.playDrum(ev.drumPad || 'kick', st.drumKit, ev.velocity);
              return;
            }
            addActiveMidiVisual(ev.midi, Math.max(250, ev.durationMs));
            setExternalMidis(function (prev) {
              if (prev.indexOf(ev.midi) !== -1) return prev;
              return prev.concat([ev.midi]);
            });

            var endTid = window.setTimeout(function () {
              if (ev.instrument === 'piano') {
                audioEngine.releasePianoNote(ev.midi, false);
              }
              setExternalMidis(function (prev) {
                return prev.filter(function (m) {
                  return m !== ev.midi;
                });
              });
            }, Math.max(180, ev.durationMs));
            playbackTimersRef.current.push(endTid);
          }, ev.timeMs);
          playbackTimersRef.current.push(startTid);
        })(take.events[i]);
      }

      var totalDur = Math.max(500, take.durationMs + 280);
      var finishTid = window.setTimeout(function () {
        if (loopEnabledRef.current) {
          scheduleRun();
        } else {
          setPlayingTakeId(null);
          setExternalMidis([]);
        }
      }, totalDur);
      playbackTimersRef.current.push(finishTid);
    };

    scheduleRun();
  };

  var toggleRecording = function () {
    audioEngine.unlock();
    if (playingTakeId) stopPlayback();

    if (!isRecording) {
      recStartTimeRef.current = Date.now();
      recEventsRef.current = [];
      recOpenNotesRef.current = {};
      setIsRecording(true);
    } else {
      setIsRecording(false);
      var events = recEventsRef.current.slice();
      if (events.length === 0) {
        showNotice('No notes captured');
        return;
      }
      var lastEv = events[events.length - 1];
      var durationMs = Math.max(400, lastEv.timeMs + lastEv.durationMs);
      var labelInst =
        settings.instrument === 'piano'
          ? 'Piano'
          : settings.instrument === 'guitar'
          ? 'Guitar'
          : settings.instrument === 'bass'
          ? 'Bass'
          : 'Drums';
      var take: SavedTake = {
        id: makeTakeId(),
        name: labelInst + ' Take ' + String(takes.length + 1),
        instrument: settings.instrument,
        durationMs: durationMs,
        createdAt: Date.now(),
        bpm: settings.metronomeBpm,
        events: events,
      };
      setTakes(function (prev) {
        return [take].concat(prev).slice(0, 30);
      });
      showNotice('Saved ' + take.name);
    }
  };

  var handleExportTakes = function () {
    try {
      var payload = JSON.stringify(
        {
          app: 'Fret & Key',
          exportedAt: new Date().toISOString(),
          takes: takes,
        },
        null,
        2
      );
      var blob = new Blob([payload], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'fret-and-key-takes.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
      showNotice('Exported ' + String(takes.length) + ' takes');
    } catch (err) {
      showNotice('Export unavailable on this browser');
    }
  };

  var handleImportTakesJson = function (rawJson: string) {
    try {
      var parsed: unknown = JSON.parse(rawJson);
      var candidate: unknown = parsed;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        var obj = parsed as { takes?: unknown };
        if (Array.isArray(obj.takes)) candidate = obj.takes;
      }
      var valid = validateTakesArray(candidate);
      if (valid.length === 0) {
        showNotice('No valid takes found in file');
        return;
      }
      setTakes(function (prev) {
        var seen: { [id: string]: boolean } = {};
        for (var i = 0; i < prev.length; i++) seen[prev[i].id] = true;
        var additions: SavedTake[] = [];
        for (var j = 0; j < valid.length; j++) {
          var t = valid[j];
          if (seen[t.id]) {
            additions.push({
              id: makeTakeId(),
              name: t.name,
              instrument: t.instrument,
              durationMs: t.durationMs,
              createdAt: t.createdAt,
              bpm: t.bpm,
              events: t.events,
            });
          } else {
            additions.push(t);
          }
        }
        return additions.concat(prev).slice(0, 40);
      });
      showNotice('Imported ' + String(valid.length) + ' takes');
    } catch (err) {
      showNotice('Invalid JSON backup file');
    }
  };

  var handleInstrumentSwitch = function (inst: InstrumentId) {
    if (inst === settings.instrument) return;
    audioEngine.releaseAllPiano();
    setActiveMidis([]);
    updateSettings({ instrument: inst });
  };

  var handleResetDefaults = function () {
    audioEngine.releaseAllPiano();
    stopProgression();
    setIsDrumLoopPlaying(false);
    audioEngine.stopReferenceTone();
    setActiveTunerMidi(null);
    setSettings({
      instrument: DEFAULT_SETTINGS.instrument,
      volume: DEFAULT_SETTINGS.volume,
      muted: DEFAULT_SETTINGS.muted,
      reverb: DEFAULT_SETTINGS.reverb,
      sustain: DEFAULT_SETTINGS.sustain,
      pianoTone: DEFAULT_SETTINGS.pianoTone,
      pianoOctave: DEFAULT_SETTINGS.pianoOctave,
      pianoKeyCount: DEFAULT_SETTINGS.pianoKeyCount,
      pianoHold: DEFAULT_SETTINGS.pianoHold,
      guitarTone: DEFAULT_SETTINGS.guitarTone,
      guitarTuningId: DEFAULT_SETTINGS.guitarTuningId,
      guitarFrets: DEFAULT_SETTINGS.guitarFrets,
      bassTone: DEFAULT_SETTINGS.bassTone,
      bassTuningId: DEFAULT_SETTINGS.bassTuningId,
      bassFrets: DEFAULT_SETTINGS.bassFrets,
      drumKit: DEFAULT_SETTINGS.drumKit,
      showLabels: DEFAULT_SETTINGS.showLabels,
      scaleRoot: DEFAULT_SETTINGS.scaleRoot,
      scaleId: DEFAULT_SETTINGS.scaleId,
      metronomeBpm: DEFAULT_SETTINGS.metronomeBpm,
    });
    showNotice('Defaults restored');
  };

  var guitarTuning = getGuitarTuning(settings.guitarTuningId);
  var bassTuning = getBassTuning(settings.bassTuningId);

  var pianoToneOptions: { id: PianoTone; label: string }[] = [
    { id: 'grand', label: 'Grand' },
    { id: 'electric', label: 'Electric' },
    { id: 'felt', label: 'Felt' },
  ];
  var guitarToneOptions: { id: GuitarTone; label: string }[] = [
    { id: 'acoustic', label: 'Acoustic' },
    { id: 'clean', label: 'Clean' },
    { id: 'drive', label: 'Drive' },
  ];
  var bassToneOptions: { id: BassTone; label: string }[] = [
    { id: 'finger', label: 'Finger' },
    { id: 'pick', label: 'Pick' },
    { id: 'flat', label: 'Flat' },
  ];
  var drumKitOptions: { id: DrumKit; label: string }[] = [
    { id: 'acoustic', label: 'Studio' },
    { id: 'electronic', label: '808' },
    { id: 'tight', label: 'Tight' },
  ];

  var octaveLowLabel = midiToNoteName((settings.pianoOctave + 1) * 12);

  return (
    <div className="fk-app">
      {/* Compact Single-Row Header */}
      <header className="fk-header">
        <div className="fk-brand">
          <img
            src="./apple-touch-icon-120x120.png"
            alt=""
            className="fk-brand-mark"
            width="28"
            height="28"
          />
          <span>Fret &amp; Key</span>
        </div>

        <nav className="fk-inst-switch" aria-label="Choose instrument">
          <button
            type="button"
            className={'fk-inst-btn' + (settings.instrument === 'piano' ? ' is-active' : '')}
            onClick={function () {
              handleInstrumentSwitch('piano');
            }}
          >
            Piano
          </button>
          <button
            type="button"
            className={'fk-inst-btn' + (settings.instrument === 'guitar' ? ' is-active' : '')}
            onClick={function () {
              handleInstrumentSwitch('guitar');
            }}
          >
            Guitar
          </button>
          <button
            type="button"
            className={'fk-inst-btn' + (settings.instrument === 'bass' ? ' is-active' : '')}
            onClick={function () {
              handleInstrumentSwitch('bass');
            }}
          >
            Bass
          </button>
          <button
            type="button"
            className={'fk-inst-btn' + (settings.instrument === 'drums' ? ' is-active' : '')}
            onClick={function () {
              handleInstrumentSwitch('drums');
            }}
          >
            Drums
          </button>
        </nav>

        <div className="fk-header-actions">
          <PWAInstallButton />
          <button
            type="button"
            className={
              'fk-header-action-btn' +
              (playingProgId || activeTunerMidi !== null ? ' is-active' : '')
            }
            onClick={function () {
              setToolsTab('chords');
              setShowTools(true);
            }}
            aria-label="Open chords and tuner"
            title="Chords & Tuner"
          >
            <Music size={15} />
            <span className="fk-btn-label">Chords</span>
          </button>
          <button
            type="button"
            className={'fk-header-action-btn' + (playingTakeId ? ' is-active' : '')}
            onClick={function () {
              setShowTakes(true);
            }}
            aria-label="Open saved recordings"
            title="Saved recordings"
          >
            <ListMusic size={16} />
            <span className="fk-btn-label">
              {takes.length > 0 ? 'Takes (' + String(takes.length) + ')' : 'Takes'}
            </span>
          </button>
          <button
            type="button"
            className="fk-header-action-btn"
            onClick={function () {
              setShowSound(true);
            }}
            aria-label="Open sound settings"
            title="Sound settings"
          >
            <SlidersHorizontal size={16} />
            <span className="fk-btn-label">Sound</span>
          </button>
        </div>
      </header>

      {/* Main Studio Deck */}
      <main className="fk-main">
        {/* Top Control Console Strip */}
        <section className="fk-console" aria-label="Instrument and volume controls">
          {/* Tone & Instrument Parameter Group */}
          <div className="fk-console-group fk-console-tones">
            {settings.instrument === 'piano' ? (
              <>
                <div className="fk-seg-group">
                  {pianoToneOptions.map(function (opt) {
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={'fk-seg-btn' + (settings.pianoTone === opt.id ? ' is-active' : '')}
                        onClick={function () {
                          updateSettings({ pianoTone: opt.id });
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                <div className="fk-octave-control" role="group" aria-label="Octave shift">
                  <button
                    type="button"
                    className="fk-step-btn"
                    disabled={settings.pianoOctave <= 2}
                    onClick={function () {
                      audioEngine.releaseAllPiano();
                      updateSettings({ pianoOctave: Math.max(2, settings.pianoOctave - 1) });
                    }}
                    aria-label="Octave down"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="fk-octave-label">{octaveLowLabel}</span>
                  <button
                    type="button"
                    className="fk-step-btn"
                    disabled={settings.pianoOctave >= 5}
                    onClick={function () {
                      audioEngine.releaseAllPiano();
                      updateSettings({ pianoOctave: Math.min(5, settings.pianoOctave + 1) });
                    }}
                    aria-label="Octave up"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>

                <button
                  type="button"
                  className={'fk-util-btn' + (settings.pianoHold ? ' is-active' : '')}
                  onClick={function () {
                    var nextHold = !settings.pianoHold;
                    if (!nextHold) {
                      audioEngine.releaseAllPiano();
                      setActiveMidis([]);
                    }
                    updateSettings({ pianoHold: nextHold });
                  }}
                >
                  Hold
                </button>
              </>
            ) : settings.instrument === 'guitar' ? (
              <>
                <div className="fk-seg-group">
                  {guitarToneOptions.map(function (opt) {
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={'fk-seg-btn' + (settings.guitarTone === opt.id ? ' is-active' : '')}
                        onClick={function () {
                          updateSettings({ guitarTone: opt.id });
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className="fk-util-btn"
                  onClick={function () {
                    setShowSound(true);
                  }}
                  title="Change guitar tuning"
                >
                  {guitarTuning.name}
                </button>
              </>
            ) : settings.instrument === 'bass' ? (
              <>
                <div className="fk-seg-group">
                  {bassToneOptions.map(function (opt) {
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={'fk-seg-btn' + (settings.bassTone === opt.id ? ' is-active' : '')}
                        onClick={function () {
                          updateSettings({ bassTone: opt.id });
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className="fk-util-btn"
                  onClick={function () {
                    setShowSound(true);
                  }}
                  title="Change bass tuning"
                >
                  {bassTuning.name}
                </button>
              </>
            ) : (
              <div className="fk-seg-group">
                {drumKitOptions.map(function (opt) {
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className={'fk-seg-btn' + (settings.drumKit === opt.id ? ' is-active' : '')}
                      onClick={function () {
                        updateSettings({ drumKit: opt.id });
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick persistent drum loop toggle when jamming on another instrument */}
            {settings.instrument !== 'drums' && isDrumLoopPlaying ? (
              <button
                type="button"
                className="fk-util-btn is-active"
                onClick={function () {
                  setIsDrumLoopPlaying(false);
                }}
              >
                <Square size={11} />
                <span className="fk-btn-label-always">Stop Drums</span>
              </button>
            ) : null}

            {/* Quick stop chord loop button when running */}
            {playingProgId ? (
              <button
                type="button"
                className="fk-util-btn is-active"
                onClick={stopProgression}
              >
                <Play size={11} />
                <span className="fk-btn-label-always">Stop Chords</span>
              </button>
            ) : null}
          </div>

          {/* Volume + Metronome + Record Group */}
          <div className="fk-console-group fk-console-right">
            <div className="fk-volume-wrap">
              <button
                type="button"
                className={'fk-mute-btn' + (settings.muted || settings.volume === 0 ? ' is-muted' : '')}
                onClick={function () {
                  audioEngine.unlock();
                  updateSettings({ muted: !settings.muted });
                }}
                aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
              >
                {settings.muted || settings.volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={settings.muted ? 0 : Math.round(settings.volume * 100)}
                aria-label="Master volume"
                className="fk-slider fk-volume-slider"
                onChange={function (e) {
                  var v = Number(e.target.value) / 100;
                  updateSettings({ volume: v, muted: v === 0 });
                }}
              />
              <span className="fk-vol-readout">
                {settings.muted ? '0%' : String(Math.round(settings.volume * 100)) + '%'}
              </span>
            </div>

            <button
              type="button"
              className={'fk-util-btn fk-metro-btn' + (metronomeOn ? ' is-active' : '')}
              onClick={function () {
                setMetronomeOn(function (v) {
                  return !v;
                });
              }}
              aria-label={metronomeOn ? 'Stop metronome' : 'Start metronome'}
              title={'Metronome ' + String(settings.metronomeBpm) + ' BPM'}
            >
              <Timer size={15} />
              <span className="fk-metro-label">
                {metronomeOn ? String(metroBeat) + '/4' : String(settings.metronomeBpm)}
              </span>
            </button>

            <button
              type="button"
              className={'fk-rec-btn' + (isRecording ? ' is-recording' : '')}
              onClick={toggleRecording}
              aria-label={isRecording ? 'Stop and save recording' : 'Start recording'}
            >
              {isRecording ? <Square size={12} /> : <Circle size={12} />}
              <span>{isRecording ? 'Stop ' + String(recElapsedSec) + 's' : 'Rec'}</span>
            </button>
          </div>
        </section>

        {/* Live Waveform & Note Feedback Strip */}
        <WaveformDisplay
          activeMidis={activeMidis}
          lastPlayedMidi={lastMidi}
          muted={settings.muted || settings.volume === 0}
        />

        {/* Instrument Stage */}
        <section className="fk-stage">
          {settings.instrument === 'piano' ? (
            <PianoKeyboard
              startOctave={settings.pianoOctave}
              whiteKeyCount={settings.pianoKeyCount}
              showLabels={settings.showLabels}
              holdMode={settings.pianoHold}
              scaleRoot={settings.scaleRoot}
              scaleId={settings.scaleId}
              externalActiveMidis={externalMidis}
              onNoteOn={handlePianoNoteOn}
              onNoteOff={handlePianoNoteOff}
            />
          ) : settings.instrument === 'guitar' ? (
            <Fretboard
              mode="guitar"
              tuning={guitarTuning}
              frets={settings.guitarFrets}
              chords={GUITAR_CHORDS}
              showLabels={settings.showLabels}
              scaleRoot={settings.scaleRoot}
              scaleId={settings.scaleId}
              externalActiveMidis={externalMidis}
              onPluck={handleGuitarPluck}
            />
          ) : settings.instrument === 'bass' ? (
            <Fretboard
              mode="bass"
              tuning={bassTuning}
              frets={settings.bassFrets}
              chords={BASS_PATTERNS}
              showLabels={settings.showLabels}
              scaleRoot={settings.scaleRoot}
              scaleId={settings.scaleId}
              externalActiveMidis={externalMidis}
              onPluck={handleBassPluck}
            />
          ) : (
            <DrumKitView
              kit={settings.drumKit}
              pattern={drumPattern}
              isLoopPlaying={isDrumLoopPlaying}
              currentStep={drumStep}
              bpm={settings.metronomeBpm}
              onHitPad={handleDrumHit}
              onToggleStep={handleToggleDrumStep}
              onToggleLoop={handleToggleDrumLoop}
              onLoadPreset={handleLoadDrumPreset}
            />
          )}
        </section>

        {/* Quiet Hint Row */}
        <footer className="fk-hint-bar">
          <span>
            {settings.instrument === 'piano'
              ? 'Touch keys or slide to play · Computer keys A–L also play'
              : settings.instrument === 'drums'
              ? 'Tap pads (or keys Q–R / A–F) · Start the loop and switch instruments to jam'
              : 'Tap frets or open strings · Drag the right bar to strum'}
          </span>
          {!isOnline ? <span className="fk-offline-note">Offline mode</span> : null}
        </footer>
      </main>

      {notice ? (
        <div className="fk-toast" role="status" aria-live="polite">
          {notice}
        </div>
      ) : null}

      {showTakes ? (
        <TakesDrawer
          open={showTakes}
          takes={takes}
          playingTakeId={playingTakeId}
          loopEnabled={loopEnabled}
          onClose={function () {
            setShowTakes(false);
          }}
          onPlayTake={playTake}
          onStopPlayback={stopPlayback}
          onToggleLoop={function () {
            setLoopEnabled(function (v) {
              return !v;
            });
          }}
          onDeleteTake={function (id) {
            if (playingTakeId === id) stopPlayback();
            setTakes(function (prev) {
              return prev.filter(function (t) {
                return t.id !== id;
              });
            });
          }}
          onRenameTake={function (id, newName) {
            setTakes(function (prev) {
              return prev.map(function (t) {
                if (t.id !== id) return t;
                return {
                  id: t.id,
                  name: newName,
                  instrument: t.instrument,
                  durationMs: t.durationMs,
                  createdAt: t.createdAt,
                  bpm: t.bpm,
                  events: t.events,
                };
              });
            });
          }}
          onExportTakes={handleExportTakes}
          onImportTakesJson={handleImportTakesJson}
        />
      ) : null}

      {showTools ? (
        <TunerAndChordsSheet
          key={toolsTab}
          open={showTools}
          initialTab={toolsTab}
          guitarTuning={guitarTuning}
          bassTuning={bassTuning}
          activeTunerMidi={activeTunerMidi}
          progressions={progressions}
          playingProgId={playingProgId}
          playingProgStep={playingProgStep}
          bpm={settings.metronomeBpm}
          onClose={function () {
            setShowTools(false);
          }}
          onToggleTunerTone={toggleTunerTone}
          onPlayProgression={playProgression}
          onStopProgression={stopProgression}
          onSaveProgression={function (prog) {
            setProgressions(function (prev) {
              return [prog].concat(prev).slice(0, 20);
            });
            showNotice('Saved ' + prog.name);
          }}
          onDeleteProgression={function (id) {
            if (playingProgId === id) stopProgression();
            setProgressions(function (prev) {
              return prev.filter(function (p) {
                return p.id !== id;
              });
            });
          }}
          onMakeProgId={makeProgId}
        />
      ) : null}

      {showSound ? (
        <SoundSheet
          open={showSound}
          settings={settings}
          isOnline={isOnline}
          swReady={swReady}
          onClose={function () {
            setShowSound(false);
          }}
          onUpdate={updateSettings}
          onResetDefaults={handleResetDefaults}
        />
      ) : null}
    </div>
  );
}
