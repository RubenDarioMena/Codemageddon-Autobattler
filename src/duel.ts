import R from "@dimforge/rapier3d-compat";
import * as acorn from "acorn";
import * as lezer from "@lezer/python";
import { crearPython, preludio } from "../vendor/lenguaje/index.js";
import { crearInterprete } from "../vendor/interprete/index.js";

import {
  DECISION_STEP,
  HZ,
  LIMIT,
  radius,
  type Build,
  type Job,
} from "./config";
export * from "./config";
export const ready = R.init();
const clamp = (x: number, limit = 1) => Math.max(-limit, Math.min(limit, x));
const distance = (v: R.Vector) => Math.hypot(v.x, v.z);
function brain({ code, lang }: Job, pilot: string) {
  let drive = 0,
    turn = 0,
    line = 0;
  function mover(v: number, w: number) {
    if (!Number.isFinite(v) || !Number.isFinite(w))
      throw Error("mover necesita dos números finitos");
    drive = clamp(v);
    turn = clamp(w);
    line = vm.medir().linea || 0;
  }
  if (lang === "python") {
    const r = crearPython({ lezer }).traducir(code, {
      funciones: [{ nombre: "mover", destino: "mover" }],
    });
    if (!r.ok)
      throw Error(
        pilot +
          " · Python · línea " +
          r.diagnosticos[0].linea +
          " · " +
          r.diagnosticos[0].mensaje,
      );
    code = r.js;
  }
  const vm = crearInterprete({
    acorn,
    presupuesto: 5000,
    globales: { mover, __py: preludio() },
  });
  const source = "(function(){" + code + "\n})()";
  return {
    close: () => vm.liberar(),
    decide(s: ReturnType<typeof sense>) {
      drive = turn = line = 0;
      Object.assign(vm.global, s);
      vm.reiniciarPresupuesto();
      try {
        vm.ejecutar(source);
        vm.vaciarTrabajos();
      } catch (e: any) {
        throw Error(
          pilot +
            " · Línea " +
            (e.linea || e.loc?.line || "?") +
            " · " +
            (e.code === "CBL_PRESUPUESTO"
              ? "Se agotó el presupuesto de instrucciones"
              : e.message || String(e)),
        );
      }
      return { drive, turn, line };
    },
  };
}
function axes(b: R.RigidBody) {
  const { x, y, z, w } = b.rotation();
  const angle = Math.atan2(2 * (w * y - x * z), 1 - 2 * (y * y + z * z));
  return {
    c: Math.cos(angle),
    s: Math.sin(angle),
    up: 1 - 2 * (x * x + z * z),
  };
}
function sense(b: R.RigidBody, other: R.RigidBody, t: number) {
  const p = b.translation(),
    q = other.translation(),
    { c, s } = axes(b),
    dx = q.x - p.x,
    dz = q.z - p.z;
  return {
    centro: Math.atan2(p.z * c + p.x * s, -p.x * c + p.z * s),
    angulo: Math.atan2(-dz * c - dx * s, dx * c - dz * s),
    borde: radius - distance(p),
    distancia: Math.hypot(dx, dz),
    tiempo: t,
    velocidad: distance(b.linvel()),
  };
}
type Command = { drive: number; turn: number; line: number };
function propel(b: R.RigidBody, build: Build, command: Command) {
  const p = b.translation(),
    v = b.linvel(),
    { c, s, up } = axes(b);
  // Approximate differential drive. A single friction budget covers lateral slip and traction.
  if (up < 0.72 || p.y > 0.395 || p.y < 0.25 || distance(p) > radius + 0.25)
    return;
  const forward = c * v.x - s * v.z,
    side = s * v.x + c * v.z;
  const max = build.grip * 9.81;
  const a = clamp(
    (command.drive * 4 - forward) * 6,
    Math.min(max, build.power / build.mass),
  );
  const lateral = clamp(-side * 12, Math.sqrt(Math.max(0, max * max - a * a)));
  const k = b.mass() / HZ;
  b.applyImpulse(
    { x: (c * a + s * lateral) * k, y: 0, z: (-s * a + c * lateral) * k },
    true,
  );
  b.applyTorqueImpulse(
    {
      x: 0,
      y: clamp((command.turn * 3 - b.angvel().y) * 3, 5 * build.grip) * k,
      z: 0,
    },
    true,
  );
}
function sample(
  b: R.RigidBody,
  sensors: ReturnType<typeof sense>,
  cmd: Command,
  wheel: number,
) {
  return {
    wheel,
    p: b.translation(),
    q: b.rotation(),
    v: b.linvel(),
    ...sensors,
    ...cmd,
  };
}
export type Frame = { bots: ReturnType<typeof sample>[]; hit: boolean };
export type Run = { frames: Frame[]; result: string };
export function duel(job: Job): Run {
  const ai = brain(job, "Kiro"),
    rival = job.opponent ? brain(job.opponent, "Oni") : undefined,
    world = new R.World({ x: 0, y: -9.81, z: 0 });
  try {
    world.timestep = 1 / HZ;
    world.createCollider(
      R.ColliderDesc.cylinder(0.24, radius)
        .setTranslation(0, -0.24, 0)
        .setFriction(0.04),
    );
    const builds = [
      job.build,
      job.opponent?.build ?? { mass: 8, power: 49, grip: 0.78 },
    ];
    const bots = builds.map((params, i) => {
      const b = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(i ? 2.35 : -2.35, 0.352, i ? -0.32 : 0.32)
          .setRotation({ x: 0, y: i, z: 0, w: 1 - i })
          .setLinearDamping(0.22)
          .setAngularDamping(1.8)
          .setCcdEnabled(true),
      );
      world.createCollider(
        R.ColliderDesc.roundCuboid(0.74, 0.315, 0.58, 0.035)
          .setMass(params.mass)
          .setFriction(0.06)
          .setRestitution(rival ? 0.49 : 0.17),
        b,
      );
      return b;
    });
    const frames: Frame[] = [];
    const roll = [0, 0];
    let result = "Empate · tiempo agotado",
      end = Infinity,
      cmds: Command[] = [],
      touch = false;
    for (let n = 0; n <= LIMIT * HZ; n++) {
      const sensors = bots.map((b, i) => sense(b, bots[1 - i], n / HZ));
      if (n % DECISION_STEP === 0)
        cmds = [
          ai.decide(sensors[0]),
          rival
            ? rival.decide(sensors[1])
            : {
                drive: n < 21 ? 0.3 : 1,
                turn: clamp(sensors[1].angulo * 1.25),
                line: 0,
              },
        ];
      let contact = false;
      world.contactPair(bots[0].collider(0), bots[1].collider(0), (m) => {
        if (m.numSolverContacts()) contact = true;
      });
      frames.push({
        bots: bots.map((b, i) => sample(b, sensors[i], cmds[i], roll[i])),
        hit: contact && !touch,
      });
      touch = contact;
      const out = bots.map((b) => b.translation().y < -0.15);
      if (end === Infinity && out.some(Boolean)) {
        result = out.every(Boolean)
          ? "Empate · doble salida"
          : out[0]
            ? "Victoria de Oni"
            : "Victoria de Kiro";
        end = n + 21;
      }
      if (n >= end) break;
      bots.forEach((b, i) => propel(b, builds[i], cmds[i]));
      world.step();
      bots.forEach((b, i) => {
        const v = b.linvel(),
          { c, s } = axes(b);
        roll[i] -= (c * v.x - s * v.z) / (0.31 * HZ);
      });
    }
    return { frames, result };
  } finally {
    ai.close();
    rival?.close();
    world.free();
  }
}
