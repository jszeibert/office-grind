import Phaser from "phaser";

/**
 * Wraps scene.tweens.add in a Promise that resolves on tween completion.
 * Do not include `onComplete` in the config — it is added automatically.
 */
export function tweenAsync(
  scene: Phaser.Scene,
  config: Omit<Phaser.Types.Tweens.TweenBuilderConfig, "onComplete">
): Promise<void> {
  return new Promise<void>((resolve) => {
    // Cast via unknown required because Phaser's overloaded signature demands `targets`
    // at the call site, even though config always carries it at runtime.
    scene.tweens.add({
      ...config,
      onComplete: () => resolve(),
    } as unknown as Phaser.Types.Tweens.TweenBuilderConfig);
  });
}
