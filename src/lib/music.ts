export const NOTE_NAMES: string[] = [
  'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B',
];

export const BLACK_SEMITONES: { [key: number]: boolean } = {
  1: true,
  3: true,
  6: true,
  8: true,
  10: true,
};

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteName(midi: number): string {
  var noteIndex = ((midi % 12) + 12) % 12;
  var octave = Math.floor(midi / 12) - 1;
  return NOTE_NAMES[noteIndex] + String(octave);
}

export function midiToPitchClass(midi: number): string {
  return NOTE_NAMES[((midi % 12) + 12) % 12];
}

export function isBlackKey(midi: number): boolean {
  return Boolean(BLACK_SEMITONES[((midi % 12) + 12) % 12]);
}

export interface PianoKeyDef {
  midi: number;
  label: string;
  pitchClass: string;
  isBlack: boolean;
  whiteIndex: number; // position index for black keys (left white key index)
}

export function buildPianoKeys(startOctave: number, whiteKeyCount: number): PianoKeyDef[] {
  var keys: PianoKeyDef[] = [];
  var currentMidi = (startOctave + 1) * 12; // C of startOctave
  var whiteCount = 0;

  while (whiteCount < whiteKeyCount && currentMidi <= 108) {
    var black = isBlackKey(currentMidi);
    if (!black) {
      keys.push({
        midi: currentMidi,
        label: midiToNoteName(currentMidi),
        pitchClass: midiToPitchClass(currentMidi),
        isBlack: false,
        whiteIndex: whiteCount,
      });
      whiteCount += 1;
      // Add trailing sharp right after this white key if it fits before the final key
      var nextMidi = currentMidi + 1;
      if (whiteCount < whiteKeyCount && nextMidi <= 108 && isBlackKey(nextMidi)) {
        keys.push({
          midi: nextMidi,
          label: midiToNoteName(nextMidi),
          pitchClass: midiToPitchClass(nextMidi),
          isBlack: true,
          whiteIndex: whiteCount - 1,
        });
        currentMidi += 2;
        continue;
      }
    }
    currentMidi += 1;
  }
  return keys;
}

export interface StringTuning {
  id: string;
  name: string;
  // Ordered from bottom visual string (highest pitch) to top visual string (lowest pitch)
  // OR low-to-high; we store low-to-high and display high-to-low like standard tab/fretboard view.
  stringsLowToHigh: number[];
  labelsLowToHigh: string[];
}

export const GUITAR_TUNINGS: StringTuning[] = [
  {
    id: 'standard',
    name: 'Standard',
    stringsLowToHigh: [40, 45, 50, 55, 59, 64],
    labelsLowToHigh: ['E', 'A', 'D', 'G', 'B', 'E'],
  },
  {
    id: 'dropd',
    name: 'Drop D',
    stringsLowToHigh: [38, 45, 50, 55, 59, 64],
    labelsLowToHigh: ['D', 'A', 'D', 'G', 'B', 'E'],
  },
  {
    id: 'dadgad',
    name: 'DADGAD',
    stringsLowToHigh: [38, 45, 50, 55, 57, 62],
    labelsLowToHigh: ['D', 'A', 'D', 'G', 'A', 'D'],
  },
  {
    id: 'openg',
    name: 'Open G',
    stringsLowToHigh: [38, 43, 50, 55, 59, 62],
    labelsLowToHigh: ['D', 'G', 'D', 'G', 'B', 'D'],
  },
];

export const BASS_TUNINGS: StringTuning[] = [
  {
    id: 'standard',
    name: 'Standard',
    stringsLowToHigh: [28, 33, 38, 43],
    labelsLowToHigh: ['E', 'A', 'D', 'G'],
  },
  {
    id: 'dropd',
    name: 'Drop D',
    stringsLowToHigh: [26, 33, 38, 43],
    labelsLowToHigh: ['D', 'A', 'D', 'G'],
  },
  {
    id: 'halfdown',
    name: 'Eb Standard',
    stringsLowToHigh: [27, 32, 37, 42],
    labelsLowToHigh: ['D#', 'G#', 'C#', 'F#'],
  },
];

