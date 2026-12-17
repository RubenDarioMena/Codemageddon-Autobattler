import type {
  World,
  EventQueue,
  RigidBody,
  Collider,
} from "@dimforge/rapier3d-compat";
import type { Weapon } from "./damage";

export type Scheme = "manual" | "lock" | "gunner" | "twin" | "lanes";
export interface Command {
  scheme: Scheme;
  steer: number;
  gas: number;
  boost: boolean;
  lane: number;
  fire: boolean;
  weapon: Weapon;
  aim: number | null;
}
type Order = {
  drive: number;
  turn: number;
  boost: boolean;
  activate: boolean;
  line: number;
};
type Car = {
  body: RigidBody;
  collider: Collider;
  s: number;
  d: number;
  life: number;
  flash: number;
  finished: number;
  i: number;
  order: Order;
  yaw: number;
  boost: number;
};
export type CarFrame = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  s: number;
  d: number;
  finished: boolean;
  life: number;
};
type Sensors = {
  velocidad: number;
  pista: number;
  puesto: number;
  turbo: number;
  vuelta: number;
};
type Track = {
  length: number;
  at(s: number, d?: number): { x: number; z: number };
};
interface Engine {
  World: typeof World;
  EventQueue: typeof EventQueue;
  track(id: string): Track;
  create(w: World, t: Track, id: number, kit: object): Car;
  sensors(c: Car, cars: Car[], t: Track, seconds: number): Sensors;
  ai(c: Car, s: Sensors): Order;
  drive(c: Car, t: Track): void;
  project(c: Car, t: Track, fx: object[]): void;
  frame(c: Car): CarFrame;
  hit(c: Car, power: number): void;
  landing(a: Car, b: Car, power: number): void;
}
export interface Shot {
  weapon: Weapon;
  from: Point;
  to: Point;
  target: number;
}
type Point = { x: number; y: number; z: number };
export interface Frame {
  cars: CarFrame[];
  sensors: Sensors;
  elapsed: number;
  done: boolean;
  progress: number;
  shots: Shot[];
  hits: number;
  fired: number;
  target: number;
  fx: object[];
  status: string[];
}
const clamp = (v: number) => Math.max(-1, Math.min(1, v));
const angle = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
export const defaultControl: Command = {
  scheme: "lock",
  gas: 1,
  steer: 0,
  boost: false,
  fire: false,
  lane: 0,
  weapon: "bullet",
  aim: null,
};

