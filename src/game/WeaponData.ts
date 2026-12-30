// =============================================================
// WeaponData.ts — Definición declarativa del Arsenal Completo
// Ground Truth: Weapons.as (AS3 original Superfighters & BotExtended)
// =============================================================

import { GameConstants } from './GameConstants';

export enum WeaponType {
  // Melee
  Fists = 'Fists',
  Knife = 'Knife',
  Machete = 'Machete',
  Axe = 'Axe',
  Sword = 'Sword',
  Katana = 'Katana',
  Bat = 'Bat',
  Baton = 'Baton',
  ShockBaton = 'ShockBaton',
  LeadPipe = 'LeadPipe',
  Pipe = 'Pipe',
  Chainsaw = 'Chainsaw',
  Hammer = 'Hammer',
  Chair = 'Chair',
  Bottle = 'Bottle',
  Chain = 'Chain',
  Whip = 'Whip',
  CueStick = 'CueStick',
  Teapot = 'Teapot',
  Pillow = 'Pillow',
  Flagpole = 'Flagpole',

  // Firearms
  Pistol = 'Pistol',
  Pistol45 = 'Pistol45',
  SilencedPistol = 'SilencedPistol',
  Magnum = 'Magnum',
  Revolver = 'Revolver',
  MachinePistol = 'MachinePistol',
  Uzi = 'Uzi',
  SilencedUzi = 'SilencedUzi',
  TommyGun = 'TommyGun',
  SMG = 'SMG',
  MP50 = 'MP50',
  Rifle = 'Rifle',
  Assault = 'Assault',
  Carbine = 'Carbine',
  M60 = 'M60',
  Shotgun = 'Shotgun',
  SawedOff = 'SawedOff',
  DarkShotgun = 'DarkShotgun',
  Sniper = 'Sniper',
  Bazooka = 'Bazooka',
  GLauncher = 'GLauncher',
  Flamethrower = 'Flamethrower',
  FlareGun = 'FlareGun',
  Lazer = 'Lazer',
  Bow = 'Bow',

  // Throwables & Deployables
  Grenade = 'Grenade',
  Molotov = 'Molotov',
  C4 = 'C4',
  Mine = 'Mine',
  Baseball = 'Baseball',

  // Powerups / Stimulants
  StrengthBoost = 'StrengthBoost',
  SloMo10 = 'SloMo10',
}

export type WeaponCategory = 'Melee' | 'Firearm' | 'Throwable' | 'Powerup';

export interface WeaponData {
  type: WeaponType;
  name: string;
  category: WeaponCategory;
  damage: number;
  magSize: number; // -1 = infinito (melee/powerup)
  cooldownTicks: number;
  projectileSpeed: number;
  accuracyDeg: number;
  pelletCount?: number;
  explosionRadius?: number;
  hasLaserSight?: boolean;
  onFireDuration?: number;
  color: string;
  iconUrl?: string;
  description: string;
  tacticalTip: string;
  features: string[];
  range: 'Cuerpo a cuerpo' | 'Corto' | 'Medio' | 'Largo' | 'Extremo';
  soundType?: 'punch' | 'pistol' | 'rifle' | 'shotgun' | 'magnum' | 'sniper' | 'explosion';
  windupFrames?: number;
  activeFrames?: number;
  recoveryFrames?: number;
  bleedDamagePerSec?: number;
  bleedDurationTicks?: number;
  burnDamagePerSec?: number;
  burnDurationTicks?: number;
  stunTicks?: number;
  paralysisTicks?: number;
  durabilityHits?: number;
  armorPierceRatio?: number;
  pierceCount?: number;
  lifestealRatio?: number;
  knockbackImpulseX?: number;
  recoilVerticalRad?: number;
  overheatTicks?: number;
  bowMinDamage?: number;
  bowMaxDamage?: number;
  isStealth?: boolean;
  guardBreak?: boolean;
  disarmOnHit?: boolean;
  aoeRadius?: number;
}

