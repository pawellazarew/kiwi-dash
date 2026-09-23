// ============================================================
// Kiwi Dash — константы и тюнинг
// ============================================================

export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;

export const GROUND_Y = 446;          // линия, на которой стоят лапки киви
export const KIWI_X = 230;            // фиксированный экранный X киви

export const BASE_RUN_SPEED = 430;    // px/s — скорость прокрутки мира
export const GRAVITY = 2600;          // px/s^2
export const JUMP_V = 1000;           // px/s — начальная скорость прыжка

export const STAND_W = 44, STAND_H = 54;
export const SLIDE_W = 60, SLIDE_H = 30;

export const PENALTY_MS = 2000;       // штраф времени за падение
export const INVULN_MS = 900;         // неуязвимость после респауна

export const COLORS = {
  SKY: 0x0e2a1a,
  SKY_FAR: 0x123a24,
  GROUND: 0x1f3d29,
  GROUND_TOP: 0x46b56a,
  LOWBAR: 0xe05a52,
  SPIKE: 0xee8a3c,
  HIGHBAR: 0x6f93c4,
  BOOST: 0xffd23f,
  PIT: 0x06100a,
  FINISH: 0xffffff,
  CHECKPOINT: 0x9be8b6,
  TEXT: '#eaf6ed',
  TEXT_DIM: '#9fc7ad',
  ACCENT: '#46b56a',
} as const;
