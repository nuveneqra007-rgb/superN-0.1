// =============================================================
// PlayerController.ts — Controlador de Movimiento 2D Arcade
// Sensación: seca, instantánea y responsiva estilo Superfighters Deluxe
// SIN inercia ni aceleración suave. Tipado estricto sin `any`.
// =============================================================

import { CONTROLS, isAnyPressed } from './Controls';

/**
 * Parámetros de configuración ajustables para calibrar el 'game feel'.
 */
export const PLAYER_CONFIG = {
  // Velocidades horizontales con inercia progresiva estilo Superfighters (px/s)
  INITIAL_WALK_SPEED: 125,     // Velocidad inicial al comenzar a caminar
  WALK_SPEED: 160,             // Velocidad de caminata base
  RUN_THRESHOLD: 200,          // Umbral de velocidad para cambio automático a animación Run
  RUN_SPEED: 310,              // Velocidad máxima de carrera (Run)

  // Inercia y aceleración progresiva (px/s²) estilo Superfighters
  ACCELERATION: 420,           // Al mantener pulsada la dirección: gana velocidad progresivamente
  DECELERATION: 460,           // Al soltar la tecla: frena gradualmente (inercia)
  TURN_DECELERATION: 920,      // Frenado con derrape al invertir bruscamente la dirección

  // Salto y Gravedad asimétrica (caída más rápida que la subida)
  JUMP_FORCE: 560,             // Impulso vertical hacia arriba (vy = -JUMP_FORCE)
  GRAVITY_RISE: 1200,          // Gravedad mientras sube (px/s²)
  GRAVITY_FALL: 1950,          // Gravedad reforzada mientras cae para caída rápida (px/s²)
  TERMINAL_VELOCITY: 850,      // Velocidad máxima de caída vertical (px/s)
  VARIABLE_JUMP_CUTOFF: 0.5,   // Multiplicador al soltar el botón de salto en el aire

  // Tiempos de gracia (segundos)
  COYOTE_TIME: 0.09,           // ~90 ms tras abandonar una plataforma
  JUMP_BUFFER: 0.10,           // ~100 ms para registrar pulsación previa al aterrizaje

  // Rodar (Roll)
  ROLL_SPEED: 420,             // Impulso constante durante la rodada (px/s)
  ROLL_DURATION: 0.35,         // Duración sincronizada de los 7 frames (~350 ms, 50ms por frame)
  ROLL_COOLDOWN: 0.25,         // Cooldown posterior (~250 ms)
  ROLL_INVULNERABLE_DURATION: 0.31, // Cubre el giro activo completo dejando solo la recuperación final

  // Dimensiones del collider (px)
  HITBOX_WIDTH: 34,
  HITBOX_HEIGHT_STAND: 64,
  HITBOX_HEIGHT_ROLL: 34,
} as const;

/**
 * Estados finitos del jugador (FSM)
 */
export enum PlayerState {
  Idle = 'Idle',
  Walk = 'Walk',
  Run = 'Run',
  Jump = 'Jump',
  Fall = 'Fall',
  Roll = 'Roll',
}

/**
 * Entrada procesada por frame
 */
export interface PlayerInput {
  moveDir: -1 | 0 | 1;   // Dirección horizontal: -1 (izq), 0 (quieto), 1 (der)
  run: boolean;          // Mantener presionado correr
  jump: boolean;         // Pulsación inicial de salto (trigger)
  jumpHeld: boolean;     // Mantener pulsado botón de salto
  roll: boolean;         // Pulsación de rodar (trigger)
  dropThrough?: boolean; // Bajar a través de plataformas one-way (abajo + salto)
}

/**
 * Rectángulo de colisión del entorno (plataformas y paredes)
 */
export interface PlatformCollider {
  x: number;
  y: number;
  w: number;
  h: number;
  isOneWay?: boolean;
}

export class PlayerController {
  // Identificador de Jugador público: 1 = Jugador 1, 2 = Jugador 2
  public player_id: 1 | 2 = 1;
  public playerId: 1 | 2 = 1;
  public input_prefix: string = 'p1_';

  // Posición en el centro del personaje
  public x: number;
  public y: number;

  // Velocidades en px/s
  public vx: number = 0;
  public vy: number = 0;

