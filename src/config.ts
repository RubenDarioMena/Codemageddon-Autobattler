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
export type Job = { code: string; lang: string; build: Build };
