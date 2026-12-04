// All sound is synthesised with WebAudio — no audio files, no network.
// The synth wakes on the first user gesture (browsers block audio before
// one) and stays silent if audio is unavailable.

export function createAudio() {
  let context = null;
  let master = null;
  let thrustNodes = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  /** Call from any key or pointer handler: the gesture that unlocks sound. */
  function unlock() {
    if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
  }

  function blip(frequency, seconds, type, volume, slideTo) {
    if (!ensure()) return;
    try {
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(now);
      oscillator.stop(now + seconds + 0.02);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    unlock,
    /** A soft ping while a scan runs. */
    scanTick() { blip(880, 0.12, 'sine', 0.25, 1320); },
    /** The chime when a discovery lands. */
    discovery() {
      blip(523, 0.25, 'triangle', 0.4);
      setTimeout(() => blip(659, 0.25, 'triangle', 0.4), 110);
      setTimeout(() => blip(784, 0.45, 'triangle', 0.45), 220);
    },
    /** A clink each time ore is loaded. */
    mine() { blip(190 + Math.random() * 60, 0.08, 'square', 0.12); },
    /** The cash-register chirp of a sale at the station. */
    sell() { blip(1046, 0.14, 'sine', 0.3, 1568); },
    /** A dull thud on an asteroid hit. */
    bump() { blip(90, 0.18, 'sawtooth', 0.4, 55); },
    /** A low warning when fuel runs low. */
    lowFuel() { blip(220, 0.3, 'sine', 0.3, 175); },
    /** Start the engine hum while thrusting; stop it when thrust ends. */
    thrust(on) {
      if (!ensure()) return;
      try {
        if (on && !thrustNodes) {
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.type = 'sawtooth';
          oscillator.frequency.value = 52;
          gain.gain.value = 0.05;
          oscillator.connect(gain);
          gain.connect(master);
          oscillator.start();
          thrustNodes = { oscillator, gain };
        } else if (!on && thrustNodes) {
          thrustNodes.oscillator.stop();
          thrustNodes.oscillator.disconnect();
          thrustNodes.gain.disconnect();
          thrustNodes = null;
        }
      } catch {
        thrustNodes = null;
      }
    },
  };
}
