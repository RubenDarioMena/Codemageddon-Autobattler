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
assert.equal(lessons.length, 5);
for (const [i, code] of lessons.entries()) {
  const run = simulateRace({ ...job(i === 2, i >= 3), code });
  assert.ok(Number.isFinite(run.finish));
  if (i === 3)
    assert.ok(
      run.frames.some((f) =>
        f.fx.some((e) => e.kind === "lazo" && e.from === 0),
      ),
    );
  if (i === 4) assert.ok(run.frames.some((f) => f.cars[0].repair));
}
console.log(
  "OK · presupuestos, coche quieto, cinco prácticas, lazo y reparación",
);

// A small change to the opening should be enough to change the outcome.
const dirtChaos = job(true, true);
const fastStart = simulateRace({
  ...dirtChaos,
  code: dirtChaos.code.replace("tiempo < 1", "tiempo < 0.4"),
});
assert.equal(fastStart.position, 1);
assert.ok(fastStart.finish < simulateRace(dirtChaos).finish);
console.log("OK · la salida de 0.4 s cambia el resultado en tierra");
