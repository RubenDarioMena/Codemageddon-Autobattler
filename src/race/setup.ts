import type { TrackID } from "./track";
export const FPS = 60,
  STEP = 6,
  LAPS = 2,
  MAX_TIME = 80;
export const racers = ["Kiro", "Vega", "Mako", "Iris", "Volt", "Cobre"];
export const paint = [
  "#ffb51b",
  "#ff3858",
  "#13dbce",
  "#b96aff",
  "#98e839",
  "#338aff",
];
export const gadgets = {
  nada: {
    price: 0,
    label: "Sin módulo",
    info: "Invierte el saldo en el chasis.",
  },
  pulso: {
    price: 2,
    label: "Pulso",
    info: "Destello frontal. Desvía al rival cercano y causa 5 de daño antes del blindaje.",
  },
  lazo: {
    price: 3,
    label: "Lazo",
    info: "Une dos carros con un resorte durante 0.8 s. Te arrastra hacia el que va delante.",
  },
  tinta: {
    price: 2,
    label: "Tinta",
    info: "Deja un charco violeta durante 6 s. Quien lo pisa pierde agarre y gira.",
  },
  cometa: {
    price: 5,
    label: "Cometa",
    info: "Una esfera de energía persigue al siguiente carro durante 2 s y lo lanza al aire.",
  },
};
export type Gadget = keyof typeof gadgets;
export type Kit = {
  motor: number;
  blindaje: number;
  muelles: number;
  modulo: Gadget;
};
export type Setup = { race: TrackID; caos: boolean; kit: Kit };
export type RaceJob = Setup & { code: string; lang: string };
export const budget = ({ race, caos }: Pick<Setup, "race" | "caos">) =>
  (race === "tierra" ? 8 : 6) + (caos ? 3 : 0);
export const cost = (k: Kit) =>
  2 * k.motor + k.blindaje + k.muelles + gadgets[k.modulo].price;
export function standardKit(race: TrackID, caos: boolean): Kit {
  return {
    motor: 2,
    blindaje: 1,
    muelles: race === "tierra" ? 3 : 1,
    modulo: caos ? "lazo" : "nada",
  };
}
export function validate(job: Setup) {
  const k = job.kit;
  if (
    ![k.motor, k.blindaje, k.muelles].every(
      (v) => Number.isInteger(v) && v >= 0 && v <= 3,
    ) ||
    !Object.hasOwn(gadgets, k.modulo)
  )
    throw Error("Pieza inválida");
  if (!job.caos && k.modulo !== "nada")
    throw Error("Los módulos solo están disponibles en Caos");
  if (cost(k) > budget(job)) throw Error("Superas el presupuesto del circuito");
}
export const modules: Gadget[] = [
  "nada",
  "pulso",
  "tinta",
  "lazo",
  "cometa",
  "pulso",
];
