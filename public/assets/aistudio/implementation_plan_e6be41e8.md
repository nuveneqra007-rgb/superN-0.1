# Refinamiento de Sprites (6 Cuadros) y Posicionamiento Real de Manos y Ángulos para las 53 Armas

Este plan detalla el refinamiento pixel a pixel de las animaciones de 6 cuadros de los tres protagonistas (**Ninja**, **Gymrat** y **Santa Claus**) junto con un sistema cinemático unificado de hombro, codo, muñeca y empuñadura que posiciona de forma auténtica las manos y el arma en cualquier ángulo de disparo, tajo o lanzamiento a través de las **53 armas** del arsenal.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> Se han integrado todas las respuestas confirmadas para definir exactamente el alcance técnico y visual de esta entrega.

- **Enfoque de Sprites (Confirmado)**: Refinar, limpiar artefactos y alinear perfectamente los **6 cuadros actuales** de cada hoja sin rediseñar desde cero la identidad visual de los personajes.
- **Personajes Prioritarios (Confirmado)**: Aplicar este refinamiento completo a los **3 protagonistas jugables** (`Ninja`, `Gymrat` y `Santa Claus`).
- **Animaciones Prioritarias + Arsenal Completo (Confirmado)**:
  - Priorizar las hojas de **caminar, correr, salto, voltereta y cuerpo a cuerpo (melee)** a 6 cuadros perfectamente calibrados y sin saltos de altura ni suciedad entre celdas.
  - Implementar el **posicionamiento exacto de mano, antebrazo, segunda empuñadura y boca de disparo** en cada ángulo para las **53 armas** del juego en cada protagonista, incorporando los tiempos de animación, daños y efectos especiales especificados en la guía de 6 categorías.
- **Corrección de Paridad Visual (Recomendada incluida)**: Activar el sistema de manos articuladas y empuñaduras reales también cuando **Gymrat** y **Santa** usan pistolas, rifles o armas pesadas recogidas (actualmente omiten el arma equipada al disparar), evitando armas invisibles o desalineadas del ángulo real de mira.

---

## 1. Overview & Core Concept

- **Qué resuelve**:
  1. **Consistencia en Hojas de 6 Cuadros**: Elimina los defectos detectados en el audit actual —como el salto repentino de altura (+16%) en los últimos 3 cuadros de `gymrat_walk`, el cuadro hundido/encogido en `ninja_run` y `ninja_roll`, la oscilación vertical de pies (`groundY`) en `ninja_walk`, y las líneas negras sueltas entre cuadros en `santaclo_walk`— dejando todas las celdas con altura proporcional homogénea, centro horizontal bloqueado y línea de suelo constante.
  2. **Autenticidad de Agarre y Apuntado en 360° Frontal (`-85°` a `+85°`)**: En lugar de dibujar el arma flotando con un punto fijo o desaparecerla en ciertos personajes, cada protagonista proyectará hombro, brazo, muñeca y mano de apoyo (en armas a dos manos) siguiendo el ángulo exacto de mira o arco de ataque.
  3. **Sincronización Balística y Frame Data**: Cada disparo, ráfaga, rayo láser, llamarada, flecha cargada o tajo cuerpo a cuerpo nacerá exactamente desde la punta real del cañón/hoja ya rotada, respetando los cuadros de anticipación, impacto y recuperación de la guía de combate.

---

## 2. User Experience & Visual Design

### A. Refinamiento Pixel a Pixel de los 3 Protagonistas (Hojas de 6 Cuadros)

Cada hoja prioritaria (`walk`, `run`, `jump`, `roll`, `melee` y soporte de ataque con arma) será procesada mediante un pipeline determinista sobre cuadrícula de píxeles con transparencia alfa real:

