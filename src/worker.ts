import { duel, ready, type Job } from "./duel";
self.onmessage = async ({ data }: MessageEvent<Job>) => {
  try {
    await ready;
    const t = performance.now(),
      run = duel(data);
    self.postMessage({ ...run, ms: performance.now() - t });
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
