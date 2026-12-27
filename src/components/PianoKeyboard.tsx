import React, { useEffect, useMemo, useRef, useState } from 'react';
import { buildPianoKeys, getScaleNoteStatus, KEYBOARD_OFFSETS } from '../lib/music';

interface PianoKeyboardProps {
  startOctave: number;
  whiteKeyCount: number;
  showLabels: boolean;
  holdMode: boolean;
  scaleRoot: number;
  scaleId: string;
  externalActiveMidis: number[];
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
}

export const PianoKeyboard: React.FC<PianoKeyboardProps> = React.memo(function PianoKeyboard(props) {
  var startOctave = props.startOctave;
  var whiteKeyCount = props.whiteKeyCount;
  var showLabels = props.showLabels;
  var holdMode = props.holdMode;
  var scaleRoot = props.scaleRoot;
  var scaleId = props.scaleId;
  var externalActiveMidis = props.externalActiveMidis;
  var onNoteOn = props.onNoteOn;
  var onNoteOff = props.onNoteOff;

  var containerRef = useRef<HTMLDivElement | null>(null);
  var touchMapRef = useRef<{ [id: number]: number }>({});
  var mouseMidiRef = useRef<number | null>(null);
  var isMouseDownRef = useRef(false);
  var callbacksRef = useRef({ onNoteOn: onNoteOn, onNoteOff: onNoteOff, startOctave: startOctave });
  callbacksRef.current = { onNoteOn: onNoteOn, onNoteOff: onNoteOff, startOctave: startOctave };
  var rectRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null);

  var _activeState = useState<{ [midi: number]: boolean }>({});
  var activeMap = _activeState[0];
  var setActiveMap = _activeState[1];

  var _pressedTick = useState<{ [midi: number]: number }>({});
  var pulseMap = _pressedTick[0];
  var setPulseMap = _pressedTick[1];

  var keys = useMemo(
    function () {
      return buildPianoKeys(startOctave, whiteKeyCount);
    },
    [startOctave, whiteKeyCount]
  );

  var whiteKeys = useMemo(
    function () {
      return keys.filter(function (k) {
        return !k.isBlack;
      });
    },
    [keys]
  );

  var blackKeys = useMemo(
    function () {
      return keys.filter(function (k) {
        return k.isBlack;
      });
    },
    [keys]
  );

  var layoutRef = useRef({ whiteKeys: whiteKeys, blackKeys: blackKeys });
  layoutRef.current = { whiteKeys: whiteKeys, blackKeys: blackKeys };

  var setKeyVisual = function (midi: number, down: boolean) {
    setActiveMap(function (prev) {
      var next: { [m: number]: boolean } = {};
      var ks = Object.keys(prev);
      for (var i = 0; i < ks.length; i++) {
        next[Number(ks[i])] = prev[Number(ks[i])];
      }
      if (down) {
        next[midi] = true;
      } else {
        delete next[midi];
      }
      return next;
    });
    if (down) {
      setPulseMap(function (prev) {
        var next: { [m: number]: number } = {};
        var ks = Object.keys(prev);
        for (var i = 0; i < ks.length; i++) {
          next[Number(ks[i])] = prev[Number(ks[i])];
        }
        next[midi] = (prev[midi] || 0) + 1;
        return next;
      });
    }
  };

  var refreshRect = function () {
    var el = containerRef.current;
    if (!el) return null;
    var r = el.getBoundingClientRect();
    rectRef.current = { left: r.left, top: r.top, width: r.width, height: r.height };
    return rectRef.current;
  };

  // Pure-geometry hit-test: avoids expensive document.elementFromPoint() on iOS 12 touchmove
  var findMidiAtPoint = function (clientX: number, clientY: number): number | null {
    var rect = rectRef.current || refreshRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    var x = clientX - rect.left;
    var y = clientY - rect.top;
    if (x < 0 || x > rect.width || y < 0 || y > rect.height) return null;

    var whites = layoutRef.current.whiteKeys;
    var blacks = layoutRef.current.blackKeys;
    var whiteCount = Math.max(1, whites.length);
    var relX = (x / rect.width) * 100;
    var relY = y / rect.height;
    var whiteWidthPct = 100 / whiteCount;

    if (relY <= 0.61) {
      var blackWidthPct = whiteWidthPct * 0.62;
      for (var b = 0; b < blacks.length; b++) {
        var bk = blacks[b];
        var leftPct = (bk.whiteIndex + 1) * whiteWidthPct - blackWidthPct / 2;
        if (relX >= leftPct && relX <= leftPct + blackWidthPct) {
          return bk.midi;
        }
      }
    }

    var wIdx = Math.min(whiteCount - 1, Math.max(0, Math.floor((x / rect.width) * whiteCount)));
    return whites[wIdx] ? whites[wIdx].midi : null;
  };

  var getVelocityFromPoint = function (clientY: number): number {
    var rect = rectRef.current;
    if (!rect || rect.height <= 0) return 0.85;
    var ratio = (clientY - rect.top) / rect.height;
    return Math.max(0.45, Math.min(1, 0.52 + ratio * 0.52));
  };

  // Native non-passive touch listeners so iOS 12.5.8 never scrolls or delays taps
  useEffect(function () {
    const el = containerRef.current;
    if (!el) return;

    var handleTouchStart = function (e: TouchEvent) {
      e.preventDefault();
      refreshRect();
      var touches = e.changedTouches;
      for (var i = 0; i < touches.length; i++) {
        var t = touches[i];
        var midi = findMidiAtPoint(t.clientX, t.clientY);
        if (midi !== null) {
          var prev = touchMapRef.current[t.identifier];
          if (typeof prev === 'number' && prev !== midi) {
            setKeyVisual(prev, false);
            callbacksRef.current.onNoteOff(prev);
          }
          touchMapRef.current[t.identifier] = midi;
          setKeyVisual(midi, true);
          callbacksRef.current.onNoteOn(midi, getVelocityFromPoint(t.clientY));
        }
      }
    };

    var handleTouchMove = function (e: TouchEvent) {
      e.preventDefault();
      var touches = e.changedTouches;
      for (var i = 0; i < touches.length; i++) {
        var t = touches[i];
        var midi = findMidiAtPoint(t.clientX, t.clientY);
        var prev = touchMapRef.current[t.identifier];
        if (midi !== null && midi !== prev) {
          if (typeof prev === 'number') {
            setKeyVisual(prev, false);
            callbacksRef.current.onNoteOff(prev);
          }
          touchMapRef.current[t.identifier] = midi;
          setKeyVisual(midi, true);
          callbacksRef.current.onNoteOn(midi, getVelocityFromPoint(t.clientY));
        } else if (midi === null && typeof prev === 'number') {
          delete touchMapRef.current[t.identifier];
          setKeyVisual(prev, false);
          callbacksRef.current.onNoteOff(prev);
        }
      }
    };

    var handleTouchEnd = function (e: TouchEvent) {
      e.preventDefault();
      var touches = e.changedTouches;
      for (var i = 0; i < touches.length; i++) {
        var t = touches[i];
        var prev = touchMapRef.current[t.identifier];
        if (typeof prev === 'number') {
          delete touchMapRef.current[t.identifier];
          // Only release visual if no other finger is holding the same note
          var stillHeld = false;
          var ids = Object.keys(touchMapRef.current);
          for (var j = 0; j < ids.length; j++) {
            if (touchMapRef.current[Number(ids[j])] === prev) {
              stillHeld = true;
              break;
            }
          }
          if (!stillHeld) {
            setKeyVisual(prev, false);
            callbacksRef.current.onNoteOff(prev);
          }
        }
      }
    };

    window.addEventListener('resize', refreshRect);
    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd, { passive: false });
    el.addEventListener('touchcancel', handleTouchEnd, { passive: false });

    return function () {
      window.removeEventListener('resize', refreshRect);
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
      el.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, []);

  // Desktop mouse support
  useEffect(function () {
    var handleWindowMouseUp = function () {
      if (isMouseDownRef.current) {
        isMouseDownRef.current = false;
        if (mouseMidiRef.current !== null) {
          var m = mouseMidiRef.current;
          mouseMidiRef.current = null;
          setKeyVisual(m, false);
          callbacksRef.current.onNoteOff(m);
        }
      }
    };
    window.addEventListener('mouseup', handleWindowMouseUp);
    return function () {
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, []);

  // Desktop QWERTY keyboard support
  useEffect(function () {
    var downCodes: { [code: string]: number } = {};
    var onKeyDown = function (e: KeyboardEvent) {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      var target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      var offset = KEYBOARD_OFFSETS[e.code];
      if (typeof offset !== 'number') return;
      var midi = (callbacksRef.current.startOctave + 1) * 12 + offset;
      downCodes[e.code] = midi;
      setKeyVisual(midi, true);
      callbacksRef.current.onNoteOn(midi, 0.85);
    };
    var onKeyUp = function (e: KeyboardEvent) {
      var midi = downCodes[e.code];
      if (typeof midi !== 'number') return;
      delete downCodes[e.code];
      setKeyVisual(midi, false);
      callbacksRef.current.onNoteOff(midi);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return function () {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  var handleMouseDown = function (midi: number, e: React.MouseEvent) {
    e.preventDefault();
    isMouseDownRef.current = true;
    mouseMidiRef.current = midi;
    setKeyVisual(midi, true);
    onNoteOn(midi, getVelocityFromPoint(e.clientY));
  };

  var handleMouseEnter = function (midi: number, e: React.MouseEvent) {
    if (!isMouseDownRef.current) return;
    if (mouseMidiRef.current === midi) return;
    if (mouseMidiRef.current !== null) {
      setKeyVisual(mouseMidiRef.current, false);
      onNoteOff(mouseMidiRef.current);
    }
    mouseMidiRef.current = midi;
    setKeyVisual(midi, true);
    onNoteOn(midi, getVelocityFromPoint(e.clientY));
  };

  var externalSet: { [midi: number]: boolean } = {};
  for (var eIdx = 0; eIdx < externalActiveMidis.length; eIdx++) {
    externalSet[externalActiveMidis[eIdx]] = true;
  }

  var whiteWidthPct = 100 / Math.max(1, whiteKeys.length);
  var blackWidthPct = whiteWidthPct * 0.62;

  return (
    <div className="fk-piano-shell">
      <div className="fk-piano-felt-bar" aria-hidden="true" />
      <div
        className="fk-piano-bed"
        ref={containerRef}
        role="application"
        aria-label="Touch-responsive piano keyboard"
      >
        <div className="fk-piano-whites">
          {whiteKeys.map(function (key) {
            var isActive = Boolean(activeMap[key.midi] || externalSet[key.midi]);
            var isC = key.pitchClass === 'C';
            var pulseKey = pulseMap[key.midi] || 0;
            var scaleStatus = getScaleNoteStatus(key.midi, scaleRoot, scaleId);
            return (
              <div
                key={key.midi}
                data-midi={key.midi}
                className={
                  'fk-white-key' +
                  (isActive ? ' is-active' : '') +
                  (isC ? ' is-c-key' : '')
                }
                style={{
                  left: String(key.whiteIndex * whiteWidthPct) + '%',
                  width: String(whiteWidthPct) + '%',
                }}
                onMouseDown={function (e) {
                  handleMouseDown(key.midi, e);
                }}
                onMouseEnter={function (e) {
                  handleMouseEnter(key.midi, e);
                }}
              >
                {isActive ? <span key={pulseKey} className="fk-key-glow" /> : null}
                {scaleStatus !== 'none' && !isActive ? (
                  <span
                    className={'fk-scale-dot' + (scaleStatus === 'root' ? ' is-root' : '')}
                    aria-hidden="true"
                  />
                ) : null}
                {showLabels ? (
                  <span className={'fk-white-label' + (isC ? ' is-c-label' : '')}>
                    {isC ? key.label : key.pitchClass}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>

        <div className="fk-piano-blacks">
          {blackKeys.map(function (key) {
            var isActive = Boolean(activeMap[key.midi] || externalSet[key.midi]);
            var leftPct = (key.whiteIndex + 1) * whiteWidthPct - blackWidthPct / 2;
            var pulseKey = pulseMap[key.midi] || 0;
            var scaleStatus = getScaleNoteStatus(key.midi, scaleRoot, scaleId);
            return (
              <div
                key={key.midi}
                data-midi={key.midi}
                className={'fk-black-key' + (isActive ? ' is-active' : '')}
                style={{
                  left: String(leftPct) + '%',
                  width: String(blackWidthPct) + '%',
                }}
                onMouseDown={function (e) {
                  e.stopPropagation();
                  handleMouseDown(key.midi, e);
                }}
                onMouseEnter={function (e) {
                  e.stopPropagation();
                  handleMouseEnter(key.midi, e);
                }}
              >
                {isActive ? <span key={pulseKey} className="fk-black-glow" /> : null}
                {scaleStatus !== 'none' && !isActive ? (
                  <span
                    className={'fk-scale-dot is-on-black' + (scaleStatus === 'root' ? ' is-root' : '')}
                    aria-hidden="true"
                  />
                ) : null}
                {showLabels && whiteKeyCount <= 14 ? (
                  <span className="fk-black-label">{key.pitchClass}</span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      {holdMode ? (
        <div className="fk-piano-hold-hint">Sustain hold active</div>
      ) : null}
    </div>
  );
});