| Protagonista | Defectos Actuales Detectados | Corrección de Refinamiento en 6 Cuadros | Anclaje Visual |
| :--- | :--- | :--- | :--- |
| **NINJA** | `walk` oscila en `groundY` (`270–285px`); frame 1 de `run` cae `41px`; `jump` en `3x2` desbalanceado; `roll` en `7x1` con frame encogido. | Normalizar a celdas uniformes con `groundY` único bloqueado; restaurar escala del cuadro 1 de carrera; compactar voltereta en **6 cuadros continuos** limpios y centrados; preservar combo de 3 golpes en `melee`. | Silueta ágil; manga oscura con puño gris pizarra (`#1e293b` / `#334155`). |
| **GYMRAT** | Cuadros 3–5 de `walk` son `52px` más altos que 0–2; `run` varía de `319` a `373px`; `roll` salta de `385` a `302px` en frames centrales; `melee` salta entre `277` y `372px`. | Igualar altura corporal base en los 6 cuadros de `walk`, `run`, `jump`, `roll` y `melee` manteniendo la masa muscular constante; recentrar cada cuadro sobre eje X de cadera/pies. | Hombro ancho elevado; brazo desnudo tono piel cálido y venda blanca en muñeca (`#d99b78` / `#e2e8f0`). |
| **SANTA** | Líneas verticales negras sueltas entre frames en `santaclo_walk`; frames 2–5 muy rígidos; `jump` desalineado en frame 3; `melee` en 5 frames con escala irregular. | Limpiar 100% los píxeles residuales y bordes sucios; dar micro-progresión real a piernas/brazos en los 6 cuadros de caminata y carrera; completar/normalizar `melee` a secuencia fluida y alinear `groundY`. | Abrigo grueso rojo con puño carmesí y guante blanco acolchado (`#f8fafc` / `#dc2626`). |

### B. Cinemática de Hombro, Brazo y Posicionamiento por Ángulo

El cuerpo del protagonista define un **pivote de hombro anatómico** calibrado por personaje (`Ninja` estándar, `Gymrat` más alto y ancho, `Santa` más compacto y robusto). Al apuntar o atacar:

```text
   Ángulo de Mira / Ataque (θ ∈ [-85°, +85°])
                     │
       ┌─────────────┴─────────────┐
       ▼                           ▼
 [-85° .. -20°] (Arriba)     [+20° .. +85°] (Abajo)
  • Hombro sube (-2..-4px)    • Hombro baja (+2..+3px)
  • Antebrazo flexiona arriba • Antebrazo cae hacia frente
  • Culata baja junto al pecho• Culata se apoya sobre hombro
  • Mano apoyo avanza en arco • Mano apoyo sujeta guardamanos

   En 0° (Horizontal): Brazo principal extendido, culata alineada al torso,
   y retroceso visual (kickback) hacia atrás + leve rotación por frame de disparo.
```

- **Armas de 1 Mano (Cuchillos, Katanas, Pistolas, Subfusiles cortos, Lanzables)**: El brazo principal se articula en 2 segmentos (`hombro → codo → mano`) dibujando la manga/piel del protagonista conectada sin huecos al puño que envuelve `(gripX, gripY)`. El codo flexiona naturalmente más arriba cuando el arma apunta hacia el suelo y se estira hacia adelante al apuntar en diagonal o vertical.
- **Armas de 2 Manos (Hachas, Bates, Martillos, Rifles, Escopetas, M60, Sniper, Lanzacohetes, Arco)**:
  - **Mano trasera (Principal)**: Sujeta la empuñadura/gatillo `(gripX, gripY)` con retroceso y vibración propios del calibre.
  - **Mano delantera (Apoyo)**: Se proyecta exactamente al punto frontal `(foregripX, foregripY)` ya rotado con el arma (por ejemplo, el guardamanos en rifles, el bombeo delantero en escopetas, el asa superior en `Chainsaw` / `M60`, o la cuerda tensada en `Bow`).
  - **Tiro con Arco (`Bow`)**: Durante la fase de carga (`10–40 frames`), la mano trasera retrocede progresivamente hacia el rostro tensando la cuerda según el ángulo real de mira antes de soltar la flecha.
