# Codemageddon · Carrera Caos

**Tierra después de la lluvia** abre con seis buggies autónomos en la parrilla. Programa el 07 de Kiro para completar dos vueltas en menos de 80 segundos. El modo Caos incluye módulos y reparaciones. En Práctica puedes estudiar las trazadas sin los efectos de los módulos.

![Parrilla de salida de los buggies en Tierra](docs/tierra.jpg)

## Jugar y revisar una carrera

Abre [k9.html](k9.html#carreras) en un navegador con WebGL 2 y aceleración gráfica. El HTML incluye el simulador, los modelos, las texturas, las fuentes y las guías. Si tu navegador restringe los archivos locales, sirve la carpeta con `python3 -m http.server 8008 --bind 127.0.0.1` y abre [la dirección local](http://127.0.0.1:8008/k9.html#carreras). La ruta `#sumo` abre el duelo clásico. El antiguo `carrera.html` contiene un prototipo 2D independiente.

| Control | Función |
|---|---|
| **Correr** o espacio | Reproduce o pausa la simulación del piloto automático. |
| **Charco** | Pausa en un próximo cruce con agua. El indicador de agarre refleja el contacto de las cuatro ruedas. |
| **Acción** y paso | Salta a un suceso de Kiro o avanza hasta su próxima decisión. |
| **C** o cámara | Alterna entre seguimiento, lateral, cenital y frontal. Arrastra para orbitar. Usa la rueda o dos dedos para acercarte. Un doble clic restablece el encuadre. |
| Altavoz | Activa o silencia el sonido de motor, rodadura y salpicaduras. |
| **Código** | Abre el editor de JavaScript y Python, el taller y la guía. Al editar, pulsa **Ejecutar** para recalcular. |

## Cómo cambia el agarre

La simulación avanza a 60 Hz. Kiro lee los sensores y emite órdenes a 10 Hz. Hay 39 depresiones en el terreno, algunas unidas. El dibujo de los charcos y los cálculos por rueda usan el mismo mapa. El agarre base del asfalto es 1,00. En barro húmedo es 0,81 y baja progresivamente a 0,28 con las cuatro ruedas en agua profunda. Son parámetros del juego. El agua aumenta la resistencia y reduce la capacidad de corregir un derrape. Si las ruedas de un lado entran primero, el coche puede desviarse.

![Salpicaduras durante la primera vuelta](docs/charco.jpg)

| Sensor | Lectura |
|---|---|
| `aguaDelante` | Detecta agua en la misma línea lateral a 0,52 segundos de distancia, con un mínimo de 5 metros. |
| `charco` | Se activa con las ruedas en contacto y una inmersión media mayor al 5 %. |
| `agarre` | Valor efectivo entre 0 y 1. En el aire vale cero. La tinta de Caos también reduce el agarre. |

Prueba **Código → Guía → 6 prácticas de carreras → Charcos**. Mueve el carro en el diagrama para comparar dos y cuatro ruedas en agua. Copia el ejemplo en `kiro.js` y compara el tiempo al reservar turbo. Otra prueba rápida en Tierra · Caos consiste en cambiar la espera del ejemplo inicial de `tiempo < 1` a `tiempo < 1.1`.

## Desarrollo

Usa Node.js 24 y `npm ci`. Ejecuta `npm run dev` para desarrollar, `npm test` para comprobar Sumo y Carreras o `npm run portable` para comprobar tipos y compilar `dist/k9.html`. Copia ese archivo a la raíz para actualizar la edición portátil. La calidad del renderizado se adapta durante la reproducción y vuelve a su máximo al pausar.

- `src/race/track.ts`, `water.ts` y `sim.ts` definen el circuito, el mapa de profundidad, la respuesta de los neumáticos y los sensores.
- `wetTrack.ts`, `trails.ts`, `spray.ts` y `lens.ts` dibujan relieve, reflejos cercanos, huellas, agua desplazada y profundidad de campo.
- `buggy*.ts` y `venue*.ts` generan los vehículos, los módulos de juego, las tribunas y el paisaje. La suspensión visible sigue el terreno y la pose del chasis.
- `race.test.ts` comprueba ambas pistas y modos, las seis prácticas, el contacto de las ruedas, la transición al agua y la equivalencia de los programas de ejemplo.

## Fuentes de Carrera Caos

Se partió de [K9 portátil](https://github.com/RubenDarioMena/Codemageddon-Autobattler/tree/c86ff341c7c52a6e1257eb860d34761583737c93) y se recuperaron los fuentes del [prototipo de Carreras](https://github.com/RubenDarioMena/Codemageddon-Autobattler/tree/3b75c44a6aeee0edb39d9896aa69c84c14ef06cf) del mismo repositorio. Los buggies y sus módulos se modelan en código. Los materiales de [tierra](https://polyhaven.com/a/dirt_aerial_03), [surcos](https://polyhaven.com/a/aerial_mud_1), [barro](https://polyhaven.com/a/brown_mud_03) y el [cielo cubierto](https://polyhaven.com/a/kloofendal_overcast_puresky) proceden de Poly Haven, licencia CC0, convertidos a WebP. La tipografía Barlow Condensed usa la [licencia SIL OFL](public/LICENSE-Barlow-Condensed.txt).

## Sumo · Kiro vs Oni

Programa a ambos pilotos para disputar un duelo en una plataforma de cartón. Tienes 30 segundos. El duelo es autónomo y puedes recorrer cada instante de la repetición.

![Kiro y Oni en la arena de cartón](docs/arena.png)

## Guías interactivas

Abre **Guías** en la cabecera. El duelo se pausa y conserva la posición de la cámara. La brújula abre directamente la práctica de ángulo. También puedes descargar cada HTML y abrirlo por separado.

| Guía | Prácticas |
|---|---|
| [Sumo robótico](guias/sumo.html) | Ángulo, alineación, intensidad de giro, regreso al centro, finta y ritmo. Los ejemplos usan el JavaScript del juego. |
| [Carreras programadas](guias/carreras.html) | Salida, adelantamiento, salto, lazo, boxes y charcos. Los ejemplos usan JavaScript del juego. |
| [Drones al ataque](guias/drones.html) | Puntuación en el nexo, intercepción, reparto de roles, reserva de batería y llegada coordinada. |

Cada práctica representa una decisión con lecturas que puedes modificar. La guía de drones usa pseudocódigo.

![Cómo cambia el ángulo cuando gira Kiro](docs/angulo.png)

## Primera partida de Sumo

1. Con Node.js 24 y npm, ejecuta `npm ci` y después `npm run dev`. Abre la dirección local que indica Vite y pulsa **Sumo** en la cabecera.
2. Pulsa **Ejecutar**. La vista **Cine** sigue el punto medio entre los robots. **Mesa** muestra todo el disco. **Simulación** enseña orientación, centros de masa y velocidades. Las tres reproducen los mismos pasos de Rapier.
3. Selecciona Kiro y pulsa dos veces **›** en la ventana de telemetría desde el inicio del programa de ejemplo. A los 1,65 s, el rival está a 1,59 m y el borde a 2,13 m. Se cumplen las dos condiciones de la finta. La línea 6 pide `mover(-1, -1)`. Pulsa la orden para localizarla. Las flechas saltan entre cambios de línea y se adaptan al piloto y al programa seleccionados. El **Taller** de la cabecera ajusta masa, fuerza de motor y agarre para el robot seleccionado.
4. Kiro (7 kg) entra en diagonal y pivota marcha atrás cuando el rival está cerca del borde junto a él. Oni (10 kg) alterna el empuje con una retirada y recupera el centro si pierde contacto junto al límite. Ambos programas son editables. Prueba a cambiar el umbral de 2,2 m o la duración de los ciclos de Oni.
5. Abre el engranaje de la cabecera del código para cambiar el lenguaje, tamaño y vista del editor. El navegador conserva un documento por piloto y lenguaje si tiene almacenamiento disponible. Los programas anteriores del prototipo 01 permanecen en sus claves originales. Los parámetros del taller se reinician al recargar.

## Interfaz K9

La arena ocupa la izquierda. Encima de su línea de tiempo están los mandos de la repetición: Ejecutar o Pausar, Detener (vuelve al inicio), paso a paso, velocidad y el reloj `T+`. La línea de tiempo marca cada contacto en cian y el final del duelo en rojo. Los últimos sucesos aparecen sobre ella; al pulsarlos saltas a ese instante.

La ventana de código usa la botonera de trunk. Sus placas metálicas insertan estructuras del lenguaje, y las del sumo insertan órdenes de motor, sensores, la maniobra de borde y una función de ejemplo. Una esquina marcada indica que hay variantes: mantén pulsado o haz clic derecho para verlas. Debajo está la barra de edición: deshacer, portapapeles, selección, plegado y mover líneas.

Telemetría, Inspector, Consola, Sucesos y Referencia son pestañas de ventanas que puedes recolocar; por defecto, la Telemetría es la primera pestaña del panel anclado bajo el código.

- Arrastra una ventana por su cabecera. Sobre el código se ancla (un hueco muestra dónde); sobre otra cabecera se une a ella; sobre la arena flota, se pega a los bordes, esquiva las perillas y el selector de vista y nunca tapa los mandos de la repetición.
- Arrastra una pestaña por su nombre para reordenarla, llevarla a otra ventana o separarla en una ventana nueva. Escape cancela el arrastre.
- **+** lista todas las pestañas: abre las cerradas, trae las que están en otra ventana o añade todas a la vez. Cualquier pestaña se puede cerrar; **Ventanas**, en la cabecera, las vuelve a abrir y restablece la disposición.
- Las flotantes toman el alto de su contenido hasta que les cambias el tamaño por la esquina. La disposición se recuerda entre visitas.
- Maximizar el código ancla temporalmente las flotantes y las devuelve a su sitio al volver.

## Cómo leer la repetición

El reloj de la arena indica el fotograma físico. El de telemetría marca cuándo se leyeron los sensores para la última decisión. Por ejemplo, a los 0,73 s la orden activa aún usa los valores de los 0,70 s. Se calcula una decisión cada tres pasos físicos. Las lecturas y la última llamada a `mover` de ese ciclo se seleccionan del mismo fotograma, incluso al retroceder.

El frente de la brújula siempre apunta arriba y el punto amarillo marca al rival. La cámara de Cine puede girar sin alterar el ángulo. Para ver el terreno completo, cambia a Mesa sin salir del fotograma.

## Biblioteca de funciones

La biblioteca se abre con el botón a la derecha de F1–F6. También se puede hacer clic derecho en una ranura. Escribe un nombre y el cuerpo de una función sin parámetros, elige una posición y guárdala para un robot o para ambos. Las funciones de cada lenguaje son independientes.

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

Interfaz K9, basada en el prototipo R8 de Code-Battles_lite (rama `UI-prototype-1`) con acentos de óxido. El editor, el lenguaje y el intérprete en `vendor/` proceden de [Code-Battles_lite, trunk 6330c0e](https://github.com/RubenDarioMena/Code-Battles_lite/tree/6330c0ed5ff91e79f2d16f05c91bbefc281ee232/paquetes). El paquete local de CodeMirror conserva sus avisos en [public/LICENSES.txt](public/LICENSES.txt). Las dependencias de npm se fijan en `package-lock.json`.
