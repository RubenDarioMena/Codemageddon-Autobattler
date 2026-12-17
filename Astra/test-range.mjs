import assert from "node:assert/strict";
import { sandbox } from "./sandbox.mjs";

// Exercise the actual K9 worker with the same messages as the FPS controller.
const source = sandbox()
  .split('<script id="workerCode" type="text/plain">')[1]
  .split("</script>")[0];
let response;
globalThis.self = globalThis;
self.postMessage = (data) => {
  response = structuredClone(data);
};
Function(source)();
async function command(msg) {
  response = undefined;
  await self.onmessage({ data: msg });
  assert.ok(response && !response.error, response?.error);
  return response.units[0];
}
const reset = () => command({ lab: "reset" });
const advance = (steps, shots = []) =>
  command({ lab: "tick", idle: true, steps, shots });
const shot = {
  id: 1,
  weapon: "bullet",
  zone: "chassis",
  dx: 0,
  dz: -1,
  x: 0,
  z: 1.4,
};
const drive = () =>
  command({
    lab: "tick",
    steps: 30,
    programs: [{ id: 1, lang: "js", code: "while(true){mover(1, 0);}" }],
  });
await command({ lab: "add", id: 1, model: 0 });
const straight = await advance(1, [shot]);
assert.ok(straight.sensors.z < 0);
assert.equal(straight.damage.chassis, 94);
assert.equal(straight.sensors.rumbo, 0);
await reset();
const corner = await advance(1, [{ ...shot, x: 1.35 }]);
assert.ok(Math.abs(corner.sensors.rumbo) > 0.001);
await reset();
const acid = { ...shot, zone: "wheel", weapon: "acid" };
const early = await advance(30, [acid]);
assert.equal(early.damage.acid.wheel, 150);
const late = await advance(150);
assert.ok(late.damage.wheel < early.damage.wheel);
assert.equal(late.damage.chassis, 100);
assert.equal(late.damage.wheel, (await advance(60)).damage.wheel);
assert.equal((await reset()).damage, undefined);
const full = (await drive()).sensors.velocidad;
assert.ok(full > 1);
await reset();
const laser = { ...shot, zone: "motor", weapon: "laser" };
const hot = await advance(1, [laser, laser, laser, laser]);
const cooled = await advance(120);
assert.ok(cooled.damage.heat < hot.damage.heat);
const slow = (await drive()).sensors.velocidad;
assert.ok(slow > 0 && slow < full);
await reset();
await advance(1, Array(20).fill(laser));
assert.equal((await drive()).sensors.velocidad, 0);
await command({ lab: "remove", id: 1 });
await command({ lab: "add", id: 1, model: 6 });
const sumo = await advance(1, [shot]);
assert.ok(sumo.sensors.velocidad > straight.sensors.velocidad);
console.log(
  "OK · impulso, giro, calor, corrosión, reinicio, motores y masa en el worker de K9",
);

// Compare each control preset on the same grid and check the two-lap finish.
async function race(input, steps = 0, astra = "reset") {
  response = undefined;
  await self.onmessage({ data: { astra, input, steps } });
  assert.ok(response && !response.error, response?.error);
  return response;
}
const control = {
  scheme: "lock",
  steer: 0,
  lane: 0,
  gas: 1,
  boost: false,
  fire: true,
  aim: null,
  weapon: "bullet",
};
const grid = await race(control);
assert.equal(grid.cars.length, 6);
for (const scheme of ["manual", "lock", "gunner", "twin", "lanes"]) {
  const input = {
    ...control,
    scheme,
    fire: scheme !== "lanes",
    aim: ["manual", "gunner", "twin"].includes(scheme)
      ? grid.cars[0].yaw
      : null,
  };
  const f = await race(input, 60);
  assert.ok(f.hits > 0 && f.cars.some((c) => c.life < 100), scheme);
  assert.ok(f.sensors.velocidad > 0);
}
const parked = await race(
  { ...control, scheme: "manual", gas: 0, fire: false },
  36,
);
assert.ok(parked.sensors.velocidad < 0.1);
const missed = await race({ ...control, scheme: "twin", aim: Math.PI }, 10);
assert.equal(missed.hits, 0);
const left = await race({ ...control, scheme: "lanes", lane: -1 }, 100);
const right = await race({ ...control, scheme: "lanes", lane: 1 }, 100);
assert.ok(left.cars[0].d < right.cars[0].d);
for (const weapon of ["laser", "acid"]) {
  const f = await race({ ...control, weapon }, 12);
  assert.ok(f.status.some(Boolean));
}
const auto = { ...control, scheme: "gunner", fire: false };
await race(auto);
const finish = await race(auto, 7200, "step");
assert.ok(finish.done && finish.progress === 1 && finish.elapsed < 120);
assert.deepEqual((await race(control)).cars, grid.cars);
console.log(
  "OK · cinco esquemas, puntería, carriles, efectos, dos vueltas y reinicio",
);