export const WeaponDatabase: Record<WeaponType, WeaponData> = {
  // ────────────────── ARMAS BLANCAS & MELEE ──────────────────
  [WeaponType.Fists]: {
    type: WeaponType.Fists,
    name: 'Puños Desnudos',
    category: 'Melee',
    damage: 6,
    magSize: -1,
    cooldownTicks: GameConstants.FistsCooldownTicks,
    projectileSpeed: 0,
    accuracyDeg: 0,
    color: '#e2e8f0',
    iconUrl: '/assets/weapons/Fist.png',
    description: 'Técnica de combate cuerpo a cuerpo callejera con cadena de 3 puñetazos.',
    tacticalTip: 'El tercer golpe consecutivo conecta con empuje demoledor que derriba al oponente.',
    features: ['Combo de 3 Golpes', 'Desarme Ocasional', 'Sin Desgaste'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Knife]: {
    type: WeaponType.Knife,
    name: 'Cuchillo de Combate',
    category: 'Melee',
    damage: 8,
    magSize: -1,
    cooldownTicks: 10,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 3,
    activeFrames: 2,
    recoveryFrames: 5,
    color: '#cbd5e1',
    iconUrl: '/assets/weapons/Knife.png',
    description: 'Arma blanca militar de hoja rápida para estocadas continuas y crítico ×2 por la espalda.',
    tacticalTip: 'Ataca por la espalda del enemigo para duplicar el daño con un golpe sigiloso.',
    features: ['Crítico ×2 por la Espalda', 'Ataque Ultrarrápido', 'Filo Quirúrgico'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Machete]: {
    type: WeaponType.Machete,
    name: 'Machete de Selva',
    category: 'Melee',
    damage: 18,
    magSize: -1,
    cooldownTicks: 14,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 6,
    activeFrames: 3,
    recoveryFrames: 8,
    color: '#94a3b8',
    iconUrl: '/assets/weapons/Machete.png',
    description: 'Hoja ancha y pesada que inflige tajos contundentes de alto impacto.',
    tacticalTip: 'Arma favorita de los Punks y Matones para controlar el espacio cuerpo a cuerpo.',
    features: ['Buen Rango Melee', 'Daño Medio-Alto', 'Tajo Horizontal'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Axe]: {
    type: WeaponType.Axe,
    name: 'Hacha de Bombero',
    category: 'Melee',
    damage: 35,
    magSize: -1,
    cooldownTicks: 24,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 15,
    activeFrames: 6,
    recoveryFrames: 20,
    guardBreak: true,
    color: '#b45309',
    iconUrl: '/assets/weapons/Axe.png',
    description: 'Hacha de acero templado capaz de quebrar guardias e infligir 35 de daño.',
    tacticalTip: 'Úsala para romper defensas y rematar enemigos acorralados.',
    features: ['Rompe Guardia', 'Gran Knockback', '35 DMG Pesado'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Sword]: {
    type: WeaponType.Sword,
    name: 'Espada de Acero',
    category: 'Melee',
    damage: 16,
    magSize: -1,
    cooldownTicks: 13,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 5,
    activeFrames: 3,
    recoveryFrames: 7,
    color: '#38bdf8',
    iconUrl: '/assets/weapons/Katana.png',
    description: 'Hoja larga forjada tradicionalmente para tajos equilibrados y limpios.',
    tacticalTip: 'Su amplio arco frontal permite golpear incluso si el oponente salta.',
    features: ['Arco de Ataque Amplio', 'Corte Preciso', 'Recuperación Rápida'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Katana]: {
    type: WeaponType.Katana,
    name: 'Katana Tradicional',
    category: 'Melee',
    damage: 15,
    magSize: -1,
    cooldownTicks: 12,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 5,
    activeFrames: 3,
    recoveryFrames: 7,
    bleedDamagePerSec: 2,
    bleedDurationTicks: 180,
    color: '#06b6d4',
    iconUrl: '/assets/weapons/Katana.png',
    description: 'Espada samurái legendaria. Inflige 15 DMG y sangrado continuo durante 3 segundos.',
    tacticalTip: 'El arma predilecta del Ninja para aplicar sangrado constante en duelos rápidos.',
    features: ['Sangrado 2/s × 3s', 'Corte Crítico', 'Gran Velocidad'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Bat]: {
    type: WeaponType.Bat,
    name: 'Bate de Béisbol',
    category: 'Melee',
    damage: 25,
    magSize: -1,
    cooldownTicks: 22,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 12,
    activeFrames: 5,
    recoveryFrames: 18,
    knockbackImpulseX: 280,
    color: '#d97706',
    iconUrl: '/assets/weapons/Bat.png',
    description: 'Bate de madera dura a dos manos con fuerte knockback de 20px+.',
    tacticalTip: 'Empuja a los enemigos fuera de las plataformas hacia caídas o trampas.',
    features: ['Home Run Knockback', '25 DMG a Dos Manos', 'Fácil Manejo'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Baton]: {
    type: WeaponType.Baton,
    name: 'Porra Policial Antidisturbios',
    category: 'Melee',
    damage: 12,
    magSize: -1,
    cooldownTicks: 15,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 7,
    activeFrames: 4,
    recoveryFrames: 9,
    stunTicks: 15,
    color: '#475569',
    iconUrl: '/assets/weapons/Baton.png',
    description: 'Bastón táctico antidisturbios que aturde al rival durante 15 frames.',
    tacticalTip: 'Ideal para desorientar opositores y preparar un disparo a quemarropa.',
    features: ['Aturdimiento 15f', 'Golpe Rápido', 'Control Policial'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.ShockBaton]: {
    type: WeaponType.ShockBaton,
    name: 'Porra Eléctrica Taser',
    category: 'Melee',
    damage: 10,
    magSize: -1,
    cooldownTicks: 17,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 8,
    activeFrames: 3,
    recoveryFrames: 10,
    paralysisTicks: 60,
    color: '#06b6d4',
    iconUrl: '/assets/weapons/ShockBaton.png',
    description: 'Bastón de choque de alto voltaje que paraliza completamente durante 1 segundo.',
    tacticalTip: 'Interrumpe e inmoviliza al contrincante 60 frames con descarga eléctrica.',
    features: ['Parálisis Eléctrica 60f', 'Interrupción Instantánea', 'Chispas de Alto Voltaje'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.LeadPipe]: {
    type: WeaponType.LeadPipe,
    name: 'Tubo de Plomo Pesado',
    category: 'Melee',
    damage: 28,
    magSize: -1,
    cooldownTicks: 22,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 14,
    activeFrames: 5,
    recoveryFrames: 16,
    armorPierceRatio: 0.2,
    color: '#64748b',
    iconUrl: '/assets/weapons/LeadPipe.png',
    description: 'Tubería maciza a dos manos que ignora 20% de resistencia/armadura.',
    tacticalTip: 'Muy eficaz contra jefes y bots con alta reducción de daño.',
    features: ['Ignora 20% Armadura', '28 DMG Pesado', 'Impacto Macizo'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Pipe]: {
    type: WeaponType.Pipe,
    name: 'Tubería Metálica',
    category: 'Melee',
    damage: 22,
    magSize: -1,
    cooldownTicks: 19,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 12,
    activeFrames: 4,
    recoveryFrames: 15,
    durabilityHits: 10,
    color: '#71717a',
    iconUrl: '/assets/weapons/Pipe.png',
    description: 'Conducto metálico a dos manos con durabilidad para 10 golpes contundentes.',
    tacticalTip: 'Excelente alcance y balance para mantener a raya al contrincante.',
    features: ['Durabilidad 10 Golpes', '22 DMG Balanceado', 'Golpe Metálico'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Chainsaw]: {
    type: WeaponType.Chainsaw,
    name: 'Motosierra a Gasolina',
    category: 'Melee',
    damage: 18,
    magSize: -1,
    cooldownTicks: 6,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 6,
    activeFrames: 4,
    recoveryFrames: 8,
    color: '#ef4444',
    iconUrl: '/assets/weapons/Chainsaw.png',
    description: 'Sierra motorizada a dos manos que inflige cortes continuos al sostener ataque.',
    tacticalTip: 'Pega al rival contra la pared y tritura su barra de salud en segundos.',
    features: ['Corte Continuo', 'Vibración Activa', '18 DMG por Ciclo'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Hammer]: {
    type: WeaponType.Hammer,
    name: 'Martillo de Construcción',
    category: 'Melee',
    damage: 40,
    magSize: -1,
    cooldownTicks: 30,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 20,
    activeFrames: 8,
    recoveryFrames: 25,
    aoeRadius: 30,
    stunTicks: 45,
    color: '#f59e0b',
    iconUrl: '/assets/weapons/Hammer.png',
    description: 'Herramienta demoledora de 40 DMG con onda sísmica (30px AOE) y aturdimiento de 45f.',
    tacticalTip: 'Su golpe aplastante afecta a todos los enemigos cercanos y los deja aturdidos.',
    features: ['40 DMG + AOE 30px', 'Stun 45f', 'Impacto Sísmico'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Chair]: {
    type: WeaponType.Chair,
    name: 'Silla Plegable de Acero',
    category: 'Melee',
    damage: 20,
    magSize: -1,
    cooldownTicks: 18,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 10,
    activeFrames: 4,
    recoveryFrames: 15,
    durabilityHits: 3,
    color: '#94a3b8',
    iconUrl: '/assets/weapons/Chair.png',
    description: 'Clásica silla de acero a dos manos con gran área de choque y durabilidad de 3 golpes.',
    tacticalTip: 'Produce un impacto ensordecedor que derriba al enemigo hasta quebrarse.',
    features: ['Durabilidad 3 Golpes', '20 DMG Sillazo', 'Gran Área de Choque'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Bottle]: {
    type: WeaponType.Bottle,
    name: 'Botella Rota de Vidrio',
    category: 'Melee',
    damage: 18,
    magSize: -1,
    cooldownTicks: 14,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 8,
    activeFrames: 3,
    recoveryFrames: 10,
    bleedDamagePerSec: 5,
    bleedDurationTicks: 60,
    durabilityHits: 1,
    color: '#10b981',
    iconUrl: '/assets/weapons/Bottle.png',
    description: 'Botella quebrada de 1 solo golpe mortal: 18 DMG + sangrado intenso de 5 DMG durante 1s.',
    tacticalTip: 'Se rompe al impactar dejando al enemigo sangrando.',
    features: ['1 Golpe (Se Rompe)', 'Sangrado 5/s × 1s', 'Filo de Cristal'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Chain]: {
    type: WeaponType.Chain,
    name: 'Cadena de Acero Gruesa',
    category: 'Melee',
    damage: 16,
    magSize: -1,
    cooldownTicks: 16,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 10,
    activeFrames: 4,
    recoveryFrames: 14,
    color: '#64748b',
    iconUrl: '/assets/weapons/Chain.png',
    description: 'Cadena eslabonada metálica a dos manos que azota con amplio alcance.',
    tacticalTip: 'Permite azotar al oponente fuera del alcance de sus puños o cuchillos.',
    features: ['Alcance Extendido', '16 DMG Medio', 'Azote Eslabonado'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Whip]: {
    type: WeaponType.Whip,
    name: 'Látigo de Cuero Trenzado',
    category: 'Melee',
    damage: 10,
    magSize: -1,
    cooldownTicks: 18,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 9,
    activeFrames: 5,
    recoveryFrames: 12,
    disarmOnHit: true,
    color: '#78350f',
    iconUrl: '/assets/weapons/Whip.png',
    description: 'Látigo de combate con alcance doble (×2) y desarme al impacto.',
    tacticalTip: 'Desarma el arma activa del contrincante desde media distancia.',
    features: ['Alcance ×2', 'Desarme al Impacto', 'Chasquido Sónico'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.CueStick]: {
    type: WeaponType.CueStick,
    name: 'Taco de Billar',
    category: 'Melee',
    damage: 14,
    magSize: -1,
    cooldownTicks: 15,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 6,
    activeFrames: 4,
    recoveryFrames: 10,
    durabilityHits: 5,
    color: '#d97706',
    iconUrl: '/assets/weapons/CueStick.png',
    description: 'Taco de madera pulida para estocadas lineales (durabilidad de 5 golpes).',
    tacticalTip: 'Mantén la distancia y golpea antes de que el enemigo entre a puños.',
    features: ['Durabilidad 5 Golpes', 'Estocada Lineal', '14 DMG Ágil'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Teapot]: {
    type: WeaponType.Teapot,
    name: 'Tetera de Hierro Fundido',
    category: 'Melee',
    damage: 15,
    magSize: -1,
    cooldownTicks: 18,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 12,
    activeFrames: 5,
    recoveryFrames: 14,
    burnDamagePerSec: 2,
    burnDurationTicks: 120,
    color: '#475569',
    iconUrl: '/assets/weapons/Teapot.png',
    description: 'Tetera hirviendo a dos manos: 15 DMG más quemadura de 2 DMG/s durante 2 segundos.',
    tacticalTip: 'Combina golpe pesado con daño térmico residual.',
    features: ['Quemadura 2/s × 2s', '15 DMG Contundente', 'Vapor Hirviente'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Pillow]: {
    type: WeaponType.Pillow,
    name: 'Almohada Cósmica',
    category: 'Melee',
    damage: 0,
    magSize: -1,
    cooldownTicks: 12,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 8,
    activeFrames: 4,
    recoveryFrames: 10,
    knockbackImpulseX: 520,
    color: '#ec4899',
    iconUrl: '/assets/weapons/Pillow.png',
    description: 'Almohada inofensiva (0 DMG) con knockback extremo de 40px y explosión de plumas.',
    tacticalTip: 'Úsala para lanzar rivales directamente hacia precipicios o trampas.',
    features: ['0 DMG · Knockback 40px', 'Ráfaga de Plumas', 'Empuje Extremo'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.Flagpole]: {
    type: WeaponType.Flagpole,
    name: 'Asta de Bandera',
    category: 'Melee',
    damage: 18,
    magSize: -1,
    cooldownTicks: 18,
    projectileSpeed: 0,
    accuracyDeg: 0,
    windupFrames: 12,
    activeFrames: 4,
    recoveryFrames: 16,
    color: '#3b82f6',
    iconUrl: '/assets/weapons/Flagpole.png',
    description: 'Poste metálico largo a dos manos para barrer la plataforma.',
    tacticalTip: 'Cubre grandes distancias y derriba a oponentes desde lejos.',
    features: ['Gran Envergadura', '18 DMG Barrido', 'Estandarte de Batalla'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },

  // ────────────────── ARMAS DE FUEGO ──────────────────
  [WeaponType.Pistol]: {
    type: WeaponType.Pistol,
    name: 'Pistola Semiautomática 9mm',
    category: 'Firearm',
    damage: 10,
    magSize: GameConstants.PistolMag,
    cooldownTicks: 11,
    projectileSpeed: 640,
    accuracyDeg: 1.5,
    windupFrames: 4,
    activeFrames: 1,
    recoveryFrames: 6,
    color: '#cbd5e1',
    iconUrl: '/assets/weapons/Pistol.png',
    description: 'Pistola estándar de servicio policial y civil con 12 cartuchos de 9mm.',
    tacticalTip: 'Dispara con ritmo constante; apunta con precisión en cualquier ángulo.',
    features: ['Equilibrada', '10 DMG', 'Proyectil Rápido'],
    range: 'Medio',
    soundType: 'pistol',
  },
  [WeaponType.Pistol45]: {
    type: WeaponType.Pistol45,
    name: 'Pistola Calibre .45',
    category: 'Firearm',
    damage: 15,
    magSize: 8,
    cooldownTicks: 14,
    projectileSpeed: 760,
    accuracyDeg: 1.8,
    windupFrames: 5,
    activeFrames: 1,
    recoveryFrames: 8,
    color: '#94a3b8',
    iconUrl: '/assets/weapons/Pistol45.png',
    description: 'Arma de gran calibre con 15 DMG y fuerte poder de parada.',
    tacticalTip: 'Pocos disparos pero con alto impacto capaz de desestabilizar al enemigo.',
    features: ['Gran Calibre .45', '15 DMG', 'Poder de Parada'],
    range: 'Medio',
    soundType: 'pistol',
  },
  [WeaponType.SilencedPistol]: {
    type: WeaponType.SilencedPistol,
    name: 'Pistola 9mm con Silenciador',
    category: 'Firearm',
    damage: 8,
    magSize: 12,
    cooldownTicks: 11,
    projectileSpeed: 840,
    accuracyDeg: 1.0,
    windupFrames: 4,
    activeFrames: 1,
    recoveryFrames: 6,
    isStealth: true,
    color: '#64748b',
    iconUrl: '/assets/weapons/SilencedPistol.png',
    description: 'Pistola táctica silenciosa que no alerta a otros bots al disparar.',
    tacticalTip: 'Ideal para emboscar sin alertar la IA rival.',
    features: ['Sigilo (No Alerta)', '8 DMG Precisa', 'Retroceso Nulo'],
    range: 'Medio',
    soundType: 'pistol',
  },
  [WeaponType.Magnum]: {
    type: WeaponType.Magnum,
    name: 'Revólver Magnum .44',
    category: 'Firearm',
    damage: 40,
    magSize: GameConstants.MagnumMag,
    cooldownTicks: 31,
    projectileSpeed: 980,
    accuracyDeg: 0.6,
    windupFrames: 10,
    activeFrames: 1,
    recoveryFrames: 20,
    pierceCount: 2,
    color: '#f59e0b',
    iconUrl: '/assets/weapons/Magnum.png',
    description: 'Cañón de mano .44 de 40 DMG con munición capaz de perforar hasta 2 enemigos.',
    tacticalTip: 'Alinea a dos enemigos para atravesar ambos de un disparo.',
    features: ['40 DMG Devastador', 'Perfora 2 Enemigos', 'Golpe Sónico'],
    range: 'Largo',
    soundType: 'magnum',
  },
  [WeaponType.Revolver]: {
    type: WeaponType.Revolver,
    name: 'Revólver del Viejo Oeste',
    category: 'Firearm',
    damage: 25,
    magSize: 6,
    cooldownTicks: 24,
    projectileSpeed: 920,
    accuracyDeg: 1.2,
    windupFrames: 8,
    activeFrames: 1,
    recoveryFrames: 15,
    knockbackImpulseX: 5,
    color: '#d97706',
    iconUrl: '/assets/weapons/Revolver.png',
    description: 'Seis tiros de tambor giratorio con 25 DMG y fuerte retroceso de 5px.',
    tacticalTip: 'Gran potencia en mano única con patada clásica del oeste.',
    features: ['25 DMG Letal', 'Retroceso 5px', '6 Tiros'],
    range: 'Medio',
    soundType: 'magnum',
  },
  [WeaponType.MachinePistol]: {
    type: WeaponType.MachinePistol,
    name: 'Pistola Automática Micro',
    category: 'Firearm',
    damage: 6,
    magSize: 20,
    cooldownTicks: 7,
    projectileSpeed: 880,
    accuracyDeg: 15,
    windupFrames: 3,
    activeFrames: 1,
    recoveryFrames: 3,
    color: '#10b981',
    iconUrl: '/assets/weapons/MachinePistol.png',
    description: 'Pistola ametralladora compacta automática con dispersión de 15°.',
    tacticalTip: 'Úsala a corta distancia para bañar de balas al oponente.',
    features: ['Automática 6 DMG', 'Dispersión 15°', 'Cadencia Alta'],
    range: 'Corto',
    soundType: 'pistol',
  },
  [WeaponType.Uzi]: {
    type: WeaponType.Uzi,
    name: 'Subfusil Micro Uzi',
    category: 'Firearm',
    damage: 5,
    magSize: 30,
    cooldownTicks: 5,
    projectileSpeed: 860,
    accuracyDeg: 7.5,
    windupFrames: 2,
    activeFrames: 1,
    recoveryFrames: 2,
    color: '#10b981',
    iconUrl: '/assets/weapons/Uzi.png',
    description: 'Subfusil automático de altísima cadencia de fuego (30 proyectiles de 5 DMG).',
    tacticalTip: 'Excelente arma de rociado para mantener al rival en hitstun continuo.',
    features: ['Automática 5 DMG', '30 Balas', 'Rociado Continuo'],
    range: 'Corto',
    soundType: 'pistol',
  },
  [WeaponType.SilencedUzi]: {
    type: WeaponType.SilencedUzi,
    name: 'Uzi con Supresor Táctico',
    category: 'Firearm',
    damage: 5,
    magSize: 30,
    cooldownTicks: 5,
    projectileSpeed: 900,
    accuracyDeg: 3.5,
    windupFrames: 2,
    activeFrames: 1,
    recoveryFrames: 2,
    isStealth: true,
    color: '#059669',
    iconUrl: '/assets/weapons/SilencedUzi.png',
    description: 'Variante sigilosa del subfusil Uzi que no alerta a los bots cercanos.',
    tacticalTip: 'Ráfaga rápida y silenciosa con menor dispersión.',
    features: ['Sigilo + Automática', '5 DMG Rápida', 'Baja Dispersión'],
    range: 'Corto',
    soundType: 'pistol',
  },
  [WeaponType.TommyGun]: {
    type: WeaponType.TommyGun,
    name: 'Subfusil Thompson "Tommy Gun"',
    category: 'Firearm',
    damage: 9,
    magSize: 30,
    cooldownTicks: 9,
    projectileSpeed: 920,
    accuracyDeg: 3.5,
    windupFrames: 4,
    activeFrames: 2,
    recoveryFrames: 5,
    recoilVerticalRad: -0.045,
    color: '#84cc16',
    iconUrl: '/assets/weapons/TommyGun.png',
    description: 'Subfusil clásico de tambor (9 DMG) con retroceso vertical progresivo en la mira.',
    tacticalTip: 'Compensa ligeramente hacia abajo al mantener ráfagas largas.',
    features: ['9 DMG · 30 Tiros', 'Retroceso Vertical', 'Fuego de Supresión'],
    range: 'Medio',
    soundType: 'pistol',
  },
  [WeaponType.SMG]: {
    type: WeaponType.SMG,
    name: 'Subfusil SMG Táctico',
    category: 'Firearm',
    damage: 7,
    magSize: 25,
    cooldownTicks: 7,
    projectileSpeed: 950,
    accuracyDeg: 3.0,
    windupFrames: 3,
    activeFrames: 1,
    recoveryFrames: 3,
    color: '#14b8a6',
    iconUrl: '/assets/weapons/SMG.png',
    description: 'Subfusil militar ergonómico automático de 7 DMG con gran control angular.',
    tacticalTip: 'Dispara en ráfagas mientras apuntas arriba o abajo.',
    features: ['Automática 7 DMG', '25 Disparos', 'Manejo Táctico'],
    range: 'Medio',
    soundType: 'pistol',
  },
  [WeaponType.MP50]: {
    type: WeaponType.MP50,
    name: 'Subfusil Táctico MP50',
    category: 'Firearm',
    damage: 7,
    magSize: 30,
    cooldownTicks: 8,
    projectileSpeed: 960,
    accuracyDeg: 10,
    windupFrames: 3,
    activeFrames: 1,
    recoveryFrames: 4,
    color: '#0284c7',
    iconUrl: '/assets/weapons/MP50.png',
    description: 'Subfusil MP50 con dispersión de 10° y gran estabilidad al desplazarse.',
    tacticalTip: 'Puedes disparar mientras te mueves o saltas.',
    features: ['7 DMG · Dispersión 10°', 'Estabilidad en Movimiento', '30 Disparos'],
    range: 'Medio',
    soundType: 'pistol',
  },
  [WeaponType.Rifle]: {
    type: WeaponType.Rifle,
    name: 'Rifle Táctico DMR',
    category: 'Firearm',
    damage: 20,
    magSize: 12,
    cooldownTicks: 18,
    projectileSpeed: 1180,
    accuracyDeg: 1.0,
    windupFrames: 4,
    activeFrames: 1,
    recoveryFrames: 5,
    color: '#60a5fa',
    iconUrl: '/assets/weapons/Assault.png',
    description: 'Rifle semiautomático de tirador designado (20 DMG) de altísima precisión y velocidad.',
    tacticalTip: 'Dispara tiro a tiro desde media o larga distancia para castigar con precisión quirúrgica.',
    features: ['Semiautomático 20 DMG', 'Precisión 1.0° · 1180 px/s', '12 Tiros DMR'],
    range: 'Largo',
    soundType: 'rifle',
  },
  [WeaponType.Assault]: {
    type: WeaponType.Assault,
    name: 'Rifle de Asalto Militar',
    category: 'Firearm',
    damage: 12,
    magSize: GameConstants.RifleMag,
    cooldownTicks: 10,
    projectileSpeed: 980,
    accuracyDeg: 2.5,
    windupFrames: 5,
    activeFrames: 1,
    recoveryFrames: 4,
    color: '#3b82f6',
    iconUrl: '/assets/weapons/Assault.png',
    description: 'Fusil de asalto automático estándar de 12 DMG.',
    tacticalTip: 'Excelente alcance y cadencia constante en todo ángulo.',
    features: ['Automática 12 DMG', 'Daño Constante', '25 Tiros Fusil'],
    range: 'Largo',
    soundType: 'pistol',
  },
  [WeaponType.Carbine]: {
    type: WeaponType.Carbine,
    name: 'Carabina Táctica M4',
    category: 'Firearm',
    damage: 14,
    magSize: 24,
    cooldownTicks: 12,
    projectileSpeed: 1040,
    accuracyDeg: 1.5,
    windupFrames: 4,
    activeFrames: 2,
    recoveryFrames: 6,
    color: '#2563eb',
    iconUrl: '/assets/weapons/Carbine.png',
    description: 'Carabina táctica de 14 DMG con ráfaga automática de 3 balas por disparo.',
    tacticalTip: 'Cada pulsación libera una ráfaga precisa de 3 proyectiles.',
    features: ['Ráfaga de 3 Balas', '14 DMG por Impacto', 'Alta Precisión'],
    range: 'Largo',
    soundType: 'pistol',
  },
  [WeaponType.M60]: {
    type: WeaponType.M60,
    name: 'Ametralladora Pesada M60',
    category: 'Firearm',
    damage: 15,
    magSize: 50,
    cooldownTicks: 12,
    projectileSpeed: 980,
    accuracyDeg: 4.5,
    windupFrames: 8,
    activeFrames: 2,
    recoveryFrames: 10,
    color: '#e11d48',
    iconUrl: '/assets/weapons/M60.png',
    description: 'Ametralladora de cinta 7.62 (15 DMG, 50 balas) que reduce 50% la movilidad al portarla.',
    tacticalTip: 'Plántate en una plataforma y suprime todo el carril frontal.',
    features: ['50 Balas · 15 DMG', 'Movilidad -50%', 'Fuego de Supresión'],
    range: 'Largo',
    soundType: 'pistol',
  },
  [WeaponType.Shotgun]: {
    type: WeaponType.Shotgun,
    name: 'Escopeta Calibre 12',
    category: 'Firearm',
    damage: 10,
    magSize: GameConstants.ShotgunShotsInMag,
    cooldownTicks: 25,
    projectileSpeed: 680,
    accuracyDeg: GameConstants.ShotgunSpread,
    pelletCount: 6,
    windupFrames: 8,
    activeFrames: 2,
    recoveryFrames: 15,
    color: '#ef4444',
    iconUrl: '/assets/weapons/Shotgun.png',
    description: 'Dispara 6 perdigones simultáneos de 10 DMG cada uno a corto alcance.',
    tacticalTip: 'A quemarropa impactan los 6 perdigones causando hasta 60 DMG de un tiro.',
    features: ['10 DMG × 6 Perdigones', 'Corto Alcance', 'Retroceso Enérgico'],
    range: 'Corto',
    soundType: 'shotgun',
  },
  [WeaponType.SawedOff]: {
    type: WeaponType.SawedOff,
    name: 'Escopeta Recortada Doble Cañón',
    category: 'Firearm',
    damage: 15,
    magSize: 2,
    cooldownTicks: 27,
    projectileSpeed: 740,
    accuracyDeg: 9.0,
    pelletCount: 6,
    windupFrames: 7,
    activeFrames: 2,
    recoveryFrames: 18,
    knockbackImpulseX: 290,
    color: '#b91c1c',
    iconUrl: '/assets/weapons/SawedOff.png',
    description: 'Cañones aserrados: 6 perdigones de 15 DMG y gran knockback de 30px.',
    tacticalTip: 'Solo 2 disparos pero descarga hasta 90 DMG a bocajarro.',
    features: ['15 DMG × 6 Perdigones', 'Knockback 30px', '2 Cartuchos'],
    range: 'Corto',
    soundType: 'shotgun',
  },
  [WeaponType.DarkShotgun]: {
    type: WeaponType.DarkShotgun,
    name: 'Escopeta Oscura Policial',
    category: 'Firearm',
    damage: 10,
    magSize: 6,
    cooldownTicks: 25,
    projectileSpeed: 780,
    accuracyDeg: 7.0,
    pelletCount: 6,
    windupFrames: 8,
    activeFrames: 2,
    recoveryFrames: 15,
    lifestealRatio: 0.5,
    color: '#6366f1',
    iconUrl: '/assets/weapons/DarkShotgun.png',
    description: 'Escopeta oscura de 6 perdigones (10 DMG) que roba 50% del daño como salud.',
    tacticalTip: 'Recupera vida agresivamente en combates cercanos.',
    features: ['Robo de Vida 50%', '10 DMG × 6 Perdigones', 'Aura Oscura'],
    range: 'Corto',
    soundType: 'shotgun',
  },
  [WeaponType.Sniper]: {
    type: WeaponType.Sniper,
    name: 'Rifle Francotirador de Cerrojo',
    category: 'Firearm',
    damage: 80,
    magSize: GameConstants.SniperMag,
    cooldownTicks: 41,
    projectileSpeed: 2200,
    accuracyDeg: 0.0,
    hasLaserSight: true,
    pierceCount: 99,
    windupFrames: 15,
    activeFrames: 1,
    recoveryFrames: 25,
    color: '#a855f7',
    iconUrl: '/assets/weapons/Sniper.png',
    description: 'Rifle de precisión de 80 DMG con mira láser roja que perfora a todos los enemigos en línea.',
    tacticalTip: 'Un disparo atraviesa múltiples objetivos infligiendo 80 DMG.',
    features: ['80 DMG · Perfora a Todos', 'Mira Láser Roja', 'Bala Hipersónica'],
    range: 'Extremo',
    soundType: 'sniper',
  },
  [WeaponType.Bazooka]: {
    type: WeaponType.Bazooka,
    name: 'Bazuca / Lanzacohetes RPG',
    category: 'Firearm',
    damage: 65,
    magSize: GameConstants.BazookaMag,
    cooldownTicks: 37,
    projectileSpeed: 520,
    accuracyDeg: 2.0,
    explosionRadius: 65,
    windupFrames: 12,
    activeFrames: 1,
    recoveryFrames: 24,
    color: '#f97316',
    iconUrl: '/assets/weapons/Bazooka.png',
    description: 'Lanzacohetes de hombro con onda expansiva AOE de 65px.',
    tacticalTip: 'Dispara cerca de plataformas o pies del rival para aprovechar el radio explosivo.',
    features: ['Explosión AOE 65px', '65 DMG', 'Montaje sobre Hombro'],
    range: 'Largo',
    soundType: 'explosion',
  },
  [WeaponType.GLauncher]: {
    type: WeaponType.GLauncher,
    name: 'Lanzagranadas M79',
    category: 'Firearm',
    damage: 40,
    magSize: 4,
    cooldownTicks: 35,
    projectileSpeed: 540,
    accuracyDeg: 2.5,
    explosionRadius: 55,
    windupFrames: 10,
    activeFrames: 1,
    recoveryFrames: 24,
    color: '#f59e0b',
    iconUrl: '/assets/weapons/GLauncher.png',
    description: 'Dispara granadas parabólicas de 40mm con explosión de 55px.',
    tacticalTip: 'Aprovecha la retícula parabólica para atacar enemigos tras cobertura.',
    features: ['Parábola Real', 'Explosión AOE 55px', '40 DMG'],
    range: 'Medio',
    soundType: 'explosion',
  },
  [WeaponType.Flamethrower]: {
    type: WeaponType.Flamethrower,
    name: 'Lanzallamas Napalm',
    category: 'Firearm',
    damage: 3,
    magSize: GameConstants.FlameMag,
    cooldownTicks: 2,
    projectileSpeed: 215,
    accuracyDeg: 6.0,
    onFireDuration: 180,
    windupFrames: 6,
    activeFrames: 1,
    recoveryFrames: 15,
    color: '#f43f5e',
    iconUrl: '/assets/weapons/Flamethrower.png',
    description: 'Chorro continuo de fuego (3 DMG/frame) hasta 50px que incendia a los objetivos.',
    tacticalTip: 'Obliga al rival a rodar por el suelo para apagar el fuego.',
    features: ['3 DMG Continuo', 'Alcance 50px', 'Estado "En Llamas"'],
    range: 'Corto',
    soundType: 'pistol',
  },
  [WeaponType.FlareGun]: {
    type: WeaponType.FlareGun,
    name: 'Pistola de Bengalas Incendiaria',
    category: 'Firearm',
    damage: 5,
    magSize: 3,
    cooldownTicks: 19,
    projectileSpeed: 560,
    accuracyDeg: 2.0,
    onFireDuration: 300,
    burnDamagePerSec: 10,
    burnDurationTicks: 300,
    windupFrames: 6,
    activeFrames: 1,
    recoveryFrames: 12,
    color: '#fb923c',
    iconUrl: '/assets/weapons/FlareGun.png',
    description: 'Dispara bengalas parabólicas: 5 DMG directo + quemadura de 10 DMG/s durante 5s (300f).',
    tacticalTip: 'Incinera enemigos a distancia sin exponerte cuerpo a cuerpo.',
    features: ['Quemadura 10/s × 5s', 'Trayectoria Parabólica', 'Luz Brillante'],
    range: 'Medio',
    soundType: 'pistol',
  },
  [WeaponType.Lazer]: {
    type: WeaponType.Lazer,
    name: 'Rifle Láser Experimental',
    category: 'Firearm',
    damage: 2,
    magSize: 120,
    cooldownTicks: 2,
    projectileSpeed: 1650,
    accuracyDeg: 0.3,
    hasLaserSight: true,
    overheatTicks: 180,
    windupFrames: 10,
    activeFrames: 1,
    recoveryFrames: 30,
    color: '#38bdf8',
    iconUrl: '/assets/weapons/Lazer.png',
    description: 'Haz láser continuo de 2 DMG/frame con límite térmico de 180 frames.',
    tacticalTip: 'Controla las ráfagas antes de alcanzar los 180f para no sufrir bloqueo térmico.',
    features: ['Haz Continuo 2 DMG/f', 'Sobrecalienta a 180f', 'Mira Láser Cian'],
    range: 'Extremo',
    soundType: 'sniper',
  },
  [WeaponType.Bow]: {
    type: WeaponType.Bow,
    name: 'Arco Táctico y Flechas',
    category: 'Firearm',
    damage: 15,
    magSize: 15,
    cooldownTicks: 15,
    projectileSpeed: 760,
    accuracyDeg: 1.0,
    bowMinDamage: 15,
    bowMaxDamage: 50,
    isStealth: true,
    windupFrames: 10,
    activeFrames: 1,
    recoveryFrames: 10,
    color: '#15803d',
    iconUrl: '/assets/weapons/Bow.png',
    description: 'Arco silencioso con carga progresiva (10–40f) de 15 a 50 DMG según tensión.',
    tacticalTip: 'Mantén pulsado para tensar la cuerda hasta alcanzar 50 DMG sin alertar bots.',
    features: ['Carga 10–40f (15–50 DMG)', 'Sigilo Silencioso', 'Cuerda Dinámica'],
    range: 'Largo',
    soundType: 'pistol',
  },

  // ────────────────── ARROJADIZAS & EXPLOSIVOS ──────────────────
  [WeaponType.Grenade]: {
    type: WeaponType.Grenade,
    name: 'Granada de Fragmentación Mk2',
    category: 'Throwable',
    damage: 75,
    magSize: GameConstants.GrenadeMag,
    cooldownTicks: 20,
    projectileSpeed: 420,
    accuracyDeg: 0,
    explosionRadius: 90,
    color: '#84cc16',
    iconUrl: '/assets/weapons/Grenade.png',
    description: 'Granada de fragmentación militar con fusible de 85 frames (~1.4s), 75 DMG y AOE de 90px.',
    tacticalTip: 'Rebótala contra paredes y techos para que caiga justo sobre la posición enemiga.',
    features: ['Fusible 85f (~1.4s)', '75 DMG · AOE 90px', 'Rebote Físico'],
    range: 'Medio',
    soundType: 'explosion',
  },
  [WeaponType.Molotov]: {
    type: WeaponType.Molotov,
    name: 'Cóctel Molotov Incendiario',
    category: 'Throwable',
    damage: 40,
    magSize: GameConstants.MolotovMag,
    cooldownTicks: 20,
    projectileSpeed: 370,
    accuracyDeg: 0,
    explosionRadius: 80,
    onFireDuration: 240,
    burnDamagePerSec: 5,
    burnDurationTicks: 240,
    color: '#ea580c',
    iconUrl: '/assets/weapons/Molotov.png',
    description: 'Estalla al impacto directo: 40 DMG (AOE 80px) + fuego de 5 DMG/s durante 4 segundos (240f).',
    tacticalTip: 'Crea una zona de fuego persistente para bloquear plataformas.',
    features: ['40 DMG · AOE 80px', 'Fuego 5/s × 4s (240f)', 'Control de Área'],
    range: 'Medio',
    soundType: 'explosion',
  },
  [WeaponType.C4]: {
    type: WeaponType.C4,
    name: 'Explosivo Plástico C4',
    category: 'Throwable',
    damage: 80,
    magSize: 2,
    cooldownTicks: 25,
    projectileSpeed: 280,
    accuracyDeg: 0,
    explosionRadius: 50,
    color: '#ef4444',
    iconUrl: '/assets/weapons/C4.png',
    description: 'Explosivo adhesivo de 80 DMG y AOE 50px con detonación manual remota.',
    tacticalTip: 'Lánzalo, aléjate y vuelve a activar para detonar remotamente.',
    features: ['80 DMG · AOE 50px', 'Detonación Manual', 'Adhesivo'],
    range: 'Corto',
    soundType: 'explosion',
  },
  [WeaponType.Mine]: {
    type: WeaponType.Mine,
    name: 'Mina Terrestre de Proximidad',
    category: 'Throwable',
    damage: 60,
    magSize: 3,
    cooldownTicks: 25,
    projectileSpeed: 220,
    accuracyDeg: 0,
    explosionRadius: 30,
    color: '#f59e0b',
    iconUrl: '/assets/weapons/Mine.png',
    description: 'Mina terrestre con sensor de proximidad de 20px (60 DMG, AOE 30px).',
    tacticalTip: 'Colócala en zonas de paso para emboscar al rival.',
    features: ['Sensor Proximidad 20px', '60 DMG · AOE 30px', 'Trampa Oculta'],
    range: 'Corto',
    soundType: 'explosion',
  },
  [WeaponType.Baseball]: {
    type: WeaponType.Baseball,
    name: 'Pelota de Béisbol Profesional',
    category: 'Throwable',
    damage: 2,
    magSize: 3,
    cooldownTicks: 15,
    projectileSpeed: 640,
    accuracyDeg: 0,
    stunTicks: 30,
    windupFrames: 5,
    activeFrames: 1,
    recoveryFrames: 10,
    color: '#f8fafc',
    iconUrl: '/assets/weapons/Baseball.png',
    description: 'Pelota veloz de lanzamiento (2 DMG) que aturde 30 frames y rebota hasta 3 veces.',
    tacticalTip: 'Úsala para interrumpir ataques desde ángulos cerrados con sus 3 rebotes.',
    features: ['Aturdimiento 30f', '3 Rebotes', '2 DMG Interrupción'],
    range: 'Medio',
    soundType: 'punch',
  },

  // ────────────────── POTENCIADORES & ESPECIALES ──────────────────
  [WeaponType.StrengthBoost]: {
    type: WeaponType.StrengthBoost,
    name: 'Suero de Super Fuerza',
    category: 'Powerup',
    damage: 25,
    magSize: 1,
    cooldownTicks: 10,
    projectileSpeed: 0,
    accuracyDeg: 0,
    color: '#a855f7',
    iconUrl: '/assets/weapons/StrengthBoost.png',
    description: 'Inyección experimental de adrenalina que multiplica el daño melee por 2.5x.',
    tacticalTip: 'Permite derribar de un solo puñetazo cargado al oponente.',
    features: ['Buff de Daño Melee +150%', 'Efecto Visual Púrpura', 'Duración Temporal'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
  [WeaponType.SloMo10]: {
    type: WeaponType.SloMo10,
    name: 'Estimulante Neuro-Reflejos Slo-Mo',
    category: 'Powerup',
    damage: 0,
    magSize: 1,
    cooldownTicks: 10,
    projectileSpeed: 0,
    accuracyDeg: 0,
    color: '#06b6d4',
    iconUrl: '/assets/weapons/SloMo10.png',
    description: 'Acelerador neuronal que ralentiza la percepción temporal permitiendo esquivar balas.',
    tacticalTip: 'Actívalo ante lluvias de balas o ráfagas de escopeta para esquivarlas con rolls.',
    features: ['Percepción Temporal Aumentada', 'Reflejos Matriciales', 'Evasión Extrema'],
    range: 'Cuerpo a cuerpo',
    soundType: 'punch',
  },
};

export const SpawnableWeaponsList: WeaponType[] = [
  WeaponType.Knife,
  WeaponType.Machete,
  WeaponType.Axe,
  WeaponType.Sword,
  WeaponType.Katana,
  WeaponType.Bat,
  WeaponType.Baton,
  WeaponType.ShockBaton,
  WeaponType.LeadPipe,
  WeaponType.Pipe,
  WeaponType.Chainsaw,
  WeaponType.Hammer,
  WeaponType.Pistol,
  WeaponType.Pistol45,
  WeaponType.SilencedPistol,
  WeaponType.Magnum,
  WeaponType.Revolver,
  WeaponType.MachinePistol,
  WeaponType.Uzi,
  WeaponType.SilencedUzi,
  WeaponType.TommyGun,
  WeaponType.SMG,
  WeaponType.MP50,
  WeaponType.Rifle,
  WeaponType.Carbine,
  WeaponType.Shotgun,
  WeaponType.SawedOff,
  WeaponType.DarkShotgun,
  WeaponType.Sniper,
  WeaponType.Bazooka,
  WeaponType.GLauncher,
  WeaponType.Flamethrower,
  WeaponType.FlareGun,
  WeaponType.Grenade,
  WeaponType.Molotov,
];

export function getWeapon(type: WeaponType): WeaponData {
  return WeaponDatabase[type] || WeaponDatabase[WeaponType.Fists];
}

export function isBladeWeapon(type: WeaponType): boolean {
  return (
    type === WeaponType.Knife ||
    type === WeaponType.Machete ||
    type === WeaponType.Axe ||
    type === WeaponType.Sword ||
    type === WeaponType.Katana
  );
}

/**
 * Espadas exclusivas del Ninja (Katana, Espada, Machete).
 * Tienen máxima prioridad de combate, activando el estilo único y fluido
 * de combate con espada del Ninja (combo de 3 tajos mortales).
 */
export function isSwordWeapon(type: WeaponType): boolean {
  return (
    type === WeaponType.Katana ||
    type === WeaponType.Sword ||
    type === WeaponType.Machete
  );
}

/**
 * Armas de filo de una mano (Katana, Machete, Cuchillo, Espada):
 * Utilizan el set oficial de animación 'one_hand_attack' (5 frames de corte rápido).
 */
export const ONE_HAND_BLADE_WEAPONS: ReadonlySet<WeaponType> = new Set([
  WeaponType.Katana,
  WeaponType.Machete,
  WeaponType.Knife,
  WeaponType.Sword,
]);

export function isOneHandBladeWeapon(type: WeaponType): boolean {
  return ONE_HAND_BLADE_WEAPONS.has(type);
}

/**
 * Armas contundentes de una mano (Bastón/Baton, Porra eléctrica/ShockBaton, Látigo/Whip, Taco de billar/CueStick):
 * Utilizan el set oficial de animación 'one_hand_attack' (5 frames de impacto rápido) con estela de impacto seco/eléctrico.
 */
export const ONE_HAND_BLUNT_WEAPONS: ReadonlySet<WeaponType> = new Set([
  WeaponType.Baton,
  WeaponType.ShockBaton,
  WeaponType.Whip,
  WeaponType.CueStick,
]);

export function isOneHandBluntWeapon(type: WeaponType): boolean {
  return ONE_HAND_BLUNT_WEAPONS.has(type);
}

/**
 * Armas de la categoría "Agarre a una mano":
 * Katana, Machete, Cuchillo, Baton, ShockBaton, Whip, CueStick.
 */
export type WeaponGrip = 'oneHand' | 'twoHand';

/**
 * Tabla canónica de Agarre de Armas (Fase 4 GDD v2 / v3)
 * 1 Mano: Katana, Machete, Knife, Baton, ShockBaton, Whip, CueStick (+ Espada y Puños)
 * 2 Manos: Axe, Bat, LeadPipe, Hammer, Chair, Pipe, Bottle, Teapot, Pillow (+ Chainsaw, Flagpole)
 */
export const WeaponGripTable: Record<WeaponType, WeaponGrip> = {
  // ── 1 MANO (one_hand_attack / balanceo ágil) ──
  [WeaponType.Fists]: 'oneHand',
  [WeaponType.Knife]: 'oneHand',
  [WeaponType.Machete]: 'oneHand',
  [WeaponType.Sword]: 'oneHand',
  [WeaponType.Katana]: 'oneHand',
  [WeaponType.Baton]: 'oneHand',
  [WeaponType.ShockBaton]: 'oneHand',
  [WeaponType.Whip]: 'oneHand',
  [WeaponType.CueStick]: 'oneHand',

  // ── 2 MANOS (two_hand_attack / golpe pesado contundente) ──
  [WeaponType.Axe]: 'twoHand',
  [WeaponType.Bat]: 'twoHand',
  [WeaponType.LeadPipe]: 'twoHand',
  [WeaponType.Pipe]: 'twoHand',
  [WeaponType.Chainsaw]: 'twoHand',
  [WeaponType.Hammer]: 'twoHand',
  [WeaponType.Chair]: 'twoHand',
  [WeaponType.Bottle]: 'twoHand',
  [WeaponType.Chain]: 'twoHand',
  [WeaponType.Teapot]: 'twoHand',
  [WeaponType.Pillow]: 'twoHand',
  [WeaponType.Flagpole]: 'twoHand',

  // Armas de fuego / lanzables (agarre por defecto para melee fallback)
  [WeaponType.Pistol]: 'oneHand',
  [WeaponType.Pistol45]: 'oneHand',
  [WeaponType.SilencedPistol]: 'oneHand',
  [WeaponType.Magnum]: 'oneHand',
  [WeaponType.Revolver]: 'oneHand',
  [WeaponType.MachinePistol]: 'oneHand',
  [WeaponType.Uzi]: 'oneHand',
  [WeaponType.SilencedUzi]: 'oneHand',
  [WeaponType.TommyGun]: 'twoHand',
  [WeaponType.SMG]: 'twoHand',
  [WeaponType.MP50]: 'twoHand',
  [WeaponType.Rifle]: 'twoHand',
  [WeaponType.Assault]: 'twoHand',
  [WeaponType.Carbine]: 'twoHand',
  [WeaponType.M60]: 'twoHand',
  [WeaponType.Shotgun]: 'twoHand',
  [WeaponType.SawedOff]: 'twoHand',
  [WeaponType.DarkShotgun]: 'twoHand',
  [WeaponType.Sniper]: 'twoHand',
  [WeaponType.Bazooka]: 'twoHand',
  [WeaponType.GLauncher]: 'twoHand',
  [WeaponType.Flamethrower]: 'twoHand',
  [WeaponType.FlareGun]: 'oneHand',
  [WeaponType.Lazer]: 'twoHand',
  [WeaponType.Bow]: 'twoHand',
  [WeaponType.Grenade]: 'oneHand',
  [WeaponType.Molotov]: 'oneHand',
  [WeaponType.C4]: 'oneHand',
  [WeaponType.Mine]: 'oneHand',
  [WeaponType.Baseball]: 'oneHand',
  [WeaponType.StrengthBoost]: 'oneHand',
  [WeaponType.SloMo10]: 'oneHand',
};

export function getWeaponGrip(type: WeaponType | string): WeaponGrip {
  if (type in WeaponGripTable) {
    return WeaponGripTable[type as WeaponType];
  }
  if (TWO_HAND_WEAPONS.has(type as WeaponType)) return 'twoHand';
  return 'oneHand';
}

/**
 * Fotograma exacto de impacto (Hit Frame) calibrado por arma (Fase 3 Motor v2):
 * - Hacha (Axe) y Martillo (Hammer): golpe pesado en Frame 4
 * - Bate (Bat) y Tubo de Plomo (LeadPipe): golpe en Frame 3
 * - Katana, Espada, Machete, Bastón, Whip: corte rápido en Frame 2
 * - Cuchillo y Almohada: impacto relámpago en Frame 1
 */
export const WEAPON_HIT_FRAMES: Partial<Record<WeaponType, number>> = {
  [WeaponType.Katana]: 2,
  [WeaponType.Sword]: 2,
  [WeaponType.Machete]: 2,
  [WeaponType.Knife]: 1,
  [WeaponType.Baton]: 2,
  [WeaponType.ShockBaton]: 2,
  [WeaponType.Whip]: 2,
  [WeaponType.CueStick]: 2,
  [WeaponType.Axe]: 4,
  [WeaponType.Hammer]: 4,
  [WeaponType.Bat]: 3,
  [WeaponType.LeadPipe]: 3,
  [WeaponType.Pipe]: 3,
  [WeaponType.Chainsaw]: 2,
  [WeaponType.Chain]: 3,
  [WeaponType.Flagpole]: 3,
  [WeaponType.Chair]: 3,
  [WeaponType.Bottle]: 2,
  [WeaponType.Teapot]: 2,
  [WeaponType.Pillow]: 1,
  [WeaponType.Fists]: 2,
};

export function getWeaponHitFrame(type: WeaponType | string, defaultHitFrame: number = 2): number {
  if (type in WEAPON_HIT_FRAMES) {
    return WEAPON_HIT_FRAMES[type as WeaponType] ?? defaultHitFrame;
  }
  return defaultHitFrame;
}

/**
 * Armas de la categoría "Ataque a una mano (Balanceo ágil)" (one_hand_attack):
 * Katana, Sword, Machete, Knife, Baton, ShockBaton, Whip, CueStick (+ Fists).
 */
export const ONE_HAND_WEAPONS: ReadonlySet<WeaponType> = new Set([
  WeaponType.Knife,
  WeaponType.Machete,
  WeaponType.Sword,
  WeaponType.Katana,
  WeaponType.Baton,
  WeaponType.ShockBaton,
  WeaponType.Whip,
  WeaponType.CueStick,
]);

export function isOneHandWeapon(type: WeaponType): boolean {
  return ONE_HAND_WEAPONS.has(type);
}

/**
 * Armas de la categoría "Ataque a dos manos (Golpe pesado)" (two_hand_attack):
 * Hacha (Axe), Bat, LeadPipe, Hammer, Chair, Pipe, Bottle, Teapot y Pillow.
 * Utilizan el set oficial de animación 'two_hand_attack' (6 frames) y
 * cambian el estado del personaje a 'arma_dos_manos'.
 */
export const TWO_HAND_WEAPONS: ReadonlySet<WeaponType> = new Set([
  WeaponType.Axe,
  WeaponType.Bat,
  WeaponType.LeadPipe,
  WeaponType.Hammer,
  WeaponType.Chainsaw,
  WeaponType.Chain,
  WeaponType.Flagpole,
  WeaponType.Chair,
  WeaponType.Pipe,
  WeaponType.Bottle,
  WeaponType.Teapot,
  WeaponType.Pillow,
]);

export function isTwoHandWeapon(type: WeaponType): boolean {
  return TWO_HAND_WEAPONS.has(type);
}

/**
 * Armas de la categoría "Ataque a una mano (Pistolas)" (pistol_shoot):
 * Pistol, Pistol45, Revolver, Magnum, SilencedPistol, MachinePistol, Uzi, SilencedUzi, FlareGun.
 * Utilizan el set oficial de animación 'pistol_shoot' (4 frames) y la lógica de
 * apuntado y disparo en movimiento de Superfighters.
 */
export const PISTOL_WEAPONS: ReadonlySet<WeaponType> = new Set([
  WeaponType.Pistol,
  WeaponType.Pistol45,
  WeaponType.Revolver,
  WeaponType.Magnum,
  WeaponType.SilencedPistol,
  WeaponType.MachinePistol,
  WeaponType.Uzi,
  WeaponType.SilencedUzi,
  WeaponType.FlareGun,
]);

export function isPistolWeapon(type: WeaponType): boolean {
  return PISTOL_WEAPONS.has(type);
}

/**
 * Armas de la categoría "Ataque a dos manos (Rifles/Escopetas)" (rifle_shoot):
 * Assault, Carbine, M60, Sniper, Shotgun, SawedOff, DarkShotgun, SMG, MP50, TommyGun, Lazer, Flamethrower, Bow.
 * Utilizan el set oficial de animación 'rifle_shoot' (4 frames), con fuerte retroceso en frame 3,
 * sensación de peso mayor (velocidad reducida) y disparo en movimiento de Superfighters (sin correr).
 */
export const RIFLE_WEAPONS: ReadonlySet<string> = new Set([
  'Assault',
  'Rifle',
  WeaponType.Rifle,
  WeaponType.Assault,
  WeaponType.Carbine,
  WeaponType.M60,
  WeaponType.Sniper,
  WeaponType.Shotgun,
  WeaponType.SawedOff,
  WeaponType.DarkShotgun,
  WeaponType.SMG,
  WeaponType.MP50,
  WeaponType.TommyGun,
  WeaponType.Lazer,
  WeaponType.Flamethrower,
  WeaponType.Bow,
  WeaponType.Bazooka,
  WeaponType.GLauncher,
]);

export function isRifleWeapon(type: string | WeaponType): boolean {
  return RIFLE_WEAPONS.has(type as string);
}

/**
 * Armas de la categoría "Arrojadizas / Lanzamiento hacia arriba" (throw_up):
 * Grenade, Molotov, C4, Baseball, Mine.
 * Utilizan el set oficial de animación 'throw_up' (5 frames, One Shot),
 * soltando el proyectil exactamente en el Frame 3 (cuando el brazo se extiende hacia adelante).
 */
export const THROWABLE_WEAPONS: ReadonlySet<WeaponType> = new Set([
  WeaponType.Grenade,
  WeaponType.Molotov,
  WeaponType.C4,
  WeaponType.Baseball,
  WeaponType.Mine,
]);

export function isThrowableWeapon(type: string | WeaponType): boolean {
  return THROWABLE_WEAPONS.has(type as WeaponType);
}

const AUTOMATIC_FIREARM_WEAPONS: ReadonlySet<WeaponType> = new Set([
  WeaponType.MachinePistol,
  WeaponType.Uzi,
  WeaponType.SilencedUzi,
  WeaponType.TommyGun,
  WeaponType.SMG,
  WeaponType.MP50,
  WeaponType.Assault,
  WeaponType.Carbine,
  WeaponType.M60,
  WeaponType.Flamethrower,
  WeaponType.Lazer,
]);

export function isAutomaticFirearm(type: WeaponType): boolean {
  return AUTOMATIC_FIREARM_WEAPONS.has(type);
}

/**
 * Intervalo real de fuego continuo a 60 Hz (en ticks por disparo) para armas automáticas.
 * Retorna 0 para armas semiautomáticas, de cerrojo, escopetas, lanzadores, arco o melee
 * (que disparan estrictamente 1 tiro por pulsación/suelta).
 */
const AUTO_FIRE_INTERVAL_TICKS: Partial<Record<WeaponType, number>> = {
  // Muy rápidas (~15 tiros/s)
  [WeaponType.Uzi]: 4,
  [WeaponType.SilencedUzi]: 4,
  [WeaponType.MachinePistol]: 4,
  // Subfusiles (~12 tiros/s)
  [WeaponType.SMG]: 5,
  [WeaponType.MP50]: 5,
  [WeaponType.TommyGun]: 5,
  // Rifles de asalto y ametralladora pesada (~10 tiros/s)
  [WeaponType.Assault]: 6,
  [WeaponType.M60]: 6,
  // Carabina táctica precisa (~8.5 tiros/s)
  [WeaponType.Carbine]: 7,
  // Emisión continua especial (Flamethrower / Lazer)
  [WeaponType.Flamethrower]: 4,
  [WeaponType.Lazer]: 2,
};

export function getAutoFireIntervalTicks(type: WeaponType): number {
  return AUTO_FIRE_INTERVAL_TICKS[type] ?? 0;
}

/**
 * Verdadero únicamente para armas de fuego automáticas balísticas convencionales
 * (disparo continuo bala a bala mientras se mantiene el gatillo; excluye Flamethrower y Lazer
 * que poseen emisión de chorro/haz dedicado).
 */
export function isBallisticAutoFirearm(type: WeaponType): boolean {
  return (
    AUTOMATIC_FIREARM_WEAPONS.has(type) &&
    type !== WeaponType.Flamethrower &&
    type !== WeaponType.Lazer
  );
}

export interface WeaponStunData {
  stunLight: number;
  stunMedium: number;
  stunHeavy: number;
  hitStopLight: number;
  hitStopHeavy: number;
}

export const WEAPON_STUN_DEFAULTS: Record<string, WeaponStunData> = {
  default: { stunLight: 16, stunMedium: 20, stunHeavy: 24, hitStopLight: 3, hitStopHeavy: 6 },
  blade: { stunLight: 16, stunMedium: 20, stunHeavy: 28, hitStopLight: 4, hitStopHeavy: 6 },
  heavy: { stunLight: 20, stunMedium: 24, stunHeavy: 32, hitStopLight: 5, hitStopHeavy: 7 },
  projectile: { stunLight: 12, stunMedium: 16, stunHeavy: 22, hitStopLight: 2, hitStopHeavy: 5 },
};

export function getWeaponStunData(type?: WeaponType): WeaponStunData {
  if (!type) return WEAPON_STUN_DEFAULTS.default;
  const w = WeaponDatabase[type];
  if (!w) return WEAPON_STUN_DEFAULTS.default;
  if (w.category === 'Melee') {
    if (type === WeaponType.Sword || type === WeaponType.Katana || type === WeaponType.Machete || type === WeaponType.Axe) {
      return WEAPON_STUN_DEFAULTS.blade;
    }
    if (type === WeaponType.Hammer || type === WeaponType.Chainsaw || type === WeaponType.LeadPipe) {
      return WEAPON_STUN_DEFAULTS.heavy;
    }
    return WEAPON_STUN_DEFAULTS.default;
  }
  return WEAPON_STUN_DEFAULTS.projectile;
}

export type WeaponSlot = 'melee' | 'handgun' | 'primary' | 'throwable';

/**
 * Determina a qué ranura de inventario pertenece un arma:
 * - 'melee': Armas cuerpo a cuerpo (puños, katana, cuchillo, bate, hacha, etc.)
 * - 'handgun': Pistolas y armas de fuego de una mano
 * - 'primary': Rifles, escopetas, bazooka y armas de fuego a dos manos
 * - 'throwable': Granadas, cócteles molotov y arrojadizas
 * - 'powerup': Estimulantes y mejoras temporales (no ocupan ranura fija)
 */
export function slotForWeapon(type: WeaponType): WeaponSlot | 'powerup' | null {
  const w = WeaponDatabase[type];
  if (!w) return null;
  if (w.category === 'Powerup') return 'powerup';
  if (w.category === 'Throwable' || isThrowableWeapon(type)) return 'throwable';
  if (w.category === 'Melee') return 'melee';
  if (isPistolWeapon(type)) return 'handgun';
  if (isRifleWeapon(type)) return 'primary';
  if (w.category === 'Firearm') {
    if (isOneHandWeapon(type)) return 'handgun';
    return 'primary';
  }
  return null;
}

export type WeaponBallisticType =
  | 'none'
  | 'bullet'
  | 'silenced_bullet'
  | 'pellet_spread'
  | 'sniper_pierce'
  | 'rocket'
  | 'grenade_launcher'
  | 'flame_stream'
  | 'laser_beam'
  | 'arrow'
  | 'flare';

export type WeaponSoundProfile =
  | 'fist'
  | 'knife'
  | 'blade_heavy'
  | 'blunt_wood'
  | 'blunt_metal'
  | 'shock'
  | 'chainsaw'
  | 'glass'
  | 'whip'
  | 'pistol'
  | 'silenced'
  | 'magnum'
  | 'smg'
  | 'rifle'
  | 'shotgun'
  | 'sniper'
  | 'bazooka'
  | 'glauncher'
  | 'flamethrower'
  | 'flare'
  | 'lazer'
  | 'bow'
  | 'throwable';

const WEAPON_BALLISTIC_MAP: Record<WeaponType, WeaponBallisticType> = {
  // Melee & Powerups
  [WeaponType.Fists]: 'none',
  [WeaponType.Knife]: 'none',
  [WeaponType.Machete]: 'none',
  [WeaponType.Axe]: 'none',
  [WeaponType.Sword]: 'none',
  [WeaponType.Katana]: 'none',
  [WeaponType.Bat]: 'none',
  [WeaponType.Baton]: 'none',
  [WeaponType.ShockBaton]: 'none',
  [WeaponType.LeadPipe]: 'none',
  [WeaponType.Pipe]: 'none',
  [WeaponType.Chainsaw]: 'none',
  [WeaponType.Hammer]: 'none',
  [WeaponType.Chair]: 'none',
  [WeaponType.Bottle]: 'none',
  [WeaponType.Chain]: 'none',
  [WeaponType.Whip]: 'none',
  [WeaponType.CueStick]: 'none',
  [WeaponType.Teapot]: 'none',
  [WeaponType.Pillow]: 'none',
  [WeaponType.Flagpole]: 'none',
  [WeaponType.StrengthBoost]: 'none',
  [WeaponType.SloMo10]: 'none',
  [WeaponType.Grenade]: 'none',
  [WeaponType.Molotov]: 'none',
  [WeaponType.C4]: 'none',
  [WeaponType.Mine]: 'none',
  [WeaponType.Baseball]: 'none',

  // Firearms & Special
  [WeaponType.Pistol]: 'bullet',
  [WeaponType.Pistol45]: 'bullet',
  [WeaponType.SilencedPistol]: 'silenced_bullet',
  [WeaponType.Magnum]: 'bullet',
  [WeaponType.Revolver]: 'bullet',
  [WeaponType.MachinePistol]: 'bullet',
  [WeaponType.Uzi]: 'bullet',
  [WeaponType.SilencedUzi]: 'silenced_bullet',
  [WeaponType.TommyGun]: 'bullet',
  [WeaponType.SMG]: 'bullet',
  [WeaponType.MP50]: 'bullet',
  [WeaponType.Rifle]: 'bullet',
  [WeaponType.Assault]: 'bullet',
  [WeaponType.Carbine]: 'bullet',
  [WeaponType.M60]: 'bullet',
  [WeaponType.Shotgun]: 'pellet_spread',
  [WeaponType.SawedOff]: 'pellet_spread',
  [WeaponType.DarkShotgun]: 'pellet_spread',
  [WeaponType.Sniper]: 'sniper_pierce',
  [WeaponType.Bazooka]: 'rocket',
  [WeaponType.GLauncher]: 'grenade_launcher',
  [WeaponType.Flamethrower]: 'flame_stream',
  [WeaponType.FlareGun]: 'flare',
  [WeaponType.Lazer]: 'laser_beam',
  [WeaponType.Bow]: 'arrow',
};

const WEAPON_SOUND_PROFILE_MAP: Record<WeaponType, WeaponSoundProfile> = {
  // Melee
  [WeaponType.Fists]: 'fist',
  [WeaponType.Knife]: 'knife',
  [WeaponType.Machete]: 'blade_heavy',
  [WeaponType.Axe]: 'blade_heavy',
  [WeaponType.Sword]: 'blade_heavy',
  [WeaponType.Katana]: 'blade_heavy',
  [WeaponType.Bat]: 'blunt_wood',
  [WeaponType.Baton]: 'blunt_metal',
  [WeaponType.ShockBaton]: 'shock',
  [WeaponType.LeadPipe]: 'blunt_metal',
  [WeaponType.Pipe]: 'blunt_metal',
  [WeaponType.Chainsaw]: 'chainsaw',
  [WeaponType.Hammer]: 'blunt_metal',
  [WeaponType.Chair]: 'blunt_wood',
  [WeaponType.Bottle]: 'glass',
  [WeaponType.Chain]: 'whip',
  [WeaponType.Whip]: 'whip',
  [WeaponType.CueStick]: 'blunt_wood',
  [WeaponType.Teapot]: 'blunt_metal',
  [WeaponType.Pillow]: 'fist',
  [WeaponType.Flagpole]: 'blunt_wood',

  // Firearms & Special
  [WeaponType.Pistol]: 'pistol',
  [WeaponType.Pistol45]: 'pistol',
  [WeaponType.SilencedPistol]: 'silenced',
  [WeaponType.Magnum]: 'magnum',
  [WeaponType.Revolver]: 'magnum',
  [WeaponType.MachinePistol]: 'smg',
  [WeaponType.Uzi]: 'smg',
  [WeaponType.SilencedUzi]: 'silenced',
  [WeaponType.TommyGun]: 'smg',
  [WeaponType.SMG]: 'smg',
  [WeaponType.MP50]: 'smg',
  [WeaponType.Rifle]: 'rifle',
  [WeaponType.Assault]: 'rifle',
  [WeaponType.Carbine]: 'rifle',
  [WeaponType.M60]: 'rifle',
  [WeaponType.Shotgun]: 'shotgun',
  [WeaponType.SawedOff]: 'shotgun',
  [WeaponType.DarkShotgun]: 'shotgun',
  [WeaponType.Sniper]: 'sniper',
  [WeaponType.Bazooka]: 'bazooka',
  [WeaponType.GLauncher]: 'glauncher',
  [WeaponType.Flamethrower]: 'flamethrower',
  [WeaponType.FlareGun]: 'flare',
  [WeaponType.Lazer]: 'lazer',
  [WeaponType.Bow]: 'bow',

  // Throwables & Powerups
  [WeaponType.Grenade]: 'throwable',
  [WeaponType.Molotov]: 'throwable',
  [WeaponType.C4]: 'throwable',
  [WeaponType.Mine]: 'throwable',
  [WeaponType.Baseball]: 'throwable',
  [WeaponType.StrengthBoost]: 'throwable',
  [WeaponType.SloMo10]: 'throwable',
};

export function getWeaponBallisticType(type: WeaponType): WeaponBallisticType {
  return WEAPON_BALLISTIC_MAP[type] || 'bullet';
}

export function getWeaponSoundProfile(type: WeaponType): WeaponSoundProfile {
  return WEAPON_SOUND_PROFILE_MAP[type] || 'fist';
}



