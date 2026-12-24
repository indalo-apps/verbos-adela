# Irregular Verbs · 4º ESO

© 2026 **Adela Moreno Vega** y **Carlos Moreno Otto**. Todos los derechos reservados (ver [LICENSE](LICENSE)).

App para estudiar los verbos irregulares de inglés (4º ESO): tarjetas, examen, juegos y pronunciación. Se puede instalar en el móvil y funciona sin conexión.

Se publica con GitHub Pages: https://indalo-apps.github.io/verbos-adela/

## Cómo publicar una versión nueva

1. Sube el número en `<meta name="app-version">` (index.html) y en `CACHE` (sw.js).
2. Añade las novedades de esa versión en `CHANGELOG` (dentro de `index.html`).
3. Pon también el número en `version.json` (solo lo usan las copias anteriores a la v43 para enterarse de que hay versión nueva).
4. Al abrir la app se actualiza sola y enseña las novedades. Si la está usando, sale un aviso con el botón «Actualizar».

## Pruebas
`npm install && npx playwright install chromium && npm test`. GitHub las pasa en cada propuesta de cambio (pull request) y en `main`; no se fusiona nada si fallan. Cada fallo que aparece se añade a `pruebas/pruebas.js`.

## Cómo se domina un verbo
Escribiéndolo bien, sin ayuda, en dos días distintos. Después vuelve a los 1, 3, 7 y 21 días en «Hoy». Tarjetas, Elegir y los juegos llegan hasta «casi».

## Autores
Adela Moreno Vega y Carlos Moreno Otto.

## Licencia
Todos los derechos reservados. Se permite usar la app publicada con fines personales y educativos; no se permite copiar, modificar ni distribuir el código o los contenidos sin autorización de los autores. Texto completo en [LICENSE](LICENSE). Las letras Nunito y Lexend tienen licencia SIL Open Font License (ver `fonts-OFL-Nunito.txt` y `fonts-OFL-Lexend.txt`).

## Aviso
Esta app es una ayuda para repasar y puede contener errores. En caso de error o duda, la fuente fiable es el material oficial de la asignatura de Inglés (libro de texto y apuntes del profesorado).
