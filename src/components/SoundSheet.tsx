import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import { AppSettings } from '../types';
import { BASS_TUNINGS, GUITAR_TUNINGS, NOTE_NAMES, SCALE_OPTIONS } from '../lib/music';
import { getStorageSizeLabel } from '../lib/storage';

interface SoundSheetProps {
  open: boolean;
  settings: AppSettings;
  isOnline: boolean;
  swReady: boolean;
  onClose: () => void;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onResetDefaults: () => void;
}

export const SoundSheet: React.FC<SoundSheetProps> = function (props) {
  var open = props.open;
  var settings = props.settings;
  var isOnline = props.isOnline;
  var swReady = props.swReady;
  var onClose = props.onClose;
  var onUpdate = props.onUpdate;
  var onResetDefaults = props.onResetDefaults;

  if (!open) return null;

  var keyCounts = [10, 14, 18, 22];
  var fretCounts = [12, 15];

  return (
    <div
      className="fk-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Audio and instrument settings"
      onClick={onClose}
    >
      <div
        className="fk-modal-panel"
        onClick={function (e) {
          e.stopPropagation();
        }}
      >
        <div className="fk-modal-header">
          <div>
            <h2 className="fk-modal-title">Sound &amp; Instrument</h2>
            <p className="fk-modal-subtitle">All settings save automatically to this device</p>
          </div>
          <button
            type="button"
            className="fk-close-btn"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={19} />
          </button>
        </div>

        <div className="fk-modal-body">
          <div className="fk-setting-group">
            <div className="fk-setting-row">
              <div className="fk-setting-label-row">
                <label className="fk-setting-label" htmlFor="fk-reverb-range">Room Reverb</label>
                <span className="fk-setting-value">{Math.round((settings.reverb / 0.65) * 100)}%</span>
              </div>
              <input
                id="fk-reverb-range"
                type="range"
                min={0}
                max={65}
                step={1}
                value={Math.round(settings.reverb * 100)}
                className="fk-slider"
                onChange={function (e) {
                  onUpdate({ reverb: Number(e.target.value) / 100 });
                }}
              />
            </div>

            <div className="fk-setting-row">
              <div className="fk-setting-label-row">
                <label className="fk-setting-label" htmlFor="fk-sustain-range">Note Sustain</label>
                <span className="fk-setting-value">{Math.round(settings.sustain * 100)}%</span>
              </div>
              <input
                id="fk-sustain-range"
                type="range"
                min={35}
                max={190}
                step={5}
                value={Math.round(settings.sustain * 100)}
                className="fk-slider"
                onChange={function (e) {
                  onUpdate({ sustain: Number(e.target.value) / 100 });
                }}
              />
            </div>

            <div className="fk-setting-row">
              <div className="fk-setting-label-row">
                <label className="fk-setting-label" htmlFor="fk-bpm-range">Metronome Tempo</label>
                <span className="fk-setting-value">{String(settings.metronomeBpm) + ' BPM'}</span>
              </div>
              <input
                id="fk-bpm-range"
                type="range"
                min={40}
                max={200}
                step={2}
                value={settings.metronomeBpm}
                className="fk-slider"
                onChange={function (e) {
                  onUpdate({ metronomeBpm: Number(e.target.value) });
                }}
              />
            </div>
          </div>

          <div className="fk-setting-divider" />

          <div className="fk-setting-group">
            <div className="fk-setting-inline">
              <span className="fk-setting-label">Show Note Labels</span>
              <button
                type="button"
                className={'fk-seg-btn fk-toggle-pill' + (settings.showLabels ? ' is-active' : '')}
                onClick={function () {
                  onUpdate({ showLabels: !settings.showLabels });
                }}
              >
                {settings.showLabels ? 'On' : 'Off'}
              </button>
            </div>

            <div className="fk-setting-row">
              <span className="fk-setting-label">Scale Guide</span>
              <div className="fk-seg-group fk-seg-wrap">
                {SCALE_OPTIONS.map(function (sc) {
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      className={'fk-seg-btn' + (settings.scaleId === sc.id ? ' is-active' : '')}
                      onClick={function () {
                        onUpdate({ scaleId: sc.id });
                      }}
                    >
                      {sc.label}
                    </button>
                  );
                })}
              </div>
              {settings.scaleId !== 'none' ? (
                <div className="fk-root-picker" role="group" aria-label="Scale root note">
                  {NOTE_NAMES.map(function (noteName, idx) {
                    return (
                      <button
                        key={noteName}
                        type="button"
                        className={'fk-root-btn' + (settings.scaleRoot === idx ? ' is-active' : '')}
                        onClick={function () {
                          onUpdate({ scaleRoot: idx });
                        }}
                      >
                        {noteName}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            <div className="fk-setting-row">
              <span className="fk-setting-label">Piano White Keys</span>
              <div className="fk-seg-group">
                {keyCounts.map(function (count) {
                  return (
                    <button
                      key={count}
                      type="button"
                      className={'fk-seg-btn' + (settings.pianoKeyCount === count ? ' is-active' : '')}
                      onClick={function () {
                        onUpdate({ pianoKeyCount: count });
                      }}
                    >
                      {count}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="fk-setting-row">
              <span className="fk-setting-label">Guitar Tuning</span>
              <div className="fk-seg-group fk-seg-wrap">
                {GUITAR_TUNINGS.map(function (t) {
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={'fk-seg-btn' + (settings.guitarTuningId === t.id ? ' is-active' : '')}
                      onClick={function () {
                        onUpdate({ guitarTuningId: t.id });
                      }}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="fk-setting-row">
              <span className="fk-setting-label">Bass Tuning</span>
              <div className="fk-seg-group fk-seg-wrap">
                {BASS_TUNINGS.map(function (t) {
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={'fk-seg-btn' + (settings.bassTuningId === t.id ? ' is-active' : '')}
                      onClick={function () {
                        onUpdate({ bassTuningId: t.id });
                      }}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="fk-setting-inline">
              <span className="fk-setting-label">Fretboard Range</span>
              <div className="fk-seg-group">
                {fretCounts.map(function (fc) {
                  var isActive =
                    settings.instrument === 'bass'
                      ? settings.bassFrets === fc
                      : settings.guitarFrets === fc;
                  return (
                    <button
                      key={fc}
                      type="button"
                      className={'fk-seg-btn' + (isActive ? ' is-active' : '')}
                      onClick={function () {
                        onUpdate({ guitarFrets: fc, bassFrets: fc });
                      }}
                    >
                      {String(fc) + ' Frets'}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="fk-setting-divider" />

          <div className="fk-setting-footer">
            <div className="fk-offline-meta">
              <span>{isOnline ? 'Online' : 'Offline mode'}</span>
              <span>{' · '}</span>
              <span>{swReady ? 'Cached for offline use' : 'Local synthesis active'}</span>
              <span>{' · '}</span>
              <span>{'Saved: ' + getStorageSizeLabel()}</span>
            </div>
            <button type="button" className="fk-reset-btn" onClick={onResetDefaults}>
              <RotateCcw size={14} />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
