import React, { useEffect, useRef, useState } from 'react';
import { Play, Square, RotateCcw } from 'lucide-react';
import { DrumKit, DrumPadId, DrumPattern } from '../types';

interface DrumKitViewProps {
  kit: DrumKit;
  pattern: DrumPattern;
  isLoopPlaying: boolean;
  currentStep: number;
  bpm: number;
  onHitPad: (pad: DrumPadId, velocity: number) => void;
  onToggleStep: (pad: DrumPadId, stepIndex: number) => void;
  onToggleLoop: () => void;
  onLoadPreset: (presetId: string) => void;
}

interface PadDef {
  id: DrumPadId;
  label: string;
  keyHint: string;
  accent?: boolean;
}

var DRUM_PADS: PadDef[] = [
  { id: 'crash', label: 'Crash', keyHint: 'Q' },
  { id: 'hightom', label: 'High Tom', keyHint: 'W' },
  { id: 'lowtom', label: 'Low Tom', keyHint: 'E' },
  { id: 'clap', label: 'Clap', keyHint: 'R' },
  { id: 'kick', label: 'Kick', keyHint: 'A', accent: true },
  { id: 'snare', label: 'Snare', keyHint: 'S', accent: true },
  { id: 'hihat', label: 'Hi-Hat', keyHint: 'D' },
  { id: 'openhat', label: 'Open Hat', keyHint: 'F' },
];

var SEQ_TRACKS: { id: DrumPadId; label: string }[] = [
  { id: 'kick', label: 'Kick' },
  { id: 'snare', label: 'Snare' },
  { id: 'hihat', label: 'Hat' },
  { id: 'openhat', label: 'Open' },
];

var KEY_TO_PAD: { [code: string]: DrumPadId } = {
  KeyQ: 'crash',
  KeyW: 'hightom',
  KeyE: 'lowtom',
  KeyR: 'clap',
  KeyA: 'kick',
  KeyS: 'snare',
  KeyD: 'hihat',
  KeyF: 'openhat',
};

