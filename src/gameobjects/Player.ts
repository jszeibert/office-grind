import Phaser from "phaser";

const ATLAS_KEY = "char-male-animated";
const HERO_SCALE_MULTIPLIER = 0.92;
/** Pushes the sprite down slightly so feet land on the cell center. */
const HERO_Y_OFFSET_RATIO = 0.16;
/** Delay in ms before the idle-wave animation plays. */
const IDLE_WAVE_DELAY_MS = 4000;

/**
 * The player sprite — isometric character with run/idle/idle-wave animations.
 *
 * Position: world-space center of the starting cell.
 * Caller must add it to the scene via scene.add.existing(player).
 */
export class Player extends Phaser.GameObjects.Sprite {
  private _idleWaveTimer: Phaser.Time.TimerEvent | null = null;

  constructor(scene: Phaser.Scene, worldX: number, worldY: number, cellSize: number) {
    super(scene, worldX, worldY + cellSize * HERO_Y_OFFSET_RATIO, ATLAS_KEY, "idle");
    this.setOrigin(0.5, 0.82);
    this.setDepth(20);
    this._applyScale(cellSize);
    this._ensureAnimations();
    this.play(`${ATLAS_KEY}_idle`);
    this._scheduleIdleWave();
  }

  /** Call when the player moves to a new cell. */
  moveTo(worldX: number, worldY: number, cellSize: number, dr: number, dc: number): void {
    this.setPosition(worldX, worldY + cellSize * HERO_Y_OFFSET_RATIO);
    this._playRunAnim(dr, dc);
  }

  /** Call when movement is finished — return to idle. */
  returnToIdle(): void {
    this.setFlipX(false);
    this.play(`${ATLAS_KEY}_idle`, true);
    this._scheduleIdleWave();
  }

  updateScale(cellSize: number): void {
    this._applyScale(cellSize);
  }

  // ---------------------------------------------------------------------------

  private _applyScale(cellSize: number): void {
    // Atlas sprite height is ~173 px
    this.setScale((cellSize / 173) * HERO_SCALE_MULTIPLIER);
  }

  private _playRunAnim(dr: number, dc: number): void {
    const p = ATLAS_KEY;
    let key: string;
    let flipX = false;

    if (dr < 0) {
      // Moving up
      if (dc !== 0) {
        key = `${p}_iso_run_up_right`;
        flipX = dc < 0;
      } else {
        key = `${p}_iso_run_up`;
      }
    } else if (dr > 0) {
      // Moving down
      if (dc !== 0) {
        key = `${p}_iso_run_down_left`;
        flipX = dc > 0;
      } else {
        key = `${p}_iso_run_down`;
      }
    } else {
      // Pure horizontal
      key = `${p}_iso_run_right`;
      flipX = dc < 0;
    }

    this.setFlipX(flipX);
    this.play(key, true);
  }

  private _scheduleIdleWave(): void {
    this._cancelIdleWave();
    this._idleWaveTimer = this.scene.time.delayedCall(IDLE_WAVE_DELAY_MS, () => {
      this._idleWaveTimer = null;
      this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this._onIdleWaveComplete, this);
      this.play(`${ATLAS_KEY}_iso_idle_wave`);
    });
  }

  private _cancelIdleWave(): void {
    if (this._idleWaveTimer) {
      this._idleWaveTimer.remove();
      this._idleWaveTimer = null;
    }
    this.removeListener(
      Phaser.Animations.Events.ANIMATION_COMPLETE,
      this._onIdleWaveComplete,
      this
    );
  }

  private _onIdleWaveComplete = (): void => {
    this.play(`${ATLAS_KEY}_idle`);
    this._scheduleIdleWave();
  };

  private _ensureAnimations(): void {
    const data = this.scene.cache.json.get(`${ATLAS_KEY}-data`) as {
      animations: Record<
        string,
        { frames: string[]; frameRate: number; repeat: number; yoyo: boolean }
      >;
    };
    if (!data?.animations) return;

    for (const [animName, animDef] of Object.entries(data.animations)) {
      const key = `${ATLAS_KEY}_${animName}`;
      if (this.scene.anims.exists(key)) continue;

      this.scene.anims.create({
        key,
        frames: animDef.frames.map((f) => ({ key: ATLAS_KEY, frame: f })),
        frameRate: animDef.frameRate,
        repeat: animName === "iso_idle_wave" ? 0 : animDef.repeat,
        yoyo: animDef.yoyo,
      });
    }
  }
}
