import { AppSettings, DEFAULT_SETTINGS, SavedTake } from '../types';

var SETTINGS_KEY = 'fret_and_key_settings_v1';
var TAKES_KEY = 'fret_and_key_takes_v1';

function isRecord(value: unknown): value is { [key: string]: unknown } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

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

    if (parsed.instrument === 'piano' || parsed.instrument === 'guitar' || parsed.instrument === 'bass') {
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
    // Ignore storage errors (e.g. Safari private mode)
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

export function loadTakes(): SavedTake[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    var raw = window.localStorage.getItem(TAKES_KEY);
    if (!raw) return [];
    var parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    var takes: SavedTake[] = [];
    for (var i = 0; i < parsed.length; i++) {
      var item = parsed[i];
      if (!isRecord(item)) continue;
      if (typeof item.id !== 'string' || typeof item.name !== 'string' || !Array.isArray(item.events)) {
        continue;
      }
      var inst = item.instrument;
      if (inst !== 'piano' && inst !== 'guitar' && inst !== 'bass') continue;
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

export function makeTakeId(): string {
  return 'take_' + String(Date.now()) + '_' + String(Math.floor(Math.random() * 10000));
}

export function getStorageSizeLabel(): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'Unavailable';
    var totalBytes = 0;
    var s = window.localStorage.getItem(SETTINGS_KEY);
    var t = window.localStorage.getItem(TAKES_KEY);
    if (s) totalBytes += s.length * 2;
    if (t) totalBytes += t.length * 2;
    if (totalBytes < 1024) return String(totalBytes) + ' B';
    return (totalBytes / 1024).toFixed(1) + ' KB';
  } catch (err) {
    return 'Unavailable';
  }
}
