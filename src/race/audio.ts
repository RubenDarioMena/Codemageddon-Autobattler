import type { RaceFrame } from "./sim";
import { seed } from "./mesh";

// Opt-in Web Audio. Wheel speed selects the engine harmonics, tyre contact
// opens a second noise band, and crossing water adds a short, brighter wash.
export function rallySound() {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = noise.getChannelData(0),
    random = seed(37);
  for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1;
  function channel(hz: number, q: number) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      amp = ctx.createGain();
    src.buffer = noise;
    src.loop = true;
    filter.type = "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = q;
    amp.gain.value = 0;
    src.connect(filter).connect(amp).connect(master);
    src.start(0, random());
    return amp.gain;
  }
  const gravel = channel(500, 0.65),
    spray = channel(2650, 0.78),
    thud = channel(110, 1.1);
  const motor = ctx.createBiquadFilter(),
    volume = ctx.createGain();
  motor.type = "lowpass";
  motor.frequency.value = 380;
  motor.connect(volume).connect(master);
  volume.gain.value = 0.12;
  const waveform = ctx.createPeriodicWave(
    Float32Array.of(0, 0, 0.22, 0.11, 0, 0.06, 0.03),
    Float32Array.of(0, 0.71, 0.47, 0.25, 0.12, 0.1, 0.04),
  );
  const engine = [1, 1.016, 0.497].map(() => {
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(waveform);
    osc.connect(motor);
    osc.start();
    return osc.frequency;
  });
  let last = -1;
  const ramp = (p: AudioParam, v: number, t = 0.07) =>
    p.setTargetAtTime(v, ctx.currentTime, t);
  return {
    resume() {
      void ctx.resume();
    },
    mute() {
      ramp(master.gain, 0, 0.018);
      last = -1;
    },
    update(f: RaceFrame, n: number) {
      if (last === n) return;
      const p = f.cars[0],
        speed = f.sensors.velocidad,
        power = Math.max(0.1, f.order.drive);
      const pitch =
        36 +
        Math.min(105, speed * 3.6) +
        power * 9 +
        (p.boost ? 10 : 0) +
        (p.air ? 12 : 0);
      ramp(master.gain, 0.46);
      ramp(volume.gain, 0.085 + 0.045 * power + (p.boost ? 0.025 : 0));
      ramp(motor.frequency, 250 + pitch * 3.1 + power * 175);
      for (const [i, tune] of [1, 1.016, 0.497].entries())
        ramp(engine[i], tune * pitch);
      const roll = p.air ? 0 : Math.min(1, speed / 18);
      ramp(gravel, 0.18 * roll);
      ramp(spray, roll * (p.water * 0.37 + 0.014), 0.045);
      if (
        last >= 0 &&
        n > last &&
        n - last < 60 &&
        f.fx.some(
          (e) =>
            (e.kind === "salto" || e.kind === "golpe") &&
            e.from === 0 &&
            e.age < (n - last) / 60,
        )
      ) {
        thud.setValueAtTime(1.27, ctx.currentTime);
        ramp(thud, 0, 0.086);
      }
      last = n;
    },
  };
}
