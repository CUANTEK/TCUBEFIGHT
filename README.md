# TCube Fight

Juego vertical (móvil primero, también PC) estilo cartoon: puzzle tipo **Block Blast** abajo + **defensa contra hordas** arriba.

## Cómo se juega
- Arrastra una de las 3 piezas al tablero 8x8. Filas y columnas completas explotan.
- Cada bloque explotado carga el medidor de su color; con 4 cargas sale una unidad:
  - Rojo = tierra · Azul = distancia · Verde = voladora · Amarillo = pesada.
- Combo (2+ líneas a la vez) = unidades **élite**.
- Si ninguna pieza cabe: el tablero se limpia y la base pierde vida.
- Monedas (bloques + enemigos) y XP se usan en **Mejoras** para subir el nivel base de cada unidad.

## Épocas
Edad de Piedra → Castillos → Actualidad → Futurista (5 niveles cada una).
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
- `src/game/Art.ts`: arte procedural cartoon (sustituible por PNG con las mismas claves).
- `src/scenes/`: Menú, Juego, Mejoras.
