<div align="center">

<a href="https://supern.devs.surf/" target="_blank">
  <img src="docs/supern-tactical-hero-v3.png" width="100%" alt="SUPER N — Lucha y disparos 2D táctico a 60 Hz" />
</a>

<br/>

<p align="center">
  <a href="https://supern.devs.surf/" target="_blank">
    <img src="https://img.shields.io/badge/JUGAR_EN_VIVO-supern.devs.surf-F59E0B?style=for-the-badge&labelColor=0D0F12" alt="Jugar SuperN en vivo"/>
  </a>
  &nbsp;
  <img src="https://img.shields.io/badge/LUCHADORES-18_RIGBY2D_IK-161A20?style=for-the-badge&labelColor=0D0F12" alt="18 Luchadores Rigby2D + 2-Bone IK"/>
  &nbsp;
  <img src="https://img.shields.io/badge/ARSENAL-53_ARMAS-161A20?style=for-the-badge&labelColor=0D0F12" alt="53 Armas"/>
  &nbsp;
  <img src="https://img.shields.io/badge/TESTS-105/105_PASS-161A20?style=for-the-badge&labelColor=0D0F12&logo=typescript&logoColor=34D399" alt="105/105 Tests"/>
  &nbsp;
  <img src="https://img.shields.io/badge/SEGURIDAD-CSP_+_HSTS_PRELOAD-161A20?style=for-the-badge&labelColor=0D0F12" alt="Seguridad Grade A+"/>
</p>

<p align="center">
  <strong>Juego web táctico de lucha y disparos 2D a 60 Hz inspirado en <em>Superfighters Deluxe</em>: 18 luchadores Rigby2D con malla deformable, torso y cabeza articulados en vivo + cinemática inversa 2-Bone IK para 53 armas, 8 arenas Pixel-Art HD, Campaña 1P/2P, Modo Horda y controles táctiles en móvil.</strong>
</p>

</div>

---

## 3 Protagonistas HD &amp; Estilos de Combate Exclusivos

<div align="center">
  <img src="docs/supern-3heroes-showcase.png" width="100%" alt="Los 3 protagonistas HD de SuperN: Ninja, Gymrat y Santaclo" />
</div>

<br/>

- **Articulación Viva de Cintura + Cuello (60 FPS):** las piernas corren, saltan o frenan de forma independiente mientras el **torso** rota desde la cintura (`-26°` a `+25°`) acompañando el apuntado 360°, el retroceso del disparo y el peso corporal de cada golpe, y la **cabeza** gira desde el cuello mirando directo por la mira.
- **Cinemática Inversa 2-Bone IK en vivo (`0 %` armas flotantes):** los hombros se recalculan con el torso y ambos brazos empuñan gatillo, guardamanos, tubo de bazuca o mango de maza/katana en las **53 armas** con salida de bala (`muzzle`) y puntero táctico sincronizados al píxel.
- **Movimiento y física unificada:** salto estilo superhéroe, rodada en 3 fases estabilizada al ras del suelo (sin traspasar plataformas) y caída plana con detalle pixel-art al morir.

---

## Roster de 15 Bots HD (5 Arquetipos Corporales · Rigby2D + IA Táctica)

<div align="center">
  <img src="docs/supern-15bots-roster.png" width="100%" alt="Los 15 bots canónicos HD de SuperN en 5 arquetipos corporales" />
</div>

<br/>

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>✦ Rigby2D v3 · Malla Deformable + Torso/Cabeza Articulados</strong><br/><br/>
      Los 15 bots están modelados en <strong>5 arquetipos corporales reales</strong> (<code>SLIM</code>, <code>MEDIUM</code>, <code>TALL</code>, <code>MUSCULAR</code> y <code>BRUTE</code>) con atlas <code>full</code>, <code>armless</code> y <code>legs</code> (<code>1480×1413</code> · 85 frames), retratos Arcade HD sincronizados, <strong>2-Bone IK en vivo</strong> y retroceso diferenciado por peso corporal (<code>Tank</code>, <code>Soldier</code> y <code>Sniper</code> mantienen mayor estabilidad al disparar).
    </td>
    <td width="50%" valign="top">
      <strong>⚡ Cerebro Táctico &amp; Maestría de Armas (60 Hz)</strong><br/><br/>
      · <strong>Maestría y 6 estilos CQC:</strong> cada bot prioriza sus armas firma y combate según su rol (<code>flank_assassin</code>, <code>kite_evade</code>, <code>counter_guard</code>, <code>berserk_frenzy</code>, <code>quickdraw_duelist</code>, <code>relentless_swarm</code>).<br/>
      · <strong>Conciencia de hazards y flanqueo:</strong> esquivan barriles dañados y prensas hidráulicas, disparan barriles junto al rival y evitan apilarse en Horda/2P.<br/>
      · <strong>Apuntado unificado y telegraphs:</strong> puntero táctico 360°, línea láser en <code>Sniper</code>/<code>Bazooka</code>/<code>Lazer</code> y aviso <code>!</code> en ataques pesados.
    </td>
  </tr>
