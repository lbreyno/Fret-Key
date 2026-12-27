import {
  AppSettings,
  ChordProgression,
  DEFAULT_SETTINGS,
  DrumPattern,
  SavedTake,
} from '../types';

var SETTINGS_KEY = 'fret_and_key_settings_v1';
var TAKES_KEY = 'fret_and_key_takes_v1';
var DRUM_PATTERN_KEY = 'fret_and_key_drum_pattern_v1';
var PROGRESSIONS_KEY = 'fret_and_key_progressions_v1';

function isRecord(value: unknown): value is { [key: string]: unknown } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function createEmptyDrumPattern(): DrumPattern {
  var make16 = function (): boolean[] {
    return [
      false, false, false, false,
      false, false, false, false,
      false, false, false, false,
      false, false, false, false,
    ];
  };
  return {
    steps: {
      kick: make16(),
      snare: make16(),
      hihat: make16(),
      openhat: make16(),
    },
  };
}

export function getPresetDrumPattern(presetId: string): DrumPattern {
  var p = createEmptyDrumPattern();
  if (presetId === 'rock') {
    p.steps.kick = [
      true, false, false, false, false, false, false, false,
      true, false, true, false, false, false, false, false,
    ];
    p.steps.snare = [
      false, false, false, false, true, false, false, false,
      false, false, false, false, true, false, false, false,
    ];
    p.steps.hihat = [
      true, false, true, false, true, false, true, false,
      true, false, true, false, true, false, false, false,
    ];
    p.steps.openhat = [
      false, false, false, false, false, false, false, false,
      false, false, false, false, false, false, true, false,
    ];
  } else if (presetId === 'pop') {
    p.steps.kick = [
      true, false, false, false, false, false, true, false,
      true, false, false, false, false, false, false, false,
    ];
    p.steps.snare = [
      false, false, false, false, true, false, false, false,
      false, false, false, false, true, false, false, false,
    ];
    p.steps.hihat = [
      true, true, true, true, true, true, true, true,
      true, true, true, true, true, true, true, false,
    ];
    p.steps.openhat = [
      false, false, false, false, false, false, false, false,
      false, false, false, false, false, false, false, true,
    ];
  } else if (presetId === 'funk') {
    p.steps.kick = [
      true, false, false, true, false, false, false, false,
      false, false, true, false, false, true, false, false,
    ];
    p.steps.snare = [
      false, false, false, false, true, false, false, true,
      false, false, false, false, true, false, false, false,
    ];
    p.steps.hihat = [
      true, true, false, true, true, false, true, true,
      true, false, true, true, false, true, false, true,
    ];
    p.steps.openhat = [
      false, false, true, false, false, false, false, false,
      false, false, false, false, false, false, true, false,
    ];
  } else if (presetId === 'lofi') {
    p.steps.kick = [
      true, false, false, false, false, false, false, true,
      false, false, true, false, false, false, false, false,
    ];
    p.steps.snare = [
      false, false, false, false, true, false, false, false,
      false, false, false, false, true, false, false, false,
    ];
    p.steps.hihat = [
      true, false, true, false, true, false, true, false,
      true, false, true, false, true, false, true, false,
    ];
    p.steps.openhat = [
      false, false, false, false, false, false, false, false,
      false, false, false, false, false, false, false, false,
    ];
  }
  return p;
}

export var DEFAULT_PROGRESSIONS: ChordProgression[] = [
  {
    id: 'prog_pop',
    name: 'Pop I–V–vi–IV (C)',
    chords: [
      { rootPc: 0, quality: '', beats: 4 },
      { rootPc: 7, quality: '', beats: 4 },
      { rootPc: 9, quality: 'm', beats: 4 },
      { rootPc: 5, quality: '', beats: 4 },
    ],
  },
  {
    id: 'prog_blues',
    name: 'Blues Shuffle (E)',
    chords: [
      { rootPc: 4, quality: '7', beats: 4 },
      { rootPc: 9, quality: '7', beats: 4 },
      { rootPc: 4, quality: '7', beats: 4 },
      { rootPc: 11, quality: '7', beats: 4 },
    ],
  },
  {
    id: 'prog_jazz',
    name: 'Jazz ii–V–I (C)',
    chords: [
      { rootPc: 2, quality: 'm7', beats: 4 },
      { rootPc: 7, quality: '7', beats: 4 },
      { rootPc: 0, quality: 'maj7', beats: 4 },
      { rootPc: 9, quality: 'm7', beats: 4 },
    ],
  },
];

