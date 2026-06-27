import { useCallback, useRef } from 'react';

/**
 * Modern Sound Engine for 5 Cardzz
 * ─────────────────────────────────
 * Every sound has a unique sonic identity with:
 * • Layered oscillators (chords, harmonics)
 * • Dynamic pitch variation (randomized within range)
 * • Scenario-based intensity (danger, success, neutral)
 * • Filters (lowpass, highpass) for warmth / edge
 * • Stereo panning for spatial depth
 */

export function useSound(soundEnabled) {
  const ctxRef = useRef(null);

  const getCtx = () => {
    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctxRef.current = new AC();
    }
    if (ctxRef.current.state === 'suspended') {
      ctxRef.current.resume();
    }
    return ctxRef.current;
  };

  // Random pitch drift for organic feel (±cents)
  const drift = (freq, cents = 8) => freq * Math.pow(2, (Math.random() * cents * 2 - cents) / 1200);

  const playSound = useCallback((type = 'click') => {
    if (!soundEnabled) return;
    try {
      const ctx = getCtx();
      if (!ctx) return;
      const now = ctx.currentTime;

      // ── Helpers ──────────────────────────────────────

      // Master output with limiter
      const master = ctx.createGain();
      master.gain.value = 0.25;
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.ratio.value = 4;
      master.connect(compressor);
      compressor.connect(ctx.destination);

      // Filtered oscillator with envelope
      const voice = (freq, dur, wave = 'sine', opts = {}) => {
        const {
          attack = 0.008,
          release = 0.12,
          volume = 1,
          filterFreq = 0,
          filterQ = 1,
          pan = 0,
          delay = 0,
          vibrato = 0,
          vibratoRate = 5,
        } = opts;

        const t = now + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = wave;
        osc.frequency.value = drift(freq);

        // Vibrato LFO
        if (vibrato > 0) {
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          lfo.frequency.value = vibratoRate;
          lfoGain.gain.value = vibrato;
          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);
          lfo.start(t);
          lfo.stop(t + dur + release + 0.05);
        }

        osc.connect(gain);

        // Optional lowpass filter
        let target = master;
        if (filterFreq > 0) {
          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = filterFreq;
          filter.Q.value = filterQ;
          gain.connect(filter);

          // Stereo pan
          if (pan !== 0) {
            const panner = ctx.createStereoPanner();
            panner.pan.value = pan;
            filter.connect(panner);
            panner.connect(master);
          } else {
            filter.connect(master);
          }
        } else {
          if (pan !== 0) {
            const panner = ctx.createStereoPanner();
            panner.pan.value = pan;
            gain.connect(panner);
            panner.connect(master);
          } else {
            gain.connect(master);
          }
        }

        // ADSR envelope
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(volume, t + attack);
        gain.gain.setValueAtTime(volume, t + dur);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur + release);

        osc.start(t);
        osc.stop(t + dur + release + 0.01);
      };

      // Play a chord (multiple voices at once)
      const chord = (freqs, dur, wave = 'sine', opts = {}) => {
        freqs.forEach((f, i) => {
          voice(f, dur, wave, {
            ...opts,
            pan: (i / (freqs.length - 1 || 1)) * 0.6 - 0.3, // spread L→R
            volume: (opts.volume || 0.7) / freqs.length * 1.5,
          });
        });
      };

      // Noise burst (for percussive fx)
      const noise = (dur, opts = {}) => {
        const { volume = 0.15, filterFreq = 3000, attack = 0.002, release = 0.08, delay = 0 } = opts;
        const t = now + delay;
        const bufferSize = ctx.sampleRate * dur;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = filterFreq;
        filter.Q.value = 2;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(master);

        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(volume, t + attack);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

        src.start(t);
        src.stop(t + dur + 0.01);
      };

      // ── Sound Palette ─────────────────────────────────

      switch (type) {

        // ─── Click / Tap ─── Light, crisp bubble pop
        case 'click':
        case 'nav': {
          const f = 1200 + Math.random() * 200;
          voice(f, 0.04, 'sine', { attack: 0.003, release: 0.06, volume: 0.6 });
          noise(0.03, { volume: 0.04, filterFreq: 6000 });
          break;
        }

        // ─── Tab Switch ─── Soft slide whoosh
        case 'tab': {
          voice(800, 0.05, 'sine', { attack: 0.005, release: 0.08, volume: 0.4 });
          voice(1200, 0.04, 'sine', { attack: 0.005, release: 0.06, volume: 0.25, delay: 0.02 });
          noise(0.06, { volume: 0.03, filterFreq: 4000 });
          break;
        }

        // ─── Add Player ─── Bright welcome chime (ascending 3rds)
        case 'add': {
          const root = 523.25 + Math.random() * 30; // C5 ± drift
          voice(root, 0.1, 'triangle', { attack: 0.008, release: 0.15, volume: 0.55, pan: -0.2 });
          voice(root * 1.26, 0.12, 'triangle', { attack: 0.008, release: 0.18, volume: 0.5, delay: 0.08, pan: 0.2 });
          voice(root * 1.5, 0.18, 'sine', { attack: 0.01, release: 0.25, volume: 0.45, delay: 0.16 });
          noise(0.04, { volume: 0.03, filterFreq: 5000, delay: 0.02 });
          break;
        }

        // ─── Delete Player ─── Low thud + descending slide
        case 'delete': {
          voice(350, 0.08, 'sine', { attack: 0.005, release: 0.2, volume: 0.5, filterFreq: 800 });
          voice(260, 0.12, 'sine', { attack: 0.01, release: 0.25, volume: 0.4, delay: 0.06, filterFreq: 600 });
          noise(0.06, { volume: 0.06, filterFreq: 1200 });
          break;
        }

        // ─── Success / Submit Round ─── Satisfying xylophone cascade
        case 'success':
        case 'submit': {
          const base = 587.33 + Math.random() * 20; // D5
          const notes = [base, base * 1.189, base * 1.335, base * 1.498, base * 2];
          const delays = [0, 0.06, 0.12, 0.18, 0.26];
          notes.forEach((f, i) => {
            voice(f, 0.09, 'triangle', {
              attack: 0.003,
              release: i === 4 ? 0.35 : 0.15,
              volume: 0.45,
              delay: delays[i],
              pan: (i - 2) * 0.15,
              filterFreq: 4000 + i * 500,
            });
          });
          noise(0.03, { volume: 0.025, filterFreq: 8000, delay: 0.26 });
          break;
        }

        // ─── Undo ─── Reverse whoosh (descending with filter sweep)
        case 'undo': {
          const f0 = 880;
          voice(f0, 0.06, 'sine', { release: 0.1, volume: 0.45, filterFreq: 3000 });
          voice(f0 * 0.75, 0.08, 'sine', { release: 0.12, volume: 0.4, delay: 0.06, filterFreq: 2000 });
          voice(f0 * 0.5, 0.12, 'sine', { release: 0.2, volume: 0.35, delay: 0.12, filterFreq: 1200 });
          noise(0.08, { volume: 0.04, filterFreq: 2000 });
          break;
        }

        // ─── Reset Game ─── Warning klaxon swell
        case 'reset': {
          voice(440, 0.15, 'sawtooth', { attack: 0.02, release: 0.2, volume: 0.3, filterFreq: 1500, vibrato: 4, vibratoRate: 8 });
          voice(466.16, 0.15, 'sawtooth', { attack: 0.02, release: 0.2, volume: 0.25, filterFreq: 1400, delay: 0.18 });
          voice(440, 0.2, 'square', { attack: 0.02, release: 0.3, volume: 0.15, filterFreq: 1000, delay: 0.36 });
          noise(0.12, { volume: 0.06, filterFreq: 1800 });
          break;
        }

        // ─── Winner Celebration ─── Triumphant fanfare with harmonics
        case 'winner': {
          const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98]; // C E G C E G
          const delays = [0, 0.07, 0.14, 0.22, 0.32, 0.42];
          fanfare.forEach((f, i) => {
            voice(f, 0.12, 'triangle', {
              attack: 0.005,
              release: i === 5 ? 0.6 : 0.2,
              volume: 0.4,
              delay: delays[i],
              pan: (i - 2.5) * 0.12,
            });
            // Harmonic shimmer (octave up, quiet)
            voice(f * 2, 0.06, 'sine', {
              attack: 0.005,
              release: 0.12,
              volume: 0.12,
              delay: delays[i] + 0.02,
              pan: -(i - 2.5) * 0.12,
            });
          });
          // Big chord at the end
          chord([1046.5, 1318.51, 1567.98], 0.5, 'sine', { delay: 0.55, volume: 0.6 });
          noise(0.1, { volume: 0.04, filterFreq: 7000, delay: 0.55 });
          break;
        }

        // ─── Elimination (random picker) ─── Picks one of 3 variants
        case 'eliminate': {
          const pick = ['eliminate1', 'eliminate2', 'eliminate3'][Math.floor(Math.random() * 3)];
          playSound(pick);
          break;
        }

        // ─── Eliminate Variant 1 ─── Descending Doom (chromatic sawtooth slide → deep boom)
        case 'eliminate1': {
          const root = 392; // G4
          voice(root, 0.12, 'sawtooth', { attack: 0.008, release: 0.18, volume: 0.35, filterFreq: 1800, pan: -0.3 });
          voice(root * 0.84, 0.14, 'sawtooth', { attack: 0.008, release: 0.2, volume: 0.35, filterFreq: 1400, delay: 0.1, pan: 0.3 });
          voice(root * 0.71, 0.16, 'sawtooth', { attack: 0.01, release: 0.25, volume: 0.35, filterFreq: 1000, delay: 0.2, pan: -0.2 });
          voice(root * 0.5, 0.3, 'sine', { attack: 0.015, release: 0.45, volume: 0.5, filterFreq: 600, delay: 0.32 });
          noise(0.15, { volume: 0.08, filterFreq: 800, delay: 0.32 });
          break;
        }

        // ─── Eliminate Variant 2 ─── Horror Swirl (dissonant minor 2nd vibrato → fade)
        case 'eliminate2': {
          const root = 330; // E4
          voice(root, 0.2, 'square', { attack: 0.01, release: 0.3, volume: 0.25, filterFreq: 1200, vibrato: 6, vibratoRate: 7, pan: -0.4 });
          voice(root * 1.06, 0.2, 'square', { attack: 0.01, release: 0.3, volume: 0.25, filterFreq: 1100, vibrato: 6, vibratoRate: 7.5, pan: 0.4 });
          // Low rumble
          voice(root * 0.5, 0.35, 'sine', { attack: 0.02, release: 0.5, volume: 0.4, filterFreq: 500, delay: 0.15 });
          noise(0.2, { volume: 0.07, filterFreq: 600, delay: 0.1 });
          // Stinger
          voice(root * 0.25, 0.15, 'sawtooth', { attack: 0.005, release: 0.3, volume: 0.3, filterFreq: 400, delay: 0.4 });
          break;
        }

        // ─── Eliminate Variant 3 ─── Metallic Shatter (bright crash → ring-down)
        case 'eliminate3': {
          const root = 440; // A4
          // Metallic partials (inharmonic)
          const partials = [root, root * 1.414, root * 2.09, root * 2.83, root * 3.76];
          partials.forEach((f, i) => {
            voice(f, 0.06, 'square', {
              attack: 0.002,
              release: 0.04,
              volume: 0.2,
              filterFreq: 2500 - i * 300,
              delay: i * 0.015,
              pan: (i - 2) * 0.2,
            });
          });
          // Ring-down tone
          voice(root * 0.5, 0.25, 'triangle', { attack: 0.01, release: 0.4, volume: 0.35, filterFreq: 800, delay: 0.08, vibrato: 3, vibratoRate: 6 });
          // Impact noise
          noise(0.12, { volume: 0.1, filterFreq: 3000 });
          // Descending tail
          voice(root * 0.35, 0.2, 'sine', { attack: 0.02, release: 0.5, volume: 0.3, filterFreq: 400, delay: 0.25 });
          break;
        }


        // ─── Quick Score Buttons ─── Xylophone hits with ascending pitch
        case 'button1': {
          const f = 523.25 + Math.random() * 15;
          voice(f, 0.05, 'triangle', { attack: 0.003, release: 0.08, volume: 0.5, filterFreq: 3000 });
          noise(0.02, { volume: 0.02, filterFreq: 6000 });
          break;
        }
        case 'button5': {
          const f = 659.25 + Math.random() * 15;
          voice(f, 0.06, 'triangle', { attack: 0.003, release: 0.09, volume: 0.5, filterFreq: 3500 });
          voice(f * 1.5, 0.03, 'sine', { attack: 0.003, release: 0.05, volume: 0.15, delay: 0.01 });
          break;
        }
        case 'button10': {
          const f = 783.99 + Math.random() * 15;
          voice(f, 0.07, 'triangle', { attack: 0.003, release: 0.1, volume: 0.5, filterFreq: 4000 });
          voice(f * 1.5, 0.04, 'sine', { attack: 0.003, release: 0.06, volume: 0.15, delay: 0.015 });
          noise(0.02, { volume: 0.015, filterFreq: 7000 });
          break;
        }
        case 'button25': {
          const f = 987.77 + Math.random() * 15;
          voice(f, 0.08, 'triangle', { attack: 0.003, release: 0.12, volume: 0.5, filterFreq: 5000 });
          voice(f * 1.26, 0.05, 'sine', { attack: 0.003, release: 0.08, volume: 0.2, delay: 0.02 });
          voice(f * 1.5, 0.04, 'sine', { attack: 0.003, release: 0.06, volume: 0.12, delay: 0.035 });
          break;
        }

        // ─── Reaction Emoji ─── Playful pop with random pitch
        case 'reaction': {
          const f = 800 + Math.random() * 600;
          voice(f, 0.05, 'sine', { attack: 0.003, release: 0.08, volume: 0.4 });
          voice(f * 1.5, 0.03, 'sine', { attack: 0.003, release: 0.05, volume: 0.2, delay: 0.015 });
          noise(0.025, { volume: 0.03, filterFreq: 5000 + Math.random() * 3000 });
          break;
        }

        // ─── Toast Notification ─── Gentle glass bell
        case 'toast': {
          voice(1100, 0.08, 'sine', { attack: 0.005, release: 0.2, volume: 0.3 });
          voice(1650, 0.06, 'sine', { attack: 0.005, release: 0.15, volume: 0.15, delay: 0.04 });
          break;
        }

        // ─── Room Join ─── Spacious welcome ping
        case 'join': {
          chord([659.25, 783.99, 987.77], 0.15, 'sine', { volume: 0.6, delay: 0 });
          voice(1318.51, 0.2, 'sine', { attack: 0.01, release: 0.3, volume: 0.3, delay: 0.12, vibrato: 2, vibratoRate: 4 });
          break;
        }

        // ─── Room Leave ─── Fading away
        case 'leave': {
          voice(783.99, 0.1, 'sine', { release: 0.15, volume: 0.35 });
          voice(659.25, 0.1, 'sine', { release: 0.2, volume: 0.3, delay: 0.08 });
          voice(523.25, 0.15, 'sine', { release: 0.3, volume: 0.25, delay: 0.16 });
          break;
        }

        // ─── Danger Alert ─── Tense pulse (player near elimination)
        case 'danger': {
          voice(440, 0.08, 'square', { attack: 0.005, release: 0.1, volume: 0.2, filterFreq: 1200 });
          voice(466.16, 0.08, 'square', { attack: 0.005, release: 0.1, volume: 0.2, filterFreq: 1200, delay: 0.12 });
          voice(440, 0.12, 'square', { attack: 0.005, release: 0.15, volume: 0.25, filterFreq: 1000, delay: 0.24 });
          break;
        }

        // ─── Confetti / Celebration ─── Sparkle cascade
        case 'confetti': {
          const sparkleNotes = [1046.5, 1174.66, 1318.51, 1396.91, 1567.98, 1760, 2093];
          sparkleNotes.forEach((f, i) => {
            voice(f + Math.random() * 40, 0.04, 'sine', {
              attack: 0.002,
              release: 0.08,
              volume: 0.2,
              delay: i * 0.04 + Math.random() * 0.02,
              pan: Math.random() * 1.2 - 0.6,
            });
          });
          break;
        }

        // ─── Error ─── Harsh buzz
        case 'error': {
          voice(220, 0.08, 'square', { attack: 0.003, release: 0.12, volume: 0.25, filterFreq: 800 });
          voice(207.65, 0.1, 'square', { attack: 0.003, release: 0.15, volume: 0.2, filterFreq: 700, delay: 0.1 });
          noise(0.06, { volume: 0.05, filterFreq: 1500 });
          break;
        }

        // ─── Countdown tick ─── Clock tock
        case 'tick': {
          const f = 1500 + Math.random() * 200;
          voice(f, 0.02, 'sine', { attack: 0.001, release: 0.03, volume: 0.35 });
          noise(0.015, { volume: 0.02, filterFreq: 5000 });
          break;
        }

        // ─── Default ─── Subtle tap
        default: {
          voice(900 + Math.random() * 200, 0.04, 'sine', { attack: 0.003, release: 0.06, volume: 0.4 });
        }
      }
    } catch (e) {
      console.warn("[Sound]", e);
    }
  }, [soundEnabled]);

  return playSound;
}