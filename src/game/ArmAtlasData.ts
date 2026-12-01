// =============================================================
// ArmAtlasData.ts — Atlas modular de brazos pixel-art (24 ángulos x 15°)
// Generado con sockets (gripOffsetX, gripOffsetY) precalculados por ángulo
// para eliminar ctx.rotate sobre los sprites de brazo.
// =============================================================

import { CharacterId } from './CharacterData';

export interface ArmAngleCell {
  angleDeg: number;
  col: number;
  row: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  shoulderPivotX: number;
  shoulderPivotY: number;
  gripOffsetX: number;
  gripOffsetY: number;
}

export interface ArmAtlasConfig {
  characterId: CharacterId;
  imageUrl: string;
  cols: number;
  rows: number;
  cellSize: number;
  width: number;
  height: number;
  cells: ArmAngleCell[];
}

export const ARM_ATLAS_CONFIGS: Record<CharacterId, ArmAtlasConfig> = {
  ninja: {
    characterId: 'ninja',
    imageUrl: '/assets/sprites/player/ninja_arms_atlas.png',
    cols: 6,
    rows: 4,
    cellSize: 64,
    width: 384,
    height: 256,
    cells: [
          {
                "angleDeg": 0,
                "col": 0,
                "row": 0,
                "sx": 0,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 18,
                "gripOffsetY": 0
          },
          {
                "angleDeg": 15,
                "col": 1,
                "row": 0,
                "sx": 64,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 18,
                "gripOffsetY": 4
          },
          {
                "angleDeg": 30,
                "col": 2,
                "row": 0,
                "sx": 128,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 16,
                "gripOffsetY": 10
          },
          {
                "angleDeg": 45,
                "col": 3,
                "row": 0,
                "sx": 192,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 12,
                "gripOffsetY": 12
          },
          {
                "angleDeg": 60,
                "col": 4,
                "row": 0,
                "sx": 256,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 10,
                "gripOffsetY": 16
          },
          {
                "angleDeg": 75,
                "col": 5,
                "row": 0,
                "sx": 320,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 4,
                "gripOffsetY": 18
          },
          {
                "angleDeg": 90,
                "col": 0,
                "row": 1,
                "sx": 0,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 0,
                "gripOffsetY": 18
          },
          {
                "angleDeg": 105,
                "col": 1,
                "row": 1,
                "sx": 64,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -4,
                "gripOffsetY": 18
          },
          {
                "angleDeg": 120,
                "col": 2,
                "row": 1,
                "sx": 128,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -8,
                "gripOffsetY": 16
          },
          {
                "angleDeg": 135,
                "col": 3,
                "row": 1,
                "sx": 192,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -12,
                "gripOffsetY": 12
          },
          {
                "angleDeg": 150,
                "col": 4,
                "row": 1,
                "sx": 256,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -16,
                "gripOffsetY": 10
          },
          {
                "angleDeg": 165,
                "col": 5,
                "row": 1,
                "sx": 320,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -18,
                "gripOffsetY": 4
          },
          {
                "angleDeg": 180,
                "col": 0,
                "row": 2,
                "sx": 0,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -18,
                "gripOffsetY": 0
          },
          {
                "angleDeg": 195,
                "col": 1,
                "row": 2,
                "sx": 64,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -18,
                "gripOffsetY": -4
          },
          {
                "angleDeg": 210,
                "col": 2,
                "row": 2,
                "sx": 128,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -16,
                "gripOffsetY": -8
          },
          {
                "angleDeg": 225,
                "col": 3,
                "row": 2,
                "sx": 192,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -12,
                "gripOffsetY": -12
          },
          {
                "angleDeg": 240,
                "col": 4,
                "row": 2,
                "sx": 256,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -10,
                "gripOffsetY": -16
          },
          {
                "angleDeg": 255,
                "col": 5,
                "row": 2,
                "sx": 320,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -4,
                "gripOffsetY": -18
          },
          {
                "angleDeg": 270,
                "col": 0,
                "row": 3,
                "sx": 0,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 0,
                "gripOffsetY": -18
          },
          {
                "angleDeg": 285,
                "col": 1,
                "row": 3,
                "sx": 64,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 4,
                "gripOffsetY": -18
          },
          {
                "angleDeg": 300,
                "col": 2,
                "row": 3,
                "sx": 128,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 10,
                "gripOffsetY": -16
          },
          {
                "angleDeg": 315,
                "col": 3,
                "row": 3,
                "sx": 192,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 12,
                "gripOffsetY": -12
          },
          {
                "angleDeg": 330,
                "col": 4,
                "row": 3,
                "sx": 256,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 16,
                "gripOffsetY": -10
          },
          {
                "angleDeg": 345,
                "col": 5,
                "row": 3,
                "sx": 320,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 18,
                "gripOffsetY": -4
          }
    ],
  },
  gymrat: {
    characterId: 'gymrat',
    imageUrl: '/assets/sprites/player/gymrat_arms_atlas.png',
    cols: 6,
    rows: 4,
    cellSize: 64,
    width: 384,
    height: 256,
    cells: [
          {
                "angleDeg": 0,
                "col": 0,
                "row": 0,
                "sx": 0,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 20,
                "gripOffsetY": 0
          },
          {
                "angleDeg": 15,
                "col": 1,
                "row": 0,
                "sx": 64,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 18,
                "gripOffsetY": 4
          },
          {
                "angleDeg": 30,
                "col": 2,
                "row": 0,
                "sx": 128,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 16,
                "gripOffsetY": 10
          },
          {
                "angleDeg": 45,
                "col": 3,
                "row": 0,
                "sx": 192,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 14,
                "gripOffsetY": 14
          },
          {
                "angleDeg": 60,
                "col": 4,
                "row": 0,
                "sx": 256,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 10,
                "gripOffsetY": 16
          },
          {
                "angleDeg": 75,
                "col": 5,
                "row": 0,
                "sx": 320,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 4,
                "gripOffsetY": 18
          },
          {
                "angleDeg": 90,
                "col": 0,
                "row": 1,
                "sx": 0,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 0,
                "gripOffsetY": 20
          },
          {
                "angleDeg": 105,
                "col": 1,
                "row": 1,
                "sx": 64,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -4,
                "gripOffsetY": 18
          },
          {
                "angleDeg": 120,
                "col": 2,
                "row": 1,
                "sx": 128,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -10,
                "gripOffsetY": 16
          },
          {
                "angleDeg": 135,
                "col": 3,
                "row": 1,
                "sx": 192,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -14,
                "gripOffsetY": 14
          },
          {
                "angleDeg": 150,
                "col": 4,
                "row": 1,
                "sx": 256,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -16,
                "gripOffsetY": 10
          },
          {
                "angleDeg": 165,
                "col": 5,
                "row": 1,
                "sx": 320,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -18,
                "gripOffsetY": 4
          },
          {
                "angleDeg": 180,
                "col": 0,
                "row": 2,
                "sx": 0,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -18,
                "gripOffsetY": 0
          },
          {
                "angleDeg": 195,
                "col": 1,
                "row": 2,
                "sx": 64,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -18,
                "gripOffsetY": -4
          },
          {
                "angleDeg": 210,
                "col": 2,
                "row": 2,
                "sx": 128,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -16,
                "gripOffsetY": -10
          },
          {
                "angleDeg": 225,
                "col": 3,
                "row": 2,
                "sx": 192,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -14,
                "gripOffsetY": -14
          },
          {
                "angleDeg": 240,
                "col": 4,
                "row": 2,
                "sx": 256,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -10,
                "gripOffsetY": -16
          },
          {
                "angleDeg": 255,
                "col": 5,
                "row": 2,
                "sx": 320,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -4,
                "gripOffsetY": -18
          },
          {
                "angleDeg": 270,
                "col": 0,
                "row": 3,
                "sx": 0,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 0,
                "gripOffsetY": -18
          },
          {
                "angleDeg": 285,
                "col": 1,
                "row": 3,
                "sx": 64,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 4,
                "gripOffsetY": -18
          },
          {
                "angleDeg": 300,
                "col": 2,
                "row": 3,
                "sx": 128,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 10,
                "gripOffsetY": -16
          },
          {
                "angleDeg": 315,
                "col": 3,
                "row": 3,
                "sx": 192,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 14,
                "gripOffsetY": -14
          },
          {
                "angleDeg": 330,
                "col": 4,
                "row": 3,
                "sx": 256,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 16,
                "gripOffsetY": -10
          },
          {
                "angleDeg": 345,
                "col": 5,
                "row": 3,
                "sx": 320,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 18,
                "gripOffsetY": -4
          }
    ],
  },
  santaclo: {
    characterId: 'santaclo',
    imageUrl: '/assets/sprites/player/santaclo_arms_atlas.png',
    cols: 6,
    rows: 4,
    cellSize: 64,
    width: 384,
    height: 256,
    cells: [
          {
                "angleDeg": 0,
                "col": 0,
                "row": 0,
                "sx": 0,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 18,
                "gripOffsetY": 0
          },
          {
                "angleDeg": 15,
                "col": 1,
                "row": 0,
                "sx": 64,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 18,
                "gripOffsetY": 4
          },
          {
                "angleDeg": 30,
                "col": 2,
                "row": 0,
                "sx": 128,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 16,
                "gripOffsetY": 10
          },
          {
                "angleDeg": 45,
                "col": 3,
                "row": 0,
                "sx": 192,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 12,
                "gripOffsetY": 12
          },
          {
                "angleDeg": 60,
                "col": 4,
                "row": 0,
                "sx": 256,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 10,
                "gripOffsetY": 16
          },
          {
                "angleDeg": 75,
                "col": 5,
                "row": 0,
                "sx": 320,
                "sy": 0,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 4,
                "gripOffsetY": 18
          },
          {
                "angleDeg": 90,
                "col": 0,
                "row": 1,
                "sx": 0,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 0,
                "gripOffsetY": 18
          },
          {
                "angleDeg": 105,
                "col": 1,
                "row": 1,
                "sx": 64,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -4,
                "gripOffsetY": 18
          },
          {
                "angleDeg": 120,
                "col": 2,
                "row": 1,
                "sx": 128,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -8,
                "gripOffsetY": 16
          },
          {
                "angleDeg": 135,
                "col": 3,
                "row": 1,
                "sx": 192,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -12,
                "gripOffsetY": 12
          },
          {
                "angleDeg": 150,
                "col": 4,
                "row": 1,
                "sx": 256,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -16,
                "gripOffsetY": 10
          },
          {
                "angleDeg": 165,
                "col": 5,
                "row": 1,
                "sx": 320,
                "sy": 64,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -18,
                "gripOffsetY": 4
          },
          {
                "angleDeg": 180,
                "col": 0,
                "row": 2,
                "sx": 0,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -18,
                "gripOffsetY": 0
          },
          {
                "angleDeg": 195,
                "col": 1,
                "row": 2,
                "sx": 64,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -18,
                "gripOffsetY": -4
          },
          {
                "angleDeg": 210,
                "col": 2,
                "row": 2,
                "sx": 128,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -16,
                "gripOffsetY": -8
          },
          {
                "angleDeg": 225,
                "col": 3,
                "row": 2,
                "sx": 192,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -12,
                "gripOffsetY": -12
          },
          {
                "angleDeg": 240,
                "col": 4,
                "row": 2,
                "sx": 256,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -10,
                "gripOffsetY": -16
          },
          {
                "angleDeg": 255,
                "col": 5,
                "row": 2,
                "sx": 320,
                "sy": 128,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": -4,
                "gripOffsetY": -18
          },
          {
                "angleDeg": 270,
                "col": 0,
                "row": 3,
                "sx": 0,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 0,
                "gripOffsetY": -18
          },
          {
                "angleDeg": 285,
                "col": 1,
                "row": 3,
                "sx": 64,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 4,
                "gripOffsetY": -18
          },
          {
                "angleDeg": 300,
                "col": 2,
                "row": 3,
                "sx": 128,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 10,
                "gripOffsetY": -16
          },
          {
                "angleDeg": 315,
                "col": 3,
                "row": 3,
                "sx": 192,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 12,
                "gripOffsetY": -12
          },
          {
                "angleDeg": 330,
                "col": 4,
                "row": 3,
                "sx": 256,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 16,
                "gripOffsetY": -10
          },
          {
                "angleDeg": 345,
                "col": 5,
                "row": 3,
                "sx": 320,
                "sy": 192,
                "sw": 64,
                "sh": 64,
                "shoulderPivotX": 32,
                "shoulderPivotY": 32,
                "gripOffsetX": 18,
                "gripOffsetY": -4
          }
    ],
  },
};

/**
 * Redondea cualquier ángulo en radianes al múltiplo discreto de 15° más cercano (0°..345°).
 */
export function quantizeAngle15Deg(angleRad: number): number {
  if (!Number.isFinite(angleRad)) return 0;
  const rawDeg = (angleRad * 180) / Math.PI;
  const snapped = Math.round(rawDeg / 15) * 15;
  return ((snapped % 360) + 360) % 360;
}

export function snapAngleTo15Rad(angleRad: number): number {
  const deg = quantizeAngle15Deg(angleRad);
  const signedDeg = deg > 180 ? deg - 360 : deg;
  return (signedDeg * Math.PI) / 180;
}

export function getArmAtlasCell(characterId: CharacterId | string, angleRad: number): ArmAngleCell {
  const id: CharacterId =
    characterId === 'gymrat' || characterId === 'santaclo' ? characterId : 'ninja';
  const cfg = ARM_ATLAS_CONFIGS[id];
  const deg = quantizeAngle15Deg(angleRad);
  const idx = Math.floor(deg / 15) % 24;
  return cfg.cells[idx] || cfg.cells[0];
}
