import R from "@dimforge/rapier3d-compat";
import { track, width, type Road } from "./track";
import {
  FPS,
  STEP,
  LAPS,
  MAX_TIME,
  type RaceJob,
  type Gadget,
  type Kit,
  validate,
  racers,
  budget,
  gadgets,
  modules,
} from "./setup";
import { pilot, limit, idle, type Order, type Sensors } from "./program";

const dt = 1 / FPS,
  sin = Math.sin,
  cos = Math.cos,
  hypot = Math.hypot;
function angle(a: number) {
  return Math.atan2(sin(a), cos(a));
}
type Point = { x: number; y: number; z: number };
export type Effect = Point & {
  kind: Gadget | "golpe" | "salto";
  from: number;
  to: number;
  age: number;
};
type Vehicle = ReturnType<typeof vehicle>;
function vehicle(world: R.World, road: Road, i: number, kit: Kit) {
  const s = -14 + Math.floor(i / 2) * 5.7,
    d = i % 2 ? 2.35 : -2.35,
    p = road.at(s, d),
    yaw = -Math.atan2(p.v, p.u);
  const body = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(p.x, p.y + 0.72, p.z)
      .setRotation({ x: 0, y: sin(yaw / 2), z: 0, w: cos(yaw / 2) })
      .enabledRotations(false, true, false)
      .setCcdEnabled(true)
      .setAngularDamping(1.6),
  );
  const collider = world.createCollider(
    R.ColliderDesc.roundCuboid(1.62, 0.54, 1.4, 0.14)
      .setMass(1 + kit.blindaje * 0.14)
      .setRestitution(0.55)
      .setFriction(0.15)
      .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS),
    body,
  );
  return {
    body,
    collider,
    i,
    s,
    d,
    kit,
    life: 100,
    yaw,
    surface: road.surface(s, d, yaw),
    spin: 0,
    pitch: 0,
    bank: 0,
    cooldown: 0,
    boost: 100,
    slip: 0,
    flash: 0,
    ground: true,
    compress: 0,
    boosting: false,
    order: idle(),
    finished: Infinity,
    repair: false,
  };
}
function nearby(c: Vehicle, cars: Vehicle[]) {
  const p = c.body.translation();
  let dist = Infinity,
    bearing = 0;
  for (const b of cars) {
    if (c === b || b.finished < Infinity) continue;
    const q = b.body.translation(),
      r = hypot(q.x - p.x, q.z - p.z);
    if (r < dist) {
      dist = r;
      bearing = angle(Math.atan2(p.z - q.z, q.x - p.x) - c.yaw);
    }
  }
  return { dist: Number.isFinite(dist) ? dist : 1000, bearing };
}
function rank(c: Vehicle, cars: Vehicle[]) {
  return (
    1 +
    cars.filter(
      (b) => b.finished < c.finished || (c.finished === Infinity && b.s > c.s),
    ).length
  );
}
function sense(c: Vehicle, cars: Vehicle[], road: Road, t: number): Sensors {
  const v = c.body.linvel(),
    p = c.body.translation(),
    speed = hypot(v.x, v.z);
  const a = road.at(c.s + 8 + speed * 0.21);
  const { dist, bearing } = nearby(c, cars);
  return {
    tiempo: t,
    charco: c.ground && c.surface.water > 0.05,
    agarre: contactGrip(c),
    aguaDelante: road.depth(c.s + Math.max(5, speed * 0.52), c.d) > 0,
    pista: angle(Math.atan2(p.z - a.z, a.x - p.x) - c.yaw),
    velocidad: speed,
    lateral: c.d,
    borde: width - Math.abs(c.d),
    angulo: bearing,
    distancia: dist,
    turbo: c.boost,
    aire: !c.ground,
    vida: c.life,
    listo: c.cooldown <= 0 && c.kit.modulo !== "nada",
    boxes: inPit(c, road),
    vuelta: Math.max(1, Math.floor(c.s / road.length) + 1),
    puesto: rank(c, cars),
    meta: road.wrap(c.s + road.length / 2) - road.length / 2,
    pendiente: (road.height(c.s + 4, c.d) - road.height(c.s, c.d)) / 4,
  };
}
function bot(c: Vehicle, s: Sensors): Order {
  const i = c.i,
    weave = sin(s.tiempo * 0.85 + i * 2) * 0.14;
  return {
    drive: 0.95 - 0.09 * cos(i * 2 + s.tiempo * 0.9),
    turn: limit(s.pista * 1.65 + weave),
    line: 0,
    boost: s.tiempo > i * 0.56 && sin(s.tiempo + i) > -0.2,
    activate: s.listo && s.distancia < 15 && s.tiempo > i * 0.55,
  };
}
function inPit(c: Vehicle, road: Road) {
  const s = road.wrap(c.s);
  return s > 6 && s < 32 && c.d > 4;
}
function hit(c: Vehicle, damage: number) {
  c.life = Math.max(0, c.life - damage / (1 + 0.45 * c.kit.blindaje));
  c.flash = 0.22;
}
function kick(c: Vehicle, x: number, y: number, z: number) {
  c.body.applyImpulse({ x, y, z }, true);
}
function spawn(c: Vehicle, cars: Vehicle[], effects: Effect[], road: Road) {
  const kind = c.kit.modulo;
  if (
    c.finished < Infinity ||
    !c.order.activate ||
    c.cooldown > 0 ||
    kind === "nada"
  )
    return;
  const p = c.body.translation();
  let to = -1;
  if (kind !== "tinta") {
    let score = Infinity;
    for (const r of cars) {
      if (c === r || Number.isFinite(r.finished)) continue;
      const q = r.body.translation(),
        dist = hypot(q.x - p.x, q.y - p.y, q.z - p.z);
      const a = Math.abs(angle(Math.atan2(p.z - q.z, q.x - p.x) - c.yaw));
      const sway = c.ground
        ? Math.abs(c.bank) * 0.7
        : 0.42 - 0.09 * c.kit.muelles;
      if (
        kind === "cometa"
          ? r.s <= c.s || dist > 44
          : dist > (kind === "lazo" ? 21 : 16) || a > 0.86 - sway
      )
        continue;
      if (dist < score) {
        to = r.i;
        score = dist;
      }
    }
    if (to < 0) return;
  }
  if (kind === "tinta") {
    p.x -= cos(c.yaw) * 2.7;
    p.z += sin(c.yaw) * 2.7;
    const spot = road.project(c.s, p.x, p.z);
    p.y = road.height(spot.s, spot.d) + 0.07;
  }
  if (kind === "pulso") {
    const r = cars[to],
      q = r.body.translation();
    hit(r, 5);
    kick(r, 1.8 * cos(c.yaw), 3, -1.8 * sin(c.yaw));
    r.body.setAngvel({ x: 0, y: r.d > 0 ? -2.7 : 2.7, z: 0 }, true);
    effects.push({ kind: "golpe", ...q, from: to, to: -1, age: 0 });
  }
  c.cooldown = { pulso: 1.5, lazo: 3.8, tinta: 4, cometa: 5 }[kind];
  effects.push({ kind, ...p, from: c.i, to, age: 0 });
}
function apply(e: Effect, cars: Vehicle[]) {
  const a = cars[e.from],
    b = cars[e.to],
    p = a.body.translation();
  e.age += dt;
  if (e.kind === "tinta") {
    for (const c of cars) {
      const q = c.body.translation();
      if (
        c !== a &&
        c.finished === Infinity &&
        c.ground &&
        hypot(q.x - e.x, q.z - e.z) < 2.3
      ) {
        c.slip = 1.05;
        c.body.setAngvel({ x: 0, y: c.d < 0 ? 4 : -4, z: 0 }, true);
        return false;
      }
    }
    return e.age < 6;
  }
  if (e.kind === "lazo") {
    const q = b.body.translation(),
      x = q.x - p.x,
      z = q.z - p.z,
      d = hypot(x, z) || 1;
    const pull = (limit((d - 4) * 5, 48) * dt) / d;
    kick(a, x * pull, 0, z * pull);
    kick(b, -x * pull, 0, -z * pull);
    return d < 27 && e.age < 0.8;
  }
  if (e.kind === "cometa") {
    const q = b.body.translation(),
      x = q.x - e.x,
      z = q.z - e.z,
      y = q.y - e.y,
      d = hypot(x, y, z);
    if (d < 1.9) {
      kick(b, 0, 12, 0);
      hit(b, 9);
      e.kind = "golpe";
      e.age = 0;
      return true;
    }
    const step = (dt * 42) / d;
    e.x += step * x;
    e.z += step * z;
    e.y += step * y;
    return e.age < 2;
  }
  return e.age < (e.kind === "pulso" ? 0.2 : 0.48);
}
function contactGrip(c: Vehicle) {
  return c.ground ? c.surface.grip * (c.slip > 0 ? 0.12 : 1) : 0;
}
function drive(c: Vehicle, road: Road) {
  const b = c.body,
    p = b.translation(),
    v = b.linvel(),
    order = c.order;
  const u = cos(c.yaw),
    w = -sin(c.yaw),
    forward = u * v.x + w * v.z,
    side = -w * v.x + u * v.z;
  c.cooldown = Math.max(0, c.cooldown - dt);
  c.flash = Math.max(0, c.flash - dt);
  c.slip = Math.max(0, c.slip - dt);
  c.boosting = c.ground && order.boost && c.boost > (c.boosting ? 0.6 : 12);
  c.boost = limit(c.boost + (c.boosting ? -36 : 5) * dt - 50, 50) + 50;
  c.repair = inPit(c, road) && c.ground && hypot(v.x, v.z) < 14 && c.life < 100;
  if (c.repair) c.life = Math.min(100, c.life + 45 * dt);
  const suspension = c.kit.muelles,
    grip = c.ground ? contactGrip(c) : 0.05;
  const water = c.ground ? c.surface.water : 0;
  const response = (road.dirt ? 5 + 0.8 * suspension : 8) * grip;
  const drag = 0.26 + 0.014 * Math.abs(forward),
    a =
      (order.drive *
        (12 + 1.7 * c.kit.motor - 0.48 * c.kit.blindaje) *
        (0.55 + 0.0045 * c.life) +
        (c.boosting ? 19 : 0)) *
        (road.dirt && c.ground && c.slip <= 0 ? Math.sqrt(grip) : grip) -
      forward * (drag + 0.105 * water);
  // Standing water weakens lateral bite more than engine response.
  const lateral = -side * response * (1 - 0.52 * water);
  const yawRate = b.angvel().y,
    target =
      order.turn * 2.35 * (1 - 0.39 * water) +
      (c.ground ? c.surface.bias * limit(forward / 20) * 0.31 : 0);
  b.setAngvel(
    {
      x: 0,
      y: limit(yawRate + (target - yawRate) * dt * 10 * grip, 4.5),
      z: 0,
    },
    true,
  );
  b.setLinvel(
    {
      x: v.x + (u * a - w * lateral) * dt,
      y: v.y,
      z: v.z + (w * a + u * lateral) * dt,
    },
    true,
  );
  c.spin += (forward * dt) / 0.54;
  const h = road.height(c.s, c.d);
  const grade =
    (road.height(c.s + 1.45, c.d) - road.height(c.s - 1.45, c.d)) / 2.9;
  const tilt = c.ground
    ? Math.atan(grade) * 0.84 - 0.012 * (order.drive + (c.boosting ? 1 : 0))
    : -0.15;
  c.pitch += limit(tilt - c.pitch) * dt * (c.ground ? 13 : 3);
  c.bank +=
    dt *
    (9 + suspension) *
    (limit(yawRate * forward * 0.005, 0.32) +
      sin(c.s * 1.3) *
        Math.min(0.1, Math.abs(h + 0.72 - p.y)) *
        (1 - 0.25 * suspension) -
      c.bank);
}
function contact(c: Vehicle, road: Road, fx: Effect[]) {
  const b = c.body,
    p = b.translation(),
    v = b.linvel(),
    q = b.rotation();
  c.yaw = angle(2 * Math.atan2(q.y, q.w));
  const old = road.height(c.s, c.d);
  const { s, d } = road.project(c.s, p.x, p.z);
  c.s = s;
  c.d = limit(d, width - 1.58);
  if (d !== c.d) {
    const edge = road.at(s, c.d),
      outward = Math.sign(d) * (v.z * edge.u - v.x * edge.v);
    p.x = edge.x;
    p.z = edge.z;
    if (outward > 0) {
      v.x += 1.52 * outward * Math.sign(d) * edge.v;
      v.z -= 1.52 * outward * Math.sign(d) * edge.u;
      if (outward > 3) {
        hit(c, outward * 0.28);
        fx.push({ kind: "golpe", ...p, from: c.i, to: -1, age: 0 });
      }
    }
  }
  const h = road.height(s, c.d),
    rel = v.y - (h - old) / dt;
  const gap = p.y - h - 0.72;
  const k = c.kit.muelles;
  if (gap < 0) {
    if (!c.ground && rel < -6)
      fx.push({ kind: "salto", ...p, from: c.i, to: -1, age: 0 });
    c.compress = limit(-gap, 0.24);
    v.y += Math.max(0, -gap * (490 + 55 * k) - rel * (13 + k * 3)) * dt;
    if (gap < -0.29) {
      p.y = h + 0.43;
      v.y = Math.max(
        v.y,
        Math.min(13, (h - old) / dt - rel * (0.3 - 0.06 * k)),
      );
    }
    v.y = limit(v.y, 16);
  } else c.compress = 0;
  c.ground = gap < 0.1;
  c.surface = road.surface(s, c.d, c.yaw);
  b.setTranslation(p, true);
  b.setLinvel(v, true);
}
function pose(c: Vehicle) {
  return {
    ...c.body.translation(),
    finished: c.finished < Infinity,
    s: c.s,
    d: c.d,
    yaw: c.yaw,
    spin: c.spin,
    steer: c.order.turn * 0.36,
    pitch: c.pitch,
    bank: c.bank,
    flash: c.flash,
    compress: c.compress,
    boost: c.boosting,
    repair: c.repair,
    slip: c.slip,
    grip: contactGrip(c),
    water: c.ground ? c.surface.water : 0,
    life: c.life,
    air: !c.ground,
  };
}
export type Pose = ReturnType<typeof pose>;
export type RaceFrame = {
  cars: Pose[];
  fx: Effect[];
  sensors: Sensors;
  order: Order;
};
export function simulateRace(job: RaceJob) {
  validate(job);
  const road = track(job.race),
    player = pilot(job);
  const world = new R.World({ x: 0, y: -21, z: 0 }),
    events = new R.EventQueue(true);
  world.timestep = dt;
  try {
    const cars = racers.map((_, i) => {
      if (i === 0) return vehicle(world, road, i, job.kit);
      const modulo = job.caos ? modules[i] : "nada";
      const credits = budget(job) - gadgets[modulo].price;
      const motor = Math.min(
        Math.floor(credits / 2),
        i === 2 || i === 5 ? 3 : 2,
      );
      const muelles = Math.min(credits - motor * 2, road.dirt ? 3 : 1);
      return vehicle(world, road, i, {
        motor,
        muelles,
        blindaje: Math.min(3, credits - motor * 2 - muelles),
        modulo,
      });
    });
    const byHandle = new Map(cars.map((c) => [c.collider.handle, c]));
    const frames: RaceFrame[] = [];
    let fx: Effect[] = [],
      sensors!: Sensors;
    const me = cars[0];
    for (let n = 0; n <= MAX_TIME * FPS; n++) {
      if (n % STEP === 0 && n < MAX_TIME * FPS && me.finished === Infinity) {
        sensors = sense(me, cars, road, n / FPS);
        for (const c of cars)
          c.order =
            c.i === 0
              ? player.decide(sensors)
              : bot(c, sense(c, cars, road, n / FPS));
        for (const c of cars) spawn(c, cars, fx, road);
      }
      frames.push({
        cars: cars.map(pose),
        fx: fx.map((e) => ({ ...e })),
        order: me.order,
        sensors,
      });
      if (me.finished < Infinity || n === MAX_TIME * FPS) break;
      for (const c of cars) drive(c, road);
      fx = fx.filter((e) => apply(e, cars));
      world.step(events);
      events.drainContactForceEvents((e) => {
        const a = byHandle.get(e.collider1())!,
          b = byHandle.get(e.collider2())!;
        const force = e.totalForceMagnitude() * dt;
        if (force < 1.2 || (a.flash > 0 && b.flash > 0)) return;
        const p = a.body.translation(),
          q = b.body.translation();
        fx.push({
          kind: "golpe",
          x: (p.x + q.x) / 2,
          y: (p.y + q.y) / 2,
          z: (p.z + q.z) / 2,
          from: a.i,
          to: b.i,
          age: 0,
        });
        hit(a, force * (road.dirt ? 0.32 : 0.58));
        hit(b, force * (road.dirt ? 0.32 : 0.58));
      });
      for (const c of cars) {
        contact(c, road, fx);
        if (c.s >= LAPS * road.length && c.finished === Infinity) {
          c.finished = (n + 1) / FPS;
          c.collider.setEnabled(false);
        }
      }
    }
    return {
      frames,
      position: rank(me, cars),
      finish: me.finished,
      standings: cars.map((c) => c.finished),
    };
  } finally {
    world.free();
    events.free();
    player.close();
  }
}
export type RaceRun = ReturnType<typeof simulateRace>;
