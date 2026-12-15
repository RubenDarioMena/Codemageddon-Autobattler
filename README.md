# Codemageddon: Autobattler

[Bitácora de progreso, experimentos y prioridades](docs/progreso.md)

## Prototipo 03 · Carreras

Abre **Carreras ↗** desde sumo o usa la ruta `/#carreras` en el servidor local. La compilación portátil genera también `dist/Codemageddon-Carreras.html`, que empieza directamente en la parrilla. Ambos HTML contienen el juego completo y las guías.

![Kiro saltando con el pelotón en el circuito de tierra](docs/carreras.png)

Tienes dos vueltas y 80 segundos. Kiro es el número 07, de color amarillo. Cinco rivales autónomos compiten con el mismo presupuesto máximo que tú. En **Práctica** puedes empujar y usar el turbo. **Caos** añade módulos programables. Cambia las piezas en **Taller** y pulsa **Ejecutar**. El navegador guarda por separado el código de cada circuito, modalidad y lenguaje. Las piezas y el intento anterior se conservan durante la sesión de carreras.

| Circuito | Práctica | Caos | Qué probar |
|---|---:|---:|---|
| Asfalto · Apex | 6 cr | 9 cr | Salir entre dos rivales y disputar la primera curva. |
| Tierra · Dust | 8 cr | 11 cr | Usar los desniveles para despegar y medir la pérdida de agarre al aterrizar. |

### Primer experimento

Selecciona **Tierra → Caos** con las piezas iniciales. Prueba el ejemplo. Después cambia únicamente `tiempo < 1` por `tiempo < 0.4` y ejecuta. En la versión de referencia, Kiro pasa de segundo en 77.12 s a primero en 75.52 s. El indicador compara la distancia recorrida con tu intento anterior en ese reto. Al terminar muestra su posición y tiempo. **Acción** busca el siguiente impacto, aterrizaje o activación de Kiro. **Seguir** alterna entre tres cámaras. Arrastra para orbitar, usa la rueda para acercarte y haz doble clic para restablecer el encuadre.

### El reloj del programa

En carreras, tu programa arranca una sola vez. Cada iteración de un `while` principal representa un turno de 0.1 s. Los sensores se leen una vez al principio, las órdenes se combinan y después se simulan seis pasos de física. El botón de avance salta al siguiente turno. La velocidad de reproducción no altera esta regla.

```js
let turnos = 0;
while (tiempo < 5) {
  mover(1, pista * 1.7);
  turnos++;
}
// Al llegar aquí, turnos vale 50.
while (true) {
  mover(1, pista * 1.7);
  if (!aire) impulso();
  if (listo && distancia < 12) activar();
}
```

Puedes usar JavaScript o el subconjunto de Python del editor. Las variables sobreviven entre turnos. Los bucles internos y las funciones son cálculos del turno actual. Un ciclo interno infinito agota las 5000 instrucciones disponibles. Si el programa se acaba antes de la meta, el editor indica que necesita un ciclo permanente. Sumo mantiene su modelo original de 20 decisiones implícitas por segundo.

| Entrada u orden | Significado en carreras |
|---|---|
| `mover(avance, giro)` | Dos números entre −1 y 1. Positivo avanza y gira a la izquierda, como en sumo. Gana la última llamada. Si se omite, ruedas por inercia. |
| `pista`, `angulo`, `distancia` | Radianes hacia el centro del trazado por delante, radianes hacia el rival activo más cercano y distancia horizontal en metros. Sin rivales activos se leen 0 rad y 1000 m. |
| `lateral`, `borde`, `meta` | Desplazamiento al lado derecho del centro, distancia al borde más cercano y metros desde la meta, negativos durante la mitad de vuelta de aproximación. |
| `aire`, `pendiente`, `velocidad` | Pérdida de contacto, desnivel por metro en los siguientes 4 m y rapidez horizontal en m/s. |
| `tiempo`, `vuelta`, `puesto` | Segundos simulados, vuelta y posición. |
| `impulso()`, `turbo` | Pide turbo en el suelo. Necesita más de 12 puntos para arrancar. Consume 36 por segundo y recupera 5 por segundo inactivo. |
| `activar()`, `listo` | Solicita el módulo equipado. Listo indica que acabó la recarga. Si no hay un rival válido para el módulo, no se gasta la carga. |
| `vida`, `boxes` | Integridad de 0 a 100 y presencia en la franja verde a la derecha tras la meta. Para recuperar 45 puntos por segundo, cruza con las ruedas en el suelo a menos de 14 m/s. |

