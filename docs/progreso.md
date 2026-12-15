# Bitácora de Codemageddon

**15 de diciembre de 2026 · Prototipo 03 · Rama `prototipo/carreras-caos`**

Queremos que el jugador escriba una estrategia, vea algo inesperado y entienda qué línea cambiar en el próximo intento. La [guía de uso](../README.md) explica los controles y las reglas. Aquí registramos las decisiones, las pruebas y lo que falta aprender.

## Tres prioridades propuestas

| Orden | Qué queremos resolver | Cómo lo comprobaríamos |
|---|---|---|
| 1 | **Enseñar jugando.** Preparar un reto corto de salida en asfalto y otro de enganche en tierra. Introducir una condición nueva por reto. | Una persona que nunca ha jugado puede cambiar una condición, anticipar el efecto y mejorar su intento sin ayuda. |
| 2 | **Explicar el caos.** Comparar dos repeticiones desde el primer evento distinto. Mostrar cuándo el programa pide una acción y cuándo ocurre. | Al comparar las salidas de abajo, el jugador puede señalar el primer enganche y explicar por qué una orden de lazo puede quedar sin efecto. |
| 3 | **Equilibrar daño y recuperación.** Medir cuánto tiempo se circula con el chasis a cero. Comparar blindaje, suspensión y una parada en boxes. | Encontramos al menos un reto donde reparar mejora el tiempo y otro donde compensa seguir. Comprobamos que ambas estrategias se entienden en la repetición. |

## 15 dic · Qué decidió la carrera en tierra

Versión [0acb1c5](https://github.com/RubenDarioMena/Codemageddon-Autobattler/commit/0acb1c53c6fa8295fdfa0e2cfcbb620888f8dac5) · [Captura de la carrera](carreras.png) · [Cinco prácticas](../guias/carreras.html)

**Decisión de diseño.** El programa de carreras se inicia una vez y conserva variables. Cada vuelta del `while` principal avanza 0.1 s. Los bucles interiores hacen cálculos. Así se pueden escribir fases consecutivas sin pedir al jugador que llame a `paso()`. Sumo conserva su ciclo implícito a 20 Hz. Ambos usan física a 60 Hz.

**Pregunta.** ¿Por qué cambiar `tiempo < 1` a `tiempo < 0.4` cambió el resultado? Al entrar en el segundo ciclo se habilitan dos órdenes. Separamos sus tiempos manteniendo el mismo giro, rivales y equipo inicial de Tierra con Caos.

| Turbo desde | Lazo desde | Primer enganche | Chasis a cero | Puesto | Meta |
|---:|---:|---:|---:|---:|---:|
| 1 s | 1 s | 1.00 s | 37.28 s | 2.º | 77.12 s |
| 0.4 s | 1 s | 1.00 s | 44.62 s | 6.º | Tiempo agotado |
| 1 s | 0.4 s | 0.40 s | Nunca | 1.º | **69.88 s** |
| 0.4 s | 0.4 s | 0.40 s | 49.10 s | 1.º | 75.52 s |
| 2 s | 2 s | 3.90 s | 28.98 s | 6.º | Tiempo agotado |

**Hallazgo.** Adelantar solo el lazo mejoró la referencia en 7.24 s. Adelantar solo el turbo dejó a Kiro fuera de tiempo. Cuatro de las cinco estrategias agotaron el chasis. El carro puede seguir al 55 % de empuje. Estos resultados corresponden a una parrilla determinista y no demuestran que exista una salida óptima para todos los circuitos.

Para probar la mejor salida de esta serie, selecciona **Tierra → Caos**, recupera el equipamiento inicial y pega esto en `kiro.js`.

```js
while (true) {
  mover(1, pista * 1.7);
  if (tiempo >= 1 && !aire && turbo > 0) impulso();
  if (tiempo >= 0.4 && listo && distancia < 12) activar();
}
```

**Reproducción.** Con Node.js 24 y las dependencias de `npm ci`, ejecuta `node --import tsx scripts/salidas.mjs` desde la raíz. El [experimento](../scripts/salidas.mjs) calcula la tabla con el simulador del juego. Conserva estos valores como referencia si cambian las físicas y registra una nueva medición.

**Verificación.** Pasaron `npm test` y `npm run portable`. Las cuatro combinaciones de circuito y modalidad dieron trayectorias equivalentes en los ejemplos de JS y Python. En Chromium, el HTML portátil funcionó sin recursos externos. Se comprobó la navegación entre modos, la recuperación de errores y anchos de 320 a 1280 px.

**Límites.** Rapier resuelve los contactos entre chasis. La suspensión y las barreras usan aproximaciones de juego. Las abolladuras son visuales y el chasis físico solo gira en horizontal. Quedan por explorar vuelcos y deformación que altere las colisiones.

## Hitos anteriores

| Fecha | Cambio | Evidencia |
|---|---|---|
| 13 dic | Sincronizamos la orden de movimiento, la línea activa y los sensores. Añadimos las guías interactivas. | [591ca49](https://github.com/RubenDarioMena/Codemageddon-Autobattler/commit/591ca495956dd516af95fe5198b6ceaa368b094d) · [Ángulo](angulo.png) |
| 13 dic | Kiro y Oni se volvieron programables. Recuperamos pestañas de IDE e incorporamos funciones locales y globales. | `1fc2dfa` · [Duelo](arena.png) |
| 12 dic | Primer sumo con taller, editor y física. Incorporamos una prueba de rendimiento y la compilación portátil. | `d756ea5` · `baca085` · [Simulación](simulacion.png) |

## Para registrar la siguiente iteración

Añadir una entrada encima de la anterior y actualizar las tres prioridades cuando cambie la evidencia.

- **Fecha, versión y rama** con enlace al cambio.
- **Pregunta del jugador** y decisión de diseño que queremos probar.
- **Experimento** con programa, escenario, equipo y variable que cambia.
- **Resultado** con mediciones, captura o vídeo y observaciones de jugadores si las hay.
- **Verificación y límites** con pruebas ejecutadas, problemas abiertos y siguiente decisión.
