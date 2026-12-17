# Astra

[Probar en GitHack](https://raw.githack.com/RubenDarioMena/Codemageddon-Autobattler/controller-testing/Astra/index.html) · [Ver personaje](https://raw.githack.com/RubenDarioMena/Codemageddon-Autobattler/controller-testing/Astra/index.html#cristal) · [Abrir Sandbox FPS](https://raw.githack.com/RubenDarioMena/Codemageddon-Autobattler/controller-testing/Astra/index.html#sandbox)

## Conduce y dispara

Elige un esquema y pulsa **Correr**. Controlas a Kiro, el buggy amarillo 07. Compites en dos vueltas de asfalto contra cinco pilotos. La pausa permite cambiar los controles o repetir la salida. El resumen conserva las últimas cinco pruebas en este navegador y marca como mixtas las que combinan esquemas.

| Esquema | Escritorio | Pantalla táctil |
|---|---|---|
| Persecución | Gira con A/D y dispara con espacio. La mira elige un rival al frente. | Palanca izquierda y gatillo con mira asistida. |
| Manual | WASD, ratón y clic sostenido. | Palanca para acelerar y girar. Toca al rival y arrastra para disparar. |
| Artillero | El piloto conduce. Apunta con el ratón y dispara con clic. | El piloto conduce. Mantén el dedo sobre el objetivo. |
| Doble palanca | Gira con A/D y dispara con las flechas. | La palanca izquierda dirige y la derecha dispara en 360°. |
| Carriles | A/D para cambiar de carril. Fuego automático al alinear un rival. | Flechas de cambio de carril y fuego automático. |

Salvo en Manual, el vehículo acelera al soltar el freno. Usa Mayús para turbo, S para frenar, 1/2/3 para cambiar de arma, Esc para pausar y R para reiniciar. En móvil utiliza los botones superpuestos. El modo horizontal deja más espacio para los pulgares.

## Cristal y sandbox

Pulsa **Cristal** para inspeccionar al personaje. Arrastra para girar. Toca el ojo o pulsa V para volver a primera persona. La altura del cristal es 5,3 veces la del modelo original de inspección. En la vista de juego se desplaza a la izquierda y hacia el fondo para despejar la mira.

En **Sandbox FPS** elige un vehículo y pulsa FPS. WASD mueve, Mayús corre, espacio salta, clic izquierdo dispara y derecho apunta. Cambia de arma con 1/2/3 o la rueda. P activa los programas, R reconstruye los blancos y Esc vuelve al editor. En pantalla táctil se puede mover, apuntar y disparar simultáneamente.

## Integración y pruebas

Desde la raíz del repositorio, con Node y las dependencias de desarrollo instaladas mediante `npm ci`, ejecuta:

```sh
node Astra/sandbox.mjs
npx tsc -p Astra
node Astra/test-range.mjs
```

El generador crea `Astra/index.html` autocontenido a partir de `k9.html` de la rama `githack-sandbox-102c989` (93e4486). Los puntos de integración del archivo portátil están verificados al generar. Si cambia K9 hay que revisar `Astra/sandbox.mjs`. No se modifican las otras carpetas.

La carrera de prueba reutiliza el circuito, la escena, los pilotos y los cuerpos Rapier de K9 con entradas en vivo. En esta prueba las armas usan alcance de 47 m y detección horizontal aproximada. Las balas transmiten impulso, el láser acumula calor y el ácido aplica corrosión. El daño reduce la potencia a través de la vida del vehículo. Los rivales conducen sin armas. El sandbox mantiene el diagnóstico detallado de chasis, ruedas y motor, con tiro por malla y trayectoria de ácido. Las carreras programadas originales conservan sus reglas.
