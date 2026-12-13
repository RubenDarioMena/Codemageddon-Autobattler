export const DECISION_STEP = 3;
export const HZ = 60,
  LIMIT = 30,
  radius = 4.8;

export const defaults = {
  js: `// Estrategia de empuje
const giro = angulo * 1.5;

if (borde < 0.8) {
  // Evita salir de la arena
  mover(-1, 0);
} else {
  // Avanza hacia el rival
  mover(1, giro);
}`,
  python: `# Estrategia de empuje
giro = angulo * 1.5

if borde < 0.8:
    # Evita salir de la arena
    mover(-1, 0)
else:
    # Avanza hacia el rival
    mover(1, giro)`,
};
export type Build = { mass: number; power: number; grip: number };
export const standard: Build = { mass: 8, power: 64, grip: 0.95 };
export type Job = {
  code: string;
  lang: string;
  build: Build;
  opponent?: Omit<Job, "opponent">;
};

export const pilots = [
  {
    name: "Kiro",
    build: { mass: 7, power: 86, grip: 1.12 },
    js: `// KIRO  /  Finta y retorno
const giro = angulo * 1.7;

if (borde < 2.2 && distancia < 1.7) {
  // Cede el paso y pivota
  mover(-1, -1);
} else if (distancia > 3) {
  // Entra en diagonal
  mover(1, giro + 1.15);
} else {
  mover(1, giro);
}`,
    python: `# KIRO  /  Finta y retorno
giro = angulo * 1.7

if borde < 2.2 and distancia < 1.7:
    mover(-1, -1)
elif distancia > 3:
    mover(1, giro + 1.15)
else:
    mover(1, giro)`,
  },
  {
    name: "Oni",
    build: { mass: 10, power: 85, grip: 0.93 },
    js: `// ONI  /  Empuje por ciclos
if (borde < 1.1 && distancia > 2) {
  // Recupera el centro
  mover(0.2, centro);
} else if (tiempo % 2.5 > 1.75) {
  // Toma distancia
  mover(-1, angulo);
} else {
  mover(1, angulo * 1.35);
}`,
    python: `# ONI  /  Empuje por ciclos
if borde < 1.1 and distancia > 2:
    mover(0.2, centro)
elif tiempo % 2.5 > 1.75:
    mover(-1, angulo)
else:
    mover(1, angulo * 1.35)`,
  },
];
export type Lang = "js" | "python";
export function exhibition(lang: Lang = "js"): Job {
  const [me, other] = pilots.map((p) => ({
    build: p.build,
    code: p[lang],
    lang,
  }));
  return { ...me, opponent: other };
}
