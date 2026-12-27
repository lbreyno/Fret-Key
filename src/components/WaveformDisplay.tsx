import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../lib/audioEngine';
import { detectChord, midiToFrequency, midiToNoteName } from '../lib/music';

interface WaveformDisplayProps {
  activeMidis: number[];
  lastPlayedMidi: number | null;
  muted: boolean;
}

export const WaveformDisplay: React.FC<WaveformDisplayProps> = function (props) {
  var activeMidis = props.activeMidis;
  var lastPlayedMidi = props.lastPlayedMidi;
  var muted = props.muted;
  var canvasRef = useRef<HTMLCanvasElement | null>(null);
  var containerRef = useRef<HTMLDivElement | null>(null);
  var levelBarRef = useRef<HTMLDivElement | null>(null);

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

    var resize = function () {
      if (!canvas || !container) return;
      var rect = container.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.max(120, Math.floor(rect.width));
      var h = Math.max(36, Math.floor(rect.height));
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = String(w) + 'px';
      canvas.style.height = String(h) + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    var rafId = 0;
    var timeData: Uint8Array | null = null;

    var draw = function () {
      var rect = container.getBoundingClientRect();
      var w = Math.max(120, rect.width);
      var h = Math.max(36, rect.height);

      ctx.clearRect(0, 0, w, h);

      // Subtle center reference hairline
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      var analyser = audioEngine.getAnalyser();
      var peak = 0;

      if (analyser && !reducedMotion) {
        if (!timeData || timeData.length !== analyser.fftSize) {
          timeData = new Uint8Array(analyser.fftSize);
        }
        analyser.getByteTimeDomainData(timeData as Uint8Array<ArrayBuffer>);

        var sliceWidth = w / (timeData.length - 1);
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#f0a533';
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.beginPath();

        for (var i = 0; i < timeData.length; i++) {
          var v = (timeData[i] - 128) / 128;
          var absV = Math.abs(v);
          if (absV > peak) peak = absV;
          var x = i * sliceWidth;
          var y = h / 2 + v * (h * 0.44);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(240, 165, 51, 0.45)';
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();
      }

      if (levelBarRef.current) {
        var pct = Math.min(100, Math.round(peak * 220));
        levelBarRef.current.style.transform = 'scaleX(' + String(pct / 100) + ')';
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    return function () {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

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
};
