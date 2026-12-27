import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../lib/audioEngine';
import { detectChord, midiToFrequency, midiToNoteName } from '../lib/music';

interface WaveformDisplayProps {
  activeMidis: number[];
  lastPlayedMidi: number | null;
  muted: boolean;
}

export const WaveformDisplay: React.FC<WaveformDisplayProps> = React.memo(function WaveformDisplay(props) {
  var activeMidis = props.activeMidis;
  var lastPlayedMidi = props.lastPlayedMidi;
  var muted = props.muted;
  var canvasRef = useRef<HTMLCanvasElement | null>(null);
  var containerRef = useRef<HTMLDivElement | null>(null);
  var levelBarRef = useRef<HTMLDivElement | null>(null);
  var wakeFnRef = useRef<(() => void) | null>(null);

  useEffect(function () {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    var reducedMotion = false;
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        reducedMotion = true;
      }
    } catch (err) {
      reducedMotion = false;
    }

    var ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    var isLegacyTouch =
      ua.indexOf('OS 12_') !== -1 ||
      ua.indexOf('OS 11_') !== -1 ||
      (typeof navigator !== 'undefined' &&
        typeof navigator.hardwareConcurrency === 'number' &&
        navigator.hardwareConcurrency <= 2);

    var cachedW = 120;
    var cachedH = 48;

    var resize = function () {
      var rect = container.getBoundingClientRect();
      var rawDpr = window.devicePixelRatio || 1;
      var dpr = isLegacyTouch ? 1 : Math.min(rawDpr, 1.5);
      cachedW = Math.max(120, Math.floor(rect.width));
      cachedH = Math.max(36, Math.floor(rect.height));
      canvas.width = Math.round(cachedW * dpr);
      canvas.height = Math.round(cachedH * dpr);
      canvas.style.width = String(cachedW) + 'px';
      canvas.style.height = String(cachedH) + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    var rafId = 0;
    var idleTimer = 0;
    var destroyed = false;
    var sleeping = false;
    var silentFrames = 0;
    var frameToggle = false;
    var lastPct = -1;
    var timeData: Uint8Array | null = null;

    var drawFlat = function () {
      var w = cachedW;
      var h = cachedH;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(240, 165, 51, 0.55)';
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      if (levelBarRef.current && lastPct !== 0) {
        lastPct = 0;
        levelBarRef.current.style.transform = 'scaleX(0)';
      }
    };

    var scheduleSleepPoll = function () {
      if (destroyed) return;
      sleeping = true;
      idleTimer = window.setTimeout(function () {
        if (destroyed) return;
        var analyser = audioEngine.getAnalyser();
        if (analyser) {
          if (!timeData || timeData.length !== analyser.fftSize) {
            timeData = new Uint8Array(analyser.fftSize);
          }
          analyser.getByteTimeDomainData(timeData as Uint8Array<ArrayBuffer>);
          for (var i = 0; i < timeData.length; i += 4) {
            if (Math.abs(timeData[i] - 128) > 1) {
              sleeping = false;
              silentFrames = 0;
              rafId = window.requestAnimationFrame(draw);
              return;
            }
          }
        }
        scheduleSleepPoll();
      }, 140);
    };

    var draw = function () {
      if (destroyed) return;
      if (isLegacyTouch) {
        frameToggle = !frameToggle;
        if (frameToggle) {
          rafId = window.requestAnimationFrame(draw);
          return;
        }
      }

      var w = cachedW;
      var h = cachedH;
      var analyser = audioEngine.getAnalyser();

      if (!analyser || reducedMotion) {
        drawFlat();
        if (!reducedMotion) scheduleSleepPoll();
        return;
      }

      if (!timeData || timeData.length !== analyser.fftSize) {
        timeData = new Uint8Array(analyser.fftSize);
      }
      analyser.getByteTimeDomainData(timeData as Uint8Array<ArrayBuffer>);

      var peak = 0;
      var len = timeData.length;
      var sliceWidth = w / (len - 1);

      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      ctx.lineWidth = 2;
      ctx.strokeStyle = '#f0a533';
      ctx.beginPath();

      for (var i = 0; i < len; i++) {
        var v = (timeData[i] - 128) / 128;
        var absV = v < 0 ? -v : v;
        if (absV > peak) peak = absV;
        var x = i * sliceWidth;
        var y = h / 2 + v * (h * 0.44);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      var pct = Math.min(100, Math.round(peak * 220));
      if (levelBarRef.current && pct !== lastPct) {
        lastPct = pct;
        levelBarRef.current.style.transform = 'scaleX(' + String(pct / 100) + ')';
      }

      if (peak < 0.004) {
        silentFrames += 1;
        if (silentFrames >= 14) {
          drawFlat();
          scheduleSleepPoll();
          return;
        }
      } else {
        silentFrames = 0;
      }

      rafId = window.requestAnimationFrame(draw);
    };

    wakeFnRef.current = function () {
      if (destroyed || reducedMotion) return;
      if (sleeping) {
        sleeping = false;
        silentFrames = 0;
        if (idleTimer) {
          window.clearTimeout(idleTimer);
          idleTimer = 0;
        }
        rafId = window.requestAnimationFrame(draw);
      } else {
        silentFrames = 0;
      }
    };

    drawFlat();
    if (!reducedMotion) {
      scheduleSleepPoll();
    }

    return function () {
      destroyed = true;
      wakeFnRef.current = null;
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
      if (idleTimer) window.clearTimeout(idleTimer);
    };
  }, []);

  // Wake oscilloscope instantly whenever notes play
  useEffect(
    function () {
      if ((activeMidis.length > 0 || lastPlayedMidi !== null) && wakeFnRef.current) {
        wakeFnRef.current();
      }
    },
    [activeMidis, lastPlayedMidi]
  );

  var sortedUnique: number[] = [];
  var seen: { [m: number]: boolean } = {};
  for (var i = 0; i < activeMidis.length; i++) {
    if (!seen[activeMidis[i]]) {
      seen[activeMidis[i]] = true;
      sortedUnique.push(activeMidis[i]);
    }
  }
  sortedUnique.sort(function (a, b) {
    return a - b;
  });

  var chordName = detectChord(sortedUnique);
  var displayMidi = sortedUnique.length > 0 ? sortedUnique[0] : lastPlayedMidi;
  var noteSummary = '';
  if (sortedUnique.length > 0) {
    var names: string[] = [];
    for (var j = 0; j < Math.min(sortedUnique.length, 6); j++) {
      names.push(midiToNoteName(sortedUnique[j]));
    }
    noteSummary = names.join(' ');
  } else if (lastPlayedMidi !== null) {
    noteSummary = midiToNoteName(lastPlayedMidi);
  } else {
    noteSummary = '--';
  }

  var freqText = displayMidi !== null ? midiToFrequency(displayMidi).toFixed(1) + ' Hz' : '0.0 Hz';

  return (
    <div className="fk-scope-deck" aria-label="Note readout and waveform display">
      <div className="fk-scope-readout">
        <div className="fk-scope-notes-row">
          <span className={sortedUnique.length > 0 ? 'fk-note-primary fk-note-live' : 'fk-note-primary'}>
            {chordName ? chordName : noteSummary}
          </span>
          {chordName ? <span className="fk-note-chord-notes">{noteSummary}</span> : null}
        </div>
        <div className="fk-scope-meta">
          <span>{muted ? 'Muted' : freqText}</span>
          {sortedUnique.length > 1 ? (
            <span className="fk-scope-sep">{' · ' + String(sortedUnique.length) + ' notes'}</span>
          ) : null}
        </div>
      </div>

      <div className="fk-scope-canvas-wrap" ref={containerRef}>
        <canvas ref={canvasRef} className="fk-scope-canvas" />
        <div className="fk-level-track" aria-hidden="true">
          <div className="fk-level-fill" ref={levelBarRef} />
        </div>
      </div>
    </div>
  );
});
