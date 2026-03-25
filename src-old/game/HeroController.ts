import Phaser from "phaser";

const IDLE_WAVE_DELAY_MS = 30_000;
const HERO_SCALE_MULTIPLIER = 0.92;
const HERO_Y_OFFSET_RATIO = 0.16;

/**
 * The hero character as a first-class Phaser GameObject (extends Sprite).
 * Follows the pattern from the official phaser-by-example book:
 * https://github.com/phaserjs/phaser-by-example/blob/main/mars/src/gameobjects/player.js
 *
 * Constructed with `new HeroController(scene, atlasKey, isActiveFn)` and
 * registers itself to the scene's display list via `scene.add.existing(this)`.
 * Tweens can target `this` directly — no `.sprite` wrapper needed.
 */
export class HeroController extends Phaser.GameObjects.Sprite {
  readonly atlasKey: string;

  private idleWaveTimer: Phaser.Time.TimerEvent | null = null;
  /** Returns true when the idle-wave timer should be active (not resolving, not in overlay). */
  private readonly isActiveFn: () => boolean;

  constructor(scene: Phaser.Scene, atlasKey: string, isActiveFn: () => boolean) {
    super(scene, 0, 0, atlasKey, "idle");
    this.atlasKey = atlasKey;
    this.isActiveFn = isActiveFn;
    this.setOrigin(0.5, 0.82).setDepth(20);
    scene.add.existing(this);
  }

  /** Register Phaser animation tracks from the atlas JSON cache (idempotent). */
  ensureAnimations(): void {
    const data = this.scene.cache.json.get(`${this.atlasKey}-data`) as {
      animations: Record<
        string,
        { frames: string[]; frameRate: number; repeat: number; yoyo: boolean }
      >;
    };
    if (!data?.animations) return;

    for (const [animName, animDef] of Object.entries(data.animations)) {
      const key = `${this.atlasKey}_${animName}`;
      if (this.scene.anims.exists(key)) continue;
      this.scene.anims.create({
        key,
        frames: animDef.frames.map((f) => ({ key: this.atlasKey, frame: f })),
        frameRate: animDef.frameRate,
        // iso_idle_wave plays once (forward + back via yoyo), not in an infinite loop
        repeat: animName === "iso_idle_wave" ? 0 : animDef.repeat,
        yoyo: animDef.yoyo,
      });
    }
  }

  /** Recalculate scale from the current cell size. */
  updateScale(cellSize: number): void {
    this.setScale((cellSize / 173) * HERO_SCALE_MULTIPLIER);
  }

  /** Returns the display Y for a given cell-center Y, accounting for the vertical offset. */
  getHeroSpriteY(cellCenterY: number, cellSize: number): number {
    return cellCenterY + cellSize * HERO_Y_OFFSET_RATIO;
  }

  /** Play the idle loop, resetting flip. */
  playIdle(): void {
    this.setFlipX(false);
    this.play(`${this.atlasKey}_idle`, true);
  }

  /** Choose and start the appropriate directional run animation. */
  playRunAnim(dx: number, dy: number): void {
    const p = this.atlasKey;
    let key: string;
    let flipX = false;

    if (dy < 0) {
      if (dx !== 0) {
        key = `${p}_iso_run_up_right`;
        flipX = dx < 0;
      } else {
        key = `${p}_iso_run_up`;
      }
    } else if (dy > 0) {
      if (dx !== 0) {
        key = `${p}_iso_run_down_left`;
        flipX = dx > 0;
      } else {
        key = `${p}_iso_run_down`;
      }
    } else {
      key = `${p}_iso_run_right`;
      flipX = dx < 0;
    }

    this.setFlipX(flipX);
    this.play(key, true);
  }

  /**
   * Cancel any running idle-wave timer/listener and start a fresh one when
   * the hero is in an interactive idle state (isActiveFn returns true).
   */
  resetIdleWaveTimer(): void {
    if (this.idleWaveTimer) {
      this.idleWaveTimer.remove();
      this.idleWaveTimer = null;
    }
    this.removeListener(
      Phaser.Animations.Events.ANIMATION_COMPLETE,
      this.onIdleWaveComplete,
      this
    );

    if (this.isActiveFn()) {
      this.idleWaveTimer = this.scene.time.delayedCall(IDLE_WAVE_DELAY_MS, () => {
        this.idleWaveTimer = null;
        this.once(
          Phaser.Animations.Events.ANIMATION_COMPLETE,
          this.onIdleWaveComplete,
          this
        );
        this.play(`${this.atlasKey}_iso_idle_wave`);
      });
    }
  }

  private onIdleWaveComplete = (): void => {
    this.play(`${this.atlasKey}_idle`);
    this.resetIdleWaveTimer();
  };
}
