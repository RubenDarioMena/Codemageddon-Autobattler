# Codemageddon: Autobattler

**Prototipo 01 · Sumo robótico**

Programa a Kiro para sacar a Oni de una plataforma de cartón. Tienes 30 segundos. El duelo es autónomo y puedes recorrer cada instante de la repetición.

![Kiro y Oni en la arena de cartón](docs/arena.png)

## Primera partida

1. Con Node.js 24 y npm, ejecuta `npm ci` y después `npm run dev`. Abre la dirección local que indica Vite en un navegador con WebGL 2.
2. Pulsa **Ejecutar**. Prueba **Simulación** durante el primer contacto y arrastra la línea de tiempo. Verás la última línea que ordenó mover el robot, su orientación, su velocidad y las lecturas de sus sensores.
3. Baja **Agarre** de 0,95 a 0,30 en **Taller** y repite el duelo con el mismo programa. Compara quién sale de la arena. Restablece el chasis y experimenta con la estrategia.
4. El botón de pantalla completa del editor da acceso a la barra ampliada de edición. Los programas de JavaScript y Python se guardan por separado en el navegador cuando el almacenamiento local está disponible. Los parámetros del taller se reinician al recargar.

Para crear una copia que puedas llevar a otro equipo, ejecuta `npm run portable`. Abre `dist/Codemageddon-Autobattler.html` en un navegador que permita archivos locales. Si el dispositivo los restringe, usa el servidor de desarrollo. Para desplegar desde la raíz de un servidor HTTP, `npm run build` genera `dist/`.

![Vista de simulación con vectores y centros](docs/simulacion.png)

## Programar a Kiro

El programa completo se evalúa 20 veces por segundo. Las variables locales se reinician en cada decisión. Puedes usar JavaScript o el subconjunto de Python de Code Battle Lite. Programa únicamente con código de confianza. El intérprete limita instrucciones por ciclo y el navegador ejecuta el duelo en un worker con límite de tiempo. Estas medidas no garantizan aislamiento frente a programas hostiles.

| Entrada u orden | Significado |
|---|---|
| `mover(avance, giro)` | Cada argumento se limita a [−1, 1]. Avance positivo hacia delante y giro positivo hacia la izquierda. Prevalece la última orden del ciclo. Por defecto se pide velocidad cero. |
| `angulo` | Radianes hacia el rival desde el frente, positivos a la izquierda |
| `borde` | Metros desde el centro del chasis hasta el límite, negativos si ya cruzó |
| `distancia` | Separación horizontal de los centros en metros |
| `velocidad` | Rapidez horizontal en m/s |
| `tiempo` | Segundos desde el inicio |

## Qué mide el prototipo

- `src/duel.ts` contiene la simulación sin pantalla. Rapier integra gravedad, contactos, rotación y caída a 60 Hz. Cada robot tiene un chasis rígido con un colisionador de caja redondeada. Un modelo de impulsos aproxima la tracción y el giro. Las ruedas son visuales. No hay articulaciones, suspensión ni ensamblaje CAD en esta versión.
- La arena tiene 4,8 m de radio. Pierde el primer robot cuyo centro cae 15 cm por debajo del plano superior. Tras la caída se guardan hasta 21 pasos más para ver la salida. Oni sigue una política fija de persecución. Si se agota el tiempo hay empate.
- `src/worker.ts` calcula una trayectoria completa por configuración. `src/main.ts` reproduce los estados guardados. Cambiar el código o el chasis invalida la repetición. `src/art.ts` dibuja ambas vistas con Three.js y genera los modelos, las texturas y las chispas.
- `npm test` comprueba resultados, contacto, repetición en el mismo entorno, equivalencia de los programas de ejemplo y tratamiento de errores. `npm run bench` mide un duelo inicial y 30 repeticiones en Node. Incluye creación del mundo, intérprete y registro de estados. Excluye descarga, inicialización de WASM, transferencia del worker y renderizado. La métrica no es FPS ni estima cómo escalarán las articulaciones.

## Procedencia

Interfaz inspirada en R8. El editor, el lenguaje y el intérprete en `vendor/` proceden de [Code-Battles_lite, trunk 6330c0e](https://github.com/RubenDarioMena/Code-Battles_lite/tree/6330c0ed5ff91e79f2d16f05c91bbefc281ee232/paquetes). El paquete local de CodeMirror conserva sus avisos en [public/LICENSES.txt](public/LICENSES.txt). Las dependencias de npm se fijan en `package-lock.json`.
