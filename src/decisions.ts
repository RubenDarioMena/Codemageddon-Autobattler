import type { Run } from "./duel";
import { HZ, DECISION_STEP } from "./config";

// Sensors are sampled only when the program wakes. The picture continues moving between decisions.
export function decisionAt(tick: number) {
  return Math.floor(tick / DECISION_STEP) * DECISION_STEP;
}
export function changes(run: Run, index: number) {
  return run.frames.flatMap((f, n) =>
    n === 0 || f.bots[index].line !== run.frames[n - 1].bots[index].line
      ? [n]
      : [],
  );
}
export function describeAngle(a: number) {
  const deg = Math.round((Math.abs(a) * 180) / Math.PI);
  return deg === 0
    ? "De frente"
    : deg === 180
      ? "Detrás"
      : deg + "° " + (a > 0 ? "izq." : "der.");
}
export function readingTime(step: number) {
  return (step / HZ).toFixed(2) + " s";
}
