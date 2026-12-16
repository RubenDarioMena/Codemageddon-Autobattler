export function example(caos: boolean) {
  return {
    js: `// Salida · reserva el turbo 1 s
while (tiempo < 1) {
  mover(1, pista * 1.7);
}

// Pista en radianes · + izquierda
while (true) {
  mover(1, pista * 1.7);
  if (!aire && turbo > 0) {
    impulso();
  }${
    caos
      ? `
  if (listo && distancia < 12) {
    activar();
  }`
      : ""
  }
}`,
    python: `# Salida · reserva el turbo 1 s
while tiempo < 1:
    mover(1, pista * 1.7)

# Pista en radianes · + izquierda
while True:
    mover(1, pista * 1.7)
    if not aire and turbo > 0:
        impulso()${
          caos
            ? `
    if listo and distancia < 12:
        activar()`
            : ""
        }`,
  };
}