export function loadSettings(): AppSettings {
  var result: AppSettings = {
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
  };

  try {
    if (typeof window === 'undefined' || !window.localStorage) return result;
    var raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return result;
    var parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return result;

    if (
      parsed.instrument === 'piano' ||
      parsed.instrument === 'guitar' ||
      parsed.instrument === 'bass' ||
      parsed.instrument === 'drums'
    ) {
      result.instrument = parsed.instrument;
    }
    if (typeof parsed.volume === 'number' && !isNaN(parsed.volume)) {
      result.volume = Math.max(0, Math.min(1, parsed.volume));
    }
    if (typeof parsed.muted === 'boolean') result.muted = parsed.muted;
    if (typeof parsed.reverb === 'number' && !isNaN(parsed.reverb)) {
      result.reverb = Math.max(0, Math.min(0.65, parsed.reverb));
    }
    if (typeof parsed.sustain === 'number' && !isNaN(parsed.sustain)) {
      result.sustain = Math.max(0.3, Math.min(2.0, parsed.sustain));
    }
    if (parsed.pianoTone === 'grand' || parsed.pianoTone === 'electric' || parsed.pianoTone === 'felt') {
      result.pianoTone = parsed.pianoTone;
    }
    if (typeof parsed.pianoOctave === 'number' && !isNaN(parsed.pianoOctave)) {
      result.pianoOctave = Math.max(2, Math.min(5, Math.round(parsed.pianoOctave)));
    }
    if (typeof parsed.pianoKeyCount === 'number' && !isNaN(parsed.pianoKeyCount)) {
      var kc = Math.round(parsed.pianoKeyCount);
      if (kc === 10 || kc === 14 || kc === 18 || kc === 22) result.pianoKeyCount = kc;
    }
    if (typeof parsed.pianoHold === 'boolean') result.pianoHold = parsed.pianoHold;
    if (parsed.guitarTone === 'acoustic' || parsed.guitarTone === 'clean' || parsed.guitarTone === 'drive') {
      result.guitarTone = parsed.guitarTone;
    }
    if (typeof parsed.guitarTuningId === 'string') result.guitarTuningId = parsed.guitarTuningId;
    if (parsed.guitarFrets === 12 || parsed.guitarFrets === 15) result.guitarFrets = parsed.guitarFrets;
    if (parsed.bassTone === 'finger' || parsed.bassTone === 'pick' || parsed.bassTone === 'flat') {
      result.bassTone = parsed.bassTone;
    }
    if (typeof parsed.bassTuningId === 'string') result.bassTuningId = parsed.bassTuningId;
    if (parsed.bassFrets === 12 || parsed.bassFrets === 15) result.bassFrets = parsed.bassFrets;
    if (parsed.drumKit === 'acoustic' || parsed.drumKit === 'electronic' || parsed.drumKit === 'tight') {
      result.drumKit = parsed.drumKit;
    }
    if (typeof parsed.showLabels === 'boolean') result.showLabels = parsed.showLabels;
    if (typeof parsed.scaleRoot === 'number' && !isNaN(parsed.scaleRoot)) {
      result.scaleRoot = Math.max(0, Math.min(11, Math.round(parsed.scaleRoot)));
    }
    if (
      parsed.scaleId === 'none' ||
      parsed.scaleId === 'major' ||
      parsed.scaleId === 'minor' ||
      parsed.scaleId === 'pentatonic' ||
      parsed.scaleId === 'blues'
    ) {
      result.scaleId = parsed.scaleId;
    }
    if (typeof parsed.metronomeBpm === 'number' && !isNaN(parsed.metronomeBpm)) {
      result.metronomeBpm = Math.max(40, Math.min(200, Math.round(parsed.metronomeBpm)));
    }
  } catch (err) {
    // Ignore storage errors
  }

  return result;
}

