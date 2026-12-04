import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMobileAimFromStick,
  computeMobileMovementFromStick,
} from './mobileControlsLogic';

test('Mobile Twin-Thumb: stick izquierdo mueve/corre/agacha y nunca interfiere con salto', () => {
  const idle = computeMobileMovementFromStick(2, -40, 50);
  assert.equal(idle.moveDir, 0);
  assert.equal(idle.sprint, false);
  assert.equal(idle.crouch, false);

  const walkRight = computeMobileMovementFromStick(22, 0, 50);
  assert.equal(walkRight.moveDir, 1);
  assert.equal(walkRight.sprint, false);

  const sprintLeft = computeMobileMovementFromStick(-45, 0, 50);
  assert.equal(sprintLeft.moveDir, -1);
  assert.equal(sprintLeft.sprint, true);

  const crouch = computeMobileMovementFromStick(0, 35, 50);
  assert.equal(crouch.crouch, true);
});

test('Mobile Twin-Thumb: stick derecho de disparo detecta tap, apunta 360° y activa autoFire al borde', () => {
  const tap = computeMobileAimFromStick(4, -3, 50, true);
  assert.equal(tap.isDraggingAim, false);
  assert.equal(tap.autoFire, false);
  assert.equal(tap.facingRight, true);

  const aimUpRight = computeMobileAimFromStick(30, -30, 50, false);
  assert.equal(aimUpRight.isDraggingAim, true);
  assert.equal(aimUpRight.facingRight, true);
  assert.ok(Math.abs(aimUpRight.aimAngle - -Math.PI / 4) < 0.02);
  assert.equal(aimUpRight.autoFire, false);

  const aimDownLeftEdge = computeMobileAimFromStick(-46, 20, 50, true);
  assert.equal(aimDownLeftEdge.isDraggingAim, true);
  assert.equal(aimDownLeftEdge.facingRight, false);
  assert.ok(aimDownLeftEdge.aimAngle > 0.3);
  assert.equal(aimDownLeftEdge.autoFire, true);
});
