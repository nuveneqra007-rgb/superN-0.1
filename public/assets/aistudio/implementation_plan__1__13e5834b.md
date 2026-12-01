# Plan de Acción: Caminata Natural de Gymrat, Control Móvil Estable y Porte Real en Mano para las 53 Armas

Este plan resuelve el movimiento autónomo y el giro errático al caminar de Gymrat en móvil mediante una nueva hoja de animación de 6 cuadros y saneamiento de entradas táctiles, e implementa el sistema definitivo de agarre modular por capas para que las 53 armas se vean sostenidas naturalmente en las manos de Ninja, Gymrat y Santa Claus.

### User Review & Critical Decisions

> [!IMPORTANT]
> Todas las decisiones principales de diseño y jugabilidad fueron confirmadas en la entrevista previa. Al aprobar este plan, la ejecución aplicará exactamente estas reglas sin omitir comportamientos.

- **Arma Activa Siempre Visible en Mano (Opción 1 + Excepciones)**: El protagonista muestra siempre su arma activa sostenida en el socket de la mano al estar quieto, caminar, correr, saltar o agacharse. Las demás armas del inventario permanecen únicamente como íconos en la interfaz, y el arma en mano solo se oculta de forma temporal al interactuar con elementos del entorno (abrir armería, trepar o escalar) o rodar.
- **Sistema Modular de Brazos, Sockets y Capas Dinámicas (Z-Index)**: Cuerpo y piernas se animan en la capa central mientras los brazos articulados rotan desde los hombros con sockets en ambas muñecas adaptados al estilo visual de Ninja, Gymrat y Santa Claus. Mirando a la derecha, el brazo principal y el arma se dibujan por delante del torso (Capa 2); mirando a la izquierda, el brazo frontal pasa delante y el brazo/arma trasero se ordena por detrás del torso (Capa 0).
- **Caminata de 6 Cuadros de Gymrat (Opción 3 — Postura de Guardia)**: Se generará una hoja de sprites de 6 cuadros mirando siempre en una sola dirección, con pasos cortos y firmes, centro de gravedad estable y torso neutro preparado para acoplar cualquier arma con brazos modulares sin deformaciones.
- **Desenfunde y Enfunde Estilo Superfighters + Retroceso Corporal**: Equipar o cambiar de arma ejecuta una animación rápida de ~0.1s (6 cuadros) donde el arma aparece en el cuadro 3; cambiar a Puños guarda el arma hacia la cintura sin soltarla al suelo ni perder inventario. Además, las armas de fuego adoptan una postura erguida al caminar, las armas cuerpo a cuerpo un balanceo suelto, y las armas pesadas empujan el cuerpo 2–3 px hacia atrás durante 2 cuadros al disparar.

---

### 1. Overview & Core Concept

- **What It Does**:
  1. **Corrección del Movimiento Autónomo al Iniciar Ronda**: Limpia el estado residual de entradas virtuales táctiles, teclado y velocidad física al iniciar o reiniciar rondas, evitando que Gymrat (o cualquier protagonista en móvil o escritorio) salga corriendo solo hacia la izquierda o derecha sin orden del jugador.
  2. **Nueva Hoja de Caminata de 6 Cuadros para Gymrat**: Reemplaza el sprite actual (cuyos cuadros 4–6 miran en sentido contrario provocando un volteo brusco) por un ciclo coherente de 6 cuadros en guardia atlética mirando siempre hacia adelante.
  3. **Sistema Definitivo de Empuñe y Capas para las 53 Armas**: Elimina el ocultamiento automático tras la guardia para que Ninja, Gymrat y Santa Claus lleven siempre el arma elegida agarrada en sus manos con transiciones rápidas de desenfunde/enfunde, postura diferenciada al caminar, animación específica de carrera con armas de dos manos, ocultamiento contextual al interactuar y retroceso físico corporal en armas pesadas.
- **Target Audience / Persona**: Jugadores de móvil (controles táctiles PSP) y escritorio (1 jugador, Práctica y 1v1 Local) que buscan fidelidad arcade estilo Superfighters y legibilidad visual inmediata de cada arma en combate.
- **Key Value**: Elimina por completo la sensación de personaje rígido o descontrolado en móvil y convierte a las 53 armas en objetos físicamente integrados a la anatomía y peso de cada héroe.

