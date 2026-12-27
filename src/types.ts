export type InstrumentId = 'piano' | 'guitar' | 'bass' | 'drums';

export type PianoTone = 'grand' | 'electric' | 'felt';
export type GuitarTone = 'acoustic' | 'clean' | 'drive';
export type BassTone = 'finger' | 'pick' | 'flat';
export type DrumKit = 'acoustic' | 'electronic' | 'tight';

export type DrumPadId =
  | 'kick'
  | 'snare'
  | 'hihat'
  | 'openhat'
  | 'lowtom'
  | 'hightom'
  | 'clap'
  | 'crash';

export type ScaleId = 'none' | 'major' | 'minor' | 'pentatonic' | 'blues';

export type ChordQuality = '' | 'm' | '7' | 'maj7' | 'm7' | 'sus4' | 'dim' | '5';

export interface ProgressionChord {
  rootPc: number; // 0..11
  quality: ChordQuality;
  beats: number; // usually 4
}

export interface ChordProgression {
  id: string;
  name: string;
  chords: ProgressionChord[];
}

export interface DrumPattern {
  steps: { [padId: string]: boolean[] }; // 16 booleans per track
}

export interface ActiveNoteInfo {
  id: string;
  midi: number;
  noteName: string;
  frequency: number;
  instrument: InstrumentId;
  stringIndex?: number;
  fret?: number;
  timestamp: number;
}

export interface RecordedEvent {
  midi: number;
  instrument: InstrumentId;
  timeMs: number;
  durationMs: number;
  velocity: number;
  stringIndex?: number;
  fret?: number;
  drumPad?: DrumPadId;
}

export interface SavedTake {
  id: string;
  name: string;
  instrument: InstrumentId;
  durationMs: number;
  createdAt: number;
  bpm: number;
  events: RecordedEvent[];
}

export interface AppSettings {
  instrument: InstrumentId;
  volume: number; // 0 to 1
  muted: boolean;
  reverb: number; // 0 to 0.65
  sustain: number; // 0.3 to 2.0 multiplier
  pianoTone: PianoTone;
  pianoOctave: number; // 2 to 5
  pianoKeyCount: number; // 10, 14, 18, 22 white keys
  pianoHold: boolean;
  guitarTone: GuitarTone;
  guitarTuningId: string;
  guitarFrets: number; // 12 or 15
  bassTone: BassTone;
  bassTuningId: string;
  bassFrets: number; // 12 or 15
  drumKit: DrumKit;
  showLabels: boolean;
  scaleRoot: number; // 0 (C) to 11 (B)
  scaleId: ScaleId;
  metronomeBpm: number; // 40 to 200
}

export const DEFAULT_SETTINGS: AppSettings = {
  instrument: 'piano',
  volume: 0.78,
  muted: false,
  reverb: 0.22,
  sustain: 1.0,
  pianoTone: 'grand',
  pianoOctave: 3,
  pianoKeyCount: 14,
  pianoHold: false,
  guitarTone: 'acoustic',
  guitarTuningId: 'standard',
  guitarFrets: 12,
  bassTone: 'finger',
  bassTuningId: 'standard',
  bassFrets: 12,
  drumKit: 'acoustic',
  showLabels: true,
  scaleRoot: 0,
  scaleId: 'none',
  metronomeBpm: 96,
};