function renderDrumIcon(pad: DrumPadId, size: number) {
  var common = {
    width: size,
    height: size,
    viewBox: '0 0 48 48',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.3,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'fk-drum-svg',
    'aria-hidden': true,
  };

  if (pad === 'kick') {
    return (
      <svg {...common}>
        <circle cx="24" cy="23" r="15" />
        <circle cx="24" cy="23" r="11" strokeOpacity="0.45" />
        <circle cx="29" cy="28" r="2.6" fill="currentColor" stroke="none" />
        <line x1="12" y1="35" x2="7" y2="41" />
        <line x1="36" y1="35" x2="41" y2="41" />
        <line x1="24" y1="38" x2="24" y2="42" />
        <line x1="20" y1="42" x2="28" y2="42" />
      </svg>
    );
  }

  if (pad === 'snare') {
    return (
      <svg {...common}>
        <ellipse cx="24" cy="17" rx="16" ry="5.5" />
        <path d="M8 17v11c0 3 7.2 5.5 16 5.5s16-2.5 16-5.5V17" />
        <line x1="13" y1="21.2" x2="13" y2="30.8" strokeOpacity="0.65" />
        <line x1="24" y1="22.5" x2="24" y2="33.5" strokeOpacity="0.65" />
        <line x1="35" y1="21.2" x2="35" y2="30.8" strokeOpacity="0.65" />
        <line x1="24" y1="33.5" x2="24" y2="41" />
        <line x1="16" y1="37" x2="32" y2="37" strokeOpacity="0.55" />
      </svg>
    );
  }

  if (pad === 'hihat') {
    return (
      <svg {...common}>
        <line x1="24" y1="8" x2="24" y2="42" />
        <rect x="21.5" y="13" width="5" height="3" rx="1" fill="currentColor" stroke="none" />
        <path d="M8 23q16-5 32 0" />
        <path d="M8 24.5q16 5 32 0" />
        <line x1="17" y1="42" x2="31" y2="42" />
      </svg>
    );
  }

  if (pad === 'openhat') {
    return (
      <svg {...common}>
        <line x1="24" y1="7" x2="24" y2="42" />
        <rect x="21.5" y="10" width="5" height="3" rx="1" fill="currentColor" stroke="none" />
        <path d="M9 19q15-5.5 30 0" />
        <path d="M9 27q15 5.5 30 0" />
        <path d="M6 21l-2-1" strokeOpacity="0.6" />
        <path d="M42 21l2-1" strokeOpacity="0.6" />
        <path d="M6 26l-2 1" strokeOpacity="0.6" />
        <path d="M42 26l2 1" strokeOpacity="0.6" />
        <line x1="17" y1="42" x2="31" y2="42" />
      </svg>
    );
  }

  if (pad === 'lowtom') {
    return (
      <svg {...common}>
        <ellipse cx="24" cy="12" rx="13" ry="4.5" />
        <path d="M11 12v18c0 2.5 5.8 4.5 13 4.5s13-2 13-4.5V12" />
        <line x1="15" y1="16" x2="15" y2="32.5" strokeOpacity="0.5" />
        <line x1="33" y1="16" x2="33" y2="32.5" strokeOpacity="0.5" />
        <line x1="13" y1="32" x2="9" y2="42" />
        <line x1="35" y1="32" x2="39" y2="42" />
        <line x1="24" y1="34.5" x2="24" y2="42" />
      </svg>
    );
  }

  if (pad === 'hightom') {
    return (
      <svg {...common}>
        <ellipse cx="23" cy="16" rx="12" ry="4.2" transform="rotate(-10 23 16)" />
        <path d="M11.4 18.2l2.1 11.8c.4 2.3 5.8 3.2 12.1 2.1s11-3.9 10.6-6.2l-2.1-11.8" />
        <line x1="35" y1="22" x2="41" y2="21" />
        <line x1="41" y1="21" x2="41" y2="38" />
        <line x1="36" y1="38" x2="43" y2="38" />
      </svg>
    );
  }

  if (pad === 'clap') {
    return (
      <svg {...common}>
        <path d="M17 31l-4-9c-.6-1.4.2-3 1.6-3.3 1.2-.3 2.4.4 2.9 1.5l1.6 3.5" />
        <path d="M19.2 24l-2.6-9.5c-.4-1.4.5-2.8 1.9-3.1 1.3-.3 2.6.5 3 1.8l2.2 7.5" />
        <path d="M23.5 21l-1-8.5c-.2-1.4.8-2.7 2.2-2.8 1.4-.2 2.6.8 2.8 2.2l1.4 10" />
        <path d="M17 31c2.5 5.5 7.5 8 13.2 6.8 4.2-.9 6.6-4.2 6.8-8.8l.4-7.5c.1-1.5-1-2.8-2.5-2.8-1.4 0-2.6 1-2.8 2.4L31 26" />
        <line x1="11" y1="12" x2="8" y2="8" strokeOpacity="0.65" />
        <line x1="17" y1="7" x2="16" y2="4" strokeOpacity="0.65" />
        <line x1="36" y1="11" x2="40" y2="8" strokeOpacity="0.65" />
      </svg>
    );
  }

  // crash cymbal
  return (
    <svg {...common}>
      <path d="M7 21l33-9" />
      <ellipse cx="23.5" cy="16.5" rx="16.5" ry="4" transform="rotate(-15 23.5 16.5)" />
      <line x1="25" y1="18" x2="25" y2="42" />
      <line x1="25" y1="34" x2="15" y2="42" />
      <line x1="25" y1="34" x2="35" y2="42" />
      <path d="M10 11c2-2 5-3.2 8-3.5" strokeOpacity="0.55" />
      <path d="M35 20c-1.8 1.8-4.2 3-7 3.6" strokeOpacity="0.55" />
    </svg>
  );
}