---

### 2. User Experience & Visual Design

- **Key User Flows**:
  1. **Inicio de Ronda en Móvil o Escritorio**: El luchador aparece completamente inmóvil sobre el punto de aparición en su postura de reposo. Ningún botón o stick táctil retenido de la ronda anterior ni velocidad residual arrastra al personaje hasta que el jugador toca activamente el joystick o una tecla direccional.
  2. **Caminata Natural de Gymrat**: Al inclinar suavemente el joystick virtual o pulsar dirección, Gymrat avanza con sus 6 nuevos cuadros en guardia firme mirando hacia el lado elegido, sin voltearse a mitad del ciclo y manteniendo el torso estable para sostener pistolas, rifles o armas cuerpo a cuerpo.
  3. **Desenfundar, Portar y Guardar Armas**:
     - Al recoger un arma o cambiar de ranura en el HUD, el brazo ejecuta un movimiento ágil hacia la cintura/espalda de 6 cuadros (0.1s) y el arma se hace visible exactamente en el cuadro 3 ajustada al pivote real de su empuñadura.
     - Al correr o saltar con armas de **una mano** (pistolas, cuchillos, arrojadizas), el brazo principal mantiene el arma visible hacia adelante o inclinada abajo.
     - Al correr o saltar con armas de **dos manos** (rifles, escopetas, bazuca, arco, hachas, bate, motosierra), ambos brazos se articulan sujetando empuñadura y guardamanos/cañón en una postura estable de carrera y salto.
     - Al presionar la ranura de **Puños**, el personaje guarda rápidamente el arma en su cintura y el arma desaparece a mitad del gesto sin tirarse al suelo ni perder munición.
  4. **Disparo con Retroceso Corporal**: Al disparar armas pesadas (Escopetas, Magnum, Francotirador, Bazuca, Lanzagranadas, M60), el arma patea en los sockets y todo el sprite del héroe retrocede 2–3 px durante 2 cuadros antes de regresar a su posición.

- **Visual Identity & Theme**:
  - **Estética Pixel-Art Arcade Urbana**: Se conserva íntegramente la paleta oscura industrial de las arenas (`--background` en tonos pizarra `#020617`–`#1e293b`), con acentos de alto contraste por héroe (`#38bdf8` cian para Ninja, `#f97316` naranja para Gymrat, `#dc2626` rojo navideño para Santa Claus) y tipografía arcade legible sobre la arena.
  - **Diseño de los 6 Cuadros de Caminata de Gymrat**: Pixel art nítido con contorno negro de 1–2 px fiel a su diseño oficial (piel bronceada cálida, gafas oscuras, bañador negro y botas marrones), postura de guardia compacta, pasos cortos con piernas alternadas de forma natural y torso estable mirando siempre hacia la derecha (`+X`).
  - **Siluetas de Brazos Diferenciadas por Héroe**:
    - *Ninja*: Brazos estilizados en gris pizarra oscuro, codo flexionado con agilidad y empuñadura veloz.
    - *Gymrat*: Brazos musculosos descubiertos con vendajes/muñequeras claras, extensión firme que transmite fuerza bruta.
    - *Santa Claus*: Mangas rojas anchas con puño blanco peludo y guante invernal, arco de movimiento más robusto y pesado.

- **Interactive Feedback & Motion**:
  - **Transición de Equipado (Draw / Holster)**: Duración de 6 cuadros (~100 ms a 60 FPS), aparición o desaparición exacta en el cuadro 3.
  - **Posturas Diferenciadas de Caminata**: Caminata erguida con arma apuntando al frente para armas de fuego; balanceo suelto y rítmico para armas cuerpo a cuerpo.
  - **Retroceso Corporal Pesado**: Desplazamiento visual de 2–3 px hacia atrás por 2 cuadros sincronizado con el fogonazo y la vibración de cámara.

---

### 3. Key Product Decisions & Trade-Offs

