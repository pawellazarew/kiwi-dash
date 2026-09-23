// ============================================================
// Kiwi Dash — детерминированная генерация трассы из пула чанков
// ============================================================

import { mulberry32, type Rng } from './rng';

export type ObstacleType = 'lowbar' | 'highbar' | 'spike' | 'gap' | 'boost';

export interface Obstacle {
  x: number;            // позиция в мировых координатах
  type: ObstacleType;
  width: number;
  consumed?: boolean;   // для бустов
}

export type Curse = 'CALM' | 'LOW_GRAVITY' | 'TAILWIND' | 'NIGHT_RUN';

export const CURSE_NAMES: Record<Curse, string> = {
  CALM: 'Calm Day',
  LOW_GRAVITY: 'Low Gravity',
  TAILWIND: 'Tailwind',
  NIGHT_RUN: 'Night Run',
};

export interface Course {
  length: number;
  obstacles: Obstacle[];
  checkpoints: number[];
  curse: Curse;
}

const CURSES: Curse[] = ['CALM', 'LOW_GRAVITY', 'TAILWIND', 'NIGHT_RUN'];

export function generateCourse(seed: number): Course {
  const rng: Rng = mulberry32(seed);
  const curse = CURSES[Math.floor(rng() * CURSES.length)];

  const length = 8200;
  const obstacles: Obstacle[] = [];
  let x = 1000; // взлётная полоса перед первым препятствием

  while (x < length - 700) {
    const r = rng();
    let type: ObstacleType;
    if (r < 0.3) type = 'lowbar';
    else if (r < 0.52) type = 'spike';
    else if (r < 0.72) type = 'highbar';
    else if (r < 0.88) type = 'gap';
    else type = 'boost';

    const width =
      type === 'gap' ? 95 + Math.floor(rng() * 70) : type === 'highbar' ? 56 : 40;

    obstacles.push({ x, type, width });

    // разрыв до следующего препятствия; слегка сжимается с прогрессом (рамп сложности)
    const progress = x / length;
    const minGap = 380 - progress * 110;
    x += minGap + rng() * 300 + width;
  }

  const checkpoints = [0, 2400, 4800, 7000];
  return { length, obstacles, checkpoints, curse };
}
