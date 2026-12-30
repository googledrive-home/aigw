export type ConsoleSound =
  | "move"
  | "select"
  | "back"
  | "open"
  | "close"
  | "notification"
  | "profile"
  | "error"
  | "success";

export type ConsoleAudioPreferences = {
  masterVolume: number;
  interfaceVolume: number;
  ambientVolume: number;
  interfaceSound: boolean;
};

const DEFAULTS: ConsoleAudioPreferences = {
  masterVolume: 0.72,
  interfaceVolume: 0.34,
  ambientVolume: 0.12,
  interfaceSound: true
};

let preferences = { ...DEFAULTS };
let context: AudioContext | null = null;
let masterGain: GainNode | null = null;
let interfaceGain: GainNode | null = null;
let ambientGain: GainNode | null = null;
let ambientVoices: OscillatorNode[] = [];

function clamp(value: number): number {
  return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}

function ensureGraph(): AudioContext | null {
  if (typeof window === "undefined" || !window.AudioContext) return null;

  if (!context || context.state === "closed") {
    context = new window.AudioContext();
    masterGain = context.createGain();
    interfaceGain = context.createGain();
    ambientGain = context.createGain();

    interfaceGain.connect(masterGain);
    ambientGain.connect(masterGain);
    masterGain.connect(context.destination);
    applyGains();
  }

  return context;
}

function applyGains(): void {
  if (!context || !masterGain || !interfaceGain || !ambientGain) return;
  const now = context.currentTime;
  masterGain.gain.setTargetAtTime(clamp(preferences.masterVolume), now, 0.035);
  interfaceGain.gain.setTargetAtTime(
    preferences.interfaceSound ? clamp(preferences.interfaceVolume) : 0,
    now,
    0.035
  );
  ambientGain.gain.setTargetAtTime(clamp(preferences.ambientVolume), now, 0.12);
}

/** Updates preferences without creating an AudioContext or starting audio. */
export function configureConsoleAudio(next: ConsoleAudioPreferences): void {
  preferences = {
    masterVolume: clamp(next.masterVolume),
    interfaceVolume: clamp(next.interfaceVolume),
    ambientVolume: clamp(next.ambientVolume),
    interfaceSound: Boolean(next.interfaceSound)
  };
  applyGains();
}

const SOUND_SHAPES: Record<ConsoleSound, { notes: number[]; duration: number; wave: OscillatorType; level: number }> = {
  move: { notes: [560], duration: 0.045, wave: "sine", level: 0.10 },
  select: { notes: [520, 780], duration: 0.105, wave: "sine", level: 0.16 },
  back: { notes: [470, 350], duration: 0.105, wave: "sine", level: 0.13 },
  open: { notes: [430, 645, 860], duration: 0.19, wave: "triangle", level: 0.14 },
  close: { notes: [720, 520, 390], duration: 0.17, wave: "sine", level: 0.12 },
  notification: { notes: [660, 990], duration: 0.24, wave: "sine", level: 0.12 },
  profile: { notes: [392, 523, 784], duration: 0.26, wave: "sine", level: 0.12 },
  error: { notes: [240, 190], duration: 0.16, wave: "triangle", level: 0.10 },
  success: { notes: [523, 659, 784], duration: 0.22, wave: "sine", level: 0.12 }
};

/** Call only from a genuine user action, such as a click or key press. */
export function playConsoleSound(kind: ConsoleSound): void {
  if (!preferences.interfaceSound) return;
  const audio = ensureGraph();
  if (!audio || !interfaceGain) return;

  if (audio.state === "suspended") void audio.resume().catch(() => undefined);

  const shape = SOUND_SHAPES[kind];
  const now = audio.currentTime;
  const envelope = audio.createGain();
  envelope.gain.setValueAtTime(0.0001, now);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, shape.level), now + 0.012);
  envelope.gain.exponentialRampToValueAtTime(0.0001, now + shape.duration);
  envelope.connect(interfaceGain);

  shape.notes.forEach((frequency, index) => {
    const oscillator = audio.createOscillator();
    const voiceGain = audio.createGain();
    oscillator.type = shape.wave;
    oscillator.frequency.setValueAtTime(frequency, now + index * 0.018);
    voiceGain.gain.setValueAtTime(index === 0 ? 1 : 0.54, now);
    oscillator.connect(voiceGain);
    voiceGain.connect(envelope);
    oscillator.start(now + index * 0.018);
    oscillator.stop(now + shape.duration + 0.02);
  });
}

/** Starts or stops the optional generated ambience; call from a user action. */
export function setConsoleAmbient(enabled: boolean): void {
  const audio = ensureGraph();
  if (!audio || !ambientGain) return;
  if (!enabled) {
    stopAmbientVoices();
    return;
  }
  if (audio.state === "suspended") void audio.resume().catch(() => undefined);
  if (ambientVoices.length > 0) return;

  const now = audio.currentTime;
  const pad = [110, 164.81, 220];
  pad.forEach((frequency, index) => {
    const oscillator = audio.createOscillator();
    const voiceGain = audio.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    voiceGain.gain.value = index === 0 ? 0.20 : index === 1 ? 0.12 : 0.07;
    oscillator.connect(voiceGain);
    voiceGain.connect(ambientGain!);
    oscillator.start(now);
    ambientVoices.push(oscillator);
  });
  applyGains();
}

function stopAmbientVoices(): void {
  if (!context) {
    ambientVoices = [];
    return;
  }
  const now = context.currentTime;
  ambientVoices.forEach((voice) => {
    try {
      voice.stop(now + 0.015);
      voice.disconnect();
    } catch {
      // A voice may already have ended.
    }
  });
  ambientVoices = [];
}

/** Suspend the audio graph while the document is backgrounded. */
export function suspendConsoleAudio(): void {
  if (context && context.state === "running") {
    void context.suspend().catch(() => undefined);
  }
}
