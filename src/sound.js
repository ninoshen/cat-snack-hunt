// All sounds are made in the browser, so there are no audio files to load.

let audio; // created on the first sound, because browsers block it before a click
let muted = readMuted();

export const isMuted = () => muted;

export function toggleMuted() {
  muted = !muted;
  try {
    localStorage.setItem("muted", muted);
  } catch {
    // Private windows may block storage. The button still works for this visit.
  }
}

function readMuted() {
  try {
    return localStorage.getItem("muted") === "true";
  } catch {
    return false;
  }
}

export const sounds = {
  meow() {
    // The pitch goes up and then down, like "me-ow".
    tone({ notes: [520, 880, 620, 430], length: 0.5, type: "sawtooth", volume: 0.09, soft: 1600 });
  },
  eat() {
    tone({ notes: [660, 660], length: 0.07, type: "triangle" });
    tone({ notes: [990, 990], length: 0.12, type: "triangle", delay: 0.07 });
  },
  seen() {
    tone({ notes: [330, 330], length: 0.09, type: "square", volume: 0.05 });
    tone({ notes: [440, 440], length: 0.14, type: "square", volume: 0.05, delay: 0.1 });
  },
  caught() {
    tone({ notes: [300, 90], length: 0.35, type: "square", volume: 0.07 });
  },
  won() {
    [523, 659, 784, 1047].forEach((note, i) =>
      tone({ notes: [note, note], length: 0.2, type: "triangle", delay: i * 0.11 }),
    );
  },
};

// Plays one sound that slides through the given notes (in hertz).
function tone({ notes, length, type, volume = 0.13, delay = 0, soft }) {
  if (muted) return;
  audio ??= new AudioContext();
  audio.resume();
  const start = audio.currentTime + delay;

  const oscillator = audio.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(notes[0], start);
  notes.slice(1).forEach((note, i) =>
    oscillator.frequency.linearRampToValueAtTime(note, start + (length * (i + 1)) / (notes.length - 1)),
  );

  // Fade in and out quickly, otherwise the speaker makes a click.
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.02);
  gain.gain.linearRampToValueAtTime(0, start + length);

  // A low-pass filter removes the harsh high part of the sound.
  const filter = audio.createBiquadFilter();
  filter.frequency.value = soft ?? 8000;

  oscillator.connect(filter).connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + length);
}
