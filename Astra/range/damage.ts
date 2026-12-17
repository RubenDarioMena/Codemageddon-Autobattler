// All durations in 60 Hz physics steps. Impulses use the sandbox's scaled masses.
import type { RigidBody } from "@dimforge/rapier3d-compat";

export type Weapon = "bullet" | "laser" | "acid";
export type Zone = "chassis" | "motor" | "wheel";
export interface Hit {
  id: number;
  weapon: Weapon;
  zone: Zone;
  x: number;
  z: number;
  dx: number;
  dz: number;
}
export function fresh() {
  return {
    chassis: 100,
    motor: 100,
    wheel: 100,
    flash: 0,
    heat: 0,
    acid: { chassis: 0, motor: 0, wheel: 0 },
  };
}
export type Damage = ReturnType<typeof fresh>;
type Unit = { id: number; body: RigidBody; damage?: Damage };

export function hit(units: Unit[], shot: Hit) {
  const unit = units.find((u) => u.id === shot.id);
  if (!unit) return;
  const d = (unit.damage ??= fresh());
  const { weapon, zone } = shot;
  d.flash = 0.19;
  if (weapon === "acid") {
    d.acid[zone] = Math.min(360, d.acid[zone] + 180);
    return;
  }
  if (weapon === "laser") {
    d.heat = Math.min(1, d.heat + 0.16);
    d[zone] = Math.max(0, d[zone] - (2 + 4 * d.heat));
    return;
  }
  // Apply at the contact point, not at the centre of mass. Rapier resolves yaw.
  unit.body.applyImpulseAtPoint(
    { x: shot.dx * 2.5, y: 0, z: shot.dz * 2.5 },
    { x: shot.x, y: 0, z: shot.z },
    true,
  );
  d[zone] = Math.max(0, d[zone] - 6);
}

export function tick(unit: Unit) {
  const d = unit.damage;
  if (!d) return;
  d.flash = Math.max(0, d.flash - 1 / 60);
  d.heat = Math.max(0, d.heat - 0.008);
  for (const zone of ["chassis", "wheel", "motor"] as const) {
    if (d.acid[zone] > 0) {
      d.acid[zone]--;
      d[zone] = Math.max(0, d[zone] - 0.15);
    }
  }
}

export function drive(d?: Damage) {
  return !d ? 1 : d.chassis <= 0 ? 0 : d.motor / 100;
}
export function grip(d?: Damage) {
  return d ? 0.15 + (0.85 * d.wheel) / 100 : 1;
}