  // Estado FSM
  public state: PlayerState = PlayerState.Idle;

  // Orientación del sprite (true = mira a la derecha, false = mira a la izquierda)
  public facingRight: boolean = true;

  // Estado del suelo
  public isOnFloor: boolean = false;

  // Flag opcional de invulnerabilidad (durante los primeros frames de Roll o reanimación)
  public isInvulnerable: boolean = false;
  public invulnerableTicks: number = 0;

  // Flag de disparo con pistolas a una mano (limita la velocidad a caminar y no correr)
  public isShootingPistol: boolean = false;

  // Flag de arma pesada equipada (Rifle / Escopeta): reduce velocidad y desactiva carrera
  public hasHeavyRifleEquipped: boolean = false;
  // Flag de ametralladora pesada M60: reduce velocidad de movimiento un 50%
  public hasHeavyM60Equipped: boolean = false;
  // Flag de parálisis eléctrica (ShockBaton): impide moverse/saltar/rodar temporalmente
  public isParalyzed: boolean = false;
  // Flag de disparo activo con rifle
  public isShootingRifle: boolean = false;

  // Flag de animación activa de lanzamiento (throw_up): se detiene o camina a velocidad de caminata
  public isThrowing: boolean = false;

  // Altura actual interna del collider
  private _hitboxHeight: number = PLAYER_CONFIG.HITBOX_HEIGHT_STAND;

  // Temporizadores internos (en segundos)
  private coyoteTimer: number = 0;
  private jumpBufferTimer: number = 0;
  private rollTimer: number = 0;
  private rollCooldownTimer: number = 0;
  private rollDirection: -1 | 1 = 1;
  private dropThroughTimer: number = 0;

  constructor(initialX: number, initialY: number, facingRight: boolean = true, playerId: 1 | 2 = 1) {
    this.x = initialX;
    this.y = initialY;
    this.facingRight = facingRight;
    this.rollDirection = facingRight ? 1 : -1;
    this.setPlayerId(playerId);
  }

  /**
   * Configura el identificador del jugador y su prefijo de control.
   */
  public setPlayerId(id: 1 | 2): void {
    this.player_id = id;
    this.playerId = id;
    this.input_prefix = id === 1 ? 'p1_' : 'p2_';
  }

  /**
   * Lee y procesa las teclas de movimiento asignadas de forma completamente independiente
   * según el player_id del Ninja.
   * Si player_id == 1, lee exclusivamente las teclas de P1 (ej. WASD o Flechas según esquema).
   * Si player_id == 2, lee exclusivamente las teclas de P2 (ej. Flechas o WASD según esquema).
   *
   * ARREGLO DEL ROLL:
   * La combinación (Abajo + Movimiento) comprueba estrictamente el player_id del controlador
   * para que SÓLO el personaje cuya tecla asignada fue presionada ruede, evitando que ambos
   * rueden a la vez o se interfieran. Si el personaje no se mueve en horizontal (moveDir === 0),
   * presionar abajo únicamente agacha (Crouch), NUNCA rueda.
   */
  public readInput(
    keys: Record<string, boolean>,
    keysJustPressed: Record<string, boolean>,
    is1v1: boolean = true,
    scheme: 'wasd_p1' | 'arrows_p1' = 'wasd_p1'
  ): PlayerInput {
    const bindings = !is1v1
      ? CONTROLS.SOLO
      : this.player_id === 1
      ? (scheme === 'wasd_p1' ? CONTROLS.LOCAL_1V1_P1 : CONTROLS.LOCAL_1V1_P2)
      : (scheme === 'wasd_p1' ? CONTROLS.LOCAL_1V1_P2 : CONTROLS.LOCAL_1V1_P1);

    const leftKey = isAnyPressed(keys, bindings.left);
    const rightKey = isAnyPressed(keys, bindings.right);
    const upKey = isAnyPressed(keys, bindings.up);
    const upJustPressed = isAnyPressed(keysJustPressed, bindings.up);
    const downKey = isAnyPressed(keys, bindings.down);
    const downJustPressed = isAnyPressed(keysJustPressed, bindings.down);
    const runHeld = isAnyPressed(keys, bindings.run);
    const runJustPressed = isAnyPressed(keysJustPressed, bindings.run);
    const leftJustPressed = isAnyPressed(keysJustPressed, bindings.left);
    const rightJustPressed = isAnyPressed(keysJustPressed, bindings.right);
    const dirJustPressed = (leftJustPressed && !rightKey) || (rightJustPressed && !leftKey);

    let moveDir: -1 | 0 | 1 = 0;
    if (leftKey && !rightKey) moveDir = -1;
    else if (rightKey && !leftKey) moveDir = 1;

    // Validación estricta del Roll (Abajo + Movimiento / Abajo + Rodar):
    // Se activa al presionar Abajo mientras se mueve,
    // o al presionar dirección mientras se mantiene Abajo,
    // o al presionar Rodar (Run) mientras se presiona o mantiene Abajo.
    const roll =
      (moveDir !== 0 && downJustPressed) ||
      (downKey && dirJustPressed && moveDir !== 0) ||
      (downKey && runJustPressed) ||
      (downJustPressed && runHeld);
    const dropThrough = downKey && upJustPressed;

    return {
      moveDir,
      run: runHeld,
      jump: upJustPressed && !dropThrough,
      jumpHeld: upKey,
      roll: roll && !dropThrough,
      dropThrough,
    };
  }

