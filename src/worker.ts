import { simulateRace } from "./race/sim";
import type { RaceJob } from "./race/setup";
import { duel, ready, type Job } from "./duel";
self.onmessage = async ({ data }: MessageEvent<Job | RaceJob>) => {
  try {
    await ready;
    const t = performance.now(),
      run = "race" in data ? simulateRace(data) : duel(data);
    self.postMessage({ ...run, ms: performance.now() - t });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
