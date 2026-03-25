import Phaser from "phaser";
import { tweenAsync } from "@/utils/tweenAsync";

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
  // Path animation helpers (called by GameScene)
  // ---------------------------------------------------------------------------

  /**
   * Scale player to zero at current position, snap to new world position,
   * then scale back up with a pop — used when the chain starts non-adjacent.
   */
  async teleportTo(worldX: number, worldY: number, cellSize: number): Promise<void> {
    this._cancelIdleWave();
    const targetScale = (cellSize / 173) * HERO_SCALE_MULTIPLIER;
    const targetY = worldY + cellSize * HERO_Y_OFFSET_RATIO;

    await tweenAsync(this.scene, {
      targets: this,
      scaleX: 0,
      scaleY: 0,
      duration: 100,
      ease: "Cubic.easeIn",
    });

    this.setPosition(worldX, targetY);
    this.setScale(0);

    await tweenAsync(this.scene, {
      targets: this,
      scaleX: targetScale,
      scaleY: targetScale,
      duration: 160,
      ease: "Back.easeOut",
    });
  }

  /**
   * Walk player through an ordered list of world positions one cell at a time,
   * playing the correct run animation for each direction.
   */
  async walkSteps(
    steps: Array<{ x: number; y: number; dr: number; dc: number }>,
    cellSize: number,
    msPerStep = 140
  ): Promise<void> {
    this._cancelIdleWave();
    for (const step of steps) {
      const targetY = step.y + cellSize * HERO_Y_OFFSET_RATIO;
      this._playRunAnim(step.dr, step.dc);
      await tweenAsync(this.scene, {
        targets: this,
        x: step.x,
        y: targetY,
        duration: msPerStep,
        ease: "Linear",
      });
    }
  }

  /**
   * Quick lunge toward the terminal tile position, then spring back.
   * Used when the chain ends on a burnout / vacation tile.
   */
  async lungeAndReturn(
    termX: number,
    termY: number,
    returnX: number,
    returnY: number,
    cellSize: number,
    dr: number,
    dc: number
  ): Promise<void> {
    this._cancelIdleWave();
    this._playRunAnim(dr, dc);

    await tweenAsync(this.scene, {
      targets: this,
      x: termX,
      y: termY + cellSize * HERO_Y_OFFSET_RATIO,
      duration: 100,
      ease: "Cubic.easeOut",
    });

    // Bounce back — reverse run direction
    this._playRunAnim(-dr, -dc);

    await tweenAsync(this.scene, {
      targets: this,
      x: returnX,
      y: returnY + cellSize * HERO_Y_OFFSET_RATIO,
      duration: 130,
      ease: "Cubic.easeOut",
    });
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
    this.play({ key, repeat: -1 }, true);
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
