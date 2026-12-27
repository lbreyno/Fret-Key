export type InstrumentId = 'piano' | 'guitar' | 'bass';

export type PianoTone = 'grand' | 'electric' | 'felt';
export type GuitarTone = 'acoustic' | 'clean' | 'drive';
export type BassTone = 'finger' | 'pick' | 'flat';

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

export type ScaleId = 'none' | 'major' | 'minor' | 'pentatonic' | 'blues';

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
  showLabels: true,
  scaleRoot: 0,
  scaleId: 'none',
  metronomeBpm: 96,
};
