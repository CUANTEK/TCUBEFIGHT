import Phaser from 'phaser';
import '@fontsource/luckiest-guy/400.css';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { ShopScene } from './scenes/ShopScene';
import { ModeScene } from './scenes/ModeScene';
import { CampaignScene } from './scenes/CampaignScene';
import { SurvivalScene } from './scenes/SurvivalScene';

async function start() {
  try {
    await document.fonts.load('40px "Luckiest Guy"');
  } catch {
    /* sigue con la fuente de respaldo */
  }
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#2b1d4a',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 720,
      height: 1280,
    },
    input: { activePointers: 2 },
    scene: [BootScene, MenuScene, ModeScene, CampaignScene, SurvivalScene, GameScene, ShopScene],
  });
  (window as unknown as { game: Phaser.Game }).game = game;
}

start();
