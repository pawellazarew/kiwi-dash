// ============================================================
// Kiwi Dash — точка входа
// ============================================================

import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, COLORS } from './constants';
import { GameScene } from './scenes/GameScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  parent: 'game-container',
  pixelArt: false,
  antialias: true,
  roundPixels: false,
  backgroundColor: Phaser.Display.Color.IntegerToColor(COLORS.SKY).rgba,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [GameScene],
};

const game = new Phaser.Game(config);

if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>)['__KIWI__'] = game;
}

export default game;
