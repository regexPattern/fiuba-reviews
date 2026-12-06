export const NIVELES = ["debug", "info", "warn", "error"] as const;

export type Nivel = (typeof NIVELES)[number];