// The original K9 race computes a complete replay in one call. Keep the world
// alive between input samples instead. Only the dedicated Astra route uses it.
export function createRace(k: Engine) {
  const world = new k.World({ x: 0, y: -21, z: 0 }),
    queue = new k.EventQueue(true);
  world.timestep = 1 / 60;
  const track = k.track("asfalto");
  const cars = Array.from({ length: 6 }, (_, i) =>
    k.create(world, track, i, {
      motor: i === 0 ? 3 : 2,
      blindaje: 1,
      muelles: 1,
      modulo: "nada",
    }),
  );
  const bodies = new Map(cars.map((c) => [c.collider.handle, c]));
  const player = cars[0],
    heat = cars.map(() => 0),
    acid = cars.map(() => 0);
  let ticks = 0,
    cool = 0,
    hits = 0,
    fired = 0;
  const sense = (c: Car) => k.sensors(c, cars, track, ticks / 60);
  const done = () => Number.isFinite(player.finished) || ticks >= 7200;
  function order(input: Command) {
    const s = sense(player);
    let turn = input.steer;
    if (input.scheme === "lanes" || input.scheme === "gunner") {
      const p = player.body.translation(),
        goal = track.at(
          player.s + 8 + s.velocidad * 0.21,
          input.scheme === "lanes" ? input.lane * 4.7 : 0,
        );
      turn = clamp(
        1.73 * angle(Math.atan2(p.z - goal.z, goal.x - p.x) - player.yaw),
      );
    } else if (input.scheme !== "manual") {
      turn = clamp(turn + 0.55 * s.pista);
    }
    return {
      drive: input.gas,
      turn,
      boost: input.boost,
      activate: false,
      line: 0,
    };
  }
  function point(c: Car) {
    const { x, y, z } = c.body.translation();
    return { x, y: y + 0.48, z };
  }
  function aim(input: Command) {
    const from = point(player);
    let best = Infinity,
      target = -1;
    // Null means assisted targeting. A supplied angle always uses a straight ray.
    for (const c of cars.slice(1)) {
      if (Number.isFinite(c.finished)) continue;
      const p = point(c),
        x = p.x - from.x,
        z = p.z - from.z,
        dist = Math.hypot(x, z);
      if (dist > 47) continue;
      const bearing = Math.atan2(-z, x);
      const offset = Math.abs(angle(bearing - (input.aim ?? player.yaw)));
      if (input.aim === null) {
        if (offset > (input.scheme === "lanes" ? 0.48 : 1.26)) continue;
      } else if (offset > Math.PI / 2 || dist * Math.sin(offset) > 1.75)
        continue;
      if (dist < best) {
        target = c.i;
        best = dist;
      }
    }
    return target;
  }
  function fire(input: Command, target: number): Shot {
    const { weapon } = input,
      from = point(player),
      theta = input.aim ?? player.yaw;
    const to =
      target > 0
        ? point(cars[target])
        : {
            x: from.x + 44 * Math.cos(theta),
            y: from.y,
            z: from.z - 44 * Math.sin(theta),
          };
    from.y += 0.77;
    cool = { bullet: 10, laser: 6, acid: 32 }[weapon];
    fired++;
    if (target > 0) {
      const c = cars[target];
      hits++;
      if (weapon === "bullet") {
        const x = to.x - from.x,
          z = to.z - from.z,
          d = Math.hypot(x, z) || 1;
        c.body.applyImpulse(
          { x: (1.75 * x) / d, y: 0.45, z: (1.75 * z) / d },
          true,
        );
        k.hit(c, 4.8);
      } else if (weapon === "laser") {
        heat[target] = Math.min(1, heat[target] + 0.18);
        k.hit(c, 1.7 + heat[target] * 3.3);
      } else {
        acid[target] = Math.min(360, acid[target] + 180);
        k.hit(c, 2);
      }
    }
    return { weapon, from, to, target };
  }
  function step(input: Command, count: number): Frame {
    const shots: Shot[] = [];
    for (let j = 0; j < count && !done(); j++, ticks++) {
      if (ticks % 6 === 0)
        for (const c of cars.slice(1)) c.order = k.ai(c, sense(c));
      player.order = order(input);
      if (--cool <= 0 && (input.fire || input.scheme === "lanes")) {
        const target = aim(input);
        if (input.scheme !== "lanes" || target > 0)
          shots.push(fire(input, target));
      }
      for (const c of cars) {
        heat[c.i] = Math.max(0, heat[c.i] - 0.009);
        if (acid[c.i] > 0) {
          acid[c.i]--;
          c.life = Math.max(0, c.life - 0.126);
        }
        k.drive(c, track);
      }
      world.step(queue);
      queue.drainContactForceEvents((ev) => {
        const a = bodies.get(ev.collider1()),
          b = bodies.get(ev.collider2());
        if (!a || !b) return;
        const impulse = ev.totalForceMagnitude() / 60,
          vertical = Math.abs(ev.maxForceDirection().y);
        if (vertical > 0.65) k.landing(a, b, impulse * vertical);
        if (impulse >= 1.2 && !(a.flash > 0 && b.flash > 0)) {
          k.hit(a, impulse * 0.58);
          k.hit(b, impulse * 0.58);
        }
      });
      for (const c of cars) {
        k.project(c, track, []);
        if (c.s >= 2 * track.length && !Number.isFinite(c.finished)) {
          c.finished = (ticks + 1) / 60;
          c.collider.setEnabled(false);
        }
      }
    }
    return {
      cars: cars.map((c) => k.frame(c)),
      sensors: sense(player),
      elapsed: ticks / 60,
      done: done(),
      progress: Math.max(0, Math.min(1, player.s / (2 * track.length))),
      shots,
      hits,
      fired,
      target: aim(input),
      fx: [],
      status: cars.map((_, i) =>
        acid[i] > 0 ? "Ácido" : heat[i] > 0.05 ? "Calor" : "",
      ),
    };
  }
  return {
    step,
    close() {
      world.free();
      queue.free();
    },
  };
}