export const DrumKitView: React.FC<DrumKitViewProps> = React.memo(function DrumKitView(props) {
  var pattern = props.pattern;
  var isLoopPlaying = props.isLoopPlaying;
  var currentStep = props.currentStep;
  var bpm = props.bpm;
  var onHitPad = props.onHitPad;
  var onToggleStep = props.onToggleStep;
  var onToggleLoop = props.onToggleLoop;
  var onLoadPreset = props.onLoadPreset;

  var _hitTicks = useState<{ [pad: string]: number }>({});
  var hitTicks = _hitTicks[0];
  var setHitTicks = _hitTicks[1];

  var _activePads = useState<{ [pad: string]: boolean }>({});
  var activePads = _activePads[0];
  var setActivePads = _activePads[1];

  var hitTimersRef = useRef<{ [pad: string]: number }>({});
  var onHitRef = useRef(onHitPad);
  onHitRef.current = onHitPad;

  var triggerVisual = function (pad: DrumPadId) {
    setActivePads(function (prev) {
      var next: { [p: string]: boolean } = {};
      var ks = Object.keys(prev);
      for (var i = 0; i < ks.length; i++) next[ks[i]] = prev[ks[i]];
      next[pad] = true;
      return next;
    });
    setHitTicks(function (prev) {
      var next: { [p: string]: number } = {};
      var ks = Object.keys(prev);
      for (var i = 0; i < ks.length; i++) next[ks[i]] = prev[ks[i]];
      next[pad] = (prev[pad] || 0) + 1;
      return next;
    });
    if (hitTimersRef.current[pad]) {
      window.clearTimeout(hitTimersRef.current[pad]);
    }
    hitTimersRef.current[pad] = window.setTimeout(function () {
      setActivePads(function (prev) {
        var next: { [p: string]: boolean } = {};
        var ks = Object.keys(prev);
        for (var i = 0; i < ks.length; i++) {
          if (ks[i] !== pad) next[ks[i]] = prev[ks[i]];
        }
        return next;
      });
    }, 150);
  };

  useEffect(function () {
    return function () {
      var ks = Object.keys(hitTimersRef.current);
      for (var i = 0; i < ks.length; i++) {
        window.clearTimeout(hitTimersRef.current[ks[i]]);
      }
    };
  }, []);

  // Desktop keyboard support Q/W/E/R/A/S/D/F
  useEffect(function () {
    var onKeyDown = function (e: KeyboardEvent) {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      var target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      var pad = KEY_TO_PAD[e.code];
      if (!pad) return;
      triggerVisual(pad);
      onHitRef.current(pad, 0.92);
    };
    window.addEventListener('keydown', onKeyDown);
    return function () {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  var padGridRef = useRef<HTMLDivElement | null>(null);

  // Native non-passive touchstart for zero-latency multi-touch drumming on iOS 12.5.8
  useEffect(function () {
    const gridEl = padGridRef.current;
    if (!gridEl) return;

    var onTouchStart = function (e: TouchEvent) {
      var touches = e.changedTouches;
      var handled = false;
      for (var i = 0; i < touches.length; i++) {
        var t = touches[i];
        var el = document.elementFromPoint(t.clientX, t.clientY);
        var node: Element | null = el;
        while (node && node !== gridEl) {
          var padAttr = node.getAttribute('data-pad');
          if (padAttr) {
            handled = true;
            var pid = padAttr as DrumPadId;
            triggerVisual(pid);
            onHitRef.current(pid, 0.94);
            break;
          }
          node = node.parentElement;
        }
      }
      if (handled) e.preventDefault();
    };

    gridEl.addEventListener('touchstart', onTouchStart, { passive: false });
    return function () {
      gridEl.removeEventListener('touchstart', onTouchStart);
    };
  }, []);

  var stepIndices: number[] = [];
  for (var s = 0; s < 16; s++) stepIndices.push(s);

  return (
    <div className="fk-drum-module">
      {/* 8-Pad Touch Grid (Explicit 2×4 rows for iOS 12.5.8 Safari) */}
      <div className="fk-drum-pads" ref={padGridRef} role="group" aria-label="Touch drum pads">
        <div className="fk-drum-row fk-drum-row-top">
          {DRUM_PADS.slice(0, 4).map(function (pad, idx) {
            var isHit = Boolean(activePads[pad.id]);
            var tick = hitTicks[pad.id] || 0;
            return (
              <div key={pad.id} className="fk-drum-slot" style={{ left: String(idx * 25) + '%' }}>
                <button
                  type="button"
                  data-pad={pad.id}
                  className={
                    'fk-drum-pad' +
                    (pad.accent ? ' is-accent-pad' : '') +
                    (isHit ? ' is-hit' : '')
                  }
                  onMouseDown={function (e) {
                    e.preventDefault();
                    triggerVisual(pad.id);
                    onHitPad(pad.id, 0.92);
                  }}
                >
                  {isHit ? <span key={tick} className="fk-pad-flash" aria-hidden="true" /> : null}
                  <span className="fk-pad-icon-wrap">{renderDrumIcon(pad.id, 46)}</span>
                  <span className="fk-pad-label">{pad.label}</span>
                  <span className="fk-pad-key">{pad.keyHint}</span>
                </button>
              </div>
            );
          })}
        </div>
        <div className="fk-drum-row fk-drum-row-bottom">
          {DRUM_PADS.slice(4, 8).map(function (pad, idx) {
            var isHit = Boolean(activePads[pad.id]);
            var tick = hitTicks[pad.id] || 0;
            return (
              <div key={pad.id} className="fk-drum-slot" style={{ left: String(idx * 25) + '%' }}>
                <button
                  type="button"
                  data-pad={pad.id}
                  className={
                    'fk-drum-pad' +
                    (pad.accent ? ' is-accent-pad' : '') +
                    (isHit ? ' is-hit' : '')
                  }
                  onMouseDown={function (e) {
                    e.preventDefault();
                    triggerVisual(pad.id);
                    onHitPad(pad.id, 0.92);
                  }}
                >
                  {isHit ? <span key={tick} className="fk-pad-flash" aria-hidden="true" /> : null}
                  <span className="fk-pad-icon-wrap">{renderDrumIcon(pad.id, 46)}</span>
                  <span className="fk-pad-label">{pad.label}</span>
                  <span className="fk-pad-key">{pad.keyHint}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 16-Step Rhythm Looper */}
      <div className="fk-seq-shell">
        <div className="fk-seq-toolbar">
          <div className="fk-seq-left">
            <button
              type="button"
              className={'fk-seq-play-btn' + (isLoopPlaying ? ' is-playing' : '')}
              onClick={onToggleLoop}
            >
              {isLoopPlaying ? <Square size={12} /> : <Play size={13} />}
              <span>{isLoopPlaying ? 'Stop Loop' : 'Play Loop'}</span>
            </button>
            <span className="fk-seq-bpm">{String(bpm) + ' BPM'}</span>
          </div>

          <div className="fk-seq-presets">
            {['rock', 'pop', 'funk', 'lofi'].map(function (preset) {
              var label = preset === 'lofi' ? 'Lo-Fi' : preset.charAt(0).toUpperCase() + preset.slice(1);
              return (
                <button
                  key={preset}
                  type="button"
                  className="fk-seq-preset-btn"
                  onClick={function () {
                    onLoadPreset(preset);
                  }}
                >
                  {label}
                </button>
              );
            })}
            <button
              type="button"
              className="fk-seq-preset-btn fk-seq-clear-btn"
              onClick={function () {
                onLoadPreset('clear');
              }}
              aria-label="Clear drum pattern"
              title="Clear pattern"
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </div>

        <div className="fk-seq-scroll">
          <div className="fk-seq-grid">
            {SEQ_TRACKS.map(function (track) {
              var rowSteps = pattern.steps[track.id] || [];
              return (
                <div key={track.id} className="fk-seq-row">
                  <button
                    type="button"
                    className="fk-seq-track-btn"
                    onClick={function () {
                      triggerVisual(track.id);
                      onHitPad(track.id, 0.9);
                    }}
                  >
                    <span className="fk-seq-track-icon">{renderDrumIcon(track.id, 15)}</span>
                    <span>{track.label}</span>
                  </button>
                  <div className="fk-seq-steps">
                    {stepIndices.map(function (stepIdx) {
                      var active = Boolean(rowSteps[stepIdx]);
                      var isNow = isLoopPlaying && currentStep === stepIdx;
                      var isBeatStart = stepIdx % 4 === 0;
                      return (
                        <button
                          key={stepIdx}
                          type="button"
                          className={
                            'fk-seq-cell' +
                            (active ? ' is-on' : '') +
                            (isNow ? ' is-now' : '') +
                            (isBeatStart ? ' is-beat-start' : '')
                          }
                          onClick={function () {
                            onToggleStep(track.id, stepIdx);
                          }}
                          aria-label={track.label + ' step ' + String(stepIdx + 1)}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
});
