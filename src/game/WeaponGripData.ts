// =============================================================
// WeaponGripData.ts — Configuración de empuñadura y porte por arma
// Define el punto de agarre (grip), segundo agarre (foregrip),
// dimensiones proporcionales y ángulo natural en reposo.
// =============================================================

import { WeaponType } from './WeaponData';

export type CarryPose =
  | 'one_hand_blade'
  | 'one_hand_blunt'
  | 'two_hand_heavy'
  | 'pistol'
  | 'rifle'
  | 'throwable';

export interface WeaponGripConfig {
  carryPose: CarryPose;
  /** Coordenada X normalizada (0..1) del mango dentro del sprite del arma */
  gripX: number;
  /** Coordenada Y normalizada (0..1) del mango dentro del sprite del arma */
  gripY: number;
  /** Segundo punto de agarre (guardamanos/mango frontal) para armas a dos manos */
  foregripX?: number;
  foregripY?: number;
  /** Ancho de dibujado en pantalla (px) */
  drawW: number;
  /** Alto de dibujado en pantalla (px) */
  drawH: number;
  /** Ángulo natural en reposo (radianes) */
  idleAngle: number;
  /** Desplazamiento X desde la empuñadura hasta la boca/punta real del arma (px) */
  muzzleX: number;
  /** Desplazamiento Y desde la empuñadura hasta la boca/punta real del arma (px) */
  muzzleY: number;
  /** Retroceso horizontal visual al disparar (px hacia atrás) */
  recoilKickX?: number;
  /** Elevación angular visual en el frame de disparo (radianes, negativo = sube cañón) */
  recoilRotRad?: number;
  /** Desplazamiento vertical especial de montaje sobre el hombro (p.ej. Bazooka = -6) */
  shoulderMountY?: number;
  /** Desplazamiento vertical especial de montaje en cintura/cadera (p.ej. M60 = +2) */
  waistMountY?: number;
  /** Indica arco con cuerda tensable */
  isBow?: boolean;
  /** Amplitud de vibración en px al sostener ataque (p.ej. Motosierra = 1.5) */
  chainsawVibration?: number;
  /** Postura de porte al caminar/correr */
  walkStance?: 'firearm_upright' | 'melee_loose' | 'throwable_chest';
  /** Arma pesada con patada visual del torso (2-3px) al disparar */
  isHeavyRecoil?: boolean;
  /** Cañón o hoja larga sujeta a anti-clipping contra suelo/plataformas */
  isLongBarrel?: boolean;
  /** Artefacto plantable (C4 / Mina) en 3 frames */
  isPlantable?: boolean;
}

const DEFAULT_BY_POSE: Record<CarryPose, WeaponGripConfig> = {
  one_hand_blade: {
    carryPose: 'one_hand_blade',
    gripX: 0.22,
    gripY: 0.46,
    drawW: 28,
    drawH: 14,
    idleAngle: -0.35,
    muzzleX: 22,
    muzzleY: -2,
    recoilKickX: 2,
    recoilRotRad: -0.1,
  },
  one_hand_blunt: {
    carryPose: 'one_hand_blunt',
    gripX: 0.26,
    gripY: 0.5,
    drawW: 28,
    drawH: 13,
    idleAngle: 0.35,
    muzzleX: 22,
    muzzleY: -1,
    recoilKickX: 2,
    recoilRotRad: -0.1,
  },
  two_hand_heavy: {
    carryPose: 'two_hand_heavy',
    gripX: 0.26,
    gripY: 0.5,
    foregripX: 0.5,
    foregripY: 0.5,
    drawW: 38,
    drawH: 18,
    idleAngle: -0.2,
    muzzleX: 28,
    muzzleY: -2,
    recoilKickX: 3,
    recoilRotRad: -0.14,
  },
  pistol: {
    carryPose: 'pistol',
    gripX: 0.37,
    gripY: 0.56,
    drawW: 21,
    drawH: 13,
    idleAngle: 0.08,
    muzzleX: 16,
    muzzleY: -3,
    recoilKickX: 3,
    recoilRotRad: -0.18,
  },
  rifle: {
    carryPose: 'rifle',
    gripX: 0.32,
    gripY: 0.55,
    foregripX: 0.62,
    foregripY: 0.43,
    drawW: 38,
    drawH: 15,
    idleAngle: 0.05,
    muzzleX: 28,
    muzzleY: -3,
    recoilKickX: 4,
    recoilRotRad: -0.12,
  },
  throwable: {
    carryPose: 'throwable',
    gripX: 0.45,
    gripY: 0.48,
    drawW: 15,
    drawH: 15,
    idleAngle: 0,
    muzzleX: 10,
    muzzleY: -2,
    recoilKickX: 1,
    recoilRotRad: -0.05,
  },
};

