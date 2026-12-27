import React, { useState } from 'react';
import { Play, Square, Plus, Trash2, X, Volume2 } from 'lucide-react';
import {
  ChordProgression,
  ChordQuality,
  ProgressionChord,
} from '../types';
import {
  CHORD_QUALITY_OPTIONS,
  formatChordSymbol,
  midiToFrequency,
  midiToNoteName,
  NOTE_NAMES,
  StringTuning,
} from '../lib/music';

interface TunerAndChordsSheetProps {
  open: boolean;
  initialTab: 'chords' | 'tuner';
  guitarTuning: StringTuning;
  bassTuning: StringTuning;
  activeTunerMidi: number | null;
  progressions: ChordProgression[];
  playingProgId: string | null;
  playingProgStep: number;
  bpm: number;
  onClose: () => void;
  onToggleTunerTone: (midi: number) => void;
  onPlayProgression: (prog: ChordProgression) => void;
  onStopProgression: () => void;
  onSaveProgression: (prog: ChordProgression) => void;
  onDeleteProgression: (id: string) => void;
  onMakeProgId: () => string;
}

export const TunerAndChordsSheet: React.FC<TunerAndChordsSheetProps> = function (props) {
  var open = props.open;
  var guitarTuning = props.guitarTuning;
  var bassTuning = props.bassTuning;
  var activeTunerMidi = props.activeTunerMidi;
  var progressions = props.progressions;
  var playingProgId = props.playingProgId;
  var playingProgStep = props.playingProgStep;
  var bpm = props.bpm;
  var onClose = props.onClose;
  var onToggleTunerTone = props.onToggleTunerTone;
  var onPlayProgression = props.onPlayProgression;
  var onStopProgression = props.onStopProgression;
  var onSaveProgression = props.onSaveProgression;
  var onDeleteProgression = props.onDeleteProgression;
  var onMakeProgId = props.onMakeProgId;

  var _tab = useState<'chords' | 'tuner'>(props.initialTab);
  var tab = _tab[0];
  var setTab = _tab[1];

  var _isCreating = useState(false);
  var isCreating = _isCreating[0];
  var setIsCreating = _isCreating[1];

  var _newName = useState('');
  var newName = _newName[0];
  var setNewName = _newName[1];

  var _draftChords = useState<ProgressionChord[]>([
    { rootPc: 0, quality: '', beats: 4 },
    { rootPc: 5, quality: '', beats: 4 },
    { rootPc: 7, quality: '', beats: 4 },
    { rootPc: 0, quality: '', beats: 4 },
  ]);
  var draftChords = _draftChords[0];
  var setDraftChords = _draftChords[1];

  var _pickRoot = useState(0);
  var pickRoot = _pickRoot[0];
  var setPickRoot = _pickRoot[1];

  var _pickQual = useState<ChordQuality>('');
  var pickQual = _pickQual[0];
  var setPickQual = _pickQual[1];

  if (!open) return null;

  var handleAddChordToDraft = function () {
    if (draftChords.length >= 8) return;
    setDraftChords(function (prev) {
      return prev.concat([{ rootPc: pickRoot, quality: pickQual, beats: 4 }]);
    });
  };

  var handleSaveDraft = function () {
    if (draftChords.length === 0) return;
    var trimmed = newName.trim();
    var prog: ChordProgression = {
      id: onMakeProgId(),
      name: trimmed.length > 0 ? trimmed : 'Progression ' + String(progressions.length + 1),
      chords: draftChords.slice(),
    };
    onSaveProgression(prog);
    setNewName('');
    setIsCreating(false);
  };

  return (
    <div
      className="fk-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Chords and reference tuner"
      onClick={onClose}
    >
      <div
        className="fk-modal-panel fk-modal-wide"
        onClick={function (e) {
          e.stopPropagation();
        }}
      >
        <div className="fk-modal-header">
          <div className="fk-seg-group">
            <button
              type="button"
              className={'fk-seg-btn' + (tab === 'chords' ? ' is-active' : '')}
              onClick={function () {
                setTab('chords');
              }}
            >
              Chords
            </button>
            <button
              type="button"
              className={'fk-seg-btn' + (tab === 'tuner' ? ' is-active' : '')}
              onClick={function () {
                setTab('tuner');
              }}
            >
              Tuner
            </button>
          </div>
          <button
            type="button"
            className="fk-close-btn"
            onClick={onClose}
            aria-label="Close tools"
          >
            <X size={19} />
          </button>
        </div>

        <div className="fk-modal-body">
          {tab === 'chords' ? (
            <div>
              <div className="fk-tools-subbar">
                <span className="fk-modal-subtitle">
                  {'Loops play through your current instrument at ' + String(bpm) + ' BPM'}
                </span>
                <button
                  type="button"
                  className={'fk-util-btn' + (isCreating ? ' is-active' : '')}
                  onClick={function () {
                    setIsCreating(function (v) {
                      return !v;
                    });
                  }}
                >
                  <Plus size={14} />
                  <span className="fk-btn-label-always">{isCreating ? 'Cancel' : 'New Loop'}</span>
                </button>
              </div>

              {isCreating ? (
                <div className="fk-prog-builder">
                  <input
                    type="text"
                    className="fk-rename-input"
                    placeholder="Progression name (e.g. Verse Loop)"
                    value={newName}
                    maxLength={36}
                    onChange={function (e) {
                      setNewName(e.target.value);
                    }}
                  />

                  <div className="fk-draft-chords">
                    {draftChords.map(function (ch, idx) {
                      return (
                        <button
                          key={idx}
                          type="button"
                          className="fk-draft-chord-chip"
                          onClick={function () {
                            setDraftChords(function (prev) {
                              return prev.filter(function (_, i) {
                                return i !== idx;
                              });
                            });
                          }}
                          title="Tap to remove chord"
                        >
                          {formatChordSymbol(ch.rootPc, ch.quality) + ' ×'}
                        </button>
                      );
                    })}
                    {draftChords.length === 0 ? (
                      <span className="fk-modal-subtitle">Add up to 8 chords below</span>
                    ) : null}
                  </div>

                  <div className="fk-root-picker">
                    {NOTE_NAMES.map(function (noteName, idx) {
                      return (
                        <button
                          key={noteName}
                          type="button"
                          className={'fk-root-btn' + (pickRoot === idx ? ' is-active' : '')}
                          onClick={function () {
                            setPickRoot(idx);
                          }}
                        >
                          {noteName}
                        </button>
                      );
                    })}
                  </div>

                  <div className="fk-qual-row">
                    <div className="fk-seg-group fk-seg-wrap">
                      {CHORD_QUALITY_OPTIONS.map(function (q) {
                        return (
                          <button
                            key={q.id || 'maj'}
                            type="button"
                            className={'fk-seg-btn' + (pickQual === q.id ? ' is-active' : '')}
                            onClick={function () {
                              setPickQual(q.id);
                            }}
                          >
                            {q.label}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      className="fk-util-btn"
                      disabled={draftChords.length >= 8}
                      onClick={handleAddChordToDraft}
                    >
                      {'+ ' + formatChordSymbol(pickRoot, pickQual)}
                    </button>
                  </div>

                  <button
                    type="button"
                    className="fk-primary-btn"
                    disabled={draftChords.length === 0}
                    onClick={handleSaveDraft}
                  >
                    Save Progression
                  </button>
                </div>
              ) : null}

              <div className="fk-prog-list">
                {progressions.map(function (prog) {
                  var isPlaying = playingProgId === prog.id;
                  return (
                    <div key={prog.id} className={'fk-prog-card' + (isPlaying ? ' is-playing' : '')}>
                      <div className="fk-prog-card-top">
                        <button
                          type="button"
                          className={'fk-take-play-btn' + (isPlaying ? ' is-playing' : '')}
                          onClick={function () {
                            if (isPlaying) onStopProgression();
                            else onPlayProgression(prog);
                          }}
                          aria-label={isPlaying ? 'Stop ' + prog.name : 'Play ' + prog.name}
                        >
                          {isPlaying ? <Square size={14} /> : <Play size={15} />}
                        </button>
                        <div className="fk-prog-title-wrap">
                          <div className="fk-prog-name">{prog.name}</div>
                          <div className="fk-prog-seq">
                            {prog.chords.map(function (ch, ci) {
                              var isStepNow = isPlaying && playingProgStep === ci;
                              return (
                                <span
                                  key={ci}
                                  className={'fk-prog-chord-text' + (isStepNow ? ' is-now' : '')}
                                >
                                  {formatChordSymbol(ch.rootPc, ch.quality)}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="fk-take-del-btn"
                          onClick={function () {
                            onDeleteProgression(prog.id);
                          }}
                          aria-label={'Delete ' + prog.name}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div>
              <p className="fk-modal-subtitle fk-tuner-intro">
                Tap any pitch below to play a steady offline reference tone. Tap again to stop.
              </p>

              <div className="fk-tuner-section">
                <span className="fk-setting-label">Concert Pitch</span>
                <div className="fk-tuner-grid">
                  {[
                    { midi: 69, label: 'A4' },
                    { midi: 60, label: 'C4' },
                  ].map(function (item) {
                    var on = activeTunerMidi === item.midi;
                    return (
                      <button
                        key={item.midi}
                        type="button"
                        className={'fk-tuner-btn' + (on ? ' is-active' : '')}
                        onClick={function () {
                          onToggleTunerTone(item.midi);
                        }}
                      >
                        <span className="fk-tuner-note">
                          <Volume2 size={14} />
                          <span>{item.label}</span>
                        </span>
                        <span className="fk-tuner-freq">
                          {midiToFrequency(item.midi).toFixed(1) + ' Hz'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="fk-tuner-section">
                <span className="fk-setting-label">{'Guitar — ' + guitarTuning.name}</span>
                <div className="fk-tuner-grid">
                  {guitarTuning.stringsLowToHigh.map(function (midi, idx) {
                    var on = activeTunerMidi === midi;
                    return (
                      <button
                        key={String(idx) + '_' + String(midi)}
                        type="button"
                        className={'fk-tuner-btn' + (on ? ' is-active' : '')}
                        onClick={function () {
                          onToggleTunerTone(midi);
                        }}
                      >
                        <span className="fk-tuner-note">
                          <span className="fk-tuner-str-num">{String(6 - idx)}</span>
                          <span>{midiToNoteName(midi)}</span>
                        </span>
                        <span className="fk-tuner-freq">
                          {midiToFrequency(midi).toFixed(1) + ' Hz'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="fk-tuner-section">
                <span className="fk-setting-label">{'Bass — ' + bassTuning.name}</span>
                <div className="fk-tuner-grid">
                  {bassTuning.stringsLowToHigh.map(function (midi, idx) {
                    var on = activeTunerMidi === midi;
                    return (
                      <button
                        key={String(idx) + '_' + String(midi)}
                        type="button"
                        className={'fk-tuner-btn' + (on ? ' is-active' : '')}
                        onClick={function () {
                          onToggleTunerTone(midi);
                        }}
                      >
                        <span className="fk-tuner-note">
                          <span className="fk-tuner-str-num">{String(4 - idx)}</span>
                          <span>{midiToNoteName(midi)}</span>
                        </span>
                        <span className="fk-tuner-freq">
                          {midiToFrequency(midi).toFixed(1) + ' Hz'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