- **Decision 1: Ordenamiento Dinámico de Capas en 3 Pasos frente a Escalado Simple Invertido**
  - *Chosen Approach*: Dividir el dibujado del luchador en tres pasadas locales (**Capa 0 trasera**, **Capa 1 cuerpo/piernas** y **Capa 2 frontal**) dependientes de hacia dónde mira (`visualFacingRight`), manteniendo siempre el arma anclada en los sockets de muñeca.
  - *Why*: Un único `drawImage` antes del arma dejaba el arma siempre encima del torso al voltear a la izquierda o rompía la profundidad entre brazo delantero y brazo trasero. Separar las 3 capas cumple exactamente el Z-index solicitado y da volumen real en ambos sentidos.
  - *Alternatives Considered*: Pre-renderizar 53 hojas de sprites por cada personaje (~159 hojas); se descartó por mantenimiento prohibitivo e inconsistencia en ángulos continuos (`-85°` a `+85°`).

- **Decision 2: Porte Continuo en Mano con Desenfunde/Enfunde Explícito frente a Auto-Enfundado por Tiempo**
  - *Chosen Approach*: Desactivar el temporizador que ocultaba el arma tras 2 segundos de inactividad y sustituirlo por una máquina de estados clara (`unarmed`, `drawing`, `carrying`, `aiming`, `firing`, `holstering`, `interacting_hidden`).
  - *Why*: El auto-enfundado hacía que el jugador sintiera que las 53 armas "desaparecían" de las manos al caminar o esperar un instante. Mantener el arma visible todo el tiempo (salvo al interactuar o cambiar manualmente a Puños) hace que cada héroe luzca equipado en todo momento.
  - *Alternatives Considered*: Ocultar siempre al correr; se descartó porque el usuario pidió explícitamente posturas de carrera con armas de una y dos manos visibles.

- **Decision 3: Saneamiento Multicapa de Entradas Móviles y Reinicio de Física**
  - *Chosen Approach*: Reiniciar velocidades (`vx`, `vy`), estado del controlador e historial de teclas al iniciar o reiniciar cada ronda, además de liberar automáticamente el joystick virtual y botones táctiles al abrir menús, perder foco de ventana, cambiar orientación o finalizar ronda.
  - *Why*: En pantallas táctiles, un evento `pointercancel` perdido o una tecla virtual activa durante una transición dejaba a Gymrat corriendo solo al comenzar la siguiente ronda.
  - *Alternatives Considered*: Añadir un retardo artificial que bloquee al jugador al iniciar; se descartó para no penalizar la respuesta inmediata arcade cuando el jugador sí pulsa movimiento intencionalmente.

---

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

- **Architecture & Component Diagram**:

```
┌───────────────────────────┐      ┌────────────────────────────────────────┐
│ Entradas Móvil y Teclado  │      │ Estado del Combate y Ciclo de Ronda    │
│  - Joystick Virtual PSP   │─────▶│  - Limpieza de keys y stick al iniciar │
│  - Teclado P1 / P2        │      │  - Reseteo vx=0, vy=0, state=Idle      │
└───────────────────────────┘      └──────────────────┬─────────────────────┘
                                                      │
                                                      ▼
┌───────────────────────────────────────────────────────────────────────────┐
│ Máquina de Estados de Arma Activa (Active Weapon & Stance)                │
│  [drawing: 6f, visible en f3] ──▶ [carrying / running / jumping]          │
│  [aiming / firing + recoil 2f] ◀──▶ [holstering: 6f -> Puños sin drop]    │
│  [interacting_hidden: escalar / abrir armería / rodar]                    │
└─────────────────────────────────────────────────────┬─────────────────────┘
                                                      │
                                                      ▼
┌───────────────────────────────────────────────────────────────────────────┐
│ Cinemática 2-Bone IK + Sockets de Muñeca (53 Armas × 3 Héroes)            │
│  - Grip Type: 1 Mano (brazo libre oculto/costado) vs 2 Manos (foregrip)   │
│  - Stance: Fuego (erguida al frente) vs Melee (suelta) vs Run 2-Manos     │
│  - Perfil Anatómico: Ninja (ágil) · Gymrat (musculoso) · Santa (robusto)  │
└─────────────────────────────────────────────────────┬─────────────────────┘
                                                      │
                                                      ▼
┌───────────────────────────────────────────────────────────────────────────┐
│ Renderizador por Capas Dinámicas (Z-Index en Canvas 2D)                   │
│                                                                           │
│  Mirando a DERECHA (+X):                                                  │
│   Capa 0: Brazo trasero (2-manos) ─▶ Capa 1: Cuerpo ─▶ Capa 2: Brazo+Arma │
│                                                                           │
│  Mirando a IZQUIERDA (-X):                                                │
│   Capa 0: Brazo trasero + Arma ─▶ Capa 1: Cuerpo ─▶ Capa 2: Brazo frontal │
└───────────────────────────────────────────────────────────────────────────┘
```