  /**
   * Lee y procesa las acciones de combate asignadas según el player_id y modo de juego.
   */
  public readCombatInput(
    keys: Record<string, boolean>,
    keysJustPressed: Record<string, boolean>,
    is1v1: boolean = true,
    scheme: 'wasd_p1' | 'arrows_p1' = 'wasd_p1'
  ) {
    const bindings = !is1v1
      ? CONTROLS.SOLO
      : this.player_id === 1
      ? (scheme === 'wasd_p1' ? CONTROLS.LOCAL_1V1_P1 : CONTROLS.LOCAL_1V1_P2)
      : (scheme === 'wasd_p1' ? CONTROLS.LOCAL_1V1_P2 : CONTROLS.LOCAL_1V1_P1);

    const melee = isAnyPressed(keys, bindings.melee);
    const meleeJust = isAnyPressed(keysJustPressed, bindings.melee);
    const fire = isAnyPressed(keys, bindings.fire);
    const fireJust = isAnyPressed(keysJustPressed, bindings.fire);
    const throwGrenade = isAnyPressed(keys, bindings.grenade);
    const throwJust = isAnyPressed(keysJustPressed, bindings.grenade);
    const slot1Just = bindings.weaponSlot1 ? isAnyPressed(keysJustPressed, bindings.weaponSlot1) : false;
    const slot2Just = bindings.weaponSlot2 ? isAnyPressed(keysJustPressed, bindings.weaponSlot2) : false;
    const slot3Just = bindings.weaponSlot3 ? isAnyPressed(keysJustPressed, bindings.weaponSlot3) : false;
    const slot4Just = bindings.weaponSlot4 ? isAnyPressed(keysJustPressed, bindings.weaponSlot4) : false;

    return { melee, meleeJust, fire, fireJust, throwGrenade, throwJust, slot1Just, slot2Just, slot3Just, slot4Just };
  }

  /**
   * Getter para indicar si el sprite debe dibujarse volteado horizontalmente.
   * flipX = true cuando mira hacia la izquierda.
   */
  public get flipX(): boolean {
    return !this.facingRight;
  }

  /**
   * Altura actual del hitbox (se reduce al rodar).
   */
  public get currentHitboxHeight(): number {
    return this._hitboxHeight;
  }

  public get currentHitboxWidth(): number {
    return PLAYER_CONFIG.HITBOX_WIDTH;
  }

  /**
   * Progreso de la rodada actual de 0.0 (inicio) a 1.0 (final).
   */
  public get rollProgress(): number {
    if (this.rollTimer <= 0) return 0;
    return Math.min(1, Math.max(0, 1 - (this.rollTimer / PLAYER_CONFIG.ROLL_DURATION)));
  }

  /**
   * Verdadero únicamente mientras la rodada está físicamente activa (impide render congelado en frame 0).
   */
  public get isActivelyRolling(): boolean {
    return this.rollTimer > 0 && this.state === PlayerState.Roll;
  }