export function saveSettings(settings: AppSettings): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch (err) {
    return false;
  }
}

export function validateTakesArray(input: unknown): SavedTake[] {
  if (!Array.isArray(input)) return [];
  var takes: SavedTake[] = [];
  for (var i = 0; i < input.length; i++) {
    var item = input[i];
    if (!isRecord(item)) continue;
    if (typeof item.id !== 'string' || typeof item.name !== 'string' || !Array.isArray(item.events)) {
      continue;
    }
    var inst = item.instrument;
    if (inst !== 'piano' && inst !== 'guitar' && inst !== 'bass' && inst !== 'drums') continue;
    takes.push({
      id: item.id,
      name: item.name,
      instrument: inst,
      durationMs: typeof item.durationMs === 'number' ? item.durationMs : 0,
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      bpm: typeof item.bpm === 'number' ? item.bpm : 96,
      events: item.events,
    });
  }
  return takes;
}

export function loadTakes(): SavedTake[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    var raw = window.localStorage.getItem(TAKES_KEY);
    if (!raw) return [];
    var parsed: unknown = JSON.parse(raw);
    return validateTakesArray(parsed);
  } catch (err) {
    return [];
  }
}

export function saveTakes(takes: SavedTake[]): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(TAKES_KEY, JSON.stringify(takes));
    return true;
  } catch (err) {
    return false;
  }
}

export function loadDrumPattern(): DrumPattern {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return getPresetDrumPattern('rock');
    }
    var raw = window.localStorage.getItem(DRUM_PATTERN_KEY);
    if (!raw) return getPresetDrumPattern('rock');
    var parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !isRecord(parsed.steps)) return getPresetDrumPattern('rock');
    var out = createEmptyDrumPattern();
    var tracks = ['kick', 'snare', 'hihat', 'openhat'];
    for (var i = 0; i < tracks.length; i++) {
      var tr = tracks[i];
      var arr = parsed.steps[tr];
      if (Array.isArray(arr) && arr.length === 16) {
        out.steps[tr] = arr.map(function (v) {
          return Boolean(v);
        });
      }
    }
    return out;
  } catch (err) {
    return getPresetDrumPattern('rock');
  }
}

export function saveDrumPattern(pattern: DrumPattern): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(DRUM_PATTERN_KEY, JSON.stringify(pattern));
    return true;
  } catch (err) {
    return false;
  }
}

export function loadProgressions(): ChordProgression[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_PROGRESSIONS;
    var raw = window.localStorage.getItem(PROGRESSIONS_KEY);
    if (!raw) return DEFAULT_PROGRESSIONS;
    var parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_PROGRESSIONS;
    var valid: ChordProgression[] = [];
    for (var i = 0; i < parsed.length; i++) {
      var item = parsed[i];
      if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') continue;
      if (!Array.isArray(item.chords) || item.chords.length === 0) continue;
      valid.push({
        id: item.id,
        name: item.name,
        chords: item.chords,
      });
    }
    return valid.length > 0 ? valid : DEFAULT_PROGRESSIONS;
  } catch (err) {
    return DEFAULT_PROGRESSIONS;
  }
}

export function saveProgressions(progs: ChordProgression[]): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(PROGRESSIONS_KEY, JSON.stringify(progs));
    return true;
  } catch (err) {
    return false;
  }
}

export function makeTakeId(): string {
  return 'take_' + String(Date.now()) + '_' + String(Math.floor(Math.random() * 10000));
}

export function makeProgId(): string {
  return 'prog_' + String(Date.now()) + '_' + String(Math.floor(Math.random() * 10000));
}

export function getStorageSizeLabel(): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'Unavailable';
    var totalBytes = 0;
    var keys = [SETTINGS_KEY, TAKES_KEY, DRUM_PATTERN_KEY, PROGRESSIONS_KEY];
    for (var i = 0; i < keys.length; i++) {
      var v = window.localStorage.getItem(keys[i]);
      if (v) totalBytes += v.length * 2;
    }
    if (totalBytes < 1024) return String(totalBytes) + ' B';
    return (totalBytes / 1024).toFixed(1) + ' KB';
  } catch (err) {
    return 'Unavailable';
  }
}
