# Kodelo Grotesk

Fuente propia de KODELO. Se usa en **toda la web**: títulos, textos, botones, menús, tablas,
cifras (con números tabulares) y el chat de KODY. La única excepción es el **código** (editor,
ejemplos de los enunciados, bloques del chat, tablas SQL), que sigue en JetBrains Mono porque
necesita una fuente monoespaciada.

![Muestra](kodelo-grotesk-muestra.png)

## Contenido de esta carpeta

| Ruta | Qué es |
| --- | --- |
| `web/` | Los 4 grosores (400, 500, 600, 700) en `.woff2` y `kodelo-grotesk.css` para enlazarlos |
| `escritorio/` | Los mismos grosores en `.ttf` para instalarlos en Windows o Mac y usarlos en Word, con `COMO_INSTALAR.txt` |
| `build_kodelo_grotesk.py` | Script de Python (fontTools) que genera la fuente a partir de Space Grotesk |
| `kodelo-grotesk-muestra.png` | Hoja de muestra con el antes y el después |
| `OFL.txt` | Licencia SIL Open Font License 1.1 |

En la web: `<link rel="stylesheet" href="/fonts/kodelo-grotesk.css">` y `font-family: 'Kodelo Grotesk'`
(los mismos archivos están en `app/frontend/public/fonts/`).

## Qué cambia respecto a Space Grotesk

| Glifo | Cambio | Por qué |
| --- | --- | --- |
| K | Asta + «<» separado, como un `<` junto a una barra | Guiño al `</>` del logo; es la letra de KODELO y KODY |
| k | Mismo diseño a la altura de la x | Coherencia con la K |
| O, Q | Anillo «squircle» (entre círculo y cuadrado) | Recuerda a una pantalla y a la cara de KODY |
| 0 | Squircle estrecho con punto central | No se confunde con la O (códigos de sala, ELO) |
| `</>` | Ligadura: se dibuja como un solo signo | Identidad de marca dentro del propio texto |
| U+E000 | Cara de KODY | Web: `&#xE000;` · Word: escribe `E000` y pulsa Alt+X |
| → ← | Flechas nuevas | No venían en la fuente original y la interfaz las usa |

El resto de letras quedan intactas para no perder legibilidad.

## Licencia

SIL Open Font License 1.1 (ver `OFL.txt`). Como exige la OFL, la versión modificada usa
otro nombre («Kodelo Grotesk») y se distribuye con la misma licencia.

## Regenerarla

```bash
pip install fonttools brotli
npm pack @fontsource/space-grotesk && tar xzf fontsource-space-grotesk-*.tgz
python3 build_kodelo_grotesk.py package/files salida/
# Para los .ttf de escritorio: abrir cada .woff2 con fontTools, quitar la compresión (flavor=None)
# y poner fsType=0 para que Word pueda incrustarla.
```
