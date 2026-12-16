import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ready } from "../duel";
import { standardKit, validate, type RaceJob } from "./setup";
import { pilot, type Sensors } from "./program";
import { simulateRace } from "./sim";
import { FPS, STEP } from "./setup";
import { example } from "./examples";
import { track } from "./track";

await ready;
const js = (code: string) => pilot({ code, lang: "js" });
const tick = (tiempo: number) => ({ tiempo }) as Sensors;
const p = js(`let n=0
while (tiempo < 5) {
  let k=0
  while(k<3) k++
  n+=k
  mover(1,0)
}
while(true) mover(0, n/150)`);
for (let i = 0; i < 50; i++) assert.equal(p.decide(tick(i / 10)).drive, 1);
assert.equal(p.decide(tick(5)).turn, 1);
p.close();
const ctrl = js(
  "while(true){if(tiempo<1)continue; mover(1,0);break;} while(true) mover(-1,0);",
);
assert.deepEqual(
  [0, 1, 2].map((t) => ctrl.decide(tick(t)).drive),
  [0, 1, -1],
);
ctrl.close();
assert.throws(() => js("mover(1,0)"), /while/);
assert.throws(
  () => js("while(true){while(true){}}").decide(tick(0)),
  /instrucciones/,
);
assert.throws(() => js("while(true) mover(1,NaN)").decide(tick(0)), /finitos/);
console.log("OK · dos fases, memoria, reloj, límites y control de flujo");
function job(dirt: boolean, caos: boolean): RaceJob {
  const race = dirt ? "tierra" : "asfalto";
  return {
    race,
    caos,
    lang: "js",
    code: example(caos).js,
    kit: standardKit(race, caos),
  };
}
const demo = job(false, false);
assert.throws(
  () => validate({ ...demo, kit: { ...demo.kit, motor: 3 } }),
  /presupuesto/,
);
assert.throws(
  () => validate({ ...demo, kit: { ...demo.kit, modulo: "tinta" } }),
  /Caos/,
);
for (const dirt of [false, true])
  for (const caos of [false, true]) {
    const input = job(dirt, caos);
    const r = simulateRace(input),
      end = r.frames.at(-1)!;
    assert.ok(
      Number.isFinite(r.finish) &&
        end.cars[0].s >= track(input.race).length * 2,
    );
    assert.equal(end.cars.length, 6);
    const kinds = new Set(r.frames.flatMap((f) => f.fx.map((e) => e.kind)));
    assert.ok(kinds.has("golpe"));
    if (dirt)
      assert.ok(kinds.has("salto") && r.frames.some((f) => f.sensors.aire));
    for (const gadget of ["lazo", "cometa", "tinta", "pulso"] as const)
      assert.equal(kinds.has(gadget), caos);
    const alt = simulateRace({
      ...input,
      code: example(caos).python,
      lang: "python",
    });
    assert.equal(alt.finish, r.finish);
    assert.deepEqual(r.standings, alt.standings);
    for (const [n, f] of r.frames.entries()) {
      assert.deepEqual(f.cars, alt.frames[n].cars);
      if (n < r.frames.length - 1)
        assert.equal(f.sensors.tiempo, (Math.floor(n / STEP) * STEP) / FPS);
      assert.equal(f.order.line, f.sensors.tiempo < 1 ? 3 : 8);
      for (const c of f.cars)
        assert.ok(
          Number.isFinite(c.s) &&
            Number.isFinite(c.y) &&
            c.life >= 0 &&
            c.life <= 100,
        );
    }
    console.log(
      "OK ·",
      input.race,
      caos ? "Caos" : "Práctica",
      "· JS/Python ·",
      r.position + "º",
      r.finish.toFixed(2) + " s",
    );
  }
const standby = simulateRace({ ...demo, code: "while(true) mover(0,0)" });
assert.equal(standby.finish, Infinity);
const html = readFileSync(
  new URL("../../guias/carreras.html", import.meta.url),
  "utf8",
);
const lessons = [...html.matchAll(/^\s*code:\s*("[^"\n]+"),/gm)].map((m) =>
  JSON.parse(m[1]),
);
assert.equal(lessons.length, 6);
for (const [i, code] of lessons.entries()) {
  const run = simulateRace({ ...job(i === 2 || i === 5, i >= 3), code });
  assert.ok(Number.isFinite(run.finish));
  if (i === 3)
    assert.ok(
      run.frames.some((f) =>
        f.fx.some((e) => e.kind === "lazo" && e.from === 0),
      ),
    );
  if (i === 4) assert.ok(run.frames.some((f) => f.cars[0].repair));
  if (i === 5) {
    assert.ok(run.frames.some((f) => f.order.boost));
    for (const { sensors, order } of run.frames) {
      if (sensors.charco || sensors.aguaDelante)
        assert.equal(order.boost, false);
    }
  }
}
console.log(
  "OK · presupuestos, coche quieto, seis prácticas, lazo y reparación",
);

// A small change to the opening should be enough to change the outcome.
const dirtChaos = job(true, true);
const delayedStart = simulateRace({
  ...dirtChaos,
  code: dirtChaos.code.replace("tiempo < 1", "tiempo < 1.1"),
});
assert.equal(delayedStart.position, 1);
assert.ok(delayedStart.finish < simulateRace(dirtChaos).finish);
console.log("OK · el turbo a los 1.1 s cambia el resultado en tierra");

// Traction comes from the same depth field as the surface shader. Offsets
// within the same cross section can have completely different outcomes.
const dirt = track("tierra"),
  dry = track("asfalto");
const tangent = (s: number) => {
  const p = dirt.at(s);
  return -Math.atan2(p.v, p.u);
};
const full = dirt.surface(364, -1, tangent(364));
assert.equal(full.water, 1);
assert.equal(full.grip, 0.28);
assert.equal(dirt.surface(364, -7, tangent(364)).grip, 0.81);
assert.equal(dry.surface(364, -1, 0).grip, 1);
assert.equal(dry.depth(364, -1), -1);
assert.ok(dirt.surface(-14, -2.35, tangent(-14)).water > 0);
for (let s = 0; s < dirt.length; s += 0.36) {
  for (const d of [-6, -3, 0, 3, 6]) {
    const { water, grip, bias } = dirt.surface(s, d, tangent(s));
    assert.ok(
      water >= 0 &&
        water <= 1 &&
        grip >= 0.28 &&
        grip <= 0.81 &&
        Math.abs(bias) <= 1,
    );
    assert.ok(
      Math.abs(dirt.depth(s + dirt.length, d) - dirt.depth(s, d)) < 1e-8,
    );
    assert.ok(Math.abs(dirt.height(s, d) - dirt.height(s + 0.02, d)) < 0.014);
  }
}
for (const [i, f] of delayedStart.frames.entries()) {
  const p = f.cars[0];
  if (p.air) assert.equal(p.grip + p.water, 0);
  else {
    const contact = dirt.surface(p.s, p.d, p.yaw);
    assert.equal(contact.water, p.water);
    assert.equal(p.grip, contact.grip * (p.slip > 0 ? 0.12 : 1));
  }
  if (i % STEP === 0 && !p.finished) {
    assert.equal(f.sensors.agarre, p.grip);
    assert.equal(f.sensors.charco, p.water > 0.05);
  }
}
assert.ok(
  delayedStart.frames.some(
    (f) => f.cars[0].water === 1 && f.cars[0].grip === 0.28,
  ),
);
assert.ok(
  delayedStart.frames.some((f) => f.sensors.aguaDelante && !f.sensors.charco),
);
console.log("OK · cuatro ruedas, continuidad, agarre, charcos y sensores");
