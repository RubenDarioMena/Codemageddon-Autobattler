# Codemageddon: Autobattler

**Prototipo 02 · Kiro vs Oni**

Programa a ambos pilotos para disputar un duelo en una plataforma de cartón. Tienes 30 segundos. El duelo es autónomo y puedes recorrer cada instante de la repetición.

![Kiro y Oni en la arena de cartón](docs/arena.png)

## Primera partida

1. Con Node.js 24 y npm, ejecuta `npm ci` y después `npm run dev`. Abre la dirección local que indica Vite en un navegador con WebGL 2.
2. Pulsa **Ejecutar**. La vista **Cine** sigue el punto medio entre los robots. **Mesa** muestra todo el disco. **Simulación** enseña orientación, centros de masa y velocidades. Las tres reproducen los mismos pasos de Rapier.
3. Pausa cerca de los 6 segundos. Arrastra la línea de tiempo y alterna entre las pestañas de Kiro y Oni. La línea iluminada corresponde a la última orden de cada piloto. El taller ajusta masa, fuerza de motor y agarre para el robot seleccionado.
4. Kiro (7 kg) entra en diagonal y pivota marcha atrás cuando el rival está cerca del borde junto a él. Oni (10 kg) alterna el empuje con una retirada y recupera el centro si pierde contacto junto al límite. Ambos programas son editables. Prueba a cambiar el umbral de 2,2 m o la duración de los ciclos de Oni.
5. Abre el botón de ajustes de la botonera gris para cambiar el lenguaje, tamaño y vista del editor. El navegador conserva un documento por piloto y lenguaje si tiene almacenamiento disponible. Los programas anteriores del prototipo 01 permanecen en sus claves originales. Los parámetros del taller se reinician al recargar.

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
