# Claude · Pruebas de control

Cinco esquemas de control para **correr y disparar** a la vez, en escritorio y en móvil. Todos usan la misma carrera para poder compararlos: tres vueltas, cinco rivales que también disparan y bidones en la trazada.

**Probar en el teléfono:** https://raw.githack.com/RubenDarioMena/Codemageddon-Autobattler/controller-testing/Claude/index.html

Gira el teléfono a horizontal. También funciona en vertical, pero los pulgares tapan más pista. Al terminar cada carrera, valora el esquema de 1 a 5. El menú guarda los mejores resultados de cada dispositivo en el navegador, y **Copiar resultados** los copia como texto para compartirlos.

## Los cinco esquemas

| # | Esquema | Escritorio | Móvil | Qué evaluar |
|---|---|---|---|---|
| 1 | **Arcade clásico** | `W` `S` gas y freno · `A` `D` girar · `Espacio` disparar · `Shift` turbo · mando | ◀ ▶ a la izquierda; GAS, FRENO, FUEGO y TURBO a la derecha. Puedes deslizar el pulgar de un botón a otro, y en la unión GAS/FUEGO se pulsan los dos. | Si el pulgar derecho puede acelerar y disparar a la vez. |
| 2 | **Doble stick** | `WASD` en dirección absoluta · el ratón apunta · clic dispara · mando con dos sticks | Sticks flotantes: el izquierdo conduce y el derecho apunta y dispara. Doble toque a la izquierda para el turbo. Cámara fija con el norte arriba y torreta libre. | Si se entiende la dirección absoluta en una pista que gira. |
| 3 | **Un pulgar** | `A` `D` girar · `S` frenar (con giro, derrapa) · `Espacio` turbo | Acelera solo. Mantén la mitad izquierda o derecha para girar; las dos a la vez frenan. Desliza hacia arriba para el turbo. La torreta fija el blanco y dispara sola. | Si elegir la trazada basta para que la carrera sea interesante. |
| 4 | **Volante** | La posición horizontal del ratón es el volante · clic dispara · clic derecho frena | Inclina el teléfono como un volante. ⟲ recalibra el centro y ⇄ invierte el giro. Mantén la mitad derecha para disparar. Si no hay sensor, se gira arrastrando a la izquierda. | Si el sensor responde rápido y estable sin perder de vista la pista. |
| 5 | **Copiloto artillero** | `A` `D` cambian de carril · `W` turbo · `S` freno · el ratón apunta y dispara · clic sobre un rival lo fija | Un piloto automático conduce por tres carriles. Desliza en la franja izquierda para cambiar de carril. Toca un rival o un bidón para fijarlo, o mantén el dedo para disparar hacia ese punto. | Si es divertido no conducir. Es el esquema más cercano a un autobattler. |

Los esquemas 1, 3 y 4 añaden un leve imán de puntería. En móvil es algo mayor. El arma se calienta: si disparas sin parar, se bloquea hasta enfriarse. El daño recibido reduce la velocidad punta y, si el chasis llega a cero, el carro hace un trompo.

## Archivos

| Archivo | Contenido |
|---|---|
| `index.html` | Menú, HUD, pausa y resultados |
| `motor.js` | Pista, física arcade, rivales, disparos, cámara y dibujo en canvas. No depende de los controles. |
| `esquemas.js` | Los cinco esquemas. Cada uno convierte teclado, ratón, mando y toques en `{ acelerar, girar, disparar, apuntar, turbo }`. |
| `app.js` | Entradas, bucle a 60 Hz, registro de resultados y avisos |
| `estilo.css` | Estilos, con la paleta de K9 |

No tiene dependencias ni compilación. Funciona igual desde githack, con un servidor local o abriendo `index.html` directamente.

## Notas de prueba

- **Inclinación en iPhone:** Safari pide permiso para el sensor de movimiento al pulsar **Jugar** en el esquema 4, y solo lo concede por HTTPS (githack lo usa). Si lo rechazas, el esquema pasa al volante por arrastre.
- **Calibración:** el centro se fija al empezar y al rotar la pantalla. Sostén el teléfono algo inclinado hacia ti: si está casi plano, la lectura del giro es inestable.
- **Mando:** solo los esquemas 1 y 2 lo admiten, con la asignación estándar de la Gamepad API. Aún no se ha probado con un mando físico.
- **Vibración:** responde a impactos, derribos y sobrecalentamiento en Android. iOS no expone la vibración a la web.
- **Caché de githack:** el enlace de la rama puede tardar unos minutos en mostrar el último commit. El enlace con el hash del commit siempre sirve esa versión exacta.
- **Verificación:** la física y la IA se probaron con una simulación sin pantalla. Los controles se probaron en Chromium con viewports de 844×390, 375×812 y 1280×760, usando toques, teclado, ratón y sensor de movimiento simulados. Falta probarlos en teléfonos reales.