export function getGuitarTuning(id: string): StringTuning {
  for (var i = 0; i < GUITAR_TUNINGS.length; i++) {
    if (GUITAR_TUNINGS[i].id === id) return GUITAR_TUNINGS[i];
  }
  return GUITAR_TUNINGS[0];
}

export function getBassTuning(id: string): StringTuning {
  for (var i = 0; i < BASS_TUNINGS.length; i++) {
    if (BASS_TUNINGS[i].id === id) return BASS_TUNINGS[i];
  }
  return BASS_TUNINGS[0];
}

export interface GuitarChordShape {
  name: string;
  // Frets indexed low E -> high E; -1 means muted
  frets: number[];
}

export const GUITAR_CHORDS: GuitarChordShape[] = [
  { name: 'G', frets: [3, 2, 0, 0, 0, 3] },
  { name: 'C', frets: [-1, 3, 2, 0, 1, 0] },
  { name: 'D', frets: [-1, -1, 0, 2, 3, 2] },
  { name: 'Em', frets: [0, 2, 2, 0, 0, 0] },
  { name: 'Am', frets: [-1, 0, 2, 2, 1, 0] },
  { name: 'F', frets: [1, 3, 3, 2, 1, 1] },
  { name: 'E', frets: [0, 2, 2, 1, 0, 0] },
  { name: 'A', frets: [-1, 0, 2, 2, 2, 0] },
  { name: 'Dm', frets: [-1, -1, 0, 2, 3, 1] },
];

export const BASS_PATTERNS: GuitarChordShape[] = [
  { name: 'E5', frets: [0, 2, 2, -1] },
  { name: 'A5', frets: [-1, 0, 2, 2] },
  { name: 'G Root', frets: [3, -1, -1, -1] },
  { name: 'C Oct', frets: [-1, 3, -1, 5] },
  { name: 'D Oct', frets: [-1, 5, -1, 7] },
];

interface ChordPattern {
  suffix: string;
  intervals: number[];
}

var CHORD_PATTERNS: ChordPattern[] = [
  { suffix: '', intervals: [0, 4, 7] },
  { suffix: 'm', intervals: [0, 3, 7] },
  { suffix: '5', intervals: [0, 7] },
  { suffix: 'dim', intervals: [0, 3, 6] },
  { suffix: 'aug', intervals: [0, 4, 8] },
  { suffix: 'sus2', intervals: [0, 2, 7] },
  { suffix: 'sus4', intervals: [0, 5, 7] },
  { suffix: '7', intervals: [0, 4, 7, 10] },
  { suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { suffix: 'm7', intervals: [0, 3, 7, 10] },
  { suffix: '6', intervals: [0, 4, 7, 9] },
  { suffix: 'm6', intervals: [0, 3, 7, 9] },
  { suffix: 'add9', intervals: [0, 2, 4, 7] },
];

export function detectChord(midis: number[]): string | null {
  if (!midis || midis.length < 2) return null;

  // Unique pitch classes
  var seen: { [pc: number]: boolean } = {};
  var pcs: number[] = [];
  var sortedMidis = midis.slice().sort(function (a, b) {
    return a - b;
  });

  for (var i = 0; i < sortedMidis.length; i++) {
    var pc = ((sortedMidis[i] % 12) + 12) % 12;
    if (!seen[pc]) {
      seen[pc] = true;
      pcs.push(pc);
    }
  }

  if (pcs.length === 1) {
    return NOTE_NAMES[pcs[0]] + ' Octave';
  }

  var bassPc = ((sortedMidis[0] % 12) + 12) % 12;

  // First try exact matches with bass as root, then inversions
  var bestName: string | null = null;
  var bestScore = -1;

  for (var r = 0; r < pcs.length; r++) {
    var root = pcs[r];
    var relSet: { [iv: number]: boolean } = {};
    for (var j = 0; j < pcs.length; j++) {
      var iv = (pcs[j] - root + 12) % 12;
      relSet[iv] = true;
    }

    for (var p = 0; p < CHORD_PATTERNS.length; p++) {
      var pat = CHORD_PATTERNS[p];
      if (pat.intervals.length !== pcs.length) continue;
      var matchesAll = true;
      for (var k = 0; k < pat.intervals.length; k++) {
        if (!relSet[pat.intervals[k]]) {
          matchesAll = false;
          break;
        }
      }
      if (matchesAll) {
        var score = pat.intervals.length * 10;
        if (root === bassPc) score += 5;
        if (pat.suffix === '' || pat.suffix === 'm') score += 2;
        if (score > bestScore) {
          bestScore = score;
          bestName = NOTE_NAMES[root] + pat.suffix + (root !== bassPc ? '/' + NOTE_NAMES[bassPc] : '');
        }
      }
    }
  }

  return bestName;
}

// Desktop keyboard mapping relative to pianoOctave
export var KEYBOARD_OFFSETS: { [code: string]: number } = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
  KeyO: 13,
  KeyL: 14,
  KeyP: 15,
  Semicolon: 16,
  Quote: 17,
};

