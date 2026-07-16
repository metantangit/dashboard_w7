export type DirectionSign = -1 | 0 | 1;

export function signedMagnitude(
  value: number,
  direction: DirectionSign,
): number {
  return Number.isFinite(value) ? direction * Math.abs(value) : 0;
}
