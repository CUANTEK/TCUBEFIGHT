# TCube Fight

Juego vertical (móvil primero, también PC) estilo cartoon: puzzle tipo **Block Blast** abajo + **defensa contra hordas** arriba.

## Cómo se juega
- Arrastra una de las 3 piezas al tablero 6x6. Filas y columnas completas explotan.
- Cada bloque explotado carga el medidor de su color; con 4 cargas sale una unidad:
  - Rojo = tierra · Azul = distancia · Verde = voladora · Amarillo = pesada.
- Combo (2+ líneas a la vez) = tropas **ya fusionadas**.
- 3 tropas iguales se **fusionan** en una mucho más fuerte (hasta ★★★).
- Entre oleadas se elige 1 de 3 **cartas** con ventajas para esa partida.
- Si ninguna pieza cabe: el tablero se limpia y la base pierde vida.
- Monedas (bloques + enemigos) y XP se usan en **Mejoras**: tropas (con habilidad en los niveles 5 y 10) y base (muralla, poder, fortuna, guardia).

## Épocas
Edad de Piedra → Castillos → Actualidad → Futurista (25 niveles cada una). Hay jefe cada 5 niveles y un titán en el 25.
Cada época queda oculta hasta completar los 25 niveles de la anterior.
Con 3 estrellas en los 5 niveles de una zona se abre un cofre; con 3 en los 25, el cofre grande.
**Supervivencia** guarda un récord distinto por época.

## Desarrollo
```bash
npm install
npm run dev            # servidor local (abre la URL en el móvil en la misma red)
npm run build          # build completa (Play Store / web)
npm run build:artifact # build ligera del enlace de prueba (Phaser por CDN)
```

### Android (Play Store)
Requiere Android Studio en tu PC:
```bash
npx cap add android    # solo la primera vez
npm run android:sync
npm run android:open
```

## Estructura
- `src/data.ts`: épocas, estadísticas, guardado.
- `src/game/Board.ts`: lógica del tablero y piezas.
- `public/assets/`: personajes animados, escenarios, interfaz, música y efectos (licencias en `CREDITOS.md`).
- `src/game/Units.ts`: animaciones y tamaños de las unidades. `src/ui.ts`: botones, paneles y listones.
- `tools/arte/`: scripts con los que se generaron los recursos (requieren los paquetes citados en `CREDITOS.md`).
- Pintura: tocar una pieza sin arrastrarla cambia su color; se empieza con 3 y se gana con combos y oleadas.
- `src/scenes/`: Menú, Juego, Mejoras.

## Medir la dificultad

Con `npm run build` y `npx vite preview --port 4173` en marcha, `node tools/simular.cjs "0,campaign,3,1;2,survival,1,4" 8`
juega solo 8 partidas de cada caso (época, modo, nivel, mejoras; requiere Playwright). Los valores se ajustan en `DIFFICULTY` (`src/data.ts`).
