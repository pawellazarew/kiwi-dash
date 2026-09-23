// ============================================================
// Kiwi Dash — GameScene (играбельный вертикальный срез)
// Авто-раннер на время: прыжок/подкат, seeded-трасса, чекпоинты,
// штраф за падение, модификатор дня (Daily Curse), juice.
// Физика интегрируется фиксированным шагом (детерминизм-friendly).
// ============================================================

import Phaser from 'phaser';
import {
  GAME_WIDTH, GAME_HEIGHT, GROUND_Y, KIWI_X,
  BASE_RUN_SPEED, GRAVITY, JUMP_V,
  STAND_W, STAND_H, SLIDE_W, SLIDE_H,
  PENALTY_MS, INVULN_MS, COLORS,
} from '../constants';
import { generateCourse, CURSE_NAMES, type Course } from '../course';
import { dailySeed, dailyNumber } from '../rng';

type State = 'ready' | 'running' | 'finished';

export class GameScene extends Phaser.Scene {
  private gfx!: Phaser.GameObjects.Graphics;
  private kiwi!: Phaser.GameObjects.Sprite;
  private night!: Phaser.GameObjects.Rectangle;

  private infoText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private bestText!: Phaser.GameObjects.Text;
  private centerText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;

  private keyDown!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;

  private course!: Course;
  private dailyNum = 1;

  private state: State = 'ready';
  private worldScroll = 0;
  private feetY = GROUND_Y;
  private vy = 0;
  private onGround = true;
  private sliding = false;
  private slideHeld = false;
  private pointerSlide = false;

  private elapsedMs = 0;
  private acc = 0;
  private invulnUntil = 0;
  private boostUntil = 0;
  private squash = 0;
  private bestMs = 0;

  constructor() {
    super({ key: 'GameScene' });
  }

  create(): void {
    this.makeKiwiTexture();

    const today = new Date();
    this.course = generateCourse(dailySeed(today));
    this.dailyNum = dailyNumber(today);
    this.bestMs = parseFloat(localStorage.getItem(this.bestKey()) || '0') || 0;

    this.gfx = this.add.graphics().setDepth(0);

    this.night = this.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0)
      .setOrigin(0, 0)
      .setDepth(4);

    this.kiwi = this.add.sprite(KIWI_X, GROUND_Y, 'kiwi').setOrigin(0.5, 1).setDepth(5);

    const hudStyle = { fontFamily: 'Arial, sans-serif', fontSize: '20px', color: COLORS.TEXT };
    this.infoText = this.add.text(16, 14, '', hudStyle).setDepth(10).setResolution(2);
    this.timerText = this.add
      .text(GAME_WIDTH / 2, 14, '0.00s', { ...hudStyle, fontSize: '32px', fontStyle: 'bold' })
      .setOrigin(0.5, 0).setDepth(10).setResolution(2);
    this.bestText = this.add
      .text(GAME_WIDTH - 16, 14, '', { ...hudStyle, color: COLORS.TEXT_DIM })
      .setOrigin(1, 0).setDepth(10).setResolution(2);

