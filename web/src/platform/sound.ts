import type { SoundName } from "../core/types";

/** All sound is made on the device, so there's nothing to download and it works offline. */
let context: AudioContext | null = null;
let playing: { name: SoundName; stop: () => void } | null = null;

function audio(): AudioContext | null {
  try {
    context ??= new AudioContext();
    if (context.state !== "running") void context.resume();
    return context;
  } catch {
    return null;
  }
}

// After a reload mid-session, sound can only start again once the page is touched.
for (const event of ["pointerdown", "keydown"]) {
  document.addEventListener(event, () => { if (playing) void context?.resume(); });
}

/** Call from a tap: browsers only allow sound after one. */
export const unlockAudio = () => void audio();

function noise(ctx: AudioContext, brown: boolean): AudioBufferSourceNode {
  const seconds = 8;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = brown ? last * 3.5 : white * 0.5;
  }
  // Blend the end into the start so the loop has no click.
  const fade = Math.floor(ctx.sampleRate / 4);
  for (let i = 0; i < fade; i++) {
    const mix = i / fade;
    data[data.length - fade + i] = data[data.length - fade + i]! * (1 - mix) + data[i]! * mix;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = 0.25;
  return source;
}

export function playSound(name: SoundName) {
  if (playing?.name === name) return void audio();
  playing?.stop();
  playing = null;
  if (name === "off") return;
  const ctx = audio();
  if (!ctx) return;

  const out = ctx.createGain();
  out.gain.value = 0;
  out.gain.linearRampToValueAtTime(name === "rain" ? 0.12 : 0.3, ctx.currentTime + 1.5);
  out.connect(ctx.destination);
  const source = noise(ctx, name !== "rain");
  const nodes: AudioScheduledSourceNode[] = [source];

  if (name === "brown") {
    source.connect(out);
  } else if (name === "rain") {
    const high = ctx.createBiquadFilter();
    high.type = "highpass";
    high.frequency.value = 900;
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 7000;
    source.connect(high).connect(low).connect(out);
  } else {
    const swell = ctx.createGain();
    swell.gain.value = 0.55;
    const slow = ctx.createOscillator();
    slow.frequency.value = 0.09;
    const depth = ctx.createGain();
    depth.gain.value = 0.4;
    slow.connect(depth).connect(swell.gain);
    source.connect(swell).connect(out);
    nodes.push(slow);
  }
  for (const node of nodes) node.start();
  playing = {
    name,
    stop: () => {
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      for (const node of nodes) node.stop(ctx.currentTime + 1);
    },
  };
}

export function chime() {
  const ctx = audio();
  if (!ctx) return;
  [523.25, 659.25, 783.99].forEach((frequency, i) => {
    const at = ctx.currentTime + i * 0.22;
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.22, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 1.4);
    tone.connect(gain).connect(ctx.destination);
    tone.start(at);
    tone.stop(at + 1.5);
  });
}
