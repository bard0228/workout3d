export const RIR_OPTIONS = [0, 1, 2, 3, 4, 5] as const;

export const rirLabel = (v: number): string => (v >= 5 ? '5+' : String(v));

/** Formatted as " RIRX" (no @ prefix per finalized UI spec) */
export const rirSuffix = (rir?: number | null): string =>
  typeof rir === 'number' ? ` RIR${rirLabel(rir)}` : '';