export const WEAPON_GRIP_OVERRIDES: Record<WeaponType, Partial<WeaponGripConfig>> = {
  // ── Cat 1: Cuerpo a cuerpo base y potenciadores ──
  [WeaponType.Fists]: {
    carryPose: 'one_hand_blunt',
    gripX: 0.5,
    gripY: 0.5,
    drawW: 14,
    drawH: 14,
    idleAngle: 0,
    muzzleX: 15,
    muzzleY: 0,
    recoilKickX: 2,
    recoilRotRad: -0.08,
  },
  [WeaponType.StrengthBoost]: {
    carryPose: 'throwable',
    gripX: 0.42,
    gripY: 0.5,
    drawW: 15,
    drawH: 17,
    idleAngle: -0.15,
    muzzleX: 8,
    muzzleY: -2,
    recoilKickX: 1,
    recoilRotRad: -0.05,
  },
  [WeaponType.SloMo10]: {
    carryPose: 'throwable',
    gripX: 0.52,
    gripY: 0.62,
    drawW: 15,
    drawH: 17,
    idleAngle: -0.12,
    muzzleX: 8,
    muzzleY: -2,
    recoilKickX: 1,
    recoilRotRad: -0.05,
  },

  // ── Cat 2: Una Mano — Corte e Impacto Rápido (8) ──
  [WeaponType.Katana]: {
    carryPose: 'one_hand_blade',
    gripX: 0.2,
    gripY: 0.45,
    drawW: 38,
    drawH: 13,
    idleAngle: -0.45,
    muzzleX: 30,
    muzzleY: -2,
  },
  [WeaponType.Machete]: {
    carryPose: 'one_hand_blade',
    gripX: 0.26,
    gripY: 0.45,
    drawW: 29,
    drawH: 13,
    idleAngle: -0.31,
    muzzleX: 23,
    muzzleY: -2,
  },
  [WeaponType.Sword]: {
    carryPose: 'one_hand_blade',
    gripX: 0.2,
    gripY: 0.45,
    drawW: 35,
    drawH: 14,
    idleAngle: -0.42,
    muzzleX: 27,
    muzzleY: -2,
  },
  [WeaponType.Knife]: {
    carryPose: 'one_hand_blade',
    gripX: 0.26,
    gripY: 0.45,
    drawW: 19,
    drawH: 10,
    idleAngle: 0.21,
    muzzleX: 14,
    muzzleY: -1,
  },
  [WeaponType.Baton]: {
    carryPose: 'one_hand_blunt',
    gripX: 0.38,
    gripY: 0.68,
    drawW: 24,
    drawH: 11,
    idleAngle: 0.26,
    muzzleX: 19,
    muzzleY: -1,
  },
  [WeaponType.ShockBaton]: {
    carryPose: 'one_hand_blunt',
    gripX: 0.38,
    gripY: 0.68,
    drawW: 26,
    drawH: 12,
    idleAngle: 0.24,
    muzzleX: 21,
    muzzleY: -2,
  },
  [WeaponType.Whip]: {
    carryPose: 'one_hand_blunt',
    gripX: 0.46,
    gripY: 0.5,
    drawW: 34,
    drawH: 15,
    idleAngle: 0.35,
    muzzleX: 28,
    muzzleY: -1,
  },
  [WeaponType.CueStick]: {
    carryPose: 'one_hand_blunt',
    gripX: 0.16,
    gripY: 0.47,
    drawW: 36,
    drawH: 10,
    idleAngle: -0.31,
    muzzleX: 29,
    muzzleY: -1,
  },

  // ── Cat 3: Dos Manos — Golpe Pesado (12) ──
  [WeaponType.Axe]: {
    carryPose: 'two_hand_heavy',
    gripX: 0.24,
    gripY: 0.5,
    foregripX: 0.48,
    foregripY: 0.5,
    drawW: 34,
    drawH: 17,
    idleAngle: -0.38,
    muzzleX: 27,
    muzzleY: -3,
  },
  [WeaponType.Bat]: {
    carryPose: 'two_hand_heavy',
    gripX: 0.32,
    gripY: 0.52,
    foregripX: 0.5,
    foregripY: 0.52,
    drawW: 31,
    drawH: 12,
    idleAngle: -0.56,
    muzzleX: 25,
    muzzleY: -2,
  },
  [WeaponType.LeadPipe]: {
    carryPose: 'two_hand_heavy',
    gripX: 0.24,
    gripY: 0.47,
    foregripX: 0.48,
    foregripY: 0.47,
    drawW: 29,
    drawH: 12,
    idleAngle: 0.31,
    muzzleX: 23,
    muzzleY: -1,
  },
  [WeaponType.Hammer]: {
    carryPose: 'two_hand_heavy',
    gripX: 0.28,
    gripY: 0.5,
    foregripX: 0.48,
    foregripY: 0.5,
    drawW: 32,
    drawH: 17,
    idleAngle: -0.31,
    muzzleX: 25,
    muzzleY: -3,
  },
  [WeaponType.Chair]: {
    carryPose: 'two_hand_heavy',
    gripX: 0.4,
    gripY: 0.46,
    foregripX: 0.58,
    foregripY: 0.46,
    drawW: 30,
    drawH: 25,
    idleAngle: -0.14,
    muzzleX: 20,
    muzzleY: -2,
  },
  [WeaponType.Pipe]: {
    carryPose: 'two_hand_heavy',
    gripX: 0.28,
    gripY: 0.5,
    foregripX: 0.48,
    foregripY: 0.5,
    drawW: 29,
    drawH: 12,
    idleAngle: 0.28,
    muzzleX: 23,
    muzzleY: -1,
  },
  [WeaponType.Bottle]: {
    carryPose: 'two_hand_heavy',
    gripX: 0.48,
    gripY: 0.3,
    foregripX: 0.48,
    foregripY: 0.6,
    drawW: 18,
    drawH: 11,
    idleAngle: -0.26,
    muzzleX: 14,
    muzzleY: -1,
  },
  [WeaponType.Teapot]: {
    carryPose: 'two_hand_heavy',
    gripX: 0.3,
    gripY: 0.4,
    foregripX: 0.52,
    foregripY: 0.5,
    drawW: 18,
    drawH: 15,
    idleAngle: 0,
    muzzleX: 13,
    muzzleY: -1,
  },
  [WeaponType.Pillow]: {
    carryPose: 'two_hand_heavy',
    gripX: 0.42,
    gripY: 0.5,
    foregripX: 0.52,
    foregripY: 0.5,
    drawW: 24,
    drawH: 17,
    idleAngle: 0.1,
    muzzleX: 17,
    muzzleY: -1,
  },
  [WeaponType.Chainsaw]: {
    carryPose: 'two_hand_heavy',
    gripX: 0.22,
    gripY: 0.44,
    foregripX: 0.46,
    foregripY: 0.48,
    drawW: 42,
    drawH: 19,
    idleAngle: 0.09,
    muzzleX: 33,
    muzzleY: -2,
    chainsawVibration: 1.5,
  },
  [WeaponType.Chain]: {
    carryPose: 'two_hand_heavy',
    gripX: 0.44,
    gripY: 0.56,
    foregripX: 0.52,
    foregripY: 0.42,
    drawW: 32,
    drawH: 15,
    idleAngle: 0.35,
    muzzleX: 25,
    muzzleY: -1,
  },
  [WeaponType.Flagpole]: {
    carryPose: 'two_hand_heavy',
    gripX: 0.18,
    gripY: 0.46,
    foregripX: 0.44,
    foregripY: 0.46,
    drawW: 46,
    drawH: 17,
    idleAngle: -0.38,
    muzzleX: 37,
    muzzleY: -2,
  },

  // ── Cat 4: Una Mano — Pistolas y Compactas (9) ──
  [WeaponType.Pistol]: {
    carryPose: 'pistol',
    gripX: 0.37,
    gripY: 0.55,
    drawW: 20,
    drawH: 12,
    muzzleX: 16,
    muzzleY: -3,
    recoilKickX: 3,
    recoilRotRad: -0.18,
  },
  [WeaponType.Pistol45]: {
    carryPose: 'pistol',
    gripX: 0.37,
    gripY: 0.55,
    drawW: 22,
    drawH: 13,
    muzzleX: 17,
    muzzleY: -3,
    recoilKickX: 3.5,
    recoilRotRad: -0.28,
  },
  [WeaponType.Revolver]: {
    carryPose: 'pistol',
    gripX: 0.4,
    gripY: 0.55,
    drawW: 23,
    drawH: 13,
    muzzleX: 18,
    muzzleY: -3.5,
    recoilKickX: 5,
    recoilRotRad: -0.55,
  },
  [WeaponType.Magnum]: {
    carryPose: 'pistol',
    gripX: 0.4,
    gripY: 0.55,
    drawW: 24,
    drawH: 14,
    muzzleX: 19,
    muzzleY: -4,
    recoilKickX: 5.5,
    recoilRotRad: -0.7,
  },
  [WeaponType.SilencedPistol]: {
    carryPose: 'pistol',
    gripX: 0.29,
    gripY: 0.55,
    drawW: 25,
    drawH: 12,
    muzzleX: 21,
    muzzleY: -3,
    recoilKickX: 1.5,
    recoilRotRad: -0.08,
  },
  [WeaponType.MachinePistol]: {
    carryPose: 'pistol',
    gripX: 0.34,
    gripY: 0.56,
    drawW: 24,
    drawH: 14,
    muzzleX: 18,
    muzzleY: -3,
    recoilKickX: 2.5,
    recoilRotRad: -0.12,
  },
  [WeaponType.Uzi]: {
    carryPose: 'pistol',
    gripX: 0.45,
    gripY: 0.54,
    drawW: 24,
    drawH: 15,
    muzzleX: 16,
    muzzleY: -3,
    recoilKickX: 2.2,
    recoilRotRad: -0.12,
  },
  [WeaponType.SilencedUzi]: {
    carryPose: 'pistol',
    gripX: 0.41,
    gripY: 0.54,
    drawW: 28,
    drawH: 15,
    muzzleX: 20,
    muzzleY: -3,
    recoilKickX: 1.5,
    recoilRotRad: -0.08,
  },
  [WeaponType.FlareGun]: {
    carryPose: 'pistol',
    gripX: 0.37,
    gripY: 0.55,
    drawW: 20,
    drawH: 13,
    muzzleX: 16,
    muzzleY: -3.5,
    recoilKickX: 4,
    recoilRotRad: -0.45,
  },

  // ── Cat 5: Dos Manos — Rifles, Escopetas y Especiales (16) ──
  [WeaponType.Assault]: {
    carryPose: 'rifle',
    gripX: 0.32,
    gripY: 0.55,
    foregripX: 0.62,
    foregripY: 0.42,
    drawW: 38,
    drawH: 16,
    muzzleX: 28,
    muzzleY: -3,
    recoilKickX: 3.5,
    recoilRotRad: -0.12,
  },
  [WeaponType.Rifle]: {
    carryPose: 'rifle',
    gripX: 0.32,
    gripY: 0.55,
    foregripX: 0.62,
    foregripY: 0.42,
    drawW: 38,
    drawH: 15,
    muzzleX: 28,
    muzzleY: -3,
    recoilKickX: 3.5,
    recoilRotRad: -0.12,
  },
  [WeaponType.Carbine]: {
    carryPose: 'rifle',
    gripX: 0.24,
    gripY: 0.56,
    foregripX: 0.62,
    foregripY: 0.42,
    drawW: 36,
    drawH: 15,
    muzzleX: 27,
    muzzleY: -3,
    recoilKickX: 3,
    recoilRotRad: -0.11,
  },
  [WeaponType.M60]: {
    carryPose: 'rifle',
    gripX: 0.32,
    gripY: 0.52,
    foregripX: 0.62,
    foregripY: 0.44,
    drawW: 44,
    drawH: 18,
    idleAngle: 0.08,
    muzzleX: 33,
    muzzleY: -3,
    recoilKickX: 4,
    recoilRotRad: -0.14,
    waistMountY: 2,
  },
  [WeaponType.Sniper]: {
    carryPose: 'rifle',
    gripX: 0.24,
    gripY: 0.56,
    foregripX: 0.64,
    foregripY: 0.42,
    drawW: 46,
    drawH: 15,
    muzzleX: 35,
    muzzleY: -3,
    recoilKickX: 6,
    recoilRotRad: -0.28,
  },
  [WeaponType.Shotgun]: {
    carryPose: 'rifle',
    gripX: 0.24,
    gripY: 0.52,
    foregripX: 0.58,
    foregripY: 0.44,
    drawW: 38,
    drawH: 14,
    muzzleX: 28,
    muzzleY: -2.5,
    recoilKickX: 5,
    recoilRotRad: -0.25,
  },
  [WeaponType.SawedOff]: {
    carryPose: 'rifle',
    gripX: 0.3,
    gripY: 0.54,
    foregripX: 0.56,
    foregripY: 0.44,
    drawW: 29,
    drawH: 13,
    muzzleX: 22,
    muzzleY: -2.5,
    recoilKickX: 5.5,
    recoilRotRad: -0.3,
  },
  [WeaponType.DarkShotgun]: {
    carryPose: 'rifle',
    gripX: 0.3,
    gripY: 0.54,
    foregripX: 0.6,
    foregripY: 0.44,
    drawW: 40,
    drawH: 15,
    muzzleX: 30,
    muzzleY: -2.5,
    recoilKickX: 5,
    recoilRotRad: -0.25,
  },
  [WeaponType.SMG]: {
    carryPose: 'rifle',
    gripX: 0.46,
    gripY: 0.58,
    foregripX: 0.64,
    foregripY: 0.42,
    drawW: 33,
    drawH: 15,
    muzzleX: 25,
    muzzleY: -2.5,
    recoilKickX: 2.5,
    recoilRotRad: -0.1,
  },
  [WeaponType.MP50]: {
    carryPose: 'rifle',
    gripX: 0.52,
    gripY: 0.66,
    foregripX: 0.68,
    foregripY: 0.42,
    drawW: 34,
    drawH: 15,
    muzzleX: 26,
    muzzleY: -2.5,
    recoilKickX: 2.5,
    recoilRotRad: -0.09,
  },
  [WeaponType.TommyGun]: {
    carryPose: 'rifle',
    gripX: 0.52,
    gripY: 0.58,
    foregripX: 0.68,
    foregripY: 0.42,
    drawW: 36,
    drawH: 15,
    muzzleX: 27,
    muzzleY: -2.5,
    recoilKickX: 3,
    recoilRotRad: -0.16,
  },
  [WeaponType.Lazer]: {
    carryPose: 'rifle',
    gripX: 0.44,
    gripY: 0.56,
    foregripX: 0.68,
    foregripY: 0.46,
    drawW: 38,
    drawH: 15,
    muzzleX: 29,
    muzzleY: -2.5,
    recoilKickX: 1.5,
    recoilRotRad: -0.04,
  },
  [WeaponType.Flamethrower]: {
    carryPose: 'rifle',
    gripX: 0.44,
    gripY: 0.58,
    foregripX: 0.66,
    foregripY: 0.44,
    drawW: 42,
    drawH: 17,
    muzzleX: 32,
    muzzleY: -2.5,
    recoilKickX: 1.5,
    recoilRotRad: -0.05,
  },
  [WeaponType.Bow]: {
    carryPose: 'rifle',
    gripX: 0.51,
    gripY: 0.5,
    foregripX: 0.52,
    foregripY: 0.5,
    drawW: 24,
    drawH: 26,
    idleAngle: 0,
    muzzleX: 13,
    muzzleY: 0,
    recoilKickX: 1.5,
    recoilRotRad: -0.06,
    isBow: true,
  },
  [WeaponType.Bazooka]: {
    carryPose: 'rifle',
    gripX: 0.34,
    gripY: 0.64,
    foregripX: 0.62,
    foregripY: 0.68,
    drawW: 46,
    drawH: 18,
    idleAngle: -0.08,
    muzzleX: 30,
    muzzleY: -3,
    recoilKickX: 6,
    recoilRotRad: -0.22,
    shoulderMountY: -6,
  },
  [WeaponType.GLauncher]: {
    carryPose: 'rifle',
    gripX: 0.54,
    gripY: 0.54,
    foregripX: 0.68,
    foregripY: 0.44,
    drawW: 38,
    drawH: 17,
    muzzleX: 27,
    muzzleY: -3,
    recoilKickX: 4.5,
    recoilRotRad: -0.22,
  },

  // ── Cat 6: Arrojadizas y desplegables (5) ──
  [WeaponType.Grenade]: {
    carryPose: 'throwable',
    gripX: 0.45,
    gripY: 0.46,
    drawW: 14,
    drawH: 14,
    muzzleX: 10,
    muzzleY: -2,
  },
  [WeaponType.Molotov]: {
    carryPose: 'throwable',
    gripX: 0.44,
    gripY: 0.58,
    drawW: 16,
    drawH: 18,
    idleAngle: -0.15,
    muzzleX: 11,
    muzzleY: -3,
  },
  [WeaponType.C4]: {
    carryPose: 'throwable',
    gripX: 0.45,
    gripY: 0.48,
    drawW: 16,
    drawH: 14,
    muzzleX: 10,
    muzzleY: -2,
  },
  [WeaponType.Mine]: {
    carryPose: 'throwable',
    gripX: 0.45,
    gripY: 0.52,
    drawW: 16,
    drawH: 12,
    muzzleX: 10,
    muzzleY: -2,
  },
  [WeaponType.Baseball]: {
    carryPose: 'throwable',
    gripX: 0.45,
    gripY: 0.44,
    drawW: 13,
    drawH: 13,
    muzzleX: 10,
    muzzleY: -1,
  },
};

