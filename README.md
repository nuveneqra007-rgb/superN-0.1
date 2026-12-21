<div align="center">

<a href="https://supern.devs.surf/" target="_blank">
  <img src="docs/supern-tactical-hero-v2.png" width="100%" alt="SUPER N — Lucha y disparos 2D táctico a 60 Hz" />
</a>

<br/>

<p align="center">
  <a href="https://supern.devs.surf/" target="_blank">
    <img src="https://img.shields.io/badge/JUGAR_EN_VIVO-supern.devs.surf-F59E0B?style=for-the-badge&labelColor=0D0F12" alt="Jugar SuperN en vivo"/>
  </a>
  &nbsp;
  <img src="https://img.shields.io/badge/ARSENAL-53_ARMAS-161A20?style=for-the-badge&labelColor=0D0F12" alt="53 Armas"/>
  &nbsp;
  <img src="https://img.shields.io/badge/TESTS-100/100_PASS-161A20?style=for-the-badge&labelColor=0D0F12&logo=typescript&logoColor=34D399" alt="100/100 Tests"/>
  &nbsp;
  <img src="https://img.shields.io/badge/SEGURIDAD-CSP_+_HSTS_PRELOAD-161A20?style=for-the-badge&labelColor=0D0F12" alt="Seguridad Grade A+"/>
</p>

<p align="center">
  <strong>Juego web táctico de lucha y disparos 2D a 60 Hz inspirado en <em>Superfighters Deluxe</em>: 8 arenas Pixel-Art HD, 15 bots Rigby2D con IA táctica, 53 armas, Campaña 1P/2P, Modo Horda y controles táctiles en móvil.</strong>
</p>

</div>

---

## 8 Arenas Pixel-Art HD (Readability-First)

<div align="center">
  <img src="docs/supern-8arenas-strip.png" width="100%" alt="Las 8 arenas Pixel-Art HD de SuperN" />
</div>

<br/>

- **Contrato de 4 capas de contraste:** todos los fondos `.webp` (`960×540`, `13–46 KB` cada uno) están calibrados al `18%–21%` de luminancia y cacheados en offscreen (`bgCache`), mientras plataformas (`filo 2px`), personajes (`rim-light`) y proyectiles (`contorno seco 1px #09090b`) garantizan **100% de legibilidad de disparos a 60 FPS** sin `shadowBlur` ni `ctx.filter`.
- **Peligros interactivos reales:** cajas destructibles con drops, barriles explosivos con daño radial, cintas transportadoras en *Fundición Roja* y prensas hidráulicas sincronizadas al tick.

---

## Roster de 15 Bots HD (Rigby2D + IA Táctica)

<div align="center">
  <img src="docs/supern-15bots-roster.png" width="100%" alt="Los 15 bots canónicos HD de SuperN" />
</div>

<br/>

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>✦ Rigby2D HD v2 (85 frames · 12 animaciones)</strong><br/><br/>
      Cada uno de los 15 bots usa un atlas propio <code>1480×1413</code> con 4× mayor densidad pixel-art, retratos HUD sincronizados 1:1, <em>rim-light</em> direccional y <code>weapon_socket</code> exacto para las <strong>53 armas</strong> sin alterar a los 3 protagonistas (<code>Ninja</code>, <code>Gymrat</code> y <code>Santaclo</code>).
    </td>
    <td width="50%" valign="top">
      <strong>⚡ Cerebro Táctico &amp; Telegrafiado (60 Hz)</strong><br/><br/>
      · <strong>Conciencia de hazards:</strong> esquivan barriles dañados y prensas hidráulicas; los tiradores tácticos disparan a barriles junto al rival.<br/>
      · <strong>Flanqueo en escuadrón:</strong> sesgo anti-apilamiento en Horda y Campaña 2P.<br/>
      · <strong>Telegraphs claros:</strong> línea láser roja en <code>Sniper</code>/<code>Bazooka</code>/<code>Lazer</code> y aviso táctico <code>!</code> antes de ataques pesados o granadas.
    </td>
  </tr>
</table>

---

## Modos de Juego &amp; Arsenal

| Modo / Sistema | Detalle implementado |
| :--- | :--- |
| **Campaña (7 Mundos · 1P y 2P Extremo)** | Escalera progresiva cubriendo los 15 arquetipos, 7 jefes únicos hasta el Titán Blindado (`Boss_Tank`), escalado cooperativo (`1.35×` / `1.55×` HP) y persistencia en `localStorage`. |
| **Modo Horda Cooperativo** | Oleadas infinitas con dificultad dinámica (`normal` → `hard` → `expert`), despliegue escalonado, flanqueo multi-bot y mejoras acumulables entre rondas. |
| **Batalla Rápida (1 vs Bot / 2P Local)** | Selección libre entre las 7 arenas + `RANDOM`, 3 protagonistas por capas y los 15 bots HD. |
| **53 Armas &amp; Balística Realista** | 21 armas cuerpo a cuerpo, 25 armas de fuego y especiales (con casquillos que rebotan, hitstop por calibre y retroceso de cámara), 5 arrojadizas y 2 potenciadores. |
| **Móvil Horizontal (Twin-Thumb PSP)** | Controles táctiles personalizables (`MobileHudEditor`), stick de apuntado 360° con auto-fuego y reducción automática de partículas ambientales. |

---

## Stack Tecnológico

<div align="center">
  <img src="https://img.shields.io/badge/React_19-0D0F12?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript_5-0D0F12?style=for-the-badge&logo=typescript&logoColor=3178C6" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Vite_6-0D0F12?style=for-the-badge&logo=vite&logoColor=F59E0B" alt="Vite 6" />
  <img src="https://img.shields.io/badge/Tailwind_CSS_4-0D0F12?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/HTML5_Canvas_60Hz-0D0F12?style=for-the-badge&logo=html5&logoColor=E34F26" alt="Canvas 60Hz" />
  <img src="https://img.shields.io/badge/Three.js-0D0F12?style=for-the-badge&logo=threedotjs&logoColor=E5E7EB" alt="Three.js" />
  <img src="https://img.shields.io/badge/Python_Rigby2D-0D0F12?style=for-the-badge&logo=python&logoColor=3776AB" alt="Python Rigby2D" />
  <img src="https://img.shields.io/badge/Vercel-0D0F12?style=for-the-badge&logo=vercel&logoColor=FFFFFF" alt="Vercel" />
</div>

---

## Seguridad &amp; Calidad Verificada

- **Hardening en producción ([`vercel.json`](vercel.json)):** `Content-Security-Policy` estricto, `Strict-Transport-Security` (`preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `COOP/CORP` y `Permissions-Policy`.
- **Suite determinista (`100 / 100` tests PASS):** cobertura completa sobre las 53 armas, cinemática 2-bone IK, aislamiento `Rigby2D`, balística Readability-First, los 8 mapas `.webp`, Campaña 1P/2P, Horda y la nueva IA táctica (`evaluateHazardThreat`, `findExplosiveBarrelOpportunity`, `computeSquadFlankBias`).

```bash
npm install
npm run dev      # Desarrollo local en http://localhost:5173
npm test         # 100/100 tests deterministas (física, armas, mapas, Rigby2D e IA)
npm run build    # Verificación TypeScript + bundle de producción
```

<div align="center">
  <sub>Diseñado y desarrollado por <strong>Alexander López</strong> · Santo Domingo, República Dominicana · <a href="https://alexanderlopez.devs.surf">alexanderlopez.devs.surf</a></sub>
</div>