    this.centerText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 30, '', {
        fontFamily: 'Arial, sans-serif', fontSize: '40px', fontStyle: 'bold',
        color: COLORS.TEXT, align: 'center',
      })
      .setOrigin(0.5).setDepth(11).setResolution(2);
    this.hintText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 28, '', {
        fontFamily: 'Arial, sans-serif', fontSize: '20px', color: COLORS.TEXT_DIM, align: 'center',
      })
      .setOrigin(0.5).setDepth(11).setResolution(2);

    // --- ввод ---
    const kb = this.input.keyboard!;
    kb.on('keydown-SPACE', () => this.jump());
    kb.on('keydown-UP', () => this.jump());
    kb.on('keydown-W', () => this.jump());
    kb.on('keydown-R', () => this.reset());
    this.keyDown = kb.addKey('DOWN');
    this.keyS = kb.addKey('S');

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.state !== 'running') { this.jump(); return; }
      if (p.y < GAME_HEIGHT * 0.6) this.jump();
      else this.pointerSlide = true;
    });
    this.input.on('pointerup', () => { this.pointerSlide = false; });

    this.reset();
  }

  // ---------- состояние ----------

  private reset(): void {
    this.state = 'ready';
    this.worldScroll = 0;
    this.feetY = GROUND_Y;
    this.vy = 0;
    this.onGround = true;
    this.sliding = false;
    this.elapsedMs = 0;
    this.acc = 0;
    this.invulnUntil = 0;
    this.boostUntil = 0;
    this.squash = 0;
    for (const o of this.course.obstacles) o.consumed = false;

    this.centerText.setText(`🥝 Kiwi Dash #${this.dailyNum}`);
    this.hintText.setText('Tap / Space — бежать и прыгать\n↓ или свайп вниз — подкат');
    this.centerText.setVisible(true);
    this.hintText.setVisible(true);
  }

  private start(): void {
    this.state = 'running';
    this.centerText.setVisible(false);
    this.hintText.setVisible(false);
  }

  private jump(): void {
    if (this.state === 'ready') { this.start(); return; }
    if (this.state === 'finished') { this.reset(); return; }
    if (this.onGround) {
      this.vy = -this.jumpV();
      this.onGround = false;
      this.puff(KIWI_X, GROUND_Y, 0xdfeee2);
    }
  }

  private finish(): void {
    this.state = 'finished';
    const t = this.elapsedMs;
    if (!this.bestMs || t < this.bestMs) {
      this.bestMs = t;
      localStorage.setItem(this.bestKey(), String(t));
    }
    const secs = (t / 1000).toFixed(2);
    this.centerText.setText(`FINISH!\n${secs}s`);
    this.hintText.setText('R / тап — пробежать ещё раз (срезать время!)');
    this.centerText.setVisible(true);
    this.hintText.setVisible(true);
    // заготовка share-строки (позже уйдёт в UI/бэкенд)
    console.log(`🥝 Kiwi Dash #${this.dailyNum} — ${secs}s · ${CURSE_NAMES[this.course.curse]}`);
  }

  // ---------- симуляция ----------

  update(_t: number, deltaMs: number): void {
    this.slideHeld = this.pointerSlide || this.keyDown.isDown || this.keyS.isDown;

    if (this.state === 'running') {
      this.acc += Math.min(deltaMs, 50);
      const STEP = 1000 / 120;
      while (this.acc >= STEP) {
        this.stepGame(STEP / 1000);
        this.acc -= STEP;
      }
    }

    this.render();
    this.updateHud();
  }

  private stepGame(dt: number): void {
    const curse = this.course.curse;

    const speedMul = (curse === 'TAILWIND' ? 1.18 : 1) * (this.boostUntil > this.elapsedMs ? 1.5 : 1);
    this.worldScroll += BASE_RUN_SPEED * speedMul * dt;
    this.elapsedMs += dt * 1000;

    const grav = GRAVITY * (curse === 'LOW_GRAVITY' ? 0.62 : 1);
    if (!this.onGround) this.vy += grav * dt;
    if (this.slideHeld && !this.onGround) this.vy += grav * 0.7 * dt; // быстрое падение

    this.feetY += this.vy * dt;
    if (this.feetY >= GROUND_Y) {
      this.feetY = GROUND_Y;
      if (!this.onGround) { this.onGround = true; this.squash = 1; this.puff(KIWI_X, GROUND_Y, 0xdfeee2); }
      this.vy = 0;
    } else {
      this.onGround = false;
    }
    this.sliding = this.slideHeld && this.onGround;
    this.squash *= 0.82;

    this.checkCollisions();

    if (this.worldScroll >= this.course.length) this.finish();
  }

  private jumpV(): number {
    return JUMP_V * (this.course.curse === 'LOW_GRAVITY' ? 0.82 : 1);
  }

  private checkCollisions(): void {
    const w = this.sliding ? SLIDE_W : STAND_W;
    const h = this.sliding ? SLIDE_H : STAND_H;
    const kL = KIWI_X - w / 2, kR = KIWI_X + w / 2;
    const kB = this.feetY, kT = this.feetY - h;

    for (const o of this.course.obstacles) {
      if (o.consumed) continue;
      const sx = o.x - this.worldScroll;
      if (sx > GAME_WIDTH + 80 || sx + o.width < -80) continue;
      const oL = sx, oR = sx + o.width;
      const overlapX = kR > oL && kL < oR;
      if (!overlapX) continue;

      if (o.type === 'gap') {
        if (kB >= GROUND_Y - 4) this.crash();
        continue;
      }
      if (o.type === 'boost') {
        if (kT < GROUND_Y - 70 && kB > GROUND_Y - 120) {
          o.consumed = true;
          this.boostUntil = this.elapsedMs + 1200;
          this.puff(sx + o.width / 2, GROUND_Y - 95, COLORS.BOOST);
        }
        continue;
      }
      let oT: number, oB: number;
      if (o.type === 'highbar') { oT = 140; oB = GROUND_Y - 40; }
      else { oT = GROUND_Y - 54; oB = GROUND_Y; } // lowbar / spike
      if (kB > oT && kT < oB) this.crash();
    }
  }

  private crash(): void {
    if (this.elapsedMs < this.invulnUntil) return;
    this.invulnUntil = this.elapsedMs + INVULN_MS;
    this.elapsedMs += PENALTY_MS;

    this.cameras.main.shake(180, 0.012);
    this.flash();
    this.puff(KIWI_X, this.feetY - 20, COLORS.LOWBAR);

    // респаун на последнем чекпоинте позади
    let cp = 0;
    for (const c of this.course.checkpoints) if (c <= this.worldScroll - 60) cp = c;
    this.worldScroll = cp;
    this.feetY = GROUND_Y;
    this.vy = 0;
    this.onGround = true;
  }

  // ---------- рендер ----------

  private render(): void {
    const g = this.gfx;
    const scroll = this.worldScroll;
    const night = this.course.curse === 'NIGHT_RUN';
    g.clear();

    // дальний фон
    g.fillStyle(COLORS.SKY_FAR, 1);
    g.fillRect(0, 0, GAME_WIDTH, GROUND_Y);

    // земля
    g.fillStyle(COLORS.GROUND, 1);
    g.fillRect(0, GROUND_Y, GAME_WIDTH, GAME_HEIGHT - GROUND_Y);
    g.fillStyle(COLORS.GROUND_TOP, 1);
    g.fillRect(0, GROUND_Y, GAME_WIDTH, 6);

    // вырезаем ямы
    for (const o of this.course.obstacles) {
      if (o.type !== 'gap') continue;
      const sx = o.x - scroll;
      if (sx > GAME_WIDTH || sx + o.width < 0) continue;
      g.fillStyle(COLORS.SKY, 1);
      g.fillRect(sx, GROUND_Y - 2, o.width, GAME_HEIGHT - GROUND_Y + 2);
      g.fillStyle(COLORS.PIT, 1);
      g.fillRect(sx + 4, GROUND_Y + 40, Math.max(0, o.width - 8), 6);
    }

    // прогресс-бар
    g.fillStyle(0x000000, 0.25);
    g.fillRect(0, 52, GAME_WIDTH, 6);
    g.fillStyle(COLORS.GROUND_TOP, 1);
    g.fillRect(0, 52, GAME_WIDTH * Math.min(1, scroll / this.course.length), 6);

    // чекпоинты
    for (const c of this.course.checkpoints) {
      const sx = c - scroll;
      if (sx < 0 || sx > GAME_WIDTH || c === 0) continue;
      g.fillStyle(COLORS.CHECKPOINT, 0.5);
      g.fillRect(sx, 120, 3, GROUND_Y - 120);
    }

    // препятствия
    for (const o of this.course.obstacles) {
      const sx = o.x - scroll;
      if (sx > GAME_WIDTH + 60 || sx + o.width < -60) continue;
      if (o.type === 'gap') continue;
      if (night && sx > 540) continue; // ночью препятствия видны поздно

      if (o.type === 'lowbar') {
        g.fillStyle(COLORS.LOWBAR, 1);
        g.fillRect(sx, GROUND_Y - 54, o.width, 54);
      } else if (o.type === 'spike') {
        g.fillStyle(COLORS.SPIKE, 1);
        const n = Math.max(1, Math.round(o.width / 20));
        const sw = o.width / n;
        for (let i = 0; i < n; i++) {
          const x0 = sx + i * sw;
          g.fillTriangle(x0, GROUND_Y, x0 + sw / 2, GROUND_Y - 50, x0 + sw, GROUND_Y);
        }
      } else if (o.type === 'highbar') {
        g.fillStyle(COLORS.HIGHBAR, 1);
        g.fillRect(sx, 140, o.width, GROUND_Y - 40 - 140);
      } else if (o.type === 'boost' && !o.consumed) {
        g.fillStyle(COLORS.BOOST, 0.9);
        g.fillCircle(sx + o.width / 2, GROUND_Y - 95, 15);
        g.fillStyle(0xffffff, 0.9);
        g.fillCircle(sx + o.width / 2, GROUND_Y - 95, 6);
      }
    }

    // финишная черта
    const fx = this.course.length - scroll;
    if (fx < GAME_WIDTH + 40 && fx > -40) {
      const sq = 14;
      for (let row = 0; row * sq < GROUND_Y - 150; row++) {
        const col = row % 2;
        g.fillStyle(col ? 0xffffff : 0x111111, 1);
        g.fillRect(fx, 150 + row * sq, sq, sq);
        g.fillStyle(col ? 0x111111 : 0xffffff, 1);
        g.fillRect(fx + sq, 150 + row * sq, sq, sq);
      }
    }

    // киви
    const baseW = this.sliding ? SLIDE_W : STAND_W;
    const baseH = this.sliding ? SLIDE_H : STAND_H;
    this.kiwi.setDisplaySize(baseW * (1 + 0.18 * this.squash), baseH * (1 - 0.28 * this.squash));
    this.kiwi.setPosition(KIWI_X, this.feetY);
    const blinking = this.elapsedMs < this.invulnUntil;
    this.kiwi.setAlpha(blinking && Math.floor(this.elapsedMs / 80) % 2 === 0 ? 0.35 : 1);

    this.night.setAlpha(night && this.state === 'running' ? 0.45 : 0);
  }

  private updateHud(): void {
    this.infoText.setText(`#${this.dailyNum}   ·   ${CURSE_NAMES[this.course.curse]}`);
    this.timerText.setText(`${(this.elapsedMs / 1000).toFixed(2)}s`);
    this.bestText.setText(this.bestMs ? `today best  ${(this.bestMs / 1000).toFixed(2)}s` : '');
  }

  // ---------- helpers / juice ----------

  private bestKey(): string {
    return `kiwidash-best-${this.dailyNum}`;
  }

  private puff(x: number, y: number, color = 0xffffff): void {
    for (let i = 0; i < 5; i++) {
      const c = this.add
        .circle(x, y, Phaser.Math.Between(2, 5), color, 0.85)
        .setDepth(6);
      this.tweens.add({
        targets: c,
        x: x + Phaser.Math.Between(-26, 26),
        y: y - Phaser.Math.Between(4, 30),
        alpha: 0,
        scale: 0.2,
        duration: 380,
        onComplete: () => c.destroy(),
      });
    }
  }

  private flash(): void {
    const f = this.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0xff3333, 0.35)
      .setOrigin(0, 0)
      .setDepth(20);
    this.tweens.add({ targets: f, alpha: 0, duration: 220, onComplete: () => f.destroy() });
  }

  private makeKiwiTexture(): void {
    const g = this.add.graphics();
    // тело
    g.fillStyle(0x9b5a2a, 1); g.fillEllipse(30, 32, 42, 36);
    // брюшко
    g.fillStyle(0xb87b41, 1); g.fillEllipse(28, 40, 30, 20);
    // крыло
    g.fillStyle(0x7d4720, 1); g.fillEllipse(24, 30, 16, 14);
    // глаз
    g.fillStyle(0xffffff, 1); g.fillCircle(40, 24, 6);
    g.fillStyle(0x111111, 1); g.fillCircle(42, 24, 3);
    // длинный клюв вниз
    g.fillStyle(0xe8b04b, 1); g.fillTriangle(46, 28, 63, 40, 47, 34);
    // лапки
    g.lineStyle(4, 0xe8b04b, 1);
    g.beginPath(); g.moveTo(26, 49); g.lineTo(26, 62); g.strokePath();
    g.beginPath(); g.moveTo(36, 49); g.lineTo(36, 62); g.strokePath();
    g.generateTexture('kiwi', 64, 64);
    g.destroy();
  }
}
