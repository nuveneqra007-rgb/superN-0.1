import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGroundedShadow,
  computeGroundedShadowInto,
  createGroundedShadowScratch,
  drawGroundedShadow,
} from './GroundedShadow';
import { PlayerFSMState } from '../PlayerState';
import type { PhysicsRect } from '../PhysicsStep';

const PLATFORMS: readonly PhysicsRect[] = [
  { x: 0, y: 501, w: 960, h: 40 },
  { x: 300, y: 380, w: 120, h: 16 },
];

test('GroundedShadow: anclaje a suelas, escala por masa/squash, desvanecido por altura y recorte a borde de plataforma', () => {
  const scratch = createGroundedShadowScratch();

  // 1) Tank (145 kg) tiene sombra más ancha que Assassin (58 kg) en el mismo suelo
  const tankOk = computeGroundedShadowInto(
    {
      x: 160,
      y: 472,
      slug: 'tank',
      onGround: true,
      isAlive: true,
      fsm: PlayerFSMState.Idle,
      rootScaleX: 1,
      platforms: PLATFORMS,
    },
    scratch
  );
  assert.equal(tankOk, true);
  const tankRx = scratch.rxOuter;

  const assassinOk = computeGroundedShadowInto(
    {
      x: 160,
      y: 472,
      slug: 'assassin',
      onGround: true,
      isAlive: true,
      fsm: PlayerFSMState.Idle,
      rootScaleX: 1,
      platforms: PLATFORMS,
    },
    scratch
  );
  assert.equal(assassinOk, true);
  const assassinRx = scratch.rxOuter;
  assert.ok(tankRx > assassinRx, `Tank shadow (${tankRx}) must be wider than Assassin (${assassinRx})`);

  // 2) Squash horizontal (rootScaleX > 1) ensancha la sombra
  computeGroundedShadowInto(
    {
      x: 160,
      y: 472,
      slug: 'assassin',
      onGround: true,
      isAlive: true,
      fsm: PlayerFSMState.Idle,
      rootScaleX: 1.2,
      platforms: PLATFORMS,
    },
    scratch
  );
  assert.ok(scratch.rxOuter > assassinRx, 'Positive horizontal squash must widen shadow');

  // 3) Recorte horizontal exacto en borde de plataforma elevada [300..420]
  const edgeGeom = computeGroundedShadow({
    x: 304,
    y: 350,
    slug: 'ninja',
    onGround: true,
    isAlive: true,
    fsm: PlayerFSMState.Idle,
    platforms: PLATFORMS,
  });
  assert.ok(edgeGeom);
  assert.equal(edgeGeom.clipMinX, 300);
  assert.equal(edgeGeom.clipMaxX, 420);

  // 4) Altura >= 220 px oculta la sombra
  const highGeom = computeGroundedShadow({
    x: 160,
    y: 120,
    slug: 'ninja',
    onGround: false,
    isAlive: true,
    fsm: PlayerFSMState.Jump,
    platforms: PLATFORMS,
  });
  assert.equal(highGeom, null);

  // 5) Luchador muerto oculta la sombra viva
  const deadGeom = computeGroundedShadow({
    x: 160,
    y: 472,
    slug: 'ninja',
    onGround: true,
    isAlive: false,
    fsm: PlayerFSMState.Dead,
    platforms: PLATFORMS,
  });
  assert.equal(deadGeom, null);

  // 6) drawGroundedShadow dibuja 2 elipses con recorte de borde y 0 shadowBlur
  let ellipseCalls = 0;
  let clipCalls = 0;
  const mockCtx = {
    shadowBlur: 0,
    globalAlpha: 1,
    fillStyle: '',
    save() {},
    restore() {},
    beginPath() {},
    rect() {},
    clip() {
      clipCalls++;
    },
    ellipse() {
      ellipseCalls++;
    },
    fill() {},
  } as unknown as CanvasRenderingContext2D;

  drawGroundedShadow(mockCtx, edgeGeom);
  assert.equal(ellipseCalls, 2, 'Double-layer shadow must render outer penumbra + inner core');
  assert.equal(clipCalls, 1, 'Shadow extending past platform edge must clip horizontally');
  assert.equal(mockCtx.shadowBlur, 0, 'Must never touch shadowBlur');
});