Los módulos de Caos son **Pulso** (2 créditos, desvío), **Tinta** (2, derrape en un charco persistente), **Lazo** (3, resorte entre carros) y **Cometa** (5, esfera que lanza al rival al aire). Recuperar integridad devuelve potencia. Con el chasis a cero queda un 55 % del empuje del motor.

### Alcance físico

Rapier integra gravedad y contactos entre chasis a 60 Hz. El guiado es libre dentro de los límites de pista. Un modelo arcade calcula el agarre, el rebote vertical y las barreras a partir del trazado. La rotación física está limitada al giro horizontal. La inclinación, el movimiento de las ruedas y las abolladuras son visuales. El colisionador conserva su forma. El modelo procedural toma como referencia el [tubular de assets-3d](https://github.com/RubenDarioMena/Code-Battles_lite/tree/706c6738c58eba60312ca98b9228a2628d2edc71/arte/blender/vehiculo-tubular).

`npm test` verifica el reloj y la memoria, los presupuestos de equipo y de ejecución, las cuatro combinaciones de circuito y modalidad, la paridad de trayectorias JS/Python, la reparación y las cinco prácticas interactivas de carreras.


## Prototipo 02 · Kiro vs Oni

Programa a ambos pilotos para disputar un duelo en una plataforma de cartón. Tienes 30 segundos. El duelo es autónomo y puedes recorrer cada instante de la repetición.

![Kiro y Oni en la arena de cartón](docs/arena.png)

## Guías interactivas

Abre **Guías** en la barra de reproducción. El duelo se pausa y conserva la posición de la cámara. La brújula abre directamente la práctica de ángulo. También puedes descargar cada HTML y abrirlo por separado.

| Guía | Prácticas |
|---|---|
| [Sumo robótico](guias/sumo.html) | Ángulo, alineación, intensidad de giro, regreso al centro, finta y ritmo. Los ejemplos usan el JavaScript del juego. |
| [Carreras programadas](guias/carreras.html) | Salida con turbo, contacto lateral, salto, lazo y reparación. Los cinco programas se ejecutan en kiro.js. |
| [Drones al ataque](guias/drones.html) | Puntuación en el nexo, intercepción, reparto de roles, reserva de batería y llegada coordinada. |

Cada práctica representa una decisión con lecturas que puedes modificar. La práctica de drones sigue siendo una propuesta con pseudocódigo.

![Cómo cambia el ángulo cuando gira Kiro](docs/angulo.png)

## Primera partida de sumo

1. Con Node.js 24 y npm, ejecuta `npm ci` y después `npm run dev`. Abre la dirección local que indica Vite en un navegador con WebGL 2.
2. Pulsa **Ejecutar**. La vista **Cine** sigue el punto medio entre los robots. **Mesa** muestra todo el disco. **Simulación** enseña orientación, centros de masa y velocidades. Las tres reproducen los mismos pasos de Rapier.
3. Selecciona Kiro y pulsa dos veces **›** bajo los sensores desde el inicio del programa de ejemplo. A los 1,65 s, el rival está a 1,59 m y el borde a 2,13 m. Se cumplen las dos condiciones de la finta. La línea 6 pide `mover(-1, -1)`. Pulsa la orden para localizarla. Las flechas saltan entre cambios de línea y se adaptan al piloto y al programa seleccionados. El taller ajusta masa, fuerza de motor y agarre para el robot seleccionado.
4. Kiro (7 kg) entra en diagonal y pivota marcha atrás cuando el rival está cerca del borde junto a él. Oni (10 kg) alterna el empuje con una retirada y recupera el centro si pierde contacto junto al límite. Ambos programas son editables. Prueba a cambiar el umbral de 2,2 m o la duración de los ciclos de Oni.
5. Abre el botón de ajustes de la botonera gris para cambiar el lenguaje, tamaño y vista del editor. El navegador conserva un documento por piloto y lenguaje si tiene almacenamiento disponible. Los programas anteriores del prototipo 01 permanecen en sus claves originales. Los parámetros del taller se reinician al recargar.

## Cómo leer la repetición

El reloj de la arena indica el fotograma físico. El de telemetría marca cuándo se leyeron los sensores para la última decisión. Por ejemplo, a los 0,73 s la orden activa aún usa los valores de los 0,70 s. Se calcula una decisión cada tres pasos físicos. Las lecturas y la última llamada a `mover` de ese ciclo se seleccionan del mismo fotograma, incluso al retroceder.

El frente de la brújula siempre apunta arriba y el punto amarillo marca al rival. La cámara de Cine puede girar sin alterar el ángulo. Para ver el terreno completo, cambia a Mesa sin salir del fotograma.

## Biblioteca de funciones

La biblioteca se abre con el botón a la derecha de F1–F5. También se puede hacer clic derecho en una ranura. Escribe un nombre y el cuerpo de una función sin parámetros, elige una posición y guárdala para un robot o para ambos. Las funciones de cada lenguaje son independientes.

Las posiciones globales son fijas. Una local desplazada ocupa el siguiente espacio libre. Dos o más globales habilitan F6. Si falta espacio, el cambio se rechaza sin eliminar nada. La botonera y las teclas F insertan una llamada en el programa. La primera inserción también copia la definición al principio del documento si aún no existe. Editar la biblioteca después conserva el código ya insertado. Algunos navegadores reservan teclas de función, en cuyo caso usa los botones.

Para crear una copia que puedas llevar a otro equipo, ejecuta `npm run portable`. Abre `dist/Codemageddon-Autobattler.html` en un navegador que permita archivos locales. Si el dispositivo los restringe, usa el servidor de desarrollo. Para desplegar desde la raíz de un servidor HTTP, `npm run build` genera `dist/`.

![Vista de simulación con vectores y centros](docs/simulacion.png)

## Programar los robots

El programa completo se evalúa 20 veces por segundo. Las variables locales se reinician en cada decisión. Puedes usar JavaScript o el subconjunto de Python de Code Battle Lite. Programa únicamente con código de confianza. El intérprete limita instrucciones por ciclo y el navegador ejecuta el duelo en un worker con límite de tiempo. Estas medidas no garantizan aislamiento frente a programas hostiles.

| Entrada u orden | Significado |
|---|---|
| `mover(avance, giro)` | Cada argumento se limita a [−1, 1]. Avance positivo hacia delante y giro positivo hacia la izquierda. Prevalece la última orden del ciclo. Por defecto se pide velocidad cero. |
| `angulo` | Radianes hacia el rival desde el frente, positivos a la izquierda |
| `centro` | Radianes hacia el centro de la arena desde el frente |
| `borde` | Metros desde el centro del chasis hasta el límite, negativos si ya cruzó |
| `distancia` | Separación horizontal de los centros en metros |
| `velocidad` | Rapidez horizontal en m/s |
| `tiempo` | Segundos desde el inicio |

## Qué mide el prototipo

- `src/duel.ts` contiene la simulación sin pantalla. Rapier integra gravedad, contactos, rotación y caída a 60 Hz. Cada robot tiene un chasis rígido con un colisionador de caja redondeada. Un modelo de impulsos aproxima la tracción y el giro. Las ruedas son visuales. No hay articulaciones, suspensión ni ensamblaje CAD en esta versión.
- La arena tiene 4,8 m de radio. Pierde el primer robot cuyo centro cae 15 cm por debajo del plano superior. Tras la caída se guardan hasta 21 pasos más para ver la salida. Para conservar la referencia del primer benchmark, el modo sin oponente explícito todavía usa el perseguidor inicial. La exhibición ejecuta dos programas y utiliza una restitución de 0,49 en ambos chasis. Si se agota el tiempo hay empate.
- `src/worker.ts` calcula una trayectoria completa por configuración. `src/main.ts` reproduce los estados guardados. Cambiar el código o el chasis invalida la repetición. `src/art.ts` dibuja las tres vistas con Three.js y genera los modelos, las texturas y las chispas.
- `npm test` comprueba resultados, contacto, repetición en el mismo entorno, equivalencia de los programas de ejemplo y tratamiento de errores. `npm run bench` mide un duelo inicial y 30 repeticiones en Node. Incluye creación del mundo, intérprete y registro de estados. Excluye descarga, inicialización de WASM, transferencia del worker y renderizado. La métrica no es FPS ni estima cómo escalarán las articulaciones.

## Procedencia

Interfaz inspirada en R8. El editor, el lenguaje y el intérprete en `vendor/` proceden de [Code-Battles_lite, trunk 6330c0e](https://github.com/RubenDarioMena/Code-Battles_lite/tree/6330c0ed5ff91e79f2d16f05c91bbefc281ee232/paquetes). El paquete local de CodeMirror conserva sus avisos en [public/LICENSES.txt](public/LICENSES.txt). Las dependencias de npm se fijan en `package-lock.json`.