- **Ataques Cuerpo a Cuerpo y Lanzamientos**:
  - **Melee 1 Mano**: Recorre 5–6 poses angulares (`Preparación -55° → Elevación -80° → Tajo frontal +12° → Remate +45° → Retorno 0°`).
  - **Melee 2 Manos (Golpe Pesado)**: Ambas manos agarran el mango/objeto recorriendo arco amplio sobre la cabeza (`-15° → -85° → -100° arriba → impacto +68° al suelo → +28°`).
  - **Lanzar Arriba (`throw_up`)**: La mano sostiene el explosivo/pelota detrás del hombro en preparación, sube en arco sobre la cabeza y lo suelta exactamente en el `releaseFrame` con la trayectoria parabólica visible.

---

## 3. Key Product Decisions & Trade-Offs

- **Decisión 1: Refinamiento Pixel-Grid Automatizado sobre Regeneración IA Libre**
  - *Enfoque elegido*: Procesar y normalizar las hojas actuales píxel a píxel mediante scripts deterministas de recorte, limpieza alfa, reescalado uniforme y reescritura exacta de metadatos (`groundY`, `centerX`, `anchorX`), complementado con renderizado vectorial pixel-art de brazos articulados en tiempo real.
  - *Por qué*: Garantiza **0 píxeles de temblor** entre los 6 cuadros, preserva el estilo original querido por el usuario y permite cubrir las **53 armas × 3 protagonistas × ángulo continuo** sin desincronización visual.
  - *Alternativa descartada*: Generar 150+ spritesheets estáticos por IA generativa (introduciría bordes difusos, pérdida de transparencia y saltos de escala imposibles de controlar por arma y ángulo).

- **Decisión 2: Reclasificación Canónica de Agarre (`1 Mano` vs `2 Manos`) y Paridad para Gymrat/Santa**
  - *Enfoque elegido*: Alinear la clasificación de agarre de todas las armas pesadas (`Bat`, `LeadPipe`, `Pipe`, `Bottle`, `Teapot`, `Axe`, `Hammer`, `Chair`, `Pillow`) a **2 manos** y mostrar el arma real en manos de `Ninja`, `Gymrat` y `Santa` en todo disparo o ataque.
  - *Por qué*: Cumple literalmente la guía de combate en 6 categorías del usuario y elimina la inconsistencia de que `Gymrat` o `Santa` oculten armas especiales al disparar.

- **Decisión 3: Sincronización de Frame Data, Efectos y Boca Real del Cañón (`Muzzle Tip`)**
  - *Enfoque elegido*: Centralizar por cada una de las 53 armas su vector local de boca/punta (`muzzleOffset`), longitud de brazo/agarre por ángulo y tabla de combate (`windup / active / recovery`, daño, sangrado, parálisis, armadura, robo de vida, retroceso vertical, sobrecalentamiento y rebotes).
  - *Por qué*: Al disparar hacia `-75°` o `+60°`, la bala, el láser, las chispas o el fogonazo nacen en la punta exacta del arma rotada, no desde el centro fijo del personaje.

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Diagrama del Sistema de Sprites, Articulación y Combate

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                 REFINAMIENTO DE SPRITES (6 CUADROS)                      │
│  PNG + Meta actuales ─▶ Limpieza de artefactos & alfa real               │
│                      ─▶ Normalización de escala y groundY bloqueado      │
│                      ─▶ Hojas limpias (6x1) + Metadatos sincronizados    │
└───────────────────────────────────┬──────────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│           MOTOR DE ARTICULACIÓN Y POSICIONAMIENTO (53 ARMAS)             │
│  Protagonista (Ninja / Gymrat / Santa) + Estado (Walk/Run/Jump/Crouch)   │
│         + Ángulo de Mira θ (-85° .. +85°) + Fase de Ataque/Disparo       │
│                                   │                                      │
│         ┌─────────────────────────┼─────────────────────────┐            │
│         ▼                         ▼                         ▼            │
│  Cinemática de Brazo      Empuñadura 1M / 2M         Boca Real (Muzzle)  │
│  (Hombro → Codo → Mano)   (Grip + Foregrip + Arco)   (Bala/Láser/Llama)  │
└───────────────────────────────────┬──────────────────────────────────────┘
                                    │
                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│          RESOLUCIÓN DE COMBATE Y FRAME DATA (6 CATEGORÍAS)               │
