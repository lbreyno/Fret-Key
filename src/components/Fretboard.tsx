import React, { useEffect, useRef, useState } from 'react';
import {
  getScaleNoteStatus,
  GuitarChordShape,
  midiToNoteName,
  midiToPitchClass,
  StringTuning,
} from '../lib/music';

interface FretboardProps {
  mode: 'guitar' | 'bass';
  tuning: StringTuning;
  frets: number;
  chords: GuitarChordShape[];
  showLabels: boolean;
  scaleRoot: number;
  scaleId: string;
  externalActiveMidis: number[];
  onPluck: (midi: number, stringIndex: number, fret: number, velocity: number) => void;
}

interface StringAnimState {
  fret: number;
  midi: number;
  tick: number;
  expiresAt: number;
}

var SINGLE_DOTS: { [fret: number]: boolean } = { 3: true, 5: true, 7: true, 9: true, 15: true };

export const Fretboard: React.FC<FretboardProps> = React.memo(function Fretboard(props) {
  var mode = props.mode;
  var tuning = props.tuning;
  var frets = props.frets;
  var chords = props.chords;
  var showLabels = props.showLabels;
  var scaleRoot = props.scaleRoot;
  var scaleId = props.scaleId;
  var externalActiveMidis = props.externalActiveMidis;
  var onPluck = props.onPluck;

  var _selectedChord = useState<string | null>(null);
  var selectedChordName = _selectedChord[0];
  var setSelectedChordName = _selectedChord[1];

  var _stringStates = useState<{ [strIdx: number]: StringAnimState }>({});
  var stringStates = _stringStates[0];
  var setStringStates = _stringStates[1];

  var neckRef = useRef<HTMLDivElement | null>(null);
  var strumRef = useRef<HTMLDivElement | null>(null);
  var touchCellRef = useRef<{ [id: number]: string }>({});
  var strumTouchRef = useRef<{ [id: number]: number }>({});
  var isMouseNeckDownRef = useRef(false);
  var mouseCellRef = useRef<string | null>(null);
  var isMouseStrumDownRef = useRef(false);
  var mouseStrumIdxRef = useRef<number | null>(null);
  var strumTimersRef = useRef<number[]>([]);

  var stringCount = tuning.stringsLowToHigh.length;

  // Display order: highest-pitched string at top (standard guitar tab / fretboard orientation)
  var displayStrings: number[] = [];
  for (var si = stringCount - 1; si >= 0; si--) {
    displayStrings.push(si);
  }

  var activeChordObj: GuitarChordShape | null = null;
  if (selectedChordName) {
    for (var ci = 0; ci < chords.length; ci++) {
      if (chords[ci].name === selectedChordName) {
        activeChordObj = chords[ci];
        break;
      }
    }
  }

  var callbacksRef = useRef({
    onPluck: onPluck,
    tuning: tuning,
    activeChordObj: activeChordObj,
    stringCount: stringCount,
  });
  callbacksRef.current = {
    onPluck: onPluck,
    tuning: tuning,
    activeChordObj: activeChordObj,
    stringCount: stringCount,
  };

  var triggerStringVisual = function (stringIndex: number, fret: number, midi: number) {
    var now = Date.now();
    setStringStates(function (prev) {
      var next: { [k: number]: StringAnimState } = {};
      var ks = Object.keys(prev);
      for (var i = 0; i < ks.length; i++) {
        var idx = Number(ks[i]);
        if (prev[idx].expiresAt > now) {
          next[idx] = prev[idx];
        }
      }
      var prevTick = prev[stringIndex] ? prev[stringIndex].tick : 0;
      next[stringIndex] = {
        fret: fret,
        midi: midi,
        tick: prevTick + 1,
        expiresAt: now + 950,
      };
      return next;
    });
  };

  // Clear expired vibration states periodically without churning React state when idle
  useEffect(
    function () {
      var keys = Object.keys(stringStates);
      if (keys.length === 0) return;
      var timer = window.setTimeout(function () {
        var now = Date.now();
        setStringStates(function (prev) {
          var next: { [k: number]: StringAnimState } = {};
          var changed = false;
          var ks = Object.keys(prev);
          for (var i = 0; i < ks.length; i++) {
            var idx = Number(ks[i]);
            if (prev[idx].expiresAt > now) {
              next[idx] = prev[idx];
            } else {
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }, 980);
      return function () {
        window.clearTimeout(timer);
      };
    },
    [stringStates]
  );

  useEffect(function () {
    return function () {
      for (var i = 0; i < strumTimersRef.current.length; i++) {
        window.clearTimeout(strumTimersRef.current[i]);
      }
    };
  }, []);

  var pluckString = function (stringIndex: number, fret: number, velocity: number) {
    var openMidi = callbacksRef.current.tuning.stringsLowToHigh[stringIndex];
    var midi = openMidi + fret;
    triggerStringVisual(stringIndex, fret, midi);
    callbacksRef.current.onPluck(midi, stringIndex, fret, velocity);
  };

  var playChordStrum = function (shape: GuitarChordShape | null, direction: 'down' | 'up') {
    for (var t = 0; t < strumTimersRef.current.length; t++) {
      window.clearTimeout(strumTimersRef.current[t]);
    }
    strumTimersRef.current = [];

    var order: number[] = [];
    if (direction === 'down') {
      for (var i = 0; i < stringCount; i++) order.push(i);
    } else {
      for (var j = stringCount - 1; j >= 0; j--) order.push(j);
    }

    var delayStep = 0;
    for (var k = 0; k < order.length; k++) {
      (function (sIdx: number, step: number) {
        var fret = shape ? shape.frets[sIdx] : 0;
        if (typeof fret !== 'number' || fret < 0) return;
        var tid = window.setTimeout(function () {
          pluckString(sIdx, fret, 0.86);
        }, step * 28);
        strumTimersRef.current.push(tid);
      })(order[k], delayStep);
      var fCheck = shape ? shape.frets[order[k]] : 0;
      if (typeof fCheck === 'number' && fCheck >= 0) delayStep += 1;
    }
  };

  var getCellFromPoint = function (
    clientX: number,
    clientY: number
  ): { stringIndex: number; fret: number; key: string } | null {
    var el = document.elementFromPoint(clientX, clientY);
    if (!el) return null;
    var node: Element | null = el;
    while (node && node !== neckRef.current) {
      var sAttr = node.getAttribute('data-str');
      var fAttr = node.getAttribute('data-fret');
      if (sAttr !== null && fAttr !== null) {
        var si = parseInt(sAttr, 10);
        var fr = parseInt(fAttr, 10);
        if (!isNaN(si) && !isNaN(fr)) {
          return { stringIndex: si, fret: fr, key: String(si) + ':' + String(fr) };
        }
      }
      node = node.parentElement;
    }
    return null;
  };

  // Multi-touch fretboard listeners (passive: false so iOS 12 doesn't swallow taps)
  useEffect(function () {
    var neck = neckRef.current;
    if (!neck) return;
    const neckEl = neck;

    var onTouchStart = function (e: TouchEvent) {
      var touches = e.changedTouches;
      for (var i = 0; i < touches.length; i++) {
        var t = touches[i];
        var cell = getCellFromPoint(t.clientX, t.clientY);
        if (cell) {
          e.preventDefault();
          touchCellRef.current[t.identifier] = cell.key;
          pluckString(cell.stringIndex, cell.fret, 0.9);
        }
      }
    };

    var onTouchMove = function (e: TouchEvent) {
      var touches = e.changedTouches;
      for (var i = 0; i < touches.length; i++) {
        var t = touches[i];
        var cell = getCellFromPoint(t.clientX, t.clientY);
        if (cell && touchCellRef.current[t.identifier] !== cell.key) {
          e.preventDefault();
          touchCellRef.current[t.identifier] = cell.key;
          pluckString(cell.stringIndex, cell.fret, 0.78);
        }
      }
    };

    var onTouchEnd = function (e: TouchEvent) {
      var touches = e.changedTouches;
      for (var i = 0; i < touches.length; i++) {
        delete touchCellRef.current[touches[i].identifier];
      }
    };

    neckEl.addEventListener('touchstart', onTouchStart, { passive: false });
    neckEl.addEventListener('touchmove', onTouchMove, { passive: false });
    neckEl.addEventListener('touchend', onTouchEnd, { passive: false });
    neckEl.addEventListener('touchcancel', onTouchEnd, { passive: false });

    return function () {
      neckEl.removeEventListener('touchstart', onTouchStart);
      neckEl.removeEventListener('touchmove', onTouchMove);
      neckEl.removeEventListener('touchend', onTouchEnd);
      neckEl.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  // Multi-touch vertical Strum Strip on the right side
  useEffect(function () {
    var strum = strumRef.current;
    if (!strum) return;
    const strumEl = strum;

    var getStrumStringIdx = function (clientY: number): number | null {
      var rect = strumEl.getBoundingClientRect();
      if (rect.height <= 0) return null;
      var ratio = (clientY - rect.top) / rect.height;
      if (ratio < 0 || ratio > 1) return null;
      var total = callbacksRef.current.stringCount;
      // Top is highest pitched string (index total - 1), bottom is lowest (0)
      var row = Math.min(total - 1, Math.max(0, Math.floor(ratio * total)));
      return total - 1 - row;
    };

    var triggerStrumIdx = function (sIdx: number) {
      var shape = callbacksRef.current.activeChordObj;
      var fret = shape ? shape.frets[sIdx] : 0;
      if (typeof fret !== 'number' || fret < 0) return;
      pluckString(sIdx, fret, 0.88);
    };

    var onTouchStart = function (e: TouchEvent) {
      e.preventDefault();
      var touches = e.changedTouches;
      for (var i = 0; i < touches.length; i++) {
        var t = touches[i];
        var sIdx = getStrumStringIdx(t.clientY);
        if (sIdx !== null) {
          strumTouchRef.current[t.identifier] = sIdx;
          triggerStrumIdx(sIdx);
        }
      }
    };

    var onTouchMove = function (e: TouchEvent) {
      e.preventDefault();
      var touches = e.changedTouches;
      for (var i = 0; i < touches.length; i++) {
        var t = touches[i];
        var sIdx = getStrumStringIdx(t.clientY);
        if (sIdx !== null && strumTouchRef.current[t.identifier] !== sIdx) {
          strumTouchRef.current[t.identifier] = sIdx;
          triggerStrumIdx(sIdx);
        }
      }
    };

    var onTouchEnd = function (e: TouchEvent) {
      e.preventDefault();
      var touches = e.changedTouches;
      for (var i = 0; i < touches.length; i++) {
        delete strumTouchRef.current[touches[i].identifier];
      }
    };

    strumEl.addEventListener('touchstart', onTouchStart, { passive: false });
    strumEl.addEventListener('touchmove', onTouchMove, { passive: false });
    strumEl.addEventListener('touchend', onTouchEnd, { passive: false });
    strumEl.addEventListener('touchcancel', onTouchEnd, { passive: false });

    return function () {
      strumEl.removeEventListener('touchstart', onTouchStart);
      strumEl.removeEventListener('touchmove', onTouchMove);
      strumEl.removeEventListener('touchend', onTouchEnd);
      strumEl.removeEventListener('touchcancel', onTouchEnd);
    };
  }, []);

  useEffect(function () {
    var onUp = function () {
      isMouseNeckDownRef.current = false;
      mouseCellRef.current = null;
      isMouseStrumDownRef.current = false;
      mouseStrumIdxRef.current = null;
    };
    window.addEventListener('mouseup', onUp);
    return function () {
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  var fretIndices: number[] = [];
  for (var f = 1; f <= frets; f++) {
    fretIndices.push(f);
  }

  var externalMidiSet: { [m: number]: boolean } = {};
  for (var em = 0; em < externalActiveMidis.length; em++) {
    externalMidiSet[externalActiveMidis[em]] = true;
  }

  return (
    <div className="fk-fret-module">
      {/* Quick Chords / Patterns Strip */}
      <div className="fk-chord-bar" role="group" aria-label={mode === 'guitar' ? 'Chord voicings' : 'Bass shapes'}>
        <button
          type="button"
          className={'fk-chord-btn' + (selectedChordName === null ? ' is-selected' : '')}
          onClick={function () {
            setSelectedChordName(null);
          }}
        >
          Open
        </button>
        {chords.map(function (ch) {
          var isSel = selectedChordName === ch.name;
          return (
            <button
              key={ch.name}
              type="button"
              className={'fk-chord-btn' + (isSel ? ' is-selected' : '')}
              onClick={function () {
                setSelectedChordName(ch.name);
                playChordStrum(ch, 'down');
              }}
            >
              {ch.name}
            </button>
          );
        })}
        <button
          type="button"
          className="fk-chord-btn fk-strum-action-btn"
          onClick={function () {
            playChordStrum(activeChordObj, 'down');
          }}
        >
          Strum
        </button>
      </div>

      {/* Main Neck + Right Strum Strip */}
      <div className={'fk-neck-frame' + (mode === 'bass' ? ' is-bass-neck' : ' is-guitar-neck')}>
        <div className="fk-neck-scroll">
          <div
            className="fk-neck-board"
            ref={neckRef}
            role="application"
            aria-label={mode === 'guitar' ? 'Touch-responsive guitar fretboard' : 'Touch-responsive bass fretboard'}
          >
            {/* Fretboard Wood Base + Inlays */}
            <div className="fk-inlay-layer" aria-hidden="true">
              <div className="fk-inlay-open-spacer" />
              {fretIndices.map(function (fretNum) {
                var isDouble = fretNum === 12;
                var isSingle = Boolean(SINGLE_DOTS[fretNum]);
                return (
                  <div key={fretNum} className="fk-inlay-fret">
                    {isSingle ? <span className="fk-inlay-dot" /> : null}
                    {isDouble ? (
                      <div className="fk-inlay-double">
                        <span className="fk-inlay-dot" />
                        <span className="fk-inlay-dot" />
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {/* String Rows */}
            <div className="fk-string-rows">
              {displayStrings.map(function (stringIndex) {
                var openMidi = tuning.stringsLowToHigh[stringIndex];
                var stringLabel = tuning.labelsLowToHigh[stringIndex];
                var anim = stringStates[stringIndex];
                var chordFret = activeChordObj ? activeChordObj.frets[stringIndex] : null;
                // Thickest at stringIndex 0
                var thickness =
                  mode === 'bass'
                    ? 2.8 + (stringCount - 1 - stringIndex) * 1.15
                    : 1.2 + (stringCount - 1 - stringIndex) * 0.52;
                var isWound = mode === 'bass' || stringIndex <= 3;

                return (
                  <div key={stringIndex} className="fk-string-row">
                    {/* Continuous Physical String Wire */}
                    <div
                      key={anim ? anim.tick : 0}
                      className={
                        'fk-string-wire' +
                        (isWound ? ' is-wound' : ' is-plain') +
                        (anim ? ' is-vibrating' : '')
                      }
                      style={{ height: String(thickness) + 'px' }}
                      aria-hidden="true"
                    />

                    {/* Open String (Fret 0) */}
                    <div
                      className={
                        'fk-open-cell' +
                        (chordFret === -1 ? ' is-muted-string' : '') +
                        (chordFret === 0 ? ' is-chord-open' : '') +
                        (anim && anim.fret === 0 ? ' is-playing' : '')
                      }
                      data-str={stringIndex}
                      data-fret={0}
                      onMouseDown={function (e) {
                        e.preventDefault();
                        isMouseNeckDownRef.current = true;
                        mouseCellRef.current = String(stringIndex) + ':0';
                        pluckString(stringIndex, 0, 0.9);
                      }}
                      onMouseEnter={function () {
                        var ck = String(stringIndex) + ':0';
                        if (isMouseNeckDownRef.current && mouseCellRef.current !== ck) {
                          mouseCellRef.current = ck;
                          pluckString(stringIndex, 0, 0.8);
                        }
                      }}
                    >
                      <span className="fk-open-label">
                        {chordFret === -1 ? 'X' : stringLabel}
                      </span>
                    </div>

                    {/* Frets 1..N */}
                    {fretIndices.map(function (fretNum) {
                      var midi = openMidi + fretNum;
                      var isChordTarget = chordFret === fretNum;
                      var isPlaying = Boolean(anim && anim.fret === fretNum);
                      var isExternal = Boolean(externalMidiSet[midi]);
                      var scaleStatus = getScaleNoteStatus(midi, scaleRoot, scaleId);
                      var notePc = midiToPitchClass(midi);
                      var showDot = isPlaying || isChordTarget || isExternal || scaleStatus !== 'none';

                      return (
                        <div
                          key={fretNum}
                          className={'fk-fret-cell' + (isPlaying ? ' is-playing' : '')}
                          data-str={stringIndex}
                          data-fret={fretNum}
                          onMouseDown={function (e) {
                            e.preventDefault();
                            isMouseNeckDownRef.current = true;
                            mouseCellRef.current = String(stringIndex) + ':' + String(fretNum);
                            pluckString(stringIndex, fretNum, 0.9);
                          }}
                          onMouseEnter={function () {
                            var ck = String(stringIndex) + ':' + String(fretNum);
                            if (isMouseNeckDownRef.current && mouseCellRef.current !== ck) {
                              mouseCellRef.current = ck;
                              pluckString(stringIndex, fretNum, 0.78);
                            }
                          }}
                        >
                          {showDot ? (
                            <span
                              className={
                                'fk-fret-node' +
                                (isPlaying
                                  ? ' is-live'
                                  : isChordTarget
                                  ? ' is-chord'
                                  : isExternal
                                  ? ' is-ext'
                                  : scaleStatus === 'root'
                                  ? ' is-scale-root'
                                  : ' is-scale-in')
                              }
                            >
                              {isPlaying ? midiToNoteName(midi) : notePc}
                            </span>
                          ) : showLabels ? (
                            <span className="fk-fret-ghost-label">{notePc}</span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Fret Numbers Footer */}
            <div className="fk-fret-numbers" aria-hidden="true">
              <div className="fk-fret-num-open">0</div>
              {fretIndices.map(function (fretNum) {
                var highlight = Boolean(SINGLE_DOTS[fretNum] || fretNum === 12);
                return (
                  <div
                    key={fretNum}
                    className={'fk-fret-num-cell' + (highlight ? ' is-marked' : '')}
                  >
                    {fretNum}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Dedicated Right-Edge Vertical Strum Pad */}
        <div
          className="fk-strum-pad"
          ref={strumRef}
          aria-label="Swipe vertically to strum strings"
        >
          <span className="fk-strum-title">Strum</span>
          <div className="fk-strum-lines">
            {displayStrings.map(function (stringIndex) {
              var chordFret = activeChordObj ? activeChordObj.frets[stringIndex] : 0;
              var anim = stringStates[stringIndex];
              var isMuted = chordFret === -1;
              return (
                <div
                  key={stringIndex}
                  className={
                    'fk-strum-slot' +
                    (isMuted ? ' is-muted' : '') +
                    (anim ? ' is-hit' : '')
                  }
                  onMouseDown={function (e) {
                    e.preventDefault();
                    if (isMuted) return;
                    isMouseStrumDownRef.current = true;
                    mouseStrumIdxRef.current = stringIndex;
                    pluckString(stringIndex, typeof chordFret === 'number' ? chordFret : 0, 0.88);
                  }}
                  onMouseEnter={function () {
                    if (!isMouseStrumDownRef.current || isMuted) return;
                    if (mouseStrumIdxRef.current !== stringIndex) {
                      mouseStrumIdxRef.current = stringIndex;
                      pluckString(stringIndex, typeof chordFret === 'number' ? chordFret : 0, 0.84);
                    }
                  }}
                >
                  <span className="fk-strum-wire" />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
});
