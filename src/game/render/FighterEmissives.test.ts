import test from 'node:test';
import assert from 'node:assert/strict';
import { BotFaction } from '../BotData';
import { PlayerFSMState } from '../PlayerState';
import {
  computeFighterEmissiveNodes,
  getFighterEmissiveProfile,
  renderFighterEmissives,
} from './FighterEmissives';
import type { WorldPointLight } from './webgl/BiomeLighting';

test('FighterEmissives solo activa perfiles en los 5 arquetipos con visores/ópticas/reactor reales', () => {
  const emissiveFactions = [
    BotFaction.Boss_Tank,
    BotFaction.Assassin,
    BotFaction.Sniper,
    BotFaction.MetroCop,
    BotFaction.Mutant,
  ];
  for (const f of emissiveFactions) {
    const profile = getFighterEmissiveProfile(f);
    assert.ok(profile, `Debe existir perfil emisivo para ${f}`);
    assert.ok(profile.emitters.length >= 1, `${f} debe tener al menos 1 foco emisivo`);
  }

  // Ropa / piel normal nunca debe generar brillo falso
  const nonEmissive = [
    BotFaction.Ninja,
    BotFaction.Gymrat,
    BotFaction.Santaclo,
    BotFaction.Thug,
    BotFaction.Punk,
    BotFaction.Soldier,
    BotFaction.Police,
    BotFaction.Cowboy,
    BotFaction.Gangster,
    BotFaction.Biker,
    BotFaction.Zombie,
    BotFaction.Agent,
    BotFaction.Boss_Berserker,
  ];
  for (const f of nonEmissive) {
    assert.equal(getFighterEmissiveProfile(f), null, `${f} no debe tener perfil emisivo falso`);
  }
});

test('computeFighterEmissiveNodes invierte X con facingRight, baja al agacharse y suprime en Dead/Roll/KnockedDown', () => {
  const base = {
    id: 3,
    x: 400,
    y: 350,
    health: 100,
    facingRight: true,
    fsm: PlayerFSMState.Idle,
    faction: BotFaction.Assassin,
  };

  const rightNodes = computeFighterEmissiveNodes(base, 1.0);
  const leftNodes = computeFighterEmissiveNodes({ ...base, facingRight: false }, 1.0);
  assert.equal(rightNodes.length, 1);
  assert.equal(leftNodes.length, 1);
  assert.ok(rightNodes[0].x > base.x - 2, 'Mirando a la derecha el visor debe quedar hacia +X');
  assert.ok(leftNodes[0].x + leftNodes[0].w < base.x + 2, 'Mirando a la izquierda el visor debe quedar hacia -X');

  const crouchNodes = computeFighterEmissiveNodes({ ...base, fsm: PlayerFSMState.Crouch }, 1.0);
  assert.ok(crouchNodes[0].y > rightNodes[0].y, 'Al agacharse el visor debe bajar en Y');

  assert.equal(computeFighterEmissiveNodes({ ...base, health: 0 }, 1.0).length, 0);
  assert.equal(computeFighterEmissiveNodes({ ...base, fsm: PlayerFSMState.Dead }, 1.0).length, 0);
  assert.equal(computeFighterEmissiveNodes({ ...base, fsm: PlayerFSMState.Roll }, 1.0).length, 0);
  assert.equal(computeFighterEmissiveNodes({ ...base, fsm: PlayerFSMState.KnockedDown }, 1.0).length, 0);
});

test('Sniper intensifica su óptica al apuntar y Boss_Tank emite 3 focos + luz puntual sin shadowBlur ni filter', () => {
  const sniperIdle = computeFighterEmissiveNodes(
    { id: 4, x: 300, y: 350, health: 80, facingRight: true, fsm: PlayerFSMState.Idle, faction: BotFaction.Sniper },
    0
  );
  const sniperAim = computeFighterEmissiveNodes(
    {
      id: 4,
      x: 300,
      y: 350,
      health: 80,
      facingRight: true,
      isAiming: true,
      aimFacingRight: false,
      fsm: PlayerFSMState.Idle,
      faction: BotFaction.Sniper,
    },
    0
  );
  assert.ok(sniperAim[0].alpha > sniperIdle[0].alpha, 'La óptica del Sniper debe intensificarse al apuntar');
  assert.ok(sniperAim[0].x < 300, 'Al apuntar a la izquierda debe seguir aimFacingRight');

  const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
  let touchedShadow = false;
  let touchedFilter = false;
  const mockCtx = {
    globalAlpha: 1,
    fillStyle: '',
    set shadowBlur(_v: number) {
      touchedShadow = true;
    },
    set filter(_v: string) {
      touchedFilter = true;
    },
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push({ x, y, w, h });
    },
  } as unknown as CanvasRenderingContext2D;

  const dynLights: WorldPointLight[] = [];
  const drawn = renderFighterEmissives(
    mockCtx,
    [
      { id: 1, x: 200, y: 350, health: 100, facingRight: true, fsm: PlayerFSMState.Idle, faction: BotFaction.Ninja },
      { id: 5, x: 600, y: 350, health: 220, facingRight: false, fsm: PlayerFSMState.Run, faction: BotFaction.Boss_Tank },
    ],
    1.25,
    dynLights,
    8
  );

  assert.equal(drawn, 3, 'Boss_Tank debe pintar sus 3 focos (visor, sensor frontal, reactor) y Ninja 0');
  assert.equal(rects.length, 3);
  assert.equal(dynLights.length, 1, 'Boss_Tank debe añadir exactamente 1 luz puntual de reactor');
  assert.equal(touchedShadow, false);
  assert.equal(touchedFilter, false);
});

test('FighterEmissives aplica liveHeadDx/Dy y liveTorsoDx/Dy sobre emisores y luz puntual de Boss_Tank', () => {
  const baseTank = {
    id: 9,
    x: 500,
    y: 420,
    health: 220,
    facingRight: true,
    fsm: PlayerFSMState.Run,
    faction: BotFaction.Boss_Tank,
  };
  const shiftedTank = {
    ...baseTank,
    liveHeadDx: 4,
    liveHeadDy: -3,
    liveTorsoDx: 2,
    liveTorsoDy: 5,
  };

  const baseNodes = computeFighterEmissiveNodes(baseTank, 0.5);
  const shiftedNodes = computeFighterEmissiveNodes(shiftedTank, 0.5);
  assert.equal(baseNodes.length, 3);
  assert.equal(shiftedNodes.length, 3);

  // Focos 0 y 1 son region='head' (+4, -3)
  assert.equal(shiftedNodes[0].x - baseNodes[0].x, 4);
  assert.equal(shiftedNodes[0].y - baseNodes[0].y, -3);
  assert.equal(shiftedNodes[1].x - baseNodes[1].x, 4);
  assert.equal(shiftedNodes[1].y - baseNodes[1].y, -3);

  // Foco 2 es region='torso' (+2, +5)
  assert.equal(shiftedNodes[2].x - baseNodes[2].x, 2);
  assert.equal(shiftedNodes[2].y - baseNodes[2].y, 5);

  const baseLights: WorldPointLight[] = [];
  const shiftedLights: WorldPointLight[] = [];
  renderFighterEmissives(null, [baseTank], 0.5, baseLights, 8);
  renderFighterEmissives(null, [shiftedTank], 0.5, shiftedLights, 8);
  assert.equal(baseLights.length, 1);
  assert.equal(shiftedLights.length, 1);
  assert.equal(shiftedLights[0].x - baseLights[0].x, 2);
  assert.equal(shiftedLights[0].y - baseLights[0].y, 5);
});