- **Data Model & State**:
  - **Estado de Empuñe y Transición**: Cada luchador mantiene `equipState` (`'holstered' | 'drawing' | 'carrying' | 'aiming' | 'firing' | 'holstering'`), `equipTransitionTicks` (contador de 0 a 6 para los 6 cuadros de desenfunde/enfunde), `bodyRecoilTicks` (2 cuadros de empuje corporal de 2–3 px tras disparos pesados), y bandera `isInteractingHideWeapon` para ocultar temporalmente el arma al escalar o abrir interactivos.
  - **Catálogo de Agarre para las 53 Armas**: Cada arma conserva sus coordenadas normalizadas de empuñadura principal (`gripX`, `gripY`), segundo agarre opcional (`foregripX`, `foregripY`), tipo de porte (`one_hand` vs `two_hand` vs `throwable`), postura de caminata (`firearm_upright` vs `melee_loose`), boca real del cañón (`muzzleX`, `muzzleY`) y magnitud de retroceso corporal según categoría.
  - **Metadatos de Animación de Gymrat**: La nueva hoja de 6 cuadros se alinea en rejilla uniforme de 6 columnas × 1 fila mirando siempre a la derecha, sincronizada en los metadatos de cuadros y dimensiones para el bucle de renderizado.

- **Interactive Component & State Mapping**:
  - **Joystick Táctil y Botones PSP**: Sincronizan las teclas virtuales de movimiento/acción y ejecutan una limpieza garantizada (`resetStick` y liberación de botones) cuando se pausa la partida, se abre la armería/configuración, ocurre un cambio de ronda o se pierde captura táctil.
  - **Cambio de Ranuras y Recogida**: Al pulsar las ranuras de armas de mano o principal, se cambia al instante el arma lógica en inventario e inicia la transición visual `drawing` (6 cuadros, aparición en cuadro 3); al pulsar la ranura de Puños, inicia `holstering` (6 cuadros, ocultamiento en cuadro 3) manteniendo intactas las armas guardadas en las otras ranuras incluso en el aire.
  - **Bucle de Renderizado del Luchador**: Calcula una sola vez la pose cinemática del arma y los dos brazos por cuadro (`computeWeaponKinematics`), aplica el desplazamiento corporal de retroceso si `bodyRecoilTicks > 0`, dibuja **Capa 0**, luego el frame correspondiente del cuerpo (**Capa 1**, incluyendo los 6 nuevos cuadros de `gymrat_walk`), y finalmente **Capa 2** con los guantes/muñequeras sobre los sockets de las muñecas.

- **Key Sequences & Integrations**:
  1. **Generación y Empaquetado del Sprite `gymrat_walk` (6 Cuadros)**: Se generará el arte pixel-art consistente con el diseño base de Gymrat en postura de guardia mirando a `+X` en 6 cuadros secuenciales, ajustando recorte uniforme, centro horizontal, línea de pies y actualización de metadatos para evitar cualquier parpadeo o inversión.
  2. **Integración del Sistema Modular y Verificación Integral**: Tras cablear las capas, estados de desenfunde/enfunde, posturas de caminata/carrera de 2 manos y saneamiento táctil, se validará mediante pruebas unitarias de cobertura cinemática sobre las 53 armas y verificación visual en navegador (incluyendo simulación de controles móviles y combate con Gymrat, Ninja y Santa Claus).
