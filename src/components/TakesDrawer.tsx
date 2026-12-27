import React, { useRef, useState } from 'react';
import { Download, Play, Repeat, Square, Trash2, Upload, X } from 'lucide-react';
import { SavedTake } from '../types';

interface TakesDrawerProps {
  open: boolean;
  takes: SavedTake[];
  playingTakeId: string | null;
  loopEnabled: boolean;
  onClose: () => void;
  onPlayTake: (take: SavedTake) => void;
  onStopPlayback: () => void;
  onToggleLoop: () => void;
  onDeleteTake: (id: string) => void;
  onRenameTake: (id: string, newName: string) => void;
  onExportTakes: () => void;
  onImportTakesJson: (rawJson: string) => void;
}

function formatDuration(ms: number): string {
  var totalSec = Math.max(0.1, ms / 1000);
  if (totalSec < 60) return totalSec.toFixed(1) + 's';
  var m = Math.floor(totalSec / 60);
  var s = Math.floor(totalSec % 60);
  return String(m) + ':' + (s < 10 ? '0' + String(s) : String(s));
}

function instrumentLabel(inst: string): string {
  if (inst === 'piano') return 'Piano';
  if (inst === 'guitar') return 'Guitar';
  if (inst === 'drums') return 'Drums';
  return 'Bass';
}

export const TakesDrawer: React.FC<TakesDrawerProps> = function (props) {
  var open = props.open;
  var takes = props.takes;
  var playingTakeId = props.playingTakeId;
  var loopEnabled = props.loopEnabled;
  var onClose = props.onClose;
  var onPlayTake = props.onPlayTake;
  var onStopPlayback = props.onStopPlayback;
  var onToggleLoop = props.onToggleLoop;
  var onDeleteTake = props.onDeleteTake;
  var onRenameTake = props.onRenameTake;
  var onExportTakes = props.onExportTakes;
  var onImportTakesJson = props.onImportTakesJson;

  var _editingId = useState<string | null>(null);
  var editingId = _editingId[0];
  var setEditingId = _editingId[1];

  var _draftName = useState('');
  var draftName = _draftName[0];
  var setDraftName = _draftName[1];

  var fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  return (
    <div
      className="fk-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Saved recordings"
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
            <h2 className="fk-modal-title">Saved Recordings</h2>
            <p className="fk-modal-subtitle">
              {String(takes.length) + ' ' + (takes.length === 1 ? 'take' : 'takes') + ' stored locally on this device'}
            </p>
          </div>
          <div className="fk-modal-header-actions">
            <button
              type="button"
              className={'fk-icon-toggle' + (loopEnabled ? ' is-active' : '')}
              onClick={onToggleLoop}
              aria-label="Toggle playback loop"
              title="Loop playback"
            >
              <Repeat size={16} />
              <span className="fk-btn-label">Loop</span>
            </button>
            <button
              type="button"
              className="fk-close-btn"
              onClick={onClose}
              aria-label="Close recordings"
            >
              <X size={19} />
            </button>
          </div>
        </div>

        <div className="fk-modal-body">
          <div className="fk-io-bar">
            <button
              type="button"
              className="fk-util-btn"
              disabled={takes.length === 0}
              onClick={onExportTakes}
            >
              <Download size={14} />
              <span className="fk-btn-label-always">Export JSON</span>
            </button>
            <button
              type="button"
              className="fk-util-btn"
              onClick={function () {
                if (fileInputRef.current) fileInputRef.current.click();
              }}
            >
              <Upload size={14} />
              <span className="fk-btn-label-always">Import JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="fk-hidden-input"
              onChange={function (e) {
                var files = e.target.files;
                if (!files || files.length === 0) return;
                var reader = new FileReader();
                reader.onload = function () {
                  if (typeof reader.result === 'string') {
                    onImportTakesJson(reader.result);
                  }
                };
                reader.readAsText(files[0]);
                e.target.value = '';
              }}
            />
          </div>

          {takes.length === 0 ? (
            <div className="fk-empty-state">
              <p className="fk-empty-title">No recordings yet</p>
              <p className="fk-empty-desc">
                Tap Record in the control bar, play any notes on the piano, guitar, bass, or drums, then stop to save your take offline.
              </p>
            </div>
          ) : (
            <div className="fk-takes-list">
              {takes.map(function (take) {
                var isPlaying = playingTakeId === take.id;
                var isEditing = editingId === take.id;

                return (
                  <div key={take.id} className={'fk-take-row' + (isPlaying ? ' is-playing' : '')}>
                    <button
                      type="button"
                      className={'fk-take-play-btn' + (isPlaying ? ' is-playing' : '')}
                      onClick={function () {
                        if (isPlaying) onStopPlayback();
                        else onPlayTake(take);
                      }}
                      aria-label={isPlaying ? 'Stop ' + take.name : 'Play ' + take.name}
                    >
                      {isPlaying ? <Square size={15} /> : <Play size={16} />}
                    </button>

                    <div className="fk-take-info">
                      {isEditing ? (
                        <form
                          className="fk-rename-form"
                          onSubmit={function (e) {
                            e.preventDefault();
                            var trimmed = draftName.trim();
                            if (trimmed.length > 0) {
                              onRenameTake(take.id, trimmed);
                            }
                            setEditingId(null);
                          }}
                        >
                          <input
                            type="text"
                            className="fk-rename-input"
                            value={draftName}
                            maxLength={40}
                            autoFocus
                            onChange={function (e) {
                              setDraftName(e.target.value);
                            }}
                            onBlur={function () {
                              var trimmed = draftName.trim();
                              if (trimmed.length > 0) onRenameTake(take.id, trimmed);
                              setEditingId(null);
                            }}
                          />
                        </form>
                      ) : (
                        <button
                          type="button"
                          className="fk-take-name-btn"
                          onClick={function () {
                            setEditingId(take.id);
                            setDraftName(take.name);
                          }}
                          title="Tap to rename"
                        >
                          {take.name}
                        </button>
                      )}
                      <div className="fk-take-meta">
                        <span>{instrumentLabel(take.instrument)}</span>
                        <span>{' · '}</span>
                        <span>{formatDuration(take.durationMs)}</span>
                        <span>{' · '}</span>
                        <span>{String(take.events.length) + ' notes'}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="fk-take-del-btn"
                      onClick={function () {
                        onDeleteTake(take.id);
                      }}
                      aria-label={'Delete ' + take.name}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