const HEAVY_RECOIL_WEAPONS = new Set<WeaponType>([
  WeaponType.Shotgun,
  WeaponType.SawedOff,
  WeaponType.DarkShotgun,
  WeaponType.Magnum,
  WeaponType.Sniper,
  WeaponType.Bazooka,
  WeaponType.GLauncher,
  WeaponType.M60,
]);

/**
 * Retorna la configuración de agarre y tamaño proporcional para cualquier WeaponType.
 */
export function getWeaponGripConfig(weaponType: WeaponType): WeaponGripConfig {
  const override = WEAPON_GRIP_OVERRIDES[weaponType];
  const pose: CarryPose = override?.carryPose || 'one_hand_blunt';
  const base = DEFAULT_BY_POSE[pose];
  const merged: WeaponGripConfig = override ? { ...base, ...override } : { ...base };
  if (!merged.walkStance) {
    merged.walkStance =
      pose === 'pistol' || pose === 'rifle'
        ? 'firearm_upright'
        : pose === 'throwable'
        ? 'throwable_chest'
        : 'melee_loose';
  }
  if (merged.isHeavyRecoil === undefined) {
    merged.isHeavyRecoil = HEAVY_RECOIL_WEAPONS.has(weaponType);
  }
  if (merged.isLongBarrel === undefined) {
    merged.isLongBarrel = merged.muzzleX >= 25 || merged.drawW >= 36;
  }
  if (merged.isPlantable === undefined) {
    merged.isPlantable = weaponType === WeaponType.C4 || weaponType === WeaponType.Mine;
  }
  return merged;
}
