export type ConsoleSound = "move" | "select" | "back";

type Voice = {
  frequency: number;
  endFrequency?: number;
  offset?: number;
  duration: number;
  peak: number;
  wave: OscillatorType;
};

const SOUND_BANK: Record<ConsoleSound, Voice[]> = {
  move: [
    { frequency: 620, endFrequency: 820, duration: 0.068, peak: 0.024, wave: "sine" },
    { frequency: 930, endFrequency: 1160, offset: 0.006, duration: 0.052, peak: 0.008, wave: "sine" }
  ],
  select: [
    { frequency: 523.25, endFrequency: 659.25, duration: 0.12, peak: 0.035, wave: "sine" },
    { frequency: 659.25, offset: 0.012, duration: 0.13, peak: 0.026, wave: "triangle" },
    { frequency: 783.99, offset: 0.024, duration: 0.15, peak: 0.019, wave: "sine" }
  ],
  back: [
    { frequency: 587.33, endFrequency: 493.88, duration: 0.085, peak: 0.026, wave: "sine" },
    { frequency: 440, offset: 0.034, endFrequency: 349.23, duration: 0.12, peak: 0.021, wave: "triangle" }
  ]
};

let context: AudioContext | null = null;
let master: GainNode | null = null;
let outputFilter: BiquadFilterNode | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined" || typeof window.AudioContext === "undefined") return null;
  if (!context || context.state === "closed") {
    context = new window.AudioContext();
    outputFilter = context.createBiquadFilter();
    outputFilter.type = "lowpass";
    outputFilter.frequency.value = 5200;
    outputFilter.Q.value = 0.35;
    master = context.createGain();
    master.gain.value = 0.78;
    outputFilter.connect(master);
    master.connect(context.destination);
  }
  return context;
}

export function playConsoleSound(kind: ConsoleSound, enabled = true): void {
  if (!enabled) return;
  try {
    const audio = getAudioContext();
    if (!audio || !outputFilter) return;
    if (audio.state === "suspended") void audio.resume().catch(() => undefined);

    const now = audio.currentTime;
    const voices = SOUND_BANK[kind];
    for (const voice of voices) {
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      const start = now + (voice.offset ?? 0);
      const end = start + voice.duration;

      oscillator.type = voice.wave;
      oscillator.frequency.setValueAtTime(voice.frequency, start);
      if (voice.endFrequency) {
        oscillator.frequency.exponentialRampToValueAtTime(voice.endFrequency, end);
      }

      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(voice.peak, start + Math.min(0.012, voice.duration * 0.24));
      envelope.gain.exponentialRampToValueAtTime(0.0001, end);

      oscillator.connect(envelope);
      envelope.connect(outputFilter);
      oscillator.start(start);
      oscillator.stop(end + 0.012);
      oscillator.onended = () => {
        oscillator.disconnect();
        envelope.disconnect();
      };
    }
  } catch {
    // Sound is optional; audio failures must never block navigation.
  }
}