export interface ScaleOption {
  id: 'none' | 'major' | 'minor' | 'pentatonic' | 'blues';
  label: string;
  intervals: number[];
}

export var SCALE_OPTIONS: ScaleOption[] = [
  { id: 'none', label: 'Off', intervals: [] },
  { id: 'major', label: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'minor', label: 'Minor', intervals: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'pentatonic', label: 'Pentatonic', intervals: [0, 3, 5, 7, 10] },
  { id: 'blues', label: 'Blues', intervals: [0, 3, 5, 6, 7, 10] },
];

export function getScaleNoteStatus(midi: number, rootPc: number, scaleId: string): 'none' | 'in' | 'root' {
  if (scaleId === 'none') return 'none';
  var opt: ScaleOption | null = null;
  for (var i = 0; i < SCALE_OPTIONS.length; i++) {
    if (SCALE_OPTIONS[i].id === scaleId) {
      opt = SCALE_OPTIONS[i];
      break;
    }
  }
  if (!opt || opt.intervals.length === 0) return 'none';
  var rel = (((midi - rootPc) % 12) + 12) % 12;
  if (rel === 0) return 'root';
  for (var j = 0; j < opt.intervals.length; j++) {
    if (opt.intervals[j] === rel) return 'in';
  }
  return 'none';
}

export interface ChordQualityOption {
  id: '' | 'm' | '7' | 'maj7' | 'm7' | 'sus4' | 'dim' | '5';
  label: string;
  intervals: number[];
}

export var CHORD_QUALITY_OPTIONS: ChordQualityOption[] = [
  { id: '', label: 'Maj', intervals: [0, 4, 7] },
  { id: 'm', label: 'm', intervals: [0, 3, 7] },
  { id: '7', label: '7', intervals: [0, 4, 7, 10] },
  { id: 'maj7', label: 'maj7', intervals: [0, 4, 7, 11] },
  { id: 'm7', label: 'm7', intervals: [0, 3, 7, 10] },
  { id: 'sus4', label: 'sus4', intervals: [0, 5, 7] },
  { id: 'dim', label: 'dim', intervals: [0, 3, 6] },
  { id: '5', label: '5', intervals: [0, 7] },
];

export function formatChordSymbol(rootPc: number, quality: string): string {
  var name = NOTE_NAMES[((rootPc % 12) + 12) % 12];
  return name + quality;
}

export function buildChordMidis(rootPc: number, quality: string, baseOctave: number): number[] {
  var intervals = [0, 4, 7];
  for (var i = 0; i < CHORD_QUALITY_OPTIONS.length; i++) {
    if (CHORD_QUALITY_OPTIONS[i].id === quality) {
      intervals = CHORD_QUALITY_OPTIONS[i].intervals;
      break;
    }
  }
  var base = (baseOctave + 1) * 12 + (((rootPc % 12) + 12) % 12);
  var out: number[] = [];
  for (var j = 0; j < intervals.length; j++) {
    out.push(base + intervals[j]);
  }
  return out;
}
