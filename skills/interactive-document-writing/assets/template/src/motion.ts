import { JSAnimation, type MotionValue, type ValueAnimationOptions } from "motion";

/**
 * Every moving part uses one of these. They are physical springs, not timed ones, because a physical
 * spring keeps its speed when it is redirected half-way. Colour and opacity on hover stay in CSS.
 */
export const springs = {
  /** Marks that track the pointer, such as a chart cursor: nearly attached to it. */
  pointer: { type: "spring", stiffness: 2800, damping: 106 },
  /** Small things that answer a click, such as a selected tab. */
  control: { type: "spring", stiffness: 620, damping: 44 },
  /** Surfaces that open, close or travel: a list, a full-screen picture. */
  surface: { type: "spring", stiffness: 380, damping: 36 },
} as const;

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

type Spring = (typeof springs)[keyof typeof springs];

/**
 * Stops a value where it is now and returns the speed it had there.
 *
 * The order matters. A running spring was last drawn a frame ago, and stopping moves it on to the
 * present. A speed read before that belongs to the older position, so the damping in between is lost.
 */
export function halt(value: MotionValue<number>) {
  const running = value.animation;
  value.stop();
  return running instanceof JSAnimation ? running.getGeneratorVelocity() : value.getVelocity();
}

/**
 * Runs one animation on a value, in place of the one before.
 *
 * This is not Motion's `animate()`, because that loses track of animations that are replaced quickly.
 * When the old one ends in the very step that stops it, its late clean-up forgets the new one instead.
 * The forgotten one keeps writing, and the two throw the value back and forth with growing speed.
 */
function run(value: MotionValue<number>, options: Omit<ValueAnimationOptions<number>, "onUpdate">) {
  value.stop();
  const animation = new JSAnimation<number>({
    ...options,
    motionValue: value,
    onUpdate: (latest) => value.set(latest),
  });
  value.animation = animation;
  return animation.finished.then(() => {
    if (value.animation === animation) value.animation = undefined;
  });
}

/**
 * Sends a value to a target from wherever it is now, at the speed it has now. Pass `velocity` only
 * when a jump to another frame of reference has just reset it.
 */
export function springTo(
  value: MotionValue<number>,
  target: number,
  spring: Spring,
  velocity = halt(value),
): Promise<unknown> {
  if (reduced()) {
    value.jump(target);
    return Promise.resolve();
  }
  return run(value, { ...spring, keyframes: [value.get(), target], velocity });
}

/** Lets a value coast after a drag, and springs it back inside its limits. */
export function coast(value: MotionValue<number>, min: number, max: number) {
  if (reduced()) {
    value.jump(Math.min(Math.max(value.get(), min), max));
    return;
  }
  const velocity = halt(value);
  run(value, {
    type: "inertia",
    keyframes: [value.get()],
    velocity,
    power: 0.35,
    timeConstant: 220,
    min,
    max,
    bounceStiffness: springs.surface.stiffness,
    bounceDamping: springs.surface.damping,
  });
}