</table>

---

## 8 Arenas Pixel-Art HD (Readability-First)

<div align="center">
  <img src="docs/supern-8arenas-strip.png" width="100%" alt="Las 8 arenas Pixel-Art HD de SuperN" />
</div>

<br/>

- **Contrato de 4 capas de contraste:** todos los fondos `.webp` (`960×540`, `13–46 KB` cada uno) están calibrados al `18%–21%` de luminancia y cacheados en offscreen (`bgCache`), mientras plataformas (`filo 2px`), personajes (`rim-light`) y proyectiles (`contorno seco 1px #09090b`) garantizan **100 % de legibilidad de disparos a 60 FPS** sin `shadowBlur` ni `ctx.filter`.
- **Peligros interactivos reales:** cajas destructibles con drops, barriles explosivos con daño radial, cintas transportadoras en *Fundición Roja* y prensas hidráulicas sincronizadas al tick.

---

## Modos de Juego &amp; Arsenal

| Modo / Sistema | Detalle implementado |
| :--- | :--- |
| **Campaña (7 Mundos · 1P y 2P Extremo)** | Escalera progresiva cubriendo los 15 arquetipos, 7 jefes únicos hasta el Titán Blindado (`Boss_Tank`), escalado cooperativo (`1.35×` / `1.55×` HP) y persistencia en `localStorage`. |
| **Modo Horda Cooperativo** | Oleadas infinitas con dificultad dinámica (`normal` → `hard` → `expert`), despliegue escalonado, flanqueo multi-bot y mejoras acumulables entre rondas. |
| **Batalla Rápida (1 vs Bot / 2P Local)** | Selección libre entre las 7 arenas + `RANDOM`, 3 protagonistas HD con estilos exclusivos y los 15 bots articulados. |
| **53 Armas &amp; Balística Realista** | 21 armas cuerpo a cuerpo, 25 armas de fuego y especiales (casquillos que rebotan, hitstop por calibre, retroceso de cámara y torso), 5 arrojadizas y 2 potenciadores. |
| **Móvil Horizontal (Twin-Thumb PSP)** | Controles táctiles personalizables (`MobileHudEditor`), stick de apuntado 360° con auto-fuego y reducción automática de partículas ambientales. |

---

## Stack Tecnológico

<div align="center">
  <img src="https://img.shields.io/badge/React_19-0D0F12?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript_5-0D0F12?style=for-the-badge&logo=typescript&logoColor=3178C6" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Vite_6-0D0F12?style=for-the-badge&logo=vite&logoColor=F59E0B" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Tailwind_CSS_4-0D0F12?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/HTML5_Canvas_60Hz-0D0F12?style=for-the-badge&logo=html5&logoColor=E34F26" alt="Canvas 60Hz" />
  <img src="https://img.shields.io/badge/Rigby2D_+_2--Bone_IK-0D0F12?style=for-the-badge&logo=python&logoColor=3776AB" alt="Rigby2D + 2-Bone IK" />
  <img src="https://img.shields.io/badge/Vercel-0D0F12?style=for-the-badge&logo=vercel&logoColor=FFFFFF" alt="Vercel" />
</div>

---

## Seguridad &amp; Calidad Verificada

- **Hardening en producción ([`vercel.json`](vercel.json)):** `Content-Security-Policy` estricto, `Strict-Transport-Security` (`preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `COOP/CORP` y `Permissions-Policy`.
- **Suite determinista (`105 / 105` tests PASS):** cobertura completa sobre las 53 armas, cinemática 2-Bone IK, aislamiento bidireccional `Rigby2D` (3 protagonistas vs 15 bots), balística Readability-First, los 8 mapas `.webp`, Campaña 1P/2P, Horda e IA táctica (`evaluateHazardThreat`, `findExplosiveBarrelOpportunity`, `computeSquadFlankBias`, `selectBestWorldWeaponForBot`).

```bash
npm install
npm run dev      # Desarrollo local en http://localhost:5173
npm test         # 105/105 tests deterministas (física, armas, mapas, Rigby2D e IA)
npm run build    # Verificación TypeScript + bundle de producción
```

<div align="center">
  <sub>Diseñado y desarrollado por <strong>Alexander López</strong> · Santo Domingo, República Dominicana · <a href="https://alexanderlopez.devs.surf">alexanderlopez.devs.surf</a></sub>
</div>