  /**
   * Cancela limpiamente cualquier rodada en curso restaurando el collider anclado a pies.
   */
  public cancelRoll(preserveFeet: boolean = true): void {
    if (preserveFeet) {
      this.setHitboxHeight(PLAYER_CONFIG.HITBOX_HEIGHT_STAND);
    } else {
      this._hitboxHeight = PLAYER_CONFIG.HITBOX_HEIGHT_STAND;
    }
    this.rollTimer = 0;
    this.isInvulnerable = this.invulnerableTicks > 0;
    if (this.state === PlayerState.Roll) {
      this.state = this.isOnFloor ? PlayerState.Idle : PlayerState.Fall;
    }
  }

  /**
   * Inicia una rodada física completa (útil para rodadas de recuperación sincronizadas con el controlador).
   */
  public triggerRoll(direction?: -1 | 1): void {
    const dir: -1 | 1 = direction ?? (this.facingRight ? 1 : -1);
    this.rollDirection = dir;
    this.facingRight = dir > 0;
    this.rollTimer = PLAYER_CONFIG.ROLL_DURATION;
    this.isInvulnerable = true;
    this.state = PlayerState.Roll;
    this.vx = dir * PLAYER_CONFIG.ROLL_SPEED;
    this.setHitboxHeight(PLAYER_CONFIG.HITBOX_HEIGHT_ROLL);
  }

  /**
   * Modifica la altura del collider manteniendo los pies firmemente anclados al suelo.
   */
  private setHitboxHeight(newHeight: number): void {
    if (this._hitboxHeight === newHeight) return;
    const oldHalf = this._hitboxHeight / 2;
    const newHalf = newHeight / 2;
    // Anclaje en los pies: desplazar el centro Y exactamente la diferencia
    this.y += (oldHalf - newHalf);
    this._hitboxHeight = newHeight;
  }

  /**
   * Actualización principal del frame con paso de tiempo delta (dt en segundos).
   */
  public update(dt: number, input: PlayerInput, platforms: PlatformCollider[]): void {
    if (dt <= 0) return;
    // Prevenir delta times excesivos tras pausas o pérdida de foco
    const clampedDt = Math.min(dt, 0.05);

    // 1. Actualizar temporizadores
    this.updateTimers(clampedDt, input);

    // 2. Gestionar la rodada (Roll)
    const isRolling = this.handleRoll(clampedDt, input);

    if (!isRolling) {
      // 3. Movimiento horizontal progresivo con inercia estilo Superfighters
      this.handleHorizontalMovement(input, clampedDt);

      // 4. Salto con Coyote time, Jump buffer y corte variable
      this.handleJump(input);
    }

    // 5. Aplicar gravedad asimétrica y velocidad terminal
    this.applyGravity(clampedDt);

    // 6. Integración de posición y resolución de colisiones sólida
    this.integrateAndCollide(clampedDt, platforms);

    // 7. Determinar estado FSM final para este frame
    this.updateState(input);
  }

