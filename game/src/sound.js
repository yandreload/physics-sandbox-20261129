// Tumble Yard — tiny synthesised sounds (WebAudio, no audio files): a soft
// thud on a hard landing, a snap when a joint breaks, a twang on launch.
// Everything is guarded: no audio context until the first pointer gesture,
// and silence if the browser refuses one.
export function createSound() {
  let ctx = null;
  let muted = false;
  let lastThud = 0;

  function ensure() {
    if (!ctx) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        ctx = new AudioContext();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type, gain) {
    const ac = ensure();
    if (!ac || muted) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * 0.5), ac.currentTime + dur);
      g.gain.setValueAtTime(gain, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Sound is garnish; never break the game for it.
    }
  }

  return {
    unlock() {
      ensure();
    },
    thud(speed) {
      const now = performance.now();
      if (now - lastThud < 90) return;
      lastThud = now;
      tone(90 + Math.min(60, speed * 2), 0.12, 'sine', 0.12);
    },
    snap() {
      tone(320, 0.08, 'square', 0.06);
    },
    click() {
      tone(660, 0.05, 'triangle', 0.05);
    },
    twang() {
      tone(520, 0.18, 'triangle', 0.12);
    },
    win() {
      tone(523, 0.14, 'triangle', 0.12);
      setTimeout(() => tone(659, 0.14, 'triangle', 0.12), 130);
      setTimeout(() => tone(784, 0.22, 'triangle', 0.12), 260);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