│  Windup / Active / Recovery · Daño · Knockback · Sangrado · Parálisis    │
│  Rotura de Guardia · Perforación · Robo de Vida · Sobrecalentamiento     │
└──────────────────────────────────────────────────────────────────────────┘
```

---

### Guía Completa de Posicionamiento por Ángulo y Especificación de las 53 Armas

Todos los ángulos se expresan respecto al frente horizontal del personaje (`0°` recto al frente, `-85°` casi vertical arriba, `+85°` casi vertical abajo, reflejándose automáticamente al mirar a la izquierda). Para cada protagonista, el punto base de hombro aplica desplazamiento anatómico (`Ninja: (0, -7)`, `Gymrat: (-1, -10)`, `Santa: (0, -6)` en px lógicos antes de escala).

#### Categoría 1 — Cuerpo a Cuerpo (Manos Desnudas) + Modificadores de Combate
*(Usa animaciones refinadas de 6 cuadros con estela dinámica de puño/patada y extensión de brazo/pierna por dirección)*

1. **Jab (Puño rápido)** — `3 / 2 / 4` frames · `5 DMG` · Agarre: 1 mano frontal (`0°`, ligero arco `-12°` en impacto) · Alcance hombro-muñeca `12–18px`.
2. **Patada (Kick)** — `6 / 3 / 8` frames · `12 DMG` · Pose corporal de guardia alta + pierna extendida a `0° / -15°` · Empuje medio.
3. **Upper (Gancho ascendente)** — `8 / 4 / 15` frames · `20 DMG` · Trayectoria ascendente (`+35° → -80°`) · Lanzamiento vertical (`Knockback` aéreo).
4. **Sprint (Golpe en carrera)** — `6 / 3 / 12` frames · `15 DMG` · Hombro inclinado adelante, puño pesado horizontal (`+5°`) con inercia de carrera.
*(En la base de datos de inventario corresponde a `Fists` cubriendo el combo completo de 4 técnicas más `StrengthBoost` y `SloMo10` como potenciadores tácticos instantáneos sin estorbar el agarre.)*

#### Categoría 2 — Una Mano: Corte e Impacto Rápido (9 entradas en arsenal)
*Articulación: 1 brazo (`hombro → codo → muñeca`) con muñeca flexible. Ángulo de guardia: hoja/punta entre `-25°` y `+20°`; ciclo de ataque `Prep (-65°) → Corte/Golpe (-10°..+25°) → Seguimiento (+55°)`.*

| # | Arma | Frames (W/A/R) | Daño y Efecto Especial | Ángulo Reposo / Impacto / Extremo (`-85°..+85°`) | Posición Mano (N = Ninja, G = Gymrat, S = Santa) |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 1 | **Katana** | `5 / 3 / 7` | `15 DMG` · Sangrado `2 DMG × 180f` (3s) | `-26°` reposo · `-75° → +42°` corte largo | N `(11,2)` brazo ágil / G `(13,0)` / S `(11,1)`; hoja larga `38px`, agarre tsuba `gripX 0.22`. |
| 2 | **Machete** | `6 / 3 / 8` | `18 DMG` · Tajo ancho frontal | `-18°` reposo · `-65° → +38°` tajo | N `(11,2)` / G `(13,0)` / S `(11,1)`; hoja ancha `29px`, muñeca firme `gripX 0.20`. |
| 3 | **Sword** *(Espada)* | `5 / 3 / 7` | `16 DMG` · Arco amplio antiaéreo | `-24°` reposo · `-78° → +40°` arco | Mismo anclaje que Katana (`35px`), corte vertical adaptable arriba/abajo. |
| 4 | **Cuchillo (`Knife`)** | `3 / 2 / 5` | `8 DMG` · Crítico `×2` por la espalda | `+12°` invertido/recto · estocada `0°` | Mano adelantada `(13,1)` codo pegado; `19px`, estocada rápida lineal. |
| 5 | **Baton** *(Porra)* | `7 / 4 / 9` | `12 DMG` · Aturdimiento `15 frames` | `+15°` guardia · `-55° → +32°` golpe | Agarre firme `gripX 0.22`, `24px`; muñeca gira al golpear sin soltar guardia. |
| 6 | **ShockBaton** | `8 / 3 / 10` | `10 DMG` · Parálisis eléctrica `60f` (1s) | `+14°` guardia · `-55° → +30°` descarga | `26px`, punta eléctrica alineada al ángulo de ataque, chispas en punta `muzzleX 0.95`. |
| 7 | **Whip** *(Látigo)* | `9 / 5 / 12` | `10 DMG` · Hitbox `×2` de largo + desarme | `+20°` colgante · `-80° → +15°` chasquido | Mano alta en viento atrás `(-4, -10)` lanza hacia `(24, -2)`, curva dinámica de cuero. |
| 8 | **CueStick** *(Taco)* | `6 / 4 / 10` | `14 DMG` · Durabilidad `5 golpes` | `-18°` inclinado · estocada recta `0°` | `36px`, sujeción retrasada `gripX 0.20` para máximo alcance frontal lineal. |

#### Categoría 3 — Dos Manos: Golpe Pesado (12 entradas en arsenal)
*Articulación: Ambas manos conectadas al mango (`grip` trasero + `foregrip` adelantado). En `-85°` (arriba), las manos se elevan sobre la cabeza; en `0°`, se alinean al torso; en `+65°..+85°`, descienden en golpe aplastante.*

| # | Arma | Frames (W/A/R) | Daño y Efecto Especial | Ángulo Reposo / Swing (`-100°..+75°`) | Posición Manos (Trasera + Apoyo) |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 9 | **Hacha (`Axe`)** | `15 / 6 / 20` | `35 DMG` · Rompe guardia | `-22°` reposo · `-95° → +70°` pesado | Trasera `0.22`, delantera `0.54` sobre mango largo (`34px`); al alzar sube hasta `(10,-26)`. |
| 10 | **Bate (`Bat`)** | `12 / 5 / 18` | `25 DMG` · Knockback `20 px` | `-32°` hombro · `-85° → +35°` bateo | Trasera `0.18`, delantera `0.36` juntas en empuñadura estilo béisbol (`31px`). |
| 11 | **LeadPipe** *(Plomo)* | `14 / 5 / 16` | `28 DMG` · Ignora `20%` armadura | `+18°` abajo · `-80° → +62°` maza | Trasera `0.20`, delantera `0.48` separadas para palanca pesada (`29px`). |
| 12 | **Martillo (`Hammer`)** | `20 / 8 / 25` | `40 DMG` · AOE `30 px` · Stun `45f` | `-18°` reposo · `-100° → +78°` sísmico | Trasera `0.22`, delantera `0.56` (`32px`); máxima elevación antes del impacto al suelo. |
| 13 | **Silla (`Chair`)** | `10 / 4 / 15` | `20 DMG` · Durabilidad `3 golpes` | `-8°` frontal · `-75° → +55°` sillazo | Ambas manos en patas/respaldo (`0.34` y `0.65`, `30×25px`), giro completo sobre cabeza. |
| 14 | **Tubo (`Pipe`)** | `12 / 4 / 15` | `22 DMG` · Durabilidad `10 golpes` | `+16°` reposo · `-75° → +58°` golpe | Trasera `0.20`, delantera `0.48` (`29px`), swing balanceado medio. |
| 15 | **Botella (`Bottle`)** | `8 / 3 / 10` | `18 DMG` · Sangrado `5 DMG × 60f` · `1 golpe` | `-15°` reposo · `-60° → +40°` estocada/tajo | Mano principal en cuello `0.26`, mano de guardia frente al torso (`18px`). |
| 16 | **Tetera (`Teapot`)** | `12 / 5 / 14` | `15 DMG` · Quemadura `2 DMG × 120f` | `0°` horizontal · `-70° → +55°` mazazo | Mano trasera en asa `0.35`, apoyo bajo base `0.62` (`18×15px`), chispas/vapor al impacto. |
| 17 | **Almohada (`Pillow`)** | `8 / 4 / 10` | `0 DMG` · Knockback extremo `40 px` | `+6°` pecho · `-65° → +42°` empuje | Sujeción ancha a dos manos (`0.28` y `0.66`, `24×17px`), ráfaga de plumas. |
| 18 | **Chainsaw** *(Motosierra)* | `6 / cont / 8` | `18 DMG` · Corte continuo al sostener | `+5°` frontal · vibra ±1.5px (`-45°..+45°`) | Trasera en gatillo `0.22`, delantera en barra superior `0.54, 0.44` (`42px`). |
| 19 | **Chain** *(Cadena)* | `10 / 4 / 14` | `16 DMG` · Azote medio | `+20°` · `-75° → +35°` arco largo | Trasera `0.22`, delantera `0.48` (`32px`), estela eslabonada hacia punta. |
| 20 | **Flagpole** *(Asta)* | `12 / 4 / 16` | `18 DMG` · Barrido de plataforma | `-22°` · `-80° → +50°` barrido | Trasera `0.20`, delantera `0.50` (`46px`), gran palanca frontal. |

#### Categoría 4 — Una Mano: Pistolas y Compactas (9 armas)
*Articulación: Brazo principal extendido con rotación continua `θ ∈ [-85°, +85°]`. Al apuntar arriba (`-85°`), el hombro sube `3px` y el codo cae debajo de la empuñadura; al apuntar abajo (`+85°`), el brazo desciende inclinado. El retroceso (`kickback`) empuja el arma hacia atrás `-3px` y rota `-0.12..-0.65 rad` en el frame 1–2 del disparo.*

| # | Arma | Frames (W/A/R) | Daño / Balística / Especial | Cañón (`muzzleX`) | Cinemática por Ángulo (`-85° / -45° / 0° / +45° / +85°`) |
| :-: | :--- | :---: | :--- | :---: | :--- |
| 21 | **Pistol** | `4 / 1 / 6` | `10 DMG` · Vel. Bala `10` | `+16px` desde mano | Brazo extendido recto en los 5 ángulos; retroceso suave `-0.18 rad`. |
| 22 | **Pistol45** | `5 / 1 / 8` | `15 DMG` · Vel. Bala `12` | `+17px` desde mano | Empuñadura firme `22px`; patada vertical moderada `-0.28 rad` al disparar. |
| 23 | **Revolver** | `8 / 1 / 15` | `25 DMG` · Retroceso jugador `5 px` | `+18px` desde mano | Retroceso alto `-0.55 rad` hacia arriba en muñeca + empuje trasero `5px`. |
| 24 | **Magnum** | `10 / 1 / 20` | `40 DMG` · Perfora `2 enemigos` | `+19px` desde mano | Retroceso pesado `-0.70 rad` (`muzzle` alto); fogonazo largo dorado. |
| 25 | **SilencedPistol** | `4 / 1 / 6` | `8 DMG` · Sigilo (no alerta bots) | `+21px` desde mano | Cañón largo con supresor (`25px`), retroceso casi nulo `-0.08 rad`. |
| 26 | **MachinePistol** | `3 / 1 / 3` | `6 DMG` · Auto · Dispersión `15°` | `+18px` desde mano | Vibración rápida en muñeca (`±0.12 rad`) siguiendo línea de mira. |
| 27 | **Uzi** | `2 / 1 / 2` | `5 DMG` · Automática | `+16px` desde mano | Agarre central (`gripX 0.36`) para controlar ráfaga continua en cualquier ángulo. |
| 28 | **SilencedUzi** | `2 / 1 / 2` | `5 DMG` · Automática · Sigilo | `+20px` desde mano | Agarre central (`gripX 0.32`), estabilizador largo `28px` sin alerta sonora. |
| 29 | **FlareGun** | `6 / 1 / 12` | `5 DMG` · Quemadura `10 DMG × 300f` (5s) | `+16px` desde mano | Trayectoria parabólica visible en retícula al apuntar arriba/frente; fuerte levantamiento `-0.45 rad`. |

#### Categoría 5 — Dos Manos: Rifles, Escopetas y Armas Especiales (16 armas)
*Articulación: Dos manos sincronizadas —mano trasera en gatillo y mano delantera sujeta en `(foregripX, foregripY)` ya rotado en el ángulo `θ`—. Al apuntar arriba (`-85°`), la culata se apoya bajo el hombro y ambos brazos suben en ángulo cerrado; al apuntar abajo (`+85°`), el torso y hombros siguen la inclinación descendente.*

| # | Arma | Frames (W/A/R) | Daño / Balística / Especial | Cañón (`muzzleX`) | Posición 2 Manos y Comportamiento por Ángulo |
| :-: | :--- | :---: | :--- | :---: | :--- |
| 30 | **Assault** *(+ Rifle)* | `5 / 1 / 4` | `12 DMG` · Automática | `+28px` desde grip | `38px`, culata al hombro (`grip 0.26`, `foregrip 0.62`); retroceso firme `-0.12 rad`. |
| 31 | **Carbine** | `4 / 2 / 6` | `14 DMG` · Ráfaga de `3 balas` | `+27px` desde grip | `36px`, perfil compacto ágil, ráfaga controlada de 3 impulsos. |
| 32 | **M60** | `8 / 2 / 10` | `15 DMG` · Mov. jugador `-50%` | `+33px` desde grip | `44px`, agarre bajo la cadera/cintura (`y +2px`), mano delantera en asa frontal. |
| 33 | **Sniper** | `15 / 1 / 25` | `80 DMG` · Perfora a todos | `+35px` desde grip | `46px`, línea láser roja desde boca exacta; retroceso lento profundo tras cada tiro. |
| 34 | **Shotgun** | `8 / 2 / 15` | `10 DMG × 6 perdigones` · Alcance corto | `+28px` desde grip | `38px`, mano delantera en corredera de bombeo; patada fuerte `-0.25 rad`. |
| 35 | **SawedOff** | `7 / 2 / 18` | `15 DMG × 6 perdigones` · Knockback `30px` | `+22px` desde grip | `29px`, recortada corta y violenta, fuerte empuje hacia atrás. |
| 36 | **DarkShotgun** | `8 / 2 / 15` | `10 DMG × 6` · Robo de vida `50%` | `+30px` desde grip | `40px`, bombeo táctico oscuro con aura carmesí/violeta en impacto. |
| 37 | **SMG** | `3 / 1 / 3` | `7 DMG` · Automática | `+25px` desde grip | `33px`, ergonomía cercana al cuerpo para apuntado veloz `±85°`. |
| 38 | **MP50** | `3 / 1 / 4` | `7 DMG` · Dispersión `10°` | `+26px` desde grip | `34px`, alta estabilidad al desplazarse o saltar disparando. |
| 39 | **TommyGun** | `4 / 2 / 5` | `9 DMG` · Retroceso vertical (sube mira) | `+27px` desde grip | `36px`, mano delantera en guardamanos; cada ráfaga aplica empuje angular ascendente `-0.045 rad`. |
| 40 | **Lazer** | `10 / cont / 30` | `2 DMG/frame` · Sobrecalienta a `180f` | `+29px` desde grip | `38px`, haz continuo nace de boca exacta; barra térmica y bloqueo de enfriamiento tras `180f`. |
| 41 | **Flamethrower** | `6 / cont / 15` | `3 DMG/frame` · Alcance `50 px` | `+32px` desde grip | `42px`, chorro de fuego nace de boquilla exacta siguiendo `θ` hasta `50px`. |
| 42 | **Bow** *(Arco)* | `carga 10-40 / 1 / 10` | `15–50 DMG` según carga | `+13px` centro arco | Mano delantera fija en cuerpo (`0.60`), mano trasera retrocede por cuerda hasta `12px` según carga. |
| 43 | **Bazooka** *(RPG)* | `12 / 1 / 24` | Cohete explosivo AOE `65 px` | `+30px` sobre hombro | Se apoya **sobre el hombro** (`y -6px`), brazo delantero en empuñadura inferior. |
| 44 | **GLauncher** | `10 / 1 / 24` | Granada parabólica 40mm AOE `55 px` | `+27px` desde grip | `38px`, retícula curva muestra parábola real en todo ángulo. |
| 45 | **Rifle** *(Estándar)* | `5 / 1 / 4` | `12 DMG` · Penetración balística | `+28px` desde grip | Paridad exacta con `Assault` para spawns clásicos. |

#### Categoría 6 — Arrojadizas, Desplegables y Potenciadores (Restantes hasta 53)
*Articulación: Secuencia de lanzamiento sobre el hombro (`throw_up`) con arco parabólico calculado al soltar en el `releaseFrame` y mano trasera en posición de equilibrio.*

| # | Elemento | Timing / Mecánica | Daño y Efecto Especial | Posición Mano y Ángulo de Lanzamiento |
| :-: | :--- | :--- | :--- | :--- |
| 46 | **Grenade** | Fusible `180 frames` | `50 DMG` · AOE `40 px` · Rebote físico | Mano retraída atrás `(-6,-6)` → sube `(-2,-18)` → suelta delante `(18,-10)` hacia ángulo de mira. |
| 47 | **Molotov** | Impacto directo | `20 DMG` + Fuego `5 DMG × 300f` · AOE | Sujeción en cuello de botella (`gripY 0.68`), mecha ardiente visible en mano al preparar tiro. |
| 48 | **C4** | Detonación manual (segunda pulsación) | `80 DMG` · AOE `50 px` | Se lanza corto y se adhiere al suelo/pared; al volver a activar detona remotamente. |
| 49 | **Baseball** | `5 / 1 / 10` | `2 DMG` · Stun `30 frames` · `3 rebotes` | Lanzamiento veloz sobre brazo extendido, hasta `3` rebotes con aturdimiento en contacto. |
| 50 | **Mine** | Proximidad `20 px` | `60 DMG` · AOE `30 px` | Colocación agachada/corta al frente; sensor armado tras caer sobre plataforma o suelo. |
| 51 | **Fists** *(Registro base)* | Ver Categoría 1 (`Jab / Patada / Upper / Sprint`) | `5–20 DMG` · Combo progresivo | Sin arma externa; usa hojas refinadas de 6 cuadros de melee/carrera. |
| 52 | **StrengthBoost** *(Suero)* | Instantáneo (`10f`) | Multiplicador melee `×2.5` temporal | Aplicación rápida a una mano junto al pecho, aura púrpura temporal. |
| 53 | **SloMo10** *(Estimulante)* | Instantáneo (`10f`) | Ralentización táctica temporal | Aplicación rápida junto al hombro, destello cian de reflejos. |

---

### Estrategia de Implementación y Pruebas

1. **Procesamiento de Activos y Metadatos**: Ejecutar un script determinista que refine las hojas prioritarias de `Ninja`, `Gymrat` y `Santa Claus` en cuadrículas exactas de 6 cuadros, regenere sus `.meta.json` y sincronice el catálogo maestro de frames (`frameMeta`).
2. **Motor de Empuñadura y Cinemática Angular**: Expandir los perfiles anatómicos por protagonista (hombro, longitud de brazo, codo, guante/piel) y completar el diccionario de las **53 armas** con punto de agarre, segundo agarre, vector exacto de boca (`muzzle`), y desplazamiento por ángulo (`-85°..+85°`).
3. **Unificación del Renderizado y Combate**: Integrar el dibujado articulado para los 3 protagonistas (incluyendo armas recogidas en `Gymrat` y `Santa`), sincronizar el origen exacto de proyectiles/rayos/llamas con la boca rotada, e implementar las reglas faltantes de la guía (sangrado de Katana/Botella, parálisis ShockBaton, crítico por la espalda del Cuchillo, durabilidad de Taco/Silla/Tubo/Botella, quemadura de Tetera/FlareGun, retroceso vertical TommyGun, sobrecalentamiento `180f` de Lazer, carga de Arco `10–40f`, detonación manual de C4 y 3 rebotes de Baseball).
4. **Verificación Automática y Visual**: Pruebas unitarias para verificar que las 53 armas tengan perfil angular y parámetros completos, que las hojas de 6 cuadros compartan altura y línea base constantes, y captura visual en navegador con los 3 protagonistas apuntando en ángulos `-75°`, `0°` y `+65°` con armas de 1 mano y 2 manos.
