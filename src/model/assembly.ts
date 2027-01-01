export type Part = 'case' | 'board' | 'plate' | 'switches' | 'caps';

interface Stage {
  /** Part of the 0..1 timeline during which the part travels into place. */
  readonly start: number;
  readonly end: number;
  /** Height above its final place when the keyboard is taken apart. */
  readonly lift: number;
  /** Fraction of the stage spent on starting pieces one after another. */
  readonly stagger: number;
}

const STAGES: Readonly<Record<Part, Stage>> = {
  case: { start: 0, end: 0.01, lift: 0, stagger: 0 },
  board: { start: 0, end: 0.35, lift: 1.5, stagger: 0 },
  plate: { start: 0.12, end: 0.5, lift: 2.9, stagger: 0 },
  switches: { start: 0.25, end: 0.78, lift: 4.5, stagger: 0.5 },
  caps: { start: 0.42, end: 1, lift: 6.6, stagger: 0.55 },
};

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const easeInOut = (t: number): number => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/**
 * Height of a piece above its final place.
 * @param progress 0 when taken apart, 1 when assembled
 * @param order position of the piece within its part, 0..1
 */
export function liftOf(part: Part, progress: number, order = 0): number {
  const { start, end, lift, stagger } = STAGES[part];
  const local = (clamp01(progress) - start) / (end - start);
  const own = clamp01((local - order * stagger) / (1 - stagger));
  return lift * (1 - easeInOut(own));
}