  /**
   * Actualiza los temporizadores de salto, coyote, cooldown de roll y descenso.
   */
  private updateTimers(dt: number, input: PlayerInput): void {
    // Coyote time: se reinicia si está en el suelo, decrece si está en el aire
    if (this.isOnFloor) {
      this.coyoteTimer = PLAYER_CONFIG.COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    // Jump buffer: almacena la intención de saltar por ~100 ms
    if (input.jump) {
      this.jumpBufferTimer = PLAYER_CONFIG.JUMP_BUFFER;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    // Cooldown de rodada
    if (this.rollCooldownTimer > 0) {
      this.rollCooldownTimer = Math.max(0, this.rollCooldownTimer - dt);
    }

    if (this.invulnerableTicks > 0) {
      this.invulnerableTicks--;
      if (this.invulnerableTicks <= 0 && this.rollTimer <= 0) {
        this.isInvulnerable = false;
      }
    }

    // Descenso de plataformas one-way
    if (input.dropThrough) {
      this.dropThroughTimer = 0.25;
    } else if (this.dropThroughTimer > 0) {
      this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
    }
  }

  /**
   * Manejo de la acción de rodar (Roll).
   * Devuelve true si el personaje está actualmente rodando.
   */
  private handleRoll(dt: number, input: PlayerInput): boolean {
    // Si ya está rodando:
    if (this.rollTimer > 0) {
      this.rollTimer -= dt;

      // Velocidad constante y fija en la dirección bloqueada del roll
      this.vx = this.rollDirection * PLAYER_CONFIG.ROLL_SPEED;

      // Ventana inicial de invulnerabilidad
      const elapsed = PLAYER_CONFIG.ROLL_DURATION - this.rollTimer;
      this.isInvulnerable =
        this.invulnerableTicks > 0 || elapsed <= PLAYER_CONFIG.ROLL_INVULNERABLE_DURATION;

      if (this.rollTimer <= 0) {
        // Roll completado: aplicar cooldown y restaurar altura del hitbox manteniendo los pies
        this.rollTimer = 0;
        this.isInvulnerable = this.invulnerableTicks > 0;
        this.rollCooldownTimer = PLAYER_CONFIG.ROLL_COOLDOWN;
        this.setHitboxHeight(PLAYER_CONFIG.HITBOX_HEIGHT_STAND);

        // Transición: si el jugador mantiene pulsada la dirección, continuar en carrera/caminata
        if (input.moveDir !== 0) {
          if (input.moveDir === this.rollDirection) {
            this.vx = this.rollDirection * (PLAYER_CONFIG.RUN_THRESHOLD + 20);
          } else {
            this.vx = input.moveDir * PLAYER_CONFIG.INITIAL_WALK_SPEED;
            this.facingRight = input.moveDir > 0;
          }
        } else {
          // Si no presiona dirección, desacelerar gradualmente con inercia residual hacia idle
          this.vx = this.rollDirection * (PLAYER_CONFIG.WALK_SPEED * 0.85);
        }
      }
      return true;
    }

    // Iniciar rodada si se cumplen todas las condiciones:
    // - Input de roll activo
    // - En el suelo
    // - Cooldown finalizado
    if (input.roll && this.isOnFloor && this.rollCooldownTimer <= 0 && !this.isParalyzed) {
      this.rollTimer = PLAYER_CONFIG.ROLL_DURATION;
      // Impulso en la dirección que mira; si se presiona una dirección, usarla
      if (input.moveDir !== 0) {
        this.facingRight = input.moveDir > 0;
      }
      this.rollDirection = this.facingRight ? 1 : -1;
      this.vx = this.rollDirection * PLAYER_CONFIG.ROLL_SPEED;
      this.isInvulnerable = true;
      this.setHitboxHeight(PLAYER_CONFIG.HITBOX_HEIGHT_ROLL);
      this.state = PlayerState.Roll;
      return true;
    }

    this.isInvulnerable = this.invulnerableTicks > 0;
    return false;
  }

  /**
   * Movimiento horizontal con inercia progresiva estilo Superfighters (sin tecla extra).
   * Al pulsar la dirección: arranca lento en Walk.
   * Al mantenerla: acelera progresivamente hasta Run.
   * Al soltar: frena gradualmente (inercia) de Run a Walk y a Idle.
   */
  private handleHorizontalMovement(input: PlayerInput, dt: number): void {
    if (this.isParalyzed) {
      this.vx = 0;
      return;
    }

    if (this.hasHeavyM60Equipped) {
      if (input.moveDir === 0) {
        this.vx = 0;
      } else {
        const targetDir = input.moveDir;
        this.facingRight = targetDir > 0;
        this.rollDirection = targetDir;
        this.vx = targetDir * (PLAYER_CONFIG.WALK_SPEED * 0.5);
      }
      return;
    }

    if (this.hasHeavyRifleEquipped || this.isShootingRifle) {
      if (input.moveDir === 0) {
        this.vx = 0;
      } else {
        const targetDir = input.moveDir;
        this.facingRight = targetDir > 0;
        this.rollDirection = targetDir;
        // Velocidad reducida por peso del arma (se siente más pesado, 130 px/s vs 160 px/s) y no puede correr
        const heavyWalkSpeed = PLAYER_CONFIG.WALK_SPEED * 0.82;
        this.vx = targetDir * heavyWalkSpeed;
      }
      return;
    }

    if (this.isShootingPistol) {
      if (input.moveDir === 0) {
        this.vx = 0;
      } else {
        const targetDir = input.moveDir;
        this.facingRight = targetDir > 0;
        this.rollDirection = targetDir;
        // Velocidad limitada estrictamente a caminar: no puede correr
        this.vx = targetDir * PLAYER_CONFIG.WALK_SPEED;
      }
      return;
    }

    if (this.isThrowing) {
      // Movimiento: El personaje se detiene mientras ejecuta el lanzamiento
      this.vx = 0;
      if (input.moveDir !== 0) {
        this.facingRight = input.moveDir > 0;
      }
      return;
    }

    if (input.moveDir === 0) {
      // Al soltar la tecla: frena gradualmente (inercia)
      if (Math.abs(this.vx) > 0) {
        const sign = Math.sign(this.vx);
        const nextSpeed = Math.abs(this.vx) - PLAYER_CONFIG.DECELERATION * dt;
        if (nextSpeed <= 10) {
          this.vx = 0;
        } else {
          this.vx = sign * nextSpeed;
        }
      }
    } else {
      // Tecla de dirección pulsada: orientar personaje (flip_h)
      const targetDir = input.moveDir;
      this.facingRight = targetDir > 0;
      this.rollDirection = targetDir;

      // Si se mueve en sentido contrario al actual, derrape/frenado antes de acelerar
      if (this.vx !== 0 && Math.sign(this.vx) !== targetDir) {
        const speed = Math.abs(this.vx) - PLAYER_CONFIG.TURN_DECELERATION * dt;
        if (speed <= 0) {
          this.vx = targetDir * PLAYER_CONFIG.INITIAL_WALK_SPEED;
        } else {
          this.vx = Math.sign(this.vx) * speed;
        }
      } else {
        // Mismo sentido o arranque desde parado:
        // Si estaba detenido o a velocidad muy baja, arrancar a paso lento inicial (Walk)
        if (Math.abs(this.vx) < PLAYER_CONFIG.INITIAL_WALK_SPEED) {
          this.vx = targetDir * PLAYER_CONFIG.INITIAL_WALK_SPEED;
        }
        // Al mantener presionada la tecla: gana velocidad progresivamente hacia RUN_SPEED
        const currentSpeed = Math.abs(this.vx);
        const acceleratedSpeed = Math.min(
          PLAYER_CONFIG.RUN_SPEED,
          currentSpeed + PLAYER_CONFIG.ACCELERATION * dt
        );
        this.vx = targetDir * acceleratedSpeed;
      }
    }
  }

  /**
   * Sistema de salto con coyote time, jump buffer y corte al soltar.
   */
  private handleJump(input: PlayerInput): void {
    if (this.isParalyzed) return;
    const canJump = this.isOnFloor || this.coyoteTimer > 0;
    const wantsToJump = this.jumpBufferTimer > 0;

    if (wantsToJump && canJump && this.rollTimer <= 0) {
      // Impulso vertical instantáneo
      this.vy = -PLAYER_CONFIG.JUMP_FORCE;
      this.isOnFloor = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
    }

    // Salto variable: si se suelta el botón mientras asciende, cortar la velocidad vertical
    if (!input.jumpHeld && this.vy < 0) {
      this.vy *= PLAYER_CONFIG.VARIABLE_JUMP_CUTOFF;
    }
  }

  /**
   * Gravedad asimétrica: la caída es más rápida que la subida.
   */
  private applyGravity(dt: number): void {
    // Si está en el suelo y no tiene impulso hacia arriba, mantener vy = 0
    if (this.isOnFloor && this.vy >= 0) {
      this.vy = 0;
      return;
    }

    // Seleccionar gravedad según la dirección vertical:
    // Al caer (vy >= 0) se aplica GRAVITY_FALL para una caída ágil y seca
    const currentGravity = this.vy >= 0 ? PLAYER_CONFIG.GRAVITY_FALL : PLAYER_CONFIG.GRAVITY_RISE;
    this.vy += currentGravity * dt;

    // Limitar a la velocidad terminal de caída
    if (this.vy > PLAYER_CONFIG.TERMINAL_VELOCITY) {
      this.vy = PLAYER_CONFIG.TERMINAL_VELOCITY;
    }
  }

  /**
   * Integración de movimiento y resolución sólida de colisiones frente a plataformas del mapa.
   * Evita desbordes y colisiones erróneas con el suelo como si fueran paredes.
   */
  private integrateAndCollide(dt: number, platforms: PlatformCollider[]): void {
    const halfWidth = this.currentHitboxWidth / 2;
    const halfHeight = this.currentHitboxHeight / 2;

    // Sub-stepping: evita tunneling en caídas rápidas o knockbacks fuertes
    const totalDx = Math.abs(this.vx * dt);
    const totalDy = Math.abs(this.vy * dt);
    const steps = Math.min(10, Math.max(1, Math.ceil(Math.max(totalDx, totalDy) / 8)));
    const stepDt = dt / steps;

    this.isOnFloor = false;

    for (let step = 0; step < steps; step++) {
      // 1. Movimiento horizontal
      const prevX = this.x;
      this.x += this.vx * stepDt;

      // Colisión horizontal: SÓLO con paredes sólidas (nunca suelo ni techos)
      for (const plat of platforms) {
        if (plat.isOneWay) continue;

        const platRight = plat.x + plat.w;
        const platBottom = plat.y + plat.h;

        const feetY = this.y + halfHeight;
        const headY = this.y - halfHeight;

        // Si los pies están a nivel o por encima de la superficie, o la cabeza por debajo de la base,
        // NO es una pared lateral — es suelo o techo
        if (feetY <= plat.y + 4 || headY >= platBottom - 4) {
          continue;
        }

        // Colisión contra pared izquierda de plataforma (moviéndose hacia la derecha)
        if (this.vx > 0 && prevX + halfWidth <= plat.x + 2 && this.x + halfWidth > plat.x) {
          this.x = plat.x - halfWidth;
          this.vx = 0;
        }
        // Colisión contra pared derecha de plataforma (moviéndose hacia la izquierda)
        else if (this.vx < 0 && prevX - halfWidth >= platRight - 2 && this.x - halfWidth < platRight) {
          this.x = platRight + halfWidth;
          this.vx = 0;
        }
      }

      // 2. Movimiento vertical
      const prevY = this.y;
      this.y += this.vy * stepDt;

      // Colisión vertical
      for (const plat of platforms) {
        const isOneWay = !!plat.isOneWay;
        if (isOneWay && this.dropThroughTimer > 0) continue;

        const platRight = plat.x + plat.w;
        const platBottom = plat.y + plat.h;

        // Debe haber solapamiento horizontal
        const overlapX = (this.x + halfWidth > plat.x + 2) && (this.x - halfWidth < platRight - 2);
        if (!overlapX) continue;

        const prevFeet = prevY + halfHeight;
        const currentFeet = this.y + halfHeight;
        const prevHead = prevY - halfHeight;
        const currentHead = this.y - halfHeight;

        if (isOneWay) {
          // Plataformas one-way: aterrizaje sólo desde arriba cayendo
          if (this.vy >= 0 && prevFeet <= plat.y + 8 && currentFeet >= plat.y) {
            this.y = plat.y - halfHeight;
            this.vy = 0;
            this.isOnFloor = true;
          }
        } else {
          // Plataforma sólida
          // Aterrizaje en el suelo
          if (this.vy >= 0 && prevFeet <= plat.y + 12 && currentFeet >= plat.y) {
            this.y = plat.y - halfHeight;
            this.vy = 0;
            this.isOnFloor = true;
          }
          // Golpe contra techo
          else if (this.vy < 0 && prevHead >= platBottom - 12 && currentHead <= platBottom) {
            this.y = platBottom + halfHeight;
            this.vy = 0;
          }
          // Resolución de penetración AABB (MTV) para evitar atravesar bloques sólidos
          else if (currentFeet > plat.y && currentHead < platBottom) {
            const overlapTop = currentFeet - plat.y;
            const overlapBottom = platBottom - currentHead;
            const overlapLeft = this.x + halfWidth - plat.x;
            const overlapRight = platRight - (this.x - halfWidth);

            if (this.vy >= 0 && overlapTop <= halfHeight + 8 && overlapTop <= overlapBottom) {
              this.y = plat.y - halfHeight;
              this.vy = 0;
              this.isOnFloor = true;
            } else {
              const minOverlap = Math.min(overlapTop, overlapBottom, overlapLeft, overlapRight);
              if (minOverlap === overlapTop) {
                this.y = plat.y - halfHeight;
                if (this.vy > 0) this.vy = 0;
                this.isOnFloor = true;
              } else if (minOverlap === overlapBottom) {
                this.y = platBottom + halfHeight;
                if (this.vy < 0) this.vy = 0;
              } else if (minOverlap === overlapLeft) {
                this.x = plat.x - halfWidth;
                if (this.vx > 0) this.vx = 0;
              } else {
                this.x = platRight + halfWidth;
                if (this.vx < 0) this.vx = 0;
              }
            }
          }
        }
      }
    }

    // Apoyo continuo: si vy >= 0 y estamos sobre una plataforma superior, fijar al suelo
    if (!this.isOnFloor && this.vy >= 0) {
      const currentFeet = this.y + halfHeight;
      for (const plat of platforms) {
        if (plat.isOneWay && this.dropThroughTimer > 0) continue;
        const platRight = plat.x + plat.w;
        const overlapX = (this.x + halfWidth > plat.x + 2) && (this.x - halfWidth < platRight - 2);
        if (overlapX) {
          // Si los pies están dentro de un margen estrecho (0 a 5px de la superficie)
          if (currentFeet >= plat.y - 1 && currentFeet <= plat.y + 5) {
            this.y = plat.y - halfHeight;
            this.vy = 0;
            this.isOnFloor = true;
            break;
          }
        }
      }
    }

    // 3. Límites estrictos de la arena (impiden desbordes o salir de órbita)
    const minX = halfWidth + 10;
    const maxX = 960 - halfWidth - 10;
    if (this.x < minX) {
      this.x = minX;
      this.vx = 0;
    } else if (this.x > maxX) {
      this.x = maxX;
      this.vx = 0;
    }

    if (this.y < halfHeight) {
      this.y = halfHeight;
      if (this.vy < 0) this.vy = 0;
    }
  }

  /**
   * Actualiza el estado de la máquina de estados FSM según la física actual.
   * Transición automática fluida entre Idle, Walk y Run basada en velocidad e inercia.
   */
  private updateState(input: PlayerInput): void {
    // Si está rodando, mantener estado Roll
    if (this.rollTimer > 0) {
      this.state = PlayerState.Roll;
      return;
    }

    // En el aire
    if (!this.isOnFloor) {
      this.state = this.vy < 0 ? PlayerState.Jump : PlayerState.Fall;
      return;
    }

    // En el suelo: transición fluida entre Idle, Walk y Run con inercia
    if (this.isThrowing) {
      this.state = PlayerState.Idle;
      return;
    }

    const currentSpeed = Math.abs(this.vx);
    if (currentSpeed <= 10) {
      this.state = PlayerState.Idle;
    } else if (this.hasHeavyM60Equipped || this.hasHeavyRifleEquipped || this.isShootingRifle || this.isShootingPistol) {
      this.state = PlayerState.Walk;
    } else if (currentSpeed >= PLAYER_CONFIG.RUN_THRESHOLD) {
      this.state = PlayerState.Run;
    } else {
      this.state = PlayerState.Walk;
    }
  }

  /**
   * Forzar teletransporte o reaparición en posición específica.
   */
  public setPosition(newX: number, newY: number): void {
    this.x = newX;
    this.y = newY;
    this.vx = 0;
    this.vy = 0;
    this.isOnFloor = false;
    this.rollTimer = 0;
    this.isInvulnerable = false;
    this.state = PlayerState.Idle;
    this._hitboxHeight = PLAYER_CONFIG.HITBOX_HEIGHT_STAND;
  }

  /**
   * Obtener velocidad vectorial actual del controlador
   */
  public getVelocity(): { vx: number; vy: number } {
    return { vx: this.vx, vy: this.vy };
  }

  /**
   * Establecer velocidad vectorial del controlador para sincronización bidireccional
   */
  public setVelocity(vx: number, vy: number): void {
    this.vx = vx;
    this.vy = vy;
  }
}
