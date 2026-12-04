# Contrato de Sprites por Capas v2 (`SPRITE_SPEC_V2`)

Estándar oficial de **superN** para lograr disparos y apuntado estilo **Superfighters**: cuerpo animado cuadro a cuadro + capa de brazos/arma que rota alrededor del hombro con precisión al píxel.

---

## 1. Arquitectura de capas

| Capa | Archivo | Cuadros | Qué contiene |
|---|---|---|---|
| **Cuerpo sin brazos** | `<char>_aim_body.png` | `1×1` (o `3×1`: pie / agachado / aire) | Piernas, torso y cabeza del personaje **sin el brazo delantero**. |
| **Brazos + Pistola** | `<char>_arms_pistol.png` | `4×1` | Brazo(s) + mano agarrando el arma en horizontal (`0°`). |
| **Brazos + Rifle/SMG** | `<char>_arms_rifle.png` | `4×1` | Ambos brazos + arma a dos manos a la altura del pecho (`0°`). |
| **Brazos + Pesada** | `<char>_arms_heavy.png` | `4×1` | Arma al hombro (Bazooka, GLauncher) en horizontal (`0°`). |

> Las animaciones de cuerpo completo (`walk`, `run`, `jump`, `roll`, melee 1M/2M) siguen siendo una sola hoja cuadro a cuadro, sin cambios.

---

## 2. Dimensiones de celda y orden de cuadros

- **Tamaño de celda estándar (Ninja):** `220 × 290 px` · `groundY = 274` · `anchorX = 110`.
- **Fondo:** transparente (`alpha = 0`), **cero sangrado** entre celdas vecinas.
- **Orden de cuadros para disparo (`4×1`):**
  1. **Frame 0 (Apuntado):** postura firme en horizontal (`0°`).
  2. **Frame 1 (Disparo):** instante de fuego (fogonazo breve opcional en el sprite o por FX en el `muzzle`).
  3. **Frame 2 (Retroceso):** brazo y arma con retroceso seco hacia atrás/arriba.
  4. **Frame 3 (Recuperación):** vuelve a la postura estable del Frame 0.

---

## 3. Paleta de marcadores de color (pivotes exactos)

En tu archivo de trabajo puedes pintar un punto de **1×1 a 3×3 px** con estos colores puros. El empaquetador `scripts/pack_layered_sheet.ts` calcula el centro exacto de cada marcador, lo guarda en `.meta.json` y **borra el píxel marcador** del PNG final.

| Marcador | Hex | RGB | Significado | Obligatorio en |
|---|---|---|---|---|
| `shoulder` | `#FF00FF` | `(255, 0, 255)` | Pivote del hombro donde gira el brazo | `aim_body` y `arms_*` |
| `grip` | `#00FFFF` | `(0, 255, 255)` | Punto donde la mano agarra la empuñadura | `arms_*` |
| `muzzle` | `#FFFF00` | `(255, 255, 0)` | Píxel exacto de salida de bala y fogonazo | `arms_*` |
| `eject` | `#00FF00` | `(0, 255, 0)` | Punto de salida de casquillos | `arms_*` (opcional) |
| `foot` | `#FF0000` | `(255, 0, 0)` | Apoyo en el suelo (`groundY`) | `aim_body` (opcional) |

> **Regla:** no usar estos 5 colores puros (`±8` por canal) como parte del arte del personaje o arma.

---

## 4. Comando del empaquetador unificado

```bash
npx tsx scripts/pack_layered_sheet.ts <entrada.png> <cols> <salida.png> <salida.meta.json>
```

Ejemplo para brazos de pistola del Ninja:
```bash
npx tsx scripts/pack_layered_sheet.ts raw/ninja_arms_pistol.png 4 public/assets/sprites/player/ninja_arms_pistol.png public/assets/sprites/player/ninja_arms_pistol.meta.json
```

---

## 5. Garantía de precisión (Muzzle = Cañón)

El motor transforma el punto `muzzle` alrededor de `shoulder` con la misma rotación (`aimAngle`, `facingRight`) con la que dibuja la capa de brazos. Así:
- La bala, el fogonazo y la trazadora nacen en el **píxel exacto** del cañón en cualquier ángulo `[-85°, +85°]`.
- Con `F3` activado en el juego, la cruz amarilla `MZ` debe coincidir visualmente con la boca del cañón dibujada.
